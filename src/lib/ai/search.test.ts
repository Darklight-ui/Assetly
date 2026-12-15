import { describe, expect, it } from "vitest";
import { buildAssetWhere, describe as describeFilter, heuristicInterpret } from "./search";

const categories = [
  { id: "cat_it", name: "IT Equipment" },
  { id: "cat_furn", name: "Furniture" },
];
const locations = [
  { id: "loc_lag", name: "Lagos Office" },
  { id: "loc_abj", name: "Abuja Office" },
];
const base = { categories, locations };

describe("heuristicInterpret", () => {
  it("detects a condition keyword", () => {
    const filter = heuristicInterpret({ ...base, query: "Show me damaged laptops" });
    expect(filter.condition).toBe("DAMAGED");
    expect(filter.keywords).toContain("laptops");
  });

  it("matches a category and location by name", () => {
    const filter = heuristicInterpret({
      ...base,
      query: "IT equipment in the Lagos office",
    });
    expect(filter.categoryIds).toEqual(["cat_it"]);
    expect(filter.locationIds).toEqual(["loc_lag"]);
    expect(filter.keywords).toBe("");
  });

  it("parses cost bounds including k suffixes", () => {
    const filter = heuristicInterpret({ ...base, query: "printers over 150k" });
    expect(filter.minCost).toBe(150_000);
    expect(filter.keywords).toBe("printers");
  });

  it("parses an upper cost bound", () => {
    const filter = heuristicInterpret({ ...base, query: "chairs under ₦120,000" });
    expect(filter.maxCost).toBe(120_000);
  });

  it("flags the unassigned-custodian filter", () => {
    const filter = heuristicInterpret({ ...base, query: "assets with no custodian" });
    expect(filter.unassignedCustodian).toBe(true);
    expect(filter.keywords).toBe("");
  });

  it("keeps model numbers searchable when no cost bound is present", () => {
    const filter = heuristicInterpret({ ...base, query: "Dell 5440" });
    expect(filter.keywords).toBe("dell 5440");
  });

  it("always produces an explanation", () => {
    expect(heuristicInterpret({ ...base, query: "damaged laptops" }).explanation).toMatch(
      /^Showing assets/,
    );
  });
});

describe("buildAssetWhere", () => {
  it("always scopes to the organization", () => {
    const where = buildAssetWhere("org_1", heuristicInterpret({ ...base, query: "" }));
    expect(where.organizationId).toBe("org_1");
  });

  it("maps condition, category and location filters", () => {
    const filter = heuristicInterpret({
      ...base,
      query: "damaged IT equipment in the Abuja office",
    });
    const where = buildAssetWhere("org_1", filter);
    expect(where.condition).toBe("DAMAGED");
    expect(where.categoryId).toEqual({ in: ["cat_it"] });
    expect(where.locationId).toEqual({ in: ["loc_abj"] });
  });

  it("maps unassigned custodians to a null check", () => {
    const where = buildAssetWhere("org_1", {
      ...heuristicInterpret({ ...base, query: "" }),
      unassignedCustodian: true,
    });
    expect(where.custodianName).toBeNull();
  });

  it("maps cost bounds to a range", () => {
    const where = buildAssetWhere("org_1", {
      ...heuristicInterpret({ ...base, query: "" }),
      minCost: 100,
      maxCost: 500,
    });
    expect(where.purchaseCost).toEqual({ gte: 100, lte: 500 });
  });

  it("adds keyword search as an AND clause", () => {
    const where = buildAssetWhere("org_1", heuristicInterpret({ ...base, query: "projector" }));
    expect(where.AND).toEqual([
      {
        OR: [
          { name: { contains: "projector", mode: "insensitive" } },
          { assetTag: { contains: "projector", mode: "insensitive" } },
          { serialNumber: { contains: "projector", mode: "insensitive" } },
          { description: { contains: "projector", mode: "insensitive" } },
          { custodianName: { contains: "projector", mode: "insensitive" } },
        ],
      },
    ]);
  });
});

describe("describe", () => {
  it("summarises an empty filter", () => {
    expect(describeFilter(heuristicInterpret({ ...base, query: "" }), base)).toBe(
      "Showing all assets in this workspace.",
    );
  });
});
