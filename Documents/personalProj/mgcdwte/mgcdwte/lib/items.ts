import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { InteractionType, type Prisma } from "@/lib/generated/prisma/client";
import { getSocialProof, getViewerState } from "@/lib/interactions";

const detailInclude = {
  posts: {
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      user: { select: { username: true, name: true, avatarUrl: true, image: true } },
      _count: { select: { comments: true } },
    },
  },
} satisfies Prisma.FoodItemInclude;

export type FoodItemDetail = Prisma.FoodItemGetPayload<{ include: typeof detailInclude }> & {
  liked: boolean;
  saved: boolean;
  likeCount: number;
  saveCount: number;
  socialProof: string | null;
};

/** Everything the /item/[id] page needs. Wrapped in cache() so metadata and page share one query. */
export const getItemDetail = cache(async (id: string, viewerId: string | null): Promise<FoodItemDetail | null> => {
  const item = await prisma.foodItem.findUnique({ where: { id }, include: detailInclude });
  if (!item) return null;
  const [state, proof, likeCount, saveCount] = await Promise.all([
    getViewerState(viewerId, [id]),
    getSocialProof(viewerId, [id]),
    prisma.interaction.count({ where: { foodItemId: id, type: InteractionType.LIKE } }),
    prisma.interaction.count({ where: { foodItemId: id, type: InteractionType.SAVE } }),
  ]);
  return {
    ...item,
    liked: state.get(id)?.liked ?? false,
    saved: state.get(id)?.saved ?? false,
    likeCount,
    saveCount,
    socialProof: proof.get(id) ?? null,
  };
});
