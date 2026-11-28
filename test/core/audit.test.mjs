// The process audit (src/core/audit.ts): where a work item's flow acceptance falls short of what each step's judge asks
// for — a fact step with no evidence, evidence for a command the session never saw or saw fail, a step the person judges
// met with words not found in their prompts, a step skipped, an item closed before its flow's end. It reports; it never
// refuses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { processGaps } from "../../dist/core/audit.js";
import { workEvents } from "../../dist/core/work.js";

const AT = "2026-11-28T08:00:00.000Z";
const state = (id, judge) => ({ id, title: id, need: "", final: false, judge, prevents: "", answers: null });
const FLOW = {
  name: "bugfix", title: "bugfix", edges: [],
  states: [state("reproduce", "model"), state("failtest", "model"), state("fix", "model"), state("verify", "fact"), state("confirm", "you"), { ...state("done", "model"), final: true }],
};
const met = (step, extra = {}) => ({ step, at: AT, turn: 1, ...extra });
const ALL_MODEL = ["reproduce", "failtest", "fix"].map((s) => met(s));
const kinds = (gaps) => gaps.map((g) => `${g.step}:${g.kind}`);

test("an item every step of which stands on what its judge asks for has no gap", () => {
  const item = { status: "done", met: [...ALL_MODEL, met("verify", { evidence: "`npm test` exit 0", seen: { command: "npm test", exit: 0, at: AT } }), met("confirm", { said: "好了", heard: true })] };
  assert.deepEqual(processGaps(item, FLOW), []);
  // A press is the person's own act: no words to look for.
  const pressed = { ...item, met: [...item.met.slice(0, 4), met("confirm", { pressed: true, said: "好了" })] };
  assert.deepEqual(processGaps(pressed, FLOW), []);
});

test("a fact step: no evidence, a command the session never saw, a run that failed — each a gap of its own kind", () => {
  const base = [...ALL_MODEL, met("confirm", { pressed: true })];
  assert.deepEqual(kinds(processGaps({ status: "done", met: [...base, met("verify")] }, FLOW)), ["verify:no-evidence"]);
  assert.deepEqual(kinds(processGaps({ status: "done", met: [...base, met("verify", { evidence: "tests pass" })] }, FLOW)), ["verify:unseen"]);
  assert.deepEqual(kinds(processGaps({ status: "done", met: [...base, met("verify", { evidence: "`npm test`", seen: { command: "npm test", exit: 1, at: AT } })] }, FLOW)), ["verify:failed"]);
});

test("a step the person judges, met with words not found in their prompts, is a gap; words never checked (an older record) are not", () => {
  const base = [...ALL_MODEL, met("verify", { evidence: "`npm test`", seen: { command: "npm test", exit: 0, at: AT } })];
  assert.deepEqual(kinds(processGaps({ status: "done", met: [...base, met("confirm", { said: "看着行", heard: false })] }, FLOW)), ["confirm:unheard"]);
  assert.deepEqual(processGaps({ status: "done", met: [...base, met("confirm", { said: "看着行" })] }, FLOW), []);
});

test("a step left behind a later one met is skipped; a closed item's steps after the furthest met are unfinished; an open item's are neither", () => {
  // The case that started this: reported done with nothing met.
  assert.deepEqual(kinds(processGaps({ status: "done", met: [] }, FLOW)), ["reproduce", "failtest", "fix", "verify", "confirm"].map((s) => `${s}:unfinished`));
  const skipping = [met("reproduce"), met("fix")];
  assert.deepEqual(kinds(processGaps({ status: "open", met: skipping }, FLOW)), ["failtest:skipped"]);
  assert.deepEqual(kinds(processGaps({ status: "done", met: skipping }, FLOW)), ["failtest:skipped", "verify:unfinished", "confirm:unfinished"]);
  // Dropped is given up, not claimed done: what is left is not owed.
  assert.deepEqual(kinds(processGaps({ status: "dropped", met: skipping }, FLOW)), ["failtest:skipped"]);
});

test("a step met that the flow no longer has is left out", () => {
  assert.deepEqual(processGaps({ status: "open", met: [met("reproduce"), met("gone")] }, FLOW), []);
});

test("the work tool records whether a step the person judges was met with words found in their prompts", () => {
  const flows = [FLOW];
  const report = (said, prompts) => workEvents({ items: [{ title: "x", flow: "bugfix", met: ["reproduce", "failtest", "fix", "confirm"], said }] }, flows, [], AT, 3, (n) => `id${n}`, [], prompts).events[0];
  const confirm = (e) => e.met.find((m) => m.step === "confirm");
  assert.equal(confirm(report("好了", ["sync-dev 清理过期文件 · 你确认：好了"])).heard, true);
  assert.equal(confirm(report("看着行", ["提交"])).heard, false);
  // No prompts given (the command line's path): nothing claimed either way.
  assert.equal(confirm(report("好了", undefined)).heard, undefined);
});
