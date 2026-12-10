// 白板停靠窗（白板工单第 5 件）：讲义旁边停一块白板，推公式用。引擎是 @internal/whiteboard（源在 ScratchPad 仓，由 ScratchPad 维护）。
//   竖屏：讲义在上、白板在下；横屏：讲义在左、白板在右（横屏先给一个能用的摆法，细调放后面）。
//   中间一条分界条，拖着调大小；开关是阅读器顶条左边书架旁的那个钮。
//   笔在白板上写的时候（落笔到抬笔后 600 毫秒，引擎报），讲义不认触摸和笔：手掌搁在讲义上不翻句。
//   一讲一副白板。这一件只在内存里：刷新页面就没了。存下来是第 6 件（每一讲一个小文件，经同步库）。
// 这个文件只碰自己那块 DOM（index.html 的 #board）和 body 上的两个 class；不碰 store。
// created 2026-12-10 by Claude Opus 5.5
import { Whiteboard, type ToolName, type KatexLike } from "@internal/whiteboard";
import { t } from "./i18n/index.ts";
import { deviceKvGet, deviceKvSet } from "./device-kv.ts";

export interface BoardDockDeps {
  /** index.html 的 #board。 */
  root: HTMLElement;
  /** 阅读器顶条上的开关钮。 */
  toggle: HTMLElement;
  /** 阅读区的尺寸变了（开关、拖完分界条、转屏）。 */
  relayoutReader: () => void;
}
export interface BoardDock {
  /** 换了一讲（null = 没有开着的讲义：停靠窗收起来）。上一讲的白板留在内存里。 */
  showLecture(name: string | null): void;
  /** 讲义改名、搬家：那一讲的白板跟着走。 */
  renamed(from: string, to: string): void;
  /** 笔正在白板上写。 */
  penWriting(): boolean;
  isOpen(): boolean;
  /** 换了主题之后叫。 */
  refreshTheme(): void;
}

const KV_OPEN = "board-open", KV_SIZE_STACK = "board-size-stack", KV_SIZE_SIDE = "board-size-side";
const MIN = 0.2, MAX = 0.8, DEFAULT_STACK = 0.45, DEFAULT_SIDE = 0.45;
const TOOLS: ToolName[] = ["pen", "eraser", "select", "text"];

