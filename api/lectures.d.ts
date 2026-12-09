import type { FreshResult } from "@internal/store";
/** 是不是讲义：种类表认得（`.pdf`）∧ 不是隐藏名。 */
export declare function isLectureName(path: string): boolean;
export declare function splitPath(path: string): {
    dir: string;
    base: string;
};
/** 显示名 = 主干（去夹、去 .pdf）；不是讲义的名字退回最后一段。 */
export declare function stemOf(path: string): string;
export type OpenLectureResult = {
    kind: "ok";
    blob: Blob; /** 首帧来自本机副本；false = 刚下载的。 */
    fromLocal: boolean;
} | {
    kind: "too-big";
    size: number;
} | {
    kind: "unavailable";
};
/** 有本机副本 → 立刻返回（不等登录、不等网）；没有 → 带进度下载再开。 */
export declare function openLecture(name: string, opts?: {
    size?: number;
    allowBig?: boolean;
    onProgress?: (done: number, total: number) => void;
}): Promise<OpenLectureResult>;
/** 后台追新：本机干净 ∧ 云端有新版 → 拉新版换掉本机副本。askCloud = 回前台 / 回线 / 登录后 / 手动刷新，这次一定问云端。 */
export declare function refreshLectureInBackground(name: string, opts?: {
    askCloud?: boolean;
}): Promise<FreshResult>;
/** 移除本机副本（只对能重新取的合法；本机唯一副本会抛，库报）。 */
export declare function offloadLecture(name: string): Promise<void>;
export declare class NotPdfError extends Error {
    readonly fileName: string;
    constructor(fileName: string);
}
export interface UploadResult {
    name: string;
    pushed: boolean;
}
/** 拖进来的 PDF：验 `%PDF-` 头；撞名自动追加 " 1"…；没登录 / 离线只落本机（书架上「处理…」再传）。 */
export declare function uploadLecture(src: File, dir: string): Promise<UploadResult>;
export type RenameResult = {
    ok: true;
    name: string;
    oldKept?: boolean;
    oldKeptByUser?: boolean;
} | {
    ok: false;
    cancelled: true;
} | {
    ok: false;
    where: "local" | "cloud";
} | {
    ok: false;
    error: string;
};
export declare function renameLecture(name: string, newStem: string): Promise<RenameResult>;
