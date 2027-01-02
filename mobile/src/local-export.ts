export type MediaType = "movie" | "book" | "music";
export type CollectionStatus = "completed" | "watchlist" | "watching" | "watched";
export type Destination = "letterboxd" | "letterboxd-watchlist" | "filmarks" | "goodreads" | "rateyourmusic" | "notion" | "backup";

export type CanonicalMedia = {
  media_type: MediaType;
  source_platform: "douban";
  source_id: string;
  source_url?: string;
  poster_url?: string;
  collection_status?: CollectionStatus;
  titles: Record<string, string>;
  year?: number;
  release_date?: string | null;
  creators?: string[];
  countries?: string[];
  rating?: { value: number; scale: number } | null;
  review?: string | null;
  marked_date?: string | null;
  consumed_date?: string | null;
  tags?: string[];
  external_ids?: Record<string, string>;
};

export type ExportFile = {
  filename: string;
  content: string;
};

export function mergeItems(existing: CanonicalMedia[], incoming: CanonicalMedia[]) {
  const bySource = new Map(existing.map(normalizeItem).map((item) => [sourceKey(item), item]));
  for (const item of incoming) {
    const normalized = normalizeItem(item);
    const key = sourceKey(normalized);
    bySource.set(key, mergeSameSourceItem(bySource.get(key), normalized));
  }
  return Array.from(bySource.values()).sort(compareMedia);
}

export function parseJsonItems(value: string): CanonicalMedia[] {
  const parsed = JSON.parse(value);
  const items = Array.isArray(parsed) ? parsed : isRecord(parsed) ? parsed.items : undefined;
  if (!Array.isArray(items)) {
    throw new Error("JSON must be an array of media items or an object with an items array.");
  }
  return items.map(normalizeItem);
}

export function renderExport(items: CanonicalMedia[], destination: Destination, mediaType?: MediaType): ExportFile {
  const scoped = scopedItems(items, destination, mediaType);
  if (scoped.length === 0) {
    throw new Error(`No ${mediaType || "media"} items available for this export.`);
  }

  switch (destination) {
    case "letterboxd":
      return csvFile("letterboxd.csv", ["Title", "Year", "Rating", "WatchedDate", "Review", "Tags", "imdbID"], scoped, (item) => [
        titleFor(item),
        item.year || "",
        ratingFor(item),
        item.consumed_date || "",
        item.review || "",
        (item.tags || []).join(", "),
        item.external_ids?.imdb || "",
      ]);
    case "letterboxd-watchlist":
      return csvFile("letterboxd-watchlist.csv", ["Title", "Year", "Tags", "imdbID"], scoped, (item) => [
        titleFor(item),
        item.year || "",
        (item.tags || []).join(", "),
        item.external_ids?.imdb || "",
      ]);
    case "filmarks":
      return csvFile("filmarks.csv", ["title", "year", "rating", "watched_date", "comment"], scoped, (item) => [
        titleFor(item),
        item.year || "",
        ratingFor(item),
        item.consumed_date || "",
        item.review || "",
      ]);
    case "goodreads":
      return csvFile("goodreads.csv", ["Title", "Author", "My Rating", "Date Read", "My Review", "ISBN"], scoped, (item) => [
        titleFor(item),
        creatorFor(item, "author"),
        ratingFor(item),
        item.consumed_date || "",
        item.review || "",
        item.external_ids?.isbn || "",
      ]);
    case "rateyourmusic":
      return csvFile("rateyourmusic.csv", ["Artist", "Release", "Rating", "Date", "Review"], scoped, (item) => [
        creatorFor(item, "artist"),
        titleFor(item),
        ratingFor(item),
        item.consumed_date || "",
        item.review || "",
      ]);
    case "notion":
      return csvFile(
        "notion-douban-media.csv",
        [
          "Name",
          "Media Type",
          "Collection Status",
          "Rating",
          "Rating Scale",
          "Date",
          "Year",
          "Release Date",
          "Creators",
          "Countries",
          "Review",
          "Tags",
          "Douban URL",
          "Poster URL",
          "IMDb",
          "ISBN",
          "Artist",
          "Barcode",
        ],
        scoped,
        (item) => [
          titleFor(item),
          item.media_type,
          item.collection_status || "",
          item.rating?.value || "",
          item.rating?.scale || "",
          item.consumed_date || item.marked_date || "",
          item.year || "",
          item.release_date || "",
          (item.creators || []).join(" / "),
          (item.countries || []).join(" / "),
          item.review || "",
          (item.tags || []).join(", "),
          item.source_url || "",
          item.poster_url || "",
          item.external_ids?.imdb || "",
          item.external_ids?.isbn || "",
          item.external_ids?.artist || "",
          item.external_ids?.barcode || "",
        ],
      );
    case "backup":
      return {
        filename: "douban-refugee-backup.json",
        content: JSON.stringify({ exported_at: new Date().toISOString(), items: scoped }, null, 2),
      };
  }
}

function csvFile(
  filename: string,
  headers: string[],
  items: CanonicalMedia[],
  rowFor: (item: CanonicalMedia) => Array<string | number>,
): ExportFile {
  return {
    filename,
    content: [headers, ...items.map(rowFor)].map((row) => row.map(csvCell).join(",")).join("\n"),
  };
}

