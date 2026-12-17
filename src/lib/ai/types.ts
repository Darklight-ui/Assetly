import type { AssetFormValues } from "@/components/asset-form";

export const AI_CONDITIONS = [
  "GOOD",
  "DAMAGED",
  "UNDER_REPAIR",
  "MISSING",
  "DISPOSED",
] as const;

export type AiCondition = (typeof AI_CONDITIONS)[number];

/** A structured, validated interpretation of a natural-language inventory query. */
export type AiSearchFilter = {
  keywords: string;
  condition: AiCondition | null;
  categoryIds: string[];
  locationIds: string[];
  custodian: string | null;
  unassignedCustodian: boolean;
  minCost: number | null;
  maxCost: number | null;
  explanation: string;
};

export type AiSource = "ai" | "heuristic";

export type AiSearchResult = {
  filter: AiSearchFilter;
  source: AiSource;
  assets: AssetSearchRow[];
  pagination: { page: number; pageSize: number; total: number; pages: number };
};

export type AssetSearchRow = {
  id: string;
  name: string;
  assetTag: string;
  condition: string;
  quantity: number;
  quantityGood: number;
  quantityDamaged: number;
  quantityUnaccounted: number;
  purchaseCost: string | null;
  custodianName: string | null;
  category: { id: string; name: string } | null;
  location: { id: string; name: string } | null;
};

/** Result of auto-categorization for a typed or extracted asset. */
export type AiClassification = {
  categoryId: string | null;
  categoryName: string | null;
  suggestedCategoryName: string | null;
  locationId: string | null;
  locationName: string | null;
  keywords: string[];
  confidence: number;
  reason: string;
};

export type AiClassificationResult = {
  classification: AiClassification;
  source: AiSource;
};

/** Fields read from a photo, receipt or label. All values are strings ready for the form. */
export type AiAssetExtraction = {
  categoryId: string | null;
  categoryName: string | null;
  suggestedCategoryName: string | null;
  locationId: string | null;
  locationName: string | null;
  confidence: number;
  summary: string;
  warnings: string[];
  values: Partial<AssetFormValues>;
};

export type AiExtractionResult = {
  extraction: AiAssetExtraction;
  source: AiSource;
};

export type InsightSeverity = "high" | "medium" | "low";

export type InsightCategory =
  | "condition"
  | "assignment"
  | "data-quality"
  | "value"
  | "maintenance"
  | "warranty";

export type Insight = {
  id: string;
  severity: InsightSeverity;
  category: InsightCategory;
  title: string;
  detail: string;
  count: number;
  assetId?: string;
  assetName?: string;
  assetTag?: string;
  href?: string;
};

export type InsightReport = {
  insights: Insight[];
  counts: { high: number; medium: number; low: number; total: number };
  summary: string;
  generatedAt: string;
};
