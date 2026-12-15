import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export const ACTIVE_ORG_COOKIE = "assetly_active_org";

export async function getMemberships(userId: string) {
  return prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { organization: true },
  });
}

export async function getActiveMembership(userId: string) {
  const store = await cookies();
  const activeOrganizationId = store.get(ACTIVE_ORG_COOKIE)?.value;

  if (activeOrganizationId) {
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId, organizationId: activeOrganizationId },
      },
      include: { organization: true },
    });
    if (membership) return membership;
  }

  return prisma.membership.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { organization: true },
  });
}

export async function getContext() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return { response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) } as const;
  const membership = await getActiveMembership(userId);
  if (!membership) return { response: NextResponse.json({ error: "No organization membership found." }, { status: 403 }) } as const;
  return { userId, membership, organization: membership.organization } as const;
}

type Session = NonNullable<Awaited<ReturnType<typeof auth>>>;
type Membership = NonNullable<Awaited<ReturnType<typeof getActiveMembership>>>;

export type SessionContext = {
  session: Session;
  userId: string;
  user: NonNullable<Session["user"]>;
  membership: Membership;
};

/**
 * Resolve the signed-in user and their active membership for a server-rendered
 * page, redirecting instead of returning a response. Replaces the repeated
 * auth()/redirect boilerplate in each dashboard page.
 */
export async function requireMembership(): Promise<SessionContext> {
  const session = await auth();
  const user = session?.user as Session["user"] | undefined;
  const userId = (user as { id?: string } | undefined)?.id;
  if (!userId || !user) redirect("/login");

  const membership = await getActiveMembership(userId);
  if (!membership) redirect("/register");

  return { session: session as Session, userId, user, membership };
}

export function canManage(role: Role | string) {
  return ["OWNER", "ADMIN", "ASSET_MANAGER"].includes(role);
}

export function canAdminister(role: Role | string) {
  return ["OWNER", "ADMIN"].includes(role);
}

/**
 * Apply a per-IP rate limit inside an API route. Returns a 429 response when the
 * caller has exceeded the budget, otherwise `null` so the handler can continue.
 */
export function guardRateLimit(
  request: Request,
  scope: string,
  options: { limit: number; windowMs: number },
): NextResponse | null {
  const result = rateLimit(`${scope}:${clientIp(request)}`, options);
  return result.ok ? null : (tooManyRequests(result) as NextResponse);
}
