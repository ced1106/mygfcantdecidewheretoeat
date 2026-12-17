import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isExcluded,
  jaccard,
  meetsDiet,
  scoreCandidates,
  topTasteTwins,
  type Candidate,
  type ScoringContext,
  type UserProfile,
} from "./scoring";

const item = (overrides: Partial<Candidate> & Pick<Candidate, "id" | "title">): Candidate => ({
  type: "RECIPE",
  description: null,
  cuisine: "American",
  tags: [],
  ingredients: [],
  cookTimeMins: 20,
  calories: 600,
  proteinGrams: 20,
  neighborhood: null,
  priceTier: "MODERATE",
  avgRating: 4,
  ...overrides,
});

const user = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  favoriteCuisines: [],
  dietaryTags: [],
  dislikedItems: [],
  healthGoal: null,
  ...overrides,
});

const ctx = (overrides: Partial<ScoringContext> = {}): ScoringContext => ({
  user: user(),
  friendSignals: new Map(),
  twinSignals: new Map(),
  totalTwinSimilarity: 0,
  ...overrides,
});

describe("hard exclusion", () => {
  it("drops items mentioning a disliked ingredient, including plurals", () => {
    const risotto = item({ id: "r", title: "Risotto", ingredients: ["Arborio rice", "Mushrooms"] });
    assert.equal(isExcluded(risotto, user({ dislikedItems: ["mushroom"] })), true);
    assert.equal(isExcluded(risotto, user({ dislikedItems: ["Cilantro"] })), false);
  });

  it("requires every dietary tag, with vegan counting as vegetarian", () => {
    const vegan = item({ id: "v", title: "Tofu", tags: ["Vegan"] });
    const plain = item({ id: "p", title: "Burger", tags: ["Comforting"] });
    const spot = item({ id: "s", title: "Curry House", type: "RESTAURANT", tags: ["Vegetarian Options"] });
    assert.equal(meetsDiet(vegan, "Vegetarian"), true);
    assert.equal(meetsDiet(plain, "Vegetarian"), false);
    assert.equal(meetsDiet(spot, "Vegetarian"), true);
    assert.equal(isExcluded(plain, user({ dietaryTags: ["Vegetarian"] })), true);
  });

  it("applies cook time only to recipes and price only to restaurants", () => {
    const slow = item({ id: "a", title: "Pulled Pork", cookTimeMins: 480 });
    const fancy = item({ id: "b", title: "Omakase", type: "RESTAURANT", cookTimeMins: null, priceTier: "FINE_DINING" });
    const f = { maxCookTimeMins: 30, maxPriceTier: "MODERATE" as const };
    assert.equal(isExcluded(slow, user(), f), true);
    assert.equal(isExcluded(fancy, user(), f), true);
    assert.equal(isExcluded(fancy, user(), { maxCookTimeMins: 30 }), false);
  });

  it("honours the cuisine pill and search box", () => {
    const tacos = item({ id: "t", title: "Tacos al Pastor", cuisine: "Mexican" });
    assert.equal(isExcluded(tacos, user(), { cuisine: "Japanese" }), true);
    assert.equal(isExcluded(tacos, user(), { cuisine: "All", search: "pastor" }), false);
    assert.equal(isExcluded(tacos, user(), { search: "ramen" }), true);
  });
});

describe("scoring", () => {
  it("gives +20 for a favourite cuisine and +15 for a health goal match", () => {
    const salmon = item({ id: "s", title: "Salmon", cuisine: "Japanese", proteinGrams: 38, avgRating: 0 });
    const [r] = scoreCandidates([salmon], ctx({ user: user({ favoriteCuisines: ["Japanese"], healthGoal: "HIGH_PROTEIN" }) }));
    assert.equal(r.breakdown.content, 35);
    assert.match(r.matchReason, /You love Japanese & High Protein/);
  });

  it("adds +5 per matching mood tag and caps content at 40", () => {
    const noodles = item({ id: "n", title: "Noodles", cuisine: "Thai", tags: ["Spicy", "Quick", "Warm"], proteinGrams: 40 });
    const [r] = scoreCandidates(
      [noodles],
      ctx({ user: user({ favoriteCuisines: ["Thai"], healthGoal: "HIGH_PROTEIN" }), filters: { moodTags: ["spicy", "quick"] } }),
    );
    assert.equal(r.breakdown.content, 40);
    assert.match(r.matchReason, /^\d+% Match • spicy & quick/);
  });

  it("weights friends by closeness and caps social at 35", () => {
    const one = item({ id: "1", title: "One" });
    const many = item({ id: "2", title: "Many" });
    const friendSignals = new Map([
      ["1", [{ username: "maryella", closeness: 1.5 }]],
      ["2", [{ username: "a", closeness: 3 }, { username: "b", closeness: 3 }]],
    ]);
    const results = scoreCandidates([one, many], ctx({ friendSignals }));
    const byId = new Map(results.map((r) => [r.id, r]));
    assert.equal(byId.get("1")!.breakdown.social, 15);
    assert.equal(byId.get("2")!.breakdown.social, 35);
    assert.match(byId.get("2")!.matchReason, /Saved by @a \+1/);
    assert.equal(results[0].id, "2");
  });

  it("awards collaborative points in proportion to taste-twin support", () => {
    const a = item({ id: "a", title: "A" });
    const [r] = scoreCandidates([a], ctx({ twinSignals: new Map([["a", 0.5]]), totalTwinSimilarity: 1 }));
    assert.equal(r.breakdown.collaborative, 12.5);
  });

  it("is deterministic: ties break on rating, then title", () => {
    const x = item({ id: "x", title: "Banana", avgRating: 4 });
    const y = item({ id: "y", title: "Apple", avgRating: 4 });
    const z = item({ id: "z", title: "Cherry", avgRating: 4.5 });
    const order = scoreCandidates([x, y, z], ctx()).map((r) => r.id);
    assert.deepEqual(order, ["z", "y", "x"]);
    assert.deepEqual(scoreCandidates([z, x, y], ctx()).map((r) => r.id), order);
  });

  it("reports match percent against what is attainable for this user", () => {
    // No friends or twins: content is the only personal signal, so 40/40 = 99% (capped).
    const perfect = item({ id: "p", title: "P", cuisine: "Thai", tags: ["Spicy"], proteinGrams: 50 });
    const [r] = scoreCandidates(
      [perfect],
      ctx({ user: user({ favoriteCuisines: ["Thai"], healthGoal: "HIGH_PROTEIN" }), filters: { moodTags: ["Spicy"] } }),
    );
    assert.equal(r.matchPercent, 99);
  });
});

describe("collaborative helpers", () => {
  it("computes Jaccard similarity", () => {
    assert.equal(jaccard(new Set(["a", "b"]), new Set(["b", "c"])), 1 / 3);
    assert.equal(jaccard(new Set(), new Set(["a"])), 0);
  });

  it("keeps the top K users with any overlap", () => {
    const mine = new Set(["a", "b", "c"]);
    const others = new Map([
      ["u1", new Set(["a", "b", "c"])],
      ["u2", new Set(["a", "z"])],
      ["u3", new Set(["z"])],
    ]);
    assert.deepEqual(
      topTasteTwins(mine, others, 1).map((t) => t.userId),
      ["u1"],
    );
    assert.deepEqual(
      topTasteTwins(mine, others).map((t) => t.userId),
      ["u1", "u2"],
    );
  });
});
