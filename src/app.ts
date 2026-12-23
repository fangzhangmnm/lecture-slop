// 组合根：把 store 接缝 / 书架屏 / 阅读器 / 设置 / PWA 壳接成一个 app。created 2026-12-09 by Claude Fable 5.2（接线照 JustReadBooks src/app.ts）
// 这里只有接线与事件编排，没有业务规则（规则住各模块头注释）。
import { APP_VERSION } from "./version.ts";
import { COLLECTIONS, CLIENT_ID, FOREGROUND_POLL_MS, WAKE_RECHECK_AFTER_MS, PDFJS_URL, PDFJS_WORKER_URL } from "./config.ts";
import { cloudOnline, createCloudWatch, isCloudOff, onCloudOffChange, rawOnline } from "./cloud-watch.ts";
import { createOfflineBar } from "./offline-bar.ts";
import { LECTURE_SUFFIX } from "./identifiers.ts";
import { initI18n, t, lang, setLang, LANGS, LANG_NAME, type Lang } from "./i18n/index.ts";
import { initErrorBadge, reportError, errorLog } from "./error-badge.ts";
import { initDiagLog, note as diagNote, entries as diagEntries } from "./diag-log.ts";
import { initSheets, openConfirmSheet, openChoiceSheet, openInputSheet, withBusy, cancelOpenSheet } from "./sheets.ts";
import { configureFloors, togglePopupMenu, currentPopupMenu, closePopupMenu } from "@internal/workbench-elements";
import { humanSize, type GalleryView } from "@internal/gallery";
import { auth, initCollections, reconcileCollections, flushCollections, requireStore, requestStoragePersistence, setActiveBookName } from "./app-store.ts";
import { openLecture, refreshLectureInBackground, offloadLecture, uploadLecture, renameLecture, stemOf, splitPath, isLectureName, NotPdfError } from "./lectures.ts";
import { getPosition, notePosition, markOpened, movePosition, flushPosition, keepalivePosition, recentLectures } from "./reading-position.ts";
import { createVnReader, type PdfJs } from "./reader/vn.ts";
import { createBoardDock } from "./board-dock.ts";
import { lectureSidecar, unpushedSidecarCount, type SidecarNotice } from "./lecture-sidecar.ts";
import { isSidecarPath } from "./identifiers.ts";
import { initGalleryHost, shelfLayout } from "./gallery-host.ts";
import { initPwaShell } from "./pwa-shell.ts";
import { runFactoryReset } from "./factory-reset.ts";
import { holdUntilSettled } from "./settle-hold.ts";
import { setStoreQuietStatus } from "./store-ui.ts";
import { deviceKvGet, deviceKvSet } from "./device-kv.ts";
import { createNav, shelfPlace, lecturePlace, type Place, type ShelfPlace } from "./nav.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// ── 早期初始化（DOM 已就绪：module 默认 deferred）──
initI18n();
const toastEl = $("toast");
let toastTimer: ReturnType<typeof setTimeout> | null = null;
/** 瞬时状态：底部 toast，3s 淡出（错误 8s），空串立即收。 */
function setStatus(text: string, opts: { error?: boolean } = {}): void {
  if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  toastEl.textContent = text;
  toastEl.classList.toggle("error", !!opts.error);
  toastEl.classList.toggle("show", !!text);
  if (text) toastTimer = setTimeout(() => { toastEl.classList.remove("show"); toastTimer = null; }, opts.error ? 8000 : 3000);
}
initErrorBadge({ status: (text) => setStatus(text), dismissHint: () => t("err.dismissHint") });
initDiagLog();
initSheets({ ok: t("common.ok"), cancel: t("common.cancel") });
setStoreQuietStatus((text) => setStatus(text));
configureFloors({ toolbarBottom: () => 0 });   // 没有顶栏
console.log("[lecture-slop] build:", APP_VERSION);
$("settingsBuild").textContent = APP_VERSION;

// ── 主题（device-kv，设备属性不跟云）──
type Theme = "auto" | "day" | "night";
const KV_THEME = "theme", KV_LAST_OPEN = "last-open";
function theme(): Theme { const v = deviceKvGet(KV_THEME); return v === "day" || v === "night" ? v : "auto"; }
function applyTheme(v: Theme): void { deviceKvSet(KV_THEME, v === "auto" ? null : v); document.documentElement.dataset.theme = v; }
applyTheme(theme());

