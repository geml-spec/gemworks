// The expert critique (src/core/critique.ts): the docs flow's critique step, when it is due, what the model is told to
// run, the findings tool's arguments checked into a session event, the record keeping the newest critique of an item,
// and the sign-off sheet listing the findings for the person to triage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "@geml/geml";
import { critiqueAgentItem, critiqueBrief, critiqueDue, critiqueMet, critiqueStep, CRITIQUE_DAILY, findingsOf, FINDINGS_TOOL, lensesForSize, pendingTriage, picksOf, readFindings, recommended, spendByDay, spendOf, spentSince, triageEvents, unreviewedEvent } from "../../dist/core/critique.js";
import { processGaps } from "../../dist/core/audit.js";
import { backgroundOwed, workEvents } from "../../dist/core/work.js";
import { localDay, spendRows } from "../../dist/shell/board.js";
import { settingsFrom, withSetting } from "../../dist/hosts/claude-code/settings.js";
import { lensesFor, parseLenses } from "../../dist/core/lenses.js";
import { parseLog, formatLog, summarize } from "../../dist/core/session-log.js";
import { signoffPage } from "../../dist/core/signoff-page.js";
import { readCoachFlow, workItemsOf } from "../../dist/core/work.js";
import { flowsIn, triageRows, workRows } from "../../dist/shell/coach.js";
import { wordsFor } from "../../dist/shell/text.js";
import { SHIPPED_LENSES } from "../../dist/store/lenses.js";

const AT = "2026-11-29T09:00:00.000Z";
const flowOf = (name) => readCoachFlow(name, readFileSync(new URL(`../../flows/starter/${name}.geml`, import.meta.url), "utf8"));
const DOCS = flowOf("docs");
const met = (step) => ({ step, at: AT, turn: 1 });
const item = (over = {}) => ({ id: "d1", flow: "docs", title: "README 改写", state: "confirm", needs: "", goal: "让陌生人读懂 gemworks", status: "open", at: AT, session: "s1", met: [met("kind"), met("write"), met("tryout")], next: "", ...over });

test("the critique is a background step, judged by fact, before the person's say in 文档, 新功能, 新设计 and 调研选型; the other flows have none", () => {
  const step = critiqueStep(DOCS);
  assert.deepEqual([step?.id, step?.title, step?.judge, step?.background, step?.since], ["critique", "评论", "fact", true, "2026-11-29"]);
  const order = (name) => flowOf(name).states.map((s) => s.id);
  assert.deepEqual(order("docs"), ["kind", "write", "tryout", "critique", "confirm", "done"]);
  assert.deepEqual(order("feature"), ["settle", "mockup", "build", "verify", "critique", "confirm", "done"]);
  assert.deepEqual(order("design"), ["discuss", "settle", "mockup", "critique", "approve", "done"]);
  assert.deepEqual(order("research"), ["goal", "options", "probe", "critique", "decide", "record", "done"]);
  for (const name of ["feature", "design", "research"]) assert.deepEqual([critiqueStep(flowOf(name))?.background, critiqueStep(flowOf(name))?.since], [true, "2026-12-01"], name);
  for (const name of ["bugfix", "optimize", "incident", "review", "refactor", "analysis"]) assert.equal(critiqueStep(flowOf(name)), undefined, name);
  // Each of the three has lenses of its own in the shipped catalog, most important first.
  const lenses = parseLenses(readFileSync(SHIPPED_LENSES, "utf8"), "bundled");
  assert.deepEqual(["feature", "design", "research"].map((f) => lensesFor(lenses, f).map((l) => l.name)), [["意图一致", "安全", "交互"], ["意图一致", "交互与视觉", "可访问性"], ["论证漏洞", "来源可不可靠"]]);
});

