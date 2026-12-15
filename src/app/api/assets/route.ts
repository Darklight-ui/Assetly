import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManage, getContext } from "@/lib/organization";
import {
  assetCreateSchema,
  toAssetCreateData,
} from "@/lib/asset-schema";

export async function GET(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const condition = url.searchParams.get("condition");
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") ?? 20) || 20));

  const where = {
    organizationId: ctx.organization.id,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { assetTag: { contains: q, mode: "insensitive" as const } },
            { serialNumber: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(condition &&
    ["GOOD", "DAMAGED", "UNDER_REPAIR", "MISSING", "DISPOSED"].includes(condition)
      ? { condition: condition as "GOOD" | "DAMAGED" | "UNDER_REPAIR" | "MISSING" | "DISPOSED" }
      : {}),
  };

  const [assets, total] = await Promise.all([
    prisma.asset.findMany({
      where,
      include: { category: true, location: true },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.asset.count({ where }),
  ]);

  return NextResponse.json({
    assets,
    pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
  });
}

export async function POST(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;
  if (!canManage(ctx.membership.role)) {
    return NextResponse.json({ error: "You do not have permission to create assets." }, { status: 403 });
  }

  const parsed = assetCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid asset data." }, { status: 400 });
  }

  const v = parsed.data;
  const orgId = ctx.organization.id;

  for (const [id, model] of [
    [v.categoryId, "category"],
    [v.locationId, "location"],
  ] as const) {
    if (!id) continue;
    const exists =
      model === "category"
        ? await prisma.assetCategory.findFirst({ where: { id, organizationId: orgId } })
        : await prisma.location.findFirst({ where: { id, organizationId: orgId } });
    if (!exists) {
      return NextResponse.json(
        { error: `Selected ${model} does not belong to your organization.` },
        { status: 400 },
      );
    }
  }

  try {
    const asset = await prisma.$transaction(async (tx) => {
      const created = await tx.asset.create({
        data: toAssetCreateData(v, orgId),
        include: { category: true, location: true },
      });
      await tx.assetTag.create({ data: { organizationId: orgId, assetId: created.id } });
      await tx.auditLog.create({
        data: {
          organizationId: orgId,
          assetId: created.id,
          actorId: ctx.userId,
          action: "CREATE",
          entityType: "ASSET",
          entityId: created.id,
          changes: {
            after: {
              name: created.name,
              assetTag: created.assetTag,
              condition: created.condition,
              quantity: created.quantity,
            },
          },
        },
      });
      await tx.analyticsEvent.create({
        data: {
          organizationId: orgId,
          actorId: ctx.userId,
          eventName: "asset.created",
          properties: { assetId: created.id },
        },
      });
      return created;
    });
    return NextResponse.json({ asset }, { status: 201 });
  } catch (e: unknown) {
    const code = (e as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: "That asset tag or serial number is already in use in your organization." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Unable to save asset. Check the details and try again." },
      { status: 500 },
    );
  }
}
