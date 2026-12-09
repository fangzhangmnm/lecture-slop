import { type Place, type StoredPosition } from "./position-entry.ts";
export type { Place, StoredPosition } from "./position-entry.ts";
export declare function getPosition(name: string): StoredPosition | null;
/** 阅读器报位置：每翻一句都落本机；推云走防抖 / 封顶。 */
export declare function notePosition(name: string, place: Place): void;
/** 打开一讲（哪怕没翻）：刷 readAt；没有条目就建一条（停在第一页）。 */
export declare function markOpened(name: string): void;
export declare function isUnread(name: string): boolean;
/** 最近读的（跨夹）：按 readAt 降序前 n 讲。更新版本写的条目不参与。 */
export declare function recentLectures(n: number): {
    name: string;
    readAt: number;
}[];
export declare function movePosition(from: string, to: string): void;
export declare function flushPosition(): Promise<void>;
export declare function keepalivePosition(): void;
