// 无头启动冒烟：静态起服 → chromium 无头开页 → 启动、书架、上传一份 PDF、阅读器手势、读到哪里重开还在、普通 PDF、零页面错误。
// created 2026-12-09 by Claude Fable 5.2（起服和 playwright 的借法抄 JustReadBooks test/boot-smoke.mjs）。用法：npm run smoke（先 build）。
//   讲义样本不进这个仓（是别人的课）：有转写的那一份由环境变量 LECTURE_PDF 给路径，不给就跳过那几项、如实打印。
//   普通 PDF 当场用无头浏览器打印一份三页的。截图在 out/（不进 git）。
import { createRequire } from "node:module";
import http from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

// 仓在家族根下；在 .claude/worktrees/ 里跑时多上三层（同 test/board-smoke.mjs）
const wpPkg = ["../../", "../../../../../"].map((up) => new URL(up + "20260524 WeebPaint/package.json", import.meta.url)).find((u) => existsSync(u));
const wpRequire = createRequire(wpPkg ?? new URL("../../20260524 WeebPaint/package.json", import.meta.url));
const { chromium } = wpRequire("playwright");
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "out");
await mkdir(OUT, { recursive: true });
const LECTURE = process.env.LECTURE_PDF ?? "";   // 一份有转写附件的讲义的路径；不给 = 跳过那几项
const LNAME = LECTURE.split("/").pop();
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
const watch = (page) => { page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push("console.error: " + m.text()); }); };
const waitFor = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 20000 });

