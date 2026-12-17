/**
 * Pure, deterministic scoring for the hybrid recommender. No database access
 * here, so it can be unit-tested directly (see lib/scoring.test.ts).
 * lib/recommendations.ts loads the data and calls scoreCandidates().
 *
 *   score = content (≤40) + social (≤35) + collaborative (≤25) + quality (≤5)
 */
import type { FeedFilters } from "./craving";

export type PriceTierName = "BUDGET" | "MODERATE" | "UPSCALE" | "FINE_DINING";
const PRICE_ORDER: Record<PriceTierName, number> = { BUDGET: 0, MODERATE: 1, UPSCALE: 2, FINE_DINING: 3 };

export const MAX_CONTENT = 40;
export const MAX_SOCIAL = 35;
export const MAX_COLLABORATIVE = 25;
export const MAX_QUALITY = 5;

/** The subset of FoodItem the scorer needs. */
export type Candidate = {
  id: string;
  type: "RECIPE" | "RESTAURANT";
  title: string;
  description: string | null;
  cuisine: string;
  tags: string[];
  ingredients: string[];
  cookTimeMins: number | null;
  calories: number | null;
  proteinGrams: number | null;
  neighborhood: string | null;
  priceTier: PriceTierName;
  avgRating: number;
};

export type UserProfile = {
  favoriteCuisines: string[];
  dietaryTags: string[];
  dislikedItems: string[];
  healthGoal: string | null;
};

export type ScoringContext = {
  user: UserProfile;
  /** itemId -> people the user follows who SAVEd or CHECKed_IN it. */
  friendSignals: Map<string, Array<{ username: string; closeness: number }>>;
  /** itemId -> summed Jaccard similarity of taste twins who liked/saved/checked in. */
  twinSignals: Map<string, number>;
  /** Sum of similarity over all K taste twins (0 when there are none). */
  totalTwinSimilarity: number;
  filters?: FeedFilters;
};

export type ScoreBreakdown = { content: number; social: number; collaborative: number; quality: number };

export type ScoredCandidate = {
  id: string;
  score: number;
  matchPercent: number;
  matchReason: string;
  breakdown: ScoreBreakdown;
};

// ---------- Text matching helpers ----------

const norm = (s: string): string => s.trim().toLowerCase();
/** "Mushrooms" -> "mushroom", "Tomatoes" -> "tomato", so plurals still match. */
const stem = (s: string): string => norm(s).replace(/(es|s)$/, "");

/** True when any of the item's ingredients or tags mention the term. */
export function mentions(item: Pick<Candidate, "ingredients" | "tags" | "title">, term: string): boolean {
  const t = stem(term);
  if (t.length < 2) return false;
  return [...item.ingredients, ...item.tags, item.title].some((field) => norm(field).includes(t));
}

const hasTag = (item: Candidate, tag: string): boolean => item.tags.some((t) => norm(t) === norm(tag));

/**
 * Does the item satisfy one dietary need? We only include items that say so,
 * because an unlabeled dish might not be safe. Vegan also counts as
 * vegetarian and dairy-free, and a restaurant tagged "<Diet> Options" counts.
 */
export function meetsDiet(item: Candidate, diet: string): boolean {
  if (hasTag(item, diet)) return true;
  const d = norm(diet);
  if ((d === "vegetarian" || d === "dairy-free") && hasTag(item, "Vegan")) return true;
  return item.type === "RESTAURANT" && hasTag(item, `${diet} Options`);
}

// ---------- 1. Hard exclusion ----------

export function isExcluded(item: Candidate, user: UserProfile, filters: FeedFilters = {}): boolean {
  if (user.dislikedItems.some((d) => mentions(item, d))) return true;
  if (filters.excludedIngredients?.some((d) => mentions(item, d))) return true;
  if (!user.dietaryTags.every((diet) => meetsDiet(item, diet))) return true;

  if (filters.itemType && filters.itemType !== "ANY" && item.type !== filters.itemType) return true;
  if (filters.cuisine && filters.cuisine !== "All" && norm(filters.cuisine) !== norm(item.cuisine)) return true;
  if (filters.cuisines?.length && !filters.cuisines.some((c) => norm(c) === norm(item.cuisine))) return true;
  if (filters.includedIngredients?.length && !filters.includedIngredients.every((i) => mentions(item, i))) return true;

  // Cook time and protein only constrain recipes; price only constrains restaurants.
  if (item.type === "RECIPE") {
    if (filters.maxCookTimeMins != null && (item.cookTimeMins == null || item.cookTimeMins > filters.maxCookTimeMins))
      return true;
    if (filters.minProteinGrams != null && (item.proteinGrams == null || item.proteinGrams < filters.minProteinGrams))
      return true;
  } else if (filters.maxPriceTier && PRICE_ORDER[item.priceTier] > PRICE_ORDER[filters.maxPriceTier]) {
    return true;
  }

  if (filters.search) {
    const q = norm(filters.search);
    const haystack = [item.title, item.cuisine, item.description ?? "", item.neighborhood ?? "", ...item.tags];
    if (!haystack.some((h) => norm(h).includes(q))) return true;
  }
  return false;
}

// ---------- 2. Content score ----------

