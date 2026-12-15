import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  AI_CONDITIONS,
  type AiCondition,
  type AiSearchFilter,
  type AiSource,
} from "./types";
import {
  AiUnavailableError,
  isAiEnabled,
  requestJson,
} from "./provider";
import { formatMoney } from "@/lib/format";

const filterSchema = z.object({
  keywords: z.string().trim().max(200).catch(""),
  condition: z.enum(AI_CONDITIONS).nullable().catch(null),
  categoryIds: z.array(z.string()).max(10).catch([]),
  locationIds: z.array(z.string()).max(10).catch([]),
  custodian: z.string().trim().max(120).nullable().catch(null),
  unassignedCustodian: z.boolean().catch(false),
  minCost: z.number().nonnegative().nullable().catch(null),
  maxCost: z.number().nonnegative().nullable().catch(null),
  explanation: z.string().trim().max(300).catch(""),
});

export const emptySearchFilter: AiSearchFilter = {
  keywords: "",
  condition: null,
  categoryIds: [],
  locationIds: [],
  custodian: null,
  unassignedCustodian: false,
  minCost: null,
  maxCost: null,
  explanation: "",
};

const systemPrompt = (currency: string) => [
  "You convert a person's plain-language question about their organization's asset",
  "inventory into a JSON filter object. You are read-only: never invent data, never",
  "produce SQL, and only use the categories and locations explicitly provided.",
  "",
  "Respond with a single JSON object using exactly these keys:",
  '{ "keywords": string, "condition": "GOOD"|"DAMAGED"|"UNDER_REPAIR"|"MISSING"|"DISPOSED"|null,',
  '"categoryIds": string[], "locationIds": string[], "custodian": string|null,',
  '"unassignedCustodian": boolean, "minCost": number|null, "maxCost": number|null,',
  '"explanation": string }',
  "",
  "Rules:",
  "- keywords: free text to match against asset name, tag, serial, description or custodian. Empty string if none.",
  "- categoryIds / locationIds: choose ids ONLY from the provided lists. Empty array when unsure.",
  "- unassignedCustodian: true when the user asks for assets with no custodian/owner assigned.",
  `- minCost / maxCost: numeric bounds for recorded purchase cost when the user mentions a value or range. Values are in ${currency}.`,
  "- explanation: one short sentence describing what you will show, in the user's terms.",
].join("\n");

/**
 * Turn a natural-language query into a validated filter. Falls back to a
 * deterministic interpreter when no provider is configured or the call fails.
 */
export async function interpretAssetQuery(input: {
  query: string;
  categories: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  currency?: string;
}): Promise<{ filter: AiSearchFilter; source: AiSource }> {
  const currency = input.currency ?? "NGN";
  if (!isAiEnabled()) {
    return { filter: heuristicInterpret(input), source: "heuristic" };
  }

  try {
    const raw = await requestJson<unknown>({
      messages: [
        { role: "system", content: systemPrompt(currency) },
        { role: "user", content: buildUserPrompt(input, currency) },
      ],
      temperature: 0,
      maxTokens: 500,
    });
    const filter = sanitize(check(filterSchema.parse(raw)), input);
    if (!filter.explanation) filter.explanation = describe(filter, input, currency);
    return { filter, source: "ai" };
  } catch (error) {
    if (!(error instanceof AiUnavailableError)) {
      console.error("AI search interpretation failed; using heuristic fallback.", error);
    }
    return { filter: heuristicInterpret(input), source: "heuristic" };
  }
}

function check(filter: AiSearchFilter): AiSearchFilter {
  if (filter.minCost != null && filter.maxCost != null && filter.minCost > filter.maxCost) {
    return { ...filter, minCost: filter.maxCost, maxCost: filter.minCost };
  }
  return filter;
}

function sanitize(
  filter: AiSearchFilter,
  input: { categories: { id: string; name: string }[]; locations: { id: string; name: string }[] },
): AiSearchFilter {
  const categoryIds = new Set(input.categories.map((c) => c.id));
  const locationIds = new Set(input.locations.map((l) => l.id));
  return {
    ...filter,
    keywords: filter.keywords.slice(0, 200),
    categoryIds: filter.categoryIds.filter((id) => categoryIds.has(id)).slice(0, 10),
    locationIds: filter.locationIds.filter((id) => locationIds.has(id)).slice(0, 10),
  };
}