// ── 阅读器 ──
const vnEl = $("vn"), landingEl = $("landing"), settingsView = $("settingsView");
/** 正开着的那一讲（身份 = 路径）。 */
let current: string | null = null;
const activeName = () => current;
/** 整屏的东西（书架 / 设置 / 弹面 / 菜单）开着时，键盘和手势不归阅读器。 */
function modalOpen(): boolean { return !!document.querySelector('[role="dialog"]:not(.hidden):not([hidden])') || !!currentPopupMenu(); }
let pdfjsP: Promise<PdfJs> | null = null;
/** pdf.js 在 vendor/ 里，用到才加载（地址写成变量：不让 esbuild 打进 bundle，worker 要一个真的网址）。 */
function loadPdfjs(): Promise<PdfJs> {
  return (pdfjsP ??= (async () => {
    const url = new URL(PDFJS_URL, document.baseURI).href;
    const lib = (await import(url)) as PdfJs;
    lib.GlobalWorkerOptions.workerSrc = new URL(PDFJS_WORKER_URL, document.baseURI).href;
    return lib;
  })().catch((e) => { pdfjsP = null; throw e; }));
}
const reader = createVnReader({
  root: vnEl, menu: $("vnMenu"),
  pdfjs: loadPdfjs,
  onPlace: (place) => { if (current) notePosition(current, place); },
  active: () => !!current && !modalOpen(),
  blocked: () => board.penWriting(),
  text: { lecturer: t("vn.lecturer"), audience: t("vn.audience"), erratum: t("vn.erratum"), collapse: t("vn.collapse") },
});
// 白板停靠窗（白板工单第 5 件）：一讲一副，存在这一讲的 sidecar 里（第 6 件，src/lecture-sidecar.ts）
const board = createBoardDock({ root: $("board"), toggle: $("boardBtn"), relayoutReader: () => reader.relayout(), storage: lectureSidecar });
const SIDECAR_NOTICE: Record<SidecarNotice, Parameters<typeof t>[0]> = { "unreadable": "sidecar.unreadable", "slot-unreadable": "sidecar.slotUnreadable", "save-failed": "sidecar.saveFailed", "not-synced": "sidecar.notSynced" };
lectureSidecar.wire({ notice: (kind) => setStatus(t(SIDECAR_NOTICE[kind]), { error: true }), replaced: (lecture) => board.reload(lecture) });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => board.refreshTheme());
function renderMain(): void {
  board.showLecture(current);
  vnEl.classList.toggle("hidden", !current);
  landingEl.classList.toggle("hidden", !!current);
}
function closeLecture(): void { reader.close(); current = null; setActiveBookName(null); renderMain(); }

// 首开下载进度（不是模态：可回书架，下载继续、变本机副本）
const progressEl = $("openProgress"), progressText = $("openProgressText"), progressFill = $("openProgressFill");
function showProgress(done: number, total: number): void {
  progressEl.classList.remove("hidden");
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : null;
  progressText.textContent = pct == null ? t("vn.downloadingUnknown") : t("vn.downloading", { pct });
  progressFill.style.width = `${pct ?? 0}%`;
}
function hideProgress(): void { progressEl.classList.add("hidden"); }
$("openProgressCancel").addEventListener("click", () => { hideProgress(); goShelf(); });

/** 开不了的讲义：本机「上次那一讲」指针清掉（不然每次启动白试一次），这次打开期间从「继续读」条摘掉（位置条目不删——可能只是离线够不着）。 */
const recentHidden = new Set<string>();
function forgetFailedOpen(name: string): void { if (deviceKvGet(KV_LAST_OPEN) === name) deviceKvSet(KV_LAST_OPEN, null); recentHidden.add(name); }
let openSeq = 0;
/** 把字节交给阅读器。抛 = 这份字节开不了。 */
async function showBytes(name: string, blob: Blob): Promise<void> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const at = getPosition(name);
  vnEl.classList.remove("hidden"); landingEl.classList.add("hidden");   // 阅读器要量自己的尺寸：先露出来再排
  await reader.load(bytes, at ? { page: at.page, line: at.line } : null);
}
/** 打开一讲（本机有就秒开，后台追新）。返回 true = 已切过去。 */
async function openByName(name: string, opts: { size?: number; allowBig?: boolean; quiet?: boolean } = {}): Promise<boolean> {
  if (!isLectureName(name)) { setStatus(t("vn.notPdf"), { error: true }); return false; }
  if (current === name && reader.isOpen()) return true;
  const seq = ++openSeq;
  if (!opts.quiet) setStatus(t("vn.opening", { name: stemOf(name) }));
  let r;
  try { r = await openLecture(name, { ...(opts.size != null ? { size: opts.size } : {}), ...(opts.allowBig ? { allowBig: true } : {}), onProgress: showProgress }); }
  catch (e) { hideProgress(); reportError(e, "error"); return false; }
  finally { if (seq === openSeq) hideProgress(); }
  if (seq !== openSeq) return false;   // 期间又开了别的
  if (r.kind === "too-big") {
    const ok = await openConfirmSheet(t("vn.bigTitle"), t("vn.bigMsg", { name: stemOf(name), size: humanSize(r.size) }), { okLabel: t("vn.bigOpen") });
    return ok ? openByName(name, { ...opts, allowBig: true }) : false;
  }
  if (r.kind === "unavailable") { setStatus(t("vn.unavailable"), { error: true }); forgetFailedOpen(name); return false; }
  void flushPosition();   // 上一讲的位置推云走后台；不在切换路径上等网络
  const before = current;
  current = name;   // 阅读器 load 时会报第一步的位置：得先知道是哪一讲
  try { await showBytes(name, r.blob); }
  catch (e) {
    current = before && before !== name ? null : before; reader.close(); renderMain();
    reportError(e, "log"); setStatus(t("vn.bad", { e: String((e as Error)?.message ?? e) }), { error: true }); forgetFailedOpen(name); return false;
  }
  if (seq !== openSeq) return false;
  setActiveBookName(name); deviceKvSet(KV_LAST_OPEN, name);
  markOpened(name);
  renderMain();
  if (!opts.quiet) setStatus("");
  diagNote("lecture", `open "${name}" fromLocal=${r.fromLocal} bytes=${r.blob.size}`);
  void refreshCurrent();   // 后台追新（不阻塞首帧）
  return true;
}