test("a flow that gained its critique on a day owes it only from the items that reach it from that day on: nothing due, no gap, the sheet says why", () => {
  const FEATURE = flowOf("feature");
  const at = (day) => (step) => ({ step, at: `${day}T09:00:00.000Z`, turn: 1 });
  const before = item({ flow: "feature", status: "done", state: "done", met: ["mockup", "build", "verify", "confirm"].map(at("2026-11-30")) });
  assert.equal(critiqueDue(before, FEATURE, false), false, "past 验证 before the flow had the step: not critiqued");
  assert.deepEqual(processGaps(before, FEATURE).filter((g) => g.step === "critique"), [], "and owes nothing for it");
  const after = item({ flow: "feature", status: "done", state: "done", met: ["mockup", "build", "verify", "confirm"].map(at("2026-12-01")) });
  assert.equal(critiqueDue(after, FEATURE, false), true, "past 验证 since: due");
  assert.deepEqual(processGaps(after, FEATURE).filter((g) => g.step === "critique").map((g) => g.kind), ["pending"]);
  assert.equal(critiqueDue(item({ flow: "feature", met: [at("2026-11-30")("mockup")] }), FEATURE, false), false, "not there yet: not due, and owed once it gets there");
  assert.equal(backgroundOwed(item({ flow: "feature", met: [at("2026-11-30")("mockup")] }), FEATURE, critiqueStep(FEATURE)), true);
  const zh = wordsFor("zh");
  const sheet = signoffPage({ item: before, flow: flowsIn([FEATURE], zh)[0], opened: before.met[0].at, commits: [], artifacts: [], clock: (x) => x.slice(5, 16).replace("T", " "), day: (x) => x.slice(0, 16).replace("T", " "), t: zh, self: "验收单.geml" });
  assert.ok(sheet.includes("| 评论 | 事实 | 此步加入流程前已通过 |"), "the step's row says why it is not owed");
  assert.ok(!sheet.includes("「评论」"), "no gap for it");
});

test("the critique is due once the step before it is met and its findings are not back; never on an item put aside or dropped", () => {
  assert.equal(critiqueDue(item({ met: [] }), DOCS, false), false, "nothing to look at yet");
  assert.equal(critiqueDue(item({ met: [met("kind"), met("write")] }), DOCS, false), false, "written, not tried yet: the lenses would look at a draft");
  assert.equal(critiqueDue(item(), DOCS, false), true, "照着做一遍 met");
  assert.equal(critiqueDue(item(), DOCS, true), false, "handed back already");
  assert.equal(critiqueDue(item({ status: "done", met: [...item().met, met("confirm")] }), DOCS, false), true, "closed before it ran: it still runs");
  assert.equal(critiqueDue(item({ status: "held" }), DOCS, false), false);
  assert.equal(critiqueDue(item({ status: "dropped" }), DOCS, false), false);
  assert.equal(critiqueDue(item({ met: [...item().met, met("critique")] }), DOCS, false), false, "met already");
  assert.equal(critiqueDue(item({ flow: "bugfix" }), flowOf("bugfix"), false), false, "a flow with no critique step");
  assert.equal(critiqueDue(item({ parent: "d0", finding: "f1" }), DOCS, false), false, "a part of another item: its item is checked again, not the part on its own");
});

test("the brief: one read-only background subagent per lens, what each sees, the item's intent, and the tool to hand back with", () => {
  const lenses = lensesFor(parseLenses(readFileSync(SHIPPED_LENSES, "utf8"), "bundled"), "docs");
  const brief = critiqueBrief(item(), lenses);
  for (const part of ["#d1 «README 改写»", "background subagent per lens", "none may edit a file, run the app or install anything", "«让陌生人读懂 gemworks»", "`findings` tool once with item \"d1\"",
    "1. 目标读者 (sees only the finished work", "3. 事实与上手路径 (may also read the sources"]) assert.ok(brief.includes(part), part);
  assert.equal(FINDINGS_TOOL.name, "findings");
});

