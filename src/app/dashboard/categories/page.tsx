import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { canManage, requireMembership } from "@/lib/organization";
import { TaxonomyManager } from "@/components/taxonomy-manager";

export default async function CategoriesPage() {
  const { membership } = await requireMembership();

  const categories = await prisma.assetCategory.findMany({
    where: { organizationId: membership.organizationId },
    include: { _count: { select: { assets: true } } },
    orderBy: { name: "asc" },
  });

  const items = categories.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description,
    assetCount: category._count.assets,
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
        <h1 className="mt-2 text-3xl font-semibold">Asset categories</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Group inventory into shared categories for {membership.organization.name}.
          Deleting a category leaves its assets in place, uncategorized.
        </p>
      </header>
      <TaxonomyManager
        kind="category"
        items={items}
        canManage={canManage(membership.role)}
      />
    </>
  );
}
