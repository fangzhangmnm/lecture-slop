// lecture —— 一讲的阅读结构：从 PDF 的页数和附件 transcript.json 算出胶片和步。纯函数，零 DOM、零 pdf.js（node 直接测）。
// created 2026-12-09 by Claude Fable 5.2（算法 = 12-07 的阅读器网页「启动」那一段，原样搬；格式 = ai-docs/20261207-interface.md）
//
// 胶片 film = 阅读器里竖着排的页（PDF 页号，从 0 数）：先 front，再各段用到的页，去重、按首次出现的顺序。
// 步 step  = 阅读的最小单位：一块板上的一句；没有句子的板、front 的页各占一个静默步（line = -1）。
// 普通 PDF（没有 transcript.json 附件）：胶片 = 全部页，每页一个静默步，没有时间。

export interface Segment { start: string; end: string; title: string; page: number }
export interface Line { seg: number; t: number; who: "lecturer" | "q" | "note"; text: string; html: string }
export interface Transcript { title?: string; lecturer?: string; end: string; front?: number[]; segments: Segment[]; lines: Line[] }
export interface Step { /** 胶片位置 */ k: number; /** lines 的下标；-1 = 静默步 */ line: number; /** 时间（秒） */ t: number }
export interface Lecture {
  /** 有没有转写（false = 普通 PDF）。 */
  hasTranscript: boolean;
  lecturer: string | null;
  /** 整讲长度（秒）；普通 PDF = 0。 */
  total: number;
  front: number[];
  segments: Segment[];
  lines: Line[];
  film: number[];
  steps: Step[];
}

/** `分:秒`（分可以超过 60）→ 秒。 */
export function sec(t: string): number { const [m, s] = t.split(":").map(Number); return (m || 0) * 60 + (s || 0); }
export function fmt(s: number): string { return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`; }

export class TranscriptShapeError extends Error { constructor(msg: string) { super(msg); this.name = "TranscriptShapeError"; } }

/** 附件的字节 → Transcript。形状不对就抛（界面明说打不开，不猜）。 */
export function parseTranscript(bytes: Uint8Array): Transcript {
  let data: unknown;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch (e) { throw new TranscriptShapeError(`transcript.json is not JSON: ${String((e as Error).message)}`); }
  const d = data as Partial<Transcript> | null;
  if (!d || typeof d !== "object" || !Array.isArray(d.segments) || !Array.isArray(d.lines) || typeof d.end !== "string") throw new TranscriptShapeError("transcript.json lacks segments / lines / end");
  return d as Transcript;
}

export function buildLecture(tr: Transcript | null, pageCount: number): Lecture {
  if (!tr) {
    const film = Array.from({ length: pageCount }, (_, i) => i);
    return { hasTranscript: false, lecturer: null, total: 0, front: [], segments: [], lines: [], film, steps: film.map((_, k) => ({ k, line: -1, t: 0 })) };
  }
  const inRange = (p: unknown): p is number => Number.isInteger(p) && (p as number) >= 0 && (p as number) < pageCount;
  const front = (Array.isArray(tr.front) ? tr.front : []).filter(inRange);
  const segments = tr.segments, lines = tr.lines;
  for (const s of segments) if (!inRange(s.page)) throw new TranscriptShapeError(`segment page ${String(s.page)} outside the PDF (${pageCount} pages)`);
  for (const l of lines) if (!segments[l.seg]) throw new TranscriptShapeError(`line refers to segment ${String(l.seg)}, which does not exist`);
  const film = [...new Set([...front, ...segments.map((s) => s.page)])];
  const steps: Step[] = [];
  for (let k = 0; k < front.length; k++) steps.push({ k, line: -1, t: 0 });
  for (let k = front.length; k < film.length; k++) {
    const page = film[k]!;
    let any = false;
    lines.forEach((l, i) => { if (segments[l.seg]!.page === page) { steps.push({ k, line: i, t: l.t }); any = true; } });
    if (!any) { const sg = segments.find((x) => x.page === page); steps.push({ k, line: -1, t: sg ? sec(sg.start) : 0 }); }
  }
  return { hasTranscript: true, lecturer: tr.lecturer || null, total: sec(tr.end), front, segments, lines, film, steps };
}

/** 胶片第 k 张的第一步。 */
export function firstStepOfFilm(lec: Lecture, k: number): number { return Math.max(0, lec.steps.findIndex((x) => x.k === k)); }
/** 第 n 段的第一步。 */
export function firstStepOfSeg(lec: Lecture, n: number): number {
  const sg = lec.segments[n]; if (!sg) return 0;
  return Math.max(0, lec.steps.findIndex((x) => (x.line >= 0 ? lec.lines[x.line]!.seg >= n : sg.page === lec.film[x.k])));
}
/** 这一步属于第几段；不属于任何一段（front、普通 PDF）= -1。 */
export function segOfStep(lec: Lecture, i: number): number {
  const st = lec.steps[i]; if (!st) return -1;
  return st.line >= 0 ? lec.lines[st.line]!.seg : lec.segments.findIndex((x) => x.page === lec.film[st.k]);
}
/** 步 → 存下来的位置（页 + 句）。 */
export function placeOfStep(lec: Lecture, i: number): { page: number; line: number } { const st = lec.steps[i]!; return { page: lec.film[st.k]!, line: st.line }; }
/** 存下来的位置 → 步：先按句找；句不在了（讲义重做过）按页找那一页的第一步；页也不在了回到开头。 */
export function stepOfPlace(lec: Lecture, place: { page: number; line: number } | null): number {
  if (!place) return 0;
  if (place.line >= 0) { const i = lec.steps.findIndex((x) => x.line === place.line); if (i >= 0) return i; }
  const k = lec.film.indexOf(place.page);
  return k >= 0 ? firstStepOfFilm(lec, k) : 0;
}
/** 时间轴上的进度 [0,1]：有转写按时间；普通 PDF 按步。 */
export function progressOfStep(lec: Lecture, i: number): number {
  if (lec.total > 0) return Math.min(1, (lec.steps[i]?.t ?? 0) / lec.total);
  return lec.steps.length > 1 ? i / (lec.steps.length - 1) : 0;
}
/** 时间轴上点到比例 f → 步。 */
export function stepAtProgress(lec: Lecture, f: number): number {
  if (lec.total > 0) { const t = f * lec.total; const j = lec.steps.findIndex((x) => x.t >= t); return j < 0 ? lec.steps.length - 1 : j; }
  return Math.max(0, Math.min(lec.steps.length - 1, Math.round(f * (lec.steps.length - 1))));
}
