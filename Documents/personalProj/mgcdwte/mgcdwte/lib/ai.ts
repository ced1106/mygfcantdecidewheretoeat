import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  ModelCravingSchema,
  normalizeModelOutput,
  parseCravingWithKeywords,
  type ParsedCraving,
  type Vocabulary,
} from "@/lib/craving-parse";

/** Fast, inexpensive model: this is a small extraction task. */
export const CRAVING_MODEL = "claude-haiku-5-5";

let client: Anthropic | null = null;
function getClient(): Anthropic {
  client ??= new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  return client;
}

export function hasAnthropicCredentials(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

function systemPrompt(vocab: Vocabulary): string {
  return [
    "You turn a person's food craving into search filters for a food discovery app that has home recipes and local restaurants.",
    "You only produce filters. Never suggest or name specific dishes or restaurants.",
    "",
    `Allowed cuisines: ${vocab.cuisines.join(", ")}.`,
    `Allowed mood tags: ${vocab.tags.join(", ")}.`,
    "Use only values from these lists for cuisines and moodTags. If nothing fits, return an empty list.",
    "",
    "Guidance:",
    "- excludedIngredients: anything they say to avoid (\"no mushrooms\", \"allergic to peanuts\"). Use lowercase singular-ish words.",
    "- includedIngredients: only ingredients they explicitly ask for.",
    "- maxCookTimeMins: set when they give a time, or 30 for words like quick or fast. Otherwise null.",
    "- minProteinGrams: their number if given, 30 for 'high protein'. Otherwise null.",
    "- maxPriceTier: BUDGET for cheap, MODERATE for affordable; null if they don't mention price.",
    "- itemType: RECIPE if they want to cook, RESTAURANT if they want to go out or order, otherwise ANY.",
    "- Map feelings to the closest allowed mood tags (e.g. cozy -> Comforting or Warm when those exist).",
    "- summary: a few words restating the request.",
  ].join("\n");
}

/**
 * Parses a craving with Claude using structured outputs, then clamps the
 * result to the real vocabulary. Falls back to the keyword parser when no
 * credentials are configured or the call fails, so the feature still works.
 */
export async function parseCraving(prompt: string, vocab: Vocabulary): Promise<ParsedCraving> {
  if (!hasAnthropicCredentials()) return parseCravingWithKeywords(prompt, vocab);

  try {
    const response = await getClient().messages.parse({
      model: CRAVING_MODEL,
      max_tokens: 4096,
      output_config: { effort: "low", format: zodOutputFormat(ModelCravingSchema) },
      system: systemPrompt(vocab),
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return parseCravingWithKeywords(prompt, vocab);
    }
    return normalizeModelOutput(response.parsed_output, vocab);
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      console.error(`Craving parser: Anthropic API error ${error.status}, using keyword fallback`, error.message);
      return parseCravingWithKeywords(prompt, vocab);
    }
    throw error;
  }
}
