import { NextResponse } from "next/server";

/**
 * Deprecated: public asset data is served by `/api/public-assets/[token]`.
 * This duplicate endpoint is kept only to return a clear gone response.
 */
export async function GET() {
  return NextResponse.json(
    {
      error: "This endpoint has moved.",
      message: "Use /api/public-assets/[token] or the /tag/[token] page.",
    },
    { status: 410 },
  );
}
