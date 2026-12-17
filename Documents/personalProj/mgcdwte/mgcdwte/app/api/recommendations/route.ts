import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { feedFiltersFromSearchParams } from "@/lib/craving";
import { getPersonalizedFeed, type RecommendationResponse } from "@/lib/recommendations";

const PagingSchema = z.object({
  page: z.coerce.number().int().min(1).max(100).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(24),
});

/**
 * GET /api/recommendations
 *   ?q=&cuisine=                       UI search box and cuisine pill
 *   &cuisines=&moodTags=&includedIngredients=&excludedIngredients=   comma lists
 *   &maxCookTimeMins=&minProteinGrams=&maxPriceTier=&itemType=       from the AI parser
 *   &page=&pageSize=
 */
export async function GET(request: NextRequest): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;

  const params = request.nextUrl.searchParams;
  const paging = PagingSchema.safeParse({
    page: params.get("page") || undefined,
    pageSize: params.get("pageSize") || undefined,
  });
  if (!paging.success) return Response.json({ error: "Invalid paging" }, { status: 400 });

  const body: RecommendationResponse = await getPersonalizedFeed(
    authResult.userId,
    feedFiltersFromSearchParams(params),
    paging.data.page,
    paging.data.pageSize,
  );
  return Response.json(body);
}
