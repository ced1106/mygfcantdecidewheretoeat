import { prisma } from "@/lib/prisma";
import { InteractionType, type Prisma } from "@/lib/generated/prisma/client";
import type { FeedFilters } from "@/lib/craving";
import { withViewerContext, type FoodItemSummary } from "@/lib/food";
import { scoreCandidates, topTasteTwins, type ScoreBreakdown } from "@/lib/scoring";

export type { CravingFilters, FeedFilters } from "@/lib/craving";

export type RecommendedItem = FoodItemSummary & {
  score: number;
  matchPercent: number;
  matchReason: string;
  breakdown: ScoreBreakdown;
};

export type RecommendationResponse = {
  items: RecommendedItem[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

const POSITIVE: InteractionType[] = [InteractionType.LIKE, InteractionType.SAVE, InteractionType.CHECK_IN];
const SOCIAL: InteractionType[] = [InteractionType.SAVE, InteractionType.CHECK_IN];
const TASTE_TWIN_K = 20;
/** Upper bound on items scored per request. Fine for now; add DB-side ranking past this. */
const CANDIDATE_LIMIT = 1000;

const candidateSelect = {
  id: true,
  type: true,
  title: true,
  description: true,
  imageUrl: true,
  cuisine: true,
  tags: true,
  ingredients: true,
  cookTimeMins: true,
  calories: true,
  proteinGrams: true,
  neighborhood: true,
  priceTier: true,
  avgRating: true,
  reviewCount: true,
} satisfies Prisma.FoodItemSelect;

/** Cheap DB-side narrowing; the scorer re-applies every filter precisely. */
function candidateWhere(filters: FeedFilters): Prisma.FoodItemWhereInput {
  const where: Prisma.FoodItemWhereInput = {};
  if (filters.itemType && filters.itemType !== "ANY") where.type = filters.itemType;
  if (filters.cuisine && filters.cuisine !== "All") where.cuisine = { equals: filters.cuisine, mode: "insensitive" };
  return where;
}

/**
 * Hybrid recommendations for one user:
 * hard exclusions, then content (≤40) + social graph (≤35) + collaborative (≤25) + rating (≤5).
 * See lib/scoring.ts for the scoring rules.
 */
export async function getPersonalizedFeed(
  userId: string,
  filters: FeedFilters = {},
  page = 1,
  pageSize = 24,
): Promise<RecommendationResponse> {
  const [user, candidates, follows, positives] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { favoriteCuisines: true, dietaryTags: true, dislikedItems: true, healthGoal: true },
    }),
    prisma.foodItem.findMany({ where: candidateWhere(filters), select: candidateSelect, take: CANDIDATE_LIMIT }),
    prisma.follow.findMany({
      where: { followerId: userId },
      select: { closenessScore: true, following: { select: { id: true, username: true } } },
    }),
    // Every positive interaction on the platform: fine at this scale, and it
    // is what user-based CF needs. Move to a nightly job when it gets big.
    prisma.interaction.findMany({
      where: { type: { in: POSITIVE } },
      select: { userId: true, foodItemId: true, type: true },
    }),
  ]);

  // Social graph: followed users who saved or checked in each item.
  const followed = new Map(follows.map((f) => [f.following.id, { username: f.following.username, closeness: f.closenessScore }]));
  const friendSignals = new Map<string, Array<{ username: string; closeness: number }>>();
  const seen = new Set<string>();
  for (const i of positives) {
    const friend = followed.get(i.userId);
    if (!friend || !SOCIAL.includes(i.type)) continue;
    const key = `${i.userId}:${i.foodItemId}`;
    if (seen.has(key)) continue; // a SAVE and a CHECK_IN from the same friend count once
    seen.add(key);
    friendSignals.set(i.foodItemId, [...(friendSignals.get(i.foodItemId) ?? []), friend]);
  }

  // Collaborative filtering: top-K taste twins by Jaccard on positive item sets.
  const itemSets = new Map<string, Set<string>>();
  for (const i of positives) {
    const set = itemSets.get(i.userId) ?? new Set<string>();
    set.add(i.foodItemId);
    itemSets.set(i.userId, set);
  }
  const mine = itemSets.get(userId) ?? new Set<string>();
  itemSets.delete(userId);
  const twins = topTasteTwins(mine, itemSets, TASTE_TWIN_K);
  const twinSignals = new Map<string, number>();
  for (const { userId: twinId, similarity } of twins) {
    for (const itemId of itemSets.get(twinId) ?? []) {
      twinSignals.set(itemId, (twinSignals.get(itemId) ?? 0) + similarity);
    }
  }
  const totalTwinSimilarity = twins.reduce((sum, t) => sum + t.similarity, 0);

  const ranked = scoreCandidates(candidates, { user, friendSignals, twinSignals, totalTwinSimilarity, filters });

  const start = (page - 1) * pageSize;
  const slice = ranked.slice(start, start + pageSize);
  const byId = new Map(candidates.map((c) => [c.id, c]));
  // Drop ingredients so they aren't shipped with every card.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const rows = slice.map((s) => (({ ingredients, ...summary }) => summary)(byId.get(s.id)!));
  const summaries = await withViewerContext(rows, userId);
  const items: RecommendedItem[] = summaries.map((summary, i) => ({
    ...summary,
    score: slice[i].score,
    matchPercent: slice[i].matchPercent,
    matchReason: slice[i].matchReason,
    breakdown: slice[i].breakdown,
  }));

  return { items, total: ranked.length, page, pageSize, hasMore: start + pageSize < ranked.length };
}