/** 后台追新：库把本机副本换成了云端新版 → 重新装进阅读器，停在原来的页和句上（讲义那一侧重做了一版时会走到）。 */
let refreshing: Promise<void> | null = null;
function refreshCurrent(opts: { askCloud?: boolean } = {}): Promise<void> {
  if (!current || !auth.isSignedIn() || !cloudOnline()) return Promise.resolve();
  if (refreshing) return opts.askCloud ? refreshing.then(() => refreshCurrent(opts)) : refreshing;   // 正在跑的那次可能信了清单：要问云端的排在它后面再跑一次
  const name = current;
  refreshing = (async () => {
    try {
      const r = await refreshLectureInBackground(name, opts.askCloud ? { askCloud: true } : undefined);
      if (r.status !== "fast-forwarded" || current !== name) return;
      const again = await openLecture(name);
      if (again.kind !== "ok" || current !== name) return;
      await showBytes(name, again.blob);
      setStatus(t("st.refreshed")); diagNote("lecture", `swapped to the newer cloud version "${name}"`);
    } catch (e) { reportError(e, "log"); }
  })().finally(() => { refreshing = null; });
  return refreshing;
}

// ── 后退、前进（src/nav.ts：历史记录里的每一条 = 一屏）──
/** 登录库开机那一步完了没有。没完之前不动网址：登录回程的网址上带着它要读的东西。 */
let authBootDone = false;
/** 下一次摆书架时直接进「要处理的」视图。 */
let wantAttention = false;
/** 把界面摆成这一屏（后退、前进到了某一条，或者「回去」的钮）。false = 讲义打不开。 */
async function showPlace(p: Place): Promise<boolean> {
  if (p.scene === "lecture") {
    if (!(await openByName(p.name, { quiet: true }))) return false;
    hideSettings(); galleryHost.close();
    return true;
  }
  await galleryHost.open({ folder: p.folder, view: p.view });
  showLibraryView(p.view);
  if (p.settings) showSettings(); else hideSettings();
  if (wantAttention) { wantAttention = false; galleryHost.setAttentionOnly(true); }
  return true;
}
/** 浮着的东西开着时按后退：收掉一层，屏不换。忙碌遮罩、库自己弹的面收不掉，也算（这一下后退不换屏）。 */
function dismissLayer(): boolean {
  if (currentPopupMenu()) { closePopupMenu(); return true; }
  if (reader.closeMenu()) return true;
  if (cancelOpenSheet()) return true;
  return !!document.querySelector('[role="dialog"]:not(.hidden):not([hidden]):not(#galleryFull):not(#settingsView)');
}
const nav = createNav({
  history,
  onPop: (listener) => window.addEventListener("popstate", listener),
  show: showPlace,
  fallback: (p) => shelfPlace(p.scene === "lecture" ? splitPath(p.name).dir : p.folder),
  dismissLayer,
  url: () => (authBootDone ? location.pathname + location.search : undefined),
  newRun: () => Math.random().toString(36).slice(2, 10),
});
/** 眼前这一条是书架就给它；不是（开机还没铺好）就按书架现在的文件夹编一个。 */
function shelfNow(): ShelfPlace { const p = nav.place(); return p?.scene === "shelf" ? p : shelfPlace(galleryHost.currentFolder()); }
/** 从讲义去书架（书架钮、下载进度条上的取消）：下面那一条是书架就等于按后退。 */
function goShelf(): void {
  const p = nav.place();
  if (!p) { void galleryHost.open(); return; }          // 开机还没铺好：只摆界面，历史由开机那一步铺
  if (p.scene === "shelf") { void showPlace(p); return; }
  nav.leave(shelfPlace(current ? splitPath(current).dir : galleryHost.currentFolder()), (under) => under.scene === "shelf");
}
/** 去书架的「要处理的」视图。 */
function goAttention(): void {
  if (!nav.place()) { void galleryHost.openAttention(); return; }
  wantAttention = true; goShelf();
}
/** 人点开了一讲、界面已经切过去：记进历史。眼前这一条本来就是讲义（读着的时候拖进来一份）= 改写这一条，不多加。 */
function noteLecture(name: string): void {
  const p = nav.place();
  if (!p) return;
  if (p.scene === "lecture") nav.amend(lecturePlace(name)); else nav.enter(lecturePlace(name));
}
/** 书架上的「回到阅读」和 Esc：回正开着的那一讲。 */
function backToLecture(): void {
  if (!current) return;
  noteLecture(current); hideSettings(); galleryHost.close();
}

