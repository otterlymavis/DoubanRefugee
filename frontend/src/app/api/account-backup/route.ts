import { NextRequest, NextResponse } from "next/server";
import { DoubanInputError, scrapeDoubanAccountBackupPage } from "@/lib/douban-scraper";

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
  const url = typeof body.url === "string" ? body.url : "";
  const cookie = typeof body.cookie === "string" ? body.cookie : undefined;

  if (!url) {
    return NextResponse.json({ error: "url parameter is required" }, { status: 400 });
  }

  try {
    const result = await scrapeDoubanAccountBackupPage(url, cookie);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Account backup scrape failed" },
      { status: error instanceof DoubanInputError ? 400 : 500 },
    );
  }
}

function isRequestBody(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
