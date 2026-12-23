// nav —— 浏览器的后退、前进：历史记录里的每一条 = 一屏（Place）。created 2026-12-23 by Claude Fable 5.2（工单 ai-docs/workorders/app.md 第 1 刀）
//   屏只有这几种：书架（哪个文件夹、文件 / 回收站 / 备份箱、设置开没开）、一讲讲义。
//   讲义里面的浏览、纵览、展开、翻句、跳转不是屏，不进历史。
//   规矩：
//     · 往里进一层（开一讲、进文件夹、开回收站、开设置）= 多一条（enter）。只在人点了一下、按了一个键的时候做：
//       Chromium 会让后退键跳过「没有人碰过页面就加出来的那几条」，滚轮、定时器触发的换屏不许加条。
//     · 界面上「回去」的钮（书架钮、关设置、回到书架）= leave：下面那一条正是要去的地方就等于按后退，不是才多一条。
//     · 后退、前进到了某一条 = 把界面摆成那一屏（show）；摆不成（讲义没了）= 这一条改写成 fallback 给的那一屏。
//     · 浮着的东西（弹面、菜单）开着时按后退 = 只收掉那一层，屏不换（dismissLayer → 把这一下走回去）。
//     · 每一条还记着「下面那一条是哪一屏」（under）：刷新之后照样知道「回去」是不是等于后退。
//   这个文件不碰 DOM、不碰 window：history 和 popstate 由宿主递进来（node 直接测）。

export type ShelfView = "files" | "trash" | "backup";
export type ShelfPlace = { scene: "shelf"; folder: string; view: ShelfView; settings: boolean };
export type LecturePlace = { scene: "lecture"; name: string };
export type Place = ShelfPlace | LecturePlace;

export const shelfPlace = (folder: string, view: ShelfView = "files", settings = false): ShelfPlace => ({ scene: "shelf", folder, view, settings });
export const lecturePlace = (name: string): LecturePlace => ({ scene: "lecture", name });
export function samePlace(a: Place | null, b: Place | null): boolean {
  if (!a || !b) return a === b;
  if (a.scene === "lecture") return b.scene === "lecture" && a.name === b.name;
  return b.scene === "shelf" && a.folder === b.folder && a.view === b.view && a.settings === b.settings;
}

/** 写进 history.state 的样子。run = 哪一次开机铺的这一串，i = 这一串里的第几条（只用来算后退了几条）。 */
interface Entry { ls: 1; run: string; i: number; place: Place; under: Place | null }
function parsePlace(v: unknown): Place | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  if (p.scene === "lecture") return typeof p.name === "string" && p.name ? lecturePlace(p.name) : null;
  if (p.scene === "shelf" && typeof p.folder === "string" && (p.view === "files" || p.view === "trash" || p.view === "backup")) return shelfPlace(p.folder, p.view, p.settings === true);
  return null;
}
/** history.state 是不是这个模块写的一条；不是（空的、别人写的、形状不对）= null。 */
export function parseEntry(state: unknown): Entry | null {
  if (!state || typeof state !== "object") return null;
  const s = state as Record<string, unknown>;
  if (s.ls !== 1 || typeof s.run !== "string" || typeof s.i !== "number" || !Number.isInteger(s.i)) return null;
  const place = parsePlace(s.place);
  if (!place) return null;
  return { ls: 1, run: s.run, i: s.i, place, under: parsePlace(s.under) };
}