// ── 书架屏 ──
const galleryHost = initGalleryHost({
  mountEl: $("galleryMount"), fullEl: $("galleryFull"),
  activeName,
  openLecture: async (name, size) => { const ok = await openByName(name, size != null ? { size } : {}); if (ok) noteLecture(name); return ok; },
  renameActive: renameActiveLecture,
  setActiveName: (name) => { if (current && current !== name) { current = name; setActiveBookName(name); deviceKvSet(KV_LAST_OPEN, name); } },   // 通常 store 的 onRenamed 已先处理；这里只兜底
  offloadLecture: async (name) => { try { await offloadLecture(name); setStatus(t("st.offloaded", { name: stemOf(name) })); if (current === name) closeLecture(); } catch (e) { reportError(e, "warning"); } },
  flushLocal: async () => { await flushCollections(); void flushPosition(); },   // 只等本机落盘；云端推送丢后台
  setStatus,
  currentDir: () => (current ? splitPath(current).dir : galleryHost?.currentFolder() ?? ""),
  onOpened: () => { renderRecent(); },
  onClosed: () => { reader.relayout(); },
  onFolderChanged: (folder) => { const p = nav.place(); if (p?.scene === "shelf" && p.folder !== folder) nav.enter({ ...p, folder }); },   // 人在书架里进了另一个文件夹
});
// 身份变更事件源 = store：无论谁发起的改名 / 移动，按路径键的伴生数据跟着搬：阅读位置、本机「上次那一讲」指针、正开着的那一讲的身份。
requireStore().files.onRenamed((from, to) => {
  if (isSidecarPath(from)) return;   // sidecar 自己跟着讲义搬家时库也会报：不是讲义
  lectureSidecar.renamed(from, to);
  movePosition(from, to);
  if (deviceKvGet(KV_LAST_OPEN) === from) deviceKvSet(KV_LAST_OPEN, to);
  board.renamed(from, to);
  if (current === from) { current = to; setActiveBookName(to); }
  const p = nav.place(); if (p?.scene === "lecture" && p.name === from) nav.amend(lecturePlace(to));
});
async function renameActiveLecture(): Promise<string | null> {
  if (!current) return null;
  const input = await openInputSheet(t("gal.title"), { defaultValue: stemOf(current) });
  if (input == null) return current;
  const r = await renameLecture(current, input);
  if ("cancelled" in r) { setStatus(t("st.renameCancelled")); return current; }   // 「旧的怎么办」面里选了取消：这次没动，不算失败
  if (r.ok) {
    if (r.name !== current) { current = r.name; setActiveBookName(r.name); deviceKvSet(KV_LAST_OPEN, r.name); setStatus(t("st.renamed", { name: stemOf(r.name) })); }
    if (r.oldKeptByUser) setStatus(t("st.renameOldKeptByUser")); else if (r.oldKept) setStatus(t("st.renameOldKept"), { error: true });
    return current;
  }
  setStatus("where" in r ? t("st.renameTaken", { loc: r.where === "local" ? t("st.locLocal") : t("st.locCloud") }) : t("st.renameFail", { e: r.error }), { error: true });
  return current;
}
$("landingOpenShelf").addEventListener("click", () => { goShelf(); });
vnEl.querySelector("#shelfBtn")!.addEventListener("click", (e) => { e.stopPropagation(); goShelf(); });
$("galleryBack").addEventListener("click", () => backToLecture());
$("gallerySettingsBtn").addEventListener("click", () => openSettings());
// 书架的回收站 / 备份箱：同一条栏上两个页签。列表、恢复、彻底删、清空全是图库包的；这里只有外壳（照读书）。
function showLibraryView(v: GalleryView): void {
  const bar = $("galleryAsideBar");
  bar.classList.toggle("hidden", v === "files");
  for (const tab of bar.querySelectorAll<HTMLElement>(".gallery-aside-tab")) { const on = tab.dataset.aside === v; tab.classList.toggle("is-on", on); tab.setAttribute("aria-selected", on ? "true" : "false"); }
}
/** 书架换视图。从文件进回收站 / 备份箱 = 往里一层；两个页签之间换 = 同一层；「回到书架」= 回去。 */
function openLibraryView(v: GalleryView): void {
  const p = nav.place();
  if (p?.scene !== "shelf") { galleryHost.setView(v); showLibraryView(v); return; }
  const to: ShelfPlace = { ...p, view: v };
  if (v === "files") { nav.leave(to); return; }
  galleryHost.setView(v); showLibraryView(v);
  if (p.view === "files") nav.enter(to); else nav.amend(to);
}
$("galleryTrashBtn").addEventListener("click", () => openLibraryView("trash"));
$("galleryTabTrash").addEventListener("click", () => openLibraryView("trash"));
$("galleryTabBackup").addEventListener("click", () => openLibraryView("backup"));
$("galleryAsideBack").addEventListener("click", () => openLibraryView("files"));
// 「继续读」条：跨夹最近几讲（reading-position 的 readAt）；宿主 chrome（图库包只订阅当前夹）
const recentEl = $("galleryRecent");
function renderRecent(): void {
  const rows = recentLectures(8).filter((r) => r.name !== current && !recentHidden.has(r.name)).slice(0, 6);
  recentEl.innerHTML = "";
  recentEl.hidden = rows.length === 0;
  if (!rows.length) return;
  const label = document.createElement("span"); label.className = "recent-label"; label.textContent = t("galx.recent"); recentEl.appendChild(label);
  for (const r of rows) {
    const b = document.createElement("button"); b.type = "button"; b.className = "recent-chip"; b.textContent = stemOf(r.name); b.title = r.name;
    b.addEventListener("click", () => { void openByName(r.name).then((ok) => { if (ok) { noteLecture(r.name); galleryHost.close(); } }); });
    recentEl.appendChild(b);
  }
}