test("the findings tool: an item with a critique step, each finding with a severity, title, why and lenses; the rest left out and said", () => {
  const items = [item(), item({ id: "b1", flow: "bugfix" })];
  const flows = [DOCS, flowOf("bugfix")];
  const good = { severity: "must", title: "隐私承诺与代码不符", why: "judge.enabled 默认开", where: "README.zh.md:99", fix: "改写那句", lenses: ["事实与上手路径", "目标读者"] };
  const r = readFindings({ item: "#d1", findings: [good, { severity: "taste", title: "宿主", why: "翻译腔", lenses: ["文风遣词"] }, { severity: "big", title: "x", why: "y", lenses: ["a"] }] }, items, flows, AT, 4);
  assert.deepEqual(r.event, { t: "findings", turn: 4, at: AT, item: "d1", findings: [{ id: "f1", ...good }, { id: "f2", severity: "taste", title: "宿主", why: "翻译腔", lenses: ["文风遣词"] }] });
  assert.deepEqual(r.errors, ["finding 3 needs a severity, a title, why and its lenses"]);
  assert.deepEqual(readFindings({ item: "zz", findings: [] }, items, flows, AT, 4).errors, ["no work item zz"]);
  assert.deepEqual(readFindings({ item: "b1", findings: [] }, items, flows, AT, 4).errors, ["#b1's flow (bugfix) has no critique step"]);
  assert.deepEqual(readFindings({ item: "d1", findings: [] }, items, flows, AT, 4).event?.findings, [], "nothing that holds is a critique too");
});

test("the record keeps a session's newest critique of each item; across sessions the newest wins; a malformed event is no event", () => {
  const head = { t: "session", at: AT, id: "s1", host: "claude-code" };
  const first = { t: "findings", turn: 2, at: "2026-11-28T09:00:00.000Z", item: "d1", findings: [{ id: "f1", severity: "must", title: "a", why: "b", lenses: ["x"] }] };
  const second = { ...first, at: "2026-11-28T10:00:00.000Z", findings: [] };
  const events = parseLog(formatLog([head, first, second, { t: "findings", turn: 3, at: AT, item: "d1", findings: [{ id: "f1", severity: "huge" }] }]));
  assert.equal(events.filter((e) => e.t === "findings").length, 2, "the malformed one is left out");
  const s = summarize(events);
  assert.deepEqual(s.findings, [second]);
  const other = { ...summarize([{ ...head, id: "s2" }, { ...first, at: "2026-11-28T11:00:00.000Z" }]) };
  assert.equal(findingsOf([s, other], "d1").at, "2026-11-28T11:00:00.000Z");
  assert.equal(findingsOf([s], "nope"), undefined);
});

test("the sign-off sheet lists the critique's findings to triage — or says the lenses found nothing — and parses", () => {
  const zh = wordsFor("zh");
  const flow = flowsIn([DOCS], zh)[0];
  const clock = (iso) => iso.slice(5, 16).replace("T", " "), day = (iso) => iso.slice(0, 16).replace("T", " ");
  const base = { item: item(), flow, opened: AT, commits: [], artifacts: [], clock, day, t: zh };
  const findings = [{ id: "f1", severity: "must", title: "隐私 | 承诺", why: "默认开。", where: "README.zh.md:99", fix: "改写", lenses: ["事实与上手路径", "目标读者"] }];
  const page = signoffPage({ ...base, findings });
  assert.deepEqual((parse(page).diagnostics ?? []).filter((d) => d.severity === "error"), []);
  assert.ok(page.includes("# 评论 {#critique}"));
  assert.ok(page.includes("| 必须改 | 隐私 \\| 承诺（README.zh.md:99） | 默认开；怎么改：改写 | 事实与上手路径 · 目标读者 | 待处理 |"), page);
  assert.ok(signoffPage({ ...base, findings: [] }).includes("各视角未发现成立的问题。"));
  assert.ok(!signoffPage(base).includes("{#critique}"), "not handed back yet: no section");
  const en = signoffPage({ ...base, flow: flowsIn([DOCS], wordsFor("en"))[0], t: wordsFor("en"), findings });
  assert.deepEqual((parse(en).diagnostics ?? []).filter((d) => d.severity === "error"), []);
  assert.ok(en.includes("# Critique {#critique}") && en.includes("| Must |") && en.includes("| Pending |"));
});

