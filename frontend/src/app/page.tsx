"use client";

import {
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Code,
  Download,
  ExternalLink,
  FileCode,
  FileJson,
  Film,
  FolderOpen,
  HardDrive,
  LayoutGrid,
  Loader2,
  MessageCircle,
  Music,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  CanonicalMedia,
  Destination,
  MediaType,
  demoItems,
  downloadFile,
  loadLibrary,
  mergeItems,
  needsEnrichment,
  parseDoubanHtml,
  parseJsonItems,
  renderExport,
  saveLibrary,
} from "@/lib/local-export";
import { doubanAccountBackupPageUrls, doubanPageUrl } from "@/lib/douban-scraper";
import type { AccountBackupType } from "@/lib/douban-scraper";
import type { EnrichResult } from "@/lib/douban-scraper";
import { type TransKey, useTranslation } from "@/lib/i18n";
import type { SyncResult } from "@/lib/notion-sync";
import {
  DoubanStatus,
  loadStatuses,
  mergeStatuses,
  parseStatusJson,
  renderStatusBackupJson,
  renderStatusMarkdown,
  renderStatusNotionCsv,
  saveStatuses,
} from "@/lib/status-backup";

type ExportTargetDef = {
  destination: Destination;
  label: string;
  subtitle: TransKey;
  mediaType?: MediaType;
  icon: LucideIcon;
  iconClass: string;
  importUrl?: string;
};

type ScrapeMediaType = MediaType | "all";
type AccountBackupSelection = AccountBackupType;
type AccountBackupSectionResult = {
  section: AccountBackupSelection;
  count: number;
  pages: number;
  errors: string[];
};
type AccountBackupScrapedPage = {
  section: AccountBackupSelection;
  page: number;
  url: string;
  count: number;
};

const sectionLabels: Record<AccountBackupSelection, TransKey> = {
  status: "section_status",
  diary: "section_diary",
  review: "section_review",
  post: "section_post",
  reply: "section_reply",
  album: "section_album",
  doulist: "section_doulist",
  profile: "section_profile",
  relationship: "section_relationship",
  event: "section_event",
};
const accountBackupOptions = Object.keys(sectionLabels) as AccountBackupSelection[];

const exportTargets: ExportTargetDef[] = [
  { destination: "letterboxd", label: "Letterboxd", subtitle: "target_watched", mediaType: "movie", icon: Clapperboard, iconClass: "text-emerald-600", importUrl: "https://letterboxd.com/import/" },
  { destination: "letterboxd-watchlist", label: "Watchlist", subtitle: "target_watchlist", mediaType: "movie", icon: Bookmark, iconClass: "text-emerald-500", importUrl: "https://letterboxd.com/watchlist/upload/" },
  { destination: "goodreads", label: "Goodreads", subtitle: "target_books", mediaType: "book", icon: BookOpen, iconClass: "text-amber-600", importUrl: "https://www.goodreads.com/review/import" },
  { destination: "rateyourmusic", label: "RYM", subtitle: "target_music", mediaType: "music", icon: Music, iconClass: "text-purple-600", importUrl: "https://rateyourmusic.com/account/rate_albums" },
  { destination: "filmarks", label: "Filmarks", subtitle: "target_movies", mediaType: "movie", icon: Film, iconClass: "text-sky-500", importUrl: "https://filmarks.com/" },
  { destination: "notion", label: "Notion", subtitle: "target_notion", icon: LayoutGrid, iconClass: "text-foreground" },
  { destination: "backup", label: "Backup", subtitle: "target_backup", icon: HardDrive, iconClass: "text-foreground" },
];

const SCRAPE_PAGE_LIMIT = 500;
const ACCOUNT_BACKUP_PAGE_LIMIT = 200;

