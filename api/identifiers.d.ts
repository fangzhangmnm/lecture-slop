import { type DocKind, type Identifiers } from "@internal/store";
export declare const LECTURE_KIND = "lecture";
export declare const LECTURE_SUFFIX = ".pdf";
export declare const SIDECAR_KIND = "sidecar";
export declare const SIDECAR_SUFFIX = ".sidecar";
/** sidecar 住的目录（应用文件夹最外层，点开头：库不把它列进书架）。 */
export declare const SIDECAR_DIR = ".sidecar";
export declare const DOC_KINDS: readonly DocKind[];
export declare const identifiers: Identifiers;
/** 一讲的 sidecar 在哪：`.sidecar/` + 讲义的路径 + `.sidecar`。 */
export declare function sidecarPathOf(lecture: string): string;
/** 是不是 sidecar 的路径。 */
export declare function isSidecarPath(path: string): boolean;