// Step 3: the person's word on each finding — taken (a work item made of it), declined, later (one put aside) — and the
// critique step met by gemworks once every finding has it; a made item re-checked by the lenses that raised it.
const F = (id, severity, extra = {}) => ({ id, severity, title: `问题 ${id}`, why: `因为 ${id}`, lenses: ["目标读者"], ...extra });
const CRITIQUE = { t: "findings", turn: 3, at: "2026-11-28T10:00:00.000Z", item: "d1", findings: [F("f1", "must", { fix: "改开头" }), F("f2", "should"), F("f3", "taste")] };
const ids = (n) => `c${n}`;

test("recommended: what must or should change is taken, a matter of taste left for later", () => {
  assert.deepEqual(["must", "should", "taste"].map((severity) => recommended({ severity })), ["take", "take", "later"]);
});

test("the person's word: a taken finding is a part of the item, a later one a part put aside, a declined one none; all triaged, the critique is met and, one taken, the item goes back to its work", () => {
  const done = item({ status: "done", state: "done", met: [...item().met, met("confirm")] });
  const some = triageEvents(done, DOCS, CRITIQUE, [{ finding: "f1", verdict: "take" }, { finding: "f9", verdict: "take" }], new Map(), AT, 5, ids);
  assert.deepEqual(some.map((e) => e.t), ["triage", "item"], "f9 is no finding of it; f2 and f3 still wait, so the step is not met");
  assert.deepEqual(some[0], { t: "triage", turn: 5, at: AT, item: "d1", critique: CRITIQUE.at, picks: [{ finding: "f1", verdict: "take", child: "c0" }] });
  assert.deepEqual(some[1], { t: "item", turn: 5, at: AT, id: "c0", flow: "docs", title: "问题 f1", state: "kind", needs: "", goal: "改开头", status: "open", met: [], next: "改开头", parent: "d1", finding: "f1" });
  const before = new Map([["f1", { finding: "f1", verdict: "take", child: "c0" }]]);
  const rest = triageEvents(done, DOCS, CRITIQUE, [{ finding: "f1", verdict: "decline" }, { finding: "f2", verdict: "decline" }, { finding: "f3", verdict: "later" }], before, AT, 6, ids);
  assert.deepEqual(rest[0].picks, [{ finding: "f2", verdict: "decline" }, { finding: "f3", verdict: "later", child: "c0" }], "f1 had the person's word already: it stands");
  assert.equal(rest[1].status, "held", "later: put aside");
  // f1 was taken: the item is taken up again at the step 验收 goes back to (改完再回到验收), its critique not run again.
  const metNow = rest[2];
  assert.deepEqual([metNow.t, metNow.id, metNow.status, metNow.state], ["item", "d1", "open", "write"]);
  assert.deepEqual(metNow.met.map((m) => m.step), ["kind", "critique"]);
  // None taken: closed it was, closed it stays.
  const kept = triageEvents(done, DOCS, CRITIQUE, ["f1", "f2", "f3"].map((finding) => ({ finding, verdict: finding === "f3" ? "later" : "decline" })), new Map(), AT, 6, ids).at(-1);
  assert.deepEqual([kept.status, kept.state], ["done", "done"]);
  assert.ok(kept.met.some((m) => m.step === "critique"));
  assert.deepEqual(triageEvents(done, DOCS, CRITIQUE, [], new Map(), AT, 6, ids), []);
});

test("the critique met by gemworks: an item on its way stays where it stands; one met already is left as it is", () => {
  const open = item({ met: [met("kind"), met("write"), met("tryout")] });
  const e = critiqueMet(open, DOCS, AT, 7);
  assert.deepEqual([e.state, e.status], ["confirm", "open"]);
  assert.equal(critiqueMet({ ...open, met: [...open.met, met("critique")] }, DOCS, AT, 7), undefined);
});

