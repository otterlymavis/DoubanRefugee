"use client";

import { createContext, createElement, useContext, useEffect, useState, ReactNode } from "react";

type Language = "en" | "zh";

export const translations = {
  en: {
    appTitle: "DoubanRefugee",
    readyUpload: "Ready. Upload JSON from the extension to get started.",
    films: "films",
    books: "books",
    music: "music",
    itemsCount: "$1 items",
    enrichMissing: "Enrich $1",
    clearLibrary: "Clear library",
    step1Import: "1 — Import",
    scrapeDouban: "Scrape from Douban",
    scrapeDoubanDesc: "Enter a user ID and we fetch their history automatically",
    doubanUserId: "Douban User ID",
    userIdHint: "Find your ID in your Douban profile URL: douban.com/people/your-id/",
    mediaType: "Media type",
    movie: "Movies",
    book: "Books",
    include: "Include",
    watched: "✓ Watched",
    wishlist: "🔖 Wishlist",
    sessionCookie: "Session Cookie",
    cookieRequired: "(required for books & music)",
    cookiePlaceholder: "Paste your Douban cookie string here…",
    howToCookie: "How to get your cookie ›",
    step1: "Open Chrome and sign in to douban.com",
    step2: "Press F12 to open DevTools",
    step3: "Click the Network tab, then reload the page",
    step4: "Click any request to douban.com in the list",
    step5: "Under Request Headers, find the Cookie row",
    step6: "Copy the entire value and paste it above",
    startScraping: "Start Scraping",
    scraping: "Scraping…",
    uploadJson: "Upload JSON",
    tryDemo: "Try Demo",
    pasteJson: "Paste JSON",
    pasteHtml: "pasted HTML",
    importJson: "Import JSON",
    importHtml: "Import HTML",
    step2Export: "2 — Export to",
    ratingsOnly: "⭐ Ratings only",
    ratingsReviews: "⭐📝 Ratings + Reviews",
    importDataFirst: "Import data first to unlock exports",
    tableTitle: "Title",
    tableType: "Type",
    tableYear: "Year",
    tableRating: "Rating",
    tableStatus: "Status",
    tableDate: "Date",
    statusBackup: "Account Backup",
    importStatusLabel: "Import",
    json: "JSON",
    moreStatuses: "+$1 more entries",
    noItemsImported: "No items found in $1.",
    importedItems: "Imported $1 item(s) from $2. Library: $3.",
    importedStatuses: "Imported $1 account entry/entries. Total: $2.",
    downloadedFile: "Downloaded $1.",
    openingImportPage: "Downloaded $1 — opening $2 import page…",
    enterUserIdFirst: "Enter a Douban user ID first.",
    selectOneWatchedWishlist: "Select at least one of Watched or Wishlist.",
    allItemsHaveTitles: "All items already have original titles or IDs.",
    libraryCleared: "Library cleared.",
    statusCleared: "Account backup cleared.",
    enrichedItems: "Enriched $1/$2 items.",
    saveFailed: "Could not save in this browser: $1. Download a backup before closing the tab.",
    mediaMerged: "Media library: $1 → $2",
    accountMerged: "Account backup: $1 → $2",
    skipped: "Skipped: $1",
    enrichProgress: "Fetching $1/$2 — $3",
    enrichFailures: "$1 failed: $2",
    enrichHint: "$1 items are missing an original title or ID — click to fetch from Douban",
    confirmClearLibrary: "Delete all $1 items from this browser? This cannot be undone.",
    confirmClearStatuses: "Delete all $1 account entries from this browser? This cannot be undone.",
    demoData: "demo data",
    pastedJson: "pasted JSON",
    starting: "Starting…",
    rangeCapped: "Range capped at $1 pages per section.",
    scrapingPage: "Scraping $1… ($2 so far)",
    backedUp: "Backed up $1 account entries from $2 section(s).",
    pageErrors: "$1 page error(s).",
    stoppedRepeated: "Stopped $1: Douban returned a repeated next page.",
    stoppedLimit: "Stopped $1 after $2 pages.",
    notionDone: "Notion sync done — $1 created, $2 updated, $3 failed.",
    section_status: "Statuses",
    section_diary: "Diaries",
    section_review: "Reviews",
    section_post: "Posts",
    section_reply: "Replies",
    section_album: "Albums",
    section_doulist: "Doulists",
    section_profile: "Profile",
    section_relationship: "Follows",
    section_event: "Events",
    pagesCount: "$1 page(s)",
    target_watched: "watched",
    target_watchlist: "want to see",
    target_books: "books",
    target_music: "music",
    target_movies: "movies",
    target_notion: "Sync",
    target_backup: "JSON",
    all: "All",
    musicLabel: "Music",
    htmlPlaceholder: "Paste Douban page HTML here",
    uploadHtmlFile: "Upload HTML file ($1)",
    notionSync: "Notion API Sync",
    notionToken: "Integration Token",
    notionHowTo: "How to create a Notion integration ›",
    notionStep1: "Go to notion.so/my-integrations and click New integration",
    notionStep2: "Name it (e.g. \"DoubanRefugee\"), select your workspace, click Submit",
    notionStep3: "Copy the Internal Integration Token",
    notionStep4: "In your Notion database page, click ⋯ → Connect to → your integration",
    notionDb: "Database ID or URL",
    notionDbHint: "Open your Notion database, copy the URL — the ID is the 32-char hex string in it.",
    notionProps: "Required database properties ›",
    notionPropsHint: "Your Notion database must have these properties with these exact names:",
    notionConnected: "Connected to",
    moreErrors: "+$1 more error(s).",
    notionTest: "Test Connection",
    notionSyncing: "Syncing $1 items…",
    notionSyncNow: "Sync Library",
    notionRate: "Syncing at ~3 items/sec to respect Notion rate limits. Don't close this tab.",
    noItemsOfType: "No items of this type yet",
    status_completed: "Completed",
    status_watchlist: "Wishlist",
    status_watching: "In progress",
    accountSections: "Account sections",
    wholeAccount: "Whole account",
    pageFrom: "From page",
    pageTo: "To page",
    backingUp: "Backing up…",
    backupSelected: "Back Up Selected Account Data",
    privateCookie: "Session cookie for private posts"
  },
  zh: {
    appTitle: "DoubanRefugee (豆瓣难民)",
    readyUpload: "准备就绪。请从浏览器扩展中上传 JSON 开始。",
    films: "电影",
    books: "图书",
    music: "音乐",
    itemsCount: "$1 条记录",
    enrichMissing: "补全 $1 项",
    clearLibrary: "清空数据",
    step1Import: "第一步 — 导入数据",
    scrapeDouban: "从豆瓣直接抓取",
    scrapeDoubanDesc: "输入豆瓣用户 ID，我们将自动抓取您的记录",
    doubanUserId: "豆瓣用户 ID",
    userIdHint: "在您的豆瓣个人主页 URL 中找到 ID：douban.com/people/your-id/",
    mediaType: "媒体类型",
    movie: "电影",
    book: "图书",
    include: "包含内容",
    watched: "✓ 看过",
    wishlist: "🔖 想看",
    sessionCookie: "Session Cookie",
    cookieRequired: "(抓取图书和音乐必需)",
    cookiePlaceholder: "请粘贴您的豆瓣 Cookie 字符串…",
    howToCookie: "如何获取 Cookie ›",
    step1: "打开 Chrome 浏览器并登录 douban.com",
    step2: "按 F12 打开开发者工具 (DevTools)",
    step3: "点击 Network (网络) 标签，然后刷新页面",
    step4: "在列表中点击任何发送到 douban.com 的请求",
    step5: "在 Request Headers (请求标头) 下找到 Cookie 行",
    step6: "复制整行内容并粘贴到上面的输入框中",
    startScraping: "开始抓取",
    scraping: "抓取中…",
    uploadJson: "上传 JSON",
    tryDemo: "体验 Demo",
    pasteJson: "粘贴 JSON",
    pasteHtml: "粘贴的 HTML",
    importJson: "导入 JSON",
    importHtml: "导入 HTML",
    step2Export: "第二步 — 导出到",
    ratingsOnly: "⭐ 仅评分",
    ratingsReviews: "⭐📝 评分与短评",
    importDataFirst: "请先导入数据以解锁导出功能",
    tableTitle: "标题",
    tableType: "类型",
    tableYear: "年份",
    tableRating: "评分",
    tableStatus: "状态",
    tableDate: "日期",
    statusBackup: "账号备份",
    importStatusLabel: "导入",
    json: "JSON",
    moreStatuses: "还有 $1 条账号记录",
    noItemsImported: "在 $1 中没有找到记录。",
    importedItems: "已从 $2 导入 $1 条记录。总数: $3。",
    importedStatuses: "已导入 $1 条账号记录。总数: $2。",
    downloadedFile: "已下载 $1。",
    openingImportPage: "已下载 $1 — 正在打开 $2 导入页面…",
    enterUserIdFirst: "请先输入豆瓣用户 ID。",
    selectOneWatchedWishlist: "请至少选择“看过”或“想看”。",
    allItemsHaveTitles: "所有条目都已包含原名或编号。",
    libraryCleared: "数据已清空。",
    statusCleared: "账号备份已清空。",
    enrichedItems: "已补全 $1/$2 条记录。",
    saveFailed: "无法保存到此浏览器：$1。关闭标签页前请先下载备份。",
    mediaMerged: "媒体库：$1 → $2",
    accountMerged: "账号备份：$1 → $2",
    skipped: "已跳过：$1",
    enrichProgress: "正在获取 $1/$2 — $3",
    enrichFailures: "$1 项失败：$2",
    enrichHint: "$1 条记录缺少原名或编号 — 点击从豆瓣获取",
    confirmClearLibrary: "确定要从此浏览器删除全部 $1 条记录吗？此操作无法撤销。",
    confirmClearStatuses: "确定要从此浏览器删除全部 $1 条账号记录吗？此操作无法撤销。",
    demoData: "示例数据",
    pastedJson: "粘贴的 JSON",
    starting: "正在开始…",
    rangeCapped: "每个栏目最多抓取 $1 页。",
    scrapingPage: "正在抓取 $1…（已获取 $2 条）",
    backedUp: "已从 $2 个栏目备份 $1 条账号记录。",
    pageErrors: "$1 个页面出错。",
    stoppedRepeated: "已停止 $1：豆瓣返回了重复的下一页。",
    stoppedLimit: "$1 已抓取 $2 页，停止。",
    notionDone: "Notion 同步完成 — 新建 $1，更新 $2，失败 $3。",
    section_status: "广播",
    section_diary: "日记",
    section_review: "评论",
    section_post: "帖子",
    section_reply: "回复",
    section_album: "相册",
    section_doulist: "豆列",
    section_profile: "个人资料",
    section_relationship: "关注",
    section_event: "活动",
    pagesCount: "$1 页",
    target_watched: "看过",
    target_watchlist: "想看",
    target_books: "图书",
    target_music: "音乐",
    target_movies: "电影",
    target_notion: "同步",
    target_backup: "JSON",
    all: "全部",
    musicLabel: "音乐",
    htmlPlaceholder: "在此粘贴豆瓣页面的 HTML",
    uploadHtmlFile: "上传 HTML 文件（$1）",
    notionSync: "Notion API 同步",
    notionToken: "集成令牌 (Integration Token)",
    notionHowTo: "如何创建 Notion 集成 ›",
    notionStep1: "打开 notion.so/my-integrations，点击 New integration",
    notionStep2: "填写名称（如 \"DoubanRefugee\"），选择工作区，点击 Submit",
    notionStep3: "复制 Internal Integration Token",
    notionStep4: "在 Notion 数据库页面点击 ⋯ → Connect to → 您的集成",
    notionDb: "数据库 ID 或链接",
    notionDbHint: "打开 Notion 数据库并复制链接 — ID 是其中 32 位的十六进制字符串。",
    notionProps: "数据库必需的属性 ›",
    notionPropsHint: "Notion 数据库必须包含以下属性，名称需完全一致：",
    notionConnected: "已连接到",
    moreErrors: "另有 $1 个错误。",
    notionTest: "测试连接",
    notionSyncing: "正在同步 $1 条记录…",
    notionSyncNow: "同步媒体库",
    notionRate: "为遵守 Notion 频率限制，每秒约同步 3 条。请勿关闭此标签页。",
    noItemsOfType: "暂无此类型的记录",
    status_completed: "已完成",
    status_watchlist: "想看",
    status_watching: "进行中",
    accountSections: "账号栏目",
    wholeAccount: "整个账号",
    pageFrom: "起始页",
    pageTo: "结束页",
    backingUp: "备份中…",
    backupSelected: "备份所选账号数据",
    privateCookie: "用于私密内容的 Session Cookie"
  }
};

export type TransKey = keyof typeof translations.en;

interface I18nContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: TransKey, ...args: string[]) => string;
}

const I18nContext = createContext<I18nContextType>({
  lang: "en",
  setLang: () => {},
  t: (key) => translations.en[key]
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const saved = localStorage.getItem("douban_refugee_lang");
      if (saved === "zh" || saved === "en") {
        setLangState(saved);
      } else if (navigator.language.startsWith("zh")) {
        setLangState("zh");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);

  const setLang = (l: Language) => {
    setLangState(l);
    localStorage.setItem("douban_refugee_lang", l);
  };

  const t = (key: TransKey, ...args: string[]) => {
    let text = translations[lang][key] || translations.en[key];
    args.forEach((arg, i) => {
      text = text.replace(`$${i + 1}`, () => arg);
    });
    return text;
  };

  return createElement(I18nContext.Provider, { value: { lang, setLang, t } }, children);
}

export function useTranslation() {
  return useContext(I18nContext);
}
