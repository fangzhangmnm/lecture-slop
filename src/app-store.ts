// app-store —— @internal/store 的唯一接缝（本仓唯一值级 import 点，build.sh lint + redline-guard 守着；src/identifiers.ts 只准拿纯函数 createIdentifiers）。
// created 2026-12-09 by Claude Fable 5.2（照 JustReadBooks src/app-store.ts，store 2.3.6）
//
// 姿态（和读书一样，依据 = 两个 app 都是「读放在 OneDrive 应用文件夹里的文件、从不改写它」）：
//   · 身份 = 路径（`[课程线/]讲次.pdf`）；种类表一行，不带 tier = 一等作品。
//   · persistence:"app-managed"：登录手势 / 上传手势时调 requestStoragePersistence()。
//   · reconcilePolicy:"app-driven"：回前台 / 回线 / 前台 60 s 只复查当前这一讲 + 当前夹。
//   · autoCacheOpenedFile:true：开过就留本机（离线能读）。
//   · readOnlyFiles:false：能把 PDF 拖进来上传；但 app 从不 save 到已有的讲义（lint：save 只在 lectures.ts）。
//   · offlineUploadReplay:"ask"；encryption：零 codec；2.3 的 lockByDefault / fileMarks 不开（修改锁要专门一轮；阅读器不改讲义，没有要锁的）。
//   · 采纳云端字节前验 `%PDF-` 头（挡登录页 HTML 这类假 200）；sidecar 那一行验 zip 的记号。
//   · sidecar（`.sidecar/…`，白板工单第 6 件）：同一个库、种类表多一行、一等。它要写已有的文件，所以写它的只有 src/lecture-sidecar.ts 一处（守卫逐名放行）。
//     `.sidecar/` 底下的不进书架的帧、不进「云端没了」的收敛（hidden）。

import { createStore, createOneDriveProvider, requestStoragePersistence, isCached, isDirty } from "@internal/store";
import type { Store, Collection, OneDriveAuth } from "@internal/store";
import { APP_ID, CLIENT_ID, AUTHORITY, SCOPES, MSAL_URL, COLLECTIONS, HIDDEN_NAME_RE } from "./config.ts";
import { DOC_KINDS, SIDECAR_DIR, SIDECAR_KIND } from "./identifiers.ts";
import { looksLikeZip } from "./sidecar/container.ts";
import { storeUI } from "./store-ui.ts";
import { appEncryption } from "./encryption.ts";
import { cloudOnline } from "./cloud-watch.ts";

const od = createOneDriveProvider({ clientId: CLIENT_ID, scopes: SCOPES, authority: AUTHORITY, msalUrl: MSAL_URL });
/** OneDrive auth 面（signIn/signOut/isSignedIn/onAuthChanged/retrySilentSignIn）。 */
export const auth: OneDriveAuth = od.auth;

/** PDF 规范：`%PDF-` 出现在文件头 1024 字节以内。 */
export function looksLikePdf(head: Uint8Array): boolean {
  const sig = [0x25, 0x50, 0x44, 0x46, 0x2d];
  outer: for (let i = 0; i + sig.length <= head.length; i++) { for (let j = 0; j < sig.length; j++) if (head[i + j] !== sig[j]) continue outer; return true; }
  return false;
}

let _activeBook: string | null = null;
/** 当前打开的讲义（身份 = 全路径）：cloud-gone 去抖 trash 绝不碰它。 */
export function setActiveBookName(name: string | null): void { _activeBook = name; }
export function activeBookName(): string | null { return _activeBook; }

const store: Store = createStore({
  provider: od.provider,
  ui: storeUI,
  appId: APP_ID,
  persistence: "app-managed",
  encryption: appEncryption,
  reconcilePolicy: "app-driven",
  validateAdopt: async (plain) => looksLikePdf(new Uint8Array(await plain.slice(0, 1024).arrayBuffer())),
  // 文档种类表（store 0.16，提案 = 库仓 ai-docs/20260929-proposal-doc-types.md）：身份怎么切、取回撞名戳插在哪，全由这张表推导。同一张表 src/identifiers.ts 也造了一份给纯代码用。
  docKinds: DOC_KINDS.map((k) => (k.kind === SIDECAR_KIND ? { ...k, validate: async (plain: Blob) => looksLikeZip(new Uint8Array(await plain.slice(0, 4).arrayBuffer())) } : k)),
  autoCacheOpenedFile: true,
  offlineUploadReplay: "ask",
  readOnlyFiles: false,
  signedIn: () => od.auth.isSignedIn(),
  isOnline: cloudOnline,   // 2026-11-03：判成连不上 = 库一条网都不打（store 2.2.4 起 collection 也认这个；家族设计稿 cloud-gate §3）
  activeIdentifier: () => _activeBook,
  // 夹里有什么是 store 的事（0.14.0）：写入方半成品 *.part / ~* / .tmp 与 v1 遗留 session.json / library.json 不进帧、不进 cloud-gone 收敛
  hidden: (identifier) => HIDDEN_NAME_RE.test(identifier) || identifier === SIDECAR_DIR || identifier.startsWith(`${SIDECAR_DIR}/`),
});

export function requireStore(): Store { return store; }

// ── collections（app schema；名字见 config.COLLECTIONS）──
/** 每讲读到哪里：manual —— setItem 只落本地（400ms 防抖），推云由 reading-position.ts 的 valuable-save 节律驱动 reconcileWithRemote。 */
export const readingPos: Collection = store.collection(COLLECTIONS.readingPos, { manual: true });

/** boot 门：hydrate 两个 collection（本地快、离线 OK、不碰网；云端后台对齐）。 */
export async function initCollections(): Promise<void> { await readingPos.init(); }
/** 事件驱动对齐（focus/online/复查）——读 status，别只 await。 */
export async function reconcileCollections(): Promise<void> { await Promise.allSettled([readingPos.reconcileWithRemote()]); }
export async function flushCollections(): Promise<void> { await Promise.allSettled([readingPos.flushLocal()]); }

export { requestStoragePersistence, isCached, isDirty };
export { wipeAppNamespace, scanAppNamespace } from "@internal/store";   // maintenance 面经接缝转口（factory-reset.ts 消费；库内 typed consent）
/** 还原出厂前置：释放本 store 实例（否则库进 blocked 报告）。之后任何面抛 StoreDisposedError——只能 reload。 */
export async function disposeStore(): Promise<void> { await store.dispose(); }
export type { Store, Collection, OneDriveAuth };
