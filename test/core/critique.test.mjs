// The expert critique (src/core/critique.ts): the docs flow's critique step, when it is due, what the model is told to
// run, the findings tool's arguments checked into a session event, the record keeping the newest critique of an item,
// and the sign-off sheet listing the findings for the person to triage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "@geml/geml";
import { critiqueBrief, critiqueDue, critiqueStep, findingsOf, FINDINGS_TOOL, readFindings } from "../../dist/core/critique.js";
import { lensesFor, parseLenses } from "../../dist/core/lenses.js";
import { parseLog, formatLog, summarize } from "../../dist/core/session-log.js";
import { signoffPage } from "../../dist/core/signoff-page.js";
import { readCoachFlow } from "../../dist/core/work.js";
import { flowsIn } from "../../dist/shell/coach.js";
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

test("the critique is due once the work has results and its findings are not back; never on an item put aside or dropped", () => {
  assert.equal(critiqueDue(item({ met: [] }), DOCS, false), false, "nothing to look at yet");
  assert.equal(critiqueDue(item({ met: [met("kind")] }), DOCS, false), true);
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
