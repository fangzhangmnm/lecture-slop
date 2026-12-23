// 跑全部测：`npm test`（node 直跑 .ts：node 24 strip-types）。新测文件在这里 import 一行即可。created 2026-12-09 by Claude Fable 5.2（形状抄 JustReadBooks）
import "./redline-guard.test.mjs";
import "./cloud-watch.test.mjs";
import "./sw-cache-scope.test.mjs";
import "./sw-redirect.test.mjs";
import "./i18n-and-assets.test.mjs";
import "./valuable-save.test.mjs";
import "./lecture.test.mjs";
import "./reading-position.test.mjs";
import "./page-title.test.mjs";
import "./sidecar-container.test.mjs";
import "./nav.test.mjs";
import { run } from "./runner.mjs";
console.log("\n  Lecture Slop —— app 域测试（store / gallery 契约在各包 test/）\n");
await run();
