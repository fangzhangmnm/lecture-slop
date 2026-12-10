export declare class ZipFormatError extends Error {
    constructor(message: string);
}
/** zip 里的一格，照文件里存的样子。 */
export interface ZipEntry {
    name: string;
    /** 0 = 原样存；8 = deflate。别的方法也照样带回，只是读不出内容。 */
    method: number;
    crc32: number;
    /** 解开之后的长度。 */
    size: number;
    /** 文件里的那一段字节（method 0 时就是内容本身）。 */
    stored: Uint8Array;
}
export declare function crc32(bytes: Uint8Array): number;
/** 原样存的一格。 */
export declare function storedEntry(name: string, content: Uint8Array): ZipEntry;
export declare function readZip(bytes: Uint8Array): ZipEntry[];
export declare function writeZip(entries: readonly ZipEntry[]): Uint8Array;
/** 一格的内容。原样存的直接给（对一遍校验和）；deflate 的用运行环境自带的解压；别的方法 → 抛。 */
export declare function entryContent(e: ZipEntry): Promise<Uint8Array>;