// ── 云端（钮在书架顶栏；菜单 = 连接 / 断开 / 刷新）──
/** 微软后台还没登记（config.CLIENT_ID 空着）：不起登录、不问云端；书架和阅读照常，只存本机。 */
const cloudConfigured = CLIENT_ID !== "";
const galleryCloudBtn = $<HTMLButtonElement>("galleryCloudBtn"), galleryRefreshBtn = $<HTMLButtonElement>("galleryRefreshBtn");
const cloudWho = (): string => { const s = auth.getAuthState(); const a = s.account as { username?: string; name?: string } | null; return s.signedIn ? (a?.username || a?.name || t("auth.signedIn")) : ""; };
function renderCloudButton(): void {
  const s = auth.getAuthState();
  const offline = !cloudOnline();
  const state = s.signedIn ? (offline ? "offline" : "signedin") : "out";
  const who = cloudWho();
  const title = state === "signedin" ? t("cloud.titleIn", { who }) : state === "offline" ? t("cloud.titleOffline", { who }) : t("cloud.titleOut");
  galleryCloudBtn.dataset.cloudState = state;
  galleryCloudBtn.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#${state === "signedin" ? "cloud-synced" : state === "offline" ? "cloud-unavailable" : "cloud"}"/></svg>`;
  galleryCloudBtn.title = title; galleryCloudBtn.setAttribute("aria-label", title);
  galleryRefreshBtn.hidden = state !== "signedin";
}
async function refreshCloudNow(): Promise<void> {
  if (!cloudConfigured) return;
  if (!auth.isSignedIn() && cloudOnline()) { await auth.retrySilentSignIn().catch((e) => reportError(e, "log")); renderCloudButton(); }
  galleryHost.refresh(); void reconcileCollections().then(renderRecent); void refreshCurrent({ askCloud: true });
}
function openCloudMenu(anchor: HTMLElement): void {
  const s = auth.getAuthState(); const who = cloudWho();
  togglePopupMenu({
    anchor, align: "right",
    items: () => s.signedIn
      ? [{ id: "who", label: !cloudOnline() ? t("cloud.accountOffline", { who }) : t("cloud.account", { who }), icon: "cloud-synced", disabled: true },
         { id: "refresh", label: t("cloud.refresh"), icon: "refresh", hidden: !cloudOnline() },
         { id: "reconnect", label: t("offline.reconnect"), icon: "refresh", hidden: !(isCloudOff() && rawOnline()) },   // 判成连不上、浏览器说有网：手动再核一次
         { id: "signout", label: t("cloud.disconnect"), icon: "cloud-unavailable", danger: true, separatorBefore: true }]
      : [{ id: "who", label: t("cloud.notConnected"), icon: "cloud", disabled: true }, { id: "signin", label: t("cloud.connect"), icon: "cloud-upload" }],
    onPick: (id) => { if (id === "refresh") void refreshCloudNow(); else if (id === "reconnect") void watch.check("menu"); else if (id === "signout") void onSignOut(); else if (id === "signin") void onSignIn(); },
  });
}
galleryCloudBtn.addEventListener("click", (e) => { e.stopPropagation(); openCloudMenu(galleryCloudBtn); });
galleryRefreshBtn.addEventListener("click", () => { void refreshCloudNow(); });
/** 登录（两步手势，照 WeebPaint / 读书）：先落盘，再弹「去登录」，onPick 在 click 同步栈里起跳 redirect。 */
async function onSignIn(): Promise<boolean | null> {
  if (!cloudConfigured) { await openConfirmSheet(t("cloud.connect"), t("auth.notRegistered")); return null; }
  try { await flushCollections(); }
  catch (e) { reportError(new Error("[sign-in] flush before redirect failed — not navigating: " + String(e)), "error"); setStatus(t("auth.flushFailed"), { error: true }); return null; }
  const v = await openChoiceSheet<"go">(t("auth.readyTitle"), t("auth.readyMsg"), [{
    label: t("auth.go"), value: "go", primary: true,
    onPick: () => {
      setStatus(t("auth.redirecting"));
      void requestStoragePersistence();
      auth.signIn({ prompt: "select_account" }).catch((e) => { reportError(e); setStatus(t("auth.signInFailed", { e: e instanceof Error ? e.message : String(e) }), { error: true }); });
    },
  }]);
  return v === "go" ? true : null;
}
async function onSignOut(): Promise<void> {
  if (!(await openConfirmSheet(t("auth.signOutTitle"), t("auth.signOutMsg")))) return;
  await flushPosition(); await flushCollections();
  try { await auth.signOut(); setStatus(t("auth.signedOut")); } catch (e) { reportError(e); }
  renderCloudButton(); galleryHost.refresh();
}

