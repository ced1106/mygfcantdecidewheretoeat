import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { InteractionRequestSchema, setInteraction, type InteractionResponse } from "@/lib/interactions";

/**
 * POST /api/interactions  { foodItemId, type: "LIKE" | "SAVE", active: boolean }
 *                      or { foodItemId, type: "VIEW" | "SHARE" }
 * Sets the interaction to the requested state and returns fresh counts.
 */
export async function POST(request: Request): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = InteractionRequestSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid interaction", issues: parsed.error.issues }, { status: 400 });
  }

  const exists = await prisma.foodItem.findUnique({ where: { id: parsed.data.foodItemId }, select: { id: true } });
  if (!exists) return Response.json({ error: "Food item not found" }, { status: 404 });

  const body: InteractionResponse = await setInteraction(authResult.userId, parsed.data);
  return Response.json(body);
}
