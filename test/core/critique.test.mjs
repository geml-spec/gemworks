// The expert critique (src/core/critique.ts): the docs flow's critique step, when it is due, what the model is told to
// run, the findings tool's arguments checked into a session event, the record keeping the newest critique of an item,
// and the sign-off sheet listing the findings for the person to triage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "@geml/geml";
import { critiqueBrief, critiqueDue, critiqueMet, critiqueStep, findingsOf, FINDINGS_TOOL, pendingTriage, picksOf, readFindings, recommended, triageEvents } from "../../dist/core/critique.js";
import { lensesFor, parseLenses } from "../../dist/core/lenses.js";
import { parseLog, formatLog, summarize } from "../../dist/core/session-log.js";
import { signoffPage } from "../../dist/core/signoff-page.js";
import { readCoachFlow, workItemsOf } from "../../dist/core/work.js";
import { flowsIn, triageRows, workRows } from "../../dist/shell/coach.js";
import { wordsFor } from "../../dist/shell/text.js";
import { SHIPPED_LENSES } from "../../dist/store/lenses.js";

const AT = "2026-11-28T09:00:00.000Z";
const flowOf = (name) => readCoachFlow(name, readFileSync(new URL(`../../flows/starter/${name}.geml`, import.meta.url), "utf8"));
const DOCS = flowOf("docs");
const met = (step) => ({ step, at: AT, turn: 1 });
const item = (over = {}) => ({ id: "d1", flow: "docs", title: "README 改写", state: "confirm", needs: "", goal: "让陌生人读懂 gemworks", status: "open", at: AT, session: "s1", met: [met("kind"), met("write"), met("tryout")], next: "", ...over });

test("the docs flow's critique step is a background step after 照着做一遍, judged by fact; the other shipped flows have none yet", () => {
  const step = critiqueStep(DOCS);
  assert.deepEqual([step?.id, step?.title, step?.judge, step?.background], ["critique", "会审", "fact", true]);
  assert.deepEqual(DOCS.states.map((s) => s.id), ["kind", "write", "tryout", "critique", "confirm", "done"]);
  for (const name of ["feature", "design", "research", "bugfix"]) assert.equal(critiqueStep(flowOf(name)), undefined, name);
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
  assert.ok(page.includes("# 会审 {#critique}"));
  assert.ok(page.includes("| 必须改 | 隐私 \\| 承诺（README.zh.md:99） | 默认开；怎么改：改写 | 事实与上手路径 · 目标读者 | 待你挑 |"), page);
  assert.ok(signoffPage({ ...base, findings: [] }).includes("各视角没挑出站得住的问题。"));
  assert.ok(!signoffPage(base).includes("{#critique}"), "not handed back yet: no section");
  const en = signoffPage({ ...base, flow: flowsIn([DOCS], wordsFor("en"))[0], t: wordsFor("en"), findings });
  assert.deepEqual((parse(en).diagnostics ?? []).filter((d) => d.severity === "error"), []);
  assert.ok(en.includes("# Critique {#critique}") && en.includes("| Must |") && en.includes("To triage"));
});

// Step 3: the person's word on each finding — taken (a work item made of it), declined, later (one put aside) — and the
// critique step met by gemworks once every finding has it; a made item re-checked by the lenses that raised it.
const F = (id, severity, extra = {}) => ({ id, severity, title: `问题 ${id}`, why: `因为 ${id}`, lenses: ["目标读者"], ...extra });
const CRITIQUE = { t: "findings", turn: 3, at: "2026-11-28T10:00:00.000Z", item: "d1", findings: [F("f1", "must", { fix: "改开头" }), F("f2", "should"), F("f3", "taste")] };
const ids = (n) => `c${n}`;

test("recommended: what must or should change is taken, a matter of taste left for later", () => {
  assert.deepEqual(["must", "should", "taste"].map((severity) => recommended({ severity })), ["take", "take", "later"]);
});

