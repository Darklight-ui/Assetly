import { z } from "zod";

/**
 * Single source of truth for asset field validation, shared by the create, update
 * and bulk endpoints so every write path enforces the same rules.
 */

export const CONDITIONS = [
  "GOOD",
  "DAMAGED",
  "UNDER_REPAIR",
  "MISSING",
  "DISPOSED",
] as const;

export type AssetCondition = (typeof CONDITIONS)[number];

const nullableText = (max: number) =>
  z.string().trim().max(max).optional().nullable();

/**
 * A date field from a form or CSV. Empty means "not recorded"; anything else
 * must parse, otherwise the error surfaces as a 400 instead of Prisma rejecting
 * an `Invalid Date` with a 500.
 */
const nullableDate = () =>
  z
    .string()
    .trim()
    .refine(
      (value) => value === "" || !Number.isNaN(new Date(value).getTime()),
      "Enter a valid date.",
    )
    .optional()
    .nullable();

export const assetCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    description: nullableText(4000),
    assetTag: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, hyphens or underscores."),
    serialNumber: nullableText(120),
    categoryId: nullableText(64),
    locationId: nullableText(64),
    custodianName: nullableText(120),
    condition: z.enum(CONDITIONS).default("GOOD"),
    quantity: z.coerce.number().int().min(1).max(100000),
    quantityGood: z.coerce.number().int().min(0),
    quantityDamaged: z.coerce.number().int().min(0),
    quantityUnaccounted: z.coerce.number().int().min(0),
    purchaseDate: nullableDate(),
    purchaseCost: z.coerce.number().min(0).optional().nullable(),
    supplier: nullableText(160),
    warrantyExpiry: nullableDate(),
    notes: nullableText(4000),
    publicEnabled: z.boolean().optional().default(false),
    publicDescription: nullableText(500),
  })
  .refine(
    (value) =>
      value.quantityGood + value.quantityDamaged + value.quantityUnaccounted <=
      value.quantity,
    {
      message: "Good, damaged, and unaccounted quantities cannot exceed total quantity.",
    },
  );

export const assetUpdateSchema = assetCreateSchema.innerType().partial();

export function dateOrNull(value?: string | null) {
  return value ? new Date(value) : null;
}

/** Map validated create input to Prisma data, normalising blank strings to null. */
export function toAssetCreateData(
  value: z.infer<typeof assetCreateSchema>,
  organizationId: string,
) {
  return {
    organizationId,
    name: value.name,
    description: value.description || null,
    assetTag: value.assetTag,
    serialNumber: value.serialNumber || null,
    categoryId: value.categoryId || null,
    locationId: value.locationId || null,
    custodianName: value.custodianName || null,
    condition: value.condition,
    quantity: value.quantity,
    quantityGood: value.quantityGood,
    quantityDamaged: value.quantityDamaged,
    quantityUnaccounted: value.quantityUnaccounted,
    purchaseDate: dateOrNull(value.purchaseDate),
    purchaseCost: value.purchaseCost == null ? null : value.purchaseCost,
    supplier: value.supplier || null,
    warrantyExpiry: dateOrNull(value.warrantyExpiry),
    notes: value.notes || null,
    publicEnabled: value.publicEnabled ?? false,
    publicDescription: value.publicDescription || null,
  };
}
