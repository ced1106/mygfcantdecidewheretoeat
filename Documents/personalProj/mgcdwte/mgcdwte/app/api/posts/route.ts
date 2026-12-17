import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { createPost, getFeed, type FeedResponse, type PostView } from "@/lib/posts";

const PageSchema = z.coerce.number().int().min(1).max(100).default(1);

/** GET /api/posts?page=1  The signed-in user's social feed. */
export async function GET(request: NextRequest): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;
  const page = PageSchema.safeParse(request.nextUrl.searchParams.get("page") ?? undefined);
  if (!page.success) return Response.json({ error: "Invalid page" }, { status: 400 });
  const body: FeedResponse = await getFeed(authResult.userId, page.data);
  return Response.json(body);
}

/**
 * POST /api/posts  Create a check-in.
 * { caption, rating?, imageUrl?, foodItemId? | newFoodItem?: { type, title, cuisine, neighborhood? } }
 */
export async function POST(request: Request): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;
  const json = await readJson(request);
  if (!json.ok) return json.response;
  try {
    const post: PostView = await createPost(authResult.userId, json.body);
    return Response.json(post, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