try {
  // 普通 PDF：三页，3:2
  const plainPath = join(OUT, "plain.pdf");
  { const p = await browser.newPage(); await p.setContent(`<style>@page{size:900px 600px;margin:0}body{margin:0}div{height:600px;font:80px sans-serif;display:flex;align-items:center;justify-content:center;break-after:page}div:last-child{break-after:auto}</style><div>one</div><div>two</div><div>three</div>`);
    await writeFile(plainPath, await p.pdf({ width: "900px", height: "600px", printBackground: true })); await p.close(); }

  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });   // iPad 横屏
  const page = await ctx.newPage(); watch(page);
  await page.goto(base);
  await waitFor(page, () => !!window.__ls);
  check("启动：版本号在", /^v\d+\.\d+\.\d+/.test(await page.evaluate(() => window.__ls.version)));
  check("网页标题只有 app 的名字", (await page.title()) === "Lecture Slop");
  await waitFor(page, () => !document.getElementById("galleryFull").classList.contains("hidden"));
  check("没有上次那一讲：直接到书架", true);
  await page.screenshot({ path: join(OUT, "shelf-empty.png") });

  // ── 普通 PDF：每页一个静默步，没有对话框 ──
  await page.setInputFiles("#uploadInput", plainPath);
  await waitFor(page, () => window.__ls.current() === "plain.pdf" && document.querySelectorAll("#strip canvas").length === 3, null);
  check("普通 PDF：上传后直接打开，胶片三张", true);
  check("普通 PDF：书架收起、不显示对话框", await page.evaluate(() => document.getElementById("galleryFull").classList.contains("hidden") && getComputedStyle(document.getElementById("box")).display === "none"));
  await page.keyboard.press("ArrowRight");
  check("普通 PDF：→ 到第二页", (await page.evaluate(() => window.__ls.place())).page === 1);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, "plain-read.png") });
  await page.reload(); await waitFor(page, () => !!window.__ls && window.__ls.current() === "plain.pdf" && !!window.__ls.place());
  check("刷新后回到同一份、同一页", (await page.evaluate(() => window.__ls.place())).page === 1, JSON.stringify(await page.evaluate(() => window.__ls.place())));

  // ── 后退、前进（src/nav.ts；这里走的是历史记录的接口，不是浏览器工具栏上的那个钮）──
  const shelfShown = () => !document.getElementById("galleryFull").classList.contains("hidden");
  const shelfHidden = () => document.getElementById("galleryFull").classList.contains("hidden");
  await page.goBack(); await waitFor(page, shelfShown);
  check("后退：从讲义回到书架", (await page.evaluate(() => window.__ls.screen())).scene === "shelf" && page.url().startsWith(base));
  await page.goForward(); await waitFor(page, shelfHidden);
  check("前进：回到那一讲、原来那一页", await page.evaluate(() => window.__ls.screen().name === "plain.pdf" && window.__ls.current() === "plain.pdf" && window.__ls.place().page === 1));
  const lenBefore = await page.evaluate(() => history.length);
  await page.click("#shelfBtn"); await waitFor(page, shelfShown);
  check("书架钮 = 按后退：历史不多加条", await page.evaluate((n) => history.length === n && window.__ls.screen().scene === "shelf", lenBefore));
  await page.click("#galleryBack"); await waitFor(page, shelfHidden);
  check("书架上的「回到阅读」：回那一讲", (await page.evaluate(() => window.__ls.screen())).name === "plain.pdf");
  {
    const fresh = await ctx.newPage(); watch(fresh);   // 新开一个标签：直接进上次那一讲，下面垫着一条书架
    await fresh.goto(base); await waitFor(fresh, () => !!window.__ls && window.__ls.current() === "plain.pdf" && !!window.__ls.screen());
    check("新开直接进上次那一讲：历史里眼前这一条是讲义", (await fresh.evaluate(() => window.__ls.screen())).scene === "lecture");
    await fresh.goBack(); await waitFor(fresh, shelfShown);
    check("新开之后按后退：先回书架，没有离开 app", fresh.url().startsWith(base) && (await fresh.evaluate(() => window.__ls.screen())).scene === "shelf");
    await fresh.close();
  }

  // ── 有转写的一讲 ──
  if (!LECTURE || !existsSync(LECTURE)) console.log("· 跳过有转写的那几项：没给 LECTURE_PDF，或者那个文件不在");
  else {
    await page.click("#shelfBtn");
    await waitFor(page, () => !document.getElementById("galleryFull").classList.contains("hidden"));
    check("阅读器左上角的书架钮：回到书架", true);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(OUT, "shelf-one.png") });
    await page.setInputFiles("#uploadInput", LECTURE);
    await waitFor(page, (n) => window.__ls.current() === n && document.querySelectorAll("#strip canvas").length > 3 && document.getElementById("galleryFull").classList.contains("hidden"), LNAME);
    const start = await page.evaluate(() => window.__ls.place());
    check("有转写：打开停在第一步（封面，静默）", start.line === -1, JSON.stringify(start));
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
    await waitFor(page, () => window.__ls.place().line >= 0);
    const at = await page.evaluate(() => ({ place: window.__ls.place(), who: document.getElementById("who").textContent, text: document.getElementById("lineText").textContent, pos: document.getElementById("pos").textContent }));
    check("翻到有字幕的一步：名字牌、正文、第几句都有", !!at.who && !!at.text && /^\d+\/\d+$/.test(at.pos), JSON.stringify(at).slice(0, 200));
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(OUT, "ipadL-read.png") });
    // 点 slide = 下一句；对话框左边的大键 = 上一句
    const box = await page.locator("#stage").boundingBox();
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.5);
    const after = await page.evaluate(() => window.__ls.place());
    check("点 slide：下一句", after.line === at.place.line + 1 || after.page !== at.place.page, JSON.stringify(after));
    await page.click("#box .prev");
    check("对话框左边的大键：上一句", (await page.evaluate(() => window.__ls.place())).line === at.place.line);
    // 展开这块板的全部字幕
    const b2 = await page.locator("#lineText").boundingBox();
    await page.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2);
    check("点对话框中间：展开这块板的全部字幕", await page.evaluate(() => getComputedStyle(document.getElementById("expand")).display === "block" && document.querySelectorAll("#expand .row").length > 0));
    await page.keyboard.press("Escape");
    check("Esc：收起", await page.evaluate(() => getComputedStyle(document.getElementById("expand")).display === "none"));
    // 纵览
    await page.keyboard.press("g");
    await waitFor(page, () => document.getElementById("vn").classList.contains("grid") && document.querySelectorAll("#gridView .cell").length > 3);
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(OUT, "ipadL-grid.png") });
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
    check("G 进纵览，Esc 两次回到阅读", await page.evaluate(() => !document.getElementById("vn").classList.contains("grid") && !document.getElementById("vn").classList.contains("dragging")));
    // 时间表
    await page.click("#menuBtn");
    check("时间表：列出各段", await page.evaluate(() => document.getElementById("vnMenu").style.display === "block" && document.querySelectorAll("#vnMenu .row").length > 3));
    await page.click("#vnMenu .row:nth-child(4)");
    const jumped = await page.evaluate(() => window.__ls.place());
    check("时间表点一段：跳过去", jumped.line > at.place.line, JSON.stringify(jumped));
    await page.waitForTimeout(700);   // 库的 collection 落本机有 400 ms 防抖：翻完立刻刷新，最后那一步可能来不及落（读书同样）
    await page.reload(); await waitFor(page, (n) => !!window.__ls && window.__ls.current() === n && !!window.__ls.place(), LNAME);
    const back = await page.evaluate(() => window.__ls.place());
    check("刷新后回到同一讲、同一句", back.line === jumped.line && back.page === jumped.page, JSON.stringify({ jumped, back }));
    // 读到哪里是一条写得明白的记录
    const entry = await page.evaluate(async () => {
      const dbs = await indexedDB.databases(); return dbs.map((d) => d.name);
    });
    check("本机的库名在自己的命名空间下", entry.every((n) => n.startsWith("lecture-slop")), entry.join(", "));

    // 宽屏：slide 在左，右边常开字幕
    const wide = await ctx.newPage(); watch(wide); await wide.setViewportSize({ width: 1600, height: 900 });
    await wide.goto(base); await waitFor(wide, (n) => !!window.__ls && window.__ls.current() === n && !!window.__ls.place(), LNAME);
    await wide.waitForTimeout(700);
    check("宽屏：右边常开字幕、不要对话框", await wide.evaluate(() => document.getElementById("vn").classList.contains("side") && getComputedStyle(document.getElementById("box")).display === "none" && document.querySelectorAll("#expand .row").length > 0));
    await wide.screenshot({ path: join(OUT, "pc-read.png") });
    await wide.close();
  }

  // ── 书架、设置 ──
  await page.click("#shelfBtn");
  await waitFor(page, () => !document.getElementById("galleryFull").classList.contains("hidden"));
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, "shelf.png") });
  check("书架：列出上传的讲义", await page.evaluate(() => /plain/.test(document.getElementById("galleryMount").textContent)));
  await page.keyboard.press("ArrowRight");
  const frozen = await page.evaluate(() => window.__ls.place());
  await page.keyboard.press("ArrowRight");
  check("书架开着时方向键不翻讲义", JSON.stringify(await page.evaluate(() => window.__ls.place())) === JSON.stringify(frozen));
  await page.click("#gallerySettingsBtn");
  check("设置：版本号", await page.evaluate(() => !document.getElementById("settingsView").hidden && /^v\d/.test(document.getElementById("settingsBuild").textContent)));
  await page.screenshot({ path: join(OUT, "settings.png") });
  await page.click("#settingsClose");
  await waitFor(page, () => document.getElementById("settingsView").hidden);
  check("关设置：回到书架", (await page.evaluate(() => window.__ls.screen())).settings === false);
  await page.click("#gallerySettingsBtn");
  await page.goBack(); await waitFor(page, () => document.getElementById("settingsView").hidden);
  check("设置开着按后退：关设置，书架还在", await page.evaluate(() => !document.getElementById("galleryFull").classList.contains("hidden") && window.__ls.screen().scene === "shelf"));
  await page.click("#galleryTrashBtn");
  check("回收站：书架的一层", await page.evaluate(() => window.__ls.screen().view === "trash" && !document.getElementById("galleryAsideBar").classList.contains("hidden")));
  // 菜单开着按后退（书架最底下那一条下面没有自己的条了，按后退就是离开 app，所以在回收站这一层里试）
  await page.click("#galleryCloudBtn"); await page.waitForTimeout(200);
  await page.screenshot({ path: join(OUT, "cloud-menu.png") });
  const menuUp = await page.evaluate(() => window.__ls.menuOpen());
  await page.goBack(); await waitFor(page, () => !window.__ls.menuOpen());
  await page.waitForTimeout(200);
  check("菜单开着按后退：只收菜单，屏不换", menuUp && await page.evaluate(() => window.__ls.screen().view === "trash" && !document.getElementById("galleryAsideBar").classList.contains("hidden")));
  await page.goBack(); await waitFor(page, () => document.getElementById("galleryAsideBar").classList.contains("hidden"));
  check("回收站里按后退：回到书架的文件", (await page.evaluate(() => window.__ls.screen())).view === "files");

  // ── 手机竖屏 ──
  const phone = await browser.newContext({ viewport: { width: 375, height: 667 }, storageState: await ctx.storageState() });
  await phone.close();
  check("零页面错误", errors.length === 0, errors.slice(0, 5).join("\n"));
} catch (e) { check("冒烟跑完", false, String(e?.stack ?? e)); if (errors.length) console.log(errors.slice(0, 5).join("\n")); }
finally { await browser.close(); srv.close(); }
const bad = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - bad}/${results.length} 过`);
process.exit(bad ? 1 : 0);
