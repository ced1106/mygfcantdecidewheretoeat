import { z } from "zod";
import { errorResponse, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { setPostLike } from "@/lib/posts";

const BodySchema = z.object({ active: z.boolean() });

/** POST /api/posts/:id/like  { active: boolean } */
export async function POST(request: Request, ctx: RouteContext<"/api/posts/[id]/like">): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;
  const { id } = await ctx.params;
  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = BodySchema.safeParse(json.body);
  if (!parsed.success) return Response.json({ error: "Expected { active: boolean }" }, { status: 400 });
  try {
    return Response.json(await setPostLike(authResult.userId, id, parsed.data.active));
  } catch (error) {
    return errorResponse(error);
  }
}
