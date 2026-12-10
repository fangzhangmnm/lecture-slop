export declare const APP_ID = "lecture-slop";
/** 图库包这台设备的记事本库名（家族命名 `<app>-<guid>.<用途>`，GUID 和 device-kv 前缀同一个）。 */
export declare const GALLERY_REGISTRY_DB = "lecture-slop-d7b11efa774476bc.gallery-registry";
export declare const CLIENT_ID: string;
export declare const AUTHORITY = "https://login.microsoftonline.com/consumers";
export declare const SCOPES: string[];
export declare const MSAL_URL = "./vendor/msal/msal-browser.min.js";
/** 书架里不当讲义、也不当杂物显示的名字：写入方的半成品（讲义那一侧拷进应用文件夹时、OneDrive 客户端同步到一半时）。 */
export declare const HIDDEN_NAME_RE: RegExp;
/** 翻句停下这么久才推云。 */
export declare const POSITION_DEBOUNCE_MS = 10000;
/** 一直在翻也最多这么久推一次。 */
export declare const POSITION_HEARTBEAT_MS = 30000;
/** 白板变了之后攒这么久落本机（sidecar；推云的节律用上面两个数）。 */
export declare const SIDECAR_LOCAL_DEBOUNCE_MS = 1000;
/** 前台轮询云端新鲜度的周期；只复查当前这一讲 + 当前夹。 */
export declare const FOREGROUND_POLL_MS = 60000;
/** 问云端的硬超时。 */
export declare const CLOUD_CHECK_TIMEOUT_MS = 8000;
/** 藏到后台多久以内回来不算「醒来」要重核。 */
export declare const WAKE_RECHECK_AFTER_MS: number;
/** 大件提示阈值：一讲的 PDF 一般 1–5 MB；超过这个数先说大小再下。 */
export declare const BIG_LECTURE_BYTES: number;
/** collection 名（云端 `.lecture-slop/<name>.json`）。 */
export declare const COLLECTIONS: {
    readonly readingPos: "reading-position";
};
/** pdf.js 在 vendor/ 里，运行时按相对路径加载，不进 bundle（worker 要一个真的网址）。 */
export declare const PDFJS_URL = "./vendor/pdfjs/pdf.min.mjs";
export declare const PDFJS_WORKER_URL = "./vendor/pdfjs/pdf.worker.min.mjs";