function buildUserPrompt(
  input: {
    query: string;
    categories: { id: string; name: string }[];
    locations: { id: string; name: string }[];
  },
  currency = "NGN",
) {
  return [
    `Question: ${input.query}`,
    `Currency: ${currency}`,
    "",
    `Categories: ${JSON.stringify(input.categories)}`,
    `Locations: ${JSON.stringify(input.locations)}`,
  ].join("\n");
}

const conditionKeywords: Record<AiCondition, string[]> = {
  GOOD: ["good", "working", "functional", "usable", "fine", "okay", "ok"],
  DAMAGED: ["damaged", "broken", "faulty", "spoilt", "bad", "defective"],
  UNDER_REPAIR: ["repair", "repairs", "repairing", "maintenance", "servicing", "service"],
  MISSING: ["missing", "lost", "stolen", "unaccounted"],
  DISPOSED: ["disposed", "disposal", "scrapped", "scrap", "written off"],
};

const stopWords = new Set([
  "the", "a", "an", "all", "any", "show", "me", "list", "find", "get", "assets",
  "asset", "items", "item", "please", "with", "without", "and", "or", "in", "at",
  "of", "for", "that", "are", "is", "which", "where", "to", "from", "on", "have",
  "has", "been", "was", "were", "our", "my", "we", "i", "no", "not", "anything",
  "something", "things", "each", "every", "their", "there", "here", "about",
  "around", "whose", "who", "cost", "costs", "costed", "costing", "price",
  "priced", "worth", "value", "valued", "over", "under", "above", "below",
  "more", "less", "than", "least", "up", "between", "roughly",
]);

/** Deterministic interpreter used when no LLM is available or it errors out. */
export function heuristicInterpret(input: {
  query: string;
  categories: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  currency?: string;
}): AiSearchFilter {
  const query = input.query.trim();
  const lower = query.toLowerCase();
  const consumed = new Set<string>();

  let condition: AiCondition | null = null;
  for (const candidate of AI_CONDITIONS) {
    if (conditionKeywords[candidate].some((word) => containsWord(lower, word))) {
      condition = candidate;
      conditionKeywords[candidate].forEach((word) => consumed.add(word));
      break;
    }
  }

  const categoryIds = matchNames(lower, input.categories, consumed);
  const locationIds = matchNames(lower, input.locations, consumed);

  const unassignedCustodian = /(unassigned|no custodian|without (a )?custodian|no owner)/.test(lower);
  if (unassignedCustodian) {
    ["unassigned", "custodian", "owner"].forEach((word) => consumed.add(word));
  }

  const lowerBound = parseCost(lower, ["over", "above", "more than", "greater than", "at least"]);
  const upperBound = parseCost(lower, ["under", "below", "less than", "cheaper than", "up to"]);
  if (lowerBound != null || upperBound != null) {
    ["over", "above", "under", "below", "naira", "ngn"].forEach((word) =>
      consumed.add(word),
    );
  }

  // Numeric tokens are only treated as noise when the query also carried a cost
  // bound, so model numbers like "Dell 5440" stay searchable on their own.
  const costParsed = lowerBound != null || upperBound != null;

  const keywords = lower
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => {
      if (word.length < 2) return false;
      if (stopWords.has(word) || consumed.has(word)) return false;
      if (costParsed && /^[0-9]+(k|m|thousand|million)?$/.test(word)) return false;
      return true;
    })
    .slice(0, 8)
    .join(" ");

  const filter: AiSearchFilter = {
    keywords,
    condition,
    categoryIds,
    locationIds,
    custodian: null,
    unassignedCustodian,
    minCost: lowerBound,
    maxCost: upperBound,
    explanation: "",
  };
  filter.explanation = describe(filter, input, input.currency ?? "NGN");
  return filter;
}

