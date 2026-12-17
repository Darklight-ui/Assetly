import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/organization";
import { QrLabelGenerator } from "@/components/qr-label-generator";

export default async function TagsPage({
  searchParams,
}: {
  searchParams: Promise<{ assetId?: string }>;
}) {
  const { membership } = await requireMembership();
  const { assetId } = await searchParams;

  // Load every asset option server-side so the generator is not limited to the
  // first page of results.
  const assets = await prisma.asset.findMany({
    where: { organizationId: membership.organizationId },
    select: { id: true, name: true, assetTag: true },
    orderBy: [{ name: "asc" }],
    take: 5000,
  });

  return (
    <>
      <Link href="/dashboard" className="text-sm text-slate-400 hover:text-white">
        <ArrowLeft className="mr-2 inline" size={15} />
        Dashboard
      </Link>
      <div className="mt-6">
        <p className="text-xs uppercase tracking-[.18em] text-blue-300">Asset tagging</p>
        <h1 className="mt-2 text-3xl font-semibold">QR label generator</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Generate a QR code that points to an HTTPS asset URL. A public record is
          shown only after an authorized manager enables public visibility for that
          asset.
        </p>
      </div>
      <QrLabelGenerator assets={assets} initialAssetId={assetId ?? ""} />
    </>
  );
}
