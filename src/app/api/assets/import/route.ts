import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManage, getContext, guardRateLimit } from "@/lib/organization";
import { assetCreateSchema, toAssetCreateData } from "@/lib/asset-schema";
import { parseCsv, stripBom, unguardCell } from "@/lib/csv";

/** ~5 MB of CSV text keeps imports bounded. */
const MAX_CSV_CHARS = 5_000_000;
const MAX_ROWS = 2000;

const columns = [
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
  "warrantyExpiry",
  "description",
  "notes",
  "publicEnabled",
] as const;

type Column = (typeof columns)[number];

// Not exported: a `route.ts` may only export HTTP methods and segment config,
// so anything else would fail Next's generated route type check.
const CSV_TEMPLATE = [
  columns.join(","),
  "AST-00001,Dell Latitude 5440,IT Equipment,Main Office,GOOD,1,1,0,0,SN-123,Ada Obi,NgTech,2024-01-15,850000,2026-01-15,Dell 14-inch business laptop,,no",
  "AST-00002,Ergonomic chair,Furniture,Main Office,DAMAGED,4,2,2,0,,,OfficePlus,,120000,,Mesh task chair with lumbar support,,no",
].join("\r\n");

function normaliseHeader(value: string) {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

const headerAliases: Record<string, Column> = {};
for (const column of columns) headerAliases[normaliseHeader(column)] = column;
headerAliases["tag"] = "assetTag";
headerAliases["serial"] = "serialNumber";
headerAliases["cost"] = "purchaseCost";

const toBool = (value: string) => /^(1|true|yes|y)$/i.test(value.trim());

type PreparedRow = {
  line: number;
  data: ReturnType<typeof toAssetCreateData>;
  categoryName: string;
  locationName: string;
};

export async function POST(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;
  if (!canManage(ctx.membership.role)) {
    return NextResponse.json(
      { error: "You do not have permission to import assets." },
      { status: 403 },
    );
  }

  const limited = guardRateLimit(request, "asset-import", {
    limit: 10,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const body = (await request.json().catch(() => null)) as { csv?: unknown } | null;
  const csv = typeof body?.csv === "string" ? body.csv : "";
  if (!csv.trim()) {
    return NextResponse.json({ error: "Paste or upload a CSV first." }, { status: 400 });
  }
  if (csv.length > MAX_CSV_CHARS) {
    return NextResponse.json({ error: "That CSV is too large (5 MB limit)." }, { status: 413 });
  }

  // Tolerate the UTF-8 BOM that spreadsheet apps add when saving a CSV.
  const parsed = parseCsv(stripBom(csv));
  if (parsed.length < 2) {
    return NextResponse.json(
      { error: "The CSV needs a header row and at least one data row." },
      { status: 400 },
    );
  }

  const headerRow = parsed[0].map((cell) => headerAliases[normaliseHeader(cell)] ?? null);
  if (!headerRow.includes("assetTag") || !headerRow.includes("name")) {
    return NextResponse.json(
      { error: 'The CSV must include "assetTag" and "name" columns.' },
      { status: 400 },
    );
  }

  const rows = parsed.slice(1);
  if (rows.length > MAX_ROWS) {
    return NextResponse.json(
      { error: `Import at most ${MAX_ROWS} rows at a time.` },
      { status: 413 },
    );
  }

  const organizationId = ctx.organization.id;
  const [categories, locations, existing] = await Promise.all([
    prisma.assetCategory.findMany({ where: { organizationId }, select: { id: true, name: true } }),
    prisma.location.findMany({ where: { organizationId }, select: { id: true, name: true } }),
    prisma.asset.findMany({ where: { organizationId }, select: { assetTag: true } }),
  ]);
  const categoryByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
  const locationByName = new Map(locations.map((l) => [l.name.toLowerCase(), l.id]));
  const usedTags = new Set(existing.map((asset) => asset.assetTag.toLowerCase()));

  const valid: PreparedRow[] = [];
  const errors: { line: number; message: string }[] = [];
  const newCategories = new Map<string, string>();
  const newLocations = new Map<string, string>();

  rows.forEach((cells, index) => {
    const line = index + 2;
    const record: Partial<Record<Column, string>> = {};
    headerRow.forEach((column, cellIndex) => {
      if (column) record[column] = unguardCell((cells[cellIndex] ?? "").trim());
    });

    const tag = record.assetTag ?? "";
    if (!tag) {
      errors.push({ line, message: "Missing assetTag." });
      return;
    }
    if (usedTags.has(tag.toLowerCase())) {
      errors.push({ line, message: `Asset tag "${tag}" already exists or repeats in this file.` });
      return;
    }

    const damaged = record.quantityDamaged ? Number(record.quantityDamaged) : 0;
    const unaccounted = record.quantityUnaccounted
      ? Number(record.quantityUnaccounted)
      : 0;
    const explicitGood = record.quantityGood ? Number(record.quantityGood) : undefined;
    const countedTotal = (explicitGood ?? 0) + damaged + unaccounted;
    const quantity = record.quantity
      ? Number(record.quantity)
      : countedTotal > 0
        ? countedTotal
        : 1;
    // A row that lists damaged/unaccounted units but no "good" count should have
    // the remainder marked good, not the full quantity (which failed validation).
    const quantityGood =
      explicitGood ?? Math.max(0, quantity - damaged - unaccounted);
    const cost = record.purchaseCost
      ? Number(record.purchaseCost.replace(/[^0-9.]/g, ""))
      : null;

    const candidate = {
      name: record.name ?? "",
      assetTag: tag,
      description: record.description || null,
      serialNumber: record.serialNumber || null,
      categoryId: null,
      locationId: null,
      custodianName: record.custodianName || null,
      // Accept "under repair" or "under-repair" as well as the enum spelling.
      condition: (record.condition || "GOOD").toUpperCase().replace(/[\s-]+/g, "_"),
      quantity,
      quantityGood,
      quantityDamaged: damaged,
      quantityUnaccounted: unaccounted,
      purchaseDate: record.purchaseDate || null,
      purchaseCost: Number.isFinite(cost as number) ? cost : null,
      supplier: record.supplier || null,
      warrantyExpiry: record.warrantyExpiry || null,
      notes: record.notes || null,
      publicEnabled: toBool(record.publicEnabled ?? ""),
      publicDescription: null,
    };

    const result = assetCreateSchema.safeParse(candidate);
    if (!result.success) {
      errors.push({ line, message: result.error.issues[0]?.message ?? "Invalid row." });
      return;
    }

    const categoryName = record.category?.trim() ?? "";
    const locationName = record.location?.trim() ?? "";
    if (categoryName && !categoryByName.has(categoryName.toLowerCase())) {
      newCategories.set(categoryName.toLowerCase(), categoryName);
    }
    if (locationName && !locationByName.has(locationName.toLowerCase())) {
      newLocations.set(locationName.toLowerCase(), locationName);
    }

    usedTags.add(tag.toLowerCase());
    valid.push({ line, data: toAssetCreateData(result.data, organizationId), categoryName, locationName });
  });

  if (valid.length === 0) {
    return NextResponse.json(
      {
        error: "No rows could be imported. Fix the errors below and try again.",
        created: 0,
        failed: errors.length,
        errors: errors.slice(0, 50),
      },
      { status: 400 },
    );
  }

  let created = 0;
  try {
    // A full import can touch thousands of rows; the default 5s interactive
    // transaction timeout is too tight for that on slower links.
    await prisma.$transaction(
      async (tx) => {
        for (const [key, name] of newCategories) {
          const category = await tx.assetCategory.create({ data: { organizationId, name } });
          categoryByName.set(key, category.id);
        }
        for (const [key, name] of newLocations) {
          const location = await tx.location.create({ data: { organizationId, name } });
          locationByName.set(key, location.id);
        }

        for (const row of valid) {
          const asset = await tx.asset.create({
            data: {
              ...row.data,
              categoryId: row.categoryName
                ? categoryByName.get(row.categoryName.toLowerCase()) ?? null
                : null,
              locationId: row.locationName
                ? locationByName.get(row.locationName.toLowerCase()) ?? null
                : null,
            },
          });
          created += 1;
          await tx.assetTag.create({ data: { organizationId, assetId: asset.id } });
          await tx.auditLog.create({
            data: {
              organizationId,
              actorId: ctx.userId,
              assetId: asset.id,
              action: "CREATE",
              entityType: "ASSET",
              entityId: asset.id,
              changes: {
                after: {
                  name: asset.name,
                  assetTag: asset.assetTag,
                  source: "csv-import",
                },
              },
            },
          });
        }

        await tx.analyticsEvent.create({
          data: {
            organizationId,
            actorId: ctx.userId,
            eventName: "asset.imported",
            properties: { count: created, failed: errors.length },
          },
        });
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
  } catch (error) {
    console.error("CSV import failed.", error);
    return NextResponse.json(
      { error: "The import could not be completed. No rows were saved." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    created,
    failed: errors.length,
    errors: errors.slice(0, 50),
    createdCategories: [...newCategories.values()],
    createdLocations: [...newLocations.values()],
  });
}

export async function GET() {
  return new NextResponse(CSV_TEMPLATE, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="asset-import-template.csv"',
      "cache-control": "no-store",
    },
  });
}
