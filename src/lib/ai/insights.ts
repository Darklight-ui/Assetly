import { prisma } from "@/lib/prisma";
import type { Insight, InsightReport, InsightSeverity } from "./types";
import { isAiEnabled, requestJson } from "./provider";

const DAY = 86_400_000;

const limits = {
  /** Most items listed per generated insight. */
  sample: 6,
  /** Hard ceiling on insights returned to keep the panel readable. */
  total: 40,
};

export async function computeInsightReport(organizationId: string): Promise<InsightReport> {
  const now = Date.now();
  const repairStuckCutoff = new Date(now - 60 * DAY);
  const overdueCheckoutCutoff = new Date(now - 30 * DAY);
  const warrantyCutoff = new Date(now + 60 * DAY);
  const warrantyGraceCutoff = new Date(now - 90 * DAY);

  const [
    missing,
    missingCount,
    damagedCount,
    repairStuck,
    repairStuckCount,
    overdue,
    overdueCount,
    missingLocationCount,
    missingCategoryCount,
    quantityMismatch,
    costOutliers,
    warrantyExpiring,
    warrantyExpiringCount,
  ] = await Promise.all([
    prisma.asset.findMany({
      where: { organizationId, condition: "MISSING" },
      select: { id: true, name: true, assetTag: true },
      orderBy: { updatedAt: "desc" },
      take: limits.sample,
    }),
    prisma.asset.count({ where: { organizationId, condition: "MISSING" } }),
    prisma.asset.count({ where: { organizationId, condition: "DAMAGED" } }),
    prisma.asset.findMany({
      where: {
        organizationId,
        condition: "UNDER_REPAIR",
        updatedAt: { lt: repairStuckCutoff },
      },
      select: { id: true, name: true, assetTag: true },
      orderBy: { updatedAt: "asc" },
      take: limits.sample,
    }),
    prisma.asset.count({
      where: {
        organizationId,
        condition: "UNDER_REPAIR",
        updatedAt: { lt: repairStuckCutoff },
      },
    }),
    prisma.assetAssignment.findMany({
      where: {
        status: "CHECKED_OUT",
        checkedOutAt: { lt: overdueCheckoutCutoff },
        asset: { organizationId },
      },
      select: {
        id: true,
        employeeName: true,
        checkedOutAt: true,
        asset: { select: { id: true, name: true, assetTag: true } },
      },
      orderBy: { checkedOutAt: "asc" },
      take: limits.sample,
    }),
    prisma.assetAssignment.count({
      where: {
        status: "CHECKED_OUT",
        checkedOutAt: { lt: overdueCheckoutCutoff },
        asset: { organizationId },
      },
    }),
    prisma.asset.count({ where: { organizationId, locationId: null } }),
    prisma.asset.count({ where: { organizationId, categoryId: null } }),
    findQuantityMismatches(organizationId),
    findCostOutliers(organizationId),
    prisma.asset.findMany({
      where: {
        organizationId,
        warrantyExpiry: { not: null, lte: warrantyCutoff, gte: warrantyGraceCutoff },
      },
      select: { id: true, name: true, assetTag: true, warrantyExpiry: true },
      orderBy: { warrantyExpiry: "asc" },
      take: limits.sample,
    }),
    prisma.asset.count({
      where: {
        organizationId,
        warrantyExpiry: { not: null, lte: warrantyCutoff, gte: warrantyGraceCutoff },
      },
    }),
  ]);

  const insights: Insight[] = [];

  if (missingCount > 0) {
    insights.push(
      ...missing.map((asset) => ({
        id: `missing-${asset.id}`,
        severity: "high" as InsightSeverity,
        category: "condition" as const,
        title: `${asset.name} is marked missing`,
        detail: "This asset has not been located. Confirm the record or start a search.",
        count: 1,
        assetId: asset.id,
        assetName: asset.name,
        assetTag: asset.assetTag,
        href: `/dashboard/assets/${asset.id}`,
      })),
    );
    if (missingCount > missing.length) {
      insights.push(
        aggregate(
          "missing-more",
          "high",
          "condition",
          `${missingCount - missing.length} more assets are marked missing`,
          "Review the missing-conditions filter to see the full list.",
        ),
      );
    }
  }

  if (damagedCount > 0) {
    insights.push({
      id: "damaged-total",
      severity: "medium",
      category: "condition",
      title: `${damagedCount} damaged asset${damagedCount === 1 ? "" : "s"}`,
      detail: "Damaged items often need repair, replacement or disposal. Review them before the next audit.",
      count: damagedCount,
      href: "/dashboard/assets",
    });
  }

  if (repairStuckCount > 0) {
    insights.push(
      ...repairStuck.map((asset) => ({
        id: `repair-${asset.id}`,
        severity: "medium" as InsightSeverity,
        category: "maintenance" as const,
        title: `${asset.name} has been in repair for over 60 days`,
        detail: "Follow up with the vendor or move the asset back to service.",
        count: 1,
        assetId: asset.id,
        assetName: asset.name,
        assetTag: asset.assetTag,
        href: `/dashboard/assets/${asset.id}`,
      })),
    );
    if (repairStuckCount > repairStuck.length) {
      insights.push(
        aggregate(
          "repair-more",
          "medium",
          "maintenance",
          `${repairStuckCount - repairStuck.length} more assets are stuck in repair`,
          "Assets left in repair for long periods usually hide cost or accountability gaps.",
        ),
      );
    }
  }

  if (overdueCount > 0) {
    insights.push(
      ...overdue.map((assignment) => ({
        id: `overdue-${assignment.id}`,
        severity: "high" as InsightSeverity,
        category: "assignment" as const,
        title: `${assignment.asset.name} checked out to ${assignment.employeeName} for over 30 days`,
        detail: `Checked out on ${assignment.checkedOutAt.toLocaleDateString("en-NG")}. Confirm it is still accounted for.`,
        count: 1,
        assetId: assignment.asset.id,
        assetName: assignment.asset.name,
        assetTag: assignment.asset.assetTag,
        href: `/dashboard/assets/${assignment.asset.id}`,
      })),
    );
    if (overdueCount > overdue.length) {
      insights.push(
        aggregate(
          "overdue-more",
          "high",
          "assignment",
          `${overdueCount - overdue.length} more check-outs are overdue`,
          "Long-running check-outs are a common source of unaccounted inventory.",
        ),
      );
    }
  }

  if (missingLocationCount > 0) {
    insights.push({
      id: "missing-location",
      severity: "low",
      category: "data-quality",
      title: `${missingLocationCount} asset${missingLocationCount === 1 ? "" : "s"} have no location`,
      detail: "Records without a location are harder to audit and find during a stock take.",
      count: missingLocationCount,
      href: "/dashboard/assets",
    });
  }

  if (missingCategoryCount > 0) {
    insights.push({
      id: "missing-category",
      severity: "low",
      category: "data-quality",
      title: `${missingCategoryCount} asset${missingCategoryCount === 1 ? "" : "s"} have no category`,
      detail: "Uncategorized assets weaken reporting and replacement planning.",
      count: missingCategoryCount,
      href: "/dashboard/categories",
    });
  }

  insights.push(...quantityMismatch);
  insights.push(...costOutliers);

  if (warrantyExpiringCount > 0) {
    insights.push(
      ...warrantyExpiring.map((asset) => ({
        id: `warranty-${asset.id}`,
        severity: "low" as InsightSeverity,
        category: "warranty" as const,
        title: `Warranty ends soon for ${asset.name}`,
        detail: `Warranty expires ${asset.warrantyExpiry?.toLocaleDateString("en-NG")}. Schedule service before it lapses.`,
        count: 1,
        assetId: asset.id,
        assetName: asset.name,
        assetTag: asset.assetTag,
        href: `/dashboard/assets/${asset.id}`,
      })),
    );
    if (warrantyExpiringCount > warrantyExpiring.length) {
      insights.push(
        aggregate(
          "warranty-more",
          "low",
          "warranty",
          `${warrantyExpiringCount - warrantyExpiring.length} more warranties expire within 60 days`,
          "Covered repairs are free; expired warranties are not.",
        ),
      );
    }
  }

  const sorted = sortInsights(insights.slice(0, limits.total));
  const counts = {
    high: sorted.filter((insight) => insight.severity === "high").length,
    medium: sorted.filter((insight) => insight.severity === "medium").length,
    low: sorted.filter((insight) => insight.severity === "low").length,
    total: sorted.length,
  };

  return {
    insights: sorted,
    counts,
    summary: describeReport(counts),
    generatedAt: new Date().toISOString(),
  };
}

