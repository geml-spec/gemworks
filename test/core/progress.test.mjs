import { test } from "node:test";
import assert from "node:assert/strict";
import { progressOf } from "../../dist/core/progress.js";

const feature = [
  { id: "mockup", judge: "you", final: false },
  { id: "build", judge: "model", final: false },
  { id: "verify", judge: "fact", final: false },
  { id: "confirm", judge: "you", final: false },
  { id: "done", judge: "model", final: true },
];
const cells = (p) => p.cells.map((c) => `${c.id}:${c.cell}`);

test("nothing met: it stands at the first step, whose turn by who judges it", () => {
  const p = progressOf(feature, new Set());
  assert.deepEqual([p.here, p.whose], ["mockup", "you"]);
  assert.deepEqual(cells(p), ["mockup:here", "build:ahead", "verify:ahead", "confirm:ahead", "done:ahead"]);
});

test("a step skipped: it stands after the furthest met step; the unmet one before is skipped and holds nothing", () => {
  const p = progressOf(feature, new Set(["build", "verify"]));
  assert.deepEqual([p.here, p.whose], ["confirm", "you"]);
  assert.deepEqual(cells(p), ["mockup:skipped", "build:met", "verify:met", "confirm:here", "done:ahead"]);
});

test("every step met: done, the final step met too; a way back is just fewer steps met", () => {
  const all = progressOf(feature, new Set(["mockup", "build", "verify", "confirm"]));
  assert.deepEqual([all.here, all.whose, all.cells.at(-1).cell], [null, "done", "met"]);
  assert.deepEqual([progressOf(feature, new Set(["mockup"])).here, progressOf(feature, new Set(["mockup"])).whose], ["build", "me"]);
});

test("a step the item does not owe is never skipped: behind a later step met it is ahead, and where the item stands is the same", () => {
  const p = progressOf(feature, new Set(["build", "verify"]), new Set(), new Set(["mockup"]));
  assert.deepEqual([p.here, p.whose], ["confirm", "you"]);
  assert.deepEqual(cells(p), ["mockup:ahead", "build:met", "verify:met", "confirm:here", "done:ahead"]);
  const all = progressOf(feature, new Set(["build", "verify", "confirm"]), new Set(), new Set(["mockup"]));
  assert.deepEqual([all.here, all.whose, cells(all)[0]], [null, "done", "mockup:ahead"]);
  const next = progressOf(feature, new Set(["mockup"]), new Set(), new Set(["build"]));
  assert.deepEqual([next.here, cells(next).slice(0, 3)], ["verify", ["mockup:met", "build:ahead", "verify:here"]], "nor does the item stand at it: it stands at the step after");
});

test("a fact step is the model's while nothing checks it, and a wait while a check runs", () => {
  const met = new Set(["mockup", "build"]);
  assert.equal(progressOf(feature, met).whose, "me");
  assert.equal(progressOf(feature, met, new Set(["verify"])).whose, "wait");
});

test("held at a step (parts still to fix): nothing from there on counts as met but a background step, it stands there, and the unmet steps before it are skipped as behind one met", () => {
  const steps = [{ id: "settle", judge: "you", final: false }, ...feature.slice(0, 3), { id: "critique", judge: "fact", final: false, background: true }, ...feature.slice(3)];
  const old = progressOf(steps, new Set(["build", "verify", "critique"]), new Set(), new Set(), "build");
  assert.deepEqual(cells(old), ["settle:skipped", "mockup:skipped", "build:here", "verify:ahead", "critique:met", "confirm:ahead", "done:ahead"]);
  assert.equal(old.whose, "me");
  assert.deepEqual(cells(progressOf(steps, new Set(["build", "verify", "critique"]))), cells(progressOf(steps, new Set(["build", "verify", "critique"]), new Set(), new Set(), undefined)), "held nowhere: as before");
  assert.equal(progressOf(steps, new Set(["settle", "mockup", "critique"]), new Set(), new Set(), "build").here, "build", "sent back already: the same place");
  // Held there but not got there yet (parts taken out into a new item): held at most, not moved on to it.
  assert.deepEqual(cells(progressOf(steps, new Set(), new Set(), new Set(), "build")), ["settle:here", "mockup:ahead", "build:ahead", "verify:ahead", "critique:ahead", "confirm:ahead", "done:ahead"]);
  assert.equal(progressOf(steps, new Set(["settle"]), new Set(), new Set(), "build").here, "mockup");
});