export interface HistoryPort {
  readonly state: unknown;
  pushState(state: unknown, unused: string, url?: string): void;
  replaceState(state: unknown, unused: string, url?: string): void;
  back(): void;
  go(delta: number): void;
}
export interface NavDeps {
  history: HistoryPort;
  /** 订阅 popstate（后退、前进落到了另一条）。 */
  onPop: (listener: () => void) => void;
  /** 把界面摆成这一屏。false = 摆不成（讲义打不开）。不抛。 */
  show: (place: Place) => Promise<boolean>;
  /** 摆不成时改去哪一屏。 */
  fallback: (failed: Place) => Place;
  /** 有浮着的东西开着：收掉一层（收不掉的忙碌遮罩也算），返回 true。 */
  dismissLayer: () => boolean;
  /** 写历史时顺手写的网址；undefined = 不动网址（登录回程的网址上带着登录库要读的东西，读完之前不动）。 */
  url?: () => string | undefined;
  /** 给这一次开机铺的一串起个记号。 */
  newRun: () => string;
}
export interface Nav {
  /** 开机。历史里眼前这一条是自己写的（刷新、从别的网站回来）= 回到那一屏；
   *  不是 = fresh() 自己把界面摆好，返回这一串该有的屏：下面垫着的在前，眼前的在最后。 */
  boot(fresh: () => Promise<Place[]>): Promise<void>;
  /** 眼前这一条是哪一屏；开机还没铺好 = null。 */
  place(): Place | null;
  /** 人点了一下，往里进了一层，界面已经摆好：多一条。 */
  enter(place: Place): void;
  /** 界面上「回去」的钮：下面那一条合 match 就等于按后退；不合就多一条，再把界面摆过去。match 不给 = 和 place 一模一样。 */
  leave(place: Place, match?: (under: Place) => boolean): void;
  /** 眼前这一条换个写法，界面已经是那样（改名、同一层里换页签、上传后直接换了一讲）。 */
  amend(place: Place): void;
  /** 眼前这一条重写一遍（别人把这一条的 state 清掉之后、网址可以收拾了之后）。 */
  restamp(): void;
}

export function createNav(d: NavDeps): Nav {
  const h = d.history;
  let cur: Entry | null = null;
  let seq = 0;          // 每换一次屏加一：上一次没摆完的 show 回来看到变了就不再落 fallback
  let showing = 0;      // 正在摆的 show 有几个
  let ownBack = false;  // 这一下后退是 leave 自己按的：不当成「人按后退收浮层」

  function write(kind: "push" | "replace", e: Entry): void {
    const u = d.url?.();
    const args: [unknown, string, string?] = u === undefined ? [e, ""] : [e, "", u];
    if (kind === "push") h.pushState(...args); else h.replaceState(...args);
  }
  async function land(place: Place): Promise<void> {
    const mine = ++seq;
    showing++;
    let ok = false;
    try { ok = await d.show(place); } finally { showing--; }
    if (ok || mine !== seq || !cur) return;
    const to = d.fallback(place);
    cur = { ...cur, place: to };
    write("replace", cur);
    await d.show(to);
  }
  d.onPop(() => {
    const own = ownBack; ownBack = false;
    const e = parseEntry(h.state);
    if (!e) { if (cur) write("replace", cur); return; }           // 这一条不是自己写的：记成眼前这一屏
    if (cur && e.run === cur.run && e.i === cur.i) return;         // 自己走回去的那一下
    const was = cur;
    if (!own && d.dismissLayer() && showing === 0 && was && e.run === was.run) { h.go(was.i - e.i); return; }   // 只收浮层：走回原来那一条
    cur = e;
    write("replace", e);   // 状态不变；网址交给 url() 收拾（垫在下面的那一条可能还带着登录回程的尾巴）
    void land(e.place);
  });

  function enter(place: Place): void {
    if (cur && samePlace(cur.place, place)) return;
    seq++;
    cur = { ls: 1, run: cur?.run ?? d.newRun(), i: (cur?.i ?? -1) + 1, place, under: cur?.place ?? null };
    write("push", cur);
  }
  return {
    async boot(fresh) {
      const had = parseEntry(h.state);
      if (had) { cur = had; await land(had.place); return; }
      const places = await fresh();
      const now = parseEntry(h.state);
      if (now) { cur = now; await land(now.place); return; }       // fresh 还没摆完，人已经退到了以前的一条上
      const run = d.newRun();
      let under: Place | null = null;
      places.forEach((place, n) => { cur = { ls: 1, run, i: n, place, under }; write(n === 0 ? "replace" : "push", cur); under = place; });
    },
    place: () => cur?.place ?? null,
    enter,
    leave(place, match = (under) => samePlace(under, place)) {
      if (cur?.under && match(cur.under)) { ownBack = true; h.back(); return; }
      enter(place);
      void land(place);
    },
    amend(place) {
      if (!cur) { enter(place); return; }
      cur = { ...cur, place };
      write("replace", cur);
    },
    restamp() { if (cur) write("replace", cur); },
  };
}
