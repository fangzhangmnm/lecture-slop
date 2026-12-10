// 白板停靠窗的无头冒烟（白板工单第 5 件）：静态起服 → chromium 无头 → 上传一份三页的普通 PDF → 开白板 →
//   竖屏摆法、画一笔、撤销重做、加一张翻张、文字框的最大尺寸按白板算、「笔正在写」时讲义不认触摸、横屏摆法、拖分界条、换一讲再回来白板还在。
//   截图在 out/（不进 git）。真的笔、手掌、多指手势无头测不了。用法：先 build，再 node test/board-smoke.mjs。
// created 2026-12-10 by Claude Opus 5.5（起服和 playwright 的借法抄 test/boot-smoke.mjs）
import { createRequire } from "node:module";
import http from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

// playwright 借 WeebPaint 的（仓在家族根下；在 .claude/worktrees/ 里跑时多上三层）
let chromium;
for (const up of ["../../", "../../../../../"]) {
  try { ({ chromium } = createRequire(new URL(up + "20260524 WeebPaint/package.json", import.meta.url))("playwright")); break; } catch { /* 下一个 */ }
}
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "out");
await mkdir(OUT, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const srv = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { "Content-Type": MIME[extname(p)] ?? "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${srv.address().port}/`;

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : "  " + detail}`); };
const browser = await chromium.launch();
const errors = [];
const waitFor = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 20000 });
const rect = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; }, sel);
// 笔和多指走浏览器调试口合成（无头里没有真的笔；合成出来的是浏览器自己的指针事件，setPointerCapture 认）
let cdp;
const pen = (type, x, y) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen", force: type === "mouseReleased" ? 0 : 0.5 });
const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })) });
async function stroke(page, x0, y0, x1, y1, pointerType = "mouse") {
  if (pointerType === "mouse") { await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); await page.mouse.up(); return; }
  await pen("mousePressed", x0, y0);
  for (let i = 1; i <= 8; i++) await pen("mouseMoved", x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8);
  await pen("mouseReleased", x1, y1);
}

try {
  const pdf = async (name, words) => {
    const p = await browser.newPage();
    await p.setContent(`<style>@page{size:900px 600px;margin:0}body{margin:0}div{height:600px;font:80px sans-serif;display:flex;align-items:center;justify-content:center;break-after:page}div:last-child{break-after:auto}</style>${words.map((w) => `<div>${w}</div>`).join("")}`);
    const path = join(OUT, name); await writeFile(path, await p.pdf({ width: "900px", height: "600px", printBackground: true })); await p.close(); return path;
  };
  const plainA = await pdf("board-a.pdf", ["one", "two", "three"]);
  const plainB = await pdf("board-b.pdf", ["alpha", "beta"]);

  const ctx = await browser.newContext({ viewport: { width: 744, height: 1133 }, hasTouch: true });   // iPad mini 竖屏
  const page = await ctx.newPage();
  cdp = await ctx.newCDPSession(page);
  page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push("console.error: " + m.text()); });
  await page.goto(base);
  await waitFor(page, () => !!window.__ls);
  await waitFor(page, () => !document.getElementById("galleryFull").classList.contains("hidden"));
  await page.setInputFiles("#uploadInput", plainA);
  await waitFor(page, () => window.__ls.current() === "board-a.pdf" && document.querySelectorAll("#strip canvas").length === 3);
  await page.waitForTimeout(400);

  check("关着：没有白板，讲义占满", await page.evaluate(() => document.getElementById("board").classList.contains("hidden") && document.getElementById("vn").getBoundingClientRect().height === innerHeight));
  await page.click("#boardBtn");
  await page.waitForTimeout(300);
  const vn = await rect(page, "#vn"), bd = await rect(page, "#board"), slide = await rect(page, "#strip canvas");
  check("竖屏：白板在讲义下面，两块接上、铺满", Math.abs(vn.b - bd.y) < 1 && Math.abs(bd.b - 1133) < 1 && bd.h > 1133 * 0.3, JSON.stringify({ vn, bd }));
  check("竖屏：slide 放在讲义那一块里面", slide.b <= vn.b + 1 && slide.w <= 744, JSON.stringify(slide));
  check("开关钮亮着", (await page.getAttribute("#boardBtn", "aria-pressed")) === "true");

  // 画一笔（鼠标）
  const host = await rect(page, ".board-host");
  await stroke(page, host.x + 60, host.y + 80, host.x + 260, host.y + 160);
  check("画了一笔：撤销亮了", await page.evaluate(() => !document.querySelector('#board [data-act="undo"]').disabled));
  await page.click('#board [data-act="undo"]');
  check("撤销后：重做亮了、撤销灭了", await page.evaluate(() => !document.querySelector('#board [data-act="redo"]').disabled && document.querySelector('#board [data-act="undo"]').disabled));
  await page.click('#board [data-act="redo"]');
  await page.screenshot({ path: join(OUT, "board-portrait.png") });

  // 加一张、翻张
  await page.click('#board [data-act="add"]');
  check("加一张：2/2", (await page.textContent("#board .board-page")) === "2/2");
  await page.click('#board [data-act="prev"]');
  check("翻回去：1/2", (await page.textContent("#board .board-page")) === "1/2");

  // 文字框：最大尺寸按白板那一块算
  await page.click('#board [data-act="text"]');
  await stroke(page, host.x + 40, host.y + 40, host.x + 200, host.y + 90);
  await page.waitForTimeout(100);
  const ed = await page.evaluate(() => { const e = document.querySelector("#board .wb-text-editor"); const cs = getComputedStyle(e); return { mw: parseFloat(cs.maxWidth), mh: parseFloat(cs.maxHeight), visible: !e.closest(".wb-text-editor-wrap").hidden }; });
  const root = await rect(page, "#board .wb-root");
  check("文字框：最大宽高 = 白板那一块的 80% / 70%", ed.visible && Math.abs(ed.mw - Math.round(root.w * 0.8)) <= 1 && Math.abs(ed.mh - Math.round(root.h * 0.7)) <= 1, JSON.stringify({ ed, root }));
  await page.keyboard.type("x = $\\frac{1}{2}$");
  const before = await page.evaluate(() => window.__ls.place());
  await page.keyboard.press(" ");
  await page.keyboard.press("Backspace");
  check("在文字框里打空格、退格：讲义不翻句", JSON.stringify(await page.evaluate(() => window.__ls.place())) === JSON.stringify(before));
  await page.keyboard.press("Enter");
  await page.click('#board [data-act="pen"]');

  // 笔正在写：讲义不认触摸
  const st = await rect(page, "#stage");
  const placeAt = async () => (await page.evaluate(() => window.__ls.place())).page;
  const p0 = await placeAt();
  await stroke(page, host.x + 80, host.y + 200, host.x + 300, host.y + 240, "pen");
  await page.touchscreen.tap(st.x + st.w / 2, st.y + st.h / 2);
  await page.waitForTimeout(100);
  check("笔刚抬起（600 毫秒内）：点讲义不翻", (await placeAt()) === p0);
  await page.waitForTimeout(700);
  await page.touchscreen.tap(st.x + st.w / 2, st.y + st.h / 2);
  await page.waitForTimeout(200);
  check("过了 600 毫秒：点讲义翻到下一页", (await placeAt()) === p0 + 1);

  // 两指在白板上：不进讲义的纵览
  await touch("touchStart", [[host.x + 100, host.y + 100], [host.x + 300, host.y + 300]]);
  for (let i = 1; i <= 6; i++) await touch("touchMove", [[host.x + 100 + 13 * i, host.y + 100 + 13 * i], [host.x + 300 - 13 * i, host.y + 300 - 13 * i]]);
  await touch("touchEnd", []);
  check("白板上两指捏合：讲义不进纵览", await page.evaluate(() => !document.getElementById("vn").classList.contains("grid")));
  await touch("touchStart", [[st.x + 100, st.y + 60], [st.x + 400, st.y + 360]]);
  for (let i = 1; i <= 6; i++) await touch("touchMove", [[st.x + 100 + 20 * i, st.y + 60 + 20 * i], [st.x + 400 - 20 * i, st.y + 360 - 20 * i]]);
  await touch("touchEnd", []);
  check("对照：同样的捏合放在讲义上 = 进纵览", await page.evaluate(() => document.getElementById("vn").classList.contains("grid")));
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
  await page.waitForTimeout(300);

  // 拖分界条
  const sp = await rect(page, "#board .board-split");
  await page.mouse.move(sp.x + sp.w / 2, sp.y + sp.h / 2); await page.mouse.down();
  await page.mouse.move(sp.x + sp.w / 2, 1133 * 0.4, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const bd2 = await rect(page, "#board"), vn2 = await rect(page, "#vn"), slide2 = await rect(page, "#strip canvas");
  check("拖分界条：白板变高、讲义跟着重排", bd2.h > bd.h + 100 && Math.abs(vn2.b - bd2.y) < 1 && slide2.h <= vn2.h, JSON.stringify({ bd2, vn2, slide2 }));

  // 横屏
  await page.setViewportSize({ width: 1133, height: 744 });
  await page.waitForTimeout(500);
  const vn3 = await rect(page, "#vn"), bd3 = await rect(page, "#board"), slide3 = await rect(page, "#strip canvas");
  check("横屏：白板在右边，讲义在左边", Math.abs(vn3.r - bd3.x) < 1 && Math.abs(bd3.r - 1133) < 1 && bd3.h === 744 && slide3.r <= vn3.r + 1, JSON.stringify({ vn3, bd3, slide3 }));
  await page.screenshot({ path: join(OUT, "board-landscape.png") });
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.waitForTimeout(400);

  // 换一讲再回来
  const counts = () => page.evaluate(() => document.querySelector("#board .board-page").textContent);
  await page.evaluate(() => document.getElementById("shelfBtn").click());
  await waitFor(page, () => !document.getElementById("galleryFull").classList.contains("hidden"));
  await page.setInputFiles("#uploadInput", plainB);
  await waitFor(page, () => window.__ls.current() === "board-b.pdf" && document.querySelectorAll("#strip canvas").length === 2);
  await page.waitForTimeout(300);
  check("换一讲：白板是空白的一张", (await counts()) === "1/1" && await page.evaluate(() => document.querySelector('#board [data-act="undo"]').disabled));
  await page.evaluate(() => document.getElementById("shelfBtn").click());
  await waitFor(page, () => !document.getElementById("galleryFull").classList.contains("hidden"));
  await page.evaluate(() => [...document.querySelectorAll("#galleryMount [data-name], #galleryMount .gallery-card, #galleryMount [role=button]")].length);
  const opened = await page.evaluate(async () => { const el = [...document.querySelectorAll("#galleryMount *")].find((e) => e.children.length === 0 && /board-a/.test(e.textContent ?? "")); el?.click(); return !!el; });
  if (opened) await waitFor(page, () => window.__ls.current() === "board-a.pdf");
  await page.waitForTimeout(400);
  check("回到上一讲：那一讲的白板还在（两张）", opened && (await counts()) === "1/2", String(await counts()));

  // ── 第 6 件：白板存在这一讲的 sidecar 里 ──
  const reopen = async (name, pages) => {
    await page.reload();
    await waitFor(page, () => !!window.__ls);
    await waitFor(page, (n) => window.__ls.current() === n, name);
    await waitFor(page, () => !document.getElementById("board").classList.contains("hidden") && !document.querySelector("#board .board-host").inert);
    await page.waitForTimeout(300);
    return (await counts()) === pages;
  };
  await page.waitForTimeout(1300);   // 攒 1 秒落本机
  check("刷新页面：这一讲的白板还在（两张）", await reopen("board-a.pdf", "1/2"), String(await counts()));
  check("刷新之后：撤销是灭的（undo 历史不进文件）", await page.evaluate(() => document.querySelector('#board [data-act="undo"]').disabled));
  // 画完马上切后台（不等那 1 秒）
  await page.click('#board [data-act="add"]');
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  check("加一张后马上切后台，再刷新：三张", await reopen("board-a.pdf", "1/3"), String(await counts()));
  // 讲义改名：sidecar 跟着走
  const renamed = await page.evaluate(() => window.__ls.rename("board-renamed"));
  await waitFor(page, () => window.__ls.current() === "board-renamed.pdf");
  await page.waitForTimeout(500);
  check("讲义改名：白板还在眼前", renamed?.ok === true && (await counts()) === "1/3", JSON.stringify(renamed));
  await page.click('#board [data-act="add"]');
  await page.waitForTimeout(1300);
  check("改名之后再写、刷新：白板在新名字下面（四张）", await reopen("board-renamed.pdf", "1/4"), String(await counts()));
  // 另一讲没受影响；从没画过的讲没有白板
  await page.evaluate(() => document.getElementById("shelfBtn").click());
  await waitFor(page, () => !document.getElementById("galleryFull").classList.contains("hidden"));
  const openedB = await page.evaluate(async () => { const el = [...document.querySelectorAll("#galleryMount *")].find((e) => e.children.length === 0 && /board-b/.test(e.textContent ?? "")); el?.click(); return !!el; });
  if (openedB) await waitFor(page, () => window.__ls.current() === "board-b.pdf" && document.querySelectorAll("#strip canvas").length === 2);
  await page.waitForTimeout(400);
  await waitFor(page, () => !document.querySelector("#board .board-host").inert);
  check("没画过的那一讲：空白的一张", openedB && (await counts()) === "1/1", JSON.stringify({ openedB, cur: await page.evaluate(() => window.__ls.current()), pages: await counts() }));
  check("书架上看不到 sidecar", await page.evaluate(() => { document.getElementById("shelfBtn").click(); return !/sidecar/i.test(document.getElementById("galleryMount").textContent ?? ""); }));
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => document.getElementById("galleryFull").classList.contains("hidden")))) {
    await page.evaluate(async () => { const el = [...document.querySelectorAll("#galleryMount *")].find((e) => e.children.length === 0 && /board-b/.test(e.textContent ?? "")); el?.click(); });
    await waitFor(page, () => document.getElementById("galleryFull").classList.contains("hidden"));
  }

  // 关掉
  await page.click("#boardBtn");
  await page.waitForTimeout(300);
  check("关掉：讲义重新占满", await page.evaluate(() => document.getElementById("board").classList.contains("hidden") && document.getElementById("vn").getBoundingClientRect().height === innerHeight));

  check("零页面错误", errors.length === 0, errors.join(" | "));
} finally {
  await browser.close(); srv.close();
}
const bad = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
