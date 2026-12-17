import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ACTIVE_ORG_COOKIE, canAdminister, canManage } from "@/lib/organization";

const schema = z.object({ organizationId: z.string().min(1) });

/** The caller's active workspace and what they are allowed to do in it. */
export async function GET() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const store = await cookies();
  const activeOrganizationId = store.get(ACTIVE_ORG_COOKIE)?.value;
  const membership =
    (activeOrganizationId
      ? await prisma.membership.findUnique({
          where: { userId_organizationId: { userId, organizationId: activeOrganizationId } },
          include: { organization: true },
        })
      : null) ??
    (await prisma.membership.findFirst({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: { organization: true },
    }));

  if (!membership) {
    return NextResponse.json({ error: "No organization membership found." }, { status: 403 });
  }

  return NextResponse.json({
    organizationId: membership.organizationId,
    organizationName: membership.organization.name,
    currency: membership.organization.currency,
    role: membership.role,
    canManage: canManage(membership.role),
    canAdminister: canAdminister(membership.role),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a valid workspace." }, { status: 400 });
  }

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId,
        organizationId: parsed.data.organizationId,
      },
    },
  });
  if (!membership) {
    return NextResponse.json(
      { error: "You are not a member of that workspace." },
      { status: 403 },
    );
  }

  const store = await cookies();
  store.set(ACTIVE_ORG_COOKIE, membership.organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return NextResponse.json({ ok: true, organizationId: membership.organizationId });
}
