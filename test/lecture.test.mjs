// 一讲的阅读结构（src/reader/lecture.ts）：胶片、步、位置来回。created 2026-12-09 by Claude Fable 5.2
import { describe, it, eq, assert } from "./runner.mjs";
import { buildLecture, parseTranscript, sec, fmt, firstStepOfFilm, firstStepOfSeg, segOfStep, placeOfStep, stepOfPlace, progressOfStep, stepAtProgress, TranscriptShapeError } from "../src/reader/lecture.ts";

// 5 页：0 封面、1 时间表、2 和 3 是板、4 没人用。第 0、1 段共用第 2 页；第 3 页那一段没有句子。
const TR = { lecturer: "X", end: "10:00", front: [0, 1],
  segments: [{ start: "00:00", end: "02:00", title: "a", page: 2 }, { start: "02:00", end: "04:00", title: "b", page: 2 }, { start: "04:00", end: "10:00", title: "c", page: 3 }],
  lines: [{ seg: 0, t: 5, who: "lecturer", text: "l0", html: "l0" }, { seg: 0, t: 60, who: "q", text: "l1", html: "l1" }, { seg: 1, t: 130, who: "lecturer", text: "l2", html: "l2" }] };

describe("lecture", () => {
  it("分:秒 来回（分可以超过 60）", () => { eq(sec("104:26"), 6266); eq(fmt(6266), "104:26"); eq(fmt(9), "0:09"); });
  it("胶片 = 先 front，再各段的页去重；没列出来的页不进胶片", () => { eq(JSON.stringify(buildLecture(TR, 5).film), "[0,1,2,3]"); });
  it("步：front 各一个静默步；板上一句一步；没有句子的板一个静默步，时间 = 那一段的开头", () => {
    const lec = buildLecture(TR, 5);
    eq(JSON.stringify(lec.steps), JSON.stringify([{ k: 0, line: -1, t: 0 }, { k: 1, line: -1, t: 0 }, { k: 2, line: 0, t: 5 }, { k: 2, line: 1, t: 60 }, { k: 2, line: 2, t: 130 }, { k: 3, line: -1, t: 240 }]));
    eq(lec.total, 600); eq(lec.lecturer, "X"); eq(lec.hasTranscript, true);
  });
  it("没有转写的普通 PDF：胶片 = 全部页，每页一个静默步", () => {
    const lec = buildLecture(null, 3);
    eq(lec.hasTranscript, false); eq(JSON.stringify(lec.film), "[0,1,2]"); eq(lec.steps.length, 3); eq(lec.total, 0);
    eq(progressOfStep(lec, 1), 0.5); eq(stepAtProgress(lec, 1), 2); eq(segOfStep(lec, 1), -1);
  });
  it("段和胶片的第一步", () => {
    const lec = buildLecture(TR, 5);
    eq(firstStepOfFilm(lec, 2), 2); eq(firstStepOfSeg(lec, 1), 4); eq(firstStepOfSeg(lec, 2), 5); eq(segOfStep(lec, 3), 0); eq(segOfStep(lec, 5), 2); eq(segOfStep(lec, 0), -1);
  });
  it("位置（页 + 句）来回", () => {
    const lec = buildLecture(TR, 5);
    for (let i = 0; i < lec.steps.length; i++) eq(stepOfPlace(lec, placeOfStep(lec, i)), i);
  });
  it("讲义重做过：句不在了按页找；页也不在了回到开头；没有记录 = 开头", () => {
    const lec = buildLecture(TR, 5);
    eq(stepOfPlace(lec, { page: 2, line: 99 }), 2); eq(stepOfPlace(lec, { page: 4, line: -1 }), 0); eq(stepOfPlace(lec, null), 0);
  });
  it("时间轴：比例 ↔ 步", () => { const lec = buildLecture(TR, 5); eq(progressOfStep(lec, 3), 0.1); eq(stepAtProgress(lec, 0.2), 4); eq(stepAtProgress(lec, 1), 5); });
  it("形状不对就抛，不猜", () => {
    const bad = (f) => { try { f(); return false; } catch (e) { return e instanceof TranscriptShapeError; } };
    assert(bad(() => parseTranscript(new TextEncoder().encode("not json"))));
    assert(bad(() => parseTranscript(new TextEncoder().encode("{}"))));
    assert(bad(() => buildLecture({ ...TR, segments: [{ ...TR.segments[0], page: 9 }] }, 5)), "segment page outside the PDF");
    assert(bad(() => buildLecture({ ...TR, lines: [{ ...TR.lines[0], seg: 7 }] }, 5)), "line pointing at a missing segment");
  });
  it("front 里超出页数的页不要", () => { eq(JSON.stringify(buildLecture({ ...TR, front: [0, 9] }, 5).front), "[0]"); });
});