export function createBoardDock(d: BoardDockDeps): BoardDock {
  const root = d.root, body = document.body;
  const host = root.querySelector(".board-host") as HTMLElement;
  const split = root.querySelector(".board-split") as HTMLElement;
  const btn = (name: string): HTMLButtonElement => root.querySelector(`[data-act="${name}"]`) as HTMLButtonElement;
  const pageLabel = root.querySelector(".board-page") as HTMLElement;

  let wb: Whiteboard | null = null;
  let lecture: string | null = null;
  const decks = new Map<string, Uint8Array>();          // 不是开着的那几讲的白板（只在内存里，第 6 件接存储）
  let open = deviceKvGet(KV_OPEN) === "1";

  const side = (): boolean => window.innerWidth > window.innerHeight;
  function sizeOf(isSide: boolean): number {
    const v = parseFloat(deviceKvGet(isSide ? KV_SIZE_SIDE : KV_SIZE_STACK) ?? "");
    return Number.isFinite(v) ? Math.max(MIN, Math.min(MAX, v)) : isSide ? DEFAULT_SIDE : DEFAULT_STACK;
  }
  function applySize(frac: number): void {
    const s = side();
    body.style.setProperty("--board-size", Math.round(frac * (s ? window.innerWidth : window.innerHeight)) + "px");
  }
  /** 摆好：body 上的 class 和尺寸。返回摆法变没变。 */
  function arrange(): boolean {
    const shown = open && !!lecture;
    const before = body.className;
    body.classList.toggle("board-open", shown);
    body.classList.toggle("board-side", shown && side());
    root.classList.toggle("hidden", !shown);
    d.toggle.setAttribute("aria-pressed", shown ? "true" : "false");
    if (shown) applySize(sizeOf(side()));
    return before !== body.className;
  }

  function ensureBoard(): Whiteboard {
    if (wb) return wb;
    const katex = (window as unknown as { katex?: KatexLike }).katex ?? null;
    wb = new Whiteboard(host, {
      katex,
      textPlaceholder: t("board.textPlaceholder"),
      onToolChange: reflectTool,
      onHistoryChange: reflectHistory,
      onPageChange: reflectPages,
    });
    wb.configure({ tool: "pen", singleFingerDraw: false });   // 同 ScratchPad 的默认：单指不写（防手掌），平移、缩放走两指
    wb.load(lecture ? decks.get(lecture) ?? null : null);
    if (lecture) decks.delete(lecture);
    reflectTool(wb.settings.tool); reflectHistory(); reflectPages();
    return wb;
  }
  function reflectTool(tool: ToolName): void {
    for (const n of TOOLS) btn(n).setAttribute("aria-pressed", n === tool ? "true" : "false");
  }
  function reflectHistory(): void {
    btn("undo").disabled = !wb?.canUndo();
    btn("redo").disabled = !wb?.canRedo();
  }
  function reflectPages(): void {
    if (!wb) return;
    const ids = wb.pageIds, at = ids.indexOf(wb.currentPageId);
    pageLabel.textContent = `${at + 1}/${ids.length}`;
    btn("prev").disabled = at <= 0;
    btn("next").disabled = at >= ids.length - 1;
  }

  /** 把开着的那一讲的白板收进内存（空的不留）。 */
  function stash(): void {
    if (!wb || !lecture) return;
    const c = wb.itemCounts;
    if (c.strokes || c.texts || wb.pageIds.length > 1) decks.set(lecture, wb.save());
    else decks.delete(lecture);
  }

  function setOpen(v: boolean): void {
    open = v; deviceKvSet(KV_OPEN, v ? "1" : null);
    if (v && lecture) ensureBoard();
    if (!v) wb?.cancelAllPointers();
    arrange(); d.relayoutReader(); wb?.resize();
  }
  d.toggle.addEventListener("click", (e) => { e.stopPropagation(); setOpen(!open); });

  // ── 工具条 ──
  for (const n of TOOLS) btn(n).addEventListener("click", () => ensureBoard().configure({ tool: n }));
  btn("undo").addEventListener("click", () => wb?.undo());
  btn("redo").addEventListener("click", () => wb?.redo());
  btn("clear").addEventListener("click", () => wb?.clearPage());        // 进 undo，不问
  btn("add").addEventListener("click", () => wb?.addPage());
  const turn = (by: number): void => {
    if (!wb) return;
    const ids = wb.pageIds, id = ids[ids.indexOf(wb.currentPageId) + by];
    if (id) wb.openPage(id);
  };
  btn("prev").addEventListener("click", () => turn(-1));
  btn("next").addEventListener("click", () => turn(1));

  // ── 分界条：拖着调大小，松手才让讲义重排（重排要重画 slide） ──
  let dragging: number | null = null;
  split.addEventListener("pointerdown", (e) => {
    if (dragging !== null) return;
    dragging = e.pointerId; split.setPointerCapture(e.pointerId); split.classList.add("active"); e.preventDefault();
  });
  split.addEventListener("pointermove", (e) => {
    if (e.pointerId !== dragging) return;
    const s = side();
    const frac = s ? (window.innerWidth - e.clientX) / window.innerWidth : (window.innerHeight - e.clientY) / window.innerHeight;
    const v = Math.max(MIN, Math.min(MAX, frac));
    deviceKvSet(s ? KV_SIZE_SIDE : KV_SIZE_STACK, v.toFixed(3));
    applySize(v);
  });
  const endDrag = (e: PointerEvent): void => {
    if (e.pointerId !== dragging) return;
    dragging = null; split.classList.remove("active");
    d.relayoutReader(); wb?.resize();
  };
  split.addEventListener("pointerup", endDrag);
  split.addEventListener("pointercancel", endDrag);

  // ── 页面级信号 ──
  window.addEventListener("resize", () => { if (arrange() || open) wb?.resize(); });   // 讲义自己听 resize，200 毫秒后重排
  window.visualViewport?.addEventListener("resize", () => wb?.resize());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") wb?.cancelAllPointers(); });
  window.addEventListener("blur", () => wb?.cancelAllPointers());
  // 撤销重做的快捷键：白板开着、焦点不在输入框里时
  document.addEventListener("keydown", (e) => {
    if (!wb || !open || !lecture || e.defaultPrevented || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    if ((e.target as HTMLElement | null)?.closest?.("textarea, input, [contenteditable]")) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); wb.undo(); }
    else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); wb.redo(); }
  });

  arrange();
  return {
    showLecture(name) {
      if (name === lecture) return;
      stash();
      lecture = name;
      if (wb && name) { wb.load(decks.get(name) ?? null); decks.delete(name); reflectPages(); reflectHistory(); }
      else if (wb && !name) wb.load(null);
      if (open && name) ensureBoard();
      if (arrange()) d.relayoutReader();
      if (open && name) wb?.resize();
    },
    renamed(from, to) {
      if (lecture === from) lecture = to;
      const b = decks.get(from); if (b) { decks.delete(from); decks.set(to, b); }
    },
    penWriting: () => !!wb && wb.penWriting,
    isOpen: () => open && !!lecture,
    refreshTheme: () => wb?.refreshTheme(),
  };
}
