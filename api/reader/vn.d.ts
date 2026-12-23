interface PdfViewport {
    width: number;
    height: number;
}
interface PdfAnnotation {
    subtype?: string;
    dest?: unknown;
    rect: number[];
}
interface PdfPage {
    view: number[];
    getViewport(o: {
        scale: number;
    }): PdfViewport;
    render(o: {
        canvasContext: CanvasRenderingContext2D;
        viewport: PdfViewport;
        annotationMode: number;
    }): {
        promise: Promise<void>;
    };
    getAnnotations(): Promise<PdfAnnotation[]>;
}
interface PdfDoc {
    numPages: number;
    getPage(n: number): Promise<PdfPage>;
    getAttachments(): Promise<Record<string, {
        content: Uint8Array;
    }> | null>;
    getDestination(name: string): Promise<unknown[] | null>;
    getPageIndex(ref: unknown): Promise<number>;
    destroy(): Promise<void>;
}
export interface PdfJs {
    getDocument(src: {
        data: Uint8Array;
    }): {
        promise: Promise<PdfDoc>;
    };
    AnnotationMode: {
        DISABLE: number;
    };
    GlobalWorkerOptions: {
        workerSrc: string;
    };
}
export interface VnReaderDeps {
    /** index.html 的 #vn。 */
    root: HTMLElement;
    /** index.html 的 #vnMenu（时间表）。 */
    menu: HTMLElement;
    pdfjs: () => Promise<PdfJs>;
    /** 每到一步报一次（页 + 句）。 */
    onPlace: (place: {
        page: number;
        line: number;
    }) => void;
    /** 键盘、滚轮现在归不归阅读器（书架、设置、弹面开着时 = false）。 */
    active: () => boolean;
    /** 这会儿阅读器不认触摸和笔（白板那边笔正在写：手掌搁在讲义上不翻句）。鼠标、滚轮、键盘不受影响。 */
    blocked: () => boolean;
    text: {
        lecturer: string;
        audience: string;
        erratum: string;
        collapse: string;
    };
}
export interface VnReader {
    /** 打开一讲。抛 = 打不开（不是 PDF、附件形状不对）。 */
    load(bytes: Uint8Array, place: {
        page: number;
        line: number;
    } | null): Promise<void>;
    close(): void;
    isOpen(): boolean;
    place(): {
        page: number;
        line: number;
    } | null;
    /** 从书架、设置回来：尺寸可能变过，重排一次。 */
    relayout(): void;
    /** 时间表开着就收掉，返回 true（后退键：先收浮着的）。 */
    closeMenu(): boolean;
}
export declare function createVnReader(d: VnReaderDeps): VnReader;
export {};
