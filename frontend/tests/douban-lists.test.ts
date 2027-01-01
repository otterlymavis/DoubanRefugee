import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { HTMLElement, parse } from "node-html-parser";
import { scrapeDoubanPage } from "../src/lib/douban-scraper";
import { type CanonicalMedia, renderExport } from "../src/lib/local-export";

// The same list pages go through the web scraper and the extension's content script.
Object.defineProperty(HTMLElement.prototype, "href", {
  get(this: HTMLElement) { return this.getAttribute("href") || ""; },
});
const tokenList = Object.getPrototypeOf(parse("<i class='a'></i>").querySelector("i")!.classList);
tokenList[Symbol.iterator] = function () { return this.values(); };

const extensionSource = readFileSync(new URL("../../extension/content.js", import.meta.url), "utf8");

type Listener = (message: object, sender: object, respond: (value: { ok: boolean; error?: string; items: CanonicalMedia[] }) => void) => void;

async function viaExtension(html: string, url: string, mediaType: string) {
  let listener: Listener | undefined;
  const window = { location: { href: url } };
  const chrome = { runtime: { onMessage: { addListener(fn: Listener) { listener = fn; } } } };
  runInNewContext(extensionSource, { window, document: parse(html), chrome, URL, console });
  const result = await new Promise<Parameters<Parameters<Listener>[2]>[0]>((resolve) => {
    listener!({ type: "DOUBAN_REFUGEE_EXTRACT", mediaType }, {}, resolve);
  });
  assert.ok(result.ok, result.error);
  return JSON.parse(JSON.stringify(result.items)) as CanonicalMedia[];
}

async function viaScraper(html: string, url: string) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(html, { status: 200 });
  try { return (await scrapeDoubanPage(url)).items; }
  finally { globalThis.fetch = originalFetch; }
}

const book = (id: string, title: string, pub: string) =>
  `<li class="subject-item"><div class="info"><h2><a href="https://book.douban.com/subject/${id}/">${title}</a></h2><div class="pub">${pub}</div><span class="rating5-t"></span><span class="date">2024-03-01 读过</span></div></li>`;
const booksHtml = `<html><body><ul>${book("1007305", "红楼梦", "曹雪芹 / 人民文学出版社 / 1996-12")}${book("2", "词典", "商务印书馆 / 2012-8")}</ul></body></html>`;
const musicHtml = `<html><body><div class="item"><div class="info"><ul><li class="title"><a href="https://music.douban.com/subject/1394653/">OK Computer</a></li><li class="intro">Radiohead / 1997-05-21 / Audio CD</li><li><span class="rating5-t"></span><span class="date">2024-03-09</span></li></ul></div></div></body></html>`;

async function main() {
  const booksUrl = "https://book.douban.com/people/example/collect?start=0";
  const musicUrl = "https://music.douban.com/people/example/collect?start=0";
  const sources = {
    scraper: [await viaScraper(booksHtml, booksUrl), await viaScraper(musicHtml, musicUrl)],
    extension: [await viaExtension(booksHtml, booksUrl, "book"), await viaExtension(musicHtml, musicUrl, "music")],
  };

  for (const [name, [books, music]] of Object.entries(sources)) {
    assert.equal(books.length, 2, name);
    assert.deepEqual(books[0].creators, ["曹雪芹"], name);
    assert.equal(books[0].release_date, "1996-12", name);
    assert.equal(books[0].year, 1996, name);
    assert.equal(books[0].consumed_date, "2024-03-01", name);
    assert.equal(books[0].external_ids?.isbn, undefined, `${name}: adjacent dates must not become an ISBN`);
    assert.equal(books[1].creators, undefined, `${name}: a publisher is not an author`);
    assert.ok(renderExport(books, "goodreads", "book").content.includes("红楼梦,曹雪芹,5,2024-03-01"), name);
    assert.deepEqual(music[0].creators, ["Radiohead"], name);
    assert.equal(music[0].release_date, "1997-05-21", name);
  }

  const subjectHtml = '<html><body><h1><span property="v:itemreviewed">三体</span></h1><div id="info"><span>作者:</span> 刘慈欣<br>\n<span>出版年:</span> 2008-1<br>\n<span>ISBN:</span> 9787536692930<br></div></body></html>';
  const [subject] = await viaExtension(subjectHtml, "https://book.douban.com/subject/2567698/", "book");
  assert.equal(subject.external_ids?.isbn, "9787536692930");

  console.log("Douban list tests passed for the scraper and the extension.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
