import { prisma } from "@/lib/prisma";

/**
 * Aggregations for the reports page. All queries are organization-scoped and
 * reduced in SQL (groupBy/aggregate) rather than in memory, so cost stays flat
 * as an inventory grows.
 */

export type ValueByGroup = {
  id: string | null;
  name: string;
  assets: number;
  units: number;
  value: number;
};

export type ConditionBreakdown = {
  condition: string;
  assets: number;
  units: number;
};

export type ReportData = {
  totals: {
    assets: number;
    units: number;
    value: number;
    avgCost: number;
    damagedUnits: number;
    missingAssets: number;
    disposedAssets: number;
  };
  byCategory: ValueByGroup[];
  byLocation: ValueByGroup[];
  byCondition: ConditionBreakdown[];
  maintenance: {
    records: number;
    spend: number;
    last90Days: number;
    upcoming: number;
  };
};

type GroupRow = {
  id: string | null;
  assets: number;
  units: number;
  value: number;
};

function toGroups(
  rows: GroupRow[],
  names: Map<string, string>,
  ungrouped: string,
): ValueByGroup[] {
  return rows
    .map((row) => ({
      id: row.id,
      name: (row.id ? names.get(row.id) : null) ?? ungrouped,
      assets: row.assets,
      units: row.units,
      value: row.value,
    }))
    .sort((a, b) => b.value - a.value || b.assets - a.assets);
}

export async function buildReport(organizationId: string): Promise<ReportData> {
  const now = Date.now();
  const day = 86_400_000;

  const [
    assetTotals,
    damagedAgg,
    missingCount,
    disposedCount,
    categories,
    locations,
    conditionGroups,
    maintenanceTotals,
    maintenanceRecent,
    maintenanceUpcoming,
    byCategoryRows,
    byLocationRows,
  ] = await Promise.all([
    prisma.asset.aggregate({
      where: { organizationId },
      _count: { _all: true },
      _sum: { quantity: true, purchaseCost: true },
    }),
    prisma.asset.aggregate({
      where: { organizationId },
      _sum: { quantityDamaged: true },
    }),
    prisma.asset.count({ where: { organizationId, condition: "MISSING" } }),
    prisma.asset.count({ where: { organizationId, condition: "DISPOSED" } }),
    prisma.assetCategory.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.location.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.asset.groupBy({
      by: ["condition"],
      where: { organizationId },
      _count: { _all: true },
      _sum: { quantity: true },
    }),
    prisma.maintenanceRecord.aggregate({
      where: { asset: { organizationId } },
      _count: { _all: true },
      _sum: { cost: true },
    }),
    prisma.maintenanceRecord.aggregate({
      where: {
        asset: { organizationId },
        performedAt: { gte: new Date(now - 90 * day) },
      },
      _sum: { cost: true },
    }),
    prisma.maintenanceRecord.count({
      where: {
        asset: { organizationId },
        nextDueAt: { not: null, gte: new Date(now), lte: new Date(now + 60 * day) },
      },
    }),
    prisma.asset.groupBy({
      by: ["categoryId"],
      where: { organizationId },
      _count: { _all: true },
      _sum: { quantity: true, purchaseCost: true },
    }),
    prisma.asset.groupBy({
      by: ["locationId"],
      where: { organizationId },
      _count: { _all: true },
      _sum: { quantity: true, purchaseCost: true },
    }),
  ]);

  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const locationName = new Map(locations.map((l) => [l.id, l.name]));

  const totalValue = Number(assetTotals._sum.purchaseCost ?? 0);
  const totalAssets = assetTotals._count._all;

  return {
    totals: {
      assets: totalAssets,
      units: assetTotals._sum.quantity ?? 0,
      value: totalValue,
      avgCost: totalAssets ? totalValue / totalAssets : 0,
      damagedUnits: damagedAgg._sum.quantityDamaged ?? 0,
      missingAssets: missingCount,
      disposedAssets: disposedCount,
    },
    byCategory: toGroups(
      byCategoryRows.map((row) => ({
        id: row.categoryId,
        assets: row._count._all,
        units: row._sum.quantity ?? 0,
        value: Number(row._sum.purchaseCost ?? 0),
      })),
      categoryName,
      "Uncategorized",
    ),
    byLocation: toGroups(
      byLocationRows.map((row) => ({
        id: row.locationId,
        assets: row._count._all,
        units: row._sum.quantity ?? 0,
        value: Number(row._sum.purchaseCost ?? 0),
      })),
      locationName,
      "Unassigned",
    ),
    byCondition: conditionGroups
      .map((row) => ({
        condition: row.condition,
        assets: row._count._all,
        units: row._sum.quantity ?? 0,
      }))
      .sort((a, b) => b.assets - a.assets),
    maintenance: {
      records: maintenanceTotals._count._all,
      spend: Number(maintenanceTotals._sum.cost ?? 0),
      last90Days: Number(maintenanceRecent._sum.cost ?? 0),
      upcoming: maintenanceUpcoming,
    },
  };
}
