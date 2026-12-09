// 网页标题 = 只是 app 自己的名字（家族规矩，user 2026-10-14）：<title> 不加别的；src 里不改 document.title。created 2026-12-09 by Claude Fable 5.2
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it, eq, assert } from "./runner.mjs";
function* walk(dir) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) yield* walk(p); else if (/\.ts$/.test(f)) yield p; } }
describe("page-title", () => {
  it("index.html 的 <title> 就是 Lecture Slop", () => { eq(readFileSync("index.html", "utf8").match(/<title[^>]*>([^<]*)<\/title>/)?.[1], "Lecture Slop"); });
  it("src 里没有地方改 document.title", () => {
    const hits = [];
    for (const p of walk("src")) readFileSync(p, "utf8").split("\n").forEach((l, i) => { if (!/^\s*\/\//.test(l) && /document\.title\s*=/.test(l)) hits.push(`${p}:${i + 1}`); });
    assert(hits.length === 0, hits.join("\n"));
  });
});
