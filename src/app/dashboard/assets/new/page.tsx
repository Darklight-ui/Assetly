import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { canManage, requireMembership } from "@/lib/organization";
import { AssetIntake } from "@/components/asset-intake";

export default async function NewAsset() {
  const { membership } = await requireMembership();

  // The create endpoint rejects read-only roles anyway; showing the permission
  // message here avoids filling in a whole form that cannot be saved.
  if (!canManage(membership.role)) {
    return (
      <>
        <Link href="/dashboard/assets" className="text-sm text-slate-400 hover:text-white">
          ← Back to assets
        </Link>
        <section className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/10 p-6">
          <h1 className="text-xl font-semibold">You cannot add assets</h1>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Only owners, admins and asset managers can create asset records. Ask a
            workspace manager to add this asset.
          </p>
        </section>
      </>
    );
  }

  const [categories, locations] = await Promise.all([
    prisma.assetCategory.findMany({
      where: { organizationId: membership.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.location.findMany({
      where: { organizationId: membership.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <>
      <Link href="/dashboard/assets" className="text-sm text-slate-400">
        ← Back to assets
      </Link>
      <h1 className="mt-6 text-3xl font-semibold">Add an asset</h1>
      <p className="mt-2 text-sm text-slate-400">
        Create a traceable record in {membership.organization.name} for equipment,
        furniture or other physical inventory. Scan a photo or receipt to pre-fill
        the form, or enter the details manually.
      </p>
      <AssetIntake
        categories={categories}
        locations={locations}
        currency={membership.organization.currency}
      />
    </>
  );
}
