// 红线守卫（结构性，非行为）：接缝之外不得出现第二条存储/云路径。2026-12-09 拷入 Lecture Slop by Claude Fable 5.2（源 = JustReadBooks test/redline-guard.test.mjs，Claude Fable 5.1 2026-09-19）
//   白名单：src/app-store.ts（store 接缝）、src/device-kv.ts（localStorage 唯一器官）、src/config.ts（常量 SSoT：URL/路径字符串，不是访问）。
//   src/identifiers.ts（2026-10-21，store 0.16 种类表）只准从 @internal/store 拿纯函数 createIdentifiers（+ type），逐名检查——照 WXHW。
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it, assert } from "./runner.mjs";

const SEAM = new Set(["src/app-store.ts", "src/device-kv.ts", "src/config.ts"]);
const BAD = [
  { re: /\blocalStorage\b/, why: "raw localStorage" },
  { re: /\bindexedDB\b|\bIDBDatabase\b/, why: "raw IndexedDB" },
  { re: /PublicClientApplication|msal-browser|loginRedirect|acquireToken/, why: "raw MSAL" },
  { re: /graph\.microsoft\.com|login\.microsoftonline\.com/, why: "raw Graph/AAD URL" },
  { re: /\bcaches\.(open|keys|delete)\b/, why: "Cache Storage outside SW/pwa-shell" },
];
// 语音包的字节层（Cache Storage `pwa-models`，家族共享名，只动自己内嵌清单认得的包）0.2.19 起在 @internal/model-packs 里（周账 F-29；0.2.14–0.2.18 曾是 src/model-packs.ts）——
//   src/ 里只剩 pwa-shell.ts 碰 Cache Storage（只清 lecture-slop- 前缀）。
const ALLOW_CACHES = new Set(["src/pwa-shell.ts"]);
// 还原出厂（src/factory-reset.ts，2026-10-21 家规 2½）：store 命名空间走库的 wipeAppNamespace；库之外只多一个 gallery-registry 库（gallery 0.8.7 宿主命名）要它自己 indexedDB.deleteDatabase。
const ALLOW_IDB = new Set(["src/factory-reset.ts"]);
// 黄线区（家规白名单制，2026-09-03）：JRB 的外接服务白名单只有「模型源」（CLAUDE.md「黄线区」；家族级白名单 ②：只读 GET 分片、逐片 sha256）——
//   发请求的代码 0.2.19 起在 @internal/model-packs（值级 import 只准 src/read-aloud-host.ts，下面那条 seam 测试守）；**src/ 里零联网文件**（0.2.14–0.2.18 曾是 src/model-packs.ts）。
const ALLOW_NET = new Set([]);
const NET_BAD = [
  { re: /\bSpeechRecognition\b|webkitSpeechRecognition/, why: "system speech recognition (audio leaves device)" },
  { re: /\bspeechSynthesis\b|SpeechSynthesisUtterance/, why: "system speech synthesis (desktop browsers send the text to a server; read-aloud goes through @internal/read-aloud)" },
  { re: /new WebSocket\(|XMLHttpRequest|sendBeacon/, why: "network channel outside whitelist" },
  { re: /\bfetch\(\s*(?!["'`]\.\/)/, why: "fetch to a non-relative URL outside whitelist" },
];
function* walk(dir) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) yield* walk(p); else if (/\.ts$/.test(f)) yield p; } }

describe("redline-guard", () => {
  it("src/ 里接缝之外零裸 localStorage / IDB / MSAL / Graph", () => {
    const hits = [];
    for (const p of walk("src")) {
      const rel = p.replace(/\\/g, "/");
      if (SEAM.has(rel)) continue;
      readFileSync(p, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;   // 注释行豁免（说明性提及）
        for (const { re, why } of BAD) {
          if (why.startsWith("Cache Storage") && ALLOW_CACHES.has(rel)) continue;
          if (why === "raw IndexedDB" && ALLOW_IDB.has(rel)) continue;
          if (re.test(line)) hits.push(`${rel}:${i + 1} [${why}] ${line.trim().slice(0, 100)}`);
        }
      });
    }
    assert(hits.length === 0, "red-line guard hits:\n" + hits.join("\n"));
  });
  it("黄线区：src/ 里零白名单外的外发通道", () => {
    const hits = [];
    for (const p of walk("src")) {
      const rel = p.replace(/\\/g, "/");
      readFileSync(p, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;
        for (const { re, why } of NET_BAD) {
          if (why.startsWith("fetch to a non-relative URL") && ALLOW_NET.has(rel)) continue;
          if (re.test(line)) hits.push(`${rel}:${i + 1} [${why}] ${line.trim().slice(0, 100)}`);
        }
      });
    }
    assert(hits.length === 0, "yellow-line guard hits:\n" + hits.join("\n"));
  });
  it("@internal/store 值级 import 只在 src/app-store.ts（src/identifiers.ts 只准 createIdentifiers）；@internal/encryption 只在 src/encryption.ts", () => {
    const hits = [];
    for (const p of walk("src")) {
      const rel = p.replace(/\\/g, "/");
      const src = readFileSync(p, "utf8");
      for (const m of src.matchAll(/^import\s+(type\s+)?[^;]*?from\s+["'](@internal\/(store|encryption))["']/gm)) {
        if (m[1]) continue;
        if (m[2] === "@internal/store" && rel !== "src/app-store.ts") {
          const members = (m[0].match(/\{([^}]*)\}/)?.[1] ?? "").split(",").map((x) => x.trim()).filter(Boolean);
          const pureOnly = rel === "src/identifiers.ts" && members.length > 0 && members.every((x) => x === "createIdentifiers" || x.startsWith("type "));
          if (!pureOnly) hits.push(`${rel}: ${m[0]}`);
        }
        if (m[2] === "@internal/encryption" && rel !== "src/encryption.ts") hits.push(`${rel}: ${m[0]}`);
      }
    }
    assert(hits.length === 0, "seam violations:\n" + hits.join("\n"));
  });
  it("阅读器纪律：file.save() 只在 src/lectures.ts（上传，mode:\"new\"）——已有的讲义从不改写；sidecar 只在 src/lecture-sidecar.ts 写", () => {
    const hits = [];
    // 放行的写法，逐个文件逐个名字：
    //   src/board-dock.ts 的 wb.save() = 白板引擎交出一包字节，不是写文件；
    //   src/lecture-sidecar.ts 的 sidecarFile(…).save( = 写这一讲的 sidecar（白板工单第 6 件；路径只能是 sidecarPathOf 算出来的）。
    const ALLOWED = { "src/board-dock.ts": /\bwb\.save\(\)/g, "src/lecture-sidecar.ts": /\bsidecarFile\([^()]*\)\.save\(/g };
    for (const p of walk("src")) {
      const rel = p.replace(/\\/g, "/");
      if (rel === "src/lectures.ts") continue;
      readFileSync(p, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;
        const rest = ALLOWED[rel] ? line.replace(ALLOWED[rel], "") : line;
        if (/\.save\(/.test(rest)) hits.push(`${rel}:${i + 1} ${line.trim().slice(0, 100)}`);
      });
    }
    assert(hits.length === 0, "save() outside lectures.ts:\n" + hits.join("\n"));
  });
  it("sidecar 的文件对象只从 sidecarPathOf 算出来的路径造：src/lecture-sidecar.ts 里 requireStore().file( 只出现在 sidecarFile 那一行", () => {
    const lines = readFileSync("src/lecture-sidecar.ts", "utf8").split("\n").filter((l) => !/^\s*\/\//.test(l) && /\.file\(/.test(l));
    assert(lines.length === 1 && /^const sidecarFile = /.test(lines[0]), "unexpected .file( in lecture-sidecar.ts:\n" + lines.join("\n"));
    const paths = [...readFileSync("src/lecture-sidecar.ts", "utf8").split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n").matchAll(/sidecarFile\(([^,()]+)/g)].map((m) => m[1].trim());
    const bad = paths.filter((x) => !["path", "o.path", "src", "dst"].includes(x));
    assert(bad.length === 0, "sidecarFile called with something that is not a sidecar path: " + bad.join(", "));
  });
});
