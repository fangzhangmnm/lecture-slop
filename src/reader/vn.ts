// vn —— 阅读器（视觉小说式）：slide 在上，紧贴其下一条三行对话框，一次一句；整列顶对齐。
//   slide 是一条竖向的胶片：上下拖（或在 slide 上滚滚轮）进入浏览，能看到相邻的板，停在松手处；点哪张进哪张。
//   再缩一级是纵览：整条胶片排成网格（浏览时的网格按钮 / Ctrl+滚轮往外 / 两指捏合 / G 键）。
// created 2026-12-06 by Claude Opus 5.5（12-07 的阅读器网页 里的一段脚本）· 2026-12-09 拆成模块 by Claude Fable 5.2：
//   手势、版面、数字原样搬；结构（胶片 / 步）搬去 ./lecture.ts；字节由宿主给（不再自己按网址取）；读到哪里报给宿主（不再自己写存储）；
//   没有 transcript.json 附件的普通 PDF 也能开（每页一个静默步）。手势说明在 README「怎么用」。
// 版面按 #vn 自己的尺寸算（不按整个窗口）：白板停靠窗开着时 #vn 只占屏幕的一部分（2026-12-10 白板工单第 5 件，Claude Opus 5.5）。
// 这个文件只碰自己那几块 DOM（index.html 的 #vn 和 #vnMenu）和 pdf.js；不碰 store、不碰存储。
import { buildLecture, parseTranscript, fmt, sec, firstStepOfFilm, firstStepOfSeg, segOfStep, placeOfStep, stepOfPlace, progressOfStep, stepAtProgress, type Lecture } from "./lecture.ts";

// ── pdf.js 用到的那一小部分形状（库在 vendor/，运行时加载，没有类型包）──
interface PdfViewport { width: number; height: number }
interface PdfAnnotation { subtype?: string; dest?: unknown; rect: number[] }
interface PdfPage {
  view: number[];
  getViewport(o: { scale: number }): PdfViewport;
  render(o: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport; annotationMode: number }): { promise: Promise<void> };
  getAnnotations(): Promise<PdfAnnotation[]>;
}
interface PdfDoc {
  numPages: number;
  getPage(n: number): Promise<PdfPage>;
  getAttachments(): Promise<Record<string, { content: Uint8Array }> | null>;
  getDestination(name: string): Promise<unknown[] | null>;
  getPageIndex(ref: unknown): Promise<number>;
  destroy(): Promise<void>;
}
export interface PdfJs {
  getDocument(src: { data: Uint8Array }): { promise: Promise<PdfDoc> };
  AnnotationMode: { DISABLE: number };
  GlobalWorkerOptions: { workerSrc: string };
}
type KatexAutoRender = (el: HTMLElement, o: { throwOnError: boolean; delimiters: { left: string; right: string; display: boolean }[] }) => void;

export interface VnReaderDeps {
  /** index.html 的 #vn。 */
  root: HTMLElement;
  /** index.html 的 #vnMenu（时间表）。 */
  menu: HTMLElement;
  pdfjs: () => Promise<PdfJs>;
  /** 每到一步报一次（页 + 句）。 */
  onPlace: (place: { page: number; line: number }) => void;
  /** 键盘、滚轮现在归不归阅读器（书架、设置、弹面开着时 = false）。 */
  active: () => boolean;
  /** 这会儿阅读器不认触摸和笔（白板那边笔正在写：手掌搁在讲义上不翻句）。鼠标、滚轮、键盘不受影响。 */
  blocked: () => boolean;
  text: { lecturer: string; audience: string; erratum: string; collapse: string };
}
export interface VnReader {
  /** 打开一讲。抛 = 打不开（不是 PDF、附件形状不对）。 */
  load(bytes: Uint8Array, place: { page: number; line: number } | null): Promise<void>;
  close(): void;
  isOpen(): boolean;
  place(): { page: number; line: number } | null;
  /** 从书架、设置回来：尺寸可能变过，重排一次。 */
  relayout(): void;
  /** 时间表开着就收掉，返回 true（后退键：先收浮着的）。 */
  closeMenu(): boolean;
}

const GAP = 14;                                   // 胶片上两张 slide 的间距
const SIDE_MIN = 360;
const SWIPE_PX = 40, HOLD_MS = 300, SCRUB_FULL = 0.5;
interface Link { rect: number[]; dest: unknown; view: number[] }

