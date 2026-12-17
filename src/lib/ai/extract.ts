import type { AiExtractionResult } from "./types";
import type { AssetFormValues } from "@/components/asset-form";
import { getAiConfig, isAiEnabled, requestJson } from "./provider";
import { suggestClassification } from "./classify";
import { formatMoney } from "@/lib/format";

const systemPrompt = [
  "You read a photo of physical equipment, an asset label, a printed sticker or a",
  "purchase receipt, and you fill in an inventory record. Only report values you can",
  "actually read in the image. Never guess or hallucinate a serial number, price or",
  "date; leave a field empty string when it is unreadable.",
  "",
  "Respond with a single JSON object with exactly these keys:",
  '{ "name": string, "description": string, "serialNumber": string, "assetTag": string,',
  '"supplier": string, "purchaseCost": string, "purchaseDate": string,',
  '"warrantyExpiry": string, "quantity": string, "categoryName": string,',
  '"locationName": string, "confidence": number, "notes": string }',
  "",
  "Rules:",
  "- name: a concise human-readable asset name (e.g. \"HP LaserJet Pro M404dn\").",
  "- serialNumber / assetTag: copy exactly as printed. Empty string when not visible.",
  "- purchaseCost: digits only, no currency symbol (e.g. \"245000\").",
  "- purchaseDate / warrantyExpiry: ISO dates \"YYYY-MM-DD\" only when clearly readable.",
  "- quantity: \"1\" unless the document clearly states otherwise.",
  "- categoryName: the most likely category in plain English (e.g. \"Printers\").",
  "- notes: one short line describing what you read and any uncertainty.",
  "- confidence: 0 to 1 for how legible and complete the extraction is.",
].join("\n");

export type ExtractInput = {
  imageDataUrl: string;
  categories: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  currency?: string;
};

export function canExtractAssets(): boolean {
  return isAiEnabled();
}

export function imageTooLargeMessage() {
  return "That image is too large. Upload a photo under 4 MB.";
}

/**
 * Read structured asset fields from an image using a vision-capable model, then
 * resolve a category/location against the workspace's own lists. Requires a
 * configured provider; callers surface a clear message when it is not enabled.
 */
export async function extractAssetFromImage(
  input: ExtractInput,
): Promise<AiExtractionResult> {
  const config = getAiConfig();
  if (!config.enabled) {
    throw new Error(
      "AI extraction is not configured. Set AI_API_KEY to use photo and receipt scanning.",
    );
  }

  const raw = await requestJson<unknown>({
    model: config.visionModel,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          { type: "text", text: "Extract the asset record from this image." },
          { type: "image_url", image_url: { url: input.imageDataUrl } },
        ],
      },
    ],
    temperature: 0,
    maxTokens: 700,
    timeoutMs: 45000,
    // Strict JSON mode is not supported by every vision-capable provider.
    jsonMode: false,
  });

  const values = parseExtraction(raw);
  const text = `${values.name} ${values.description}`.trim();

  const { classification } = await suggestClassification({
    name: values.name || text.slice(0, 160),
    description: values.description,
    categories: input.categories,
    locations: input.locations,
  });

  // `values.categoryName` is always a string (empty when unreadable), so `||`
  // rather than `??` is what lets the classifier's name take over.
  const categoryName = values.categoryName || classification.categoryName;
  const categoryId =
    classification.categoryId ??
    matchByName(categoryName, input.categories) ??
    matchByName(values.categoryName, input.categories);

  const locationId =
    classification.locationId ?? matchByName(values.locationName, input.locations);

  const warnings: string[] = [];
  if (!values.name) warnings.push("No asset name could be read from the image.");
  if (!values.serialNumber) warnings.push("No serial number was legible.");
  if (!values.purchaseCost) warnings.push("No purchase price was found.");
  if (categoryId === null && values.categoryName) {
    warnings.push(`"${values.categoryName}" does not match an existing category.`);
  }

  const formValues: Partial<AssetFormValues> = {
    name: values.name,
    description: values.description,
    serialNumber: values.serialNumber,
    assetTag: values.assetTag,
    supplier: values.supplier,
    purchaseCost: values.purchaseCost,
    purchaseDate: values.purchaseDate,
    warrantyExpiry: values.warrantyExpiry,
    quantity: values.quantity || "1",
    categoryId: categoryId ?? "",
    locationId: locationId ?? "",
  };

  return {
    source: "ai",
    extraction: {
      categoryId,
      categoryName,
      suggestedCategoryName:
        categoryId === null && values.categoryName ? values.categoryName : null,
      locationId,
      locationName:
        input.locations.find((location) => location.id === locationId)?.name ??
        values.locationName,
      confidence: clamp(values.confidence),
      summary: buildSummary(values, formValues, input.currency ?? "NGN"),
      warnings,
      values: formValues,
    },
  };
}

