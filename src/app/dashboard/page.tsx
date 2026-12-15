import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  MapPin,
  PackageCheck,
  Plus,
  QrCode,
  Sparkles,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/organization";
import { computeInsightReport } from "@/lib/ai/insights";
import { formatMoney } from "@/lib/format";

export default async function Dashboard() {
  const { session, membership } = await requireMembership();
  const orgId = membership.organizationId;

  const [
    total,
    goodUnits,
    damagedUnits,
    unaccountedUnits,
    underRepairUnits,
    unassigned,
    assets,
    categoryCount,
    locations,
    insightReport,
    totalValue,
  ] = await Promise.all([
    prisma.asset.count({ where: { organizationId: orgId } }),
    prisma.asset.aggregate({
      where: { organizationId: orgId },
      _sum: { quantityGood: true },
    }),
    prisma.asset.aggregate({
      where: { organizationId: orgId },
      _sum: { quantityDamaged: true },
    }),
    prisma.asset.aggregate({
      where: { organizationId: orgId },
      _sum: { quantityUnaccounted: true },
    }),
    prisma.asset.aggregate({
      where: { organizationId: orgId, condition: "UNDER_REPAIR" },
      _sum: { quantity: true },
    }),
    prisma.asset.count({
      where: { organizationId: orgId, custodianName: null },
    }),
    prisma.asset.findMany({
      where: { organizationId: orgId },
      include: { category: true, location: true },
      orderBy: { updatedAt: "desc" },
      take: 8,
    }),
    prisma.assetCategory.count({ where: { organizationId: orgId } }),
    prisma.location.count({ where: { organizationId: orgId } }),
    computeInsightReport(orgId),
    prisma.asset.aggregate({
      where: { organizationId: orgId },
      _sum: { purchaseCost: true },
    }),
  ]);

  const damaged = damagedUnits._sum.quantityDamaged ?? 0;
  const unaccounted = unaccountedUnits._sum.quantityUnaccounted ?? 0;
  const underRepair = underRepairUnits._sum.quantity ?? 0;
  const needsAttention = damaged + unaccounted + underRepair;
  const currency = membership.organization.currency;

  return (
    <>
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs text-slate-500">
            {membership.organization.name} / Overview
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Good to see you, {session?.user?.name?.split(" ")[0] ?? "there"}.
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Here&apos;s what&apos;s happening with your assets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard/assets/new"
            className="inline-flex items-center justify-center rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold hover:bg-blue-400"
          >
            <Plus className="mr-2" size={17} />
            Add asset
          </Link>
        </div>
      </header>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          title="Asset records"
          value={total.toLocaleString()}
          hint={`${locations} location${locations === 1 ? "" : "s"}`}
          icon={<Boxes size={18} />}
        />
        <Stat
          title="Units in good condition"
          value={(goodUnits._sum.quantityGood ?? 0).toLocaleString()}
          hint="Units recorded as good"
          icon={<PackageCheck size={18} />}
        />
        <Stat
          title="Units needing attention"
          value={needsAttention.toLocaleString()}
          hint={`${damaged} damaged · ${unaccounted} unaccounted · ${underRepair} under repair`}
          icon={<AlertTriangle size={18} />}
        />
        <Stat
          title="Recorded value"
          value={formatMoney(currency, totalValue._sum.purchaseCost ?? 0)}
          hint={`${unassigned} asset record${unassigned === 1 ? "" : "s"} without a custodian`}
          icon={<ArrowUpRight size={18} />}
        />
      </div>
      <div className="mt-8 grid gap-5 xl:grid-cols-[1.5fr_.7fr]">
        <section className="overflow-hidden rounded-2xl border border-white/[.08] bg-[#0d121d]">
          <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-5">
            <div>
              <h2 className="font-semibold">Recently updated</h2>
              <p className="mt-1 text-xs text-slate-500">
                Latest changes in your inventory
              </p>
            </div>
            <Link
              href="/dashboard/assets"
              className="text-xs text-blue-300 hover:text-blue-200"
            >
              View all <ArrowUpRight className="ml-1 inline" size={14} />
            </Link>
          </div>
          {assets.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-blue-500/10 text-blue-300">
                <Boxes size={22} />
              </div>
              <h3 className="mt-4 font-semibold">Your inventory starts here</h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-400">
                Add your first asset to start tracking condition, location and
                value.
              </p>
              <Link
                href="/dashboard/assets/new"
                className="mt-5 inline-flex rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold"
              >
                Add first asset
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Asset</th>
                    <th className="px-4 py-3 font-medium">Location</th>
                    <th className="px-4 py-3 font-medium">Condition</th>
                    <th className="px-5 py-3 font-medium">Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((a) => (
                    <tr
                      key={a.id}
                      className="border-t border-white/[.05] hover:bg-white/[.02]"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`/dashboard/assets/${a.id}`}
                          className="font-medium hover:text-blue-200"
                        >
                          {a.name}
                        </Link>
                        <p className="mt-1 font-mono text-[10px] text-slate-500">
                          {a.assetTag}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-400">
                        {a.location?.name ?? "Not assigned"}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-2 py-1 text-[10px] ${a.condition === "GOOD" ? "bg-emerald-400/10 text-emerald-300" : a.condition === "DAMAGED" || a.condition === "MISSING" ? "bg-red-400/10 text-red-300" : "bg-amber-400/10 text-amber-300"}`}
                        >
                          {a.condition.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-300">{a.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <div className="space-y-5">
          <section className="rounded-2xl border border-white/[.08] bg-[#0d121d] p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-semibold">
                  <Sparkles className="text-blue-300" size={16} />
                  Needs attention
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Detected from your inventory
                </p>
              </div>
              <Link
                href="/dashboard/insights"
                className="text-xs text-blue-300 hover:text-blue-200"
              >
                View all <ArrowUpRight className="ml-1 inline" size={13} />
              </Link>
            </div>
            {insightReport.insights.length === 0 ? (
              <p className="mt-4 text-sm leading-6 text-slate-400">
                No missing assets, overdue check-outs or data gaps found.
                You&apos;re in good shape.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {insightReport.insights.slice(0, 3).map((insight) => (
                  <li key={insight.id} className="flex gap-2.5">
                    <span
                      className={`mt-1.5 size-1.5 shrink-0 rounded-full ${
                        insight.severity === "high"
                          ? "bg-red-400"
                          : insight.severity === "medium"
                            ? "bg-amber-400"
                            : "bg-blue-400"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm text-slate-200">
                        {insight.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500">
                        {insight.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="rounded-2xl border border-white/[.08] bg-[#0d121d] p-5">
            <h2 className="font-semibold">Workspace setup</h2>
            <p className="mt-1 text-xs text-slate-500">Your inventory foundation</p>
            <div className="mt-5 space-y-4">
              {[
                [
                  "Asset categories",
                  categoryCount,
                  "Manage shared categories",
                  "/dashboard/categories",
                ],
                [
                  "Office locations",
                  locations,
                  "Organize buildings and rooms",
                  "/dashboard/locations",
                ],
              ].map(([title, count, desc, href]) => (
                <Link
                  key={String(title)}
                  href={String(href)}
                  className="flex items-center justify-between gap-3 rounded-xl px-2 py-2 hover:bg-white/[.04]"
                >
                  <div>
                    <p className="text-sm font-medium">{title}</p>
                    <p className="mt-1 text-xs text-slate-500">{desc}</p>
                  </div>
                  <span className="rounded-lg bg-white/[.05] px-3 py-2 text-sm">
                    {count}
                  </span>
                </Link>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-blue-400/20 bg-gradient-to-br from-blue-500/10 to-transparent p-5">
            <QrCode className="text-blue-300" size={22} />
            <h2 className="mt-4 font-semibold">Make assets scannable</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Generate QR codes to connect physical items with their digital
              records.
            </p>
            <Link
              href="/dashboard/tags"
              className="mt-4 inline-flex text-sm font-medium text-blue-300 hover:text-blue-200"
            >
              Generate asset labels <ArrowUpRight className="ml-1" size={16} />
            </Link>
          </section>
        </div>
      </div>
      <p className="mt-8 text-xs text-slate-600">
        <MapPin className="mr-1 inline" size={13} />
        {membership.organization.currency} workspace · Your data is scoped to your
        organization.
      </p>
    </>
  );
}

function Stat({
  title,
  value,
  hint,
  icon,
}: {
  title: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/[.08] bg-[#0d121d] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <span className="grid size-9 place-items-center rounded-xl bg-blue-500/10 text-blue-300">
          {icon}
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
    </div>
  );
}
