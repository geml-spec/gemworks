// A step's checklist (src/core/work.ts CoachState.checklist) and a work item's answers to it (session-log.ts
// Answered): the flow file's field, read, inherited and written back; the work tool recording an answer of each thing
// asked, with the person's words checked; the answers staying on the item whatever event comes after — a way back, a
// press, a hold, a close, the critique's events, a fact taken back, another session's report; what the model is told;
// the board's rows, the sign-off sheet and the process audit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { processGaps } from "../../dist/core/audit.js";
import { critiqueMet, triageEvents, unreviewedEvent } from "../../dist/core/critique.js";
import { expireEvent, flowText } from "../../dist/core/growth.js";
import { mergeAnswered, summarize } from "../../dist/core/session-log.js";
import { signoffPage } from "../../dist/core/signoff-page.js";
import { checklistsOf, closeEvent, holdEvent, pressEvent, readCoachFlow, unanswered, workContext, workEvents, workItemsOf, workPrompt, WORK_TOOL } from "../../dist/core/work.js";
import { flowsIn, workRows } from "../../dist/shell/coach.js";
import { wordsFor } from "../../dist/shell/text.js";

const shipped = (name) => readCoachFlow(name, readFileSync(new URL(`../../flows/starter/${name}.geml`, import.meta.url), "utf8"));
const FEATURE = shipped("feature");
const FIVE = [["reference", "参照物"], ["definition", "定义存在哪"], ["current", "现状"], ["scope", "不做什么"], ["acceptance", "怎么验收"]];
const AT = "2026-12-12T08:00:00.000Z";
const later = (min) => `2026-12-12T08:${String(min).padStart(2, "0")}:00.000Z`;
const id = (n) => `w${n}`;
/** One session's log read as the board reads it. */
const session = (name, events) => summarize([{ t: "session", id: name, host: "claude-code", at: AT }, ...events]);
/** The item reported once, with the answers given, by the work tool. */
const report = (args, items = [], at = AT, turn = 1, prompts) => {
  const r = workEvents({ items: [{ title: "导出", flow: "feature", ...args }] }, [FEATURE], items, at, turn, id, [], prompts);
  assert.deepEqual(r.errors, []);
  return r.events[0];
};
const ALL = FIVE.map(([item]) => ({ item, answer: `${item} 的答案` }));

test("需求 lists five things in both flows; a project's flow that writes no checklist takes the shipped step's, one written empty has none, and a flow written back keeps it", () => {
  for (const name of ["feature", "design"]) {
    assert.deepEqual(shipped(name).states.find((s) => s.id === "settle").checklist.map((c) => [c.id, c.title]), FIVE, name);
  }
  for (const name of ["bugfix", "optimize", "incident", "review", "research", "refactor", "docs", "analysis"]) {
    assert.ok(shipped(name).states.every((s) => s.checklist === undefined), `${name}: no step asks a checklist`);
  }
  const text = readFileSync(new URL("../../flows/starter/feature.geml", import.meta.url), "utf8");
  const without = text.replace(/"checklist":\s*\{[^}]*\},\s*/, "");
  assert.ok(!without.includes("checklist"));
  assert.deepEqual(readCoachFlow("feature", without, FEATURE).states.find((s) => s.id === "settle").checklist.map((c) => c.id), FIVE.map(([i]) => i), "its own flow says nothing: the shipped step's");
  assert.equal(readCoachFlow("feature", without).states.find((s) => s.id === "settle").checklist, undefined, "with no shipped flow to take from, none");
  const own = text.replace(/"checklist":\s*\{[^}]*\}/, '"checklist": { "who": "给谁用", "": "空的不算", "n": 3 }');
  assert.deepEqual(readCoachFlow("feature", own, FEATURE).states.find((s) => s.id === "settle").checklist, [{ id: "who", title: "给谁用" }], "its own things, the ones with words");
  const none = text.replace(/"checklist":\s*\{[^}]*\}/, '"checklist": {}');
  assert.equal(readCoachFlow("feature", none, FEATURE).states.find((s) => s.id === "settle").checklist, undefined, "written empty: the project's word that the step asks none");
  // Written back (a proposal accepted, a step restored), then read with no reference: the checklist is in the file.
  const back = readCoachFlow("feature", flowText(readCoachFlow("feature", own, FEATURE)));
  assert.deepEqual(back.states.find((s) => s.id === "settle").checklist, [{ id: "who", title: "给谁用" }]);
  assert.deepEqual(readCoachFlow("feature", flowText(FEATURE)).states.find((s) => s.id === "settle").checklist.map((c) => [c.id, c.title]), FIVE);
});