// ── 上传（唯一的写路径：拖放 / 选文件 → lectures.uploadLecture，mode:"new"）──
const uploadInput = $<HTMLInputElement>("uploadInput"), dropOverlay = $("dropOverlay");
$("galleryUploadBtn").addEventListener("click", () => uploadInput.click());
uploadInput.addEventListener("change", () => { const fs = Array.from(uploadInput.files ?? []); uploadInput.value = ""; void uploadFiles(fs); });
let dragDepth = 0;
document.addEventListener("dragenter", (e) => { if (e.dataTransfer?.types.includes("Files")) { dragDepth++; dropOverlay.classList.remove("hidden"); } });
document.addEventListener("dragleave", () => { if (--dragDepth <= 0) { dragDepth = 0; dropOverlay.classList.add("hidden"); } });
document.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
document.addEventListener("drop", (e) => {
  dragDepth = 0; dropOverlay.classList.add("hidden"); if (!e.dataTransfer?.files.length) return; e.preventDefault();
  void uploadFiles(Array.from(e.dataTransfer.files));
});
async function uploadFiles(files: File[]): Promise<void> {
  const dir = galleryHost.isOpen() ? galleryHost.currentFolder() : (current ? splitPath(current).dir : "");
  let last: string | null = null;
  for (const f of files) {
    if (!f.name.toLowerCase().endsWith(LECTURE_SUFFIX) && f.type !== "application/pdf") { setStatus(t("st.notPdf", { name: f.name }), { error: true }); continue; }
    try {
      void requestStoragePersistence();
      const r = await withBusy(t("st.uploading"), () => uploadLecture(f, dir));
      setStatus(r.pushed ? t("st.uploaded", { name: stemOf(r.name) }) : t("st.uploadedLocal", { name: stemOf(r.name) }));
      last = r.name;
    } catch (e) {
      if (e instanceof NotPdfError) { setStatus(t("st.notPdf", { name: f.name }), { error: true }); continue; }
      reportError(e, "warning"); setStatus(t("st.uploadFail", { e: String((e as Error).message ?? e) }), { error: true });
    }
  }
  galleryHost.refresh();
  if (last && files.length === 1) { const ok = await openByName(last); if (ok) { noteLecture(last); galleryHost.close(); } }
}

// ── 设置面板 ──
function showSettings(): void { if (!settingsView.hidden) return; renderSettings(); settingsView.hidden = false; }
function hideSettings(): void { if (settingsView.hidden) return; settingsView.hidden = true; reader.relayout(); }
function openSettings(): void { showSettings(); if (nav.place()) nav.enter({ ...shelfNow(), settings: true }); }
function closeSettings(): void { const p = nav.place(); if (p?.scene === "shelf" && p.settings) nav.leave({ ...p, settings: false }); else hideSettings(); }
$("settingsClose").addEventListener("click", closeSettings);
function renderSettings(): void {
  $<HTMLSelectElement>("themeSelect").value = theme();
  $<HTMLSelectElement>("shelfLayoutSelect").value = shelfLayout();
  const ls = $<HTMLSelectElement>("langSelect");
  if (!ls.options.length) for (const l of LANGS) { const o = document.createElement("option"); o.value = l; o.textContent = LANG_NAME[l]; ls.appendChild(o); }
  ls.value = lang();
  void requireStore().files.usage().then((u) => { $("storageInfo").textContent = t("settings.storage", { n: u.count, size: humanSize(u.bytes) }); }).catch((e) => reportError(e, "log"));
}
$<HTMLSelectElement>("themeSelect").addEventListener("change", (e) => { applyTheme((e.target as HTMLSelectElement).value as Theme); board.refreshTheme(); });
$<HTMLSelectElement>("shelfLayoutSelect").addEventListener("change", (e) => galleryHost.setLayout((e.target as HTMLSelectElement).value === "cards" ? "cards" : "list"));
$<HTMLSelectElement>("langSelect").addEventListener("change", (e) => setLang((e.target as HTMLSelectElement).value as Lang));
$("forceUpdateButton").addEventListener("click", () => { void shell.forceReset(); });
$("checkUpdateButton").addEventListener("click", () => {
  setStatus(t("st.updateChecking"));
  void shell.checkForUpdate().then((r) => {
    diagNote("sw", `manual check → ${r}`);
    if (r === "found") { updateToast.classList.remove("hidden"); setStatus(t("st.updateFound")); }
    else setStatus(t(r === "latest" ? "st.updateLatest" : "st.updateUnavailable", { v: APP_VERSION }));
  });
});
$("diagButton").addEventListener("click", () => { const pre = $("diagLog"); pre.hidden = !pre.hidden; if (!pre.hidden) pre.textContent = [...diagEntries().map((e) => `${new Date(e.t).toISOString().slice(11, 19)} ${e.l} ${e.m}`), ...errorLog()].join("\n") || t("settings.diagEmpty"); });
$("diagCopy").addEventListener("click", () => { void navigator.clipboard?.writeText($("diagLog").textContent ?? "").then(() => setStatus(t("settings.diagCopied"))).catch((e) => reportError(e, "warning")); });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || e.defaultPrevented) return;
  if (!settingsView.hidden) { closeSettings(); return; }
  if (galleryHost.isOpen() && current) backToLecture();
});

