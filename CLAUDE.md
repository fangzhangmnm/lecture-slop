# Lecture Slop — 给 coding agent 的约定

> created 20261207 by Claude Opus 5.5（那时叫 SlideVN）· 2026-12-09 重写 by Claude Fable 5.2（改名 + 做成家族 PWA 的范式）· as-of v0.2.7（2026-12-23：浏览器的后退、前进，推了开发版）。
> 是什么、怎么用见 `README.md`。家族总规则 `../CLAUDE.md` 照旧。

- **名字**：Lecture Slop（user 2026-12-09：「可能slidesVN这个名字不够响亮，过了一天就没记住确实比较red flag，改名lecture slop吧」）。学术那边做讲义的仓也叫这个名字（`~/jupyter/20130831 Academic/20261206 Lecture Slop`，两个 skill 和各讲的素材），这个仓是看讲义的 app。git 历史里 12-07 到 12-09 的提交写的是 SlideVN。
- **定位**：user 12-09「我们这个其实就是jrp 2.0」。所以没有转写附件的普通 PDF 也能开（每页一个没有字幕的步）。读论文（JustReadPapers）自己的仓、网址、OneDrive 文件夹都没动；要不要把那边的论文和阅读位置接过来，user 没说，不做。
- **范式**：user 12-09「做彻底，做成pwa的范式，就是onedrive」「讲义pdf当然是私有」。骨架、接库、书架、离线壳、弹面、黑匣子都是从读书（JustReadBooks 0.2.43）拷来改名的；要改这些先看读书那边现在长什么样，两边别各走各的。
- **地址**：`https://slides.weebpaint.com/`（正式版）、`/dev/`（开发版；user 12-09「slides.weebpaint.com 呗」）。GitHub Pages（`.github/workflows/deploy.yml`：prod 分支 → `/`，main → `/dev/`；user 12-09「不是gh pages吗」「没宣发先不用走腾讯吧」）。以后要走腾讯云 EdgeOne 时照家族根 `ai-docs/20261128-edgeone-pages-hosting.md` 加一步。**push prod 之前先问 user**。
  - 2026-12-09 上线：公开仓 `fangzhangmnm/lecture-slop`（只有 0.2.1 起的历史；12-06 到 12-09 的开发历史在 OneDrive 备份仓的 `master` 分支，没上 GitHub，user「旧历史也删一下，但是源码仓公开」）。Porkbun `slides` CNAME → `fangzhangmnm.github.io`；仓的 Pages 填了自定义域名（`gh api -X PUT repos/fangzhangmnm/lecture-slop/pages -f cname=…`），证书签好后 `-F https_enforced=true`，证书到 2027-03-09。新证书刚签下来的一两分钟里，有的节点还在发旧证书（curl 报名字对不上），等一下就好。
- **讲义在哪**：OneDrive 的应用文件夹（`Apps/Lecture Slop/<课程线>/<讲次>.pdf`）。讲义不进这个仓、不上网站。学术仓的 `lecture-slides/local/publish_space_AI.py` 把 PDF 拷进本机的 `~/onedrive/Apps/Lecture Slop/`，OneDrive 客户端传上去（user 12-07：「学术仓需要推appfolder，而不是让我手拷」）。
- **格式只认 `ai-docs/20261207-interface.md`**：讲义那一侧怎么做是那边的事。要改格式，先改那份文档，再两边一起改。
- **数据**（等级照家族根 `ai-docs/20261016-data-safety-model.md` §2）：

  | 层 | 键 / 库 | 内容 | 等级 |
  |---|---|---|---|
  | 云端应用文件夹 | `<课程线/>讲次.pdf`、`.trash/`、`.backup/` | 讲义 | 一等 |
  | 云端应用文件夹 | `.sidecar/<讲义的路径>.sidecar` | 每一讲的 sidecar：zip，一样东西一格，现在只有白板那一格（格式 = `ai-docs/20261210-sidecar-format.md`） | 一等（user 2026-12-10） |
  | 云端应用文件夹 | `.lecture-slop/reading-position.json` | 每讲读到哪里（一条的样子写在 `src/position-entry.ts` 头上） | 四等里允许跨设备合并的游标 |
  | IndexedDB `lecture-slop.defaultStore`（库） | 讲义的本机副本 + 那份集合 | | 本机副本 = 一等（脏的不驱逐） |
  | localStorage，前缀 `lecture-slop-d7b11efa774476bc:`（device-kv） | theme / lang / shelf-layout / last-open / gallery-folder / last-scene / diag-log / board-open / board-size-stack / board-size-side / sidecar-unpushed | 设备属性、本机指针、黑匣子、白板停靠窗开没开和占多大、哪几讲的 sidecar 落了本机还没推上去 | 四等 |
  | IndexedDB `lecture-slop-d7b11efa774476bc.gallery-registry` | 图库包的多库登记 | 单库，几乎空 | 四等 |
  | Cache Storage `lecture-slop-<hash>` / `lecture-slop-dev-<hash>` | 离线壳 | | 四等 |

