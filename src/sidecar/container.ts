// sidecar 容器：跟在一讲旁边、不属于讲义本身的东西，每一讲一个文件。纯函数，零 store、零 DOM（node 直接测）。created 2026-12-10 by Claude Fable 5.2
// 格式的说明（给人看、不靠程序也读得出来）= ai-docs/20261210-sidecar-format.md；改格式同一个提交改那一页。
//
//   容器 = 一个 zip。里面一样东西一格，一格 = zip 里的一个文件，名字就是这一格的名字。
//   容器自己没有版本号、没有清单：版本号在各格自己的内容里，归那一格的主人管。
//   三条规矩：
//     · 不认识的格：不读，写回去的时候原样带着（连同它在 zip 里的压缩方式）。
//     · 某一格的主人读不了它（版本比程序新、坏了）：只有那一格不读、不写回，别的格照常。这一条由调用的人守：读不了就不要 set 那一格。
//     · 加一种新东西 = 加一格，原有的格一个字节不变。
import { readZip, writeZip, storedEntry, entryContent, type ZipEntry } from "./zip-store.ts";
export { ZipFormatError } from "./zip-store.ts";

/** 白板那一格：内容 = 白板引擎交出的那包字节，原样（它自己的格式版本在字节里；说明在 ScratchPad 仓 ai-docs/20261210-deck-format.md）。 */
export const SLOT_WHITEBOARD = "whiteboard";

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
export function openSidecar(bytes: Uint8Array | null): Sidecar {
  const entries: ZipEntry[] = bytes ? readZip(bytes) : [];
  return {
    names: () => entries.map((e) => e.name),
    get: async (name) => { const e = entries.find((x) => x.name === name); return e ? entryContent(e) : null; },
    set: (name, content) => {
      const at = entries.findIndex((x) => x.name === name);
      if (content == null) { if (at >= 0) entries.splice(at, 1); return; }
      const e = storedEntry(name, content);
      if (at >= 0) entries[at] = e; else entries.push(e);
    },
    isEmpty: () => entries.length === 0,
    bytes: () => writeZip(entries),
  };
}

/** 开头是不是 zip 的记号（云端字节换掉本机副本之前验一下，挡登录页这类假回应）。空容器只有一条目录结尾记录，也算。 */
export function looksLikeZip(head: Uint8Array): boolean {
  return head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && ((head[2] === 0x03 && head[3] === 0x04) || (head[2] === 0x05 && head[3] === 0x06));
}