export function createVnReader(d: VnReaderDeps): VnReader {
  const app = d.root;
  const $ = <T extends HTMLElement = HTMLElement>(s: string): T => app.querySelector(s) as T;
  const bar = $("#bar"), track = $("#bar .track"), fill = $("#bar .fill"), menuBtn = $("#menuBtn");
  const col = $("#col"), stage = $("#stage"), strip = $("#strip"), box = $("#box"), ex = $("#expand"), card = $("#scrub");
  const who = $("#who"), text = $("#lineText"), posEl = $("#pos"), segEl = $("#seg"), gridG = $("#gridView .g");
  const panel = d.menu.querySelector(".panel") as HTMLElement;
  const canvasAt = (k: number): HTMLCanvasElement => strip.children[k] as HTMLCanvasElement;
  /** 阅读区自己的宽高（含安全区的内边距，和整屏时的 window.innerWidth / innerHeight 同一个量）。 */
  const areaW = (): number => app.clientWidth || window.innerWidth, areaH = (): number => app.clientHeight || window.innerHeight;

  let lib: PdfJs | null = null;
  let doc: PdfDoc | null = null;
  let lec: Lecture | null = null;
  let idx = 0;            // 当前第几步
  let cur = 0;            // 当前在胶片上的位置
  let W = 0, H = 0, ratio = 1.5;
  let links: (Link[] | undefined)[] = [];
  const drawn = new Set<number>();
  let gen = 0;            // 每次 load / close 加一：上一讲没画完的活看到变了就收手

  // ---------------------------------------------------------------- 布局（顶对齐）
  // 三种版面：
  //   stack：slide 在上，紧贴其下三行对话框（iPad、手机）
  //   stack + 展开：对话框换成这块板的全部字幕，往下长；横屏放不下时 slide 缩小，给字幕让出约四成高度
  //   side：宽屏（宽 ≥1280 且宽高比 ≥1.6，比如 PC）——slide 尽量按高度放满，右边常开这块板的全部字幕（至少 360px），不要对话框
  //   普通 PDF（没有转写）：只有 slide，不留对话框的位置，不分 side
  let mode: "stack" | "side" = "stack", open = false, baseBoxH = 0, lineH3 = 0;
  const plain = (): boolean => !!lec && !lec.hasTranscript;
  function layout(): void {
    if (!lec) return;
    const fs = Math.max(14, Math.min(20, areaW() * 0.017 + 4));
    box.style.fontSize = card.style.fontSize = ex.style.fontSize = fs + "px";
    const boxH = plain() ? 0 : Math.ceil((1.5 * 0.72 + 3 * 1.45) * fs + 8 + 18 + 2);   // 名字牌 + 三行正文 + 上下内边距（底下 18px 留给分段条）+ 边框
    box.style.height = boxH + "px"; card.style.height = Math.ceil((1.5 * 0.72 + 3 * 1.45) * fs + 28) + "px"; baseBoxH = boxH; lineH3 = 3 * 1.45 * fs;
    const vw = areaW(), vh = areaH(), TOP = bar.offsetHeight + 4;   // 顶条的高度只在 styles.css 里
    const fullH = vh - TOP - 10, fullW = Math.floor(fullH * ratio);
    mode = !plain() && vw >= 1280 && vw / vh >= 1.6 ? "side" : "stack";
    app.classList.toggle("side", mode === "side");
    app.classList.toggle("plain", plain());
    if (mode === "side") {
      W = Math.min(fullW, vw - 24 - 12 - SIDE_MIN); H = Math.floor(W / ratio);
      const sideW = Math.min(vw - 24 - W - 12, 720);
      col.style.width = (W + 12 + sideW) + "px";
      Object.assign(ex.style, { left: (W + 12) + "px", top: "0px", width: sideW + "px", height: H + "px" });
      Object.assign(card.style, { left: (W + 12) + "px", right: "auto", width: sideW + "px", top: (H - boxH) + "px" });
    } else {
      const availH = plain() ? vh - TOP - 10 : vh - TOP - 8 - boxH - 10;
      W = Math.floor(Math.min(vw - 24, availH * ratio)); H = Math.floor(W / ratio);
      if (open) {                                       // 往下展开：字幕至少拿到约四成高度
        const want = Math.max(boxH, vh * 0.42);
        const below = vh - TOP - H - 8 - 10;
        if (below < want) { H = Math.floor(vh - TOP - 8 - 10 - want); W = Math.floor(H * ratio); }
      }
      col.style.width = W + "px";
      const panelH = vh - TOP - H - 8 - 10;
      Object.assign(ex.style, { left: "0px", top: (H + 8) + "px", width: W + "px", height: panelH + "px" });
      Object.assign(card.style, plain()
        ? { left: "0px", right: "0px", width: "auto", top: Math.max(0, H - parseFloat(card.style.height)) + "px" }
        : { left: "0px", right: "0px", width: "auto", top: (H + 8) + "px" });
    }
    ex.style.display = !plain() && (mode === "side" || open) ? "block" : "none";
    box.style.display = plain() || mode === "side" || open ? "none" : "block";
    stage.style.height = H + "px";
    for (const c of Array.from(strip.children) as HTMLElement[]) { c.style.width = W + "px"; c.style.height = H + "px"; c.style.marginBottom = GAP + "px"; }
    place(cur, false);
  }

  // 先画到离屏画布再贴上去：重排（尺寸变了、从书架回来）会让同一张在上一遍没画完时再画一遍，
  //   pdf.js 不许同一块画布同时画两次。每张记一个序号，后发的那一遍才许贴。
  const drawSeq: number[] = [];
  async function draw(k: number): Promise<void> {
    if (!lec || !doc || !lib || k < 0 || k >= lec.film.length || drawn.has(k)) return;
    const g = gen, mine = (drawSeq[k] = (drawSeq[k] ?? 0) + 1);
    drawn.add(k);
    const page = await doc.getPage(lec.film[k]! + 1);
    if (g !== gen) return;
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: W / base.width * (window.devicePixelRatio || 1) });
    const off = document.createElement("canvas"); off.width = vp.width; off.height = vp.height;
    await page.render({ canvasContext: off.getContext("2d")!, viewport: vp, annotationMode: lib.AnnotationMode.DISABLE }).promise;
    if (g !== gen || drawSeq[k] !== mine) return;
    const c = canvasAt(k); c.width = off.width; c.height = off.height; c.getContext("2d")!.drawImage(off, 0, 0);
    await readLinks(k, page);
  }
  async function readLinks(k: number, page?: PdfPage): Promise<Link[]> {
    const have = links[k]; if (have) return have;
    if (!doc || !lec) return [];
    const g = gen;
    const p = page ?? await doc.getPage(lec.film[k]! + 1);
    const ls = (await p.getAnnotations()).filter((a) => a.subtype === "Link" && a.dest).map((a) => ({ rect: a.rect, dest: a.dest, view: p.view }));
    if (g === gen) links[k] = ls;
    return ls;
  }
  // 屏幕上的一点落在当前这张的哪个链接上（没有就 null）
  function linkAt(clientX: number, clientY: number): Link | null {
    const ls = links[cur]; if (!ls || !ls.length) return null;
    const r = canvasAt(cur).getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    const [vx0 = 0, vy0 = 0, vx1 = 0, vy1 = 0] = ls[0]!.view;
    const x = vx0 + (clientX - r.left) / r.width * (vx1 - vx0), y = vy1 - (clientY - r.top) / r.height * (vy1 - vy0);
    return ls.find((l) => { const [a = 0, b = 0, c = 0, e = 0] = l.rect;
      return x >= Math.min(a, c) && x <= Math.max(a, c) && y >= Math.min(b, e) && y <= Math.max(b, e); }) ?? null;
  }
  async function followLink(l: Link): Promise<void> {
    if (!lec || !doc) return;
    const m = typeof l.dest === "string" ? l.dest.match(/^seg-(\d+)$/) : null;
    if (m && lec.segments[+m[1]!]) { show(firstStepOfSeg(lec, +m[1]!)); return; }
    try {                                                  // 别的目标：跳到目标页在胶片上的第一步
      const dest = typeof l.dest === "string" ? await doc.getDestination(l.dest) : (l.dest as unknown[]);
      if (!dest || !lec) return;
      const k = lec.film.indexOf(await doc.getPageIndex(dest[0]));
      if (k >= 0) show(firstStepOfFilm(lec, k));
    } catch { /* 指向胶片外的链接：不跳 */ }
  }
  function drawAround(k: number): void { for (const o of [0, 1, -1, 2, -2, 3]) void draw(k + o); }

  function place(k: number, anim: boolean, extra = 0): void {
    strip.classList.toggle("anim", !!anim);
    strip.style.transform = `translateY(${-k * (H + GAP) + extra}px)`;
  }
  function goFilm(k: number, anim = true): void {
    if (!lec) return;
    k = Math.max(0, Math.min(lec.film.length - 1, k)); cur = k; offset = -k * (H + GAP); place(k, anim); drawAround(k);
  }

  // ---------------------------------------------------------------- 句子
  function renderMath(el: HTMLElement): void {
    const render = (window as unknown as { renderMathInElement?: KatexAutoRender }).renderMathInElement;
    if (render) render(el, { throwOnError: false, delimiters: [
      { left: "$$", right: "$$", display: false }, { left: "\\[", right: "\\]", display: false },
      { left: "$", right: "$", display: false } ] });
  }
  const filmOfStep = (i: number): number => lec!.steps[i]!.k;
  const tagOf = (w: string): string => (w === "q" ? d.text.audience : w === "note" ? d.text.erratum : "");

  function show(i: number, anim = true): void {
    if (!lec) return;
    idx = Math.max(0, Math.min(lec.steps.length - 1, i));
    d.onPlace(placeOfStep(lec, idx));
    const st = lec.steps[idx]!;
    if (st.k !== cur) goFilm(st.k, anim); else drawAround(st.k);
    fill.style.width = (100 * progressOfStep(lec, idx)) + "%";
    if (st.line < 0) {                                   // 静默步：对话框空着、变淡
      box.classList.add("silent");
      who.className = ""; who.textContent = ""; text.className = ""; text.textContent = "";
    } else {
      box.classList.remove("silent");
      const l = lec.lines[st.line]!;
      who.className = l.who === "lecturer" ? "" : l.who;
      who.textContent = tagOf(l.who) || `${lec.lecturer ?? d.text.lecturer} · ${fmt(l.t)}`;
      text.className = l.who === "lecturer" ? "" : l.who;
      text.innerHTML = l.html; renderMath(text); fitText();
    }
    boardProgress();
    if (listShown()) renderList();
  }
  // 一句超过三行：先缩字（最多到 80%），还放不下就让对话框往下长（顶对齐，下面有空），最多到屏幕底
  function fitText(): void {
    box.style.height = baseBoxH + "px"; text.style.fontSize = "1em";
    if (!text.textContent || box.style.display === "none") return;
    let sc = 1;
    while (text.scrollHeight > lineH3 + 1 && sc > 0.8) { sc = +(sc - 0.05).toFixed(2); text.style.fontSize = sc + "em"; }
    const extra = text.scrollHeight - lineH3;
    if (extra > 1) {
      const room = app.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom - 6;
      box.style.height = (baseBoxH + Math.max(0, Math.min(extra, room))) + "px";
    }
  }
  function boardProgress(): void {                       // 这块板的第几句：数字 + 分段条
    if (!lec) return;
    const k = lec.steps[idx]!.k, mine: number[] = []; lec.steps.forEach((x, i) => { if (x.k === k) mine.push(i); });
    const at = mine.indexOf(idx);
    posEl.textContent = `${at + 1}/${mine.length}`;
    if (segEl.childElementCount !== mine.length) segEl.innerHTML = "<i></i>".repeat(mine.length);
    Array.from(segEl.children).forEach((c, j) => c.classList.toggle("on", j <= at));
  }

  // ---------------------------------------------------------------- 时间轴、时间表
  function buildBar(): void {
    track.querySelectorAll(".tick").forEach((x) => x.remove());
    if (!lec || lec.total <= 0) return;
    for (const s of lec.segments) { const t = document.createElement("div"); t.className = "tick";
      t.style.left = (100 * sec(s.start) / lec.total) + "%"; track.appendChild(t); }
  }
  bar.addEventListener("pointerup", (e) => {
    if (!lec || (e.target as HTMLElement).closest("button")) return;
    const r = track.getBoundingClientRect();
    show(stepAtProgress(lec, Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))));
  });
  function buildMenu(): void {
    panel.innerHTML = "";
    menuBtn.hidden = !lec || !lec.segments.length;
    if (!lec) return;
    lec.segments.forEach((s, k) => {
      const row = document.createElement("div"); row.className = "row";
      const t = document.createElement("span"); t.className = "t"; t.textContent = s.start;
      const ttl = document.createElement("span"); ttl.className = "ttl"; ttl.textContent = s.title; renderMath(ttl);
      row.append(t, ttl);
      row.onclick = (e) => { e.stopPropagation(); d.menu.style.display = "none"; if (lec) show(firstStepOfSeg(lec, k)); };
      panel.appendChild(row);
    });
  }
  const menuShown = (): boolean => d.menu.style.display === "block";
  menuBtn.addEventListener("pointerup", (e) => { e.stopPropagation();
    if (!lec) return;
    const c = segOfStep(lec, idx);
    panel.querySelectorAll(".row").forEach((r, k) => r.classList.toggle("cur", k === c));
    d.menu.style.display = "block"; });
  d.menu.onclick = (e) => { if (e.target === d.menu) d.menu.style.display = "none"; };

  // ---------------------------------------------------------------- 展开这块板的全部字幕（点字幕中间）
  let listK = -1;                 // 字幕列表当前列的是哪块板
  function renderList(): void {
    if (!lec) return;
    const k = lec.steps[idx]!.k;
    if (k !== listK) {
      listK = k; ex.innerHTML = "";
      const handle = document.createElement("div"); handle.className = "handle"; handle.setAttribute("aria-label", d.text.collapse);
      handle.innerHTML = '<svg class="ic"><use href="#caret-down"/></svg>';
      handle.onclick = (e) => { e.stopPropagation(); closeExpand(); };
      ex.appendChild(handle);
      lec.steps.forEach((x, i) => {
        if (x.k !== k) return;
        const row = document.createElement("div"); row.dataset.i = String(i);
        if (x.line < 0) { row.className = "empty"; row.textContent = "—"; ex.appendChild(row); return; }
        const l = lec!.lines[x.line]!;
        row.className = "row" + (l.who === "lecturer" ? "" : " " + l.who);
        const tag = tagOf(l.who);
        row.innerHTML = l.html;
        if (tag) { const sp = document.createElement("span"); sp.className = "tag"; sp.textContent = tag; row.prepend(sp); }
        row.onclick = (e) => { e.stopPropagation(); show(i); };     // 跳过去，列表不收
        ex.appendChild(row);
      });
      renderMath(ex);
    }
    ex.querySelectorAll<HTMLElement>(".row").forEach((r) => r.classList.toggle("cur", Number(r.dataset.i) === idx));
    ex.querySelector(".cur")?.scrollIntoView({ block: "nearest" });
  }
  const listShown = (): boolean => !plain() && (mode === "side" || open);
  function openExpand(): void { open = true; drawn.clear(); layout(); drawAround(cur); listK = -1; renderList();
    ex.querySelector(".cur")?.scrollIntoView({ block: "center" }); }
  function closeExpand(): void { if (!open) return; open = false; drawn.clear(); layout(); drawAround(cur); fitText(); }

  // ---------------------------------------------------------------- 手势
  //   阅读状态：
  //     点 slide = 下一句；字幕左边的大 ‹ 按键 = 上一句；点字幕中间 = 展开这块板的全部字幕
  //     横滑：手指往左 = 退一句，往右 = 进一句
  //     按住 ~0.3s 再左右拖 = 拖动定位，松手跳过去
  //     竖拖 = 进入浏览状态
  //   浏览状态（用户 12-06：拖完不弹回，点一下才进去）：
  //     胶片停在松手处，能接着拖，甩一下带惯性；对话框隐藏
  //     点哪张进哪张：当前这块板 → 接着原来那句；别的板 → 从那块板第一句；「回到刚才」按钮 = 回到拖之前那句
  let browsing = false, offset = 0, inertia = 0;
  let pinch: { d0: number; done: boolean } | null = null;
  const minOff = (): number => -((lec?.film.length ?? 1) - 1) * (H + GAP), maxOff = (): number => 0;
  function setOffset(o: number, anim = false): void {
    offset = o; strip.classList.toggle("anim", anim);
    strip.style.transform = `translateY(${o}px)`;
    const k = Math.round(-o / (H + GAP)); for (const e of [0, 1, -1, 2, -2]) void draw(k + e);
  }
  function enterBrowse(): void {
    if (open) { open = false; drawn.clear(); layout(); drawAround(cur); }   // 展开时拖：先收起，回来就是一行一行的模式
    browsing = true; app.classList.add("dragging"); offset = -cur * (H + GAP);
  }
  function exitBrowse(k: number): void {
    if (!lec) return;
    closeGrid(); browsing = false; cancelAnimationFrame(inertia); app.classList.remove("dragging");
    if (k === filmOfStep(idx)) goFilm(k, true); else { goFilm(k, true); show(firstStepOfFilm(lec, k), true); }
  }
  // ---------------------------------------------------------------- 纵览（网格）
  //   浏览再缩一级：整条胶片排成网格，横屏 4 列（很宽 5 列）、竖屏 2 列；当前这块板加框；缩略图下只写时间（slide 只放板书）
  //   进：浏览时的网格按钮 / Ctrl+滚轮往外（= 触控板捏合）/ 两指捏合 / G；出：点一张进那张，
  //       再按一次网格按钮或 G、Ctrl+滚轮往里、两指张开、Esc = 回到胶片；「回到刚才」= 回到原来那句
  let gridOpen = false, thumbW = 0, thumbJob = 0;
  function gridCols(): number { const vw = areaW(), vh = areaH(); return vw < vh ? 2 : vw >= 1600 ? 5 : 4; }
  function openGrid(): void {
    if (gridOpen || !lec) return;
    if (!browsing) enterBrowse();
    gridOpen = true; app.classList.add("grid");
    if (!gridG.childElementCount) lec.film.forEach((p, k) => {
      const cell = document.createElement("div"); cell.className = "cell"; cell.dataset.k = String(k);
      const sg = lec!.segments.find((x) => x.page === p);
      const label = document.createElement("div"); label.className = "t"; label.textContent = sg ? sg.start : lec!.hasTranscript ? "" : String(p + 1);
      cell.append(document.createElement("canvas"), label);
      cell.onclick = (e) => { e.stopPropagation(); exitBrowse(k); };
      gridG.appendChild(cell);
    });
    gridG.style.setProperty("--cols", String(gridCols()));
    const me = filmOfStep(idx);
    Array.from(gridG.children).forEach((c, k) => c.classList.toggle("cur", k === me));
    gridG.children[me]?.scrollIntoView({ block: "center" });
    void renderThumbs();
  }
  function closeGrid(): void {                             // 回到胶片，停在当前这块板
    if (!gridOpen) return;
    gridOpen = false; app.classList.remove("grid");
    if (browsing && lec) setOffset(-filmOfStep(idx) * (H + GAP));
  }
  async function renderThumbs(): Promise<void> {           // 缩略图按格子宽度画；从当前这块板往两边画
    if (!lec || !doc || !lib) return;
    const first = gridG.children[0]; if (!first) return;
    const w = Math.round(first.getBoundingClientRect().width * (window.devicePixelRatio || 1));
    if (!w || w === thumbW) return;
    thumbW = w; const job = ++thumbJob, g = gen, me = filmOfStep(idx);
    const order = lec.film.map((_, k) => k).sort((a, b) => Math.abs(a - me) - Math.abs(b - me));
    for (const k of order) {
      if (job !== thumbJob || g !== gen) return;
      const page = await doc.getPage(lec.film[k]! + 1), base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: w / base.width });
      const off = document.createElement("canvas"); off.width = vp.width; off.height = vp.height;
      await page.render({ canvasContext: off.getContext("2d")!, viewport: vp, annotationMode: lib.AnnotationMode.DISABLE }).promise;
      if (job !== thumbJob || g !== gen) return;
      const c = gridG.children[k]?.firstChild as HTMLCanvasElement | null; if (!c) return;
      c.width = off.width; c.height = off.height; c.getContext("2d")!.drawImage(off, 0, 0);
    }
  }

  // ---------------------------------------------------------------- 输入（只接一次；没开着讲义、或者宿主说不归阅读器时不理）
  interface Stroke { x: number; y: number; t: number; mode: "tap" | "scrub" | "film" | "swipe"; from: number; base: number; trail: [number, number][]; zone: "box" | "slide"; timer?: ReturnType<typeof setTimeout>; target?: number }
  let st: Stroke | null = null;
  const scrubTo = (j: number): void => {
    if (!lec || !st) return;
    j = Math.max(0, Math.min(lec.steps.length - 1, j)); st.target = j;
    const x = lec.steps[j]!, n = segOfStep(lec, j), sg = n >= 0 ? lec.segments[n] : undefined;
    if (x.k !== cur) goFilm(x.k, true);
    (card.querySelector(".t") as HTMLElement).textContent = lec.hasTranscript ? `${fmt(x.t)} · ${j + 1}/${lec.steps.length}` : `${j + 1}/${lec.steps.length}`;
    const ttl = card.querySelector(".ttl") as HTMLElement; ttl.textContent = sg ? sg.title : ""; renderMath(ttl);
    (card.querySelector(".ln") as HTMLElement).textContent = x.line >= 0 ? lec.lines[x.line]!.text : "";
    fill.style.width = (100 * progressOfStep(lec, j)) + "%";
  };
  const dropStroke = (): void => { if (st) { clearTimeout(st.timer); st = null; card.style.display = "none"; } };
  app.addEventListener("pointerdown", (e) => {
    const target = e.target as HTMLElement;
    if (!lec || pinch || menuShown() || target.closest("#bar, .nav, #expand, #gridView")) return;
    if (e.pointerType !== "mouse" && d.blocked()) return;
    cancelAnimationFrame(inertia);
    st = { x: e.clientX, y: e.clientY, t: performance.now(), mode: "tap", from: idx, base: offset, trail: [[e.clientY, performance.now()]],
           zone: target.closest("#box") ? "box" : "slide" };
    if (!browsing) st.timer = setTimeout(() => { if (st && st.mode === "tap") { st.mode = "scrub"; card.style.display = "block"; scrubTo(st.from); } }, HOLD_MS);
  });
  window.addEventListener("pointermove", (e) => {
    if (!st || !lec) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    st.trail.push([e.clientY, performance.now()]); if (st.trail.length > 6) st.trail.shift();
    if (st.mode === "tap" && Math.hypot(dx, dy) > 12) {
      clearTimeout(st.timer);
      if (browsing) st.mode = "film";
      else {
        st.mode = Math.abs(dy) > Math.abs(dx) ? "film" : "swipe";
        if (st.mode === "film") { enterBrowse(); st.base = offset; }
      }
    }
    if (st.mode === "film") {
      let o = st.base + dy;
      if (o > maxOff()) o = maxOff() + (o - maxOff()) / 3;   // 两头阻尼
      if (o < minOff()) o = minOff() + (o - minOff()) / 3;
      setOffset(o);
    } else if (st.mode === "scrub") scrubTo(st.from + Math.round(dx / areaW() / SCRUB_FULL * lec.steps.length));
  });
  window.addEventListener("pointerup", (e) => {
    if (!st) return;
    clearTimeout(st.timer);
    const dx = e.clientX - st.x, m = st.mode, target = st.target, trail = st.trail, zone = st.zone;
    st = null;
    if (!lec) return;
    if (m === "scrub") { card.style.display = "none"; show(target ?? idx); return; }
    if (m === "film") {                                  // 不吸附：停在松手处，带惯性
      const [y0, t0] = trail[0]!, [y1, t1] = trail[trail.length - 1]!;
      let v = t1 > t0 ? (y1 - y0) / (t1 - t0) * 16 : 0;   // px / 帧
      const step = (): void => {
        v *= 0.94; const o = offset + v;
        if (o > maxOff() || o < minOff()) { setOffset(Math.max(minOff(), Math.min(maxOff(), o)), true); return; }
        setOffset(o); if (Math.abs(v) > 0.4) inertia = requestAnimationFrame(step);
      };
      if (offset > maxOff() || offset < minOff()) setOffset(Math.max(minOff(), Math.min(maxOff(), offset)), true);
      else inertia = requestAnimationFrame(step);
      return;
    }
    if (browsing) {                                      // 浏览状态里点一下 = 进这张
      const top = stage.getBoundingClientRect().top;
      exitBrowse(Math.max(0, Math.min(lec.film.length - 1, Math.floor((e.clientY - top - offset) / (H + GAP)))));
      return;
    }
    if (m === "swipe") {
      if (Math.abs(dx) >= SWIPE_PX) show(idx + (dx < 0 ? -1 : 1));   // 手指往左 = 回退
      return;
    }
    if (zone === "box") { openExpand(); return; }        // 点字幕中间 = 展开这块板的全部字幕
    const l = linkAt(e.clientX, e.clientY);              // 点到 slide 上的链接（比如时间表的一行）= 跳过去
    if (l) { void followLink(l); return; }
    show(idx + 1);                                       // 点 slide = 下一句
  });
  $("#box .prev").addEventListener("click", (e) => { e.stopPropagation(); show(idx - 1); });
  $("#ret").addEventListener("click", (e) => { e.stopPropagation(); if (lec) exitBrowse(filmOfStep(idx)); });
  $("#gridBtn").addEventListener("click", (e) => { e.stopPropagation(); if (gridOpen) closeGrid(); else openGrid(); });

  // 滚轮（用户 12-07：按鼠标停在哪里分，同触屏按 slide / 按字幕框）
  //   字幕框上：往下滚 = 下一句，往上 = 上一句。鼠标一格（一次事件 ≥50px）走一句；
  //     触控板是一串小事件：攒到 60px 走一句，这一下划完（停 200ms）之前不再走，免得一划跳好几句
  //   字幕列表（展开 / 宽屏右栏）、纵览、时间表：浏览器自己滚
  //   slide 上（或已在浏览）：进入浏览，胶片跟着滚轮连续走；点一张进那张
  //   左右（触控板横划）：同触屏横滑，手指往左 = 退一句
  //   Ctrl+滚轮（触控板捏合也是它）：往外 = 纵览，往里 = 回到胶片
  let wAcc = 0, wLock = false, wQuiet: ReturnType<typeof setTimeout> | undefined, zoomUntil = 0;
  const stepWheel = (delta: number, big: boolean): void => {
    clearTimeout(wQuiet); wQuiet = setTimeout(() => { wAcc = 0; wLock = false; }, 200);
    if (big) { show(idx + (delta > 0 ? 1 : -1)); return; }
    if (wLock) return;
    wAcc += delta; if (Math.abs(wAcc) >= 60) { show(idx + (wAcc > 0 ? 1 : -1)); wAcc = 0; wLock = true; }
  };
  app.addEventListener("wheel", (e) => {
    if (!lec || menuShown()) return;
    const target = e.target as HTMLElement;
    const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1, dx = e.deltaX * k, dy = e.deltaY * k;
    if (e.ctrlKey) {
      e.preventDefault();
      if (performance.now() < zoomUntil || Math.abs(dy) < 1) return;
      zoomUntil = performance.now() + 450;
      if (dy > 0) openGrid(); else closeGrid();
      return;
    }
    if (gridOpen || target.closest("#expand")) return;
    e.preventDefault();
    if (!browsing && Math.abs(dx) > Math.abs(dy)) { stepWheel(-dx, Math.abs(dx) >= 50); return; }
    if (!browsing && target.closest("#box")) { stepWheel(dy, Math.abs(dy) >= 50); return; }
    if (!browsing) enterBrowse();
    cancelAnimationFrame(inertia);
    setOffset(Math.max(minOff(), Math.min(maxOff(), offset - dy)));
  }, { passive: false });

  // 两指捏合：并拢 = 纵览，张开 = 回到胶片
  const touches = new Map<number, [number, number]>();
  const spread = (): number => { const [a, b] = [...touches.values()]; return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || !lec || !d.active() || !app.contains(e.target as Node) || d.blocked()) return;   // 白板上的两指是白板的
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) { pinch = { d0: spread(), done: false }; dropStroke(); }
  }, true);
  window.addEventListener("pointermove", (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (!pinch || pinch.done || touches.size !== 2 || !pinch.d0) return;
    const r = spread() / pinch.d0;
    if (!gridOpen && r < 0.7) { openGrid(); pinch.done = true; }
    else if (gridOpen && r > 1.4) { closeGrid(); pinch.done = true; }
  }, true);
  const lift = (e: PointerEvent): void => { touches.delete(e.pointerId); if (touches.size < 2 && pinch && !touches.size) pinch = null; };
  window.addEventListener("pointerup", lift, true);
  window.addEventListener("pointercancel", lift, true);
  ex.addEventListener("click", (e) => { if (!(e.target as HTMLElement).closest(".row") && mode === "stack") closeExpand(); });
  stage.addEventListener("mousemove", (e) => { stage.style.cursor = !browsing && linkAt(e.clientX, e.clientY) ? "pointer" : ""; });
  window.addEventListener("pointercancel", dropStroke);
  document.addEventListener("keydown", (e) => {
    if (!lec || !d.active() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement | null)?.closest?.("textarea, input, [contenteditable]")) return;   // 在白板的文字框里打字
    if (menuShown()) { if (e.key === "Escape") { e.preventDefault(); d.menu.style.display = "none"; } return; }
    if (open && e.key === "Escape") { e.preventDefault(); closeExpand(); return; }
    if (e.key === "g" || e.key === "G") { if (gridOpen) closeGrid(); else openGrid(); return; }
    if (gridOpen) { if (e.key === "Escape") { e.preventDefault(); closeGrid(); } return; }
    if (browsing) { if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); exitBrowse(Math.max(0, Math.min(lec.film.length - 1, Math.round(-offset / (H + GAP))))); } return; }
    if (["ArrowRight", " ", "PageDown", "Enter"].includes(e.key)) { e.preventDefault(); show(idx + 1); }
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); show(idx - 1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); show(firstStepOfFilm(lec, Math.min(lec.film.length - 1, cur + 1))); }
    else if (e.key === "ArrowUp") { e.preventDefault(); show(firstStepOfFilm(lec, Math.max(0, cur - 1))); }
  });
  function relayout(): void {
    if (!lec) return;
    drawn.clear(); layout(); drawAround(cur); listK = -1; if (listShown()) renderList(); fitText();
    if (browsing) setOffset(Math.max(minOff(), Math.min(maxOff(), offset)));
    if (gridOpen) { gridG.style.setProperty("--cols", String(gridCols())); void renderThumbs(); }
  }
  let rt: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(relayout, 200); });

  // ---------------------------------------------------------------- 开 / 关
  function reset(): void {
    gen++;
    dropStroke(); cancelAnimationFrame(inertia);
    const old = doc; doc = null; lec = null;
    if (old) void old.destroy().catch(() => {});
    idx = 0; cur = 0; offset = 0; links = []; drawn.clear(); drawSeq.length = 0;
    open = false; browsing = false; gridOpen = false; thumbW = 0; thumbJob++; listK = -1; pinch = null; touches.clear();
    app.classList.remove("dragging", "grid", "side", "plain");
    strip.innerHTML = ""; gridG.innerHTML = ""; ex.innerHTML = ""; panel.innerHTML = ""; segEl.innerHTML = "";
    who.textContent = ""; text.textContent = ""; posEl.textContent = ""; fill.style.width = "0%";
    d.menu.style.display = "none"; card.style.display = "none";
  }
  async function load(bytes: Uint8Array, at: { page: number; line: number } | null): Promise<void> {
    reset();
    const g = gen;
    lib ??= await d.pdfjs();
    const pdf = await lib.getDocument({ data: bytes }).promise;
    if (g !== gen) { void pdf.destroy().catch(() => {}); return; }
    let built: Lecture;
    try {
      const att = await pdf.getAttachments();
      const raw = att?.["transcript.json"]?.content;
      built = buildLecture(raw ? parseTranscript(raw) : null, pdf.numPages);
      const p1 = (await pdf.getPage(1)).getViewport({ scale: 1 }); ratio = p1.width / p1.height;
    } catch (e) { void pdf.destroy().catch(() => {}); throw e; }
    if (g !== gen) { void pdf.destroy().catch(() => {}); return; }
    doc = pdf; lec = built;
    for (let k = 0; k < built.film.length; k++) strip.appendChild(document.createElement("canvas"));
    buildBar(); buildMenu();
    idx = stepOfPlace(built, at);
    await Promise.all(built.front.map((_, k) => readLinks(k)));          // 时间表上的链接一打开就能点
    if (g !== gen) return;
    cur = filmOfStep(idx); layout(); show(idx, false);
    const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 300));
    idle(() => { if (g === gen && lec) lec.film.forEach((_, k) => void draw(k)); });   // 空闲时把整条胶片画完
  }
  return {
    load, close: reset, isOpen: () => !!lec, relayout,
    place: () => (lec ? placeOfStep(lec, idx) : null),
    closeMenu: () => { if (!menuShown()) return false; d.menu.style.display = "none"; return true; },
  };
}
