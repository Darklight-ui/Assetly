import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { canManage, requireMembership } from "@/lib/organization";
import { TaxonomyManager } from "@/components/taxonomy-manager";

export default async function LocationsPage() {
  const { membership } = await requireMembership();

  const locations = await prisma.location.findMany({
    where: { organizationId: membership.organizationId },
    include: { _count: { select: { assets: true } } },
    orderBy: { name: "asc" },
  });

  const items = locations.map((location) => ({
    id: location.id,
    name: location.name,
    building: location.building,
    floor: location.floor,
    room: location.room,
    department: location.department,
    assetCount: location._count.assets,
  }));

  return (
    <>
      <Link href="/dashboard" className="text-sm text-slate-400 hover:text-white">
        <ArrowLeft className="mr-2 inline" size={15} />
        Dashboard
      </Link>
      <header className="mt-6">
        <p className="text-xs uppercase tracking-[.18em] text-blue-300">
          Workspace setup
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Locations</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Track where equipment lives across {membership.organization.name}.
          Deleting a location clears it from its assets without deleting the asset
          records.
        </p>
      </header>
      <TaxonomyManager
        kind="location"
        items={items}
        canManage={canManage(membership.role)}
      />
    </>
  );
}
