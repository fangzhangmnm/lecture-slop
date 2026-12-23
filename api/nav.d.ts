export type ShelfView = "files" | "trash" | "backup";
export type ShelfPlace = {
    scene: "shelf";
    folder: string;
    view: ShelfView;
    settings: boolean;
};
export type LecturePlace = {
    scene: "lecture";
    name: string;
};
export type Place = ShelfPlace | LecturePlace;
export declare const shelfPlace: (folder: string, view?: ShelfView, settings?: boolean) => ShelfPlace;
export declare const lecturePlace: (name: string) => LecturePlace;
export declare function samePlace(a: Place | null, b: Place | null): boolean;
/** 写进 history.state 的样子。run = 哪一次开机铺的这一串，i = 这一串里的第几条（只用来算后退了几条）。 */
interface Entry {
    ls: 1;
    run: string;
    i: number;
    place: Place;
    under: Place | null;
}
/** history.state 是不是这个模块写的一条；不是（空的、别人写的、形状不对）= null。 */
export declare function parseEntry(state: unknown): Entry | null;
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
export declare function createNav(d: NavDeps): Nav;
export {};
