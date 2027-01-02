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
  mimeType: string;
  content: string;
};

export const STORAGE_KEY = "douban-refugee.local-library";

export const demoItems: CanonicalMedia[] = [
  {
    media_type: "movie",
    source_platform: "douban",
    source_id: "1291557",
    collection_status: "completed",
    titles: { en: "In the Mood for Love" },
    year: 2000,
    release_date: "2000-09-29",
    countries: ["Hong Kong"],
    rating: { value: 5, scale: 5 },
    review: "A preserved sample entry from the local wizard.",
    consumed_date: "2024-01-02",
    tags: ["douban", "migration"],
    external_ids: { imdb: "tt0118694" },
  },
  {
    media_type: "movie",
    source_platform: "douban",
    source_id: "1305690",
    collection_status: "watchlist",
    titles: { en: "Days of Being Wild" },
    year: 1990,
    rating: null,
    marked_date: "2024-02-12",
    tags: ["douban-watchlist"],
    external_ids: {},
  },
  {
    media_type: "book",
    source_platform: "douban",
    source_id: "2567698",
    collection_status: "completed",
    titles: { en: "The Three-Body Problem" },
    year: 2008,
    release_date: "2008",
    creators: ["Liu Cixin"],
    rating: { value: 5, scale: 5 },
    review: "A preserved book entry for Goodreads migration.",
    consumed_date: "2024-03-08",
    tags: ["book", "sci-fi"],
    external_ids: { isbn: "9787536692930", author: "Liu Cixin" },
  },
  {
    media_type: "music",
    source_platform: "douban",
    source_id: "1394653",
    collection_status: "completed",
    titles: { en: "OK Computer" },
    year: 1997,
    release_date: "1997-05-21",
    creators: ["Radiohead"],
    rating: { value: 5, scale: 5 },
    review: "A preserved music entry for RateYourMusic migration.",
    consumed_date: "2024-03-09",
    tags: ["music", "rock"],
    external_ids: { artist: "Radiohead", barcode: "0724385522925" },
  },
];

export function loadLibrary(): CanonicalMedia[] {
  if (typeof window === "undefined") return [];
  return parseJsonItems(window.localStorage.getItem(STORAGE_KEY) || "[]");
}