function aggregate(
  id: string,
  severity: InsightSeverity,
  category: Insight["category"],
  title: string,
  detail: string,
): Insight {
  return { id, severity, category, title, detail, count: 0 };
}

function sortInsights(insights: Insight[]): Insight[] {
  const weight: Record<InsightSeverity, number> = { high: 0, medium: 1, low: 2 };
  return [...insights].sort(
    (a, b) => weight[a.severity] - weight[b.severity] || b.count - a.count,
  );
}

/** Assets whose condition counts add up to more units than the record holds. */
async function findQuantityMismatches(organizationId: string): Promise<Insight[]> {
  const rows = await prisma.asset.findMany({
    where: { organizationId },
    select: {
      id: true,
      name: true,
      assetTag: true,
      quantity: true,
      quantityGood: true,
      quantityDamaged: true,
      quantityUnaccounted: true,
    },
    take: 5000,
  });

  // The create/update rules only require good + damaged + unaccounted to be *at
  // most* the total, so a partial count is legitimate. Only an over-count (which
  // the API rejects but legacy or imported rows can still hold) is an anomaly.
  const mismatched = rows.filter(
    (row) => row.quantityGood + row.quantityDamaged + row.quantityUnaccounted > row.quantity,
  );
  if (!mismatched.length) return [];

  return [
    {
      id: "quantity-mismatch",
      severity: "medium",
      category: "data-quality",
      title: `${mismatched.length} asset${mismatched.length === 1 ? "" : "s"} have more condition units than their total`,
      detail: `Good + damaged + unaccounted exceeds the total quantity for ${mismatched
        .slice(0, limits.sample)
        .map((row) => row.name)
        .join(", ")}${mismatched.length > limits.sample ? " and others" : ""}.`,
      count: mismatched.length,
      href: "/dashboard/assets",
    },
  ];
}