// ── 网盘连没连上（状态机 src/cloud-watch.ts，条 src/offline-bar.ts；照读书：只挂常驻条，不闸）──
//   开机 / 醒来悄悄续签 + 问一次云端，核不上就只挂条，回线自动收。从来不挡阅读。
let homeKnown = false;   // 这台设备的 MSAL 里有账号 = 有家
let hiddenAt = 0;        // 这次藏到后台的时刻（0 = 没藏）
const watch = createCloudWatch({
  hasHome: () => homeKnown,
  signedIn: () => auth.isSignedIn(),
  renew: async () => {
    if (document.readyState !== "complete") await new Promise((r) => window.addEventListener("load", r, { once: true }));   // load 之前开续签的隐藏 iframe 会吊住 load
    return auth.retrySilentSignIn();
  },
  check: async () => ((await requireStore().collectionPeek(COLLECTIONS.readingPos)) === "unknown" ? "cloud-error" : "asked"),   // 「不知道」不当没有
  catchUp: resumeSync,
  show: createOfflineBar({
    dirtyCount: () => requireStore().files.dirty.count(),
    signIn: () => { void onSignIn(); },
    openList: () => { goAttention(); },
    retry: () => { void watch.check("bar"); },
  }),
  note: (line) => diagNote("cloud", line),
});
onCloudOffChange(() => { renderCloudButton(); });
window.addEventListener("pageshow", (e: PageTransitionEvent) => { if (e.persisted) { hiddenAt = 0; void watch.check("wake"); } });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { hiddenAt ||= Date.now(); keepalivePosition(); lectureSidecar.flush(); void flushPosition(); void flushCollections(); } });
window.addEventListener("pagehide", (e: PageTransitionEvent) => { if (!e.persisted) { keepalivePosition(); lectureSidecar.flush(); void flushCollections(); } });
window.addEventListener("online", () => {
  renderCloudButton();
  if (!cloudConfigured) return;
  if (isCloudOff()) { void watch.check("online"); return; }   // 条挂着：核一次（续签 → 补 → 条收掉）
  if (auth.isSignedIn()) { setStatus(t("st.online")); void resumeSync(); }
  else void auth.retrySilentSignIn().then((ok) => diagNote("auth", `retrySilentSignIn on online → ${String(ok)}`)).catch((e) => reportError(e, "log"));
});
window.addEventListener("offline", () => { renderCloudButton(); watch.netLost(); });
setInterval(() => {
  if (document.visibilityState !== "visible" || !cloudConfigured) return;
  if (isCloudOff() && watch.reason() === "noResponse") void watch.check("poll");   // 网盘没回应：隔一分钟再问一次
  void refreshCurrent(); if (galleryHost.isOpen()) galleryHost.refresh();
}, FOREGROUND_POLL_MS);
async function resumeSync(): Promise<void> {
  await flushPosition();
  await requireStore().files.drainOfflineQueue().catch((e) => reportError(e, "log"));
  void offerResolveUnsynced();
  await reconcileCollections();
  await refreshCurrent({ askCloud: true });
  board.refreshFromCloud();   // 白板眼前没有改动时和云端对一次（另一台设备写过的进来）
  if (galleryHost.isOpen()) { galleryHost.refresh(); renderRecent(); }
}
{
  const mq = matchMedia("(display-mode: standalone), (display-mode: fullscreen)");
  const apply = () => document.documentElement.toggleAttribute("data-standalone", mq.matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
  apply(); mq.addEventListener?.("change", apply);
}

// ── PWA 壳 ──
const updateToast = $("updateToast");
let _authBootResolve: () => void = () => {};
const authBootP = new Promise<void>((r) => { _authBootResolve = () => { authBootDone = true; nav.restamp(); r(); }; });   // 登录库收拾网址时会把眼前这一条历史的 state 清掉：它完了之后重写一遍
const authBootSettled = () => holdUntilSettled(authBootP, 8000);
const shell = initPwaShell({
  onUpdateAvailable: () => { void authBootSettled().then((how) => { diagNote("sw", `update available → toast (auth boot ${how})`); updateToast.classList.remove("hidden"); }); },
  onForeground: () => {
    const away = hiddenAt ? Date.now() - hiddenAt : -1;
    hiddenAt = 0;
    if (!cloudConfigured) return;
    if (homeKnown && (away >= WAKE_RECHECK_AFTER_MS || (away >= 0 && isCloudOff()))) void watch.check("wake");   // 醒来：离开久了，或者条挂着
    else if (!auth.isSignedIn() && cloudOnline()) void auth.retrySilentSignIn().catch((e) => reportError(e, "log"));
    void refreshCurrent({ askCloud: true }); void reconcileCollections().then(() => { if (galleryHost.isOpen()) { galleryHost.refresh(); renderRecent(); } });
  },
  onBeforeReload: async () => { const how = await authBootSettled(); diagNote("sw", `reload requested (auth boot ${how})`); await flushCollections(); void flushPosition(); },
});
$("updateReloadButton").addEventListener("click", () => { void shell.reload(); });
$("updateDismissButton").addEventListener("click", () => updateToast.classList.add("hidden"));
if (shell.isDevRoute) $("settingsBuild").textContent += " · dev";
// 还原出厂设置（设置 →「开发者」；家族一个语义、两步护栏、不硬拦）
$("factoryResetButton").addEventListener("click", () => { void runFactoryReset({ setStatus, beforeWipe: async () => { closeLecture(); }, clearOwnShell: () => shell.clearOwnShell() }); });

// ── auth ──
let afterSignInInFlight: Promise<void> | null = null;
function afterSignIn(): Promise<void> {
  if (afterSignInInFlight) return afterSignInInFlight;
  afterSignInInFlight = (async () => {
    try {
      diagNote("auth", "afterSignIn: reconcile collections + drain offline queue + refresh current lecture");
      await reconcileCollections();
      void requireStore().files.drainOfflineQueue().catch((e) => reportError(e, "log")).then(() => offerResolveUnsynced());
      await refreshCurrent({ askCloud: true });
      if (galleryHost.isOpen()) { galleryHost.refresh(); renderRecent(); }
    } catch (e) { reportError(e, "warning"); }
  })().finally(() => { afterSignInInFlight = null; });
  return afterSignInInFlight;
}
// 没登录 / 离线时拖进来的讲义只在本机，库的补推队列不收它（那条队列只收「推过但没落地」的）。
//   登录后 / 回线：有没同步好的 → 问一句「去处理吗」→ 开书架进「要处理的」视图，每一讲由人在库弹的面里选。每次打开 app 最多问一次。
let askedUnsynced = false;
async function offerResolveUnsynced(): Promise<void> {
  if (askedUnsynced || !auth.isSignedIn() || !cloudOnline()) return;
  lectureSidecar.kick();   // 这一讲的 sidecar 没推上去的：接着推，不用问
  // sidecar 书架上看不到，别的讲的等打开那一讲时推：这一问只数讲义
  const n = (await requireStore().files.dirty.count().catch((e) => { reportError(e, "log"); return 0; })) - unpushedSidecarCount();
  if (n <= 0) return;
  askedUnsynced = true;
  diagNote("sync", `unsynced lectures after sign-in: ${n} → offer shelf attention view`);
  if (!(await openConfirmSheet(t("pushAll.askTitle"), t("pushAll.askMsg", { n }), { okLabel: t("pushAll.ok"), cancelLabel: t("pushAll.later") }))) { diagNote("sync", "unsynced lectures: user said not now"); return; }
  goAttention();
}
auth.onAuthChanged((st) => {
  renderCloudButton(); diagNote("auth", `changed signedIn=${st.signedIn} reason=${st.reason ?? "?"}`);
  if (st.signedIn) homeKnown = true; else if (st.reason === "signOut") homeKnown = false;
  watch.authChanged(st.signedIn, st.reason as string | undefined);
  if (st.signedIn) void afterSignIn();
});

// ── boot（首帧 = 本机；没有阻塞蒙层）──
async function boot(): Promise<void> {
  renderMain(); renderCloudButton();
  await initCollections();
  // 历史里眼前这一条是自己写的（刷新、从别的网站回来）= nav 把界面摆回那一屏；不是 = 照老规矩开上次那一讲或者书架，
  //   开的是讲义时在下面垫一条书架：按后退先回书架，不是直接离开 app。
  await nav.boot(async () => {
    const last = deviceKvGet(KV_LAST_OPEN);
    if (last && !galleryHost.wasInGallery()) await openByName(last, { quiet: true });
    if (current && !galleryHost.isOpen()) return [shelfPlace(splitPath(current).dir), lecturePlace(current)];
    if (!galleryHost.isOpen()) await galleryHost.open();
    return [shelfPlace(galleryHost.currentFolder())];
  });
  // 登录在首帧之后（不阻塞）：悄悄探一次 → onAuthChanged 里 afterSignIn
  if (cloudConfigured) {
    auth.initAuth().then((st) => {
      renderCloudButton();
      homeKnown = st.signedIn || !!(st as { probing?: boolean }).probing;
      diagNote("auth", `init: signedIn=${String(st.signedIn)} probing=${String(!!(st as { probing?: boolean }).probing)} home=${String(homeKnown)}`);
      void watch.check("boot");
      if (st.signedIn) void afterSignIn();
    }).catch((e) => reportError(e, "log")).finally(() => _authBootResolve());
  } else { diagNote("auth", "no client id configured: cloud sign-in is off in this build"); _authBootResolve(); }
  if (new URLSearchParams(location.search).has("reset")) { setStatus(t("st.forceUpdated", { v: APP_VERSION })); try { history.replaceState(history.state, "", location.pathname + location.hash); } catch { /* ignore */ } }
}
window.addEventListener("error", (event) => { reportError(new Error(`[window] ${(event.message || "").slice(0, 160)}`)); });
window.addEventListener("unhandledrejection", (event) => {
  const err = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
  reportError(err, err.message === "Not signed in" ? "log" : "error");
});
// 给无头测试用的小窗口：现在开着哪一讲、停在哪；screen = 历史里眼前这一条是哪一屏；menuOpen = 弹出菜单开着没有；rename = 给开着的这一讲改名（和书架上改名走同一个函数，不经输入框）。
(window as unknown as { __ls?: unknown }).__ls = { current: () => current, place: () => reader.place(), screen: () => nav.place(), menuOpen: () => !!currentPopupMenu(), version: APP_VERSION, rename: (stem: string) => (current ? renameLecture(current, stem) : null) };
void boot();
