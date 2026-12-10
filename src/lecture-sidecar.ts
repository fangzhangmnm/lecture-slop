// 一讲的 sidecar 怎么存：读进来、落本机、推云、讲义改名时跟着走。白板工单第 6 件，created 2026-12-10 by Claude Fable 5.2
//   存法（user 12-10 看过）：
//     · 住哪：`.sidecar/<讲义的路径>.sidecar`（身份 = 讲义的路径）；一等作品；容器 = zip，一样东西一格（src/sidecar/container.ts）。
//     · 白板报「变了」→ 攒 1 秒落本机（离开这一讲、切后台不等）；推云 = 停 10 秒一次、一直在写最多 30 秒一次（和「读到哪里」同一个调度器）。
//     · 没登录、离线：只落本机；回线后这一讲接着推，别的讲等下次打开那一讲时推。
//     · 两台设备都写了：库弹冲突面。选了取消 = 这次打开期间不再自动推，照常落本机。
//     · 读不了（不是 zip、坏了，或者白板那一格引擎不认）：说一声，这次打开期间不写（不去盖掉读不了的东西）。
//     · 从没画过的讲不建文件。删讲义：sidecar 留在原地（讲义恢复或同名重发后还在）。
//   这个文件是 app 里唯一写 sidecar 的地方（守卫逐名放行 `sidecarFile(…).save(`）。它不知道白板，只知道「白板那一格是一包字节」。
import { requireStore, auth } from "./app-store.ts";
import { cloudOnline } from "./cloud-watch.ts";
import { openSidecar, SLOT_WHITEBOARD, type Sidecar } from "./sidecar/container.ts";
import { sidecarPathOf, isSidecarPath } from "./identifiers.ts";
import { createValuableSave } from "./valuable-save.ts";
import { SIDECAR_LOCAL_DEBOUNCE_MS, POSITION_DEBOUNCE_MS, POSITION_HEARTBEAT_MS } from "./config.ts";
import { deviceKvGetJson, deviceKvSetJson } from "./device-kv.ts";
import { reportError } from "./error-badge.ts";
import { note as diagNote } from "./diag-log.ts";

/** 要告诉人的事（措辞归 app）。unreadable = 整个文件读不了；slot-unreadable = 白板那一格读不了；save-failed = 落本机失败；not-synced = 冲突面里选了取消。 */
export type SidecarNotice = "unreadable" | "slot-unreadable" | "save-failed" | "not-synced";

interface Open {
  lecture: string;
  /** 库里的路径。讲义改名时等 sidecar 真的搬过去才换。 */
  path: string;
  /** null = 整个文件读不了：这次打开期间不写。 */
  box: Sidecar | null;
  /** 库里已经有这个文件。 */
  exists: boolean;
  /** 白板那一格读不了：不写那一格。 */
  slotBlocked: boolean;
  /** 有还没落本机的改动时 = 取白板字节的函数（null = 白板是空的）。 */
  take: (() => Uint8Array | null) | null;
  timer: ReturnType<typeof setTimeout> | null;
  /** 落了本机、还没推上去的那一份。 */
  unpushed: Uint8Array | null;
  /** 人在冲突面里选了取消。 */
  pushHeld: boolean;
}

const KV_UNPUSHED = "sidecar-unpushed";   // 落了本机、没推上去的讲（路径的数组）：下次打开那一讲时接着推
let cur: Open | null = null;
let notice: (kind: SidecarNotice, lecture: string) => void = () => {};
let replaced: (lecture: string) => void = () => {};
// 这个模块对库的操作排成一条队：同一个文件的落盘、推云、搬家不交错。
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; }
const sidecarFile = (path: string, mode: "new" | "existing") => requireStore().file(path, { mode });
const canPush = (): boolean => auth.isSignedIn() && cloudOnline();

