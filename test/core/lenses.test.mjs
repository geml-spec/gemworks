// The critique's lenses (src/core/lenses.ts, src/store/lenses.ts): the plugin's catalog, the person's and the project's
// layers made one — a later layer's lens of the same id takes its place, one marked deleted takes it out — and a flow's
// lenses in rank.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "@geml/geml";
import { lensesFor, lensesText, mergeLenses, parseLenses } from "../../dist/core/lenses.js";
import { readLenses, SHIPPED_LENSES } from "../../dist/store/lenses.js";
import { gitRepo } from "../helpers/repo.mjs";

const lens = (id, flow, over = {}) => ({ id, flow, name: id, checks: `check ${id}`, sees: "work", layer: "bundled", ...over });

test("a layer's file written and read back keeps each lens and its order; a line that is no lens is left out", () => {
  const lenses = [lens("a", "docs"), lens("b", "docs", { sees: "source", skill: "security-review", model: "sonnet" })];
  const text = lensesText(lenses);
  assert.deepEqual((parse(text).diagnostics ?? []).filter((d) => d.severity === "error"), []);
  assert.deepEqual(parseLenses(text, "bundled"), lenses);
  assert.deepEqual(parseLenses(text.replace(/\n===\n$/, '\n{"id":"x","flow":"docs"}\nnot json\n===\n'), "project").map((l) => l.id), ["a", "b"]);
  assert.deepEqual(parseLenses("", "project"), []);
});

test("layers made one: a later lens of the same id takes its place and rank, deleted takes it out, a new id goes last", () => {
  const bundled = [lens("a", "docs"), lens("b", "docs"), lens("c", "docs")];
  const personal = [{ ...lens("b", "docs", { checks: "mine" }), layer: "personal" }];
  const project = [{ ...lens("c", "docs"), deleted: true, layer: "project" }, { ...lens("d", "*"), layer: "project" }];
  const merged = mergeLenses([bundled, personal, project]);
  assert.deepEqual(merged.map((l) => [l.id, l.layer]), [["a", "bundled"], ["b", "personal"], ["d", "project"]]);
  assert.equal(merged[1].checks, "mine");
  assert.deepEqual(lensesFor(merged, "docs").map((l) => l.id), ["a", "b", "d"], "a flow's own first, then those for every flow");
  assert.deepEqual(lensesFor(merged, "feature").map((l) => l.id), ["d"]);
});

test("the plugin's catalog: the three docs lenses of the pilot, and every lens either sees the work or reads the sources", () => {
  const shipped = parseLenses(readFileSync(SHIPPED_LENSES, "utf8"), "bundled");
  assert.deepEqual(lensesFor(shipped, "docs").map((l) => [l.name, l.sees]), [["目标读者", "work"], ["文风遣词", "work"], ["事实与上手路径", "source"]]);
  for (const f of ["feature", "design", "research"]) assert.ok(lensesFor(shipped, f).length >= 2, f);
  assert.equal(new Set(shipped.map((l) => l.id)).size, shipped.length, "ids are unique");
});

test("read from a checkout: the project's layer over the person's over the plugin's", () => {
  const root = gitRepo();
  const home = mkdtempSync(join(tmpdir(), "gemworks-lenses-home-"));
  mkdirSync(join(home, ".gemworks"), { recursive: true });
  writeFileSync(join(home, ".gemworks", "lenses.geml"), lensesText([lens("docs-style", "docs", { checks: "我的文风" })]));
  mkdirSync(join(root, ".geml"), { recursive: true });
  // Taking one out needs only its id.
  writeFileSync(join(root, ".geml", "lenses.geml"), lensesText([lens("docs-facts", "docs", { deleted: true })]).replace(/\{"id":"docs-facts".*\}/, '{"id":"docs-facts","deleted":true}'));
  const docs = lensesFor(readLenses(root, home), "docs");
  assert.deepEqual(docs.map((l) => [l.id, l.layer]), [["docs-audience", "bundled"], ["docs-style", "personal"]]);
  assert.equal(docs[1].checks, "我的文风");
});
