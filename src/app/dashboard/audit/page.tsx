import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/organization";

const ACTION_STYLES: Record<string, string> = {
  CREATE: "bg-emerald-400/10 text-emerald-300",
  UPDATE: "bg-blue-400/10 text-blue-300",
  DELETE: "bg-red-400/10 text-red-300",
  CHECK_OUT: "bg-amber-400/10 text-amber-300",
  CHECK_IN: "bg-emerald-400/10 text-emerald-300",
};

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; action?: string }>;
}) {
  const { membership } = await requireMembership();
  const { page: pageParam, action: actionParam } = await searchParams;

  const page = Math.max(1, Number(pageParam) || 1);
  const pageSize = 30;
  const action = actionParam?.trim().toUpperCase() || "";
  const where = {
    organizationId: membership.organizationId,
    ...(action ? { action } : {}),
  };

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        actor: { select: { name: true, email: true } },
        asset: { select: { id: true, name: true, assetTag: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const actions = ["", "CREATE", "UPDATE", "DELETE", "CHECK_OUT", "CHECK_IN"];

  return (
    <>
      <Link href="/dashboard" className="text-sm text-slate-400 hover:text-white">
        <ArrowLeft className="mr-2 inline" size={15} />
        Dashboard
      </Link>

      <header className="mt-6">
        <p className="text-xs uppercase tracking-[.18em] text-blue-300">Accountability</p>
        <h1 className="mt-2 text-3xl font-semibold">Audit log</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Every recorded change in {membership.organization.name}, newest first.
          Entries are written in the same transaction as the change itself.
        </p>
      </header>

      <div className="mt-6 flex flex-wrap gap-2">
        {actions.map((value) => {
          const active = value === action;
          const href = value ? `/dashboard/audit?action=${value}` : "/dashboard/audit";
          return (
            <Link
              key={value || "all"}
              href={href}
              className={
                active
                  ? "rounded-full border border-blue-400/40 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-200"
                  : "rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-400 hover:text-white"
              }
            >
              {value ? value.replaceAll("_", " ") : "All actions"}
            </Link>
          );
        })}
      </div>

      <section className="mt-5 overflow-hidden rounded-2xl border border-white/[.08] bg-[#0d121d]">
        <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="text-blue-300" size={18} />
            <p className="text-sm font-medium">Activity</p>
          </div>
          <p className="text-xs text-slate-500">{total.toLocaleString()} entries</p>
        </div>

        {logs.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">
            No audit entries found for this filter.
          </p>
        ) : (
          <ul className="divide-y divide-white/[.05]">
            {logs.map((log) => (
              <li key={log.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      ACTION_STYLES[log.action] ?? "bg-white/[.06] text-slate-300"
                    }`}
                  >
                    {log.action.replaceAll("_", " ")}
                  </span>
                  <span className="text-xs uppercase tracking-wide text-slate-500">
                    {log.entityType.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-200">
                  {log.asset ? (
                    <Link
                      href={`/dashboard/assets/${log.asset.id}`}
                      className="font-medium hover:text-blue-200"
                    >
                      {log.asset.name}
                    </Link>
                  ) : (
                    <span className="font-medium">{log.entityId.slice(0, 10)}…</span>
                  )}{" "}
                  <span className="text-slate-500">
                    by {log.actor?.name ?? log.actor?.email ?? "System"}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {log.createdAt.toLocaleString("en-NG")}
                  {log.ipAddress ? ` · ${log.ipAddress}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t border-white/[.07] px-5 py-4">
          <p className="text-xs text-slate-500">
            Page {page} of {pages}
          </p>
          <div className="flex gap-2 text-sm">
            <PageLink disabled={page <= 1} href={buildHref(action, page - 1)}>
              Previous
            </PageLink>
            <PageLink disabled={page >= pages} href={buildHref(action, page + 1)}>
              Next
            </PageLink>
          </div>
        </div>
      </section>
    </>
  );
}

function buildHref(action: string, page: number) {
  const params = new URLSearchParams();
  if (action) params.set("action", action);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/dashboard/audit?${query}` : "/dashboard/audit";
}

function PageLink({
  disabled,
  href,
  children,
}: {
  disabled: boolean;
  href: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span className="cursor-not-allowed rounded-lg border border-white/10 px-3 py-1.5 text-slate-600">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="rounded-lg border border-white/10 px-3 py-1.5 text-slate-300 hover:bg-white/[.04] hover:text-white"
    >
      {children}
    </Link>
  );
}