function containsWord(haystack: string, word: string) {
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(word)}([^a-z0-9]|$)`, "i").test(haystack);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchNames(
  lower: string,
  items: { id: string; name: string }[],
  consumed: Set<string>,
): string[] {
  const matches: string[] = [];
  for (const item of items) {
    const words = item.name.toLowerCase().split(/\s+/).filter((word) => word.length > 1);
    if (words.length && words.every((word) => lower.includes(word))) {
      matches.push(item.id);
      words.forEach((word) => consumed.add(word));
    }
  }
  return matches.slice(0, 10);
}

function parseCost(lower: string, cues: string[]): number | null {
  const pattern = new RegExp(
    `(?:${cues.join("|")})\\s*(?:₦|n(?:gn|aira)?)?\\s*([0-9][0-9,.]*)\\s*(k|thousand|m|million)?`,
    "i",
  );
  const match = lower.match(pattern);
  if (!match) return null;
  const base = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(base)) return null;
  const unit = (match[2] ?? "").toLowerCase();
  const multiplier =
    unit === "k" || unit === "thousand" ? 1_000 : unit === "m" || unit === "million" ? 1_000_000 : 1;
  return base * multiplier;
}

/** Human-readable description shared by the AI and heuristic paths. */
export function describe(
  filter: AiSearchFilter,
  input: { categories: { id: string; name: string }[]; locations: { id: string; name: string }[] },
  currency = "NGN",
): string {
  const parts: string[] = [];
  if (filter.keywords) parts.push(`matching "${filter.keywords}"`);
  if (filter.condition) parts.push(`in ${filter.condition.replaceAll("_", " ").toLowerCase()} condition`);

  const categoryNames = filter.categoryIds
    .map((id) => input.categories.find((c) => c.id === id)?.name)
    .filter(Boolean) as string[];
  if (categoryNames.length) parts.push(`categorized as ${categoryNames.join(" or ")}`);

  const locationNames = filter.locationIds
    .map((id) => input.locations.find((l) => l.id === id)?.name)
    .filter(Boolean) as string[];
  if (locationNames.length) parts.push(`located at ${locationNames.join(" or ")}`);

  if (filter.unassignedCustodian) parts.push("with no custodian assigned");
  if (filter.custodian) parts.push(`custodian "${filter.custodian}"`);
  if (filter.minCost != null) {
    parts.push(`costing at least ${formatMoney(currency, filter.minCost)}`);
  }
  if (filter.maxCost != null) {
    parts.push(`costing at most ${formatMoney(currency, filter.maxCost)}`);
  }

  if (!parts.length) return "Showing all assets in this workspace.";
  return `Showing assets ${parts.join(", ")}.`;
}

/** Convert a validated filter into an organization-scoped Prisma where clause. */
export function buildAssetWhere(
  organizationId: string,
  filter: AiSearchFilter,
): Prisma.AssetWhereInput {
  const where: Prisma.AssetWhereInput = { organizationId };
  const and: Prisma.AssetWhereInput[] = [];

  if (filter.keywords) {
    const keywords = filter.keywords.slice(0, 100);
    and.push({
      OR: [
        { name: { contains: keywords, mode: "insensitive" } },
        { assetTag: { contains: keywords, mode: "insensitive" } },
        { serialNumber: { contains: keywords, mode: "insensitive" } },
        { description: { contains: keywords, mode: "insensitive" } },
        { custodianName: { contains: keywords, mode: "insensitive" } },
      ],
    });
  }

  if (filter.condition) where.condition = filter.condition;
  if (filter.categoryIds.length) where.categoryId = { in: filter.categoryIds };
  if (filter.locationIds.length) where.locationId = { in: filter.locationIds };

  if (filter.unassignedCustodian) {
    where.custodianName = null;
  } else if (filter.custodian) {
    and.push({ custodianName: { contains: filter.custodian, mode: "insensitive" } });
  }

  if (filter.minCost != null || filter.maxCost != null) {
    where.purchaseCost = {
      ...(filter.minCost != null ? { gte: filter.minCost } : {}),
      ...(filter.maxCost != null ? { lte: filter.maxCost } : {}),
    };
  }

  if (and.length) where.AND = and;
  return where;
}
