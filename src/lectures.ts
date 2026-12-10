// lectures —— 讲义的动词层：store 之上「一讲」的动词（打开 / 后台追新 / 移除本机副本 / 上传 / 改名）。列举面 = @internal/gallery，本层不列。
// created 2026-12-09 by Claude Fable 5.2（照 JustReadBooks src/books.ts；红线全在库内：If-Match / .trash / 冲突面 / 脏的不驱逐）。
// 本层只做：路径约定、把库的结果翻成界面能画的东西。**从不改写已有的讲义**（save 只出现在上传，mode:"new" 撞名不覆盖）。
import type { FreshResult, RawFile } from "@internal/store";
import { requireStore, auth, looksLikePdf } from "./app-store.ts";
import { identifiers, LECTURE_KIND, LECTURE_SUFFIX } from "./identifiers.ts";
import { HIDDEN_NAME_RE, BIG_LECTURE_BYTES } from "./config.ts";
import { cloudOnline } from "./cloud-watch.ts";

/** 是不是讲义：种类表认得（`.pdf`）∧ 不是隐藏名。 */
export function isLectureName(path: string): boolean { return identifiers.parse(path)?.kind === LECTURE_KIND && !HIDDEN_NAME_RE.test(path); }
export function splitPath(path: string): { dir: string; base: string } { const i = path.lastIndexOf("/"); return i < 0 ? { dir: "", base: path } : { dir: path.slice(0, i), base: path.slice(i + 1) }; }
/** 显示名 = 主干（去夹、去 .pdf）；不是讲义的名字退回最后一段。 */
export function stemOf(path: string): string { return identifiers.parse(path)?.stem ?? splitPath(path).base; }

const file = (name: string, mode: "new" | "existing" = "existing"): RawFile => requireStore().file(name, { mode });

export type OpenLectureResult =
  | { kind: "ok"; blob: Blob; /** 首帧来自本机副本；false = 刚下载的。 */ fromLocal: boolean }
  | { kind: "too-big"; size: number }
  | { kind: "unavailable" };   // 本机没有且云端够不着
/** 有本机副本 → 立刻返回（不等登录、不等网）；没有 → 带进度下载再开。 */
export async function openLecture(name: string, opts: { size?: number; allowBig?: boolean; onProgress?: (done: number, total: number) => void } = {}): Promise<OpenLectureResult> {
  const f = file(name);
  const kept = await f.isKeptOffline().catch(() => false);
  if (!kept && opts.size != null && opts.size > BIG_LECTURE_BYTES && !opts.allowBig) return { kind: "too-big", size: opts.size };
  if (!kept && opts.onProgress && auth.isSignedIn() && cloudOnline()) {
    try { await f.keepOffline({ onProgress: opts.onProgress }); } catch { /* 下面 open 再试一次，拿不到就 unavailable */ }
  }
  const blob = await f.open();
  if (!blob) return { kind: "unavailable" };
  return { kind: "ok", blob, fromLocal: kept };
}
/** 后台追新：本机干净 ∧ 云端有新版 → 拉新版换掉本机副本。askCloud = 回前台 / 回线 / 登录后 / 手动刷新，这次一定问云端。 */
export function refreshLectureInBackground(name: string, opts?: { askCloud?: boolean }): Promise<FreshResult> {
  return file(name).pullIfClean({ isOnline: cloudOnline, ...(opts?.askCloud ? { trustHints: false } : {}) });
}
/** 移除本机副本（只对能重新取的合法；本机唯一副本会抛，库报）。 */
export function offloadLecture(name: string): Promise<void> { return file(name).offload(); }

export class NotPdfError extends Error { constructor(readonly fileName: string) { super(`not a PDF: ${fileName}`); this.name = "NotPdfError"; } }
export interface UploadResult { name: string; pushed: boolean }
/** 拖进来的 PDF：验 `%PDF-` 头；撞名自动追加 " 1"…；没登录 / 离线只落本机（书架上「处理…」再传）。 */
export async function uploadLecture(src: File, dir: string): Promise<UploadResult> {
  const bytes = new Uint8Array(await src.arrayBuffer());
  if (!looksLikePdf(bytes.subarray(0, 1024))) throw new NotPdfError(src.name);
  const base0 = src.name.replace(/[\\/:*?"<>|]/g, "_").trim() || `lecture${LECTURE_SUFFIX}`;
  const base = base0.toLowerCase().endsWith(LECTURE_SUFFIX) ? base0 : `${base0}${LECTURE_SUFFIX}`;
  const stem = identifiers.parse(base)?.stem ?? "lecture";
  const files = requireStore().files;
  let name = identifiers.join({ folder: dir, stem, suffix: LECTURE_SUFFIX });
  for (let n = 1; n < 200 && (await files.occupied(name)); n++) name = identifiers.join({ folder: dir, stem: `${stem} ${n}`, suffix: LECTURE_SUFFIX });
  const r = await file(name, "new").save(bytes, { tryPush: auth.isSignedIn() && cloudOnline() });
  return { name, pushed: r.pushed };
}

//   cancelled = 人在「旧的怎么办」面里选了取消：一个字节没动，不算失败。
export type RenameResult = { ok: true; name: string; oldKept?: boolean; oldKeptByUser?: boolean } | { ok: false; cancelled: true } | { ok: false; where: "local" | "cloud" } | { ok: false; error: string };
export async function renameLecture(name: string, newStem: string): Promise<RenameResult> {
  const stem = newStem.replace(/[\\/:*?"<>|]/g, "_").trim();
  if (!stem) return { ok: false, error: "empty" };
  const target = identifiers.join({ folder: splitPath(name).dir, stem, suffix: LECTURE_SUFFIX });
  if (target === name) return { ok: true, name };
  try {
    const r = await file(name).tryMove(target);
    if (r.ok) { const x = r as { oldKept?: boolean; oldKeptByUser?: boolean }; return { ok: true, name: target, oldKept: x.oldKept, oldKeptByUser: x.oldKeptByUser }; }
    if ((r as { reason?: string }).reason === "cancelled") return { ok: false, cancelled: true };
    return { ok: false, where: (r as { where: "local" | "cloud" }).where };
  } catch (e) { return { ok: false, error: String((e as { message?: unknown })?.message ?? e) }; }
}
