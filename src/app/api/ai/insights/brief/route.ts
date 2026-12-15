import { NextResponse } from "next/server";
import { guardRateLimit, getContext } from "@/lib/organization";
import { computeInsightReport, summariseInsights } from "@/lib/ai/insights";

/**
 * Optional AI-written brief for the current anomaly report. Rate limited tighter
 * than detection because this is the only insights call that may hit a paid
 * provider. Falls back to the deterministic summary when AI is unavailable.
 */
export async function POST(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;

  const limited = guardRateLimit(request, "ai-insights-brief", {
    limit: 6,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const report = await computeInsightReport(ctx.organization.id);
  const brief = await summariseInsights(report);

  return NextResponse.json({
    summary: brief.summary,
    source: brief.source,
    generatedAt: report.generatedAt,
  });
}
