// 「读到哪里」一条记录的读和写（src/position-entry.ts）。created 2026-12-09 by Claude Fable 5.2
import { describe, it, eq } from "./runner.mjs";
import { inspectEntry, composeEntry } from "../src/position-entry.ts";
describe("position-entry", () => {
  it("写出来的一条：版本拍 + 页 + 句 + 时刻，写的就是它的意思", () => {
    eq(JSON.stringify(composeEntry({}, { page: 3, line: 12, readAt: 1700000000000 })), JSON.stringify({ version: 1, minor: 0, patch: 0, page: 3, line: 12, readAt: 1700000000000 }));
  });
  it("读回来一样", () => { const r = inspectEntry(composeEntry({}, { page: 3, line: -1, readAt: 5 })); eq(r.kind, "ok"); eq(JSON.stringify(r.pos), JSON.stringify({ page: 3, line: -1, readAt: 5 })); });
  it("不认识的键原样带回；已知键以这次写的为准", () => {
    const r = inspectEntry({ version: 1, minor: 4, patch: 0, page: 1, line: 0, readAt: 1, zoom: 2, note: { a: 1 } });
    eq(r.kind, "ok"); eq(JSON.stringify(r.extra), JSON.stringify({ zoom: 2, note: { a: 1 } }));
    const back = composeEntry(r.extra, { page: 2, line: 5, readAt: 9 });
    eq(back.zoom, 2); eq(back.page, 2); eq(back.minor, 0);
  });
  it("更新的大版本写的条目：不读", () => { eq(inspectEntry({ version: 2, page: 0, line: 0, readAt: 1 }).kind, "too-new"); });
  it("不是这个形状的东西：当没有，不猜", () => {
    for (const bad of [null, 5, "x", [], {}, { page: -1, line: 0 }, { page: 1.5, line: 0 }, { page: 1, line: -2 }, { page: "1" }]) eq(inspectEntry(bad).kind, "none", JSON.stringify(bad));
  });
});