/** Assets recorded at more than twice the average cost of their category. */
async function findCostOutliers(organizationId: string): Promise<Insight[]> {
  const rows = await prisma.asset.findMany({
    where: { organizationId, purchaseCost: { not: null }, categoryId: { not: null } },
    select: {
      id: true,
      name: true,
      assetTag: true,
      purchaseCost: true,
      categoryId: true,
      category: { select: { name: true } },
    },
    take: 5000,
  });

  const totals = new Map<string, { sum: number; count: number }>();
  for (const row of rows) {
    const categoryId = row.categoryId;
    if (!categoryId) continue;
    const current = totals.get(categoryId) ?? { sum: 0, count: 0 };
    current.sum += Number(row.purchaseCost ?? 0);
    current.count += 1;
    totals.set(categoryId, current);
  }

  const outliers = rows.filter((row) => {
    const categoryId = row.categoryId;
    if (!categoryId) return false;
    const stats = totals.get(categoryId);
    if (!stats || stats.count < 4) return false;
    const average = stats.sum / stats.count;
    const cost = Number(row.purchaseCost ?? 0);
    return average > 0 && cost > average * 2;
  });

  if (!outliers.length) return [];

  return [
    {
      id: "cost-outlier",
      severity: "low",
      category: "value",
      title: `${outliers.length} asset${outliers.length === 1 ? "" : "s"} cost far more than their category average`,
      detail: `${outliers
        .slice(0, limits.sample)
        .map((row) => `${row.name} (${row.category?.name})`)
        .join(", ")} ${outliers.length === 1 ? "is" : "are"} priced well above the typical item in the same category. Confirm the recorded cost or valuation.`,
      count: outliers.length,
      href: "/dashboard/assets",
    },
  ];
}

export function describeReport(counts: InsightReport["counts"]): string {
  if (!counts.total) {
    return "No anomalies detected in this workspace. Recent check-outs, repairs and quantities all look consistent.";
  }

  const segments: string[] = [];
  if (counts.high) segments.push(`${counts.high} high priority`);
  if (counts.medium) segments.push(`${counts.medium} medium priority`);
  if (counts.low) segments.push(`${counts.low} low priority`);

  return `Found ${counts.total} item${counts.total === 1 ? "" : "s"} worth reviewing (${segments.join(", ")}). Start with the high priority items: missing assets and overdue check-outs are the most common causes of unaccounted inventory.`;
}

/** Optional natural-language brief. Only used when a provider is configured. */
export async function summariseInsights(
  report: InsightReport,
): Promise<{ summary: string; source: "ai" | "heuristic" }> {
  if (!isAiEnabled()) {
    return { summary: report.summary, source: "heuristic" };
  }

  try {
    const raw = await requestJson<unknown>({
      messages: [
        {
          role: "system",
          content:
            "You are an inventory analyst for a small business. Write a short, plain-language brief (max 90 words) that explains the operational risk behind detected inventory anomalies. Do not invent data. Respond with JSON: { \"summary\": string }.",
        },
        {
          role: "user",
          content: JSON.stringify({
            counts: report.counts,
            top: report.insights.slice(0, 10).map((insight) => ({
              severity: insight.severity,
              category: insight.category,
              title: insight.title,
              count: insight.count,
            })),
          }),
        },
      ],
      temperature: 0.2,
      maxTokens: 300,
    });

    const summary = (raw as { summary?: unknown })?.summary;
    if (typeof summary === "string" && summary.trim()) {
      return { summary: summary.trim().slice(0, 600), source: "ai" };
    }
    return { summary: report.summary, source: "heuristic" };
  } catch {
    return { summary: report.summary, source: "heuristic" };
  }
}