- **接缝**：`src/app-store.ts` 是 `@internal/store` 唯一的值级 import（`src/identifiers.ts` 只准拿 `createIdentifiers`）；`src/encryption.ts` 零 codec；`src/device-kv.ts` 是 localStorage 唯一的入口；阅读器从不改写已有的讲义（`save(` 只在 `src/lectures.ts` 的上传里）；写 sidecar 的只有 `src/lecture-sidecar.ts`（守卫和构建脚本逐名放行 `sidecarFile(…).save(`）。`test/redline-guard.test.mjs` 和 `scripts/build.sh` 守着。
- **库的版本**：同步库 2.3.6、图库库 0.9.3、加密库 0.2.2、界面零件库 0.1.3、白板引擎 0.0.0（开发期的包，用 ScratchPad 仓的 `scripts/engine-dev-install.sh` 装；第一个版本号要等 user 看过引擎的导出面，之后换成 `engine-pull-package.sh` 收货。样式表另拷一份到 `vendor/internal-css/whiteboard.css`）。`lockByDefault`（修改锁）和 `fileMarks`（星、收起）没开：阅读器不改讲义。
- **微软后台登记**：`src/config.ts` 的 `CLIENT_ID`（user 2026-12-09 登记，名称 Lecture Slop，只认个人账号，回调是上面两个网址）。留成空串 = 不接云端的构建：不起登录、不问云端，只存本机。新地址上的登录、同步整条路还没有实测过。
- **阅读器**：`src/reader/lecture.ts`（从 PDF 的页数和附件算胶片和步，纯函数）+ `src/reader/vn.ts`（界面和手势）。手势、版面、数字是从 12-07 的那张阅读器网页原样搬的，改手势要同时改 README「怎么用」。搬之前的两张网页在 12-09 之前的 git 历史里（那段历史只在本机和 OneDrive 的备份仓的 `master` 分支上，没上 GitHub）。
- **黄线区**：不接任何第三方网络服务；云端全经 `@internal/store`（OneDrive 应用文件夹）。pdf.js、KaTeX 在 `vendor/`，按相对路径加载。
- **用户的版式规矩**（从学术仓 `lecture-slides/local/README.md` 搬来）：
  - 主力设备：iPad mini（常单手拿）、电脑、VR。横屏为主。
  - 单手拿时拇指在一侧：常用按键放在左边、贴边。
  - 「回到刚才」和网格两个按钮在顶条右边、时间表按钮旁边，只有图标，一直占着位置（不在浏览时「回到刚才」灰着）；顶条 36px 高（user 2026-12-18：「那2个按钮挡在屏幕中间，很碍事。我建议把它放在右上角」「那2个按钮可以做不用文字，这样占的地方小点」；AI 提放进顶条，user：「可以做，然后时间轴也不要做的那么窄」；原来搬来的版式规矩写的是「回到刚才」在左下角）。edited by Claude Opus 5.5 2026-12-18
  - 不要「点一下开始」这类说明性的步骤和文字；不要免责声明；不要说明页。
  - AI 不判断讲课内容的轻重，阅读器里不加「重点」之类的标记。
- **12-09 上线后的状态**：
  - iPad 登录成功、同意落地，app 已往 `Apps/Lecture Slop/.lecture-slop/reading-position.json` 写成功。
  - 学术仓推了六讲进应用文件夹（`publish_appfolder_AI.py`）。
  - Win Pocket 的 Edge 登录回程报 `server_error`，iPad 能过。这是家族登录故障案卷 `../ai-docs/20260823-onedrive-new-consent-403-and-authority-mismatch.md` §9.1 的「故障 A」（浏览器里的微软登录状态），§12 有这次的记录。
  - **待办**：在 Win Pocket 的 InPrivate 窗口里试一次登录（user：「我忘了测试inprivate里面能不能授权。也许是我windows登录的错」）。
  - **还没验过**：书架列出六讲、点开下载阅读、换设备接着读、离线再开。
