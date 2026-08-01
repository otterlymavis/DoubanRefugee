import { NextRequest, NextResponse } from "next/server";
import { DoubanInputError, enrichSubject } from "@/lib/douban-scraper";
import type { MediaType } from "@/lib/local-export";

export const runtime = "nodejs";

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
  const sourceId = typeof body.sourceId === "string" ? body.sourceId : "";
  const mediaType = isMediaType(body.mediaType) ? body.mediaType : "movie";
  const cookie = typeof body.cookie === "string" ? body.cookie : undefined;

  if (!sourceId) {
    return NextResponse.json({ error: "sourceId is required" }, { status: 400 });
  }

  try {
    const result = await enrichSubject(sourceId, mediaType, cookie);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Enrich failed" },
      { status: error instanceof DoubanInputError ? 400 : 500 },
    );
  }
}

function isRequestBody(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isMediaType(value: unknown): value is MediaType {
  return value === "movie" || value === "book" || value === "music";
}
