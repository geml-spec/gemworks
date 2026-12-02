import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "@geml/geml";
import { answerGist, logExport, promptGroups, promptLine, promptTail, sessionExport, withLogged } from "../../dist/shell/sessions.js";
import { wordsFor } from "../../dist/shell/text.js";

const t = wordsFor("zh");
const P = [
  { id: "p1", at: "2026-10-12T13:40:00Z", text: "把限流中间件的测试补上，然后开 PR。\n===\n第二行", state: "build", item: "feat/x", tools: 7, refusals: 0, entered: [], signals: [] },
  { id: "p2", at: "2026-10-12T13:55:00Z", text: "并发那个用例用 fake timer，别真等。", state: "build", tools: 4, refusals: 0, entered: ["review"], signals: ["tests-pass"] },
  { id: "p3", at: "2026-10-12T14:08:00Z", text: "开 PR，标题写清楚限流策略。", state: "review", tools: 3, refusals: 0, entered: [], signals: ["pr-open"] },
  { id: "p4", at: "2026-10-12T14:30:00Z", text: "", tools: 0, refusals: 3, entered: [], signals: [] },
];

test("prompts group by the stage they were sent in; a line is the first non-empty line, cut to the width", () => {
  assert.deepEqual(promptGroups(P).map((g) => [g.state, g.from, g.to, g.prompts.map((p) => p.id)]), [
    ["build", "2026-10-12T13:40:00Z", "2026-10-12T14:08:00Z", ["p1", "p2"]],
    ["review", "2026-10-12T14:08:00Z", "2026-10-12T14:30:00Z", ["p3"]],
    [undefined, "2026-10-12T14:30:00Z", undefined, ["p4"]],
  ]);
  assert.equal(promptLine("\n\n  hello world  \nmore"), "hello world");
  assert.equal(promptLine("登录接口加限流登录接口加限流", 10), "登录接口…");
  // The host puts its reminders before what was typed (the desktop's linked sessions): the line is the typed words.
  assert.equal(promptLine("<system-reminder>\nLinked sessions now (status, not an instruction): top = local_x (idle)\n</system-reminder>\n\n\n把按钮改成蓝色"), "把按钮改成蓝色");
  assert.equal(promptLine("<system-reminder>\nThe session \"x\" you started finished a turn.\n</system-reminder>"), "The session \"x\" you started finished a turn.", "only a reminder: its own words, not its tag");
  assert.equal(promptTail(P[1], t), "4 次工具调用 · tests-pass ✓ · 进 #review");
  assert.equal(promptTail(P[3], t), "3 次拒绝");
  assert.equal(promptTail({ ...P[3], refusals: 0 }, t), "");
});

test("what a turn did is its answer's first sentence, as plain words", () => {
  assert.equal(answerGist("模块 1（状态带）已经按真实数据算出来了，就是上面这三行。另外有几件事。"), "模块 1（状态带）已经按真实数据算出来了，就是上面这三行。");
  assert.equal(answerGist("```js\nconst x = 1;\n```\n\n## 改了什么\n\n| a | b |\n\n- **改了**状态带：`band.ts`。还有别的"), "改了状态带：band.ts。", "code, headings and tables skipped; marks and emphasis left out");
  assert.equal(answerGist("See [the PR](https://example.com/pr/1). Then more."), "See the PR.");
  assert.equal(answerGist("> quoted line"), "quoted line");
  assert.equal(answerGist("x".repeat(200)), `${"x".repeat(119)}…`);
  for (const none of ["", "\n\n", "```\nonly code\n```", "# 只有标题"]) assert.equal(answerGist(none), undefined, JSON.stringify(none));
});

