import { NextRequest, NextResponse } from "next/server";
import { testConnection } from "@/lib/notion-sync";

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
  const token = typeof body.token === "string" ? body.token : "";
  const databaseId = typeof body.databaseId === "string" ? body.databaseId : "";

  if (!token || !databaseId) {
    return NextResponse.json({ error: "token and databaseId are required" }, { status: 400 });
  }

  try {
    const info = await testConnection(token, databaseId);
    return NextResponse.json(info);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Connection failed" },
      { status: 500 },
    );
  }
}

function isRequestBody(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
