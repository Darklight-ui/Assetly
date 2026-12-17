import type { ReactNode } from "react";
import type { Metadata } from "next";
import { MobileDashboardNav } from "@/components/mobile-dashboard-nav";
import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { getMemberships, requireMembership } from "@/lib/organization";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, userId, membership } = await requireMembership();
  const memberships = await getMemberships(userId);

  return (
    <main className="min-h-screen">
      <DashboardSidebar
        workspaces={memberships.map((m) => ({
          organizationId: m.organizationId,
          name: m.organization.name,
          role: m.role,
        }))}
        activeOrganizationId={membership.organizationId}
        organizationName={membership.organization.name}
        userName={user.name ?? user.email ?? "Account"}
      />
      <MobileDashboardNav />
      <div className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-5 py-7 lg:px-10 lg:py-10">{children}</div>
      </div>
    </main>
  );
}
