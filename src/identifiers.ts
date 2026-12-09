// 身份的语法（store 的文档种类表）。created 2026-12-09 by Claude Fable 5.2（照 JustReadBooks src/identifiers.ts）
//   只有一种文档：讲义（`<课程线/>讲次.pdf`，裸字节）。这张表报给 createStore（app-store.ts）；同一张表在这里再造一份给纯代码和测试用。
//   不带 tier = 一等作品：冲突问人、删进回收站、脏的不驱逐。
//   这是 @internal/store 的第二个值级 import 点（scripts/build.sh 接缝 lint + test/redline-guard 逐名放行）：createIdentifiers 是纯函数。
import { createIdentifiers, type DocKind, type Identifiers } from "@internal/store";

export const LECTURE_KIND = "lecture";
export const LECTURE_SUFFIX = ".pdf";
export const DOC_KINDS: readonly DocKind[] = Object.freeze([{ kind: LECTURE_KIND, suffix: LECTURE_SUFFIX, container: "raw" }]);
export const identifiers: Identifiers = createIdentifiers(DOC_KINDS);
