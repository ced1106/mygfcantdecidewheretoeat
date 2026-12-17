import { errorResponse, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { addComment, getComments, type CommentView } from "@/lib/posts";

/** GET /api/posts/:id/comments  Oldest first. */
export async function GET(_request: Request, ctx: RouteContext<"/api/posts/[id]/comments">): Promise<Response> {
  const { id } = await ctx.params;
  const comments: CommentView[] = await getComments(id);
  return Response.json({ comments });
}

/** POST /api/posts/:id/comments  { content } */
export async function POST(request: Request, ctx: RouteContext<"/api/posts/[id]/comments">): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;
  const { id } = await ctx.params;
  const json = await readJson(request);
  if (!json.ok) return json.response;
  try {
    const comment: CommentView = await addComment(authResult.userId, id, json.body);
    return Response.json(comment, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
