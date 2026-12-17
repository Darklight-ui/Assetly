import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { guardRateLimit, getContext } from "@/lib/organization";
import { suggestClassification } from "@/lib/ai/classify";

const schema = z.object({
  name: z.string().trim().min(2, "Enter an asset name.").max(160),
  description: z.string().max(2000).optional().nullable(),
});

/**
 * Suggest a category and location for a typed asset. Read-only: it never creates
 * records and only returns ids that already exist in this organization.
 */
export async function POST(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;

  const limited = guardRateLimit(request, "ai-classify", { limit: 30, windowMs: 60_000 });
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid asset details." },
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

  const { classification, source } = await suggestClassification({
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    categories,
    locations,
  });

  return NextResponse.json({ classification, source });
}
