import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ItemType, PriceTier, type Prisma } from "@/lib/generated/prisma/client";

/** Shape the UI receives for a card. Dates are omitted so it serializes cleanly. */
export type FoodItemSummary = {
  id: string;
  type: ItemType;
  title: string;
  description: string | null;
  imageUrl: string | null;
  cuisine: string;
  tags: string[];
  cookTimeMins: number | null;
  calories: number | null;
  proteinGrams: number | null;
  neighborhood: string | null;
  priceTier: PriceTier;
  avgRating: number;
  reviewCount: number;
};

export type FoodListResponse = {
  items: FoodItemSummary[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 50;

/** Query string for GET /api/food. Empty strings are treated as "not set". */
export const FoodQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  cuisine: z.string().trim().max(50).optional(),
  type: z.enum(ItemType).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
export type FoodQuery = z.infer<typeof FoodQuerySchema>;

/** Body for POST /api/food. */
export const CreateFoodItemSchema = z.object({
  type: z.enum(ItemType).default(ItemType.RECIPE),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  imageUrl: z.url().optional(),
  cuisine: z.string().trim().min(1).max(50),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  cookTimeMins: z.number().int().min(0).max(24 * 60).optional(),
  calories: z.number().int().min(0).max(10000).optional(),
  proteinGrams: z.number().int().min(0).max(1000).optional(),
  ingredients: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
  instructions: z.string().trim().max(20000).optional(),
  locationName: z.string().trim().max(120).optional(),
  address: z.string().trim().max(200).optional(),
  neighborhood: z.string().trim().max(80).optional(),
  priceTier: z.enum(PriceTier).default(PriceTier.MODERATE),
});
export type CreateFoodItemInput = z.infer<typeof CreateFoodItemSchema>;

const summarySelect = {
  id: true,
  type: true,
  title: true,
  description: true,
  imageUrl: true,
  cuisine: true,
  tags: true,
  cookTimeMins: true,
  calories: true,
  proteinGrams: true,
  neighborhood: true,
  priceTier: true,
  avgRating: true,
  reviewCount: true,
} satisfies Prisma.FoodItemSelect;

function buildWhere({ q, cuisine, type }: FoodQuery): Prisma.FoodItemWhereInput {
  const where: Prisma.FoodItemWhereInput = {};
  if (cuisine && cuisine !== "All") where.cuisine = { equals: cuisine, mode: "insensitive" };
  if (type) where.type = type;
  if (q) {
    // Match the old prototype (title or cuisine) plus description, neighborhood and exact tags.
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { cuisine: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { neighborhood: { contains: q, mode: "insensitive" } },
      { tags: { has: toTagCase(q) } },
    ];
  }
  return where;
}

/** Seed tags are Title Case ("High Protein"), so normalize a search term to match. */
function toTagCase(s: string): string {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function getFoodItems(query: FoodQuery): Promise<FoodListResponse> {
  const where = buildWhere(query);
  const skip = (query.page - 1) * query.pageSize;
  const [items, total] = await prisma.$transaction([
    prisma.foodItem.findMany({
      where,
      select: summarySelect,
      orderBy: [{ avgRating: "desc" }, { reviewCount: "desc" }, { title: "asc" }],
      skip,
      take: query.pageSize,
    }),
    prisma.foodItem.count({ where }),
  ]);
  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    hasMore: skip + items.length < total,
  };
}

/** Distinct cuisines, most items first, for the filter pills. */
export async function getCuisines(): Promise<string[]> {
  const groups = await prisma.foodItem.groupBy({
    by: ["cuisine"],
    _count: { cuisine: true },
    orderBy: [{ _count: { cuisine: "desc" } }, { cuisine: "asc" }],
  });
  return groups.map((g) => g.cuisine);
}

export async function createFoodItem(input: CreateFoodItemInput): Promise<FoodItemSummary> {
  return prisma.foodItem.create({ data: input, select: summarySelect });
}
