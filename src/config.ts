// 常量 SSoT。created 2026-12-09 by Claude Fable 5.2（形状抄 JustReadBooks src/config.ts）
//
// OneDrive：scope 永久 AppFolder（家规硬规则 #6）；authority /consumers = 只认个人账号（硬规则 #7）。
// CLIENT_ID = 微软 Entra 后台登记的 Lecture Slop 应用（user 2026-12-09 登记；只认个人账号；回调 https://slides.weebpaint.com/ 和 /dev/）。
//   留成空串 = 这一版不接云端：app 照常起、能读拖进来的 PDF，「连接 OneDrive」说明没接上（app.ts onSignIn；本机起服测试也走得到登录页，但回调地址对不上）。
export const APP_ID = "lecture-slop";
/** 图库包这台设备的记事本库名（家族命名 `<app>-<guid>.<用途>`，GUID 和 device-kv 前缀同一个）。 */
export const GALLERY_REGISTRY_DB = "lecture-slop-d7b11efa774476bc.gallery-registry";
export const CLIENT_ID: string = "9658dfcd-aada-42a8-928b-da164daebe09";
export const AUTHORITY = "https://login.microsoftonline.com/consumers";
export const SCOPES = ["Files.ReadWrite.AppFolder", "offline_access"];
export const MSAL_URL = "./vendor/msal/msal-browser.min.js";

/** 书架里不当讲义、也不当杂物显示的名字：写入方的半成品（讲义那一侧拷进应用文件夹时、OneDrive 客户端同步到一半时）。 */
export const HIDDEN_NAME_RE = /(^|\/)([^/]*\.part|~[^/]*|[^/]*\.tmp)$/i;

// ── 位置写盘节律（和 JustReadBooks / JustReadPapers 同值）──
/** 翻句停下这么久才推云。 */
export const POSITION_DEBOUNCE_MS = 10_000;
/** 一直在翻也最多这么久推一次。 */
export const POSITION_HEARTBEAT_MS = 30_000;
/** 白板变了之后攒这么久落本机（sidecar；推云的节律用上面两个数）。 */
export const SIDECAR_LOCAL_DEBOUNCE_MS = 1000;
/** 前台轮询云端新鲜度的周期；只复查当前这一讲 + 当前夹。 */
export const FOREGROUND_POLL_MS = 60_000;
/** 问云端的硬超时。 */
export const CLOUD_CHECK_TIMEOUT_MS = 8000;
/** 藏到后台多久以内回来不算「醒来」要重核。 */
export const WAKE_RECHECK_AFTER_MS = 2 * 60 * 1000;
/** 大件提示阈值：一讲的 PDF 一般 1–5 MB；超过这个数先说大小再下。 */
export const BIG_LECTURE_BYTES = 80 * 1024 * 1024;

/** collection 名（云端 `.lecture-slop/<name>.json`）。 */
export const COLLECTIONS = {
  readingPos: "reading-position",   // 每讲读到哪里（key = 讲义的路径）
} as const;

/** pdf.js 在 vendor/ 里，运行时按相对路径加载，不进 bundle（worker 要一个真的网址）。 */
export const PDFJS_URL = "./vendor/pdfjs/pdf.min.mjs";
export const PDFJS_WORKER_URL = "./vendor/pdfjs/pdf.worker.min.mjs";