function unpushedList(): string[] { const v = deviceKvGetJson<unknown>(KV_UNPUSHED, []); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; }
function markUnpushed(lecture: string, on: boolean): void {
  const list = unpushedList(), has = list.includes(lecture);
  if (on === has) return;
  deviceKvSetJson(KV_UNPUSHED, on ? [...list, lecture] : list.filter((x) => x !== lecture));
}
/** 落了本机、还没推上去的 sidecar 有几个（「有 N 讲没同步好」那一问要把它们刨掉：书架上看不到 sidecar）。 */
export function unpushedSidecarCount(): number { return unpushedList().length; }

const vs = createValuableSave({
  commit: async () => { const o = cur; if (!o) return; commitLocal(o); await push(o); },
  keepalive: () => { if (cur) commitLocal(cur); },
  debounceMs: POSITION_DEBOUNCE_MS, ceilingMs: POSITION_HEARTBEAT_MS,
});

/** 把还没落本机的改动落下去（排进队里；不等）。 */
function commitLocal(o: Open): void {
  if (o.timer) { clearTimeout(o.timer); o.timer = null; }
  const take = o.take;
  if (!take || !o.box || o.slotBlocked) return;
  o.take = null;
  o.box.set(SLOT_WHITEBOARD, take());
  if (!o.exists && o.box.isEmpty()) return;   // 从没画过的讲不建文件
  const bytes = o.box.bytes();
  o.unpushed = bytes; markUnpushed(o.lecture, true);
  void serial(async () => {
    try { await sidecarFile(o.path, o.exists ? "existing" : "new").save(bytes, { tryPush: false }); o.exists = true; }
    catch (e) { reportError(e, "log"); notice("save-failed", o.lecture); }
  });
}
/** 把落了本机的那一份推上去。推不了（离线、没登录、冲突面里取消过）= 抛，调度器下次再来。 */
async function push(o: Open): Promise<void> {
  if (!o.unpushed) return;
  if (o.pushHeld) return;
  if (!canPush()) throw new Error("sidecar push deferred: cloud unreachable");
  await serial(async () => {
    const bytes = o.unpushed;
    if (!bytes || o.pushHeld || !o.exists) return;
    const r = await sidecarFile(o.path, "existing").save(bytes, { tryPush: true });
    diagNote("sidecar", `push ${r.pushed ? "ok" : "not pushed"}${r.reason ? ` (${r.reason})` : ""}${r.resolution ? ` [${r.resolution}]` : ""}`);
    if (r.resolution === "takeCloud") {
      // 人选了「云端覆盖本地」：这台的那份进了备份箱，眼前的要整份重读
      o.unpushed = null; markUnpushed(o.lecture, false); o.take = null;
      if (cur === o) replaced(o.lecture);   // 重读走 load()
      return;
    }
    if (r.pushed) { if (o.unpushed === bytes) { o.unpushed = null; markUnpushed(o.lecture, false); } return; }
    if (r.reason === "cancelled") { o.pushHeld = true; notice("not-synced", o.lecture); return; }
    throw new Error(`sidecar push not landed: ${r.reason ?? "unknown"}`);
  });
}
/** 从库里读这一讲的容器。返回白板那一格（没有 = null）。 */
async function read(o: Open): Promise<Uint8Array | null> {
  o.box = openSidecar(null); o.slotBlocked = false;
  let blob: Blob | null = null;
  try { blob = await sidecarFile(o.path, "existing").open(); } catch (e) { reportError(e, "log"); }
  o.exists = blob != null;
  if (!blob) return null;
  try { o.box = openSidecar(new Uint8Array(await blob.arrayBuffer())); }
  catch (e) { reportError(e, "log"); o.box = null; notice("unreadable", o.lecture); return null; }
  try { return await o.box.get(SLOT_WHITEBOARD); }
  catch (e) { reportError(e, "log"); o.slotBlocked = true; notice("slot-unreadable", o.lecture); return null; }
}