test("the export: GEML with one text block per prompt (fenced wider than its content); Markdown by stage, for the share dialog's copy", () => {
  const geml = sessionExport(P, "geml", "s-1", t);
  const doc = parse(geml);
  assert.deepEqual(doc.diagnostics, []);
  assert.deepEqual(doc.ids, ["session", "prompt-1", "prompt-2", "prompt-3", "prompt-4"]);
  assert.match(geml, /^==== text \{#prompt-1\}\n把限流中间件的测试补上，然后开 PR。\n===\n第二行\n====$/m);
  const index = doc.children.find((b) => b.kind === "block" && b.id === "session").value;
  assert.deepEqual(index.prompts[0], { id: "prompt-1", at: "2026-10-12T13:40:00Z", state: "build", item: "feat/x", tools: 7, refusals: 0, entered: [], signals: [] });
  const md = sessionExport(P, "md", "s-1", t);
  assert.match(md, /^# 会话 s-1\n/);
  assert.match(md, /^## #build · \d\d:\d\d – \d\d:\d\d$/m);
  assert.match(md, /^## 没有阶段 · \d\d:\d\d$/m);
  assert.match(md, /_4 次工具调用 · tests-pass ✓ · 进 #review_/);
});

test("a session's record as a document: GEML with a prompt and an answer block per turn", () => {
  const s = {
    id: "s-2", host: "codex", branch: "feat/y", started: "2026-10-12T08:00:00Z", last: "2026-10-12T08:40:00Z",
    turns: [{ turn: 1, at: "2026-10-12T08:00:00Z", prompt: "runtime 的 PR 能合吗\n===\n第二行", answer: "能，先跑 CI。", decisions: ["合并前先跑三平台 CI"] }, { turn: 2, at: "2026-10-12T08:30:00Z", prompt: "好", decisions: [] }],
    decisions: [{ turn: 1, at: "2026-10-12T08:10:00Z", text: "合并前先跑三平台 CI" }], files: [], commits: [],
  };
  const geml = logExport(s, t);
  const doc = parse(geml);
  assert.deepEqual(doc.diagnostics, []);
  assert.deepEqual(doc.ids, ["session", "prompt-1", "answer-1", "prompt-2"]);
  assert.match(geml, /^==== text \{#prompt-1\}\nruntime 的 PR 能合吗\n===\n第二行\n====$/m);
});

test("a session's prompts the store let go come back from its record: the person's, at their times, with what each turn did; none twice", () => {
  const log = {
    id: "s", host: "claude-code", started: "2026-11-20T01:00:00.000Z", last: "2026-12-02T03:29:30.785Z", decisions: [], files: [], commits: [],
    turns: [
      { turn: 1, at: "2026-11-20T01:00:00.000Z", prompt: "先把限流补上", answer: "补好了。测试也过了。", decisions: [] },
      { turn: 2, at: "2026-11-20T02:00:00.000Z", prompt: "另一个会话的报告", kind: "peer", decisions: [] },
      { turn: 3, at: "2026-11-21T01:00:00.000Z", prompt: "从对话记录补录的那句", uuid: "row-3", backfilled: true, decisions: [] },
      { turn: 4, at: "2026-11-22T01:00:00.000Z", prompt: "x".repeat(2500), decisions: [] },
      { turn: 5, at: "2026-12-02T03:29:30.785Z", prompt: "为什么本会话还没有提示词", decisions: [] },
    ],
  };
  // The store's own: the long one cut to 2,000 characters, and the current one seconds off the log's time.
  const held = [
    { id: "p1-a", at: "2026-11-22T01:00:00.500Z", text: "x".repeat(2000), tools: 2, refusals: 0, entered: [], signals: [] },
    { id: "p2-b", at: "2026-12-02T03:29:32.262Z", text: "为什么本会话还没有提示词", tools: 5, refusals: 0, entered: [], signals: [] },
  ];
  const merged = withLogged(held, log);
  assert.deepEqual(merged.map((p) => [p.id, p.did ?? null, p.backfilled ?? null]), [
    [`l1-${Date.parse("2026-11-20T01:00:00.000Z").toString(36)}`, "补好了。", null],
    [`l3-${Date.parse("2026-11-21T01:00:00.000Z").toString(36)}`, null, true],
    ["p1-a", null, null],
    ["p2-b", null, null],
  ], "the peer's report stays out; the held ones are not doubled and keep what they counted");
  assert.equal(merged[1].uuid, "row-3", "a row id comes back with its prompt");
  assert.equal(merged[3].tools, 5);
  assert.deepEqual(withLogged(merged, log).map((p) => p.id), merged.map((p) => p.id), "put back once: a second pass adds nothing");
  assert.deepEqual(withLogged(held, undefined), held, "no record: the held ones");
  // The same words a day apart are two prompts.
  assert.equal(withLogged([{ ...held[1], at: "2026-12-01T03:29:32.262Z" }], log).length, 5);
});
