import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  CircleDot,
  Wrench,
} from "lucide-react";
import { requireMembership } from "@/lib/organization";
import { computeInsightReport } from "@/lib/ai/insights";
import type { InsightSeverity } from "@/lib/ai/types";
import { AiInsightBrief } from "@/components/ai-insight-brief";

const severityStyles: Record<
  InsightSeverity,
  { label: string; className: string; icon: typeof AlertTriangle }
> = {
  high: {
    label: "High",
    className: "bg-red-400/10 text-red-300",
    icon: AlertTriangle,
  },
  medium: {
    label: "Medium",
    className: "bg-amber-400/10 text-amber-300",
    icon: Wrench,
  },
  low: {
    label: "Low",
    className: "bg-blue-400/10 text-blue-300",
    icon: CircleDot,
  },
};

export default async function InsightsPage() {
  const { membership } = await requireMembership();
  const report = await computeInsightReport(membership.organizationId);

  return (
    <>
      <Link href="/dashboard" className="text-sm text-slate-400 hover:text-white">
        <ArrowLeft className="mr-2 inline" size={15} />
        Back to dashboard
      </Link>

      <header className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[.18em] text-blue-300">
            Intelligence
          </p>
          <h1 className="mt-2 text-3xl font-semibold">AI insights</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Automatic checks across your inventory for missing assets, overdue
            check-outs, stuck repairs, expiring warranties, cost outliers and data
            gaps in {membership.organization.name}.
          </p>
        </div>
        <div className="flex gap-3">
          <SeverityStat
            label="High"
            value={report.counts.high}
            className="text-red-300"
          />
          <SeverityStat
            label="Medium"
            value={report.counts.medium}
            className="text-amber-300"
          />
          <SeverityStat label="Low" value={report.counts.low} className="text-blue-300" />
        </div>
      </header>

      <div className="mt-7">
        <AiInsightBrief summary={report.summary} />
      </div>

      {report.insights.length === 0 ? (
        <section className="mt-6 rounded-2xl border border-white/[.08] bg-[#0d121d] p-10 text-center">
          <BadgeCheck className="mx-auto text-emerald-300" size={30} />
          <h2 className="mt-4 font-semibold">Nothing needs attention</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
            No missing assets, overdue check-outs, stuck repairs or data gaps were
            detected in this workspace. Checks run whenever you open this page.
          </p>
        </section>
      ) : (
        <section className="mt-6 overflow-hidden rounded-2xl border border-white/[.08] bg-[#0d121d]">
          <div className="border-b border-white/[.07] px-5 py-4">
            <p className="text-sm font-medium">
              {report.counts.total} item{report.counts.total === 1 ? "" : "s"} to review
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Last checked {new Date(report.generatedAt).toLocaleString("en-NG")}
            </p>
          </div>
          <ul>
            {report.insights.map((insight) => {
              const style = severityStyles[insight.severity];
              const Icon = style.icon;
              const body = (
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-medium ${style.className}`}
                  >
                    <Icon size={12} />
                    {style.label}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{insight.title}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {insight.detail}
                    </p>
                  </div>
                  {insight.href && (
                    <ArrowUpRight
                      size={15}
                      className="mt-1 shrink-0 text-slate-600"
                    />
                  )}
                </div>
              );

              return (
                <li key={insight.id} className="border-t border-white/[.05] first:border-t-0">
                  {insight.href ? (
                    <Link
                      href={insight.href}
                      className="block px-5 py-4 hover:bg-white/[.025]"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="px-5 py-4">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="mt-6 text-xs leading-5 text-slate-600">
        Detection is computed from your own records and stays inside your workspace.
        No inventory data is sent anywhere except the optional written brief, which
        only summarizes the findings above.
      </p>
    </>
  );
}

function SeverityStat({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className: string;
}) {
  return (
    <div className="rounded-2xl border border-white/[.08] bg-[#0d121d] px-4 py-3 text-center">
      <p className={`text-2xl font-semibold ${className}`}>{value}</p>
      <p className="mt-0.5 text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </p>
    </div>
  );
}
