// The board's rows for a host's panel (src/shell/panel.ts): what waits on the person, the work items with each step as
// the item stands on it, the newest artifacts and decisions, and the labels in the person's language.
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyPanelView, PANEL_WORDS, panelView } from "../../dist/shell/panel.js";
import { WORDS, wordsFor } from "../../dist/shell/text.js";

const FLOW = {
  name: "feature", title: "新功能", edges: [],
  states: [
    { id: "draft", title: "样稿", judge: "model", final: false, need: "样稿画好" },
    { id: "look", title: "你看", judge: "you", final: false, need: "你看过样稿", answers: ["看好了", "还要改"] },
    { id: "build", title: "实现", judge: "model", final: false, need: "写完" },
    { id: "done", title: "完成", judge: "fact", final: true, need: "" },
  ],
};
const item = (id, met, extra = {}) => ({ id, flow: "feature", title: `item ${id}`, state: "", needs: `needs ${id}`, goal: `goal ${id}`, status: "open", at: "2026-12-14T08:00:00.000Z", session: "s", met: met.map((step) => ({ step, at: "2026-12-14T08:00:00.000Z", turn: 1 })), next: `next ${id}`, ...extra });
const art = (item, name, at, version = "1") => ({ item, kind: "file", name, where: "git", version, size: 1, at, sha256: "x" });
const decision = (text, at, by = "model") => ({ text, at, session: "other", host: "codex", by });

function input(extra = {}) {
  return {
    project: "demo", updated: "09:30", flows: [FLOW],
    items: [item("a1", ["draft"]), item("b2", []), item("c3", ["draft", "look"], { status: "held" }), item("d4", [], { status: "done" })],
    asks: [{ question: "先做哪个？", options: ["先 A", "先 B"], item: "b2" }],
    proposals: [], practices: [],
    artifacts: [
      art("a1", "docs/old.md", "2026-12-14T01:00:00.000Z"), art("a1", "docs/old.md", "2026-12-14T07:00:00.000Z", "2"),
      art("b2", "src/x.ts", "2026-12-14T02:00:00.000Z"), art("b2", "src/y.ts", "2026-12-14T03:00:00.000Z"), art("b2", "src/z.ts", "2026-12-14T04:00:00.000Z"),
      art("b2", "src/w.ts", "2026-12-14T05:00:00.000Z"), art("c3", "held.md", "2026-12-14T09:00:00.000Z"),
      { item: "a1", kind: "link", name: "https://example.com/doc", where: "https://example.com/doc", version: "1", size: null, at: "2026-12-14T06:00:00.000Z", sha256: "" },
    ],
    decisions: [1, 2, 3, 4, 5, 6].map((n) => decision(`d${n}`, `2026-12-14T0${n}:00:00.000Z`, n === 6 ? "person" : "model")),
    linkOf: (row) => (row.kind === "link" ? row.where : `file:///repo/${row.name}`),
    clock: (iso) => iso.slice(11, 16), hostName: (h) => (h === "codex" ? "Codex" : h),
    ...extra,
  };
}

test("the panel's rows: what waits on the person, each item's steps as it stands, the held ones marked, a done one left out", () => {
  const v = panelView(input({
    asks: [{ question: "先做哪个？", options: ["先 A", "先 B"], item: "b2" }, { question: "还接着做吗？", options: ["接着做"], item: "c3" }],
    proposals: [{ id: "p1", kind: "add-step", flow: "feature", step: { title: "自查" }, why: "", status: "open" }],
  }), "1.2.3", wordsFor("zh"));
  assert.equal(v.project, "demo");
  assert.equal(v.version, "1.2.3");
  assert.equal(v.updated, "09:30");
  // The questions the last turns ended with (one about an item put aside, named as the board page names it), the
  // step a1 waits on the person at, then a proposal; each press says what it answers, in the band's words for it.
  assert.deepEqual(v.waiting.map((w) => [w.about, w.ask, w.say, w.send]), [
    ["#b2 item b2", "先做哪个？", ["先 A", "先 B"], ["先做哪个？：先 A", "先做哪个？：先 B"]],
    ["#c3 item c3", "还接着做吗？", ["接着做"], ["还接着做吗？：接着做"]],
    ["#a1 item a1", "你看：你看过样稿", ["看好了", "还要改"], ["item a1 · 你看：看好了", "item a1 · 你看：还要改"]],
    ["提议 p1", "feature 加一步「自查」", ["加上自查", "不用自查"], ["提议 p1：加上自查", "提议 p1：不用自查"]],
  ]);
  assert.deepEqual(v.items.map((i) => i.id), ["a1", "b2", "c3"]);
  const [a1, b2, c3] = v.items;
  assert.deepEqual(a1.steps.map((s) => [s.title, s.cell]), [["样稿", "met"], ["你看", "here"], ["实现", "ahead"]], "the final step is not drawn");
  assert.equal(a1.whose, "you");
  assert.equal(b2.whose, "me");
  assert.equal(c3.held, true);
  assert.deepEqual([a1.flow, a1.needs, a1.next, a1.goal], ["新功能", "needs a1", "next a1", "goal a1"]);
});

test("the panel's artifacts: each open or held item's by its last version, the newest five, a file by its file's name; its decisions the newest five, newest first", () => {
  const v = panelView(input(), "1.2.3", wordsFor("zh"));
  assert.deepEqual(v.artifacts.map((a) => [a.item, a.name, a.version, a.at]), [
    ["c3", "held.md", "1", "09:00"], ["a1", "old.md", "2", "07:00"], ["a1", "https://example.com/doc", "1", "06:00"], ["b2", "w.ts", "1", "05:00"], ["b2", "z.ts", "1", "04:00"],
  ], "a held item's artifact shows as on the board page; a done item's and the sixth do not");
  assert.equal(v.artifacts[1].href, "file:///repo/docs/old.md");
  assert.equal(v.artifacts[2].href, "https://example.com/doc");
  assert.deepEqual(v.decisions.map((d) => [d.text, d.person, d.host, d.at]), [["d6", true, "Codex", "06:00"], ["d5", false, "Codex", "05:00"], ["d4", false, "Codex", "04:00"], ["d3", false, "Codex", "03:00"], ["d2", false, "Codex", "02:00"]]);
});

test("the panel's labels: every one has an English and a Japanese line, and the rows carry them in the language asked", () => {
  for (const k of PANEL_WORDS) for (const lang of ["en", "ja"]) assert.ok(typeof WORDS[k]?.[lang] === "string" && WORDS[k][lang] !== "", `${k}: ${lang}`);
  const en = panelView(input(), "1.2.3", wordsFor("en"));
  assert.equal(en.words["等你"], "Waiting for you");
  assert.equal(en.words["暂缓 {0} 件"], "{0} put aside", "a hole left for the page to fill");
  assert.equal(panelView(input(), "1.2.3", wordsFor("zh")).words["等你"], "等你");
  const empty = emptyPanelView("1.2.3", "10:00", wordsFor("ja"));
  assert.deepEqual([empty.project, empty.waiting, empty.items, empty.artifacts, empty.decisions], ["", [], [], [], []]);
  assert.equal(empty.words["产物"], "成果物");
});
