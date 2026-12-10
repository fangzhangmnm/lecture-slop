// 身份的语法（store 的文档种类表）。created 2026-12-09 by Claude Fable 5.2（照 JustReadBooks src/identifiers.ts）
//   两种文档，都不带 tier = 一等作品（冲突问人、删进回收站、脏的不驱逐）：
//     · 讲义（`<课程线/>讲次.pdf`，裸字节）。
//     · sidecar（`.sidecar/<讲义的路径>.sidecar`；白板工单第 6 件，2026-12-10）：跟在一讲旁边、不属于讲义本身的东西（现在只有白板那一格）。
//       一等是 user 12-10 定的：里面是人写的；等级建库时写死，照它以后装的最要紧的东西定。容器是 zip，但库不用知道（报成 raw：库不去看里面）。
//   这张表报给 createStore（app-store.ts）；同一张表在这里再造一份给纯代码和测试用。
//   这是 @internal/store 的第二个值级 import 点（scripts/build.sh 接缝 lint + test/redline-guard 逐名放行）：createIdentifiers 是纯函数。
import { createIdentifiers, type DocKind, type Identifiers } from "@internal/store";

export const LECTURE_KIND = "lecture";
export const LECTURE_SUFFIX = ".pdf";
export const SIDECAR_KIND = "sidecar";
export const SIDECAR_SUFFIX = ".sidecar";
/** sidecar 住的目录（应用文件夹最外层，点开头：库不把它列进书架）。 */
export const SIDECAR_DIR = ".sidecar";
export const DOC_KINDS: readonly DocKind[] = Object.freeze([
  { kind: LECTURE_KIND, suffix: LECTURE_SUFFIX, container: "raw" },
  { kind: SIDECAR_KIND, suffix: SIDECAR_SUFFIX, container: "raw" },
]);
export const identifiers: Identifiers = createIdentifiers(DOC_KINDS);

/** 一讲的 sidecar 在哪：`.sidecar/` + 讲义的路径 + `.sidecar`。 */
export function sidecarPathOf(lecture: string): string { return `${SIDECAR_DIR}/${lecture}${SIDECAR_SUFFIX}`; }
/** 是不是 sidecar 的路径。 */
export function isSidecarPath(path: string): boolean { return path.startsWith(`${SIDECAR_DIR}/`) && identifiers.parse(path)?.kind === SIDECAR_KIND; }
