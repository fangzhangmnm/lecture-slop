/** 要告诉人的事（措辞归 app）。unreadable = 整个文件读不了；slot-unreadable = 白板那一格读不了；save-failed = 落本机失败；not-synced = 冲突面里选了取消。 */
export type SidecarNotice = "unreadable" | "slot-unreadable" | "save-failed" | "not-synced";
/** 落了本机、还没推上去的 sidecar 有几个（「有 N 讲没同步好」那一问要把它们刨掉：书架上看不到 sidecar）。 */
export declare function unpushedSidecarCount(): number;
export declare const lectureSidecar: {
    /** 措辞和「眼前的要重读」由 app 接。 */
    wire(hooks: {
        notice: (kind: SidecarNotice, lecture: string) => void;
        replaced: (lecture: string) => void;
    }): void;
    /** 打开一讲的白板那一格：先和云端对一次（本机干净、云端有新的 → 换成云端那份；离线立刻过），再读。没有 = null。 */
    load(lecture: string): Promise<Uint8Array | null>;
    /** 白板变了。take = 到时候来取字节（null = 白板是空的）；离开这一讲之前一定会被叫到。 */
    changed(lecture: string, take: () => Uint8Array | null): void;
    /** 白板那一格的字节引擎读不了：这次打开期间不写那一格。 */
    slotUnreadable(lecture: string): void;
    /** 离开这一讲：没落本机的立刻落，然后推一次（不等）。 */
    leave(lecture: string): void;
    /** 切后台、关页面：没落本机的立刻落，能推就推。 */
    flush(): void;
    /** 回线、登录之后：这一讲没推上去的接着推。 */
    kick(): void;
    /** 回前台：眼前没有改动时和云端对一次。返回 true = 换成了云端那一份，眼前的要重读（重读走 load）。 */
    refresh(lecture: string): Promise<boolean>;
    /** 讲义改名、搬家：sidecar 跟着搬。from 是 sidecar 自己（它搬家时库也会报）→ 不管。 */
    renamed(from: string, to: string): void;
};
