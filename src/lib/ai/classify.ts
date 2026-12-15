import { z } from "zod";
import type { AiClassification, AiClassificationResult } from "./types";
import { AiUnavailableError, isAiEnabled, requestJson } from "./provider";

const classificationSchema = z.object({
  categoryId: z.string().nullable().catch(null),
  suggestedCategoryName: z.string().trim().max(80).nullable().catch(null),
  locationId: z.string().nullable().catch(null),
  keywords: z.array(z.string().trim().max(40)).max(8).catch([]),
  confidence: z.number().min(0).max(1).catch(0),
  reason: z.string().trim().max(300).catch(""),
});

export type ClassifyInput = {
  name: string;
  description?: string | null;
  categories: { id: string; name: string }[];
  locations: { id: string; name: string }[];
};

const systemPrompt = [
  "You classify a physical asset record for an inventory system. Given an asset name",
  "and optional description, choose the best matching category and location from the",
  "provided lists. You are advisory only: never invent ids.",
  "",
  "Respond with a single JSON object with exactly these keys:",
  '{ "categoryId": string|null, "suggestedCategoryName": string|null, "locationId": string|null,',
  '"keywords": string[], "confidence": number, "reason": string }',
  "",
  "Rules:",
  "- categoryId / locationId: choose ONLY from the provided lists. Use null when there is no confident match.",
  "- suggestedCategoryName: when nothing in the list fits, propose a short new category name. Null otherwise.",
  "- keywords: up to 5 lowercase descriptive tags for the asset (e.g. \"laptop\", \"hp\").",
  "- confidence: 0 to 1 reflecting how sure you are about the category.",
  "- reason: one short sentence explaining the choice, in plain language.",
].join("\n");

export async function suggestClassification(
  input: ClassifyInput,
): Promise<AiClassificationResult> {
  const name = input.name.trim();
  if (!name) {
    return {
      classification: {
        categoryId: null,
        categoryName: null,
        suggestedCategoryName: null,
        locationId: null,
        locationName: null,
        keywords: [],
        confidence: 0,
        reason: "Enter an asset name first.",
      },
      source: "heuristic",
    };
  }

  if (isAiEnabled()) {
    try {
      const raw = await requestJson<unknown>({
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              `Asset name: ${name}`,
              `Description: ${input.description?.trim() || "(none)"}`,
              `Categories: ${JSON.stringify(input.categories)}`,
              `Locations: ${JSON.stringify(input.locations)}`,
            ].join("\n"),
          },
        ],
        temperature: 0,
        maxTokens: 400,
      });
      const parsed = classificationSchema.parse(raw);
      return {
        classification: resolve(parsed, input),
        source: "ai",
      };
    } catch (error) {
      if (!(error instanceof AiUnavailableError)) {
        console.error("AI classification failed; using heuristic fallback.", error);
      }
    }
  }

  return { classification: heuristicClassify(input), source: "heuristic" };
}

function resolve(
  parsed: z.infer<typeof classificationSchema>,
  input: ClassifyInput,
): AiClassification {
  const categoryId = input.categories.some((c) => c.id === parsed.categoryId)
    ? parsed.categoryId
    : null;
  const locationId = input.locations.some((l) => l.id === parsed.locationId)
    ? parsed.locationId
    : null;

  return {
    categoryId,
    categoryName: input.categories.find((c) => c.id === categoryId)?.name ?? null,
    suggestedCategoryName: categoryId ? null : parsed.suggestedCategoryName,
    locationId,
    locationName: input.locations.find((l) => l.id === locationId)?.name ?? null,
    keywords: parsed.keywords.map((keyword) => keyword.toLowerCase()).slice(0, 8),
    confidence: clamp(parsed.confidence),
    reason: parsed.reason,
  };
}

function clamp(value: number) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

/**
 * Deterministic classifier: score existing categories/locations by token overlap
 * with the asset text so suggestions still work without a provider.
 */
export function heuristicClassify(input: ClassifyInput): AiClassification {
  const haystack = `${input.name} ${input.description ?? ""}`.toLowerCase();
  const tokens = new Set(haystack.split(/[^a-z0-9]+/).filter((token) => token.length > 2));

  const scoredCategory = scoreItems(tokens, input.categories);
  const scoredLocation = scoreItems(tokens, input.locations);

  const keywords = [...tokens]
    .filter((token) => !["the", "and", "for", "with", "new", "unit"].includes(token))
    .slice(0, 5);

  return {
    categoryId: scoredCategory?.id ?? null,
    categoryName: scoredCategory?.name ?? null,
    suggestedCategoryName: null,
    locationId: scoredLocation?.id ?? null,
    locationName: scoredLocation?.name ?? null,
    keywords,
    confidence: scoredCategory ? 0.45 : 0,
    reason: scoredCategory
      ? `Matched the name against your category "${scoredCategory.name}".`
      : "No existing category clearly matched; review before saving.",
  };
}

function scoreItems(
  tokens: Set<string>,
  items: { id: string; name: string }[],
): { id: string; name: string } | null {
  let best: { id: string; name: string } | null = null;
  let bestScore = 0;
  for (const item of items) {
    const itemTokens = item.name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 2);
    if (!itemTokens.length) continue;
    const hits = itemTokens.filter((token) => tokens.has(token)).length;
    const score = hits / itemTokens.length;
    if (hits > 0 && score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return bestScore > 0 ? best : null;
}