export function saveLibrary(items: CanonicalMedia[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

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

/** True when the item's Douban page is likely to add a title or ID that exports rely on. */
export function needsEnrichment(item: CanonicalMedia) {
  if (item.media_type === "book") return !item.external_ids?.isbn;
  if (item.media_type === "music") return !item.external_ids?.barcode;
  return !item.titles.en && !item.titles.original && !item.external_ids?.imdb;
}

export function parseDoubanHtml(html: string, mediaType: MediaType): CanonicalMedia[] {
  const document = new DOMParser().parseFromString(html, "text/html");
  const nodes = Array.from(document.querySelectorAll(".item, .doulist-item, li.subject-item, .grid-view li, .item-root, .article li"));
  const items: CanonicalMedia[] = [];
  const seen = new Set<string>();

  for (const node of nodes) {
    const anchor = node.querySelector<HTMLAnchorElement>("a[href*='douban.com/subject/'], a[href*='/subject/']");
    if (!anchor) continue;
    const sourceId = subjectIdFromUrl(anchor.href);
    if (!sourceId || seen.has(sourceId)) continue;

    const titleNode = node.querySelector(".title a, .title, h2, a") || anchor;
    const title = compact(titleNode.textContent || "").replace(/\s*\((19|20)\d{2}\)\s*$/, "");
    if (!title) continue;

    const nodeText = spacedText(node);
    const dateText = spacedText(node.querySelector(".date"));

    seen.add(sourceId);
    items.push(
      compactItem({
        media_type: mediaType,
        source_platform: "douban",
        source_id: sourceId,
        titles: { zh: title },
        year: parseYear(nodeText),
        ...parseIntroMetadata(node, mediaType),
        rating: parseRating(node),
        review: compact(node.querySelector(".comment, .short, .review-short, blockquote")?.textContent || "") || undefined,
        consumed_date: parseConsumedDate(dateText) || parseConsumedDate(nodeText),
        tags: ["douban-html"],
        external_ids: parseExternalIds(nodeText),
      }),
    );
  }

  return items;
}

export function renderExport(items: CanonicalMedia[], destination: Destination, mediaType?: MediaType, includeReviews = true): ExportFile {
  const scoped = scopedItems(items, destination, mediaType);
  if (scoped.length === 0) {
    throw new Error(`No ${mediaType || "media"} items available for this export.`);
  }

  const review = (item: CanonicalMedia) => (includeReviews ? item.review || "" : "");

  switch (destination) {
    case "letterboxd":
      return csvFile("letterboxd.csv", ["Title", "Year", "Rating", "WatchedDate", "Review", "Tags", "imdbID"], scoped, (item) => [
        titleFor(item),
        item.year || "",
        ratingFor(item),
        item.consumed_date || "",
        review(item),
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
        review(item),
      ]);
    case "goodreads":
      return csvFile("goodreads.csv", ["Title", "Author", "My Rating", "Date Read", "My Review", "ISBN"], scoped, (item) => [
        titleFor(item),
        creatorFor(item, "author"),
        ratingFor(item),
        item.consumed_date || "",
        review(item),
        item.external_ids?.isbn || "",
      ]);
    case "rateyourmusic":
      return csvFile("rateyourmusic.csv", ["Artist", "Release", "Rating", "Date", "Review"], scoped, (item) => [
        creatorFor(item, "artist"),
        titleFor(item),
        ratingFor(item),
        item.consumed_date || "",
        review(item),
      ]);
    case "notion":
      return csvFile(
        "notion-douban-media.csv",
        [
          "Name", "Media Type", "Collection Status", "Rating", "Rating Scale",
          "Date", "Year", "Release Date", "Creators", "Countries",
          "Review", "Tags", "Douban URL", "Poster URL", "IMDb", "ISBN", "Artist", "Barcode",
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
          review(item),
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
        mimeType: "application/json;charset=utf-8",
        content: JSON.stringify({ exported_at: new Date().toISOString(), items: scoped }, null, 2),
      };
  }
}

export function downloadFile(file: ExportFile) {
  const blob = new Blob([file.content], { type: file.mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function csvFile(
  filename: string,
  headers: string[],
  items: CanonicalMedia[],
  rowFor: (item: CanonicalMedia) => Array<string | number>,
): ExportFile {
  return {
    filename,
    mimeType: "text/csv;charset=utf-8",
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
  return compactItem({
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
  });
}

function compactItem(item: CanonicalMedia): CanonicalMedia {
  return JSON.parse(JSON.stringify(item)) as CanonicalMedia;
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

export function isLatinTitle(title: string) {
  return /\p{Script=Latin}/u.test(title) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(title);
}

function sourceKey(item: CanonicalMedia) {
  return `${item.media_type}:${item.source_platform}:${item.source_id}:${statusKey(item.collection_status)}`;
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

function compact(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

// textContent joins neighbouring elements with no gap, which can fuse two dates into one number.
function spacedText(node: Node | null): string {
  if (!node) return "";
  if (node.nodeType === 3) return node.textContent || "";
  return Array.from(node.childNodes).map(spacedText).join(" ");
}

function subjectIdFromUrl(url: string) {
  return url.match(/\/subject\/(\d+)\/?/)?.[1] || "";
}

function parseYear(text: string) {
  const match = compact(text).match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : undefined;
}

function parseConsumedDate(text: string) {
  const match = compact(text).match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (!match) return undefined;
  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function parsePartialDate(text: string) {
  const normalized = compact(text).replace(/\//g, "-");
  const fullDate = parseConsumedDate(normalized);
  if (fullDate) return fullDate;
  const yearMonth = normalized.match(/\b((?:19|20)\d{2})-(\d{1,2})\b/);
  if (yearMonth) return `${yearMonth[1]}-${yearMonth[2].padStart(2, "0")}`;
  const year = normalized.match(/\b(19|20)\d{2}\b/);
  return year ? year[0] : "";
}

function parseIntroMetadata(node: Element, mediaType: MediaType) {
  const introNode = node.querySelector(".info .intro, .intro");
  const pubNode = !introNode && mediaType === "book" ? node.querySelector(".pub") : null;
  const introText = compact((introNode || pubNode)?.textContent || "");
  const parts = introText.split(/\s+\/\s+/).map(compact).filter(Boolean);
  const metadata: Pick<CanonicalMedia, "release_date" | "creators" | "countries"> = {};

  if (mediaType === "movie") {
    const firstPart = parts[0] || introText;
    const match = firstPart.match(/^(\d{4}(?:-\d{1,2})?(?:-\d{1,2})?)(?:\(([^)]+)\))?/);
    const releaseDate = match ? parsePartialDate(match[1]) : parsePartialDate(firstPart);
    if (releaseDate) metadata.release_date = releaseDate;
    if (match?.[2]) metadata.countries = match[2].split(/[/,，、]/).map(compact).filter(Boolean);
    return metadata;
  }

  return parseCreatorLine(introText, Boolean(pubNode));
}

/** Reads the creator and release date from a book or music list entry's "a / b / date" line. */
export function parseCreatorLine(text: string, isPubLine = false) {
  const parts = text.split(/\s+\/\s+/).map(compact).filter(Boolean);
  const metadata: Pick<CanonicalMedia, "release_date" | "creators"> = {};
  const firstPart = parts[0] || "";
  const dateIndex = parts.findIndex((part) => /\b(19|20)\d{2}\b/.test(part));
  // A .pub line reads "author / publisher / date / price"; without an author it starts at the publisher.
  const startsWithCreator = !isPubLine || (dateIndex === -1 ? parts.length : dateIndex) >= 2;
  if (startsWithCreator && firstPart && !/\b(19|20)\d{2}\b/.test(firstPart)) {
    metadata.creators = firstPart.split(/[/,，、]/).map(compact).filter(Boolean);
  }
  const releaseDate = dateIndex === -1 ? "" : parsePartialDate(parts[dateIndex]);
  if (releaseDate) metadata.release_date = releaseDate;
  return metadata;
}

function parseRating(node: Element) {
  const ratingNode = node.querySelector("[class*='rating'], [class*='allstar']");
  if (!ratingNode) return undefined;
  const classText = Array.from(ratingNode.classList).join(" ");
  const allstar = classText.match(/allstar(\d{2})/);
  if (allstar) return { value: Number(allstar[1]) / 10, scale: 5 };
  const ratingClass = classText.match(/rating(\d)-t/);
  if (ratingClass) return { value: Number(ratingClass[1]), scale: 5 };
  const numeric = compact(ratingNode.textContent || "").match(/\b([0-5](?:\.\d)?)\b/);
  return numeric ? { value: Number(numeric[1]), scale: 5 } : undefined;
}

function parseExternalIds(text: string) {
  const imdb = text.match(/\btt\d{7,9}\b/i);
  const isbn = findIsbn(text);
  const externalIds: Record<string, string> = {};
  if (imdb) externalIds.imdb = imdb[0];
  if (isbn) externalIds.isbn = isbn;
  return externalIds;
}

export function findIsbn(text: string) {
  const withoutDates = text.replace(/(?<![-\d])(?:19|20)\d{2}-\d{1,2}(?:-\d{1,2})?(?![-\d])/g, "|");
  const candidates = withoutDates.match(/(?<![-\d])(?:97[89][-\s]?(?:\d[-\s]?){9}\d|(?:\d[-\s]?){9}[\dX])(?![-\dA-Z])/gi) || [];
  return candidates.map((value) => value.replace(/[-\s]/g, "").toUpperCase()).find(isValidIsbn);
}

function isValidIsbn(isbn: string) {
  const digits = Array.from(isbn, (char) => (char === "X" ? 10 : Number(char)));
  if (digits.length === 13) return digits.reduce((sum, digit, i) => sum + digit * (i % 2 ? 3 : 1), 0) % 10 === 0;
  return digits.reduce((sum, digit, i) => sum + digit * (10 - i), 0) % 11 === 0;
}
