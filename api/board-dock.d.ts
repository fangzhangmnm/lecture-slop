export interface BoardDockDeps {
    /** index.html 的 #board。 */
    root: HTMLElement;
    /** 阅读器顶条上的开关钮。 */
    toggle: HTMLElement;
    /** 阅读区的尺寸变了（开关、拖完分界条、转屏）。 */
    relayoutReader: () => void;
    /** 每一讲的白板字节住哪（src/lecture-sidecar.ts）。 */
    storage: BoardStorage;
}
/** 白板停靠窗对存储的全部要求。 */
export interface BoardStorage {
    /** 读这一讲的白板字节；没有 = null。 */
    load(lecture: string): Promise<Uint8Array | null>;
    /** 白板变了。take = 存储到时候来取字节（null = 白板是空的）。 */
    changed(lecture: string, take: () => Uint8Array | null): void;
    /** 读进来的字节引擎读不了：这次打开期间不要写这一讲的白板。 */
    slotUnreadable(lecture: string): void;
    /** 离开这一讲。 */
    leave(lecture: string): void;
    /** 和云端对一次；true = 换成了云端那一份，要重读。 */
    refresh(lecture: string): Promise<boolean>;
}
export interface BoardDock {
    /** 换了一讲（null = 没有开着的讲义：停靠窗收起来）。 */
    showLecture(name: string | null): void;
    /** 讲义改名、搬家：眼前这一讲换了名字（文件跟着搬是存储的事）。 */
    renamed(from: string, to: string): void;
    /** 存储那边换了字节（另一台设备的版本进来了）：重读。 */
    reload(lecture: string): void;
    /** 回前台：和云端对一次，换了就重读。 */
    refreshFromCloud(): void;
    /** 笔正在白板上写。 */
    penWriting(): boolean;
    isOpen(): boolean;
    /** 换了主题之后叫。 */
    refreshTheme(): void;
}
export declare function createBoardDock(d: BoardDockDeps): BoardDock;
