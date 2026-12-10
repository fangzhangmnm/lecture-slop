# Lecture Slop 的流程图

> created 2026-12-09 by Claude Fable 5.2 · as-of v0.2.1 + 白板停靠窗（2026-12-10，Claude Opus 5.5）+ 每一讲的 sidecar（2026-12-10，Claude Fable 5.2）。改流程（新动作、改某一步）同一个提交更新这份。

## 总图

```
讲义那一侧（学术仓的脚本）
  └─ 拷 <讲次>.pdf 进 ~/onedrive/Apps/Lecture Slop/<课程线>/ ──OneDrive 客户端──▶ 云端应用文件夹
                                                                                  │
用户动作 ──▶ src/app.ts（接线）──▶ src/lectures.ts（一讲的动词）──▶ @internal/store ──┤ 讲义的字节（只读；上传除外）
     │                │                                              │           └ .lecture-slop/reading-position.json
     │                ├──▶ src/gallery-host.ts ──▶ @internal/gallery（书架，直接订阅库的文件夹）
     │                ├──▶ src/reader/vn.ts（界面、手势）──▶ src/reader/lecture.ts（胶片、步）──▶ pdf.js 画到画布
     │                └──▶ src/board-dock.ts（停靠窗、工具条、分界条）──▶ @internal/whiteboard（引擎，自己的 undo）
     │                         ├ 笔正在写 ──▶ vn.ts 这段时间不认触摸和笔
     │                         └ 白板的字节 ◀──▶ src/lecture-sidecar.ts ──▶ src/sidecar/container.ts（zip，一样东西一格）──▶ @internal/store
     │                                                                        └ .sidecar/<讲义的路径>.sidecar（一等，每一讲一个）
     └──────────────── 每到一步 ──▶ src/reading-position.ts ──▶ 库的集合（本机立刻、云端按节奏）
```

## 哪个操作走哪条流程

| 操作 | 流程 | 参数 |
|---|---|---|
| 启动，上次有开着的一讲 | 打开一讲 | 名字来自本机的 `last-open`；不出提示 |
| 书架上点一讲 / 「继续读」条点一讲 | 打开一讲 | 带已知大小（超过 80 MB 先问） |
| 拖 PDF 进来 / 上传钮 | 上传 → 打开一讲 | 只传一个文件时传完就打开 |
| 点 slide、横滑、方向键、滚轮、时间表、时间轴、拖动定位、胶片上点一张、链接 | 换一步 | 都落到 `show(步号)` |
| 回前台 / 回线 / 登录后 / 手动刷新 / 前台每分钟 | 后台追新 | 前四种一定问云端；每分钟那次信库刚列过的清单 |
| 书架里改名、移动 | 库的改名 → `onRenamed` | 阅读位置、`last-open`、正开着的身份跟着搬；那一讲的 sidecar 文件跟着搬（sidecar 自己搬家时库也报，不理） |
| 顶条上的白板钮、拖分界条、转屏 | 白板停靠窗摆位 | 竖屏在下、横屏（宽 > 高）在右；比例记在本机 |
| 白板上画、撤销、加一张、翻张 | 白板引擎自己的 → 存 sidecar | 不经阅读器；引擎报「变了」→ 存 sidecar |
| 换一讲 | 打开一讲 → 换白板 | 上一讲没落本机的立刻落；这一讲的从 sidecar 读进来（没有 = 空白的一张） |
| 切后台、关页面 | 存 sidecar | 不等那 1 秒，立刻落本机 |
| 回前台（离开够久）、回线、登录后 | 白板和云端对一次 | 眼前没有没存、没推的改动才对；换了就重读 |

## 每条流程的步骤

