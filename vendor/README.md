# vendor（家族规矩：依赖放进仓，不走 CDN）

| 库 | 版本 | 来源 | 拷了什么 |
|---|---|---|---|
| pdf.js | 4.4.168 | npm `pdfjs-dist@4.4.168` 的 `build/` | `pdf.min.mjs`、`pdf.worker.min.mjs`、`LICENSE` |
| KaTeX | 0.16.11 | npm `katex@0.16.11` 的 `dist/` | `katex.min.js`、`katex.min.css`、`contrib/auto-render.min.js`、`fonts/*.woff2`、`LICENSE` |

- 和 cdnjs 上同版本的文件逐字节一致（2026-12-07 比过 sha256）。
- KaTeX 只拷了 woff2 字体：css 里 woff、ttf 那两档找不到时浏览器用 woff2，现在的浏览器都支持。
- 2026-12-09 做成家族 PWA 时加的（从 JustReadBooks 的 `vendor/` 原样拷来，Claude Fable 5.2）：
  - `msal/msal-browser.min.js`：微软登录库，只由 `@internal/store` 加载（`src/config.ts` 的 `MSAL_URL`）。
  - `vue/`：图库包要的 Vue 运行时（版本见 `vue/VERSION`），打进 bundle。
  - `internal-css/`：图库包和界面零件包的样式表；收了新版的包之后照那里的 README 手动刷新。
- pdf.js、KaTeX 不进 bundle，页面按相对路径加载；离线壳预缓存它们（`service-worker.js` 的清单）。
