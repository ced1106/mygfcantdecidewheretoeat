/**
 * Pure helpers for turning a craving into CravingFilters. No network or
 * database here, so both pieces are unit-tested (lib/craving-parse.test.ts):
 *   - normalizeModelOutput(): clamps the LLM's answer to our real vocabulary,
 *     so it can never filter by a cuisine or tag that doesn't exist.
 *   - parseCravingWithKeywords(): a deterministic fallback used when no
 *     Anthropic credentials are configured or the model call fails.
 */
import { z } from "zod";
import type { CravingFilters } from "./craving";

/** What the model must return. Every field is required (nullable when unknown) for reliable structured output. */
export const ModelCravingSchema = z.object({
  summary: z.string().describe("A short phrase restating what the user wants, e.g. 'warm, high-protein, quick, no mushrooms'"),
  cuisines: z.array(z.string()).describe("Only cuisines from the allowed list"),
  includedIngredients: z.array(z.string()).describe("Ingredients the user explicitly wants, lowercase"),
  excludedIngredients: z.array(z.string()).describe("Ingredients the user wants to avoid, lowercase"),
  moodTags: z.array(z.string()).describe("Only tags from the allowed list"),
  maxCookTimeMins: z.number().nullable(),
  minProteinGrams: z.number().nullable(),
  maxPriceTier: z.enum(["BUDGET", "MODERATE", "UPSCALE", "FINE_DINING"]).nullable(),
  itemType: z.enum(["RECIPE", "RESTAURANT", "ANY"]),
});
export type ModelCraving = z.infer<typeof ModelCravingSchema>;

export type Vocabulary = { cuisines: string[]; tags: string[] };

export type ParsedCraving = {
  filters: CravingFilters;
  summary: string;
  /** "ai" when Claude parsed it, "keywords" for the built-in fallback. */
  source: "ai" | "keywords";
};

const clean = (s: string): string => s.trim().replace(/\s+/g, " ");

/** Map free text onto a known value, case-insensitively; unknown values are dropped. */
function pickKnown(values: string[], known: string[]): string[] {
  const byLower = new Map(known.map((k) => [k.toLowerCase(), k]));
  const out = new Set<string>();
  for (const v of values) {
    const hit = byLower.get(clean(v).toLowerCase());
    if (hit) out.add(hit);
  }
  return [...out];
}

function ingredients(values: string[]): string[] {
  return [...new Set(values.map((v) => clean(v).toLowerCase()).filter((v) => v.length > 1 && v.length <= 40))].slice(0, 10);
}

const positiveOrNull = (n: number | null, max: number): number | null =>
  n == null || !Number.isFinite(n) || n <= 0 ? null : Math.min(max, Math.round(n));

/** Turn the model's answer into filters we trust. */
export function normalizeModelOutput(raw: ModelCraving, vocab: Vocabulary): ParsedCraving {
  const filters: CravingFilters = {
    cuisines: pickKnown(raw.cuisines, vocab.cuisines),
    includedIngredients: ingredients(raw.includedIngredients),
    excludedIngredients: ingredients(raw.excludedIngredients),
    moodTags: pickKnown(raw.moodTags, vocab.tags),
    maxCookTimeMins: positiveOrNull(raw.maxCookTimeMins, 24 * 60),
    minProteinGrams: positiveOrNull(raw.minProteinGrams, 200),
    maxPriceTier: raw.maxPriceTier,
    itemType: raw.itemType,
  };
  return { filters: compact(filters), summary: clean(raw.summary).slice(0, 120), source: "ai" };
}

/** Drop empty arrays and nulls so the filter chips only show what matters. */
export function compact(f: CravingFilters): CravingFilters {
  const out: CravingFilters = { itemType: f.itemType ?? "ANY" };
  if (f.cuisines?.length) out.cuisines = f.cuisines;
  if (f.includedIngredients?.length) out.includedIngredients = f.includedIngredients;
  if (f.excludedIngredients?.length) out.excludedIngredients = f.excludedIngredients;
  if (f.moodTags?.length) out.moodTags = f.moodTags;
  if (f.maxCookTimeMins != null) out.maxCookTimeMins = f.maxCookTimeMins;
  if (f.minProteinGrams != null) out.minProteinGrams = f.minProteinGrams;
  if (f.maxPriceTier) out.maxPriceTier = f.maxPriceTier;
  return out;
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordMatch = (text: string, phrase: string): boolean =>
  new RegExp(`(^|[^a-z])${escape(phrase.toLowerCase())}($|[^a-z])`).test(text);

/** Simple, predictable keyword parser. Good enough to demo without an API key. */
export function parseCravingWithKeywords(prompt: string, vocab: Vocabulary): ParsedCraving {
  const text = prompt.toLowerCase();
  const parts: string[] = [];

  // "no mushrooms", "without cilantro", "not spicy", "hold the onions"
  const excluded = [...text.matchAll(/\b(?:no|without|not|hold the|avoid|allergic to)\s+([a-z][a-z ]{1,30}?)(?=[,.;!?]|\band\b|\bor\b|$)/g)].map(
    (m) => m[1],
  );
  const excludedSet = new Set(excluded.map((e) => e.trim()));

  const cuisines = vocab.cuisines.filter((c) => wordMatch(text, c));
  const moodTags = vocab.tags.filter((t) => wordMatch(text, t) && !excludedSet.has(t.toLowerCase()));

  let maxCookTimeMins: number | null = null;
  const minutes = text.match(/(?:under|less than|within|in|<)\s*(\d{1,3})\s*(?:min|mins|minutes)\b/);
  const hours = text.match(/(?:under|less than|within|in|<)\s*(\d)\s*(?:hr|hrs|hour|hours)\b/);
  if (minutes) maxCookTimeMins = Number(minutes[1]);
  else if (hours) maxCookTimeMins = Number(hours[1]) * 60;
  else if (/\b(quick|fast|speedy)\b/.test(text)) maxCookTimeMins = 30;

  const grams = text.match(/(\d{2,3})\s*g(?:rams)?\s*(?:of\s*)?protein/);
  const minProteinGrams = grams ? Number(grams[1]) : /high[- ]?protein|protein[- ]?packed|gains/.test(text) ? 30 : null;

  let maxPriceTier: CravingFilters["maxPriceTier"] = null;
  if (/\b(cheap|budget|inexpensive|broke)\b/.test(text)) maxPriceTier = "BUDGET";
  else if (/\b(affordable|not too expensive|reasonable)\b/.test(text)) maxPriceTier = "MODERATE";

  let itemType: CravingFilters["itemType"] = "ANY";
  if (/\b(cook|make|recipe|at home|homemade)\b/.test(text)) itemType = "RECIPE";
  else if (/\b(restaurant|go out|eat out|spot|place|takeout|take-out|order|nearby|delivery)\b/.test(text)) itemType = "RESTAURANT";

  if (cuisines.length) parts.push(cuisines.join(" or "));
  if (moodTags.length) parts.push(moodTags.map((t) => t.toLowerCase()).join(", "));
  if (maxCookTimeMins) parts.push(`under ${maxCookTimeMins} min`);
  if (minProteinGrams) parts.push(`${minProteinGrams}g+ protein`);
  if (excluded.length) parts.push(`no ${excluded.map((e) => e.trim()).join(", no ")}`);

  return {
    filters: compact({
      cuisines,
      moodTags,
      excludedIngredients: ingredients(excluded),
      maxCookTimeMins,
      minProteinGrams,
      maxPriceTier,
      itemType,
    }),
    summary: parts.join(", ") || clean(prompt).slice(0, 120),
    source: "keywords",
  };
}
