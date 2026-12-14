// A step with several ways back (src/core/work.ts waysBack, pressEvent): the person says how far back it goes — a
// button for each way, named as the flow names it, and a press that takes the item to the step that way leads to.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { itemProgress, pressEvent, readCoachFlow, waysBack, workItemsOf } from "../../dist/core/work.js";
import { summarize } from "../../dist/core/session-log.js";
import { coachBand, flowsIn, workRows } from "../../dist/shell/coach.js";
import { wordsFor } from "../../dist/shell/text.js";

const shipped = (name) => readCoachFlow(name, readFileSync(new URL(`../../flows/starter/${name}.geml`, import.meta.url), "utf8"));
const FEATURE = shipped("feature"), DESIGN = shipped("design"), BUGFIX = shipped("bugfix");
// After the day 定稿 came into the flows, so every item here owes it.
const AT = "2026-12-20T08:00:00.000Z";
const met = (...steps) => steps.map((step) => ({ step, at: AT, turn: 1 }));
const item = (flow, steps, state) => ({ id: "a1", flow, title: "导出", state, needs: "", goal: "", next: "", status: "open", met: met(...steps), session: "s1", at: AT });

test("the ways back a step offers: two named ones in the feature and design flows, none to choose between where a step has one or none", () => {
  assert.deepEqual(waysBack(DESIGN, "approve").map((e) => [e.to, e.label]), [["mockup", "你要改"], ["settle", "方向不对"]]);
  assert.deepEqual(waysBack(FEATURE, "confirm").map((e) => [e.to, e.label]), [["build", "你说不对"], ["settle", "方向不对"]]);
  assert.deepEqual(waysBack(BUGFIX, "confirm"), [], "one way back is no choice");
  assert.deepEqual(waysBack(FEATURE, "settle"), [], "none");
  assert.deepEqual(waysBack(FEATURE, "nope"), []);
  // A way with no name cannot be put on a button, and two edges to one step are one way.
  const flow = (edges) => ({ states: ["a", "b", "c"].map((id) => ({ id })), edges });
  const e = (to, label) => ({ from: "c", to, label, back: true });
  assert.deepEqual(waysBack(flow([e("a", "远"), e("b", "")]), "c"), []);
  assert.deepEqual(waysBack(flow([e("a", "远"), e("a", "也远")]), "c"), []);
  assert.deepEqual(waysBack(flow([e("a", "远"), e("b", "近")]), "c").map((x) => x.to), ["a", "b"]);
});

test("a press that names a way back takes the item there, every step from it on unmet; one that names no way of the step's goes the first way, as a press with none does", () => {
  const d = item("design", ["discuss", "settle", "mockup"], "approve");
  const at = (ev) => [ev.state, ev.met.map((m) => m.step)];
  assert.deepEqual(at(pressEvent(d, DESIGN, "approve", false, AT, 2, "你要改", "mockup")), ["mockup", ["discuss", "settle"]]);
  assert.deepEqual(at(pressEvent(d, DESIGN, "approve", false, AT, 2, "方向不对", "settle")), ["settle", ["discuss"]]);
  assert.deepEqual(at(pressEvent(d, DESIGN, "approve", false, AT, 2, "要改")), ["mockup", ["discuss", "settle"]], "no way named: the first");
  for (const to of ["discuss", "done", "nope", ""]) assert.deepEqual(at(pressEvent(d, DESIGN, "approve", false, AT, 2, "x", to)), ["mockup", ["discuss", "settle"]], `${to} is not a way back from approve`);
  const f = item("feature", ["settle", "mockup", "build", "verify"], "confirm");
  assert.deepEqual(at(pressEvent(f, FEATURE, "confirm", false, AT, 2, "方向不对", "settle")), ["settle", []]);
  assert.deepEqual(at(pressEvent(f, FEATURE, "confirm", false, AT, 2, "你说不对", "build")), ["build", ["settle", "mockup"]]);
  // Yes is as it was, whatever way is named.
  assert.deepEqual(pressEvent(d, DESIGN, "approve", true, AT, 2, "行", "settle").status, "done");
});

