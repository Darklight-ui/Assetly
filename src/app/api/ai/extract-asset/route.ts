import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canManage, getContext, guardRateLimit } from "@/lib/organization";
import {
  canExtractAssets,
  extractAssetFromImage,
  imageTooLargeMessage,
} from "@/lib/ai/extract";

/** ~4 MB of image data once base64 encoded. */
const MAX_IMAGE_CHARS = 5_600_000;
const dataUrlPattern = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=\s]+$/;

const schema = z.object({ imageDataUrl: z.string().trim().min(32, "That image could not be read.") });

/**
 * Read structured fields from a photo, receipt or label so the asset form can be
 * pre-filled. Everything is returned for review; nothing is written until the
 * user confirms the record through the normal validated asset endpoints.
 */
export async function POST(request: Request) {
  const ctx = await getContext();
  if ("response" in ctx) return ctx.response;
  if (!canManage(ctx.membership.role)) {
    return NextResponse.json(
      { error: "You do not have permission to add assets." },
      { status: 403 },
    );
  }

  // Vision extraction is the most expensive AI call available; keep it bounded.
  const limited = guardRateLimit(request, "ai-extract", { limit: 10, windowMs: 60_000 });
  if (limited) return limited;

  if (!canExtractAssets()) {
    return NextResponse.json(
      {
        error:
          "Photo and receipt scanning needs an AI provider. Set AI_API_KEY (and AI_BASE_URL/AI_MODEL) in your environment, then try again.",
        configured: false,
      },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "The image could not be read." },
      { status: 400 },
    );
  }

  const imageDataUrl = parsed.data.imageDataUrl.trim();
  if (imageDataUrl.length > MAX_IMAGE_CHARS) {
    return NextResponse.json({ error: imageTooLargeMessage() }, { status: 413 });
  }
  if (!dataUrlPattern.test(imageDataUrl)) {
    return NextResponse.json(
      { error: "Upload a PNG, JPEG or WebP image." },
      { status: 415 },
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

  try {
    const { extraction } = await extractAssetFromImage({
      imageDataUrl,
      categories,
      locations,
      currency: ctx.organization.currency,
    });
    return NextResponse.json({ extraction, source: "ai" as const });
  } catch (error) {
    console.error("Asset image extraction failed.", error);
    return NextResponse.json(
      {
        error:
          "I could not read that image. Try a clearer photo of the label, item or receipt.",
      },
      { status: 422 },
    );
  }
}
