import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getContext, guardRateLimit } from "@/lib/organization";
import { toCsv } from "@/lib/csv";

export async function GET(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;

  const limited = guardRateLimit(request, "report-export", { limit: 10, windowMs: 60_000 });
  if (limited) return limited;

  const assets = await prisma.asset.findMany({
    where: { organizationId: ctx.organization.id },
    include: { category: true, location: true },
    orderBy: [{ name: "asc" }],
  });

  const headers = [
    "assetTag",
    "name",
    "category",
    "location",
    "condition",
    "quantity",
    "quantityGood",
    "quantityDamaged",
    "quantityUnaccounted",
    "serialNumber",
    "custodianName",
    "supplier",
    "purchaseDate",
    "purchaseCost",
    "currency",
    "warrantyExpiry",
    "notes",
    "description",
    "publicEnabled",
    "updatedAt",
  ];

  const rows = assets.map((asset) => [
    asset.assetTag,
    asset.name,
    asset.category?.name ?? "",
    asset.location?.name ?? "",
    asset.condition,
    asset.quantity,
    asset.quantityGood,
    asset.quantityDamaged,
    asset.quantityUnaccounted,
    asset.serialNumber ?? "",
    asset.custodianName ?? "",
    asset.supplier ?? "",
    asset.purchaseDate ? asset.purchaseDate.toISOString().slice(0, 10) : "",
    asset.purchaseCost?.toString() ?? "",
    ctx.organization.currency,
    asset.warrantyExpiry ? asset.warrantyExpiry.toISOString().slice(0, 10) : "",
    asset.notes ?? "",
    asset.description ?? "",
    asset.publicEnabled ? "yes" : "no",
    asset.updatedAt.toISOString(),
  ]);

  const csv = toCsv(headers, rows);

  const filename = `inventory-${ctx.organization.slug}-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
