import assert from "node:assert/strict";
import { HTMLElement, parse } from "node-html-parser";
import { parseDoubanHtml, renderExport } from "../src/lib/local-export";

// parseDoubanHtml runs in the browser; fill the few DOM gaps node-html-parser has.
Object.defineProperty(HTMLElement.prototype, "href", {
  get(this: HTMLElement) { return this.getAttribute("href") || ""; },
});
const tokenList = Object.getPrototypeOf(parse("<i class='a'></i>").querySelector("i")!.classList);
tokenList[Symbol.iterator] = function () { return this.values(); };
Object.assign(globalThis, { DOMParser: class { parseFromString(html: string) { return parse(html); } } });

function book(pub: string, after = "") {
  const html = `<ul><li class="subject-item"><h2><a href="https://book.douban.com/subject/1007305/">红楼梦</a></h2><div class="pub">${pub}</div>${after}</li></ul>`;
  const items = parseDoubanHtml(html, "book");
  assert.equal(items.length, 1);
  return items[0];
}

const readDate = '<span class="rating5-t"></span><span class="date">2024-03-01 读过</span>';

const packed = book("曹雪芹 / 人民文学出版社 / 1996-12", readDate);
assert.deepEqual(packed.external_ids, {}, "adjacent dates must not become an ISBN");
assert.equal(packed.consumed_date, "2024-03-01");
assert.deepEqual(packed.creators, ["曹雪芹"]);
assert.equal(packed.release_date, "1996-12");
assert.equal(packed.year, 1996);
assert.ok(renderExport([packed], "goodreads", "book").content.includes("红楼梦,曹雪芹,5,2024-03-01"));

assert.equal(book("余华 / 作家出版社 / 2012-8-1", readDate).consumed_date, "2024-03-01", "read date wins over publication date");
assert.equal(book("人民文学出版社 / 1996-12").creators, undefined, "a publisher is not an author");

assert.equal(book("刘慈欣 / 重庆出版社 / 2008-1", "<p>ISBN: 978-7-5366-9293-0</p>").external_ids?.isbn, "9787536692930");
assert.equal(book("A / B / 2008", "<p>ISBN 0-8044-2957-X</p>").external_ids?.isbn, "080442957X");
assert.equal(book("A / B / 2008", "<p>9787536692931</p>").external_ids?.isbn, undefined, "bad check digit");

console.log("Douban HTML import tests passed.");
