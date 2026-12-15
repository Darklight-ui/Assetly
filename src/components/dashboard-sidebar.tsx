"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  FolderTree,
  History,
  LogOut,
  MapPin,
  PackageCheck,
  QrCode,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { WorkspaceSwitcher, type WorkspaceOption } from "@/components/workspace-switcher";
import { signOutAction } from "@/lib/actions";

type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

const links: NavLink[] = [
  { href: "/dashboard", label: "Overview", icon: Boxes, exact: true },
  { href: "/dashboard/assets", label: "Assets", icon: PackageCheck },
  { href: "/dashboard/categories", label: "Categories", icon: FolderTree },
  { href: "/dashboard/locations", label: "Locations", icon: MapPin },
  { href: "/dashboard/tags", label: "QR labels", icon: QrCode },
  { href: "/dashboard/insights", label: "AI insights", icon: Sparkles },
  { href: "/dashboard/reports", label: "Reports", icon: BarChart3 },
  { href: "/dashboard/audit", label: "Audit log", icon: History },
];

export function DashboardSidebar({
  workspaces,
  activeOrganizationId,
  organizationName,
  userName,
}: {
  workspaces: WorkspaceOption[];
  activeOrganizationId: string;
  organizationName: string;
  userName: string;
}) {
  const pathname = usePathname();

  return (
    <aside className="fixed hidden h-screen w-64 border-r border-white/[.08] bg-[#090d15] p-5 lg:block">
      <Link href="/" className="flex items-center gap-2 text-lg font-semibold">
        <span className="grid size-9 place-items-center rounded-xl bg-blue-500">
          <Boxes size={18} />
        </span>
        assetly<span className="text-blue-400">.</span>
      </Link>

      <div className="mt-6">
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeOrganizationId={activeOrganizationId}
        />
      </div>

      <nav aria-label="Dashboard navigation" className="mt-8">
        <p className="px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-600">
          Workspace
        </p>
        <div className="mt-3 space-y-1">
          {links.map(({ href, label, icon: Icon, exact }) => {
            const active = exact
              ? pathname === href
              : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "block rounded-xl bg-blue-500/10 px-3 py-3 text-sm font-medium text-blue-300"
                    : "block rounded-xl px-3 py-3 text-sm text-slate-400 hover:bg-white/[.04] hover:text-white"
                }
              >
                <Icon className="mr-2 inline" size={16} />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="absolute bottom-5 left-5 right-5 border-t border-white/[.08] pt-4">
        <p className="truncate text-sm font-medium">{userName}</p>
        <p className="mt-1 truncate text-xs text-slate-500">{organizationName}</p>
        <form action={signOutAction}>
          <button className="mt-4 text-xs text-slate-500 hover:text-white">
            <LogOut className="mr-2 inline" size={14} />
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
