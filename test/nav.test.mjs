// 后退、前进（src/nav.ts）：历史记录里的每一条 = 一屏。假的历史记录栈，node 直接测。created 2026-12-23 by Claude Fable 5.2
import { describe, it, eq, assert, tick } from "./runner.mjs";
import { createNav, shelfPlace, lecturePlace, samePlace, parseEntry } from "../src/nav.ts";

/** 浏览器历史的替身：一个栈 + 眼前第几条；back / go 像浏览器一样下一拍才落地、落地后叫 popstate。 */
function fakeHistory(initial = [null]) {
  const stack = initial.map((state) => ({ state })); let at = stack.length - 1; let listener = () => {};
  const move = (delta) => setTimeout(() => { const to = at + delta; if (to < 0 || to >= stack.length) return; at = to; listener(); }, 0);
  return {
    get state() { return stack[at].state; },
    pushState(state) { stack.length = at + 1; stack.push({ state: structuredClone(state) }); at++; },
    replaceState(state) { stack[at] = { state: structuredClone(state) }; },
    back() { move(-1); }, go(delta) { move(delta); },
    onPop(f) { listener = f; },
    places: () => stack.map((e) => parseEntry(e.state)?.place ?? null), index: () => at, length: () => stack.length,
    wipeCurrent() { stack[at] = { state: null }; },
  };
}
function setup({ history = fakeHistory(), unavailable = new Set() } = {}) {
  const shown = []; let layer = 0;
  const nav = createNav({
    history, onPop: (f) => history.onPop(f),
    show: async (p) => { if (p.scene === "lecture" && unavailable.has(p.name)) return false; shown.push(p); return true; },
    fallback: (p) => shelfPlace(p.scene === "lecture" ? "dir-of-" + p.name : p.folder),
    dismissLayer: () => { if (layer > 0) { layer--; return true; } return false; },
    newRun: () => "r" + Math.random(),
  });
  return { nav, history, shown, last: () => shown[shown.length - 1] ?? null, openLayer: () => { layer++; }, layers: () => layer, unavailable };
}
const S = shelfPlace(""), SA = shelfPlace("A"), L1 = lecturePlace("A/1.pdf"), L2 = lecturePlace("A/2.pdf");
const settle = async () => { await tick(); await tick(); await tick(); };

