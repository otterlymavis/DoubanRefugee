import type { CanonicalMedia } from "./local-export";

const NOTION_VERSION = "2022-06-28";
const BASE = "https://api.notion.com/v1";

export type SyncError = { key: string; title: string; message: string };
export type SyncResult = { created: number; updated: number; failed: number; errors: SyncError[] };
export type DatabaseInfo = { id: string; name: string };
const MAX_SYNC_ERRORS = 10;
const NOTION_TEXT_LIMIT = 2000;

async function notionFetch(
  path: string,
  token: string,
  method: "GET" | "POST" | "PATCH",
  body?: unknown,
  retries = 4,
): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 429 && retries > 0) {
    const wait = Number(res.headers.get("Retry-After") || "1") * 1000;
    await new Promise((r) => setTimeout(r, wait));
    return notionFetch(path, token, method, body, retries - 1);
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { message?: string };
    throw new Error(err.message || `Notion API ${res.status}`);
  }

  return res.json();
}

export async function testConnection(token: string, databaseId: string): Promise<DatabaseInfo> {
  const id = normaliseDatabaseId(databaseId);
  const db = await notionFetch(`/databases/${id}`, token, "GET") as {
    id: string;
    title: Array<{ plain_text: string }>;
  };
  return {
    id: db.id,
    name: db.title?.[0]?.plain_text || "Untitled",
  };
}

export async function syncLibrary(
  token: string,
  databaseId: string,
  items: CanonicalMedia[],
  includeReviews: boolean,
): Promise<SyncResult> {
  const id = normaliseDatabaseId(databaseId);
  const existing = await indexExistingPages(token, id);
  const result: SyncResult = { created: 0, updated: 0, failed: 0, errors: [] };

  for (const [index, item] of items.entries()) {
    let key = `malformed:item:${index}`;
    try {
      assertSyncableItem(item);
      key = itemKey(item);
      const props = buildProperties(item, includeReviews);
      const pageId = existing.get(key);
      if (pageId) {
        await notionFetch(`/pages/${pageId}`, token, "PATCH", { properties: props });
        result.updated++;
      } else {
        await notionFetch("/pages", token, "POST", {
          parent: { database_id: id },
          properties: props,
        });
        result.created++;
      }
    } catch (error) {
      result.failed++;
      if (result.errors.length < MAX_SYNC_ERRORS) {
        result.errors.push({
          key,
          title: safeTitleFor(item),
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
    // stay under Notion's 3 req/s average
    await new Promise((r) => setTimeout(r, 340));
  }

  return result;
}

async function indexExistingPages(token: string, databaseId: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  let cursor: string | undefined;

  do {
    const res = await notionFetch(`/databases/${databaseId}/query`, token, "POST", {
      page_size: 100,
      ...(cursor ? { start_cursor: cursor } : {}),
    }) as {
      results: Array<{
        id: string;
        properties: {
          "Douban Key"?: { rich_text: Array<{ plain_text: string }> };
        };
      }>;
      has_more: boolean;
      next_cursor: string | null;
    };

    for (const page of res.results) {
      const key = page.properties?.["Douban Key"]?.rich_text?.[0]?.plain_text;
      if (key) map.set(normaliseItemKey(key), page.id);
    }

    cursor = res.has_more && res.next_cursor ? res.next_cursor : undefined;
  } while (cursor);

  return map;
}

function buildProperties(item: CanonicalMedia, includeReviews: boolean): Record<string, unknown> {
  const title = notionText(titleFor(item));
  const key = itemKey(item);

  const props: Record<string, unknown> = {
    Name: { title: [{ text: { content: title } }] },
    "Douban Key": { rich_text: [{ text: { content: key } }] },
    "Douban ID": { rich_text: [{ text: { content: item.source_id } }] },
    "Media Type": { select: { name: item.media_type } },
    "Collection Status": { select: { name: item.collection_status || "completed" } },
  };

  if (item.rating?.value != null) props["Rating"] = { number: item.rating.value };
  if (item.year) props["Year"] = { number: item.year };

  const date = item.consumed_date || item.marked_date;
  if (date) props["Date"] = { date: { start: date } };

  if (includeReviews && item.review) {
    props["Review"] = { rich_text: [{ text: { content: notionText(item.review) } }] };
  }

  if (item.source_url) props["Douban URL"] = { url: item.source_url };

  if (item.tags?.length) {
    props["Tags"] = {
      multi_select: item.tags.slice(0, 10).map((t) => ({ name: t.slice(0, 100) })),
    };
  }

  return props;
}

function titleFor(item: CanonicalMedia) {
  return item.titles.en || item.titles.original || item.titles.zh || item.source_id;
}

function safeTitleFor(item: CanonicalMedia) {
  try {
    return titleFor(item);
  } catch {
    return typeof item === "object" && item && "source_id" in item && typeof item.source_id === "string" ? item.source_id : "Unknown item";
  }
}

function itemKey(item: CanonicalMedia) {
  return `${item.media_type}:${item.source_id}:${statusKey(item.collection_status)}`;
}

function assertSyncableItem(item: CanonicalMedia) {
  if (
    !item ||
    typeof item !== "object" ||
    typeof item.source_id !== "string" ||
    !item.source_id ||
    (item.media_type !== "movie" && item.media_type !== "book" && item.media_type !== "music") ||
    !item.titles ||
    typeof item.titles !== "object"
  ) {
    throw new Error("Malformed media item.");
  }
}

function statusKey(status: CanonicalMedia["collection_status"]) {
  return status === "watchlist" || status === "watching" ? status : "completed";
}

function normaliseItemKey(key: string) {
  return key.replace(/:(item|watched)$/, ":completed");
}

function notionText(value: string) {
  return value.slice(0, NOTION_TEXT_LIMIT);
}

function normaliseDatabaseId(raw: string): string {
  // Accept full Notion URLs or bare IDs, strip hyphens
  const match = raw.match(/([0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12})/i);
  return match ? match[1] : raw.trim();
}
