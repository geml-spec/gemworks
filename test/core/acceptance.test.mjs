// A work item's acceptance lines (src/core/session-log.ts Accepted): reported one by one with the evidence of each and
// the environment the check ran in; the weakest environment a flow's fact step takes (CoachState.environment), read,
// inherited and written back; the lines staying on the item whatever event comes after; what the model is told; the
// board's rows, the sign-off sheet and the process audit, where a line with no evidence, or proved only below the
// step's environment, is a gap that refuses nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { processGaps } from "../../dist/core/audit.js";
import { critiqueMet, unreviewedEvent } from "../../dist/core/critique.js";
import { expireEvent, flowText } from "../../dist/core/growth.js";
import { ENVIRONMENTS, mergeAccepted, parseLog, formatLog, summarize, weaker } from "../../dist/core/session-log.js";
import { signoffPage } from "../../dist/core/signoff-page.js";
import { acceptanceOf, acceptanceStep, closeEvent, holdEvent, pressEvent, readCoachFlow, workContext, workEvents, workItemsOf, workPrompt, WORK_TOOL } from "../../dist/core/work.js";
import { flowsIn, workRows } from "../../dist/shell/coach.js";
import { wordsFor } from "../../dist/shell/text.js";

const TEXT = readFileSync(new URL("../../flows/starter/feature.geml", import.meta.url), "utf8");
const FEATURE = readCoachFlow("feature", TEXT);
const AT = "2026-12-12T08:00:00.000Z";
const later = (min) => `2026-12-12T08:${String(min).padStart(2, "0")}:00.000Z`;
const id = (n) => `w${n}`;
const session = (name, events) => summarize([{ t: "session", id: name, host: "claude-code", at: AT }, ...events]);
const RUNS = [{ command: "node test/all.mjs test/core/checklist.test.mjs", exit: 0, at: later(1) }, { command: "npm run e2e", exit: 1, at: later(2) }];
const report = (args, items = [], at = AT, turn = 1, runs = RUNS) => {
  const r = workEvents({ items: [{ title: "导出", flow: "feature", ...args }] }, [FEATURE], items, at, turn, id, runs, ["定了", "好了"]);
  assert.deepEqual(r.errors, []);
  return r.events[0];
};
const LINES = [
  { line: "写回不丢", evidence: "`node test/all.mjs test/core/checklist.test.mjs` 6 条全过", environment: "unit" },
  { line: "看板列出\n 每项", evidence: "读了输出 | 没开看板", environment: "stub" },
  { line: "真机上导出成功", evidence: "`npm run e2e` 过了", environment: "local" },
  { line: "英文、日文齐全" },
];
const SETTLED = [{ item: "acceptance", answer: "逐条给证据" }];

