// sidecar 容器（src/sidecar/）：zip 的读写 + 「一样东西一格」的三条规矩。created 2026-12-10 by Claude Fable 5.2
import { deflateRawSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, eq, assert } from "./runner.mjs";
import { readZip, writeZip, storedEntry, crc32, ZipFormatError } from "../src/sidecar/zip-store.ts";
import { openSidecar, looksLikeZip, SLOT_WHITEBOARD } from "../src/sidecar/container.ts";

const bytes = (...n) => new Uint8Array(n);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const text = (s) => new TextEncoder().encode(s);

describe("sidecar-container", () => {
  it("crc32 对得上标准值", () => { eq(crc32(text("123456789")), 0xcbf43926); });
  it("空容器：一格都没有，写出来是合法的 zip，读回来还是空的", () => {
    const box = openSidecar(null);
    assert(box.isEmpty()); const b = box.bytes();
    assert(looksLikeZip(b)); eq(openSidecar(b).names().length, 0);
  });
  it("写一格、读回来一样；同样的内容写出同样的字节", async () => {
    const box = openSidecar(null); box.set(SLOT_WHITEBOARD, bytes(1, 2, 3, 250));
    const b = box.bytes(); assert(looksLikeZip(b));
    const back = openSidecar(b);
    eq(back.names().join(), SLOT_WHITEBOARD); assert(same(await back.get(SLOT_WHITEBOARD), bytes(1, 2, 3, 250)));
    const again = openSidecar(null); again.set(SLOT_WHITEBOARD, bytes(1, 2, 3, 250)); assert(same(again.bytes(), b));
  });
  it("没有的格 = null", async () => { eq(await openSidecar(null).get("bookmarks"), null); });
  it("不认识的格：改别的格、存回去，它一个字节不变、顺序不变", async () => {
    const a = openSidecar(null); a.set("future-thing", text("来自以后的版本")); a.set(SLOT_WHITEBOARD, bytes(9)); a.set("另一格.json", text("{}"));
    const b = openSidecar(a.bytes()); b.set(SLOT_WHITEBOARD, bytes(7, 7));
    const c = openSidecar(b.bytes());
    eq(c.names().join("|"), "future-thing|whiteboard|另一格.json");
    assert(same(await c.get("future-thing"), text("来自以后的版本"))); assert(same(await c.get("另一格.json"), text("{}"))); assert(same(await c.get(SLOT_WHITEBOARD), bytes(7, 7)));
  });
  it("拿掉一格：别的格还在", async () => {
    const a = openSidecar(null); a.set("x", bytes(1)); a.set(SLOT_WHITEBOARD, bytes(2)); a.set(SLOT_WHITEBOARD, null);
    const b = openSidecar(a.bytes()); eq(b.names().join(), "x"); eq(await b.get(SLOT_WHITEBOARD), null);
  });
  it("别的软件压缩过的格：读得出，不动它时原样带回（不重新打包）", async () => {
    const content = text("abcabcabcabcabcabcabcabcabcabc"), packed = new Uint8Array(deflateRawSync(content));
    const z = writeZip([{ name: "packed", method: 8, crc32: crc32(content), size: content.length, stored: packed }]);
    const box = openSidecar(z); assert(same(await box.get("packed"), content));
    box.set(SLOT_WHITEBOARD, bytes(1));
    const e = readZip(box.bytes()).find((x) => x.name === "packed");
    eq(e.method, 8); assert(same(e.stored, packed));
  });
  it("不认的压缩方式：那一格读不出（抛），但照样带回", async () => {
    const z = writeZip([{ name: "odd", method: 93, crc32: 0, size: 3, stored: bytes(1, 2, 3) }]);
    const box = openSidecar(z); let threw = false;
    try { await box.get("odd"); } catch (e) { threw = e instanceof ZipFormatError; }
    assert(threw); box.set("x", bytes(5));
    eq(readZip(box.bytes())[0].method, 93);
  });
  it("内容被改过（校验和不对）：读那一格时抛", async () => {
    const z = writeZip([storedEntry("a", bytes(1, 2, 3))]); z[30 + 1] ^= 0xff;   // 本地文件头 30 字节 + 名字 1 字节之后是内容
    let threw = false; try { await openSidecar(z).get("a"); } catch (e) { threw = e instanceof ZipFormatError; }
    assert(threw);
  });
  it("不是 zip、截断的：打开时抛，不猜", () => {
    for (const bad of [bytes(), text("<html>login</html>"), text("%PDF-1.7"), writeZip([storedEntry("a", bytes(1, 2, 3))]).slice(0, 20)]) {
      let threw = false; try { openSidecar(bad); } catch (e) { threw = e instanceof ZipFormatError; }
      assert(threw, `should throw: ${bad.length} bytes`);
    }
  });
  it("开头的记号：zip 认、PDF 和网页不认", () => {
    assert(looksLikeZip(writeZip([storedEntry("a", bytes(1))]))); assert(!looksLikeZip(text("%PDF-1.7"))); assert(!looksLikeZip(text("<!doctype html>"))); assert(!looksLikeZip(bytes(0x50, 0x4b)));
  });
  it("写出来的文件，系统的解压工具打得开（没有这个程序也读得出来）", () => {
    const box = openSidecar(null); box.set(SLOT_WHITEBOARD, bytes(1, 2, 3)); box.set("说明.txt", text("hello"));
    const p = join(mkdtempSync(join(tmpdir(), "sidecar-")), "t.sidecar"); writeFileSync(p, box.bytes());
    let out;
    try { out = execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print('|'.join(z.namelist()));print(z.read('说明.txt').decode())", p], { encoding: "utf8" }); }
    catch (e) { if (e.code === "ENOENT") return; throw e; }   // 这台机器没有 python3：跳过
    eq(out.trim(), "whiteboard|说明.txt\nhello");
  });
});
