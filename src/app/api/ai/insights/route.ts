import { NextResponse } from "next/server";
import { guardRateLimit, getContext } from "@/lib/organization";
import { computeInsightReport } from "@/lib/ai/insights";

/**
 * Organization-scoped anomaly detection. Deterministic only, so the insights page
 * never waits on (or pays for) an AI call. The optional AI brief is requested
 * separately through `POST /api/ai/insights/brief`.
 */
export async function GET(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;

  const limited = guardRateLimit(request, "ai-insights", { limit: 60, windowMs: 60_000 });
  if (limited) return limited;

  const report = await computeInsightReport(ctx.organization.id);

  return NextResponse.json({
    insights: report.insights,
    counts: report.counts,
    generatedAt: report.generatedAt,
    summary: report.summary,
    source: "heuristic" as const,
  });
}