test("the person's word: a taken finding is a work item on the item's flow, a later one put aside, a declined one none; all triaged, the critique is met", () => {
  const done = item({ status: "done", state: "done", met: [...item().met, met("confirm")] });
  const some = triageEvents(done, DOCS, CRITIQUE, [{ finding: "f1", verdict: "take" }, { finding: "f9", verdict: "take" }], new Map(), AT, 5, ids);
  assert.deepEqual(some.map((e) => e.t), ["triage", "item"], "f9 is no finding of it; f2 and f3 still wait, so the step is not met");
  assert.deepEqual(some[0], { t: "triage", turn: 5, at: AT, item: "d1", critique: CRITIQUE.at, picks: [{ finding: "f1", verdict: "take", child: "c0" }] });
  assert.deepEqual(some[1], { t: "item", turn: 5, at: AT, id: "c0", flow: "docs", title: "问题 f1", state: "kind", needs: "", goal: "改开头", status: "open", met: [], next: "改开头", parent: "d1", finding: "f1" });
  const before = new Map([["f1", { finding: "f1", verdict: "take", child: "c0" }]]);
  const rest = triageEvents(done, DOCS, CRITIQUE, [{ finding: "f1", verdict: "decline" }, { finding: "f2", verdict: "decline" }, { finding: "f3", verdict: "later" }], before, AT, 6, ids);
  assert.deepEqual(rest[0].picks, [{ finding: "f2", verdict: "decline" }, { finding: "f3", verdict: "later", child: "c0" }], "f1 had the person's word already: it stands");
  assert.equal(rest[1].status, "held", "later: put aside");
  const metNow = rest[2];
  assert.deepEqual([metNow.t, metNow.id, metNow.status, metNow.state], ["item", "d1", "done", "done"]);
  assert.ok(metNow.met.some((m) => m.step === "critique"));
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
  assert.equal(whole.text, "会审挑出 3 条");
  assert.deepEqual(whole.counts.map((c) => `${c.word} ${c.n}`), ["必须改 1", "建议改 1", "品味之争 1"]);
  assert.deepEqual(whole.actions.map((a) => a.label), ["收起 ▴"]);
  assert.deepEqual(whole.groups.map((g) => [g.text, g.open, g.findings.length]), [["必须改 · 1", true, 1], ["建议改 · 1", true, 1], ["品味之争 · 1", true, 1]], "by default every finding is listed");
  const [folded] = triageRows(waiting, zh, { folded: ["d1"], groupsFolded: [], choices: {} });
  assert.deepEqual([folded.groups, folded.confirm], [[], undefined], "folded: the line alone");
  assert.deepEqual(folded.actions.map((a) => a.label), ["逐条看 ▾", "全按推荐"]);
  assert.deepEqual(folded.actions[1].action.picks, [{ finding: "f1", verdict: "take" }, { finding: "f2", verdict: "take" }, { finding: "f3", verdict: "later" }]);
  const view = { folded: [], groupsFolded: ["d1:should"], choices: { "d1:f1": "decline" } };
  const [block] = triageRows(waiting, zh, view);
  assert.deepEqual(block.groups.map((g) => [g.open, g.findings.length]), [[true, 1], [false, 0], [true, 1]], "建议改 folded: its heading alone");
  const findings = block.groups.flatMap((g) => g.findings);
  assert.equal(new Set(findings.map((f) => f.lensWidth)).size, 1, "one lenses column");
  assert.equal(new Set(findings.flatMap((f) => f.options.map((o) => o.width))).size, 1, "three cells of one width");
  assert.deepEqual(findings[0].options.map((o) => [o.press.label, o.on]), [["收", false], ["不收", true], ["以后", false]], "the person's word over the recommended");
  assert.deepEqual(findings[1].options.map((o) => o.on), [false, false, true], "none chosen: the recommended");
  assert.equal(findings[0].title, "问题 f1", "the title whole: the surface wraps it, never cuts it");
  assert.equal(findings[0].detail, undefined, "its why and fix closed until pressed");
  assert.deepEqual(findings[0].toggle.action, { op: "triage-detail", item: "d1", finding: "f1", open: true });
  const opened = triageRows(waiting, zh, { ...view, details: ["d1:f1"] })[0].groups[0].findings[0];
  assert.deepEqual(opened.detail, ["为什么：因为 f1", "怎么改：改开头"]);
  assert.equal(block.confirm.label, "确定：收 1 · 不收 1 · 以后 1");
  assert.deepEqual(block.confirm.action.picks, [{ finding: "f1", verdict: "decline" }, { finding: "f2", verdict: "take" }, { finding: "f3", verdict: "later" }]);
  const board = workRows([waiting.item], [DOCS], zh, { triage: [waiting] });
  assert.equal(board[0].text, "等你");
  assert.ok(board.some((r) => r.kind === "critique"));
  assert.deepEqual(workRows([waiting.item], [DOCS], zh, {}), [], "closed, nothing waiting: not listed");
});

test("the sheet says the person's word on each finding: taken or later with the item made of it, declined as theirs", () => {
  const zh = wordsFor("zh");
  const flow = flowsIn([DOCS], zh)[0];
  const base = { item: item(), flow, opened: AT, commits: [], artifacts: [], clock: (x) => x, day: (x) => x, t: zh, findings: CRITIQUE.findings };
  const picks = new Map([["f1", { finding: "f1", verdict: "take", child: "c0" }], ["f2", { finding: "f2", verdict: "decline" }], ["f3", { finding: "f3", verdict: "later", child: "c1" }]]);
  const page = signoffPage({ ...base, picks });
  for (const word of ["| 收 → #c0 |", "| 不收（你放过的） |", "| 以后 → #c1 |"]) assert.ok(page.includes(word), word);
  assert.deepEqual((parse(page).diagnostics ?? []).filter((d) => d.severity === "error"), []);
});