test("what waits on the person: the newest critique's findings with no word yet, across sessions; a newer critique starts untriaged", () => {
  const head = (id) => ({ t: "session", at: AT, id, host: "claude-code" });
  const s1 = summarize([head("s1"), CRITIQUE]);
  const s2 = summarize([head("s2"), { t: "triage", turn: 1, at: "2026-11-28T11:00:00.000Z", item: "d1", critique: CRITIQUE.at, picks: [{ finding: "f1", verdict: "decline" }] }]);
  assert.deepEqual([...picksOf([s1, s2], "d1", CRITIQUE.at).keys()], ["f1"]);
  const waiting = pendingTriage([s1, s2], [item()]);
  assert.deepEqual(waiting.map((x) => [x.item.id, x.left.map((f) => f.id)]), [["d1", ["f2", "f3"]]]);
  const again = summarize([head("s3"), { ...CRITIQUE, at: "2026-11-28T12:00:00.000Z" }]);
  assert.deepEqual(pendingTriage([s1, s2, again], [item()])[0].left.map((f) => f.id), ["f1", "f2", "f3"]);
  assert.deepEqual(pendingTriage([s1], [item({ status: "dropped" })]), [], "given up: nothing to triage");
});

test("an item made from a finding keeps what it was made from, whatever order the logs are read in", () => {
  const made = { t: "item", turn: 1, at: "2026-11-28T10:00:00.000Z", id: "c0", flow: "docs", title: "x", state: "kind", needs: "", goal: "", status: "open", met: [], parent: "d1", finding: "f1" };
  const later = { ...made, at: "2026-11-28T11:00:00.000Z", parent: undefined, finding: undefined, state: "write" };
  delete later.parent; delete later.finding;
  const a = { id: "a", items: [made] }, b = { id: "b", items: [later] };
  for (const order of [[a, b], [b, a]]) {
    const [c] = workItemsOf(order, [DOCS]);
    assert.deepEqual([c.state, c.parent, c.finding], ["write", "d1", "f1"]);
  }
});

test("the re-check: a made item's brief names the finding, and its lenses look first at whether it is gone", () => {
  const lenses = lensesFor(parseLenses(readFileSync(SHIPPED_LENSES, "utf8"), "bundled"), "docs").filter((l) => l.name === "目标读者");
  const brief = critiqueBrief(item({ id: "c0", parent: "d1", finding: "f1" }), lenses, { parent: "d1", finding: CRITIQUE.findings[0] });
  assert.ok(brief.includes("made from a finding of #d1's critique: «问题 f1»"), brief);
  assert.ok(brief.includes("whether that finding is gone"));
});

