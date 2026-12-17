import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeModelOutput, parseCravingWithKeywords, type ModelCraving } from "./craving-parse";

const vocab = {
  cuisines: ["Japanese", "Mexican", "Thai", "Asian Fusion"],
  tags: ["Spicy", "Quick", "Warm", "Comforting", "High Protein", "Date Night"],
};

describe("keyword fallback parser", () => {
  it("handles the placeholder example", () => {
    const r = parseCravingWithKeywords("I want something warm, high-protein, under 30 mins, no mushrooms", vocab);
    assert.deepEqual(r.filters, {
      itemType: "ANY",
      moodTags: ["Warm"],
      excludedIngredients: ["mushrooms"],
      maxCookTimeMins: 30,
      minProteinGrams: 30,
    });
    assert.equal(r.source, "keywords");
  });

  it("picks cuisines, quick, budget and restaurant intent", () => {
    const r = parseCravingWithKeywords("cheap spicy thai takeout, quick please", vocab);
    assert.deepEqual(r.filters.cuisines, ["Thai"]);
    assert.deepEqual(r.filters.moodTags, ["Spicy", "Quick"]);
    assert.equal(r.filters.maxCookTimeMins, 30);
    assert.equal(r.filters.maxPriceTier, "BUDGET");
    assert.equal(r.filters.itemType, "RESTAURANT");
  });

  it("does not treat a negated tag as wanted", () => {
    const r = parseCravingWithKeywords("something to cook tonight, not spicy", vocab);
    assert.equal(r.filters.moodTags, undefined);
    assert.deepEqual(r.filters.excludedIngredients, ["spicy"]);
    assert.equal(r.filters.itemType, "RECIPE");
  });
});

describe("normalizing model output", () => {
  const raw: ModelCraving = {
    summary: "  cozy   ramen night ",
    cuisines: ["japanese", "Klingon"],
    includedIngredients: ["Egg", "egg", "x"],
    excludedIngredients: ["Cilantro"],
    moodTags: ["warm", "Made Up Tag"],
    maxCookTimeMins: -5,
    minProteinGrams: 32.6,
    maxPriceTier: "MODERATE",
    itemType: "ANY",
  };

  it("keeps only real cuisines and tags, cleans ingredients and numbers", () => {
    const r = normalizeModelOutput(raw, vocab);
    assert.deepEqual(r.filters, {
      itemType: "ANY",
      cuisines: ["Japanese"],
      includedIngredients: ["egg"],
      excludedIngredients: ["cilantro"],
      moodTags: ["Warm"],
      minProteinGrams: 33,
      maxPriceTier: "MODERATE",
    });
    assert.equal(r.summary, "cozy ramen night");
    assert.equal(r.source, "ai");
  });
});