function csvCell(value: string | number) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function normalizeItem(item: CanonicalMedia): CanonicalMedia {
  if (!item.source_id) {
    throw new Error("Every item needs source_id and media_type.");
  }
  const mediaType = normalizeMediaType(item.media_type);
  if (!mediaType) {
    throw new Error("Every item needs a supported media_type: movie, book, or music.");
  }
  return {
    media_type: mediaType,
    source_platform: "douban",
    source_id: String(item.source_id),
    source_url: urlString(item.source_url),
    poster_url: urlString(item.poster_url),
    collection_status: normalizeCollectionStatus(item.collection_status),
    titles: normalizeTitles(item.titles, mediaType),
    year: yearNumber(item.year),
    release_date: stringOrNull(item.release_date),
    creators: stringArray(item.creators),
    countries: stringArray(item.countries),
    rating: ratingObject(item.rating),
    review: stringOrNull(item.review),
    marked_date: isoDateOrNull(item.marked_date),
    consumed_date: isoDateOrNull(item.consumed_date),
    tags: stringArray(item.tags),
    external_ids: stringRecord(item.external_ids),
  };
}

function sourceKey(item: CanonicalMedia) {
  return `${item.media_type}:${item.source_platform}:${item.source_id}:${statusKey(item.collection_status)}`;
}

function mergeSameSourceItem(existing: CanonicalMedia | undefined, incoming: CanonicalMedia): CanonicalMedia {
  if (!existing) return incoming;
  // List pages lack the titles and IDs that Enrich looks up, so a re-import must not erase them.
  const { imdb, barcode, isbn } = existing.external_ids || {};
  const kept = {
    ...(imdb ? { imdb } : {}),
    ...(barcode ? { barcode } : {}),
    // Older imports could turn adjacent dates into a 10-digit "ISBN"; only 13-digit ones are safe to keep.
    ...(isbn && /^97[89]\d{10}$/.test(isbn) ? { isbn } : {}),
  };
  return {
    ...incoming,
    collection_status: incoming.collection_status || existing.collection_status,
    titles: { ...existing.titles, ...incoming.titles },
    year: incoming.year ?? existing.year,
    external_ids: { ...kept, ...incoming.external_ids },
  };
}

/** Douban movie lists show every title in one line: "中文名 / Original Title / 又名(港)". */
function normalizeTitles(value: unknown, mediaType: MediaType): Record<string, string> {
  const titles = stringRecord(value);
  if (mediaType !== "movie" || !titles.zh || titles.en || titles.original) return titles;
  const [zh, ...others] = titles.zh.split(/\s+\/\s+/).map((part) => part.trim()).filter(Boolean);
  if (!zh || others.length === 0) return titles;
  const en = [zh, ...others].map(withoutRegion).find(isLatinTitle);
  // A region mark such as (港) means a local alias, not the original title.
  const original = withoutRegion(others[0]) === others[0] && !isLatinTitle(others[0]) ? others[0] : undefined;
  return { ...titles, zh, ...(en ? { en } : {}), ...(original ? { original } : {}) };
}

function withoutRegion(title: string) {
  return title.replace(/\s*[(（][^()（）]*\p{Script=Han}[^()（）]*[)）]\s*$/u, "");
}

function isLatinTitle(title: string) {
  return /\p{Script=Latin}/u.test(title) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(title);
}

function normalizeCollectionStatus(status: CanonicalMedia["collection_status"]) {
  if (status === "watched") return "completed";
  return status === "completed" || status === "watchlist" || status === "watching" ? status : undefined;
}

function statusKey(status: CanonicalMedia["collection_status"]) {
  return status === "watchlist" || status === "watching" ? status : "completed";
}

function normalizeMediaType(value: unknown): MediaType | undefined {
  return value === "movie" || value === "book" || value === "music" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
}

function stringRecord(value: unknown) {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, entry]) => [key, stringValue(entry)] as const)
      .filter(([, entry]) => entry),
  );
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function stringOrNull(value: unknown) {
  return stringValue(value) || null;
}

function urlString(value: unknown) {
  const text = stringValue(value);
  if (!text) return undefined;
  try {
    const parsed = new URL(text);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

function yearNumber(value: unknown) {
  if (value === null || value === undefined || value === "") return undefined;
  const number = Number(value);
  return Number.isInteger(number) && number >= 1000 && number <= 9999 ? number : undefined;
}

function finiteNumber(value: unknown) {
  if (typeof value === "string" && value.trim() === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function ratingObject(value: unknown) {
  if (!isRecord(value)) return null;
  const rating = finiteNumber(value.value);
  const scale = finiteNumber(value.scale);
  return rating === undefined ? null : { value: rating, scale: scale ?? 5 };
}

function isoDateOrNull(value: unknown) {
  const text = stringValue(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

function compareMedia(a: CanonicalMedia, b: CanonicalMedia) {
  return dateForSort(b).localeCompare(dateForSort(a)) || sourceKey(a).localeCompare(sourceKey(b));
}

function dateForSort(item: CanonicalMedia) {
  return item.consumed_date || item.marked_date || item.release_date || "";
}

function titleFor(item: CanonicalMedia) {
  return item.titles.en || item.titles.original || item.titles.zh || item.source_id;
}

function ratingFor(item: CanonicalMedia) {
  return item.rating?.value ?? "";
}

function creatorFor(item: CanonicalMedia, fallbackKey: "artist" | "author") {
  return item.creators?.join(" / ") || item.external_ids?.[fallbackKey] || "";
}

function scopedItems(items: CanonicalMedia[], destination: Destination, mediaType?: MediaType) {
  const typed = mediaType ? items.filter((item) => item.media_type === mediaType) : items;
  if (destination === "backup" || destination === "notion") return typed;
  if (destination === "letterboxd-watchlist") {
    return typed.filter((item) => item.media_type === "movie" && item.collection_status === "watchlist");
  }
  return typed.filter((item) => item.collection_status === undefined || item.collection_status === "completed" || item.collection_status === "watched");
}