test("on the board, as sketch A, one block under the item, listed whole unless folded: its line, a heading per severity, each finding in columns of one width, 确定 with the words chosen", () => {
  const zh = wordsFor("zh");
  const waiting = { item: item({ status: "done" }), critique: CRITIQUE, picks: new Map(), left: CRITIQUE.findings };
  const [whole, ...more] = triageRows(waiting, zh);
  assert.deepEqual(more, [], "one row: the block");
  assert.equal(whole.kind, "critique");
  assert.equal(whole.text, "评论提出 3 条");
  assert.deepEqual(whole.counts.map((c) => `${c.word} ${c.n}`), ["必须改 1", "建议改 1", "品味之争 1"]);
  assert.deepEqual(whole.actions.map((a) => a.label), ["收起 ▴"]);
  assert.deepEqual(whole.groups.map((g) => [g.text, g.open, g.findings.length]), [["必须改 · 1", true, 1], ["建议改 · 1", true, 1], ["品味之争 · 1", true, 1]], "by default every finding is listed");
  const [folded] = triageRows(waiting, zh, { folded: ["d1"], groupsFolded: [], choices: {} });
  assert.deepEqual([folded.groups, folded.confirm], [[], undefined], "folded: the line alone");
  assert.deepEqual(folded.actions.map((a) => a.label), ["逐条查看 ▾", "全部采用推荐"]);
  assert.deepEqual(folded.actions[1].action.picks, [{ finding: "f1", verdict: "take" }, { finding: "f2", verdict: "take" }, { finding: "f3", verdict: "later" }]);
  const view = { folded: [], groupsFolded: ["d1:should"], choices: { "d1:f1": "decline" } };
  const [block] = triageRows(waiting, zh, view);
  assert.deepEqual(block.groups.map((g) => [g.open, g.findings.length]), [[true, 1], [false, 0], [true, 1]], "建议改 folded: its heading alone");
  const findings = block.groups.flatMap((g) => g.findings);
  assert.equal(new Set(findings.map((f) => f.lensWidth)).size, 1, "one lenses column");
  assert.equal(new Set(findings.flatMap((f) => f.options.map((o) => o.width))).size, 1, "three cells of one width");
  assert.deepEqual(findings[0].options.map((o) => [o.press.label, o.on]), [["采纳", false], ["不采纳", true], ["以后", false], ["已改", false]], "the person's word over the recommended");
  assert.deepEqual(findings[1].options.map((o) => o.on), [false, false, true, false], "none chosen: the recommended");
  assert.equal(findings[0].title, "问题 f1", "the title whole: the surface wraps it, never cuts it");
  assert.equal(findings[0].detail, undefined, "its why and fix closed until pressed");
  assert.deepEqual(findings[0].toggle.action, { op: "triage-detail", item: "d1", finding: "f1", open: true });
  const opened = triageRows(waiting, zh, { ...view, details: ["d1:f1"] })[0].groups[0].findings[0];
  assert.deepEqual(opened.detail, ["为什么：因为 f1", "怎么改：改开头"]);
  assert.equal(block.confirm.label, "确定：采纳 1 · 不采纳 1 · 以后 1");
  assert.deepEqual(block.confirm.action.picks, [{ finding: "f1", verdict: "decline" }, { finding: "f2", verdict: "take" }, { finding: "f3", verdict: "later" }]);
  const board = workRows([waiting.item], [DOCS], zh, { triage: [waiting] });
  assert.equal(board[0].text, "待你处理");
  assert.ok(board.some((r) => r.kind === "critique"));
  assert.deepEqual(workRows([waiting.item], [DOCS], zh, {}), [], "closed, nothing waiting: not listed");
});

test("the sheet says the person's word on each finding: taken or later with the item made of it, declined as theirs", () => {
  const zh = wordsFor("zh");
  const flow = flowsIn([DOCS], zh)[0];
  const base = { item: item(), flow, opened: AT, commits: [], artifacts: [], clock: (x) => x, day: (x) => x, t: zh, findings: CRITIQUE.findings };
  const picks = new Map([["f1", { finding: "f1", verdict: "take", child: "c0" }], ["f2", { finding: "f2", verdict: "decline" }], ["f3", { finding: "f3", verdict: "later", child: "c1" }]]);
  const page = signoffPage({ ...base, picks });
  for (const word of ["| 采纳 → #c0 |", "| 不采纳（你的决定） |", "| 以后 → #c1 |"]) assert.ok(page.includes(word), word);
  assert.deepEqual((parse(page).diagnostics ?? []).filter((d) => d.severity === "error"), []);
});

// Step 4: the size the model measures sets how many lenses run; each critique subagent's cost is recorded and a
// project's critiques stop for the day at the limit; the background critique can be switched off; 已改 on a finding.

test("the brief sizes the critique: lenses from the top of the list, small one, medium two or three, large all; each subagent tagged by the item", () => {
  const lenses = lensesFor(parseLenses(readFileSync(SHIPPED_LENSES, "utf8"), "bundled"), "docs");
  const brief = critiqueBrief(item(), lenses);
  for (const part of ["small (at most 3 files and 200 lines changed, or a document of at most 1,500 characters) runs lens 1 only", "large (more than 15 files or 1,000 lines) runs all 3", "medium and runs the first 2–3", "its description starting `critique #d1`", "the size you measured"]) assert.ok(brief.includes(part), part);
  const recheck = critiqueBrief(item({ id: "c0", parent: "d1", finding: "f1" }), lenses, { parent: "d1", finding: CRITIQUE.findings[0] });
  assert.ok(recheck.includes("Run every lens below.") && !recheck.includes("runs lens 1 only"), "a re-check runs the lenses that raised it, whatever the size");
  assert.deepEqual([lensesForSize("small", 3), lensesForSize("medium", 3), lensesForSize("large", 3), lensesForSize("medium", 1)], [{ least: 1, most: 1 }, { least: 2, most: 3 }, { least: 3, most: 3 }, { least: 1, most: 1 }]);
  assert.deepEqual(["critique #d1 目标读者", "  Critique #0ab-1 x", "review #d1", "a critique #d1"].map(critiqueAgentItem), ["d1", "0ab-1", undefined, undefined]);
  assert.deepEqual(FINDINGS_TOOL.inputSchema.properties.size.enum, ["small", "medium", "large"]);
  const r = readFindings({ item: "d1", size: "small", findings: [] }, [item()], [DOCS], AT, 4);
  assert.equal(r.event.size, "small");
  assert.equal(readFindings({ item: "d1", size: "huge", findings: [] }, [item()], [DOCS], AT, 4).event.size, undefined, "a size it does not know is left out");
});

