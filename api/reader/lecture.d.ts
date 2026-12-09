export interface Segment {
    start: string;
    end: string;
    title: string;
    page: number;
}
export interface Line {
    seg: number;
    t: number;
    who: "lecturer" | "q" | "note";
    text: string;
    html: string;
}
export interface Transcript {
    title?: string;
    lecturer?: string;
    end: string;
    front?: number[];
    segments: Segment[];
    lines: Line[];
}
export interface Step {
    k: number; /** lines 的下标；-1 = 静默步 */
    line: number; /** 时间（秒） */
    t: number;
}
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
export declare function sec(t: string): number;
export declare function fmt(s: number): string;
export declare class TranscriptShapeError extends Error {
    constructor(msg: string);
}
/** 附件的字节 → Transcript。形状不对就抛（界面明说打不开，不猜）。 */
export declare function parseTranscript(bytes: Uint8Array): Transcript;
export declare function buildLecture(tr: Transcript | null, pageCount: number): Lecture;
/** 胶片第 k 张的第一步。 */
export declare function firstStepOfFilm(lec: Lecture, k: number): number;
/** 第 n 段的第一步。 */
export declare function firstStepOfSeg(lec: Lecture, n: number): number;
/** 这一步属于第几段；不属于任何一段（front、普通 PDF）= -1。 */
export declare function segOfStep(lec: Lecture, i: number): number;
/** 步 → 存下来的位置（页 + 句）。 */
export declare function placeOfStep(lec: Lecture, i: number): {
    page: number;
    line: number;
};
/** 存下来的位置 → 步：先按句找；句不在了（讲义重做过）按页找那一页的第一步；页也不在了回到开头。 */
export declare function stepOfPlace(lec: Lecture, place: {
    page: number;
    line: number;
} | null): number;
/** 时间轴上的进度 [0,1]：有转写按时间；普通 PDF 按步。 */
export declare function progressOfStep(lec: Lecture, i: number): number;
/** 时间轴上点到比例 f → 步。 */
export declare function stepAtProgress(lec: Lecture, f: number): number;