const extractionSchema = {
  name: (value: unknown) => cleanText(value, 160),
  description: (value: unknown) => cleanText(value, 1000),
  serialNumber: (value: unknown) => cleanText(value, 120),
  assetTag: (value: unknown) => sanitizeTag(cleanText(value, 64)),
  supplier: (value: unknown) => cleanText(value, 160),
  purchaseCost: (value: unknown) => cleanCost(value),
  purchaseDate: (value: unknown) => cleanDate(value),
  warrantyExpiry: (value: unknown) => cleanDate(value),
  quantity: (value: unknown) => cleanQuantity(value),
  categoryName: (value: unknown) => cleanText(value, 80),
  locationName: (value: unknown) => cleanText(value, 120),
  notes: (value: unknown) => cleanText(value, 400),
};

type RawExtraction = {
  name: string;
  description: string;
  serialNumber: string;
  assetTag: string;
  supplier: string;
  purchaseCost: string;
  purchaseDate: string;
  warrantyExpiry: string;
  quantity: string;
  categoryName: string;
  locationName: string;
  notes: string;
  confidence: number;
};

function parseExtraction(raw: unknown): RawExtraction {
  const source = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    name: extractionSchema.name(source.name),
    description: extractionSchema.description(source.description),
    serialNumber: extractionSchema.serialNumber(source.serialNumber),
    assetTag: extractionSchema.assetTag(source.assetTag),
    supplier: extractionSchema.supplier(source.supplier),
    purchaseCost: extractionSchema.purchaseCost(source.purchaseCost),
    purchaseDate: extractionSchema.purchaseDate(source.purchaseDate),
    warrantyExpiry: extractionSchema.warrantyExpiry(source.warrantyExpiry),
    quantity: extractionSchema.quantity(source.quantity),
    categoryName: extractionSchema.categoryName(source.categoryName),
    locationName: extractionSchema.locationName(source.locationName),
    notes: extractionSchema.notes(source.notes),
    confidence:
      typeof source.confidence === "number"
        ? clamp(source.confidence)
        : Number.isFinite(Number(source.confidence))
          ? clamp(Number(source.confidence))
          : 0,
  };
}

function buildSummary(
  values: RawExtraction,
  formValues: Partial<AssetFormValues>,
  currency: string,
): string {
  if (!values.name) {
    return "I could not read an asset name from this image. Review every field before saving.";
  }
  const parts: string[] = [`Read "${values.name}"`];
  if (formValues.serialNumber) parts.push(`serial ${formValues.serialNumber}`);
  if (formValues.supplier) parts.push(`from ${formValues.supplier}`);
  if (formValues.purchaseCost) {
    parts.push(`at ${formatMoney(currency, formValues.purchaseCost)}`);
  }
  parts.push("review before saving");
  return `${parts.join(", ")}.`;
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function sanitizeTag(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
}

function cleanCost(value: unknown): string {
  if (value == null || value === "") return "";
  const digits = String(value).replace(/[^0-9.]/g, "");
  if (!digits) return "";
  const amount = Number(digits);
  return Number.isFinite(amount) && amount >= 0 && amount <= 999_999_999_999
    ? String(Math.round(amount * 100) / 100)
    : "";
}

function cleanDate(value: unknown): string {
  if (typeof value !== "string") return "";
  const match = value.match(/\d{4}-\d{2}-\d{2}/);
  if (!match) return "";
  return Number.isNaN(new Date(match[0]).getTime()) ? "" : match[0];
}

function cleanQuantity(value: unknown): string {
  const amount = Number(String(value ?? "").replace(/[^0-9]/g, ""));
  if (!Number.isFinite(amount) || amount < 1) return "1";
  return String(Math.min(Math.trunc(amount), 100000));
}

function matchByName(
  name: string | null,
  items: { id: string; name: string }[],
): string | null {
  if (!name) return null;
  const needle = name.trim().toLowerCase();
  if (!needle) return null;
  const exact = items.find((item) => item.name.trim().toLowerCase() === needle);
  if (exact) return exact.id;
  const loose = items.find(
    (item) => item.name.trim().toLowerCase().includes(needle) || needle.includes(item.name.trim().toLowerCase()),
  );
  return loose?.id ?? null;
}

function clamp(value: number) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}
