import { z } from "zod";

/**
 * Structured filters, produced either by the UI (pills, search) or by the AI
 * craving parser (Step 7). Shared by /api/recommendations and the scorer.
 */
export const CravingFilterSchema = z.object({
  cuisines: z.array(z.string()).optional(),
  includedIngredients: z.array(z.string()).optional(),
  excludedIngredients: z.array(z.string()).optional(),
  moodTags: z.array(z.string()).optional(),
  maxCookTimeMins: z.number().nullable().optional(),
  minProteinGrams: z.number().nullable().optional(),
  maxPriceTier: z.enum(["BUDGET", "MODERATE", "UPSCALE", "FINE_DINING"]).nullable().optional(),
  itemType: z.enum(["RECIPE", "RESTAURANT", "ANY"]).default("ANY"),
});
export type CravingFilters = z.infer<typeof CravingFilterSchema>;

/** UI-only filters layered on top of craving filters. */
export type FeedFilters = Partial<CravingFilters> & {
  /** Free-text search box. */
  search?: string;
  /** The cuisine pill ("All" or missing means no filter). */
  cuisine?: string;
};

const list = (v: string | null): string[] | undefined => {
  const items = v
    ?.split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  return items && items.length > 0 ? items : undefined;
};
const num = (v: string | null): number | undefined => {
  if (v == null || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** Reads FeedFilters from a query string. Unknown or malformed values are ignored. */
export function feedFiltersFromSearchParams(params: URLSearchParams): FeedFilters {
  const tier = params.get("maxPriceTier");
  const type = params.get("itemType") ?? params.get("type");
  return {
    search: params.get("q")?.trim().slice(0, 100) || undefined,
    cuisine: params.get("cuisine")?.trim().slice(0, 50) || undefined,
    cuisines: list(params.get("cuisines")),
    includedIngredients: list(params.get("includedIngredients")),
    excludedIngredients: list(params.get("excludedIngredients")),
    moodTags: list(params.get("moodTags")),
    maxCookTimeMins: num(params.get("maxCookTimeMins")),
    minProteinGrams: num(params.get("minProteinGrams")),
    maxPriceTier:
      tier === "BUDGET" || tier === "MODERATE" || tier === "UPSCALE" || tier === "FINE_DINING" ? tier : undefined,
    itemType: type === "RECIPE" || type === "RESTAURANT" ? type : "ANY",
  };
}

/** The inverse, for building /api/recommendations URLs on the client. */
export function feedFiltersToSearchParams(f: FeedFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.search) p.set("q", f.search);
  if (f.cuisine && f.cuisine !== "All") p.set("cuisine", f.cuisine);
  if (f.cuisines?.length) p.set("cuisines", f.cuisines.join(","));
  if (f.includedIngredients?.length) p.set("includedIngredients", f.includedIngredients.join(","));
  if (f.excludedIngredients?.length) p.set("excludedIngredients", f.excludedIngredients.join(","));
  if (f.moodTags?.length) p.set("moodTags", f.moodTags.join(","));
  if (f.maxCookTimeMins != null) p.set("maxCookTimeMins", String(f.maxCookTimeMins));
  if (f.minProteinGrams != null) p.set("minProteinGrams", String(f.minProteinGrams));
  if (f.maxPriceTier) p.set("maxPriceTier", f.maxPriceTier);
  if (f.itemType && f.itemType !== "ANY") p.set("itemType", f.itemType);
  return p;
}