export default function Home() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const htmlFileInputRef = useRef<HTMLInputElement>(null);
  const { lang, setLang, t } = useTranslation();
  // Long scrapes finish many renders later, so they merge into these rather than a stale closure.
  const itemsRef = useRef<CanonicalMedia[]>([]);
  const statusesRef = useRef<DoubanStatus[]>([]);
  const [items, setItems] = useState<CanonicalMedia[]>([]);
  const [jsonText, setJsonText] = useState("");
  const [statusJsonText, setStatusJsonText] = useState("");
  const [html, setHtml] = useState("");
  const [htmlMediaType, setHtmlMediaType] = useState<MediaType>("movie");
  const [statuses, setStatuses] = useState<DoubanStatus[]>([]);
  const [status, setStatus] = useState("");
  const [pasteMode, setPasteMode] = useState<"json" | "html" | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState<MediaType | "all">("all");
  const [showStatusBackup, setShowStatusBackup] = useState(false);
  const [accountBackupTypes, setAccountBackupTypes] = useState<AccountBackupSelection[]>(accountBackupOptions);
  const [accountStartPage, setAccountStartPage] = useState(1);
  const [accountEndPage, setAccountEndPage] = useState(1);
  const [accountScrapeRunning, setAccountScrapeRunning] = useState(false);
  const [accountScrapeProgress, setAccountScrapeProgress] = useState("");
  const [accountScrapeResults, setAccountScrapeResults] = useState<AccountBackupSectionResult[]>([]);

  // Scrape state
  const [scrapeOpen, setScrapeOpen] = useState(false);
  const [scrapeUserId, setScrapeUserId] = useState("");
  const [scrapeMediaType, setScrapeMediaType] = useState<ScrapeMediaType>("all");
  const [scrapeWatched, setScrapeWatched] = useState(true);
  const [scrapeWishlist, setScrapeWishlist] = useState(true);
  const [scrapeCookie, setScrapeCookie] = useState("");
  const [scrapeRunning, setScrapeRunning] = useState(false);
  const [scrapeProgress, setScrapeProgress] = useState("");
  const [includeReviews, setIncludeReviews] = useState(true);

  // Enrich state
  const [enrichRunning, setEnrichRunning] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState("");

  // Notion sync state
  const [showNotion, setShowNotion] = useState(false);
  const [notionToken, setNotionToken] = useState("");
  const [notionDbId, setNotionDbId] = useState("");
  const [notionDbName, setNotionDbName] = useState("");
  const [notionTesting, setNotionTesting] = useState(false);
  const [notionSyncing, setNotionSyncing] = useState(false);
  const [notionResult, setNotionResult] = useState<SyncResult | null>(null);
  const [notionError, setNotionError] = useState("");

  const counts = useMemo(
    () => ({
      movie: items.filter((i) => i.media_type === "movie").length,
      book: items.filter((i) => i.media_type === "book").length,
      music: items.filter((i) => i.media_type === "music").length,
    }),
    [items],
  );

  const visibleItems = useMemo(
    () => (libraryFilter === "all" ? items : items.filter((i) => i.media_type === libraryFilter)),
    [items, libraryFilter],
  );

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const loadErrors: string[] = [];
      try {
        itemsRef.current = loadLibrary();
        setItems(itemsRef.current);
      } catch (error) {
        loadErrors.push(`Library: ${messageFrom(error)}`);
      }
      try {
        statusesRef.current = loadStatuses();
        setStatuses(statusesRef.current);
      } catch (error) {
        loadErrors.push(`Statuses: ${messageFrom(error)}`);
      }
      try {
        localStorage.removeItem("dr_notion_token");
        setNotionDbId(localStorage.getItem("dr_notion_db_id") || "");
        setNotionDbName(localStorage.getItem("dr_notion_db_name") || "");
      } catch (error) {
        loadErrors.push(messageFrom(error));
      }
      if (loadErrors.length > 0) {
        setStatus(loadErrors.join(" "));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function updateLibrary(nextItems: CanonicalMedia[], message: string) {
    itemsRef.current = nextItems;
    setItems(nextItems);
    try { saveLibrary(nextItems); setStatus(message); }
    catch (e) { setStatus(t("saveFailed", messageFrom(e))); }
  }

  function importItems(incoming: CanonicalMedia[], label: string) {
    if (incoming.length === 0) { setStatus(t("noItemsImported", label)); return; }
    const next = mergeItems(itemsRef.current, incoming);
    updateLibrary(next, t("importedItems", String(incoming.length), label, String(next.length)));
  }

  function updateStatuses(next: DoubanStatus[], message: string) {
    statusesRef.current = next;
    setStatuses(next);
    try { saveStatuses(next); setStatus(message); }
    catch (e) { setStatus(t("saveFailed", messageFrom(e))); }
  }

  function importStatuses(incoming: DoubanStatus[], label: string) {
    if (incoming.length === 0) { setStatus(t("noItemsImported", label)); return; }
    const next = mergeStatuses(statusesRef.current, incoming);
    updateStatuses(next, t("importedStatuses", String(incoming.length), String(next.length)));
  }

  function importDemo() { importItems(demoItems, t("demoData")); }

  function importHtml() {
    try { importItems(parseDoubanHtml(html, htmlMediaType), t("pasteHtml")); setHtml(""); }
    catch (e) { setStatus(messageFrom(e)); }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      importAnyJson(await file.text(), file.name);
    }
    catch (e) { setStatus(messageFrom(e)); }
    finally { event.target.value = ""; }
  }

  async function importHtmlFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try { importItems(parseDoubanHtml(await file.text(), htmlMediaType), file.name); }
    catch (e) { setStatus(messageFrom(e)); }
    finally { input.value = ""; }
  }

  function importJsonText() {
    try {
      importAnyJson(jsonText, t("pastedJson"));
      setJsonText("");
    }
    catch (e) { setStatus(messageFrom(e)); }
  }

  function importStatusJsonText() {
    try { importStatuses(parseStatusJson(statusJsonText), t("pastedJson")); setStatusJsonText(""); }
    catch (e) { setStatus(messageFrom(e)); }
  }

  async function startAccountBackupScrape() {
    const userId = scrapeUserId.trim();
    if (!userId) { setStatus(t("enterUserIdFirst")); return; }
    const startPage = Math.max(1, Math.floor(accountStartPage || 1));
    const requestedEndPage = Math.max(startPage, Math.floor(accountEndPage || startPage));
    const endPage = Math.min(requestedEndPage, startPage + ACCOUNT_BACKUP_PAGE_LIMIT - 1);
    const backupTypes = accountBackupTypes.length > 0 ? accountBackupTypes : accountBackupOptions;
    let scraped: DoubanStatus[] = [];
    const errors: string[] = [];
    const scrapedPages: AccountBackupScrapedPage[] = [];
    const results = new Map<AccountBackupSelection, AccountBackupSectionResult>();

    setAccountScrapeRunning(true);
    setAccountScrapeProgress(t("starting"));
    setAccountScrapeResults([]);
    if (requestedEndPage !== endPage) {
      setStatus(t("rangeCapped", String(ACCOUNT_BACKUP_PAGE_LIMIT)));
    }

    for (const backupType of backupTypes) {
      const sectionStart = backupType === "profile" ? 1 : startPage;
      const sectionEnd = backupType === "profile" ? 1 : endPage;
      results.set(backupType, { section: backupType, count: 0, pages: 0, errors: [] });
      for (let page = sectionStart; page <= sectionEnd; page += 1) {
        const urls = doubanAccountBackupPageUrls(userId, backupType, page);
        for (const [urlIndex, url] of urls.entries()) {
          const label = `${t(sectionLabels[backupType])} p${page}${urls.length > 1 ? `.${urlIndex + 1}` : ""}`;
          setAccountScrapeProgress(t("scrapingPage", label, String(scraped.length)));
          try {
            const res = await fetch("/api/account-backup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ url, ...(scrapeCookie ? { cookie: scrapeCookie } : {}) }),
            });
            const data: { entries?: DoubanStatus[]; error?: string } = await res.json();
            if (!res.ok) throw new Error(data.error ?? "Account backup scrape failed");
            const pageEntries = data.entries || [];
            scraped = [...scraped, ...pageEntries];
            scrapedPages.push({ section: backupType, page, url, count: pageEntries.length });
            const current = results.get(backupType)!;
            results.set(backupType, { ...current, count: current.count + pageEntries.length, pages: current.pages + 1 });
            setAccountScrapeResults(Array.from(results.values()));
            if (page < sectionEnd || urlIndex < urls.length - 1) await new Promise((r) => setTimeout(r, 600));
          } catch (e) {
            const message = `${label}: ${messageFrom(e)}`;
            errors.push(message);
            scrapedPages.push({ section: backupType, page, url, count: 0 });
            const current = results.get(backupType)!;
            results.set(backupType, { ...current, pages: current.pages + 1, errors: [...current.errors, message] });
            setAccountScrapeResults(Array.from(results.values()));
            setStatus(t("skipped", message));
          }
        }
      }
    }

    setAccountScrapeProgress("");
    setAccountScrapeRunning(false);
    const annotated = scraped.map((entry) => ({
      ...entry,
      metadata: {
        ...(entry.metadata || {}),
        backup_run: {
          user_id: userId,
          selected_sections: backupTypes,
          start_page: startPage,
          end_page: endPage,
          scraped_pages: scrapedPages,
          errors,
          partial: errors.length > 0,
          scraped_at: new Date().toISOString(),
        },
      },
    }));
    const next = mergeStatuses(statusesRef.current, annotated);
    const capNote = requestedEndPage !== endPage ? ` ${t("rangeCapped", String(ACCOUNT_BACKUP_PAGE_LIMIT))}` : "";
    updateStatuses(next, `${t("backedUp", String(annotated.length), String(backupTypes.length))}${errors.length ? ` ${t("pageErrors", String(errors.length))}` : ""}${capNote}`);
  }

  function exportFile(target: ExportTargetDef) {
    try {
      const f = renderExport(items, target.destination, target.mediaType, includeReviews);
      downloadFile(f);
      if (target.importUrl) {
        setStatus(t("openingImportPage", f.filename, target.label));
        setTimeout(() => window.open(target.importUrl, "_blank", "noopener,noreferrer"), 400);
      } else {
        setStatus(t("downloadedFile", f.filename));
      }
    } catch (e) { setStatus(messageFrom(e)); }
  }

  function exportStatusMarkdown() {
    try { const f = renderStatusMarkdown(statuses, statuses[0]?.author.name || "Douban user"); downloadFile(f); setStatus(t("downloadedFile", f.filename)); }
    catch (e) { setStatus(messageFrom(e)); }
  }

  function exportStatusJson() {
    try { const f = renderStatusBackupJson(statuses); downloadFile(f); setStatus(t("downloadedFile", f.filename)); }
    catch (e) { setStatus(messageFrom(e)); }
  }

  function exportStatusNotionCsv() {
    try { const f = renderStatusNotionCsv(statuses); downloadFile(f); setStatus(t("downloadedFile", f.filename)); }
    catch (e) { setStatus(messageFrom(e)); }
  }

  async function startScrape() {
    const userId = scrapeUserId.trim();
    if (!userId) { setStatus(t("enterUserIdFirst")); return; }

    const sections: Array<"collect" | "wish"> = [
      ...(scrapeWatched ? ["collect" as const] : []),
      ...(scrapeWishlist ? ["wish" as const] : []),
    ];
    if (sections.length === 0) { setStatus(t("selectOneWatchedWishlist")); return; }

    setScrapeRunning(true);
    setScrapeProgress(t("starting"));
    let scraped: CanonicalMedia[] = [];
    const stopMessages: string[] = [];
    const finishScrape = () => {
      setScrapeProgress("");
      setScrapeRunning(false);
      if (scraped.length === 0) {
        setStatus(stopMessages.join(" ") || t("noItemsImported", userId));
        return;
      }
      const next = mergeItems(itemsRef.current, scraped);
      updateLibrary(
        next,
        [...stopMessages, t("importedItems", String(scraped.length), userId, String(next.length))].join(" "),
      );
    };

    const mediaTypes: MediaType[] = scrapeMediaType === "all" ? ["movie", "book", "music"] : [scrapeMediaType];

    for (const mediaType of mediaTypes) {
      for (const section of sections) {
        const sectionLabel = `${t(mediaType)} ${t(section === "collect" ? "watched" : "wishlist").replace(/^\S+ /, "")}`;
        let url: string | null = doubanPageUrl(userId, mediaType, section);
        let page = 0;
        const seenUrls = new Set<string>();

        while (url) {
          if (seenUrls.has(url)) {
            stopMessages.push(t("stoppedRepeated", sectionLabel));
            url = null;
            break;
          }
          if (page >= SCRAPE_PAGE_LIMIT) {
            stopMessages.push(t("stoppedLimit", sectionLabel, String(SCRAPE_PAGE_LIMIT)));
            url = null;
            break;
          }
          seenUrls.add(url);
          const label = `${sectionLabel} p${page + 1}`;
          setScrapeProgress(t("scrapingPage", label, String(scraped.length)));

          try {
            const res: Response = await fetch("/api/scrape", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ url, ...(scrapeCookie ? { cookie: scrapeCookie } : {}) }),
            });
            const data: { items?: CanonicalMedia[]; nextUrl?: string | null; error?: string } = await res.json();
            if (!res.ok) throw new Error(data.error ?? "Scrape failed");
            scraped = [...scraped, ...(data.items ?? [])];
            url = data.nextUrl ?? null;
            page++;
            if (url) await new Promise((r) => setTimeout(r, 600));
          } catch (e) {
            stopMessages.push(t("skipped", `${sectionLabel}: ${messageFrom(e)}`));
            url = null;
            break;
          }
        }
      }
    }

    finishScrape();
  }

  async function enrichLibrary() {
    const queue = itemsRef.current.filter(needsEnrichment);
    if (queue.length === 0) { setStatus(t("allItemsHaveTitles")); return; }

    setEnrichRunning(true);
    let enriched = 0;
    let failed = 0;
    let failuresInARow = 0;
    let lastError = "";

    for (const [index, item] of queue.entries()) {
      // Repeated failures mean Douban is blocking us; more requests would only prolong the block.
      if (itemsRef.current.length === 0 || failuresInARow >= 3) break;
      setEnrichProgress(t("enrichProgress", String(index + 1), String(queue.length), item.titles.zh || item.source_id));
      try {
        const res = await fetch("/api/enrich", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceId: item.source_id,
            mediaType: item.media_type,
            ...(scrapeCookie ? { cookie: scrapeCookie } : {}),
          }),
        });
        const data = await res.json() as EnrichResult & { error?: string };
        if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
        failuresInARow = 0;
        if (data.englishTitle || data.originalTitle || data.imdbId || data.isbn || data.barcode || data.year) {
          enriched++;
          updateLibrary(itemsRef.current.map((it) => {
            if (it.source_id !== item.source_id || it.media_type !== item.media_type) return it;
            return {
              ...it,
              titles: {
                ...it.titles,
                ...(data.englishTitle ? { en: data.englishTitle } : {}),
                ...(data.originalTitle ? { original: data.originalTitle } : {}),
              },
              year: it.year ?? data.year,
              external_ids: {
                ...it.external_ids,
                ...(data.imdbId ? { imdb: data.imdbId } : {}),
                ...(data.isbn ? { isbn: data.isbn } : {}),
                ...(data.barcode ? { barcode: data.barcode } : {}),
              },
            };
          }), t("enrichedItems", String(enriched), String(queue.length)));
        }
      } catch (e) {
        failed++;
        failuresInARow++;
        lastError = messageFrom(e);
      }
      await new Promise((r) => setTimeout(r, 400));
    }

    setEnrichRunning(false);
    setEnrichProgress("");
    setStatus([
      t("enrichedItems", String(enriched), String(queue.length)),
      failed ? t("enrichFailures", String(failed), lastError) : "",
    ].filter(Boolean).join(" "));
  }

  async function testNotion() {
    if (!notionToken || !notionDbId) return;
    setNotionTesting(true);
    setNotionError("");
    setNotionDbName("");
    try {
      const res = await fetch("/api/notion/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: notionToken, databaseId: notionDbId }),
      });
      const data = await res.json() as { name?: string; error?: string };
      if (!res.ok) throw new Error(data.error);
      setNotionDbName(data.name || "Connected");
      localStorage.setItem("dr_notion_db_id", notionDbId);
      localStorage.setItem("dr_notion_db_name", data.name || "");
    } catch (e) { setNotionError(messageFrom(e)); }
    finally { setNotionTesting(false); }
  }

  async function syncToNotion() {
    if (!notionToken || !notionDbId || items.length === 0) return;
    setNotionSyncing(true);
    setNotionError("");
    setNotionResult(null);
    try {
      const res = await fetch("/api/notion/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: notionToken, databaseId: notionDbId, items, includeReviews }),
      });
      const data = await res.json() as SyncResult & { error?: string };
      if (!res.ok) throw new Error(data.error);
      setNotionResult(data);
      setStatus(t("notionDone", String(data.created), String(data.updated), String(data.failed)));
    } catch (e) { setNotionError(messageFrom(e)); }
    finally { setNotionSyncing(false); }
  }

  function clearLibrary() {
    if (!window.confirm(t("confirmClearLibrary", String(items.length)))) return;
    updateLibrary([], t("libraryCleared"));
    setShowLibrary(false);
  }
  function clearStatuses() {
    if (!window.confirm(t("confirmClearStatuses", String(statuses.length)))) return;
    updateStatuses([], t("statusCleared"));
  }

  function importAnyJson(text: string, label: string) {
    const parsed = JSON.parse(text) as unknown;
    const parsedRecord = isRecord(parsed) ? parsed : {};
    const hasItems = Array.isArray(parsedRecord.items);
    const hasEntries = Array.isArray(parsedRecord.entries) || Array.isArray(parsedRecord.statuses);
    const messages: string[] = [];
    const errors: string[] = [];

    if (hasItems) {
      try {
        const incomingItems = parseJsonItems(text);
        const before = itemsRef.current.length;
        const nextItems = mergeItems(itemsRef.current, incomingItems);
        saveLibrary(nextItems);
        itemsRef.current = nextItems;
        setItems(nextItems);
        messages.push(t("mediaMerged", String(before), String(nextItems.length)));
      } catch (error) {
        errors.push(messageFrom(error));
      }
    }

    if (hasEntries) {
      try {
        const incomingStatuses = parseStatusJson(text);
        const before = statusesRef.current.length;
        const nextStatuses = mergeStatuses(statusesRef.current, incomingStatuses);
        saveStatuses(nextStatuses);
        statusesRef.current = nextStatuses;
        setStatuses(nextStatuses);
        messages.push(t("accountMerged", String(before), String(nextStatuses.length)));
      } catch (error) {
        errors.push(messageFrom(error));
      }
    }

    if (hasItems || hasEntries) {
      setStatus([
        ...messages,
        ...errors.map((error) => t("skipped", error)),
      ].join("; ") || t("noItemsImported", label));
      return;
    }

    importItems(parseJsonItems(text), label);
  }

  function togglePaste(mode: "json" | "html") {
    setPasteMode((prev) => (prev === mode ? null : mode));
  }

  function toggleAccountBackupType(type: AccountBackupSelection) {
    setAccountBackupTypes((current) => (
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type]
    ));
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">

        {/* Header */}
        <header className="mb-6 flex items-center justify-between gap-4">
          <h1 className="text-xl font-bold tracking-tight">{t("appTitle")}</h1>
          <button
            onClick={() => setLang(lang === "zh" ? "en" : "zh")}
            lang={lang === "zh" ? "en" : "zh-CN"}
            className="order-last shrink-0 rounded-full border bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
          >
            {lang === "zh" ? "English" : "中文"}
          </button>
          <div className="ml-auto flex min-w-0 items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-xs">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span title={status} className="truncate text-muted-foreground">{status || t("readyUpload")}</span>
          </div>
        </header>

        {/* Library stat bar */}
        <div className="mb-5 flex flex-wrap items-center gap-1 rounded-2xl border bg-card p-1.5 sm:flex-nowrap">
          <StatChip icon={Clapperboard} count={counts.movie} label={t("films")} />
          <div className="h-5 w-px bg-border" />
          <StatChip icon={BookOpen} count={counts.book} label={t("books")} />
          <div className="h-5 w-px bg-border" />
          <StatChip icon={Music} count={counts.music} label={t("music")} />
          {items.length > 0 && (
            <>
              <button
                onClick={() => setShowLibrary((v) => !v)}
                className="ml-auto flex items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted"
              >
                {showLibrary ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                {t("itemsCount", String(items.length))}
              </button>
              {(() => {
                const missing = items.filter(needsEnrichment).length;
                return missing > 0 ? (
                  <button
                    onClick={enrichLibrary}
                    disabled={enrichRunning}
                    title={t("enrichHint", String(missing))}
                    className="flex items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium text-amber-600 transition-colors hover:bg-amber-50 disabled:opacity-50"
                  >
                    {enrichRunning ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                    {enrichRunning ? enrichProgress.split("—")[0]?.trim() : t("enrichMissing", String(missing))}
                  </button>
                ) : null;
              })()}
              <button
                onClick={clearLibrary}
                title={t("clearLibrary")}
                className="flex items-center rounded-xl p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>

        {enrichRunning && enrichProgress && (
          <div className="mb-3 flex items-center gap-2 rounded-2xl border bg-amber-50 px-4 py-2.5 text-xs text-amber-700">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span className="truncate">{enrichProgress}</span>
          </div>
        )}

        {/* Step 1 — Import */}
        <section className="mb-5">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("step1Import")}</p>

          {/* Scrape — primary action */}
          <button
            onClick={() => { setScrapeOpen((v) => !v); setPasteMode(null); }}
            className={`mb-2 flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all hover:shadow-sm ${
              scrapeOpen ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40"
            }`}
          >
            <ScanSearch className={`h-5 w-5 shrink-0 ${scrapeOpen ? "text-primary" : "text-muted-foreground"}`} />
            <div className="flex-1">
              <div className="text-sm font-semibold">{t("scrapeDouban")}</div>
              <div className="text-xs text-muted-foreground">{t("scrapeDoubanDesc")}</div>
            </div>
            {scrapeOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {scrapeOpen && (
            <div className="mb-2 space-y-3 rounded-2xl border bg-card p-4">
              {/* User ID */}
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("doubanUserId")}</label>
                <input
                  className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
                  placeholder="e.g. otterlymavis"
                  value={scrapeUserId}
                  onChange={(e) => setScrapeUserId(e.target.value)}
                />
                <p className="mt-1 text-[11px] text-muted-foreground">{t("userIdHint")}</p>
              </div>

              {/* Media type */}
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("mediaType")}</label>
                <div className="flex gap-1.5">
                  {([["all", "all"], ["movie", "movie"], ["book", "book"], ["music", "musicLabel"]] as const).map(([type, label]) => (
                    <button
                      key={type}
                      onClick={() => setScrapeMediaType(type)}
                      className={`flex-1 rounded-xl border py-2 text-sm font-medium transition-colors ${
                        scrapeMediaType === type
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background hover:bg-muted"
                      }`}
                    >
                      {t(label)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Include toggles */}
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("include")}</label>
                <div className="flex gap-2">
                  {([
                    [scrapeWatched, setScrapeWatched, "watched"] as const,
                    [scrapeWishlist, setScrapeWishlist, "wishlist"] as const,
                  ]).map(([on, toggle, label], i) => (
                    <button
                      key={i}
                      onClick={() => toggle(!on)}
                      className={`flex-1 rounded-xl border py-2 text-sm font-medium transition-colors ${
                        on ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {t(label)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cookie — always visible, required for books/music */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  {t("sessionCookie")} <span className="normal-case font-normal text-muted-foreground/70">{t("cookieRequired")}</span>
                </label>
                <input
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none ring-ring focus:ring-2"
                  placeholder={t("cookiePlaceholder")}
                  value={scrapeCookie}
                  onChange={(e) => setScrapeCookie(e.target.value)}
                />
                <details className="group">
                  <summary className="cursor-pointer list-none text-[11px] text-primary hover:underline">
                    {t("howToCookie")}
                  </summary>
                  <ol className="mt-2 space-y-1 rounded-xl bg-muted/60 p-3 text-[11px] text-muted-foreground list-decimal list-inside">
                    {(["step1", "step2", "step3", "step4", "step5", "step6"] as const).map((step) => <li key={step}>{t(step)}</li>)}
                  </ol>
                </details>
              </div>

              {/* Progress / button */}
              {scrapeProgress && (
                <div className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  {scrapeProgress}
                </div>
              )}

              <Button onClick={startScrape} disabled={scrapeRunning || !scrapeUserId.trim()} className="w-full gap-2">
                {scrapeRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
                {scrapeRunning ? t("scraping") : t("startScraping")}
              </Button>
            </div>
          )}

          {/* Other import options */}
          <div className="grid grid-cols-4 gap-2">
            <ImportCard icon={FolderOpen} label={t("uploadJson")} onClick={() => { fileInputRef.current?.click(); setScrapeOpen(false); }} />
            <ImportCard icon={Sparkles} label={t("tryDemo")} onClick={() => { importDemo(); setScrapeOpen(false); }} />
            <ImportCard icon={FileJson} label={t("pasteJson")} onClick={() => { togglePaste("json"); setScrapeOpen(false); }} active={pasteMode === "json"} />
            <ImportCard icon={Code} label={t("importHtml")} onClick={() => { togglePaste("html"); setScrapeOpen(false); }} active={pasteMode === "html"} />
          </div>
          <input ref={fileInputRef} className="hidden" type="file" accept="application/json,.json" onChange={importFile} />

          {pasteMode === "json" && (
            <div className="mt-2 space-y-2 rounded-2xl border bg-card p-4">
              <textarea
                className="min-h-[90px] w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none ring-ring focus:ring-2"
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                placeholder='{"items":[...]}'
              />
              <Button onClick={importJsonText} disabled={!jsonText.trim()} size="sm">{t("importJson")}</Button>
            </div>
          )}

          {pasteMode === "html" && (
            <div className="mt-2 space-y-2 rounded-2xl border bg-card p-4">
              <div className="flex gap-1.5">
                {(["movie", "book", "music"] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setHtmlMediaType(type)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition-colors ${
                      htmlMediaType === type ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
                    }`}
                  >
                    {type === "movie" ? "🎬" : type === "book" ? "📚" : "🎵"} {t(type === "music" ? "musicLabel" : type)}
                  </button>
                ))}
              </div>
              <textarea
                className="min-h-[90px] w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none ring-ring focus:ring-2"
                value={html}
                onChange={(e) => setHtml(e.target.value)}
                placeholder={t("htmlPlaceholder")}
              />
              <div className="flex flex-wrap gap-2">
                <Button onClick={importHtml} disabled={!html.trim()} size="sm">{t("importHtml")}</Button>
                <Button onClick={() => htmlFileInputRef.current?.click()} variant="secondary" size="sm">
                  <FileCode className="h-3.5 w-3.5" /> {t("uploadHtmlFile", t(htmlMediaType === "music" ? "musicLabel" : htmlMediaType))}
                </Button>
              </div>
              <input ref={htmlFileInputRef} className="hidden" type="file" accept="text/html,.html,.htm" onChange={importHtmlFile} />
            </div>
          )}
        </section>

        {/* Step 2 — Export */}
        <section className="mb-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("step2Export")}</p>
            <div className="flex rounded-xl border bg-card p-0.5 text-xs font-medium">
              <button
                onClick={() => setIncludeReviews(false)}
                className={`rounded-lg px-3 py-1.5 transition-colors ${!includeReviews ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {t("ratingsOnly")}
              </button>
              <button
                onClick={() => setIncludeReviews(true)}
                className={`rounded-lg px-3 py-1.5 transition-colors ${includeReviews ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {t("ratingsReviews")}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {exportTargets.map((target) => (
              <ExportCard
                key={target.destination}
                target={target}
                disabled={items.length === 0}
                onClick={() => {
                  if (target.destination === "notion") {
                    setShowNotion((v) => !v);
                  } else {
                    exportFile(target);
                  }
                }}
              />
            ))}
          </div>
          {items.length === 0 && (
            <p className="mt-2 text-center text-xs text-muted-foreground">{t("importDataFirst")}</p>
          )}

          {showNotion && (
            <div className="mt-4 space-y-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 shadow-sm relative">
              <button
                onClick={() => setShowNotion(false)}
                className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 text-sm font-bold text-primary">
                <LayoutGrid className="h-4 w-4" />
                {t("notionSync")}
                {notionDbName && (
                  <span className="rounded-full border border-primary/20 bg-background px-2 py-0.5 text-[10px] font-medium text-primary">{notionDbName}</span>
                )}
              </div>
              
              {/* Token */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("notionToken")}</label>
                <input
                  type="password"
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none ring-ring focus:ring-2"
                  placeholder="secret_xxxxxxxxxxxxxxxxxxxx"
                  value={notionToken}
                  onChange={(e) => { setNotionToken(e.target.value); setNotionDbName(""); }}
                />
                <details className="group">
                  <summary className="cursor-pointer list-none text-[11px] text-primary hover:underline">{t("notionHowTo")}</summary>
                  <ol className="mt-2 space-y-1 rounded-xl bg-muted/60 p-3 text-[11px] text-muted-foreground list-decimal list-inside">
                    {(["notionStep1", "notionStep2", "notionStep3", "notionStep4"] as const).map((step) => <li key={step}>{t(step)}</li>)}
                  </ol>
                </details>
              </div>

              {/* Database ID */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("notionDb")}</label>
                <input
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none ring-ring focus:ring-2"
                  placeholder="https://notion.so/…"
                  value={notionDbId}
                  onChange={(e) => { setNotionDbId(e.target.value); setNotionDbName(""); }}
                />
                <p className="text-[11px] text-muted-foreground">{t("notionDbHint")}</p>
              </div>

              {/* Required schema notice */}
              <details className="group">
                <summary className="cursor-pointer list-none text-[11px] text-primary hover:underline">{t("notionProps")}</summary>
                <div className="mt-2 rounded-xl bg-muted/60 p-3 text-[11px] text-muted-foreground">
                  <p className="mb-2">{t("notionPropsHint")}</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono">
                    {[["Name","Title (default)"],["Douban Key","Text"],["Douban ID","Text"],["Media Type","Select"],["Collection Status","Select"],["Rating","Number"],["Year","Number"],["Date","Date"],["Review","Text"],["Douban URL","URL"],["Tags","Multi-select"]].map(([n, kind]) => (
                      <span key={n}><strong>{n}</strong> — {kind}</span>
                    ))}
                  </div>
                </div>
              </details>

              {/* Error */}
              {notionError && (
                <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">{notionError}</p>
              )}

              {/* Connected indicator */}
              {notionDbName && !notionError && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <div className="h-2 w-2 rounded-full bg-emerald-500" />
                  {t("notionConnected")} <strong>{notionDbName}</strong>
                </div>
              )}

              {/* Sync result */}
              {notionResult && (
                <div className="rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                  {t("notionDone", String(notionResult.created), String(notionResult.updated), String(notionResult.failed))}
                  {notionResult.errors.length > 0 && (
                    <div className="mt-2 space-y-1 text-destructive">
                      {notionResult.errors.slice(0, 3).map((error) => (
                        <p key={error.key}>
                          <strong>{error.title}</strong>: {error.message}
                        </p>
                      ))}
                      {notionResult.errors.length > 3 && (
                        <p>{t("moreErrors", String(notionResult.errors.length - 3))}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2">
                <Button
                  onClick={testNotion}
                  disabled={notionTesting || !notionToken || !notionDbId}
                  variant="secondary"
                  size="sm"
                >
                  {notionTesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  {t("notionTest")}
                </Button>
                <Button
                  onClick={syncToNotion}
                  disabled={notionSyncing || !notionDbName || items.length === 0}
                  size="sm"
                  className="gap-1.5"
                >
                  {notionSyncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  {notionSyncing ? t("notionSyncing", String(items.length)) : t("notionSyncNow")}
                </Button>
              </div>
              {notionSyncing && (
                <p className="text-[11px] text-muted-foreground">{t("notionRate")}</p>
              )}
            </div>
          )}
        </section>

        {/* Library table (collapsible) */}
        {showLibrary && items.length > 0 && (
          <section className="mb-5 overflow-x-auto rounded-2xl border bg-card">
            <div className="flex gap-1.5 border-b px-4 py-3">
              {([["all", "all"], ["movie", "movie"], ["book", "book"], ["music", "musicLabel"]] as const).map(([type, label]) => (
                <button
                  key={type}
                  onClick={() => setLibraryFilter(type)}
                  aria-pressed={libraryFilter === type}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                    libraryFilter === type ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
                  }`}
                >
                  {t(label)}
                </button>
              ))}
            </div>
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">{t("tableTitle")}</th>
                  <th className="px-3 py-3">{t("tableType")}</th>
                  <th className="px-3 py-3">{t("tableYear")}</th>
                  <th className="px-3 py-3">{t("tableRating")}</th>
                  <th className="px-3 py-3">{t("tableStatus")}</th>
                  <th className="px-3 py-3">{t("tableDate")}</th>
                  <th className="px-3 py-3">IDs</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-xs text-muted-foreground">{t("noItemsOfType")}</td>
                  </tr>
                )}
                {visibleItems.map((item) => (
                  <tr
                    key={libraryRowKey(item)}
                    className="border-b last:border-0 hover:bg-muted/30"
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{item.titles.en || item.titles.original || item.titles.zh || item.source_id}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {item.titles.zh && (item.titles.en || item.titles.original) ? `${item.titles.zh} · ` : ""}{item.source_id}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{t(item.media_type === "music" ? "musicLabel" : item.media_type)}</td>
                    <td className="px-3 py-2.5">{item.year || "—"}</td>
                    <td className="px-3 py-2.5">{item.rating ? `${item.rating.value}/${item.rating.scale}` : "—"}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">{t(`status_${item.collection_status === "watched" ? "completed" : item.collection_status || "completed"}`)}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">{item.consumed_date || item.marked_date || "—"}</td>
                    <td className="px-3 py-2.5 font-mono text-[10px] text-muted-foreground">{Object.keys(item.external_ids ?? {}).join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}


        {/* Account Backup (collapsible) */}
        <section>
          <button
            onClick={() => setShowStatusBackup((v) => !v)}
            className="flex w-full items-center gap-2 rounded-2xl border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-muted/50"
          >
            <MessageCircle className="h-4 w-4 text-muted-foreground" />
            <span>{t("statusBackup")}</span>
            {statuses.length > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                {statuses.length}
              </span>
            )}
            <span className="ml-auto text-muted-foreground">
              {showStatusBackup ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </button>

          {showStatusBackup && (
            <div className="mt-2 space-y-3 rounded-2xl border bg-card p-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("doubanUserId")}</label>
                <input
                  className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
                  placeholder="e.g. otterlymavis"
                  value={scrapeUserId}
                  onChange={(e) => setScrapeUserId(e.target.value)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("accountSections")}</label>
                    <button
                      type="button"
                      onClick={() => setAccountBackupTypes(accountBackupOptions)}
                      className="rounded-lg px-2 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10"
                    >
                      {t("wholeAccount")}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {accountBackupOptions.map((option) => (
                      <label
                        key={option}
                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                          accountBackupTypes.includes(option)
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        <input
                          checked={accountBackupTypes.includes(option)}
                          className="h-3.5 w-3.5"
                          onChange={() => toggleAccountBackupType(option)}
                          type="checkbox"
                        />
                        {t(sectionLabels[option])}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("pageFrom")}</label>
                  <input
                    className="w-20 rounded-xl border bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
                    min={1}
                    type="number"
                    value={accountStartPage}
                    onChange={(e) => setAccountStartPage(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{t("pageTo")}</label>
                  <input
                    className="w-20 rounded-xl border bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
                    min={1}
                    type="number"
                    value={accountEndPage}
                    onChange={(e) => setAccountEndPage(Number(e.target.value))}
                  />
                </div>
              </div>
              {accountScrapeProgress && (
                <div className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  {accountScrapeProgress}
                </div>
              )}
              {accountScrapeResults.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border bg-background/60 p-2 sm:grid-cols-3">
                  {accountScrapeResults.map((result) => (
                    <div key={result.section} className="rounded-lg bg-muted/50 px-2 py-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{t(sectionLabels[result.section])}</span>
                        <span className={result.errors.length ? "text-destructive" : "text-muted-foreground"}>
                          {result.count}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-muted-foreground">
                        {t("pagesCount", String(result.pages))}{result.errors.length ? ` / ${t("pageErrors", String(result.errors.length))}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <Button onClick={startAccountBackupScrape} disabled={accountScrapeRunning || !scrapeUserId.trim()} className="w-full gap-2">
                {accountScrapeRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
                {accountScrapeRunning ? t("backingUp") : t("backupSelected")}
              </Button>
              <details className="rounded-xl border bg-muted/30 px-3 py-2">
                <summary className="cursor-pointer text-xs font-medium text-muted-foreground">{t("privateCookie")}</summary>
                <textarea
                  className="mt-2 min-h-[70px] w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none ring-ring focus:ring-2"
                  placeholder={t("cookiePlaceholder")}
                  value={scrapeCookie}
                  onChange={(e) => setScrapeCookie(e.target.value)}
                />
              </details>
              <textarea
                className="min-h-[80px] w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none ring-ring focus:ring-2"
                value={statusJsonText}
                onChange={(e) => setStatusJsonText(e.target.value)}
                placeholder='{"entries":[...]}'
              />
              <div className="flex flex-wrap gap-2">
                <Button onClick={importStatusJsonText} disabled={!statusJsonText.trim()} variant="secondary" size="sm">
                  {t("importStatusLabel")}
                </Button>
                <Button onClick={exportStatusMarkdown} disabled={statuses.length === 0} size="sm">
                  <Download className="h-3.5 w-3.5" /> Markdown
                </Button>
                <Button onClick={exportStatusNotionCsv} disabled={statuses.length === 0} size="sm">
                  <Download className="h-3.5 w-3.5" /> Notion CSV
                </Button>
                <Button onClick={exportStatusJson} disabled={statuses.length === 0} variant="secondary" size="sm">
                  <Download className="h-3.5 w-3.5" /> JSON
                </Button>
                {statuses.length > 0 && (
                  <button
                    onClick={clearStatuses}
                    className="flex items-center rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {statuses.length > 0 && (
                <div className="space-y-2 border-t pt-3">
                  {statuses.slice(0, 5).map((item) => (
                    <div key={`${item.entry_type || "status"}:${item.source_id}`} className="rounded-xl border bg-background/60 p-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="font-medium">{item.entry_type && item.entry_type in sectionLabels ? t(sectionLabels[item.entry_type as AccountBackupSelection]) : item.entry_type || t("section_status")} / {item.author.name || item.title || item.source_id}</span>
                        <span>{item.created_at || ""}</span>
                      </div>
                      {item.title && <p className="mt-1 text-sm font-medium leading-relaxed">{item.title}</p>}
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed">{item.content}</p>
                    </div>
                  ))}
                  {statuses.length > 5 && (
                    <p className="text-center text-xs text-muted-foreground">{t("moreStatuses", String(statuses.length - 5))}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function StatChip({ icon: Icon, count, label }: { icon: LucideIcon; count: number; label: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2">
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-sm font-bold">{count}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function ImportCard({
  icon: Icon,
  label,
  onClick,
  primary,
  active,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  primary?: boolean;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-center text-xs font-medium transition-all active:scale-95 hover:shadow-sm ${
        primary
          ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
          : active
            ? "border-primary bg-primary/10 text-primary"
            : "border-border bg-card hover:bg-muted"
      }`}
    >
      <Icon className="h-5 w-5" />
      <span className="leading-tight">{label}</span>
    </button>
  );
}

function ExportCard({
  target,
  disabled,
  onClick,
}: {
  target: ExportTargetDef;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = target.icon;
  const { t } = useTranslation();
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="group relative flex flex-col items-center gap-1.5 rounded-2xl border bg-card p-3 text-center transition-all hover:border-primary hover:bg-muted/50 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-35 active:scale-95"
    >
      {target.importUrl && (
        <ExternalLink className="absolute right-2 top-2 h-2.5 w-2.5 text-muted-foreground/50 group-hover:text-primary transition-colors" />
      )}
      <Icon className={`h-6 w-6 transition-transform group-hover:scale-110 ${target.iconClass}`} />
      <span className="text-[11px] font-semibold leading-tight">{target.label}</span>
      <span className="text-[9px] leading-tight text-muted-foreground">{t(target.subtitle)}</span>
    </button>
  );
}

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function libraryRowKey(item: CanonicalMedia) {
  const status = item.collection_status === "watchlist" || item.collection_status === "watching"
    ? item.collection_status
    : "completed";
  return `${item.media_type}:${item.source_id}:${status}`;
}
