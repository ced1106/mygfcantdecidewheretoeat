import type { NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUserId, requireApiUser } from "@/lib/auth";
import {
  CreateFoodItemSchema,
  FoodQuerySchema,
  createFoodItem,
  getFoodItems,
  type FoodItemSummary,
  type FoodListResponse,
} from "@/lib/food";

type ErrorResponse = { error: string; issues?: z.core.$ZodIssue[] };

/** GET /api/food?q=&cuisine=&type=RECIPE|RESTAURANT&page=1&pageSize=24 */
export async function GET(request: NextRequest): Promise<Response> {
  const params = Object.fromEntries(
    [...request.nextUrl.searchParams.entries()].filter(([, v]) => v.trim() !== ""),
  );
  const parsed = FoodQuerySchema.safeParse(params);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid query parameters", issues: parsed.error.issues } satisfies ErrorResponse,
      { status: 400 },
    );
  }
  const body: FoodListResponse = await getFoodItems(parsed.data, await getSessionUserId());
  return Response.json(body);
}

/** POST /api/food creates a recipe or restaurant. Requires a signed-in user. */
export async function POST(request: Request): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" } satisfies ErrorResponse, { status: 400 });
  }
  const parsed = CreateFoodItemSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid food item", issues: parsed.error.issues } satisfies ErrorResponse,
      { status: 400 },
    );
  }
  const item: FoodItemSummary = await createFoodItem(parsed.data);
  return Response.json(item, { status: 201 });
}