test("the board and the band put one button on each way back, in the person's language, and keep the one button where there is no choice", () => {
  const zh = wordsFor("zh"), en = wordsFor("en");
  const events = (flow, steps, state) => summarize([{ t: "session", id: "s1", host: "claude-code", at: AT }, { t: "item", turn: 1, at: AT, id: "a1", flow, title: "导出", state, needs: "", goal: "", status: "open", met: met(...steps) }]);
  const buttons = (flowName, steps, state, t) => {
    const flows = flowsIn([FEATURE, DESIGN, BUGFIX], t);
    const items = workItemsOf([events(flowName, steps, state)], flows);
    assert.equal(itemProgress(items[0], flows.find((x) => x.name === flowName)).here, state);
    const row = workRows(items, flows, t, { own: "s1" }).find((r) => r.kind === "work");
    const band = coachBand(items, flows, "s1", t);
    return [row.actions.map((b) => [b.label, b.action.yes, b.action.to]), (band?.actions ?? []).filter((b) => b.action.op === "work-meet").map((b) => [b.label, b.action.to])];
  };
  const [row, band] = buttons("design", ["discuss", "settle", "mockup"], "approve", zh);
  assert.deepEqual(row, [["行", true, undefined], ["你要改", false, "mockup"], ["方向不对", false, "settle"]]);
  assert.deepEqual(band, [["行", undefined], ["你要改", "mockup"], ["方向不对", "settle"]]);
  assert.deepEqual(buttons("feature", ["settle", "mockup", "build", "verify"], "confirm", zh)[0].map((b) => b[0]), ["好了", "你说不对", "方向不对"]);
  assert.deepEqual(buttons("bugfix", ["reproduce", "cause", "test", "fix", "verify"], "confirm", zh)[0].map((b) => [b[0], b[2]]), [["好了", undefined], ["没好", undefined]], "one way back: the one button, naming none");
  const english = buttons("design", ["discuss", "settle", "mockup"], "approve", en)[0].map((b) => b[0]);
  assert.equal(english.length, 3);
  assert.ok(english.every((label) => !/[\u4e00-\u9fff]/.test(label)), english.join(" / "));
});

test("an item sent back to a step the flow gained after it was past that step owes the step from then on: it stands there, in every session's reading and after the model's next report", async () => {
  const { workEvents } = await import("../../dist/core/work.js");
  // Discussed before 定稿 came into the flow (2026-12-11): the item was past its place, so it did not owe it.
  const OLD = "2026-12-01T08:00:00.000Z";
  const old = (...steps) => steps.map((step) => ({ step, at: OLD, turn: 1 }));
  const d = { ...item("design", [], "approve"), met: old("discuss", "mockup") };
  assert.equal(itemProgress(d, DESIGN).here, "approve", "exempt: never asked to settle");
  const back = pressEvent(d, DESIGN, "approve", false, AT, 2, "方向不对", "settle");
  assert.deepEqual([back.state, back.met.map((m) => m.step), back.owes], ["settle", ["discuss"], ["settle"]]);
  // The other way back goes past no step the item was exempt from: nothing owed anew.
  const redo = pressEvent(d, DESIGN, "approve", false, AT, 2, "你要改", "mockup");
  assert.deepEqual([redo.state, redo.owes], ["mockup", undefined]);
  // Read back from the record, and after a report by the model that names no such thing.
  const log = [{ t: "session", id: "s1", host: "claude-code", at: OLD }, { t: "item", turn: 1, at: OLD, id: "a1", flow: "design", title: "导出", state: "approve", needs: "", goal: "", status: "open", met: d.met }, back];
  const read = (events) => workItemsOf([summarize(events)], [DESIGN])[0];
  assert.equal(itemProgress(read(log), DESIGN).here, "settle");
  const { events, errors } = workEvents({ items: [{ id: "a1", title: "导出", flow: "design", next: "再问一遍" }] }, [DESIGN], [read(log)], "2026-12-21T08:00:00.000Z", 3, () => "n1");
  assert.deepEqual(errors, []);
  assert.equal(events[0].state, "settle", "the report keeps it at 定稿");
  assert.equal(itemProgress(read([...log, ...events]), DESIGN).here, "settle");
  // Met, it is behind the item like any other step.
  const settled = { ...read(log), met: [...read(log).met, { step: "settle", at: AT, turn: 4 }] };
  assert.equal(itemProgress(settled, DESIGN).here, "mockup");
  // The feature flow's 你确认 the same way.
  const f = { ...item("feature", [], "confirm"), met: old("mockup", "build", "verify") };
  assert.equal(itemProgress(f, FEATURE).here, "confirm");
  assert.equal(pressEvent(f, FEATURE, "confirm", false, AT, 2, "方向不对", "settle").state, "settle");
});
