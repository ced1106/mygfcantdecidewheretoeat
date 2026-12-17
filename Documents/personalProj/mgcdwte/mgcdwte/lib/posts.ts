import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { InteractionType, ItemType, type Prisma } from "@/lib/generated/prisma/client";
import { INTERACTION_WEIGHTS } from "@/lib/interactions";
import { isAllowedImageUrl } from "@/lib/uploads";

// ---------- Types shared with the client ----------

/** A post as the UI sees it. Dates are ISO strings so it can cross to client components. */
export type PostView = {
  id: string;
  caption: string;
  imageUrl: string | null;
  rating: number | null;
  createdAt: string;
  user: { username: string; name: string | null; avatarUrl: string | null };
  foodItem: { id: string; title: string; type: ItemType; cuisine: string } | null;
  likeCount: number;
  commentCount: number;
  likedByViewer: boolean;
};

export type FeedSource = "network" | "community";

export type FeedResponse = {
  posts: PostView[];
  page: number;
  hasMore: boolean;
  /** "community" when the viewer's network has no posts yet and we show everyone's. */
  source: FeedSource;
};

export type CommentView = {
  id: string;
  content: string;
  createdAt: string;
  user: { username: string; name: string | null; avatarUrl: string | null };
};

// ---------- Validation ----------

const NewFoodItemSchema = z.object({
  type: z.enum(ItemType),
  title: z.string().trim().min(1, "Name the dish or place").max(120),
  cuisine: z.string().trim().min(1, "Pick a cuisine").max(50),
  neighborhood: z.string().trim().max(80).optional(),
});

export const CreatePostSchema = z
  .object({
    caption: z.string().trim().min(1, "Say something about it").max(500),
    rating: z.number().min(1).max(5).multipleOf(0.5).nullable().default(null),
    imageUrl: z
      .string()
      .max(500)
      .refine(isAllowedImageUrl, "Upload the photo first")
      .nullable()
      .default(null),
    foodItemId: z.string().min(1).max(40).optional(),
    newFoodItem: NewFoodItemSchema.optional(),
  })
  .refine((v) => !(v.foodItemId && v.newFoodItem), { message: "Pick an existing item or create one, not both" });
export type CreatePostInput = z.input<typeof CreatePostSchema>;

export const CreateCommentSchema = z.object({ content: z.string().trim().min(1).max(500) });

export const FEED_PAGE_SIZE = 10;
/** How many recent network posts we rank in memory. Plenty for a friend graph at this scale. */
const FEED_WINDOW = 200;

// ---------- Mapping ----------

const postInclude = (viewerId: string | null) =>
  ({
    user: { select: { username: true, name: true, avatarUrl: true, image: true } },
    foodItem: { select: { id: true, title: true, type: true, cuisine: true } },
    _count: { select: { comments: true, likes: true } },
    likes: { where: { userId: viewerId ?? "__none__" }, select: { userId: true } },
  }) satisfies Prisma.PostInclude;

type PostRow = Prisma.PostGetPayload<{ include: ReturnType<typeof postInclude> }>;

function toPostView(row: PostRow): PostView {
  return {
    id: row.id,
    caption: row.caption,
    imageUrl: row.imageUrl || null,
    rating: row.rating,
    createdAt: row.createdAt.toISOString(),
    user: {
      username: row.user.username,
      name: row.user.name,
      avatarUrl: row.user.avatarUrl ?? row.user.image,
    },
    foodItem: row.foodItem,
    likeCount: row._count.likes,
    commentCount: row._count.comments,
    likedByViewer: row.likes.length > 0,
  };
}

// ---------- Feed ----------

/**
 * Posts from people the viewer follows (plus their own), newest day first.
 * Within each 24-hour window, closer friends (Follow.closenessScore) rank higher.
 * Falls back to everyone's posts when the network has none.
 */
export async function getFeed(viewerId: string, page = 1): Promise<FeedResponse> {
  const follows = await prisma.follow.findMany({
    where: { followerId: viewerId },
    select: { followingId: true, closenessScore: true },
  });
  const closeness = new Map(follows.map((f) => [f.followingId, f.closenessScore]));
  const authorIds = [viewerId, ...closeness.keys()];

  const networkRows = await prisma.post.findMany({
    where: { userId: { in: authorIds } },
    orderBy: { createdAt: "desc" },
    take: FEED_WINDOW,
    include: postInclude(viewerId),
  });

  if (networkRows.length === 0) {
    const rows = await prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * FEED_PAGE_SIZE,
      take: FEED_PAGE_SIZE + 1,
      include: postInclude(viewerId),
    });
    return {
      posts: rows.slice(0, FEED_PAGE_SIZE).map(toPostView),
      page,
      hasMore: rows.length > FEED_PAGE_SIZE,
      source: "community",
    };
  }

  const now = Date.now();
  const ranked = networkRows
    .map((row) => ({
      row,
      day: Math.floor((now - row.createdAt.getTime()) / 86_400_000),
      // Your own posts rank like a close friend's.
      closeness: row.userId === viewerId ? 2 : (closeness.get(row.userId) ?? 1),
    }))
    .sort((a, b) => a.day - b.day || b.closeness - a.closeness || b.row.createdAt.getTime() - a.row.createdAt.getTime());

  const start = (page - 1) * FEED_PAGE_SIZE;
  return {
    posts: ranked.slice(start, start + FEED_PAGE_SIZE).map((r) => toPostView(r.row)),
    page,
    hasMore: start + FEED_PAGE_SIZE < ranked.length,
    source: "network",
  };
}

