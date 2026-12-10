export { ZipFormatError } from "./zip-store.ts";
/** 白板那一格：内容 = 白板引擎交出的那包字节，原样（它自己的格式版本在字节里；说明在 ScratchPad 仓 ai-docs/20261210-deck-format.md）。 */
export declare const SLOT_WHITEBOARD = "whiteboard";
export interface Sidecar {
    /** 现有的格的名字，按文件里的顺序。 */
    names(): string[];
    /** 一格的内容；没有这一格 = null。读不出（压缩方式不认、校验和不对）→ 抛 ZipFormatError。 */
    get(name: string): Promise<Uint8Array | null>;
    /** 写一格（null = 拿掉这一格）。别的格不动。 */
    set(name: string, content: Uint8Array | null): void;
    /** 一格都没有。 */
    isEmpty(): boolean;
    /** 整个容器的字节。 */
    bytes(): Uint8Array;
}
/** 读进一个容器；null = 一个空的。不是 zip、zip 坏了 → 抛 ZipFormatError。 */
export declare function openSidecar(bytes: Uint8Array | null): Sidecar;
/** 开头是不是 zip 的记号（云端字节换掉本机副本之前验一下，挡登录页这类假回应）。空容器只有一条目录结尾记录，也算。 */
export declare function looksLikeZip(head: Uint8Array): boolean;