test("what a critique costs: tokens weighed by price, cache reads a tenth; summed from the person's day on, across sessions; by day for the tools tab", () => {
  assert.equal(spendOf({ input_tokens: 1000, output_tokens: 2000, cache_read_input_tokens: 50_000, cache_creation_input_tokens: 3000 }), 11_000);
  assert.equal(spendOf(null), 0);
  assert.equal(spendOf({ input_tokens: 10, output_tokens: null }), 10);
  assert.equal(CRITIQUE_DAILY, 1_000_000);
  const head = (id) => ({ t: "session", at: AT, id, host: "claude-code" });
  const spend = (at, tokens, item = "d1", agent = "a1") => ({ t: "spend", turn: 2, at, item, agent, tokens });
  const log = formatLog([head("s1"), spend("2026-11-27T10:00:00.000Z", 400_000), spend("2026-11-28T10:00:00.000Z", 300_000)]);
  const s1 = summarize(parseLog(log));
  const s2 = summarize(parseLog(formatLog([head("s2"), spend("2026-11-28T11:00:00.000Z", 250_000, "d2", "a2"), { t: "spend", turn: 1, at: AT, item: "x", agent: "y", tokens: "lots" }])));
  assert.equal(s1.spends.length, 2, "spend events survive the log");
  assert.equal(s2.spends.length, 1, "a malformed one is no event");
  assert.equal(spentSince([s1, s2], "2026-11-28T00:00:00.000Z"), 550_000);
  const byDay = spendByDay([s1, s2], (iso) => iso.slice(0, 10));
  assert.deepEqual(byDay, [{ day: "2026-11-28", tokens: 550_000, items: 2 }, { day: "2026-11-27", tokens: 400_000, items: 1 }]);
  const zh = wordsFor("zh");
  const rows = spendRows([s1, s2], zh, 80, "2026-11-28T12:00:00.000Z");
  // The days are the person's local ones; the tools tab lists today against the limit, then each earlier day.
  assert.deepEqual(rows.map((r) => r.text), ["评论花费", "今天 55 / 100 万 token", `${localDay("2026-11-27T10:00:00.000Z")}：40 万 token · 1 项`]);
  assert.equal(rows[1].tone, "normal");
  const past = spendRows([summarize([head("s3"), spend("2026-11-28T11:00:00.000Z", 1_200_000)])], zh, 80, "2026-11-28T12:00:00.000Z");
  assert.deepEqual(past.slice(1).map((r) => [r.text, r.tone]), [["今天 120 / 100 万 token", "warning"], ["今天的评论额度用完了，明天继续", "warning"]], "past the limit");
  assert.deepEqual(spendRows([s2].map(() => summarize([head("s4")])), zh, 80, AT), [], "none spent: nothing shown");
});

