export type Lang = "zh" | "en";
export declare const S: {
    readonly "common.ok": {
        readonly zh: "确定";
        readonly en: "OK";
    };
    readonly "common.cancel": {
        readonly zh: "取消";
        readonly en: "Cancel";
    };
    readonly "common.close": {
        readonly zh: "关闭";
        readonly en: "Close";
    };
    readonly "common.later": {
        readonly zh: "稍后";
        readonly en: "Later";
    };
    readonly "ui.appTitle": {
        readonly zh: "Lecture Slop";
        readonly en: "Lecture Slop";
    };
    readonly "ui.shelf": {
        readonly zh: "书架";
        readonly en: "Shelf";
    };
    readonly "ui.settings": {
        readonly zh: "设置";
        readonly en: "Settings";
    };
    readonly "ui.cloud": {
        readonly zh: "云端";
        readonly en: "Cloud";
    };
    readonly "ui.readerAria": {
        readonly zh: "阅读区";
        readonly en: "Reader";
    };
    readonly "ui.busy": {
        readonly zh: "处理中…";
        readonly en: "Working…";
    };
    readonly "ui.busyHint": {
        readonly zh: "请稍候";
        readonly en: "Please wait";
    };
    readonly "ui.busyAria": {
        readonly zh: "处理中";
        readonly en: "Working";
    };
    readonly "ui.updateText": {
        readonly zh: "有新版本";
        readonly en: "Update available";
    };
    readonly "ui.updateReload": {
        readonly zh: "刷新";
        readonly en: "Reload";
    };
    readonly "ui.updateDismiss": {
        readonly zh: "忽略";
        readonly en: "Dismiss";
    };
    readonly "ui.sheetInput2Ph": {
        readonly zh: "再次输入以确认";
        readonly en: "Repeat to confirm";
    };
    readonly "ui.landingTitle": {
        readonly zh: "还没有打开的讲义";
        readonly en: "No lecture open";
    };
    readonly "ui.landingHint": {
        readonly zh: "去书架挑一讲，或把 PDF 拖进来。";
        readonly en: "Pick one from the shelf, or drop a PDF here.";
    };
    readonly "ui.openShelf": {
        readonly zh: "打开书架";
        readonly en: "Open shelf";
    };
    readonly "ui.dropHint": {
        readonly zh: "松手上传到当前文件夹";
        readonly en: "Drop to upload into this folder";
    };
    readonly "ui.uploadPdf": {
        readonly zh: "上传 PDF";
        readonly en: "Upload PDF";
    };
    readonly "vn.lecturer": {
        readonly zh: "讲课人";
        readonly en: "Lecturer";
    };
    readonly "vn.audience": {
        readonly zh: "台下";
        readonly en: "Audience";
    };
    readonly "vn.erratum": {
        readonly zh: "勘误";
        readonly en: "Erratum";
    };
    readonly "vn.collapse": {
        readonly zh: "收起";
        readonly en: "Collapse";
    };
    readonly "vn.prev": {
        readonly zh: "上一句";
        readonly en: "Previous line";
    };
    readonly "vn.timetable": {
        readonly zh: "时间表";
        readonly en: "Timetable";
    };
    readonly "vn.back": {
        readonly zh: "回到刚才";
        readonly en: "Back to where I was";
    };
    readonly "vn.grid": {
        readonly zh: "纵览";
        readonly en: "Overview";
    };
    readonly "board.toggle": {
        readonly zh: "白板";
        readonly en: "Whiteboard";
    };
    readonly "board.aria": {
        readonly zh: "白板";
        readonly en: "Whiteboard";
    };
    readonly "board.split": {
        readonly zh: "拖动调整白板大小";
        readonly en: "Drag to resize the whiteboard";
    };
    readonly "board.pen": {
        readonly zh: "笔";
        readonly en: "Pen";
    };
    readonly "board.eraser": {
        readonly zh: "橡皮";
        readonly en: "Eraser";
    };
    readonly "board.lasso": {
        readonly zh: "套索";
        readonly en: "Lasso";
    };
    readonly "board.text": {
        readonly zh: "文字和公式";
        readonly en: "Text and formulas";
    };
    readonly "board.undo": {
        readonly zh: "撤销";
        readonly en: "Undo";
    };
    readonly "board.redo": {
        readonly zh: "重做";
        readonly en: "Redo";
    };
    readonly "board.clear": {
        readonly zh: "清空这一张";
        readonly en: "Clear this page";
    };
    readonly "board.prevPage": {
        readonly zh: "上一张";
        readonly en: "Previous page";
    };
    readonly "board.nextPage": {
        readonly zh: "下一张";
        readonly en: "Next page";
    };
    readonly "board.addPage": {
        readonly zh: "加一张";
        readonly en: "Add a page";
    };
    readonly "board.textPlaceholder": {
        readonly zh: "文字 + LaTeX（$…$）· 回车提交";
        readonly en: "Text + LaTeX ($…$) · Enter to commit";
    };
    readonly "vn.opening": {
        readonly zh: "正在打开：{name}";
        readonly en: "Opening: {name}";
    };
    readonly "vn.downloading": {
        readonly zh: "正在下载 {pct}%";
        readonly en: "Downloading {pct}%";
    };
    readonly "vn.downloadingUnknown": {
        readonly zh: "正在下载…";
        readonly en: "Downloading…";
    };
    readonly "vn.unavailable": {
        readonly zh: "这一讲本机没有，云端现在也够不着。";
        readonly en: "This lecture is not on this device and the cloud is unreachable right now.";
    };
    readonly "vn.bad": {
        readonly zh: "打不开：{e}";
        readonly en: "Cannot open: {e}";
    };
    readonly "vn.notPdf": {
        readonly zh: "这不是讲义（书架只开 PDF）。";
        readonly en: "Not a lecture (the shelf opens PDFs only).";
    };
    readonly "vn.bigTitle": {
        readonly zh: "这一讲比较大";
        readonly en: "This lecture is large";
    };
    readonly "vn.bigMsg": {
        readonly zh: "「{name}」有 {size}，要下载到本机才能读。";
        readonly en: "“{name}” is {size}; it has to be downloaded to this device first.";
    };
    readonly "vn.bigOpen": {
        readonly zh: "下载并打开";
        readonly en: "Download and open";
    };
    readonly "auth.notRegistered": {
        readonly zh: "这一版还没接上 OneDrive（应用还没在微软后台登记）。现在可以把 PDF 拖进来读，只存在本机。";
        readonly en: "This build is not connected to OneDrive yet (the app is not registered with Microsoft). You can drop PDFs here to read; they stay on this device.";
    };
    readonly "err.dismissHint": {
        readonly zh: "点击关闭";
        readonly en: "tap to dismiss";
    };
    readonly "err.cloudNetwork": {
        readonly zh: "云端连不上（网络问题），稍后再试。";
        readonly en: "Cloud unreachable (network problem), try again later.";
    };
    readonly "gal.title": {
        readonly zh: "书架";
        readonly en: "Shelf";
    };
    readonly "gal.aria": {
        readonly zh: "书架";
        readonly en: "Shelf";
    };
    readonly "gal.back": {
        readonly zh: "回到阅读";
        readonly en: "Back to reading";
    };
    readonly "gal.trash": {
        readonly zh: "回收站";
        readonly en: "Trash";
    };
    readonly "gal.aside": {
        readonly zh: "回收站和备份箱";
        readonly en: "Trash and backups";
    };
    readonly "gal.backup": {
        readonly zh: "备份箱";
        readonly en: "Backups";
    };
    readonly "gal.trashBack": {
        readonly zh: "回到书架";
        readonly en: "Back to shelf";
    };
    readonly "gal.settings": {
        readonly zh: "设置";
        readonly en: "Settings";
    };
    readonly "gal.refresh": {
        readonly zh: "刷新云端";
        readonly en: "Refresh cloud";
    };
    readonly "galx.emptyNone": {
        readonly zh: "书架还是空的。把 PDF 拖进来，或在 OneDrive 的 Apps/Lecture Slop 里放讲义。";
        readonly en: "The shelf is empty. Drop a PDF here, or put lectures into OneDrive › Apps › JustReadLectures.";
    };
    readonly "galx.emptyFolder": {
        readonly zh: "「{f}」是空的";
        readonly en: "“{f}” is empty";
    };
    readonly "galx.emptyTrash": {
        readonly zh: "回收站是空的。";
        readonly en: "Trash is empty.";
    };
    readonly "galx.tileActive": {
        readonly zh: "在读";
        readonly en: "Reading";
    };
    readonly "galx.otherFile": {
        readonly zh: "文件（不是 PDF）";
        readonly en: "File (not PDF)";
    };
    readonly "galx.firstFrameFailed": {
        readonly zh: "书架读取失败（详见诊断日志）";
        readonly en: "Shelf listing failed (see diagnostic log)";
    };
    readonly "galx.firstFrameTimeout": {
        readonly zh: "书架读取超时：本地存储没有响应";
        readonly en: "Shelf listing timed out: local storage did not respond";
    };
    readonly "galx.recent": {
        readonly zh: "继续读";
        readonly en: "Continue";
    };
    readonly "galx.localOnly": {
        readonly zh: "只在本机";
        readonly en: "Only on this device";
    };
    readonly "galx.badgeLocalOnly": {
        readonly zh: "只在本机（还没传到云端；⋯ →「处理…」可传上去）";
        readonly en: "Only on this device (not in the cloud yet; use ⋯ → Resolve… to upload)";
    };
    readonly "galx.badgeFloat": {
        readonly zh: "只在本机（从没传过；现在离线或未登录，登录后会问要不要传）";
        readonly en: "Only on this device (never uploaded; offline or signed out now — you will be asked after sign-in)";
    };
    readonly "cloud.account": {
        readonly zh: "云端：{who}";
        readonly en: "Cloud: {who}";
    };
    readonly "cloud.accountOffline": {
        readonly zh: "云端：{who}（离线）";
        readonly en: "Cloud: {who} (offline)";
    };
    readonly "cloud.notConnected": {
        readonly zh: "未连接 OneDrive";
        readonly en: "Not connected to OneDrive";
    };
    readonly "cloud.connect": {
        readonly zh: "连接 OneDrive";
        readonly en: "Connect OneDrive";
    };
    readonly "cloud.disconnect": {
        readonly zh: "断开";
        readonly en: "Disconnect";
    };
    readonly "cloud.refresh": {
        readonly zh: "刷新云端";
        readonly en: "Refresh cloud";
    };
    readonly "cloud.titleIn": {
        readonly zh: "云端：{who}（点开账号菜单）";
        readonly en: "Cloud: {who} (tap for account menu)";
    };
    readonly "cloud.titleOffline": {
        readonly zh: "云端：{who}（离线）";
        readonly en: "Cloud: {who} (offline)";
    };
    readonly "cloud.titleOut": {
        readonly zh: "未连接 OneDrive（点击连接）";
        readonly en: "Not connected (tap to connect)";
    };
    readonly "auth.readyTitle": {
        readonly zh: "去登录？";
        readonly en: "Sign in?";
    };
    readonly "auth.readyMsg": {
        readonly zh: "会跳到微软登录页，登录后回到这里。";
        readonly en: "You will be taken to the Microsoft sign-in page and brought back here.";
    };
    readonly "auth.go": {
        readonly zh: "去登录";
        readonly en: "Sign in";
    };
    readonly "auth.redirecting": {
        readonly zh: "正在跳转登录…";
        readonly en: "Redirecting to sign-in…";
    };
    readonly "auth.signInFailed": {
        readonly zh: "登录失败：{e}";
        readonly en: "Sign-in failed: {e}";
    };
    readonly "auth.signOutTitle": {
        readonly zh: "断开 OneDrive？";
        readonly en: "Disconnect OneDrive?";
    };
    readonly "auth.signOutMsg": {
        readonly zh: "只清本 app 的登录，讲义的本机副本保留。";
        readonly en: "Only this app’s sign-in is cleared; local copies of lectures stay.";
    };
    readonly "auth.signedOut": {
        readonly zh: "已断开";
        readonly en: "Disconnected";
    };
    readonly "auth.flushFailed": {
        readonly zh: "落盘失败，没有跳转登录";
        readonly en: "Could not save first — not navigating";
    };
    readonly "auth.signedIn": {
        readonly zh: "已登录";
        readonly en: "Signed in";
    };
    readonly "st.offline": {
        readonly zh: "离线";
        readonly en: "Offline";
    };
    readonly "st.online": {
        readonly zh: "已联网";
        readonly en: "Online";
    };
    readonly "st.refreshed": {
        readonly zh: "已更新到云端最新版";
        readonly en: "Updated to the latest cloud version";
    };
    readonly "st.uploading": {
        readonly zh: "上传中…";
        readonly en: "Uploading…";
    };
    readonly "st.uploaded": {
        readonly zh: "已上传：{name}";
        readonly en: "Uploaded: {name}";
    };
    readonly "st.uploadedLocal": {
        readonly zh: "已存到本机：{name}（未登录，联网登录后再推）";
        readonly en: "Saved locally: {name} (will upload once signed in)";
    };
    readonly "st.uploadFail": {
        readonly zh: "上传失败：{e}";
        readonly en: "Upload failed: {e}";
    };
    readonly "st.notPdf": {
        readonly zh: "跳过 {name}：不是 PDF";
        readonly en: "Skipped {name}: not a PDF";
    };
    readonly "st.offloaded": {
        readonly zh: "已移除本机副本：{name}";
        readonly en: "Removed local copy: {name}";
    };
    readonly "st.renamed": {
        readonly zh: "已改名：{name}";
        readonly en: "Renamed: {name}";
    };
    readonly "st.renameFail": {
        readonly zh: "改名失败：{e}";
        readonly en: "Rename failed: {e}";
    };
    readonly "st.renameOldKept": {
        readonly zh: "已按新名字另存，但云端旧名那份还在（列表里会有两份）";
        readonly en: "Saved under the new name, but the old copy is still in the cloud (you will see both)";
    };
    readonly "st.renameOldKeptByUser": {
        readonly zh: "已按新名字另存；照你的意思，旧名那份云端留着（列表里会有两份）";
        readonly en: "Saved under the new name; as you chose, the old copy stays in the cloud (you will see both)";
    };
    readonly "st.renameCancelled": {
        readonly zh: "这次没动，名字还是原来的";
        readonly en: "Nothing changed; the name stays as it was";
    };
    readonly "st.renameTaken": {
        readonly zh: "{loc}已有同名";
        readonly en: "Name already used in {loc}";
    };
    readonly "st.locLocal": {
        readonly zh: "本机";
        readonly en: "local";
    };
    readonly "st.locCloud": {
        readonly zh: "云端";
        readonly en: "cloud";
    };
    readonly "st.forceUpdated": {
        readonly zh: "已清缓存重启 · {v}";
        readonly en: "Cache cleared and restarted · {v}";
    };
    readonly "st.updateChecking": {
        readonly zh: "正在检查更新…";
        readonly en: "Checking for updates…";
    };
    readonly "st.updateFound": {
        readonly zh: "有新版本，点「刷新」应用";
        readonly en: "Update found — tap Reload to apply";
    };
    readonly "st.updateLatest": {
        readonly zh: "已是最新 · {v}";
        readonly en: "Up to date · {v}";
    };
    readonly "st.updateUnavailable": {
        readonly zh: "此环境无法检查更新 · {v}";
        readonly en: "Update check unavailable here · {v}";
    };
    readonly "st.syncPushing": {
        readonly zh: "正在推送到云端…";
        readonly en: "Pushing to cloud…";
    };
    readonly "st.fileRenaming": {
        readonly zh: "正在改名…";
        readonly en: "Renaming…";
    };
    readonly "st.fileUploading": {
        readonly zh: "正在上传…";
        readonly en: "Uploading…";
    };
    readonly "st.filePulling": {
        readonly zh: "正在拉取云端新版…";
        readonly en: "Pulling latest from cloud…";
    };
    readonly "st.cloudChecking": {
        readonly zh: "正在检查云端…";
        readonly en: "Checking cloud…";
    };
    readonly "st.fileDeleting": {
        readonly zh: "正在删除…";
        readonly en: "Deleting…";
    };
    readonly "st.trashRestoring": {
        readonly zh: "正在恢复…";
        readonly en: "Restoring…";
    };
    readonly "st.trashPurging": {
        readonly zh: "正在永久删除…";
        readonly en: "Deleting forever…";
    };
    readonly "st.trashEmptyTrash": {
        readonly zh: "正在清空回收站…";
        readonly en: "Emptying trash…";
    };
    readonly "st.trashEmptyBackups": {
        readonly zh: "正在清空备份箱…";
        readonly en: "Emptying backups…";
    };
    readonly "st.fileEncrypting": {
        readonly zh: "正在加密…";
        readonly en: "Encrypting…";
    };
    readonly "st.fileDecrypting": {
        readonly zh: "正在解密…";
        readonly en: "Decrypting…";
    };
    readonly "st.fileRekeying": {
        readonly zh: "正在换密码…";
        readonly en: "Changing password…";
    };
    readonly "st.fileReuploading": {
        readonly zh: "正在重新上传…";
        readonly en: "Re-uploading…";
    };
    readonly "st.folderCreating": {
        readonly zh: "正在新建文件夹…";
        readonly en: "Creating folder…";
    };
    readonly "st.folderDeleting": {
        readonly zh: "正在删除文件夹…";
        readonly en: "Deleting folder…";
    };
    readonly "cf.title": {
        readonly zh: "云端和本机不一致";
        readonly en: "Cloud and local differ";
    };
    readonly "cf.bodyOpen": {
        readonly zh: "「{name}」本机有未上传的改动。";
        readonly en: "“{name}” has local changes not uploaded yet.";
    };
    readonly "cf.bodyPush": {
        readonly zh: "「{name}」在云端和本机各有一版。";
        readonly en: "“{name}” has a different version in the cloud and on this device.";
    };
    readonly "cf.noteKeptSafe": {
        readonly zh: "被替换的那份会进备份箱，不会丢。";
        readonly en: "The replaced copy goes to the backup box; nothing is lost.";
    };
    readonly "cf.openLocal": {
        readonly zh: "先开本机这份";
        readonly en: "Open local for now";
    };
    readonly "cf.cloudWins": {
        readonly zh: "云端覆盖本地";
        readonly en: "Cloud overwrites local";
    };
    readonly "cf.localWins": {
        readonly zh: "本地覆盖云端";
        readonly en: "Local overwrites cloud";
    };
    readonly "cf.cloudGoneTitle": {
        readonly zh: "云端没有这份";
        readonly en: "Not in the cloud";
    };
    readonly "cf.bodyAbsent": {
        readonly zh: "「{name}」在云端已经不在了（别的设备删了，或移进了回收站），本机还有一份。云端覆盖本地 = 跟着云端，本机这份移到回收站；本地覆盖云端 = 把本机的传回去。";
        readonly en: "“{name}” is no longer in the cloud (deleted or trashed on another device); this device still has a copy. Cloud overwrites local = follow the cloud, this copy goes to the trash; Local overwrites cloud = upload this copy again.";
    };
    readonly "cf.bodyNever": {
        readonly zh: "「{name}」从没传到云端过，只在本机。本地覆盖云端 = 第一次上传；云端覆盖本地 = 云端没有这份，本机这份移到回收站。";
        readonly en: "“{name}” has never been uploaded; it only exists on this device. Local overwrites cloud = upload it for the first time; Cloud overwrites local = the cloud has none, so this copy goes to the trash.";
    };
    readonly "cf.bodyUnchanged": {
        readonly zh: "「{name}」云端还是上次同步的那一版，本机有改动没上传。";
        readonly en: "“{name}” in the cloud is still the last synced version; this device has changes not uploaded yet.";
    };
    readonly "cf.renameOldTitle": {
        readonly zh: "「{name}」云端那份和这台的对不上";
        readonly en: "The cloud copy of “{name}” doesn't match this device";
    };
    readonly "cf.renameOldDiverged": {
        readonly zh: "云端的「{old}」被别的设备改过、这台的改动还没传上去。新名字「{next}」会传上去；云端那份旧的要搬进回收站（能恢复），还是留着（两份都在）？取消 = 不改名，什么都不动。";
        readonly en: "“{old}” in the cloud was changed by another device, and this device's changes aren't uploaded yet. “{next}” will be uploaded; should the old cloud copy move to the trash (recoverable) or stay (both remain)? Cancel = no rename, nothing changes.";
    };
    readonly "cf.renameOldUnknown": {
        readonly zh: "这台不知道自己这份是从云端哪一版改出来的。新名字「{next}」会传上去；云端那份旧的「{old}」要搬进回收站（能恢复），还是留着（两份都在）？取消 = 不改名，什么都不动。";
        readonly en: "This device doesn't know which cloud version its copy came from. “{next}” will be uploaded; should the old cloud copy “{old}” move to the trash (recoverable) or stay (both remain)? Cancel = no rename, nothing changes.";
    };
    readonly "cf.renameOldTrash": {
        readonly zh: "搬走旧的（进回收站）";
        readonly en: "Move the old one to trash";
    };
    readonly "cf.renameOldKeep": {
        readonly zh: "留着旧的";
        readonly en: "Keep the old one";
    };
    readonly "offline.bar": {
        readonly zh: "离线 · 还有 {n} 份没传上去";
        readonly en: "Offline · {n} not uploaded yet";
    };
    readonly "offline.barZero": {
        readonly zh: "离线";
        readonly en: "Offline";
    };
    readonly "offline.barExpired": {
        readonly zh: "离线 · 登录过期了 · 重新登录";
        readonly en: "Offline · sign-in expired · Sign in again";
    };
    readonly "offline.barSyncing": {
        readonly zh: "已连上网盘，正在同步…";
        readonly en: "Connected to OneDrive, syncing…";
    };
    readonly "offline.reconnect": {
        readonly zh: "重新连接";
        readonly en: "Reconnect";
    };
    readonly "cf.checkingCloud": {
        readonly zh: "正在检查云端…";
        readonly en: "Checking cloud…";
    };
    readonly "cf.skipToOffline": {
        readonly zh: "跳过，先读本机";
        readonly en: "Skip, read local";
    };
    readonly "replay.collision": {
        readonly zh: "「{name}」云端已有同名，没有覆盖";
        readonly en: "“{name}” already exists in the cloud; not overwritten";
    };
    readonly "replay.done": {
        readonly zh: "已补推 {done}/{total} 讲";
        readonly en: "Uploaded {done}/{total}";
    };
    readonly "replay.progress": {
        readonly zh: "正在补推 {done}/{total}…";
        readonly en: "Uploading {done}/{total}…";
    };
    readonly "replay.askTitle": {
        readonly zh: "同步离线时上传的讲义？";
        readonly en: "Upload lectures added offline?";
    };
    readonly "replay.askMsg": {
        readonly zh: "有 {n} 讲是离线时存到本机的，现在推到云端？";
        readonly en: "{n} lecture(s) were saved locally while offline. Push them to the cloud now?";
    };
    readonly "sidecar.unreadable": {
        readonly zh: "这一讲的白板文件读不了（不是这个 app 认得的样子）。这次写的不会存，也不会去改那个文件。";
        readonly en: "This lecture's whiteboard file can't be read. What you write now won't be saved, and the file is left untouched.";
    };
    readonly "sidecar.slotUnreadable": {
        readonly zh: "这一讲的白板是更新版本的 app 写的，或者坏了，这版读不了。这次写的不会存，也不会去改它。";
        readonly en: "This lecture's whiteboard was written by a newer app version or is damaged. What you write now won't be saved, and it is left untouched.";
    };
    readonly "sidecar.saveFailed": {
        readonly zh: "白板没存下来（写本机失败）。";
        readonly en: "The whiteboard could not be saved on this device.";
    };
    readonly "sidecar.notSynced": {
        readonly zh: "这一讲的白板没同步：这台和云端各有一份。这次照常存在本机，下次打开这一讲再问。";
        readonly en: "This lecture's whiteboard is not in sync: this device and the cloud each have a version. It keeps saving on this device; you'll be asked again next time you open this lecture.";
    };
    readonly "fmt.tooNew": {
        readonly zh: "有讲义的阅读记录是更新版本的 app 写的，这版不认、也不会改它（更新 app 后照常）。";
        readonly en: "Some reading records were written by a newer app version; this version will neither read nor overwrite them (update the app to use them).";
    };
    readonly "pushAll.askTitle": {
        readonly zh: "有讲义没同步好";
        readonly en: "Lectures not in sync";
    };
    readonly "pushAll.askMsg": {
        readonly zh: "有 {n} 讲没同步好（拖进来时没登录或没网，或改了还没传上去）。到书架上逐讲「处理…」，每一讲都会问你用云端的还是这台的。";
        readonly en: "{n} lecture(s) are not in sync (added while signed out or offline, or edited and not uploaded). Resolve them one by one on the shelf; each one asks you which side to keep.";
    };
    readonly "pushAll.ok": {
        readonly zh: "去处理";
        readonly en: "Resolve them";
    };
    readonly "pushAll.later": {
        readonly zh: "先不传";
        readonly en: "Not now";
    };
    readonly "settings.title": {
        readonly zh: "设置";
        readonly en: "Settings";
    };
    readonly "settings.look": {
        readonly zh: "界面";
        readonly en: "Appearance";
    };
    readonly "settings.shelfLayout": {
        readonly zh: "书架布局";
        readonly en: "Shelf layout";
    };
    readonly "settings.shelfList": {
        readonly zh: "列表（长讲义名整行）";
        readonly en: "List (full titles)";
    };
    readonly "settings.shelfCards": {
        readonly zh: "卡片";
        readonly en: "Cards";
    };
    readonly "settings.theme": {
        readonly zh: "主题";
        readonly en: "Theme";
    };
    readonly "settings.themeAuto": {
        readonly zh: "跟随系统";
        readonly en: "System";
    };
    readonly "settings.themeDay": {
        readonly zh: "象牙白金（日）";
        readonly en: "Ivory (day)";
    };
    readonly "settings.themeNight": {
        readonly zh: "黑金（夜）";
        readonly en: "Black gold (night)";
    };
    readonly "settings.lang": {
        readonly zh: "语言";
        readonly en: "Language";
    };
    readonly "settings.app": {
        readonly zh: "应用";
        readonly en: "App";
    };
    readonly "settings.dev": {
        readonly zh: "开发者";
        readonly en: "Developer";
    };
    readonly "settings.factoryReset": {
        readonly zh: "还原出厂设置…";
        readonly en: "Factory reset…";
    };
    readonly "settings.factoryResetHint": {
        readonly zh: "还原出厂设置 = 把这台设备上本 app 的全部数据清成新装：讲义的本机副本、阅读位置的本机缓存、设置、壳缓存。OneDrive 上的讲义和记录不动。两步确认。";
        readonly en: "Factory reset = wipe everything this app keeps on this device: local copies of lectures, the local cache of reading positions, settings, the shell cache. Lectures and records on OneDrive are untouched. Two confirmations.";
    };
    readonly "fr.title": {
        readonly zh: "还原出厂设置";
        readonly en: "Factory reset";
    };
    readonly "fr.introMsg": {
        readonly zh: "这台设备上本 app 的全部数据会被清掉，变成刚安装的样子。OneDrive 上的讲义和阅读记录不受影响，重新登录就回来。现在没有只在本机的讲义。";
        readonly en: "All data this app keeps on this device will be wiped, as if freshly installed. Lectures and reading records in OneDrive are not affected and come back when you sign in again. No lecture exists only on this device right now.";
    };
    readonly "fr.introMsgUnsynced": {
        readonly zh: "这台设备上本 app 的全部数据会被清掉，变成刚安装的样子。⚠ 有 {n} 讲还没传上去——会一起删掉，不会另存副本。想留的话先取消，去书架点那讲的「处理…」传上去。OneDrive 上的讲义不受影响。";
        readonly en: "All data this app keeps on this device will be wiped, as if freshly installed. ⚠ {n} lecture(s) are not uploaded yet — they will be deleted too, with no copy kept. To keep them, cancel and use “Resolve…” on the shelf first. Lectures in OneDrive are not affected.";
    };
    readonly "fr.continue": {
        readonly zh: "继续";
        readonly en: "Continue";
    };
    readonly "fr.consentPhrase": {
        readonly zh: "还原出厂";
        readonly en: "factory reset";
    };
    readonly "fr.consentPrompt": {
        readonly zh: "输入「{phrase}」确认。";
        readonly en: "Type “{phrase}” to confirm.";
    };
    readonly "fr.mismatch": {
        readonly zh: "输入不一致，什么都没动。";
        readonly en: "Text did not match; nothing was changed.";
    };
    readonly "fr.needOnline": {
        readonly zh: "还原出厂要联网（清掉缓存后需要重新下载 app）。";
        readonly en: "Factory reset needs a network connection (the app is re-downloaded afterwards).";
    };
    readonly "fr.blocked": {
        readonly zh: "有 {n} 个库被别的标签页占着没删掉。关掉本 app 的其他标签页，再做一次。";
        readonly en: "{n} database(s) are held open by another tab and were not deleted. Close the other tabs of this app and run it again.";
    };
    readonly "fr.doneClean": {
        readonly zh: "已还原出厂：删了 {db} 个库、{ls} 个本机键，正在重启…";
        readonly en: "Factory reset done: {db} database(s) and {ls} local key(s) removed; restarting…";
    };
    readonly "fr.residue": {
        readonly zh: "还原出厂做完，但本机还剩 {n} 项没清干净；重启后到「诊断日志」看。";
        readonly en: "Factory reset finished, but {n} item(s) remain on this device; see the diagnostic log after restart.";
    };
    readonly "settings.build": {
        readonly zh: "版本";
        readonly en: "Version";
    };
    readonly "settings.checkUpdate": {
        readonly zh: "检查更新";
        readonly en: "Check for updates";
    };
    readonly "settings.forceUpdate": {
        readonly zh: "清缓存重启";
        readonly en: "Clear cache & restart";
    };
    readonly "settings.diag": {
        readonly zh: "诊断日志";
        readonly en: "Diagnostic log";
    };
    readonly "settings.diagCopy": {
        readonly zh: "复制";
        readonly en: "Copy";
    };
    readonly "settings.diagCopied": {
        readonly zh: "已复制";
        readonly en: "Copied";
    };
    readonly "settings.diagEmpty": {
        readonly zh: "（空）";
        readonly en: "(empty)";
    };
    readonly "settings.storage": {
        readonly zh: "本机已存 {n} 讲，{size}";
        readonly en: "{n} lectures on this device, {size}";
    };
};