test("the work tool records an answer of each thing asked: by id or title, the person's words checked, a later answer in its place, one that names no such thing refused", () => {
  assert.ok(WORK_TOOL.inputSchema.properties.items.items.properties.answered !== undefined, "the tool takes them");
  const first = report({ answered: [{ item: "reference", answer: "照签收单做", said: "照签收单" }, { step: "需求", item: "现状", answer: "七处重建" }] }, [], AT, 1, ["就照签收单吧"]);
  assert.deepEqual(first.answered, [
    { step: "settle", item: "reference", answer: "照签收单做", at: AT, turn: 1, said: "照签收单", heard: true },
    { step: "settle", item: "current", answer: "七处重建", at: AT, turn: 1 },
  ]);
  assert.equal(first.state, "settle", "answering is not meeting: the step is the person's to judge");
  const item = workItemsOf([session("s1", [first])], [FEATURE])[0];
  assert.deepEqual(unanswered(item, FEATURE.states[0]).map((c) => c.id), ["definition", "scope", "acceptance"]);
  // A later turn: one answered anew, one more answered, words the person never gave.
  const second = report({ id: item.id, answered: [{ item: "reference", answer: "照验收单做" }, { item: "scope", answer: "不拦人", said: "不要拦" }] }, [item], later(5), 2, ["别的话"]);
  assert.deepEqual(second.answered.map((a) => [a.item, a.answer, a.heard]), [["reference", "照验收单做", undefined], ["current", "七处重建", undefined], ["scope", "不拦人", false]]);
  // No prompts given (a host that does not pass them): the words are kept, unchecked.
  assert.deepEqual(report({ answered: [{ item: "scope", answer: "不拦人", said: "不要拦" }] }).answered[0], { step: "settle", item: "scope", answer: "不拦人", at: AT, turn: 1, said: "不要拦" });
  for (const bad of [{ item: "nope", answer: "x" }, { step: "mockup", item: "reference", answer: "x" }]) {
    const r = workEvents({ items: [{ title: "导出", flow: "feature", answered: [bad] }] }, [FEATURE], [], AT, 1, id);
    assert.equal(r.events.length, 0);
    assert.match(r.errors[0], /feature has no checklist item/);
  }
  assert.equal(report({ answered: [{ item: "reference", answer: "  " }, "x", { answer: "no item" }] }).answered, undefined, "nothing said is nothing recorded");
  assert.equal(report({}).answered, undefined);
});

test("what was answered stays on the item through every event after it: a way back, a press, a hold, a close, the critique's, a fact taken back, another session's report, one an earlier version wrote", () => {
  const first = report({ answered: ALL, met: ["settle", "mockup", "build", "verify"], said: "定了", evidence: "`npm test` exit 0" });
  const base = workItemsOf([session("s1", [first])], [FEATURE])[0];
  assert.equal(base.answered.length, 5);
  const critique = { t: "findings", turn: 2, at: later(1), item: base.id, findings: [{ id: "f1", severity: "should", title: "边界", why: "没测", lenses: ["测试"] }] };
  const after = {
    "the person saying it is not settled": pressEvent(base, FEATURE, "settle", false, later(2), 2, "还有没定的"),
    "a press that meets a step": pressEvent(base, FEATURE, "settle", true, later(2), 2, "定了"),
    "put aside": holdEvent(base, true, later(2), 2),
    "taken up again": holdEvent(base, false, later(2), 2),
    "closed as done": closeEvent(base, "done", later(2), 2),
    "dropped": closeEvent(base, "dropped", later(2), 2),
    "the critique met": critiqueMet(base, FEATURE, later(2), 2),
    "the critique switched off": unreviewedEvent(base, later(2), 2),
    "a finding taken": triageEvents(base, FEATURE, critique, [{ finding: "f1", verdict: "decline" }], new Map(), later(2), 2, id).find((e) => e.t === "item" && e.id === base.id),
    "a fact taken back": expireEvent(base, ["verify"], "改过，要重跑", later(2), 2),
    "an event with no answers at all": { t: "item", turn: 2, at: later(2), id: base.id, flow: "feature", title: "导出", state: "settle", needs: "", goal: "", status: "open", met: [] },
  };
  for (const [what, event] of Object.entries(after)) {
    if (event === undefined) continue;
    assert.equal(event.answered, undefined, `${what}: the event itself names none`);
    // In the session that answered, and in another one.
    for (const logs of [[session("s1", [first, event])], [session("s1", [first]), session("s2", [event])], [session("s2", [event]), session("s1", [first])]]) {
      const now = workItemsOf(logs, [FEATURE]).find((i) => i.id === base.id);
      assert.deepEqual(now.answered.map((a) => a.item).sort(), FIVE.map(([i]) => i).sort(), what);
      assert.equal(now.at, event.at, `${what}: the newest event is still the item as it stands`);
    }
  }
  assert.deepEqual(after["the person saying it is not settled"].met, [], "that press took 需求 met away, and every step after it");
  // Two sessions answering the same thing: the later answer, whichever log is read first.
  const mine = { ...first, answered: [{ step: "settle", item: "scope", answer: "早的", at: AT, turn: 1 }] };
  const theirs = { ...first, at: later(3), answered: [{ step: "settle", item: "scope", answer: "晚的", at: later(3), turn: 1 }] };
  for (const logs of [[session("a", [mine]), session("b", [theirs])], [session("b", [theirs]), session("a", [mine])]]) {
    assert.deepEqual(workItemsOf(logs, [FEATURE])[0].answered.map((a) => a.answer), ["晚的"]);
  }
  assert.deepEqual(mergeAnswered(undefined, undefined), []);
});

