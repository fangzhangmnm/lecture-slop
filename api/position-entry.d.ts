export interface Place {
    page: number;
    line: number;
}
export interface StoredPosition extends Place {
    readAt: number;
}
export type Inspected = {
    kind: "ok";
    pos: StoredPosition;
    extra: Record<string, unknown>;
} | {
    kind: "too-new";
} | {
    kind: "none";
};
/** 一条原始值 → 三种结果。 */
export declare function inspectEntry(raw: unknown): Inspected;
/** 不认识的键原样带回 + 已知键 + 本版的拍。 */
export declare function composeEntry(extra: Record<string, unknown>, pos: StoredPosition): Record<string, unknown>;