**打开一讲**（`app.ts openByName`）
1. `lectures.openLecture`：本机有副本 → 直接拿字节（不等登录、不等网）；没有 → 带进度下载再拿。只碰这一讲。
2. `reader.load(字节, 存着的位置)`：pdf.js 解析 → 读附件 `transcript.json`（没有 = 普通 PDF）→ `lecture.buildLecture` 算胶片和步 → 建画布 → 读 front 页上的链接 → 排版 → 显示那一步。算胶片和步随这一讲的句数涨。
3. 画：当前这张和前后几张先画；空闲时把整条胶片画完（随这一讲的页数涨，每张画一次）。
4. 记 `last-open`（本机）、刷这一讲的 `readAt`。
5. 后台追新一次。

**换一步**（`vn.ts show`）
1. 换对话框里的字、名字牌、进度；换了板就移胶片、补画附近几张。只碰这一步。
2. 报位置（页 + 句）→ `reading-position.notePosition` → 库的集合写本机（库自己隔 0.4 秒落盘）→ 停 10 秒（一直在翻最多 30 秒）推一次云端。推的是整份集合文件（随读过的讲数涨）。

**后台追新**（`app.ts refreshCurrent`）
1. `pullIfClean`：本机副本干净、云端有新版才换。只碰这一讲。
2. 换了 → 重新 `reader.load`，停在原来的页和句上。

**上传**（`lectures.uploadLecture`）
1. 验 `%PDF-` 头；按文件名定身份，撞名加序号（不覆盖）。
2. 存本机；登录着且有网就推云端。没推的留在书架上，由人点「处理…」。

**白板停靠窗摆位**（`board-dock.ts arrange`）
1. body 上挂 `board-open` / `board-side`，`--board-size` = 比例 × 窗口高（横屏 × 宽）；`#vn` 的底边（横屏是右边）让出这么多。
2. 讲义重排（`reader.relayout`：按 `#vn` 自己的尺寸算版面、重画附近几张）；拖分界条时只在松手那一下重排。引擎自己看着容器的尺寸。

**换一讲时的白板**（`board-dock.ts showLecture` → `fill`；存储 = `lecture-sidecar.ts`）
1. 开着的那一讲：`storage.leave` → 没落本机的立刻落，再推一次（不等）。
2. 新的一讲：白板先清空、不收输入 → `storage.load`：登录着且连得上就先 `pullIfClean`（本机干净、云端有新的 → 换成云端那份；一次元数据往返），再 `open` → 读 zip → 取白板那一格 → `wb.load(字节)`，恢复输入。随这一讲白板上的东西涨。
3. 读不了（不是 zip、坏了；或者白板那一格引擎不认）：状态栏说一声，这次打开期间不写这一讲。

**存 sidecar**（`lecture-sidecar.ts`）
1. 引擎报「变了」→ `storage.changed`：记下「到时候来取字节」，1 秒后落本机；同时给推云的调度器记一笔（停 10 秒推、最多 30 秒；`valuable-save.ts`，和阅读位置同一个模块、各自一个实例）。
2. 落本机（`commitLocal`）：取白板的字节（空的 = 拿掉那一格）→ 放进容器 → 整个容器 `save(…, tryPush:false)`。从没画过的讲不建文件。每次写整个文件，随这一讲 sidecar 的大小涨。
3. 推云（`push`）：登录着且连得上 → 同一份字节 `save(…, tryPush:true)`。库带着版本戳推；云端变过 → 库弹冲突面：选「云端覆盖本地」→ 白板重读；选取消 → 这次打开期间不再自动推，照常落本机。离线、没登录 → 记在本机的 `sidecar-unpushed` 里，回线时这一讲接着推，别的讲等下次打开那一讲。
4. 这个模块对库的操作排成一条队，落盘、推云、搬家不交错。

## 还随整体涨的点

- 白板每落一次本机、每推一次云端都是整个 sidecar 文件（一副白板几 KB 到几十 KB）。以后往 sidecar 里放大的东西时要重新看。
- 阅读位置的集合是一个文件，每次推云端推整份（一条约 80 字节，一千讲约 80 KB）。
- 书架每个文件夹一次列完（图库包和库的做法；一个课程线几十讲没有问题）。