test("what the model is told: the checklist beside its step once, and beside each prompt the things the step an item stands at still asks", () => {
  assert.match(workPrompt([FEATURE]), /feature 新功能: settle 需求 \(you\) \[reference 参照物, definition 定义存在哪, current 现状, scope 不做什么, acceptance 怎么验收\] → mockup 方案 \(you\) → /);
  assert.match(workPrompt([FEATURE]), /record each answer in `answered`/);
  const some = workItemsOf([session("s1", [report({ answered: ALL.slice(0, 3), needs: "你再定两项" })])], [FEATURE]);
  assert.deepEqual(workContext(some, [FEATURE]), [`[gemworks] work items on the way: #w0 «导出» (feature: at settle 需求, checklist unanswered: scope 不做什么, acceptance 怎么验收, needs 你再定两项)`]);
  const all = workItemsOf([session("s1", [report({ answered: ALL })])], [FEATURE]);
  assert.deepEqual(workContext(all, [FEATURE]), ["[gemworks] work items on the way: #w0 «导出» (feature: at settle 需求)"]);
  // Past the step, what it left unanswered is the sheet's to say, not each prompt's.
  const past = workItemsOf([session("s1", [report({ met: ["settle"], said: "定了" })])], [FEATURE]);
  assert.deepEqual(workContext(past, [FEATURE]), ["[gemworks] work items on the way: #w0 «导出» (feature: met settle; at mockup 方案)"]);
});

test("the board's row: how many things the step still asks before any other word on it, the model drafting them on a press, and unfolded each thing with its answer; in English no word of the flow's is left in Chinese", () => {
  const zh = wordsFor("zh");
  const item = workItemsOf([session("s1", [report({ needs: "你再定两项", answered: [...ALL.slice(0, 3), { item: "acceptance", answer: "逐条给证据：".padEnd(80, "长") }] })])], [FEATURE])[0];
  const rows = workRows([item], [FEATURE], zh, { unfolded: item.id });
  const row = rows.find((r) => r.key === `work-${item.id}`);
  assert.equal(row.detail, "需求 1 项没答");
  // Not 好了 with a thing unanswered: the model drafts it (the step in the prompt box, as 开始执行 puts it), the person goes over it.
  assert.deepEqual(row.actions.map((a) => [a.label, a.action.op, a.action.next]), [["起草需求", "work-go-on", `起草 #${item.id} 的需求：不做什么`]]);
  const held = workRows([{ ...item, status: "held" }], [FEATURE], zh, { open: ["held"] }).find((r) => r.kind === "work");
  assert.equal(held.detail, "还需：你再定两项", "put aside, it says nothing of what the step asks: that is for when it is taken up again");
  const under = rows.slice(rows.indexOf(row) + 1).filter((r) => r.kind === "text").map((r) => r.text);
  assert.deepEqual(under.slice(0, 5), ["需求", "参照物  reference 的答案", "定义存在哪  definition 的答案", "现状  current 的答案", "不做什么  未答"]);
  assert.ok(under[5].startsWith("怎么验收  逐条给证据：") && under[5].endsWith("…") && under[5].length < 70, "a long answer is one line here; the sheet has the whole of it");
  const done = workItemsOf([session("s1", [report({ answered: ALL, needs: "你说定了" })])], [FEATURE])[0];
  assert.equal(workRows([done], [FEATURE], zh, {}).find((r) => r.kind === "work").detail, "还需：你说定了", "nothing left to ask: its own word again");
  const en = wordsFor("en");
  const enRows = workRows([item], [FEATURE], en, { unfolded: item.id });
  const enUnder = enRows.slice(enRows.findIndex((r) => r.kind === "work") + 1).filter((r) => r.kind === "text").map((r) => r.text);
  assert.deepEqual(enUnder.slice(0, 2), ["Requirements", "Reference  reference 的答案"]);
  assert.equal(enUnder[4], "Out of scope  Not answered");
  assert.equal(enRows.find((r) => r.kind === "work").detail, "Requirements: 1 unanswered");
  assert.equal(enRows.find((r) => r.kind === "work").actions[0].label, "Draft Requirements");
  assert.ok(flowsIn([FEATURE], en)[0].states[0].checklist.every((c) => !/[一-鿿]/.test(c.title)));
  assert.ok(flowsIn([FEATURE], wordsFor("ja"))[0].states[0].checklist.every((c) => c.title !== ""));
});

