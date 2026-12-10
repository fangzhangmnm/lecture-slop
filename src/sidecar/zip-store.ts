// zip 的读和写，只做 sidecar 容器用得到的那一点。纯函数，零 store、零 DOM（node 直接测）。created 2026-12-10 by Claude Fable 5.2
//   写：每一格原样存（STORE，不压缩），时间戳钉死 → 同样的内容写出同样的字节。
//   读：从末尾的目录读出每一格的名字和它那一段字节；压缩过的（别的软件重新打过包）也认得出、也能原样带回。
//   不认的：zip64、加密的、分卷的 → 抛 ZipFormatError。
// 格式 = PKWARE APPNOTE 6.3（本地文件头 / 中央目录 / 目录结尾三种记录，小端）。
// 写法上的约束：要能被 node 直接去掉类型来跑（不用 enum、构造函数参数属性）。

export class ZipFormatError extends Error {
  constructor(message: string) { super(message); this.name = "ZipFormatError"; }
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

const SIG_LOCAL = 0x04034b50, SIG_CENTRAL = 0x02014b50, SIG_END = 0x06054b50;
const FLAG_ENCRYPTED = 0x0001, FLAG_UTF8 = 0x0800;
const DOS_DATE = 0x0021;   // 1980-01-01；时间 0

let crcTable: Uint32Array | null = null;
export function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 原样存的一格。 */
export function storedEntry(name: string, content: Uint8Array): ZipEntry {
  return { name, method: 0, crc32: crc32(content), size: content.length, stored: content };
}

export function readZip(bytes: Uint8Array): ZipEntry[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 22 - 0xffff; i--) if (v.getUint32(i, true) === SIG_END) { end = i; break; }
  if (end < 0) throw new ZipFormatError("not a zip: no end-of-central-directory record");
  if (v.getUint16(end + 4, true) !== 0 || v.getUint16(end + 6, true) !== 0) throw new ZipFormatError("multi-disk zip");
  const count = v.getUint16(end + 10, true), dirSize = v.getUint32(end + 12, true), dirAt = v.getUint32(end + 16, true);
  if (count === 0xffff || dirSize === 0xffffffff || dirAt === 0xffffffff) throw new ZipFormatError("zip64");
  if (dirAt + dirSize > end) throw new ZipFormatError("central directory out of range");
  const text = new TextDecoder("utf-8");
  const out: ZipEntry[] = [];
  let p = dirAt;
  for (let n = 0; n < count; n++) {
    if (p + 46 > end || v.getUint32(p, true) !== SIG_CENTRAL) throw new ZipFormatError("bad central directory entry");
    const flags = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true), csize = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true);
    const localAt = v.getUint32(p + 42, true);
    if (flags & FLAG_ENCRYPTED) throw new ZipFormatError("encrypted zip entry");
    if (csize === 0xffffffff || size === 0xffffffff || localAt === 0xffffffff) throw new ZipFormatError("zip64");
    const name = text.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (localAt + 30 > bytes.length || v.getUint32(localAt, true) !== SIG_LOCAL) throw new ZipFormatError(`bad local header: ${name}`);
    const dataAt = localAt + 30 + v.getUint16(localAt + 26, true) + v.getUint16(localAt + 28, true);
    if (dataAt + csize > bytes.length) throw new ZipFormatError(`entry out of range: ${name}`);
    out.push({ name, method, crc32: crc, size, stored: bytes.slice(dataAt, dataAt + csize) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

export function writeZip(entries: readonly ZipEntry[]): Uint8Array {
  const text = new TextEncoder();
  const names = entries.map((e) => text.encode(e.name));
  let dataLen = 0, dirLen = 0;
  entries.forEach((e, i) => { dataLen += 30 + names[i]!.length + e.stored.length; dirLen += 46 + names[i]!.length; });
  const out = new Uint8Array(dataLen + dirLen + 22), v = new DataView(out.buffer);
  const offsets: number[] = [];
  let p = 0;
  entries.forEach((e, i) => {
    const name = names[i]!;
    offsets.push(p);
    v.setUint32(p, SIG_LOCAL, true); v.setUint16(p + 4, 20, true); v.setUint16(p + 6, FLAG_UTF8, true); v.setUint16(p + 8, e.method, true);
    v.setUint16(p + 10, 0, true); v.setUint16(p + 12, DOS_DATE, true);
    v.setUint32(p + 14, e.crc32, true); v.setUint32(p + 18, e.stored.length, true); v.setUint32(p + 22, e.size, true);
    v.setUint16(p + 26, name.length, true); v.setUint16(p + 28, 0, true);
    out.set(name, p + 30); out.set(e.stored, p + 30 + name.length);
    p += 30 + name.length + e.stored.length;
  });
  const dirAt = p;
  entries.forEach((e, i) => {
    const name = names[i]!;
    v.setUint32(p, SIG_CENTRAL, true); v.setUint16(p + 4, 20, true); v.setUint16(p + 6, 20, true); v.setUint16(p + 8, FLAG_UTF8, true); v.setUint16(p + 10, e.method, true);
    v.setUint16(p + 12, 0, true); v.setUint16(p + 14, DOS_DATE, true);
    v.setUint32(p + 16, e.crc32, true); v.setUint32(p + 20, e.stored.length, true); v.setUint32(p + 24, e.size, true);
    v.setUint16(p + 28, name.length, true);   // extra、comment、disk、两种属性都是 0
    v.setUint32(p + 42, offsets[i]!, true);
    out.set(name, p + 46);
    p += 46 + name.length;
  });
  v.setUint32(p, SIG_END, true);
  v.setUint16(p + 8, entries.length, true); v.setUint16(p + 10, entries.length, true);
  v.setUint32(p + 12, p - dirAt, true); v.setUint32(p + 16, dirAt, true);
  return out;
}

/** 一格的内容。原样存的直接给（对一遍校验和）；deflate 的用运行环境自带的解压；别的方法 → 抛。 */
export async function entryContent(e: ZipEntry): Promise<Uint8Array> {
  let content: Uint8Array;
  if (e.method === 0) content = e.stored;
  else if (e.method === 8) {
    const stream = new Blob([e.stored as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    content = new Uint8Array(await new Response(stream).arrayBuffer());
  } else throw new ZipFormatError(`unsupported compression method ${e.method}: ${e.name}`);
  if (content.length !== e.size || crc32(content) !== e.crc32) throw new ZipFormatError(`checksum mismatch: ${e.name}`);
  return content;
}
