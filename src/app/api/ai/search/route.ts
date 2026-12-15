import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { guardRateLimit, getContext } from "@/lib/organization";
import { buildAssetWhere, interpretAssetQuery } from "@/lib/ai/search";
import type { AssetSearchRow } from "@/lib/ai/types";

const schema = z.object({
  query: z.string().trim().min(2, "Ask a question about your inventory.").max(300),
  page: z.coerce.number().int().min(1).max(500).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

/**
 * Natural-language inventory search. The AI (or the heuristic fallback) returns a
 * validated filter which is executed server-side against the organization scope.
 * The model never writes SQL and never reaches another tenant's data.
 */
export async function POST(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;

  const limited = guardRateLimit(request, "ai-search", { limit: 30, windowMs: 60_000 });
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a question to search." },
      { status: 400 },
    );
  }

  const organizationId = ctx.organization.id;
  const [categories, locations] = await Promise.all([
    prisma.assetCategory.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.location.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const { filter, source } = await interpretAssetQuery({
    query: parsed.data.query,
    categories,
    locations,
    currency: ctx.organization.currency,
  });

  const page = parsed.data.page ?? 1;
  const pageSize = parsed.data.pageSize ?? 25;
  const where = buildAssetWhere(organizationId, filter);

  const [rows, total] = await Promise.all([
    prisma.asset.findMany({
      where,
      select: {
        id: true,
        name: true,
        assetTag: true,
        condition: true,
        quantity: true,
        quantityGood: true,
        quantityDamaged: true,
        quantityUnaccounted: true,
        purchaseCost: true,
        custodianName: true,
        category: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.asset.count({ where }),
  ]);

  const assets: AssetSearchRow[] = rows.map((row) => ({
    ...row,
    condition: row.condition,
    purchaseCost: row.purchaseCost?.toString() ?? null,
  }));

  return NextResponse.json({
    filter,
    source,
    assets,
    pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
  });
}
