// position-entry —— 「读到哪里」一条记录的读和写：纯函数，零 store、零 DOM（node 直接测）。created 2026-12-09 by Claude Fable 5.2
//
// 一条的样子（文件里写的就是它的意思，不靠程序里的约定）：
//   { version: 1, minor: 0, patch: 0, page, line, readAt, …不认识的键 }
//   page   = 停在 PDF 的第几页（从 0 数）
//   line   = 停在 transcript.json 的 lines 的第几条（从 0 数）；这一步没有字幕（封面、时间表、没字幕的板、普通 PDF）= -1
//   readAt = 最后一次读的时刻（毫秒时间戳），「继续读」按它排
// 不记「第几步」：步是阅读器从 PDF 现算出来的，讲义重做一版步号就挪了；页和句是讲义自己的东西。
// version 比 1 大的条目是更新的版本写的：不读、不写回。不认识的键原样带回。

export interface Place { page: number; line: number }
export interface StoredPosition extends Place { readAt: number }
const BEAT = { version: 1, minor: 0, patch: 0 } as const;
const KNOWN = new Set(["version", "minor", "patch", "page", "line", "readAt"]);

export type Inspected = { kind: "ok"; pos: StoredPosition; extra: Record<string, unknown> } | { kind: "too-new" } | { kind: "none" };
/** 一条原始值 → 三种结果。 */
export function inspectEntry(raw: unknown): Inspected {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { kind: "none" };
  const v = raw as Record<string, unknown>;
  if (typeof v.version === "number" && v.version > BEAT.version) return { kind: "too-new" };
  const page = Number(v.page), line = Number(v.line);
  if (!Number.isInteger(page) || page < 0 || !Number.isInteger(line) || line < -1) return { kind: "none" };
  const extra: Record<string, unknown> = {};
  for (const k of Object.keys(v)) if (!KNOWN.has(k)) extra[k] = v[k];
  return { kind: "ok", pos: { page, line, readAt: Number(v.readAt) || 0 }, extra };
}
/** 不认识的键原样带回 + 已知键 + 本版的拍。 */
export function composeEntry(extra: Record<string, unknown>, pos: StoredPosition): Record<string, unknown> { return { ...extra, ...BEAT, page: pos.page, line: pos.line, readAt: pos.readAt }; }