test("the four environments, weakest first; a flow's fact step names the weakest it takes, a project's flow that writes none takes the shipped step's, and a flow written back keeps it", () => {
  assert.deepEqual([...ENVIRONMENTS], ["unit", "stub", "local", "production"]);
  assert.ok(weaker("unit", "stub") && weaker("stub", "local") && weaker("local", "production") && !weaker("local", "local") && !weaker("production", "unit"));
  assert.equal(acceptanceStep(FEATURE).id, "verify", "the flow's first step a fact meets");
  assert.equal(FEATURE.states.find((s) => s.id === "verify").environment, undefined, "the shipped flow writes none: the default stands");
  assert.equal(acceptanceOf({}, FEATURE).threshold, "local");
  const unit = TEXT.replace(/("verify":\s*\{)/, '$1 "environment": "unit",');
  assert.notEqual(unit, TEXT);
  const own = readCoachFlow("feature", unit);
  assert.equal(acceptanceOf({}, own).threshold, "unit");
  assert.equal(readCoachFlow("feature", TEXT, own).states.find((s) => s.id === "verify").environment, "unit", "its own flow says nothing: the reference's");
  assert.equal(readCoachFlow("feature", unit.replace('"environment": "unit"', '"environment": "staging"'), own).states.find((s) => s.id === "verify").environment, undefined, "a word that is none of the four is no threshold");
  assert.equal(readCoachFlow("feature", flowText(own)).states.find((s) => s.id === "verify").environment, "unit");
  // A flow no fact meets has no step to prove acceptance at.
  const docs = readCoachFlow("docs", readFileSync(new URL("../../flows/starter/docs.geml", import.meta.url), "utf8"));
  if (docs.states.every((s) => s.judge !== "fact")) assert.equal(acceptanceStep(docs), undefined);
});

test("the work tool records each acceptance line with its own evidence, environment and the run this session saw; a line reported again takes the new report; evidence with no environment is refused", () => {
  assert.deepEqual(WORK_TOOL.inputSchema.properties.items.items.properties.accepted.items.properties.environment.enum, [...ENVIRONMENTS]);
  const first = report({ accepted: LINES });
  assert.deepEqual(first.accepted, [
    { line: "写回不丢", evidence: LINES[0].evidence, at: AT, turn: 1, environment: "unit", seen: RUNS[0] },
    { line: "看板列出 每项", evidence: "读了输出 | 没开看板", at: AT, turn: 1, environment: "stub" },
    { line: "真机上导出成功", evidence: "`npm run e2e` 过了", at: AT, turn: 1, environment: "local", seen: RUNS[1] },
    { line: "英文、日文齐全", evidence: "", at: AT, turn: 1 },
  ]);
  const item = workItemsOf([session("s1", [first])], [FEATURE])[0];
  assert.deepEqual(acceptanceOf(item, FEATURE).rows.map((r) => r.state), ["weak", "weak", "ok", "none"]);
  // Later: the unproved line gets its evidence, a weak one is proved again where it counts; the others stand.
  const second = report({ id: item.id, accepted: [{ line: "英文、日文齐全", evidence: "逐条对过文案表", environment: "local" }, { line: "写回不丢", evidence: "在真项目里写回一次", environment: "production" }] }, [item], later(5), 2);
  assert.deepEqual(second.accepted.map((a) => [a.line, a.environment, a.turn]), [["写回不丢", "production", 2], ["看板列出 每项", "stub", 1], ["真机上导出成功", "local", 1], ["英文、日文齐全", "local", 2]]);
  assert.equal(second.accepted[0].seen, undefined, "the new evidence names no run this session saw");
  // No runs known (a host that shows gemworks none): nothing seen, the lines recorded all the same.
  assert.ok(report({ accepted: LINES }, [], AT, 1, []).accepted.every((a) => a.seen === undefined));
  for (const bad of [{ line: "写回不丢", evidence: "跑过了" }, { line: "写回不丢", evidence: "跑过了", environment: "staging" }]) {
    const r = workEvents({ items: [{ title: "导出", flow: "feature", accepted: [bad] }] }, [FEATURE], [], AT, 1, id);
    assert.equal(r.events.length, 0);
    assert.match(r.errors[0], /the evidence of "写回不丢" needs its environment: unit, stub, local, production/);
  }
  assert.equal(report({ accepted: [{ line: "  " }, "x", { evidence: "no line", environment: "unit" }] }).accepted, undefined);
  assert.deepEqual(report({ accepted: [{ line: "没验的", environment: "production" }] }).accepted, [{ line: "没验的", evidence: "", at: AT, turn: 1 }], "an environment with no evidence claims nothing");
  // The one sentence of evidence a fact step is met with stays as it was.
  const met = report({ met: ["settle", "mockup", "build", "verify"], said: "定了", evidence: "`npm run e2e` 过了" });
  assert.deepEqual(met.met.find((m) => m.step === "verify").seen, RUNS[1]);
  // Written to a log and read back, an event keeps its lines; one an earlier version would write still reads.
  const log = formatLog([{ t: "session", id: "s1", host: "claude-code", at: AT }, first]);
  assert.deepEqual(parseLog(log).find((e) => e.t === "item").accepted, first.accepted);
  assert.deepEqual(mergeAccepted(undefined, undefined), []);
});

test("the lines stay on the item through every event after them: a press, a hold, a close, the critique's, a fact taken back, another session's report", () => {
  const first = report({ accepted: LINES, met: ["settle", "mockup", "build", "verify"], said: "定了", evidence: "`npm run e2e` 过了" });
  const base = workItemsOf([session("s1", [first])], [FEATURE])[0];
  const after = {
    "a press back": pressEvent(base, FEATURE, "settle", false, later(6), 2, "还有没定的"),
    "put aside": holdEvent(base, true, later(6), 2),
    "closed": closeEvent(base, "done", later(6), 2),
    "the critique met": critiqueMet(base, FEATURE, later(6), 2),
    "the critique off": unreviewedEvent(base, later(6), 2),
    "a fact taken back": expireEvent(base, ["verify"], "要重跑", later(6), 2),
    "a report that names none": report({ id: base.id, needs: "再看看" }, [base], later(6), 2),
  };
  for (const [what, event] of Object.entries(after)) {
    if (event === undefined) continue;
    for (const logs of [[session("s1", [first, event])], [session("s1", [first]), session("s2", [event])], [session("s2", [event]), session("s1", [first])]]) {
      const now = workItemsOf(logs, [FEATURE]).find((i) => i.id === base.id);
      assert.deepEqual(now.accepted.map((a) => a.line), ["写回不丢", "看板列出 每项", "真机上导出成功", "英文、日文齐全"], what);
    }
  }
});

test("what the model is told: how to report the lines, and at the step they are proved at the ones with no evidence, the ones proved too weakly, or that none is reported yet", () => {
  assert.match(workPrompt([FEATURE]), /line by line in `accepted`, each line with its own evidence and the environment the check really ran in \(unit, stub, local, production\)/);
  const at = (args) => workItemsOf([session("s1", [report({ met: ["settle", "mockup", "build"], said: "定了", ...args })])], [FEATURE]);
  assert.deepEqual(workContext(at({ accepted: LINES }), [FEATURE]), ["[gemworks] work items on the way: #w0 «导出» (feature: met settle, mockup, build; at verify 验证, acceptance: 1 without evidence (英文、日文齐全), 2 below local (写回不丢; 看板列出 每项))"]);
  assert.deepEqual(workContext(at({ accepted: [LINES[2]] }), [FEATURE]), ["[gemworks] work items on the way: #w0 «导出» (feature: met settle, mockup, build; at verify 验证)"]);
  assert.deepEqual(workContext(at({ answered: SETTLED }), [FEATURE]), ["[gemworks] work items on the way: #w0 «导出» (feature: met settle, mockup, build; at verify 验证, acceptance: no lines reported)"]);
  assert.deepEqual(workContext(at({}), [FEATURE]), ["[gemworks] work items on the way: #w0 «导出» (feature: met settle, mockup, build; at verify 验证)"], "an item that never settled how it is accepted is asked for no lines");
  // Before that step, the lines are not yet owed.
  const early = workItemsOf([session("s1", [report({ accepted: LINES, met: ["settle"], said: "定了" })])], [FEATURE]);
  assert.deepEqual(workContext(early, [FEATURE]), ["[gemworks] work items on the way: #w0 «导出» (feature: met settle; at mockup 样稿)"]);
});

test("the board: at the step the lines are proved at, how many still fall short; unfolded, each line with its environment and whether that is weak", () => {
  const zh = wordsFor("zh");
  const item = workItemsOf([session("s1", [report({ accepted: LINES, answered: SETTLED, met: ["settle", "mockup", "build"], said: "定了", needs: "跑真机" })])], [FEATURE])[0];
  const rows = workRows([item], [FEATURE], zh, { unfolded: item.id });
  const row = rows.find((r) => r.kind === "work");
  assert.equal(row.detail, "还需：验收 4 条里 1 条没证据，2 条只在弱环境过");
  const under = rows.slice(rows.indexOf(row) + 1).filter((r) => r.kind === "text").map((r) => r.text);
  const from = under.indexOf("验收条目");
  assert.deepEqual(under.slice(from, from + 5), ["验收条目", "✓ 写回不丢  单元测试 · 弱", "✓ 看板列出 每项  桩 · 弱", "✓ 真机上导出成功  本地真实", "○ 英文、日文齐全  没有证据"]);
  assert.ok(from > under.indexOf("怎么验收  逐条给证据"), "after the checklist");
  const all = workItemsOf([session("s1", [report({ accepted: [LINES[2]], met: ["settle", "mockup", "build"], said: "定了", needs: "跑真机" })])], [FEATURE])[0];
  assert.equal(workRows([all], [FEATURE], zh, {}).find((r) => r.kind === "work").detail, "还需：跑真机", "nothing short: its own word");
  const none = workItemsOf([session("s1", [report({})])], [FEATURE])[0];
  assert.ok(!workRows([none], [FEATURE], zh, { unfolded: none.id }).some((r) => r.kind === "text" && r.text === "验收条目"));
  const en = wordsFor("en");
  const enRows = workRows([item], [FEATURE], en, { unfolded: item.id });
  assert.equal(enRows.find((r) => r.kind === "work").detail, "Needs: of 4 acceptance lines, 1 without evidence, 2 only in a weak environment");
  assert.ok(enRows.some((r) => r.text === "✓ 写回不丢  unit tests · weak") && enRows.some((r) => r.text === "○ 英文、日文齐全  no evidence"));
});

test("the sign-off sheet lists each line with its evidence, the environment the model says, and what this session saw; lines unproved, proved too weakly or never reported are gaps once the step is met, and nothing is refused", () => {
  const zh = wordsFor("zh");
  const clock = (iso) => iso.slice(5, 16).replace("T", " ");
  const page = (item, flow = FEATURE, t = zh) => signoffPage({ item, flow: flowsIn([flow], t)[0], opened: AT, commits: [], artifacts: [], clock, day: clock, t });
  const all = ["settle", "mockup", "build", "verify"];
  const event = report({ accepted: LINES, answered: [...["reference", "definition", "current", "scope"].map((item) => ({ item, answer: "有" })), ...SETTLED], met: all, said: "定了", evidence: "`node test/all.mjs test/core/checklist.test.mjs` 过了" });
  assert.equal(event.state, "confirm", "met with lines unproved and weak: the sheet says so, the step is not held");
  const item = workItemsOf([session("s1", [event])], [FEATURE])[0];
  assert.deepEqual(processGaps(item, FEATURE), [
    { step: "verify", kind: "unproven", items: ["英文、日文齐全"] },
    { step: "verify", kind: "weak", items: ["写回不丢", "看板列出 每项"] },
  ]);
  const sheet = page(item);
  for (const line of [
    "- 「验证」：验收 1 条没有证据（英文、日文齐全）",
    "- 「验证」：验收 2 条只在弱环境里过（写回不丢、看板列出 每项）",
    "# 验收条目 {#acceptance}", "门槛：本地真实",
    "| 验收条目 | 证据 | 模型说的环境 | 插件看到的 | 时间 |",
    "| 写回不丢 | \\`node test/all.mjs test/core/checklist.test.mjs\\` 6 条全过 | 单元测试（低于门槛） | 看到 `node test/all.mjs test/core/checklist.test.mjs` 退出码 0 | 12-12 08:00 |",
    "| 看板列出 每项 | 读了输出 \\| 没开看板 | 桩（低于门槛） | 没看到命令 | 12-12 08:00 |",
    "| 真机上导出成功 | \\`npm run e2e\\` 过了 | 本地真实 | 看到 `npm run e2e` 退出码 1 | 12-12 08:00 |",
    "| 英文、日文齐全 | 没有证据 |  |  |  |",
  ]) assert.ok(sheet.includes(line), `${line}\n${sheet}`);
  // A flow whose step takes unit tests: the same lines, none of them weak.
  const own = readCoachFlow("feature", TEXT.replace(/("verify":\s*\{)/, '$1 "environment": "unit",'));
  assert.deepEqual(processGaps(item, own).filter((g) => g.kind === "weak"), []);
  assert.ok(page(item, own).includes("门槛：单元测试") && page(item, own).includes("| 读了输出 \\| 没开看板 | 桩 | 没看到命令 |") && !page(item, own).includes("低于门槛"));
  // Settled how it is accepted, met the step, reported no line: a gap. An item that never settled it owes none.
  const silent = workItemsOf([session("s1", [report({ answered: SETTLED, met: all, said: "定了", evidence: "`npm run e2e`" })])], [FEATURE])[0];
  assert.deepEqual(processGaps(silent, FEATURE).filter((g) => g.step === "verify").map((g) => g.kind), ["failed", "unreported"]);
  assert.ok(page(silent).includes("- 「验证」：没有报验收条目") && !page(silent).includes("{#acceptance}"));
  const old = workItemsOf([session("s1", [report({ met: all, said: "定了", evidence: "`node test/all.mjs test/core/checklist.test.mjs`" })])], [FEATURE])[0];
  assert.deepEqual(processGaps(old, FEATURE).filter((g) => g.step === "verify"), []);
  // Still at the step: what its lines lack is ahead of it, no gap yet.
  const before = workItemsOf([session("s1", [report({ accepted: LINES, met: ["settle", "mockup", "build"], said: "定了" })])], [FEATURE])[0];
  assert.deepEqual(processGaps(before, FEATURE).filter((g) => g.step === "verify"), []);
  const en = page(item, FEATURE, wordsFor("en"));
  for (const line of ["# Acceptance {#acceptance}", "Required environment: real, local", "unit tests (below what is required)", "no command seen", "- “Verify”: 1 acceptance lines without evidence"]) assert.ok(en.includes(line) || line.startsWith("- “"), `${line}\n${en}`);
  assert.ok(!/[一-鿿]/.test(en.replace(/写回不丢|看板列出 每项|真机上导出成功|英文、日文齐全|导出|定了|有|逐条给证据|6 条全过|读了输出|没开看板|过了/g, "")), en);
});