export const lectureSidecar = {
  /** 措辞和「眼前的要重读」由 app 接。 */
  wire(hooks: { notice: (kind: SidecarNotice, lecture: string) => void; replaced: (lecture: string) => void }): void { notice = hooks.notice; replaced = hooks.replaced; },

  /** 打开一讲的白板那一格：先和云端对一次（本机干净、云端有新的 → 换成云端那份；离线立刻过），再读。没有 = null。 */
  async load(lecture: string): Promise<Uint8Array | null> {
    if (cur && cur.lecture !== lecture) lectureSidecar.leave(cur.lecture);
    const o: Open = { lecture, path: sidecarPathOf(lecture), box: null, exists: false, slotBlocked: false, take: null, timer: null, unpushed: null, pushHeld: false };
    cur = o;
    const bytes = await serial(async () => {
      if (canPush()) await sidecarFile(o.path, "existing").pullIfClean({ isOnline: cloudOnline, trustHints: false }).catch((e) => reportError(e, "log"));
      return read(o);
    });
    // 上次落了本机没推上去的（离线时写的）：接着推
    if (o.box && o.exists && unpushedList().includes(lecture)) { o.unpushed = o.box.bytes(); vs.mark(); }
    return bytes;
  },
  /** 白板变了。take = 到时候来取字节（null = 白板是空的）；离开这一讲之前一定会被叫到。 */
  changed(lecture: string, take: () => Uint8Array | null): void {
    const o = cur;
    if (!o || o.lecture !== lecture || !o.box || o.slotBlocked) return;
    o.take = take;
    if (!o.timer) o.timer = setTimeout(() => { o.timer = null; commitLocal(o); }, SIDECAR_LOCAL_DEBOUNCE_MS);
    vs.mark();
  },
  /** 白板那一格的字节引擎读不了：这次打开期间不写那一格。 */
  slotUnreadable(lecture: string): void {
    const o = cur;
    if (!o || o.lecture !== lecture) return;
    o.slotBlocked = true; o.take = null;
    notice("slot-unreadable", lecture);
  },
  /** 离开这一讲：没落本机的立刻落，然后推一次（不等）。 */
  leave(lecture: string): void {
    const o = cur;
    if (!o || o.lecture !== lecture) return;
    cur = null;
    commitLocal(o);
    void push(o).catch((e) => diagNote("sidecar", String((e as Error)?.message ?? e)));
  },
  /** 切后台、关页面：没落本机的立刻落，能推就推。 */
  flush(): void { if (!cur) return; commitLocal(cur); void vs.flush().catch(() => {}); },
  /** 回线、登录之后：这一讲没推上去的接着推。 */
  kick(): void { if (cur?.unpushed) vs.mark(); },
  /** 回前台：眼前没有改动时和云端对一次。返回 true = 换成了云端那一份，眼前的要重读（重读走 load）。 */
  async refresh(lecture: string): Promise<boolean> {
    const o = cur;
    if (!o || o.lecture !== lecture || o.take || o.unpushed || !o.box || !canPush()) return false;
    return serial(async () => {
      if (cur !== o || o.take || o.unpushed) return false;
      const r = await sidecarFile(o.path, "existing").pullIfClean({ isOnline: cloudOnline, trustHints: false }).catch((e) => { reportError(e, "log"); return null; });
      return r?.status === "fast-forwarded";
    });
  },
  /** 讲义改名、搬家：sidecar 跟着搬。from 是 sidecar 自己（它搬家时库也会报）→ 不管。 */
  renamed(from: string, to: string): void {
    if (isSidecarPath(from)) return;
    const o = cur?.lecture === from ? cur : null;
    if (o) { commitLocal(o); o.lecture = to; }
    if (unpushedList().includes(from)) { markUnpushed(from, false); markUnpushed(to, true); }
    void serial(async () => {
      const src = sidecarPathOf(from), dst = sidecarPathOf(to);
      try {
        if (!(await requireStore().files.occupied(src))) { if (o) o.path = dst; return; }
        const r = await sidecarFile(src, "existing").tryMove(dst);
        if (r.ok) { if (o) o.path = dst; }
        else { diagNote("sidecar", `move with lecture failed: ${JSON.stringify(r)}`); reportError(new Error(`sidecar did not follow the rename: ${src} → ${dst}`), "warning"); }
      } catch (e) { reportError(e, "warning"); }
    });
  },
};
