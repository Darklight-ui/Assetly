import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canAdminister, canManage, getContext, guardRateLimit } from "@/lib/organization";
import { CONDITIONS } from "@/lib/asset-schema";

const schema = z
  .object({
    assetIds: z.array(z.string().min(1)).min(1).max(200),
    condition: z.enum(CONDITIONS).optional(),
    categoryId: z.string().nullable().optional(),
    locationId: z.string().nullable().optional(),
    custodianName: z.string().trim().max(120).nullable().optional(),
    delete: z.boolean().optional(),
  })
  .refine(
    (value) =>
      value.condition !== undefined ||
      value.categoryId !== undefined ||
      value.locationId !== undefined ||
      value.custodianName !== undefined ||
      value.delete === true,
    { message: "Choose at least one change to apply." },
  );

/**
 * Apply a condition / category / location / custodian change to many assets, or
 * delete them, in a single transaction with one audit row per asset.
 */
export async function POST(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;

  const limited = guardRateLimit(request, "asset-bulk", { limit: 20, windowMs: 60_000 });
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid bulk request." },
      { status: 400 },
    );
  }

  const { assetIds, condition, categoryId, locationId, custodianName, delete: remove } =
    parsed.data;
  const organizationId = ctx.organization.id;

  if (remove && !canAdminister(ctx.membership.role)) {
    return NextResponse.json(
      { error: "Only an owner or admin can delete assets." },
      { status: 403 },
    );
  }
  if (!remove && !canManage(ctx.membership.role)) {
    return NextResponse.json(
      { error: "You do not have permission to update assets." },
      { status: 403 },
    );
  }

  // Only operate on assets that belong to this organization.
  const owned = await prisma.asset.findMany({
    where: { id: { in: assetIds }, organizationId },
    select: { id: true, name: true, assetTag: true, condition: true, categoryId: true, locationId: true, custodianName: true },
  });
  if (owned.length === 0) {
    return NextResponse.json({ error: "No matching assets found." }, { status: 404 });
  }

  if (categoryId) {
    const category = await prisma.assetCategory.findFirst({
      where: { id: categoryId, organizationId },
      select: { id: true },
    });
    if (!category) {
      return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    }
  }
  if (locationId) {
    const location = await prisma.location.findFirst({
      where: { id: locationId, organizationId },
      select: { id: true },
    });
    if (!location) {
      return NextResponse.json({ error: "Invalid location." }, { status: 400 });
    }
  }

  const ids = owned.map((asset) => asset.id);

  await prisma.$transaction(
    async (tx) => {
      if (remove) {
        for (const asset of owned) {
          await tx.auditLog.create({
            data: {
              organizationId,
              actorId: ctx.userId,
              assetId: asset.id,
              action: "DELETE",
              entityType: "ASSET",
              entityId: asset.id,
              changes: { before: { name: asset.name, assetTag: asset.assetTag } },
            },
          });
        }
        await tx.asset.deleteMany({ where: { id: { in: ids }, organizationId } });
      } else {
        // The `categoryId`/`locationId` scalar columns only exist on the
        // unchecked input type; the checked one takes relation writes instead.
        const data: Prisma.AssetUncheckedUpdateManyInput = {};
        if (condition !== undefined) data.condition = condition;
        if (categoryId !== undefined) data.categoryId = categoryId || null;
        if (locationId !== undefined) data.locationId = locationId || null;
        if (custodianName !== undefined) data.custodianName = custodianName || null;

        await tx.asset.updateMany({ where: { id: { in: ids }, organizationId }, data });
        for (const asset of owned) {
          await tx.auditLog.create({
            data: {
              organizationId,
              actorId: ctx.userId,
              assetId: asset.id,
              action: "UPDATE",
              entityType: "ASSET",
              entityId: asset.id,
              changes: { after: data as unknown as Prisma.InputJsonValue },
            },
          });
        }
      }
      await tx.analyticsEvent.create({
        data: {
          organizationId,
          actorId: ctx.userId,
          eventName: remove ? "asset.bulk_deleted" : "asset.bulk_updated",
          properties: { count: ids.length },
        },
      });
    },
    { timeout: 30_000, maxWait: 5_000 },
  );

  return NextResponse.json({ ok: true, affected: ids.length });
}