const HEALTH_GOAL_LABEL: Record<string, string> = {
  HIGH_PROTEIN: "High Protein",
  LOW_CALORIE: "Lighter Pick",
  COMFORT: "Comfort Food",
};

export function matchesHealthGoal(item: Candidate, goal: string | null): boolean {
  switch (goal) {
    case "HIGH_PROTEIN":
      return (item.proteinGrams ?? 0) >= 35 || hasTag(item, "High Protein");
    case "LOW_CALORIE":
      return (item.calories != null && item.calories <= 550) || hasTag(item, "Low Calorie");
    case "COMFORT":
      return hasTag(item, "Comforting") || hasTag(item, "Comfort Food");
    default:
      return false;
  }
}

function contentScore(item: Candidate, ctx: ScoringContext, reasons: string[]): number {
  let pts = 0;
  if (ctx.user.favoriteCuisines.some((c) => norm(c) === norm(item.cuisine))) {
    pts += 20;
    reasons.push(`You love ${item.cuisine}`);
  }
  if (matchesHealthGoal(item, ctx.user.healthGoal)) {
    pts += 15;
    reasons.push(HEALTH_GOAL_LABEL[ctx.user.healthGoal ?? ""] ?? "Fits your goal");
  }
  const moods = (ctx.filters?.moodTags ?? []).filter((m) => hasTag(item, m) || mentions(item, m));
  if (moods.length > 0) {
    pts += 5 * moods.length;
    reasons.unshift(moods.join(" & ")); // what they just asked for goes first
  }
  return Math.min(MAX_CONTENT, pts);
}

// ---------- 3. Social graph ----------

function socialScore(item: Candidate, ctx: ScoringContext, reasons: string[]): number {
  const friends = ctx.friendSignals.get(item.id) ?? [];
  if (friends.length === 0) return 0;
  const sorted = [...friends].sort((a, b) => b.closeness - a.closeness || a.username.localeCompare(b.username));
  const pts = sorted.reduce((sum, f) => sum + 10 * f.closeness, 0);
  const extra = sorted.length - 1;
  reasons.push(`Saved by @${sorted[0].username}${extra > 0 ? ` +${extra}` : ""}`);
  return Math.min(MAX_SOCIAL, pts);
}

// ---------- 4. Collaborative filtering ----------

function collaborativeScore(item: Candidate, ctx: ScoringContext, reasons: string[]): number {
  if (ctx.totalTwinSimilarity <= 0) return 0;
  const share = (ctx.twinSignals.get(item.id) ?? 0) / ctx.totalTwinSimilarity;
  if (share <= 0) return 0;
  if (share >= 0.3) reasons.push("Taste twins love it");
  return MAX_COLLABORATIVE * Math.min(1, share);
}

// ---------- Putting it together ----------

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Scores and sorts candidates, best first. Ties break on rating, then title,
 * so the order is fully deterministic.
 */
export function scoreCandidates(candidates: Candidate[], ctx: ScoringContext): ScoredCandidate[] {
  // The best score this user could get, given what signals exist for them.
  const attainable =
    MAX_CONTENT +
    (ctx.friendSignals.size > 0 ? MAX_SOCIAL : 0) +
    (ctx.totalTwinSimilarity > 0 ? MAX_COLLABORATIVE : 0);

  const scored = candidates
    .filter((item) => !isExcluded(item, ctx.user, ctx.filters))
    .map((item) => {
      const reasons: string[] = [];
      const breakdown: ScoreBreakdown = {
        content: contentScore(item, ctx, reasons),
        social: socialScore(item, ctx, reasons),
        collaborative: collaborativeScore(item, ctx, reasons),
        quality: (Math.max(0, Math.min(5, item.avgRating)) / 5) * MAX_QUALITY,
      };
      const personal = breakdown.content + breakdown.social + breakdown.collaborative;
      const score = personal + breakdown.quality;
      const matchPercent = Math.max(1, Math.min(99, Math.round((personal / attainable) * 100)));
      const why = reasons.slice(0, 2).join(" & ") || (item.avgRating >= 4.5 ? "Highly rated" : "Something new");
      return {
        item,
        result: {
          id: item.id,
          score: round1(score),
          matchPercent,
          matchReason: `${matchPercent}% Match • ${why}`,
          breakdown: {
            content: round1(breakdown.content),
            social: round1(breakdown.social),
            collaborative: round1(breakdown.collaborative),
            quality: round1(breakdown.quality),
          },
        },
      };
    });

  scored.sort(
    (a, b) =>
      b.result.score - a.result.score || b.item.avgRating - a.item.avgRating || a.item.title.localeCompare(b.item.title),
  );
  return scored.map((s) => s.result);
}

// ---------- Collaborative filtering helpers ----------

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/**
 * Top-K users by Jaccard similarity of positive-interaction item sets.
 * Users with zero overlap are dropped. Ties break on user id.
 */
export function topTasteTwins(
  mine: Set<string>,
  others: Map<string, Set<string>>,
  k = 20,
): Array<{ userId: string; similarity: number }> {
  return [...others.entries()]
    .map(([userId, items]) => ({ userId, similarity: jaccard(mine, items) }))
    .filter((t) => t.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity || a.userId.localeCompare(b.userId))
    .slice(0, k);
}
