import { NextRequest, NextResponse } from "next/server";
import { syncLibrary } from "@/lib/notion-sync";
import type { CanonicalMedia } from "@/lib/local-export";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes for large libraries

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!isRequestBody(parsed)) {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }
    body = parsed;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const token = typeof body.token === "string" ? body.token : "";
  const databaseId = typeof body.databaseId === "string" ? body.databaseId : "";
  const items = Array.isArray(body.items) ? body.items as CanonicalMedia[] : undefined;
  const includeReviews = Boolean(body.includeReviews);

  if (!token || !databaseId || !items) {
    return NextResponse.json({ error: "token, databaseId, and items are required" }, { status: 400 });
  }

  try {
    const result = await syncLibrary(token, databaseId, items, includeReviews);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 500 },
    );
  }
}

function isRequestBody(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