test("switched off: the item is recorded as not critiqued, which it keeps; no longer due, nothing owed, and its sheet says so", () => {
  const done = item({ status: "done", state: "done", met: [...item().met, met("confirm")] });
  assert.deepEqual(processGaps(done, DOCS).map((g) => g.kind), ["pending"], "closed with its critique not back");
  const e = unreviewedEvent(done, AT, 8);
  assert.deepEqual([e.t, e.id, e.state, e.status, e.unreviewed], ["item", "d1", "done", "done", true]);
  const later = { ...e, at: "2026-11-29T12:00:00.000Z", turn: 9 };
  delete later.unreviewed;
  for (const order of [[{ id: "a", items: [e] }, { id: "b", items: [later] }], [{ id: "b", items: [later] }, { id: "a", items: [e] }]]) {
    const [kept] = workItemsOf(order, [DOCS]);
    assert.equal(kept.unreviewed, true, "a later report keeps it");
    assert.equal(critiqueDue(kept, DOCS, false), false, "switched back on, it is not gone back over");
    assert.deepEqual(processGaps(kept, DOCS), [], "nothing owed");
  }
  const [kept] = workItemsOf([{ id: "a", items: [e] }], [DOCS]);
  const report = workEvents({ items: [{ id: "d1", title: "README 改写", flow: "docs", met: ["kind", "write", "tryout", "confirm"], status: "done" }] }, [DOCS], [kept], AT, 10, () => "n").events[0];
  assert.equal(report.unreviewed, true, "the work tool's report carries it");
  const zh = wordsFor("zh");
  const page = signoffPage({ item: kept, flow: flowsIn([DOCS], zh)[0], opened: AT, commits: [], artifacts: [], clock: (x) => x, day: (x) => x, t: zh });
  assert.ok(page.includes("后台评论已关闭，此项未评论。"), page);
  assert.ok(page.includes("| 评论已关闭，未评论 |"), page);
  assert.ok(page.includes("已完成：4 步都过了。"), "the critique switched off is not counted as a step owed");
  assert.deepEqual((parse(page).diagnostics ?? []).filter((d) => d.severity === "error"), []);
  const off = withSetting(settingsFrom({}), "critique.enabled", false);
  assert.deepEqual([settingsFrom({}).critique.enabled, off.critique.enabled, settingsFrom(off).critique.enabled], [true, false, false]);
});

test("已改: a finding fixed already makes no work item; the sheet says so; the board offers it in a fourth cell, never recommends it", () => {
  const done = item({ status: "done", state: "done", met: [...item().met, met("confirm")] });
  const events = triageEvents(done, DOCS, CRITIQUE, [{ finding: "f1", verdict: "fixed" }, { finding: "f2", verdict: "fixed" }, { finding: "f3", verdict: "decline" }], new Map(), AT, 5, ids);
  assert.deepEqual(events.map((e) => e.t), ["triage", "item"], "no child; every finding triaged, the critique met");
  assert.deepEqual(events[0].picks, [{ finding: "f1", verdict: "fixed" }, { finding: "f2", verdict: "fixed" }, { finding: "f3", verdict: "decline" }]);
  assert.ok(events[1].met.some((m) => m.step === "critique"));
  assert.equal(summarize([{ t: "session", at: AT, id: "s1", host: "claude-code" }, events[0]]).triages.length, 1, "the fixed verdict survives the record");
  const zh = wordsFor("zh");
  const page = signoffPage({ item: done, flow: flowsIn([DOCS], zh)[0], opened: AT, commits: [], artifacts: [], clock: (x) => x, day: (x) => x, t: zh, findings: CRITIQUE.findings, picks: new Map([["f1", { finding: "f1", verdict: "fixed" }]]), size: "medium" });
  assert.ok(page.includes("| 已改 |") && page.includes("大小：中档。"), page);
  const [block] = triageRows({ item: done, critique: { ...CRITIQUE, size: "small" }, picks: new Map(), left: CRITIQUE.findings }, zh, { folded: [], groupsFolded: [], choices: { "d1:f2": "fixed" } });
  assert.equal(block.text, "评论提出 3 条 · 小档");
  assert.equal(block.confirm.label, "确定：采纳 1 · 以后 1 · 已改 1");
  assert.deepEqual(["en", "ja"].map((l) => wordsFor(l)("已改")), ["Fixed", "修正済み"]);
});