// ---------- Mutations ----------

export class PostError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Creates a check-in: optionally a new FoodItem, the Post, a CHECK_IN
 * Interaction (weight 5), and an updated rating on the item. One transaction.
 */
export async function createPost(userId: string, raw: unknown): Promise<PostView> {
  const parsed = CreatePostSchema.safeParse(raw);
  if (!parsed.success) throw new PostError(parsed.error.issues[0]?.message ?? "Invalid post", 400);
  const input = parsed.data;

  const id = await prisma.$transaction(async (tx) => {
    let foodItemId = input.foodItemId ?? null;

    if (foodItemId) {
      const exists = await tx.foodItem.findUnique({ where: { id: foodItemId }, select: { id: true } });
      if (!exists) throw new PostError("That dish or place no longer exists", 404);
    } else if (input.newFoodItem) {
      const { type, title, cuisine, neighborhood } = input.newFoodItem;
      const created = await tx.foodItem.create({
        data: {
          type,
          title,
          cuisine,
          neighborhood: type === ItemType.RESTAURANT ? (neighborhood ?? null) : null,
          locationName: type === ItemType.RESTAURANT ? title : null,
        },
        select: { id: true },
      });
      foodItemId = created.id;
    }

    const post = await tx.post.create({
      data: { userId, foodItemId, caption: input.caption, imageUrl: input.imageUrl ?? "", rating: input.rating },
      select: { id: true },
    });

    if (foodItemId) {
      await tx.interaction.upsert({
        where: { userId_foodItemId_type: { userId, foodItemId, type: InteractionType.CHECK_IN } },
        update: { createdAt: new Date() },
        create: { userId, foodItemId, type: InteractionType.CHECK_IN, weight: INTERACTION_WEIGHTS.CHECK_IN },
      });
      const item = await tx.foodItem.findUniqueOrThrow({
        where: { id: foodItemId },
        select: { avgRating: true, reviewCount: true },
      });
      const reviewCount = item.reviewCount + 1;
      // Running average; unrated check-ins still count as a check-in but don't move the rating.
      const avgRating =
        input.rating == null
          ? item.avgRating
          : item.reviewCount === 0 || item.avgRating === 0
            ? input.rating
            : (item.avgRating * item.reviewCount + input.rating) / reviewCount;
      await tx.foodItem.update({
        where: { id: foodItemId },
        data: { reviewCount, avgRating: Math.round(avgRating * 100) / 100 },
      });
    }
    return post.id;
  });

  const row = await prisma.post.findUniqueOrThrow({ where: { id }, include: postInclude(userId) });
  return toPostView(row);
}

/** Interacting with a friend's post nudges how close you are to them (capped at 5). */
async function bumpCloseness(viewerId: string, authorId: string, amount: number): Promise<void> {
  if (viewerId === authorId) return;
  const follow = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId: viewerId, followingId: authorId } },
    select: { closenessScore: true },
  });
  if (!follow) return;
  await prisma.follow.update({
    where: { followerId_followingId: { followerId: viewerId, followingId: authorId } },
    data: { closenessScore: Math.min(5, follow.closenessScore + amount) },
  });
}

export async function setPostLike(
  viewerId: string,
  postId: string,
  active: boolean,
): Promise<{ liked: boolean; likeCount: number }> {
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { userId: true } });
  if (!post) throw new PostError("Post not found", 404);
  if (active) {
    const existing = await prisma.postLike.findUnique({ where: { userId_postId: { userId: viewerId, postId } } });
    if (!existing) {
      await prisma.postLike.create({ data: { userId: viewerId, postId } });
      await bumpCloseness(viewerId, post.userId, 0.1);
    }
  } else {
    await prisma.postLike.deleteMany({ where: { userId: viewerId, postId } });
  }
  const likeCount = await prisma.postLike.count({ where: { postId } });
  return { liked: active, likeCount };
}

const commentInclude = {
  user: { select: { username: true, name: true, avatarUrl: true, image: true } },
} satisfies Prisma.CommentInclude;

function toCommentView(c: Prisma.CommentGetPayload<{ include: typeof commentInclude }>): CommentView {
  return {
    id: c.id,
    content: c.content,
    createdAt: c.createdAt.toISOString(),
    user: { username: c.user.username, name: c.user.name, avatarUrl: c.user.avatarUrl ?? c.user.image },
  };
}

export async function getComments(postId: string): Promise<CommentView[]> {
  const rows = await prisma.comment.findMany({
    where: { postId },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: commentInclude,
  });
  return rows.map(toCommentView);
}

export async function addComment(viewerId: string, postId: string, raw: unknown): Promise<CommentView> {
  const parsed = CreateCommentSchema.safeParse(raw);
  if (!parsed.success) throw new PostError("Comments must be 1 to 500 characters", 400);
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { userId: true } });
  if (!post) throw new PostError("Post not found", 404);
  const row = await prisma.comment.create({
    data: { postId, userId: viewerId, content: parsed.data.content },
    include: commentInclude,
  });
  await bumpCloseness(viewerId, post.userId, 0.2);
  return toCommentView(row);
}