describe("nav", () => {
  it("两屏一样不一样", () => {
    assert(samePlace(S, shelfPlace("")) && !samePlace(S, SA) && !samePlace(SA, shelfPlace("A", "trash")) && !samePlace(SA, shelfPlace("A", "files", true)));
    assert(samePlace(L1, lecturePlace("A/1.pdf")) && !samePlace(L1, L2) && !samePlace(L1, SA));
  });
  it("history.state 不是自己写的 = 不认", () => {
    eq(parseEntry(null), null); eq(parseEntry({ foo: 1 }), null); eq(parseEntry({ ls: 1, run: "x", i: 0, place: { scene: "nowhere" } }), null);
    eq(parseEntry({ ls: 1, run: "x", i: 0, place: { scene: "lecture", name: "" } }), null);
    assert(samePlace(parseEntry({ ls: 1, run: "x", i: 2, place: { scene: "shelf", folder: "A", view: "trash" }, under: null }).place, shelfPlace("A", "trash")));
  });
  it("开机直接进上次那一讲：下面垫一条书架，按后退先回书架，前进再回那一讲", async () => {
    const t = setup();
    await t.nav.boot(async () => [SA, L1]);
    eq(t.history.length(), 2); assert(samePlace(t.nav.place(), L1));
    t.history.back(); await settle();
    assert(samePlace(t.nav.place(), SA) && samePlace(t.last(), SA), "后退 → 书架");
    t.history.go(1); await settle();
    assert(samePlace(t.nav.place(), L1) && samePlace(t.last(), L1), "前进 → 那一讲");
  });
  it("开机到书架：只有一条", async () => {
    const t = setup(); await t.nav.boot(async () => [S]);
    eq(t.history.length(), 1); assert(samePlace(t.nav.place(), S));
  });
  it("书架钮（leave）：下面那一条是书架 = 等于按后退，不多加条", async () => {
    const t = setup(); await t.nav.boot(async () => [SA, L1]);
    t.nav.leave(shelfPlace("A"), (under) => under.scene === "shelf"); await settle();
    eq(t.history.length(), 2); eq(t.history.index(), 0); assert(samePlace(t.last(), SA));
  });
  it("leave：下面那一条不是要去的地方 = 多一条，再摆过去", async () => {
    const t = setup(); await t.nav.boot(async () => [S]);
    t.nav.leave(SA); await settle();
    eq(t.history.length(), 2); eq(t.history.index(), 1); assert(samePlace(t.last(), SA) && samePlace(t.nav.place(), SA));
  });
  it("往里进（enter）多一条；和眼前一样的不加；后退一层一层回来", async () => {
    const t = setup(); await t.nav.boot(async () => [S]);
    t.nav.enter(SA); t.nav.enter(SA); t.nav.enter(L1);
    eq(t.history.length(), 3);
    t.history.back(); await settle(); assert(samePlace(t.last(), SA));
    t.history.back(); await settle(); assert(samePlace(t.last(), S));
  });
  it("回收站：进 = 多一条；两个页签之间换（amend）不加；「回到书架」= 后退", async () => {
    const t = setup(); await t.nav.boot(async () => [SA]);
    t.nav.enter(shelfPlace("A", "trash")); t.nav.amend(shelfPlace("A", "backup"));
    eq(t.history.length(), 2); assert(samePlace(t.nav.place(), shelfPlace("A", "backup")));
    t.nav.leave(SA); await settle();
    eq(t.history.length(), 2); eq(t.history.index(), 0); assert(samePlace(t.last(), SA));
  });
  it("刷新：眼前这一条是自己写的 = 回到那一屏，不重铺；「回去」照样等于后退", async () => {
    const t = setup(); await t.nav.boot(async () => [SA, L1]);
    const t2 = setup({ history: t.history });   // 同一个历史，新的一次开机
    let freshCalled = false;
    await t2.nav.boot(async () => { freshCalled = true; return [S]; });
    assert(!freshCalled && samePlace(t2.last(), L1) && t2.history.length() === 2);
    t2.nav.leave(SA, (under) => under.scene === "shelf"); await settle();
    eq(t2.history.index(), 0); assert(samePlace(t2.last(), SA));
  });
  it("前进到一讲、那一讲没了：这一条改写成书架", async () => {
    const t = setup(); await t.nav.boot(async () => [SA, L1]);
    t.history.back(); await settle();
    t.unavailable.add("A/1.pdf");
    t.history.go(1); await settle();
    assert(samePlace(t.nav.place(), shelfPlace("dir-of-A/1.pdf")) && samePlace(t.last(), shelfPlace("dir-of-A/1.pdf")));
    assert(samePlace(t.history.places()[1], shelfPlace("dir-of-A/1.pdf")), "历史里那一条也改了");
  });
  it("浮着的东西开着时按后退：只收那一层，屏不换，历史回到原来那一条", async () => {
    const t = setup(); await t.nav.boot(async () => [SA, L1]);
    const before = t.shown.length;
    t.openLayer(); t.history.back(); await settle();
    eq(t.layers(), 0); eq(t.history.index(), 1); eq(t.shown.length, before); assert(samePlace(t.nav.place(), L1));
    t.history.back(); await settle();
    eq(t.history.index(), 0); assert(samePlace(t.last(), SA), "再按一次才回书架");
  });
  it("「回去」的钮自己按的那一下后退，不当成收浮层", async () => {
    const t = setup(); await t.nav.boot(async () => [SA, L1]);
    t.openLayer(); t.nav.leave(SA); await settle();
    eq(t.history.index(), 0); eq(t.layers(), 1); assert(samePlace(t.last(), SA));
  });
  it("眼前这一条的 state 被别人清掉：restamp 写回去，后退再前进照样回得来", async () => {
    const t = setup(); await t.nav.boot(async () => [SA, L1]);
    t.history.wipeCurrent(); t.nav.restamp();
    t.history.back(); await settle(); t.history.go(1); await settle();
    assert(samePlace(t.last(), L1));
  });
  it("改名：眼前这一条换名字，条数不变", async () => {
    const t = setup(); await t.nav.boot(async () => [SA, L1]);
    t.nav.amend(L2);
    eq(t.history.length(), 2); assert(samePlace(t.history.places()[1], L2));
  });
});

// 结构守卫：往浏览器历史里写东西的只有 src/nav.ts；app.ts 里 ?reset 那一处只改网址、state 原样带着。
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
describe("nav 守卫", () => {
  it("src 里除了 nav.ts 不直接写浏览器历史（app.ts 那一处 replaceState 带着原来的 state）", () => {
    const SRC = fileURLToPath(new URL("../src", import.meta.url));
    const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") ? [p] : []; });
    const bad = [];
    for (const f of walk(SRC)) {
      if (f.endsWith("/nav.ts")) continue;
      readFileSync(f, "utf8").split("\n").forEach((line, n) => {
        if (!/\b(pushState|replaceState)\s*\(|history\.(back|go|forward)\s*\(/.test(line)) return;
        if (f.endsWith("/app.ts") && /history\.replaceState\(history\.state,/.test(line) && !/pushState/.test(line)) return;
        bad.push(`${f.slice(SRC.length + 1)}:${n + 1}`);
      });
    }
    eq(bad.join(", "), "");
  });
});
