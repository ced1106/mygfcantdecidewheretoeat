import { z } from "zod";
import { parseCraving } from "@/lib/ai";
import { readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import type { ParsedCraving } from "@/lib/craving-parse";
import { getVocabulary } from "@/lib/food";

const BodySchema = z.object({ prompt: z.string().trim().min(2, "Tell us what you're craving").max(300) });

/**
 * POST /api/ai/parse-craving  { prompt }
 * -> { filters: CravingFilters, summary, source: "ai" | "keywords" }
 * Signed-in only, since each call can cost money.
 */
export async function POST(request: Request): Promise<Response> {
  const authResult = await requireApiUser();
  if ("response" in authResult) return authResult.response;
  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = BodySchema.safeParse(json.body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid prompt" }, { status: 400 });
  }
  const result: ParsedCraving = await parseCraving(parsed.data.prompt, await getVocabulary());
  return Response.json(result);
}