- **工单**：app 本体的分刀 = `ai-docs/workorders/app.md`（家族工单 v1）。白板和 sidecar 那一条线的旧工单在家族根，不迁。
- **后退、前进**（2026-12-23，工单第 1 刀，Claude Fable 5.2）：`src/nav.ts`，浏览器历史里的每一条 = 一屏（书架的文件夹和视图、设置、一讲）。换屏一律经它：往里进 `nav.enter`、「回去」的钮 `nav.leave`、同一层里改写 `nav.amend`；后退、前进落地由 `app.ts` 的 `showPlace` 摆界面。新加一屏 = `Place` 加一项 + `showPlace` 加一段。只有人点、按键触发的换屏才加条（原因在 `nav.ts` 头注释）；讲义里面的浏览、纵览、翻句不进历史。别的地方不许直接调 `history.pushState` / `replaceState`（`app.ts` 里 `?reset` 那一处只改网址、state 原样带着）。
- **白板停靠窗**（user 12-09：「lecture slop可以加一个可以白板的小窗」；2026-12-10 白板工单第 5 件，Claude Opus 5.5；工单 = 家族根 `ai-docs/20261209-whiteboard-engine-and-lecture-slop-dock.md`）：`src/board-dock.ts`。竖屏在讲义下面、横屏（宽 > 高）在右边，分界条能拖；开关是顶条左边书架旁的笔。阅读器的版面按 `#vn` 自己的尺寸算（不按窗口）；`blocked()` 为真（笔在白板上写）时阅读器不认触摸和笔；白板上的两指不算阅读器的捏合；在白板文字框里打字不翻句。一讲一副白板，存在这一讲的 sidecar 里（见下一条）；停靠窗只把字节交给 `storage`（`BoardStorage`，定义在 `board-dock.ts`），不知道存在哪。`wb.save()` 是引擎交出字节，阅读器纪律的守卫只放行 `src/board-dock.ts` 里这一个写法。
- **每一讲的 sidecar**（2026-12-10 白板工单第 6 件，Claude Fable 5.2；存法 user 当天看过：「好，都同意」）：`.sidecar/<讲义的路径>.sidecar`，种类表多一行、一等、zip 容器、一样东西一格。格式和读写的规矩 = `ai-docs/20261210-sidecar-format.md`；容器 = `src/sidecar/`（纯函数，node 直接测）；经库存取 = `src/lecture-sidecar.ts`。
  - user 12-10 定的：后缀叫 sidecar（不叫 notes）；一等；删讲义时 sidecar 留在原地；每一讲上次翻到第几张、视图不记；要一个加东西不用升大版本的容器（「不用吃书，不会加新东西之后导致之前的都读不出来」）。
  - 节奏：白板变了攒 1 秒落本机（换一讲、切后台不等）；推云停 10 秒一次、最多 30 秒一次。打开一讲的白板时先和云端对一次，对完之前白板不收输入（对的过程中写的东西会被换进来的那份盖掉）。
  - **往 sidecar 里加东西 = 在 `src/sidecar/container.ts` 加一个格的名字，由那样东西自己的模块读写那一格；不改容器、不动别的格。** 不认识的格原样带回，读不了的格不写回。
  - 书架上「有 N 讲没同步好」那一问把没推上去的 sidecar 刨掉了（书架上看不到 sidecar）；离线常驻条上的份数是库报的总数，包括 sidecar。
  - 书签 = 「读到哪里」（user 12-10：「我说的书签就是读到哪里了呀」「用集合也行」）：留在集合里，不进 sidecar。

## 命令

`npm test`（node 直跑）· `bash scripts/build.sh`（类型检查 + 接缝 lint + 图标对账 + 裸中文扫描 + esbuild → `dist/lecture-slop-<hash>.mjs`）· `npm run smoke`（无头浏览器：启动、书架、上传、阅读器手势、刷新后位置还在；先 build；有转写的那几项要 `LECTURE_PDF=<一份讲义的路径>`）· `node test/board-smoke.mjs`（无头：白板停靠窗；先 build）· `bash scripts/gen-api.sh` · `./bump.sh vX.Y.Z-YYYY-MM-DD`。
流程图 = `ai-docs/20261209-pipelines.md`（改流程同一个提交更新）。
