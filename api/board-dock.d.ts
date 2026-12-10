export interface BoardDockDeps {
    /** index.html 的 #board。 */
    root: HTMLElement;
    /** 阅读器顶条上的开关钮。 */
    toggle: HTMLElement;
    /** 阅读区的尺寸变了（开关、拖完分界条、转屏）。 */
    relayoutReader: () => void;
}
export interface BoardDock {
    /** 换了一讲（null = 没有开着的讲义：停靠窗收起来）。上一讲的白板留在内存里。 */
    showLecture(name: string | null): void;
    /** 讲义改名、搬家：那一讲的白板跟着走。 */
    renamed(from: string, to: string): void;
    /** 笔正在白板上写。 */
    penWriting(): boolean;
    isOpen(): boolean;
    /** 换了主题之后叫。 */
    refreshTheme(): void;
}
export declare function createBoardDock(d: BoardDockDeps): BoardDock;
