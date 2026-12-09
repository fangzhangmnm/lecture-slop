# Lecture Slop 读什么：讲义那一侧要交出的东西

> created 20261207 by Claude Opus 5.5 · as-of v0.2.1 / 2026-12-09（Claude Fable 5.2：书架清单和 file:// 那套包装退役，讲义改放 OneDrive 应用文件夹，读到哪里改成跟着 OneDrive 走的记录；`transcript.json` 没变）

Lecture Slop 只认这里写的格式。产出讲义的那一侧（现在是学术仓 `20261206 Lecture Slop` 的 lecture-slides skill，`build_lecture_pdf_AI.py`）怎么做都行，交出来的东西照这份来。**改格式先改这份文档**，再两边一起改。

## 一讲 = 一个 PDF

- 每页一块板（slide），横屏，3:2 最合适。PDF 最前面可以有封面、时间表这类页：在 `transcript.json` 的 `front` 里列出来的，阅读器放在胶片最前面（各占一个静默步）；没列出来、`segments[].page` 也没用到的页，阅读器不显示。
- 页上的 PDF 链接（Link 批注）阅读器认：点到了就跳。目标是 named destination `seg-<i>` 的，跳到第 `i` 段（`segments` 的下标）的第一句；别的目标跳到目标页在胶片上的第一步。时间表页的每一行做成指向 `seg-<i>` 的链接，就能点着跳；别的 PDF 阅读器里点了也会翻到那一页。
- 整讲转写是 PDF 的嵌入附件，文件名必须是 `transcript.json`（UTF-8）。
- 每页的 PDF Text 批注（这一页对应的原文）阅读器不读，是给别的 PDF 阅读器看的。

## `transcript.json`

```json
{
  "title": "Someone, Some Course, Lecture 4（某暑期学校, 2026-11-12）",
  "lecturer": "Someone",
  "end": "104:26",
  "front": [0, 1],
  "segments": [{"start": "00:09", "end": "04:24", "title": "Recap of last lecture", "page": 2}],
  "lines": [{"seg": 0, "t": 9, "who": "lecturer", "text": "Thank you very much.",
             "html": "Thank <span class=\"fw\">you</span> <span class=\"fw\">very</span> <span class=\"fw\">much</span>."}]
}
```

| 字段 | 意思 |
|---|---|
| `title` | 整讲的标题。阅读器现在不显示（网页标题固定是 SlideVN）。 |
| `lecturer` | 名字牌上讲课人的名字。缺了显示「讲课人」。 |
| `end` | 整讲长度，`分:秒`（分可以超过 60）。时间轴按它算比例。 |
| `front` | （可选）排在胶片最前面的页，从 0 数，按顺序；一般是封面、时间表。每页一个静默步，不占时间（时间轴停在 0）。缺了就是没有。 |
| `segments[]` | 一段 = 讲课人一块板讲的那段时间，按时间顺序、首尾相接。 |
| `segments[].start` / `.end` | `分:秒`。 |
| `segments[].title` | 段标题，时间表里显示，可以含 `$…$`（KaTeX 渲染）。 |
| `segments[].page` | 这段对应 PDF 第几页，**从 0 数**。几段可以共用一页（没写新板书时沿用上一块板）。 |
| `lines[]` | 一句一条，按时间顺序。 |
| `lines[].seg` | 属于第几段（`segments` 的下标）。 |
| `lines[].t` | 时间，秒（整数）。 |
| `lines[].who` | `lecturer` 讲课人 / `q` 台下 / `note` 勘误（讲义那一侧加的，蓝字）。 |
| `lines[].text` | 纯文本，拖动定位时显示开头。 |
| `lines[].html` | 显示用的 HTML，直接放进页面（所以只认自己产出的 PDF）。可以有 `$…$` 公式和 `<span class="fw">`（浅灰：算子、胶水词）。 |

- 胶片上的页 = 先 `front`，再 `segments[].page` 去重、按首次出现的顺序。
- 一块板上没有句子：阅读器给它一个静默步（对话框空着）。

- 没有 `transcript.json` 附件的 PDF 也能开（0.2.1 起）：胶片 = 全部页，每页一个静默步，没有时间、没有对话框。
- 附件在但形状不对（不是 JSON、缺 `segments` / `lines` / `end`、段指向 PDF 里没有的页、句指向没有的段）：打不开，界面说原因，不猜。

## 讲义放在哪（0.2.1 起）

OneDrive 的应用文件夹 `Apps/Lecture Slop/`：

```
Apps/Lecture Slop/
  Some Course 2026/L4.pdf      ← 文件夹 = 课程线，文件 = 一讲
  Some Thesis/S7.1.pdf
  .lecture-slop/reading-position.json                ← app 自己写的，别动
  .trash/  .backup/                                  ← 库的回收站和备份箱
```

- 讲义那一侧只管往课程线的文件夹里放 `<讲次>.pdf`；同名 = 新的一版换掉旧的（app 发现本机副本是干净的就悄悄换，停在原来的页和句上）。
- 正在写的半成品用 `*.part`、`~*`、`*.tmp` 这三种名字，书架不列它们；写完改名成 `.pdf`。
- 书架按文件夹列，名字就是文件名去掉 `.pdf`。0.2.0 的 `library.json`（书架清单）和 `<讲次>.pdf.js`、`library.js`（从本地文件夹直接打开用的包装）不再读，讲义那一侧不用再生成。

## 读到哪里（0.2.1 起）

每讲一条，放在跟着 OneDrive 走的集合 `reading-position` 里（云端 `.lecture-slop/reading-position.json`），键 = 讲义的路径（`课程线/讲次.pdf`）：

```json
{ "version": 1, "minor": 0, "patch": 0, "page": 5, "line": 86, "readAt": 1765300000000 }
```

| 字段 | 意思 |
|---|---|
| `page` | 停在 PDF 的第几页，从 0 数。 |
| `line` | 停在 `lines` 的第几条，从 0 数；这一步没有字幕（封面、时间表、没字幕的板、普通 PDF）= -1。 |
| `readAt` | 最后一次读的时刻，毫秒时间戳。 |
| `version` / `minor` / `patch` | 这条记录的格式版本。`version` 比 app 认得的大 = 更新的 app 写的，这一版不读、不改它。 |

- 打开时：先按 `line` 找那一句；讲义重做过、那一句不在了，按 `page` 找那一页的第一步；页也不在了，从头开始。
- 不认识的键原样带回。
- 0.2.0 记在浏览器 localStorage 里的 `lecture-slop:v2:<pdf 路径>` 不再读（换了网址，浏览器本来也带不过来）。
