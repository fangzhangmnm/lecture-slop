// reading-position —— 每讲读到哪里：跟着 OneDrive 走的 collection，key = 讲义的路径，逐条按编辑时间取新（库承担）。
// created 2026-12-09 by Claude Fable 5.2（照 JustReadBooks src/reading-position.ts；user 12-09 问过读书和读论文怎么存，两个都是这样）。
// 没有跨设备的「上次那一讲」（读书重做时删了）；本机的「上次那一讲」在 device-kv。写盘节律 = valuable-save（停 10 s / 最多 30 s）。
// 一条记录长什么样、怎么读怎么写 = ./position-entry.ts。
import { readingPos } from "./app-store.ts";
import { createValuableSave } from "./valuable-save.ts";
import { POSITION_DEBOUNCE_MS, POSITION_HEARTBEAT_MS } from "./config.ts";
import { reportError } from "./error-badge.ts";
import { t } from "./i18n/index.ts";

import { inspectEntry, composeEntry, type Inspected, type Place, type StoredPosition } from "./position-entry.ts";
export type { Place, StoredPosition } from "./position-entry.ts";

const vs = createValuableSave({
  commit: async () => { const r = await readingPos.reconcileWithRemote(); if (r.status === "error") throw (r.error instanceof Error ? r.error : new Error(String(r.error ?? r.status))); },
  keepalive: () => { void readingPos.flushLocal(); },
  debounceMs: POSITION_DEBOUNCE_MS, ceilingMs: POSITION_HEARTBEAT_MS,
});

let toldTooNew = false;
function inspect(name: string): Inspected {
  const r = inspectEntry(readingPos.getItem(name));
  if (r.kind === "too-new" && !toldTooNew) { toldTooNew = true; reportError(t("fmt.tooNew"), "warning"); }
  return r;
}
function write(name: string, pos: StoredPosition): boolean {
  const cur = inspect(name);
  if (cur.kind === "too-new") return false;
  readingPos.setItem(name, composeEntry(cur.kind === "ok" ? cur.extra : {}, pos));
  return true;
}
export function getPosition(name: string): StoredPosition | null { const r = inspect(name); return r.kind === "ok" ? r.pos : null; }
/** 阅读器报位置：每翻一句都落本机；推云走防抖 / 封顶。 */
export function notePosition(name: string, place: Place): void { if (write(name, { ...place, readAt: Date.now() })) vs.mark(); }
/** 打开一讲（哪怕没翻）：刷 readAt；没有条目就建一条（停在第一页）。 */
export function markOpened(name: string): void {
  const cur = getPosition(name);
  if (write(name, { page: cur?.page ?? 0, line: cur?.line ?? -1, readAt: Date.now() })) vs.mark();
}
export function isUnread(name: string): boolean { return readingPos.getEntry(name) == null; }
/** 最近读的（跨夹）：按 readAt 降序前 n 讲。更新版本写的条目不参与。 */
export function recentLectures(n: number): { name: string; readAt: number }[] {
  return readingPos.entries().map((e) => { const r = inspectEntry(e.value); return { name: e.id, readAt: r.kind === "ok" ? r.pos.readAt : 0 }; }).filter((x) => x.readAt > 0).sort((a, b) => b.readAt - a.readAt).slice(0, n);
}
export function movePosition(from: string, to: string): void { const v = readingPos.getItem(from); if (v != null) { readingPos.setItem(to, v); readingPos.deleteItem(from); } }
export function flushPosition(): Promise<void> { return vs.flush().catch((e) => { reportError(e, "log"); }); }
export function keepalivePosition(): void { vs.flushKeepalive(); }