test("the sign-off sheet lists each thing with its answer and whose words it stands on; a step met with things unanswered is a gap, one not yet met is none, and nothing is refused", () => {
  const zh = wordsFor("zh");
  const clock = (iso) => iso.slice(5, 16).replace("T", " ");
  const page = (item, t = zh) => signoffPage({ item, flow: flowsIn([FEATURE], t)[0], opened: AT, commits: [], artifacts: [], clock, day: clock, t });
  const answered = [
    { item: "reference", answer: "照签收单做 | 竖线", said: "照签收单" },
    { item: "definition", answer: "步骤的一个字段", said: "没说过的话" },
    { item: "current", answer: "七处重建" },
  ];
  // Met by the person's words with two things unanswered: recorded all the same.
  const event = report({ answered, met: ["settle"], said: "定了" }, [], AT, 1, ["照签收单", "定了"]);
  assert.equal(event.state, "mockup", "the step is met: the checklist reminds, it holds nothing");
  const item = workItemsOf([session("s1", [event])], [FEATURE])[0];
  assert.deepEqual(processGaps(item, FEATURE), [{ step: "settle", kind: "unanswered", items: ["不做什么", "怎么验收"] }]);
  const sheet = page(item);
  for (const line of [
    "- 「需求」：清单有 2 项没答（不做什么、怎么验收）",
    "# 清单 {#checklist}", "## 需求",
    "| 项 | 答案 | 依据 | 时间 |",
    "| 参照物 | 照签收单做 \\| 竖线 | 你的原话：「照签收单」 | 12-12 08:00 |",
    "| 定义存在哪 | 步骤的一个字段 | 模型说你说过「没说过的话」，在你的提示里没找到 | 12-12 08:00 |",
    "| 现状 | 七处重建 | 模型记的，没有你的原话 | 12-12 08:00 |",
    "| 不做什么 | 未答 |  |  |",
  ]) assert.ok(sheet.includes(line), `${line}\n${sheet}`);
  // Words never checked (a host that passes no prompts): said so.
  const unchecked = workItemsOf([session("s1", [report({ answered: [{ item: "scope", answer: "不拦人", said: "不要拦" }] })])], [FEATURE])[0];
  assert.ok(page(unchecked).includes("| 不做什么 | 不拦人 | 模型说是你的原话：「不要拦」，未核对 | 12-12 08:00 |"));
  assert.deepEqual(processGaps(unchecked, FEATURE), [], "still at the step: what it has not answered is ahead of it, no gap");
  const all = workItemsOf([session("s1", [report({ answered: ALL, met: ["settle"], said: "定了" }, [], AT, 1, ["定了"])])], [FEATURE])[0];
  assert.deepEqual(processGaps(all, FEATURE), []);
  assert.deepEqual(checklistsOf(all, FEATURE).map((l) => [l.step.id, l.rows.every((r) => r.answered !== undefined)]), [["settle", true]]);
  // A flow with no checklist has no such section.
  const bugfix = shipped("bugfix");
  const fix = workItemsOf([session("s1", [workEvents({ items: [{ title: "修", flow: "bugfix" }] }, [bugfix], [], AT, 1, id).events[0]])], [bugfix])[0];
  assert.ok(!signoffPage({ item: fix, flow: bugfix, opened: AT, commits: [], artifacts: [], clock, day: clock, t: zh }).includes("{#checklist}"));
  const en = page(item, wordsFor("en"));
  assert.ok(en.includes("# Checklist {#checklist}") && en.includes("| Out of scope | Not answered |  |  |"), en);
  assert.ok(!/[一-鿿]/.test(en.replace(/照签收单做 \\\| 竖线|照签收单|步骤的一个字段|没说过的话|七处重建|导出|定了/g, "")), "nothing of the sheet's own words is left in Chinese");
});
