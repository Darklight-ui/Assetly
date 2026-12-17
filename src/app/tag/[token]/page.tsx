import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export default async function PublicAssetPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const tag = await prisma.assetTag.findFirst({
    where: { publicToken: token },
    include: { asset: true, organization: { select: { name: true } } },
  });
  if (!tag || !tag.asset.publicEnabled) notFound();

  return (
    <main className="mx-auto flex min-h-screen max-w-xl items-center px-6 py-16">
      <section className="w-full rounded-3xl border border-white/10 bg-white p-8 text-slate-900 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-blue-600">
          Public asset record
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{tag.asset.name}</h1>
        <p className="mt-1 text-sm text-slate-500">{tag.organization.name}</p>

        <div className="mt-8 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-100 p-4">
            <p className="text-xs text-slate-500">Asset tag</p>
            <p className="mt-1 font-mono font-semibold">{tag.asset.assetTag}</p>
          </div>
          <div className="rounded-xl bg-slate-100 p-4">
            <p className="text-xs text-slate-500">Condition</p>
            <p className="mt-1 font-semibold">
              {tag.asset.condition.replaceAll("_", " ")}
            </p>
          </div>
        </div>

        {tag.asset.publicDescription && (
          <p className="mt-6 leading-7 text-slate-600">{tag.asset.publicDescription}</p>
        )}

        <p className="mt-8 text-xs text-slate-400">
          Only information approved for public viewing is shown.
        </p>
      </section>
    </main>
  );
}
