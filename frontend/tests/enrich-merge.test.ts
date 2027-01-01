import assert from "node:assert/strict";
import { enrichSubject, scrapeDoubanPage } from "../src/lib/douban-scraper";
import { translations } from "../src/lib/i18n";
import * as web from "../src/lib/local-export";

type Library = Pick<typeof web, "mergeItems" | "parseJsonItems" | "renderExport">;

async function withResponse<T>(response: Response, run: () => Promise<T>) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => response;
  try { return await run(); }
  finally { globalThis.fetch = originalFetch; }
}

const item = (overrides: Partial<web.CanonicalMedia>): web.CanonicalMedia => ({
  media_type: "movie",
  source_platform: "douban",
  source_id: "1",
  collection_status: "completed",
  titles: {},
  ...overrides,
});

function checkLibrary(name: string, { mergeItems, parseJsonItems, renderExport }: Library) {
  const titles = (zh: string, media_type: web.MediaType = "movie") =>
    parseJsonItems(JSON.stringify([item({ media_type, titles: { zh } })]))[0].titles;

  assert.deepEqual(titles("肖申克的救赎 / The Shawshank Redemption / 月黑高飞(港)"), { zh: "肖申克的救赎", en: "The Shawshank Redemption" }, name);
  assert.deepEqual(titles("千与千寻 / 千と千尋の神隠し / 神隐少女(台) / Spirited Away"), { zh: "千与千寻", en: "Spirited Away", original: "千と千尋の神隠し" }, name);
  assert.deepEqual(titles("某电影 / 另一个名字(港)"), { zh: "某电影" }, `${name}: a regional alias is not the original title`);
  assert.deepEqual(titles("霸王别姬"), { zh: "霸王别姬" }, name);
  assert.deepEqual(titles("甲 / 乙", "book"), { zh: "甲 / 乙" }, `${name}: only movie lists join titles`);

  const enriched = item({ media_type: "book", titles: { zh: "三体", en: "Three Body" }, external_ids: { isbn: "9787536692930" } });
  const rescraped = item({ media_type: "book", titles: { zh: "三体" }, rating: { value: 4, scale: 5 }, external_ids: {} });
  const [merged] = mergeItems([enriched], [rescraped]);
  assert.equal(merged.titles.en, "Three Body", `${name}: a re-import keeps enriched titles`);
  assert.equal(merged.external_ids?.isbn, "9787536692930", `${name}: a re-import keeps enriched IDs`);
  assert.equal(merged.rating?.value, 4, `${name}: a re-import updates the rating`);

  const [cleaned] = mergeItems([{ ...enriched, external_ids: { isbn: "1996122024" } }], [rescraped]);
  assert.equal(cleaned.external_ids?.isbn, undefined, `${name}: a re-import drops an ISBN built from dates`);

  assert.ok(renderExport([merged], "goodreads", "book").content.endsWith(",9787536692930"), name);
  const movie = item({ titles: { en: "X" }, external_ids: { imdb: "tt0111161" } });
  assert.ok(renderExport([movie], "letterboxd", "movie").content.endsWith(",tt0111161"), name);
  assert.ok(renderExport([{ ...movie, collection_status: "watchlist" }], "letterboxd-watchlist", "movie").content.endsWith(",tt0111161"), name);
}

async function main() {
  checkLibrary("web", web);
  // The path is a variable so the web type check does not pull in the mobile project.
  const mobilePath = "../../mobile/src/local-export.ts";
  checkLibrary("mobile", await import(mobilePath) as Library);

  const page = (html: string) => new Response(`<html>${html}</html>`, { status: 200 });
  const book = await withResponse(
    page('<div id="info"><span class="pl">原作名:</span> The Kite Runner<br/>\n<span class="pl">ISBN:</span> 9787208061644<br/>\n</div>'),
    () => enrichSubject("1", "book"),
  );
  assert.equal(book.englishTitle, "The Kite Runner");
  assert.equal(book.isbn, "9787208061644");

  const movie = await withResponse(
    page('<title>\n 千与千寻 (豆瓣)\n</title><h1><span property="v:itemreviewed">千与千寻 千と千尋の神隠し</span> <span class="year">(2001)</span></h1><div id="info"><span>又名:</span> 神隐少女(台) / Spirited Away<br>\n<span>IMDb:</span> tt0245429<br></div>'),
    () => enrichSubject("1", "movie"),
  );
  assert.deepEqual(
    { en: movie.englishTitle, original: movie.originalTitle, imdb: movie.imdbId, year: movie.year },
    { en: "Spirited Away", original: "千と千尋の神隠し", imdb: "tt0245429", year: 2001 },
  );

  const music = await withResponse(
    page('<div id="info"><span class="pl">条形码:</span>&nbsp;0724385522925<br/>\n</div>'),
    () => enrichSubject("1", "music"),
  );
  assert.equal(music.barcode, "0724385522925");

  const redirect = (location: string) => new Response(null, { status: 302, headers: { location } });
  const listUrl = "https://movie.douban.com/people/example/collect";
  await assert.rejects(withResponse(redirect("https://sec.douban.com/c?r=x"), () => scrapeDoubanPage(listUrl)), /browser check/);
  await assert.rejects(withResponse(redirect("https://accounts.douban.com/passport/login"), () => scrapeDoubanPage(listUrl)), /requires login/);
  await assert.rejects(withResponse(redirect("https://example.com/"), () => scrapeDoubanPage(listUrl)), /Only supported Douban/);

  const slots = (text: string) => (text.match(/\$\d/g) || []).sort();
  assert.deepEqual(Object.keys(translations.zh).sort(), Object.keys(translations.en).sort());
  for (const [key, text] of Object.entries(translations.en)) {
    assert.deepEqual(slots(translations.zh[key as keyof typeof translations.zh]), slots(text), `placeholders differ: ${key}`);
  }

  console.log("Enrich, merge, and translation tests passed.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
