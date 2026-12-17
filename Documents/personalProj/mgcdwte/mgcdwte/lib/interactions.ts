import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { InteractionType } from "@/lib/generated/prisma/client";

export const INTERACTION_WEIGHTS: Record<InteractionType, number> = {
  VIEW: 1,
  LIKE: 2,
  SAVE: 3,
  SHARE: 4,
  CHECK_IN: 5,
};

/** Types a user can switch on and off from the UI. CHECK_IN is created with a post (Step 5). */
export const TOGGLEABLE_TYPES = [InteractionType.LIKE, InteractionType.SAVE] as const;
export type ToggleableType = (typeof TOGGLEABLE_TYPES)[number];

/**
 * Body for POST /api/interactions. `active` is the desired end state rather
 * than "flip it", so a double click or a retried request can't get out of sync.
 * VIEW and SHARE are append-only events, so only `active: true` makes sense.
 */
export const InteractionRequestSchema = z.discriminatedUnion("type", [
  z.object({ foodItemId: z.string().min(1).max(40), type: z.enum(TOGGLEABLE_TYPES), active: z.boolean() }),
  z.object({
    foodItemId: z.string().min(1).max(40),
    type: z.enum([InteractionType.VIEW, InteractionType.SHARE]),
    active: z.literal(true).default(true),
  }),
]);
export type InteractionRequest = z.infer<typeof InteractionRequestSchema>;

export type InteractionResponse = {
  foodItemId: string;
  type: InteractionType;
  active: boolean;
  likeCount: number;
  saveCount: number;
};

export async function setInteraction(userId: string, req: InteractionRequest): Promise<InteractionResponse> {
  const key = { userId_foodItemId_type: { userId, foodItemId: req.foodItemId, type: req.type } };
  if (req.active) {
    await prisma.interaction.upsert({
      where: key,
      // Re-viewing refreshes the timestamp so "recently viewed" stays accurate.
      update: { createdAt: new Date() },
      create: { userId, foodItemId: req.foodItemId, type: req.type, weight: INTERACTION_WEIGHTS[req.type] },
    });
  } else {
    await prisma.interaction.deleteMany({ where: { userId, foodItemId: req.foodItemId, type: req.type } });
  }
  const [likeCount, saveCount] = await Promise.all([
    prisma.interaction.count({ where: { foodItemId: req.foodItemId, type: InteractionType.LIKE } }),
    prisma.interaction.count({ where: { foodItemId: req.foodItemId, type: InteractionType.SAVE } }),
  ]);
  return { foodItemId: req.foodItemId, type: req.type, active: req.active, likeCount, saveCount };
}

/** Which of these items the viewer has liked or saved. */
export async function getViewerState(
  userId: string | null,
  foodItemIds: string[],
): Promise<Map<string, { liked: boolean; saved: boolean }>> {
  const state = new Map<string, { liked: boolean; saved: boolean }>();
  if (!userId || foodItemIds.length === 0) return state;
  const rows = await prisma.interaction.findMany({
    where: { userId, foodItemId: { in: foodItemIds }, type: { in: [...TOGGLEABLE_TYPES] } },
    select: { foodItemId: true, type: true },
  });
  for (const row of rows) {
    const s = state.get(row.foodItemId) ?? { liked: false, saved: false };
    if (row.type === InteractionType.LIKE) s.liked = true;
    if (row.type === InteractionType.SAVE) s.saved = true;
    state.set(row.foodItemId, s);
  }
  return state;
}

const SOCIAL_TYPES = [InteractionType.SAVE, InteractionType.CHECK_IN];

/**
 * A short line like "Saved by 2 friends" or "Saved by 3 foodies" per item.
 * Friends (people the viewer follows) win; otherwise fall back to overall
 * popularity when at least 2 people saved or checked in.
 */
export async function getSocialProof(userId: string | null, foodItemIds: string[]): Promise<Map<string, string>> {
  const proof = new Map<string, string>();
  if (foodItemIds.length === 0) return proof;

  const rows = await prisma.interaction.findMany({
    where: { foodItemId: { in: foodItemIds }, type: { in: SOCIAL_TYPES }, ...(userId ? { userId: { not: userId } } : {}) },
    select: { foodItemId: true, userId: true },
  });
  const following = userId
    ? new Set(
        (await prisma.follow.findMany({ where: { followerId: userId }, select: { followingId: true } })).map(
          (f) => f.followingId,
        ),
      )
    : new Set<string>();

  const byItem = new Map<string, { friends: Set<string>; everyone: Set<string> }>();
  for (const { foodItemId, userId: actor } of rows) {
    const entry = byItem.get(foodItemId) ?? { friends: new Set<string>(), everyone: new Set<string>() };
    entry.everyone.add(actor);
    if (following.has(actor)) entry.friends.add(actor);
    byItem.set(foodItemId, entry);
  }
  for (const [id, { friends, everyone }] of byItem) {
    if (friends.size > 0) proof.set(id, `Saved by ${friends.size} friend${friends.size > 1 ? "s" : ""}`);
    else if (everyone.size >= 2) proof.set(id, `Saved by ${everyone.size} foodies`);
  }
  return proof;
}
