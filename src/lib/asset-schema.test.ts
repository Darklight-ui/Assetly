import { describe, expect, it } from "vitest";
import { assetCreateSchema, dateOrNull, toAssetCreateData } from "./asset-schema";

const valid = {
  name: "Dell Latitude 5440",
  assetTag: "AST-00001",
  quantity: 4,
  quantityGood: 3,
  quantityDamaged: 1,
  quantityUnaccounted: 0,
};

describe("assetCreateSchema", () => {
  it("accepts a valid asset and applies defaults", () => {
    const parsed = assetCreateSchema.parse(valid);
    expect(parsed.condition).toBe("GOOD");
    expect(parsed.publicEnabled).toBe(false);
  });

  it("rejects condition quantities that exceed the total", () => {
    const parsed = assetCreateSchema.safeParse({
      ...valid,
      quantityGood: 3,
      quantityDamaged: 2,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toMatch(/cannot exceed/i);
    }
  });

  it("rejects unsafe asset tags", () => {
    expect(assetCreateSchema.safeParse({ ...valid, assetTag: "bad tag!" }).success).toBe(
      false,
    );
  });

  it("trims whitespace and coerces numeric strings", () => {
    const parsed = assetCreateSchema.parse({
      ...valid,
      name: "  Projector  ",
      quantity: "5",
      quantityGood: "5",
      quantityDamaged: "0",
      quantityUnaccounted: "0",
    });
    expect(parsed.name).toBe("Projector");
    expect(parsed.quantity).toBe(5);
  });

  it("requires a name and a sane quantity", () => {
    expect(assetCreateSchema.safeParse({ ...valid, name: "" }).success).toBe(false);
    expect(assetCreateSchema.safeParse({ ...valid, quantity: 0 }).success).toBe(false);
  });

  it("rejects an unparseable date instead of failing later in Prisma", () => {
    expect(
      assetCreateSchema.safeParse({ ...valid, purchaseDate: "not-a-date" }).success,
    ).toBe(false);
    expect(
      assetCreateSchema.safeParse({ ...valid, warrantyExpiry: "2024-13-45" }).success,
    ).toBe(false);
  });

  it("still accepts an empty date as 'not recorded'", () => {
    expect(assetCreateSchema.safeParse({ ...valid, purchaseDate: "" }).success).toBe(
      true,
    );
  });
});

describe("dateOrNull", () => {
  it("converts a date string and keeps blanks null", () => {
    expect(dateOrNull("2024-01-15")).toBeInstanceOf(Date);
    expect(dateOrNull("")).toBeNull();
    expect(dateOrNull(null)).toBeNull();
    expect(dateOrNull(undefined)).toBeNull();
  });
});

describe("toAssetCreateData", () => {
  it("normalises blank strings to null and attaches the organization", () => {
    const value = assetCreateSchema.parse({
      ...valid,
      description: "   ",
      categoryId: "",
      custodianName: "",
      purchaseDate: "2024-01-15",
    });
    const data = toAssetCreateData(value, "org_1");
    expect(data.organizationId).toBe("org_1");
    expect(data.description).toBeNull();
    expect(data.categoryId).toBeNull();
    expect(data.custodianName).toBeNull();
    expect(data.purchaseDate).toBeInstanceOf(Date);
  });
});
