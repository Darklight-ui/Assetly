import Link from "next/link";
import { ArrowLeft, BarChart3, Download, TrendingUp, Wrench } from "lucide-react";
import { requireMembership } from "@/lib/organization";
import { buildReport, type ValueByGroup } from "@/lib/reports";
import { formatMoney } from "@/lib/format";

export default async function ReportsPage() {
  const { membership } = await requireMembership();
  const report = await buildReport(membership.organizationId);
  const currency = membership.organization.currency;
  const money = (value: number) => formatMoney(currency, value);

  const maxCategoryValue = Math.max(1, ...report.byCategory.map((c) => c.value));
  const maxLocationValue = Math.max(1, ...report.byLocation.map((l) => l.value));
  const conditionTotal = Math.max(
    1,
    report.byCondition.reduce((sum, c) => sum + c.assets, 0),
  );

  return (
    <>
      <Link href="/dashboard" className="text-sm text-slate-400 hover:text-white">
        <ArrowLeft className="mr-2 inline" size={15} />
        Dashboard
      </Link>

      <header className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[.18em] text-blue-300">Analysis</p>
          <h1 className="mt-2 text-3xl font-semibold">Reports</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Value, condition and maintenance across {membership.organization.name}.
            Figures are computed from your recorded purchase costs.
          </p>
        </div>
        <a
          href="/api/reports/export"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0d121d] px-4 py-3 text-sm text-slate-200 hover:bg-white/[.04]"
        >
          <Download size={15} />
          Export CSV
        </a>
      </header>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total asset records" value={report.totals.assets.toLocaleString()} hint="Distinct records" />
        <Stat label="Total units" value={report.totals.units.toLocaleString()} hint="Sum of quantities" />
        <Stat label="Recorded value" value={money(report.totals.value)} hint={`Avg ${money(report.totals.avgCost)}/record`} />
        <Stat label="Maintenance spend" value={money(report.maintenance.spend)} hint={`${report.maintenance.records} records · ${money(report.maintenance.last90Days)} in 90 days`} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Breakdown
          title="Value by category"
          icon={<BarChart3 className="text-blue-300" size={18} />}
          rows={report.byCategory}
          max={maxCategoryValue}
          currency={currency}
          empty="No categorized assets with recorded value yet."
        />
        <Breakdown
          title="Value by location"
          icon={<TrendingUp className="text-blue-300" size={18} />}
          rows={report.byLocation}
          max={maxLocationValue}
          currency={currency}
          empty="No assets with a location or recorded value yet."
        />
      </div>

      <section className="mt-5 overflow-hidden rounded-2xl border border-white/[.08] bg-[#0d121d]">
        <div className="border-b border-white/[.07] px-5 py-4">
          <h2 className="font-semibold">Condition breakdown</h2>
          <p className="mt-1 text-xs text-slate-500">Asset records by current condition</p>
        </div>
        {report.byCondition.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500">No assets recorded yet.</p>
        ) : (
          <ul className="divide-y divide-white/[.05]">
            {report.byCondition.map((row) => {
              const pct = Math.round((row.assets / conditionTotal) * 100);
              return (
                <li key={row.condition} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium">
                      {row.condition.replaceAll("_", " ")}
                    </span>
                    <span className="text-slate-400">
                      {row.assets} record{row.assets === 1 ? "" : "s"} · {row.units} unit
                      {row.units === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[.06]">
                    <div
                      className={`h-full rounded-full ${
                        row.condition === "GOOD"
                          ? "bg-emerald-400"
                          : row.condition === "DAMAGED" || row.condition === "MISSING"
                            ? "bg-red-400"
                            : "bg-amber-400"
                      }`}
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-5 grid gap-5 sm:grid-cols-3">
        <MiniStat label="Damaged units" value={report.totals.damagedUnits.toLocaleString()} tone="danger" />
        <MiniStat label="Missing records" value={report.totals.missingAssets.toLocaleString()} tone="danger" />
        <MiniStat label="Maintenance due (60d)" value={report.maintenance.upcoming.toLocaleString()} tone="warn" icon={<Wrench size={15} />} />
      </div>
    </>
  );
}

function Breakdown({
  title,
  icon,
  rows,
  max,
  currency,
  empty,
}: {
  title: string;
  icon: React.ReactNode;
  rows: ValueByGroup[];
  max: number;
  currency: string;
  empty: string;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/[.08] bg-[#0d121d]">
      <div className="flex items-center gap-2 border-b border-white/[.07] px-5 py-4">
        {icon}
        <h2 className="font-semibold">{title}</h2>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-white/[.05]">
          {rows.slice(0, 10).map((row) => (
            <li key={row.id ?? row.name} className="px-5 py-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate font-medium">{row.name}</span>
                <span className="shrink-0 text-slate-400">
                  {formatMoney(currency, row.value)}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[.06]">
                <div
                  className="h-full rounded-full bg-blue-400"
                  style={{ width: `${Math.max(2, Math.round((row.value / max) * 100))}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {row.assets} record{row.assets === 1 ? "" : "s"} · {row.units} unit
                {row.units === 1 ? "" : "s"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-white/[.08] bg-[#0d121d] p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: "danger" | "warn";
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/[.08] bg-[#0d121d] p-5">
      <p className="flex items-center gap-2 text-xs text-slate-400">
        {icon}
        {label}
      </p>
      <p
        className={`mt-2 text-xl font-semibold ${
          tone === "danger" ? "text-red-300" : "text-amber-300"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
