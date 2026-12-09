import { requestStoragePersistence, isCached, isDirty } from "@internal/store";
import type { Store, Collection, OneDriveAuth } from "@internal/store";
/** OneDrive auth 面（signIn/signOut/isSignedIn/onAuthChanged/retrySilentSignIn）。 */
export declare const auth: OneDriveAuth;
/** PDF 规范：`%PDF-` 出现在文件头 1024 字节以内。 */
export declare function looksLikePdf(head: Uint8Array): boolean;
/** 当前打开的讲义（身份 = 全路径）：cloud-gone 去抖 trash 绝不碰它。 */
export declare function setActiveBookName(name: string | null): void;
export declare function activeBookName(): string | null;
export declare function requireStore(): Store;
/** 每讲读到哪里：manual —— setItem 只落本地（400ms 防抖），推云由 reading-position.ts 的 valuable-save 节律驱动 reconcileWithRemote。 */
export declare const readingPos: Collection;
/** boot 门：hydrate 两个 collection（本地快、离线 OK、不碰网；云端后台对齐）。 */
export declare function initCollections(): Promise<void>;
/** 事件驱动对齐（focus/online/复查）——读 status，别只 await。 */
export declare function reconcileCollections(): Promise<void>;
export declare function flushCollections(): Promise<void>;
export { requestStoragePersistence, isCached, isDirty };
export { wipeAppNamespace, scanAppNamespace } from "@internal/store";
/** 还原出厂前置：释放本 store 实例（否则库进 blocked 报告）。之后任何面抛 StoreDisposedError——只能 reload。 */
export declare function disposeStore(): Promise<void>;
export type { Store, Collection, OneDriveAuth };
