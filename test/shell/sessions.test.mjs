import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "@geml/geml";
import { answerGist, logExport, pathTyped, promptLine, promptTail, sessionExportOf, withLogged, withRowIds } from "../../dist/shell/sessions.js";
import { wordsFor } from "../../dist/shell/text.js";

const t = wordsFor("zh");
const P = [
  { id: "p1", at: "2026-10-12T13:40:00Z", text: "把限流中间件的测试补上，然后开 PR。\n===\n第二行", state: "build", item: "feat/x", tools: 7, refusals: 0, entered: [], signals: [] },
  { id: "p2", at: "2026-10-12T13:55:00Z", text: "并发那个用例用 fake timer，别真等。", state: "build", tools: 4, refusals: 0, entered: ["review"], signals: ["tests-pass"] },
  { id: "p3", at: "2026-10-12T14:08:00Z", text: "开 PR，标题写清楚限流策略。", state: "review", tools: 3, refusals: 0, entered: [], signals: ["pr-open"] },
  { id: "p4", at: "2026-10-12T14:30:00Z", text: "", tools: 0, refusals: 3, entered: [], signals: [] },
];

test("a line is the first non-empty line, cut to the width; what followed a prompt, in a few words", () => {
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

const S = {
  id: "s-2", host: "codex", branch: "feat/y", started: "2026-10-12T08:00:00Z", last: "2026-10-12T08:40:00Z",
  turns: [
    { turn: 2, at: "2026-10-12T08:30:00Z", prompt: "好", decisions: [] },
    { turn: 1, at: "2026-10-12T08:00:00Z", prompt: "<system-reminder>\nworktree\n</system-reminder>\n\nruntime 的 PR 能合吗\n===\n第二行", uuid: "row-1", answer: "能，先跑 CI。\n\n=== 不是围栏", decisions: ["合并前先跑三平台 CI"] },
  ],
  decisions: [{ turn: 1, at: "2026-10-12T08:10:00Z", text: "合并前先跑三平台 CI" }], files: [], commits: [],
};

test("a session's export, the one format: GEML with a prompt and an answer block per turn, oldest first, each fenced wider than its content; the index keeps each turn's time, row id and decisions", () => {
  const geml = logExport(S, t);
  const doc = parse(geml);
  assert.deepEqual(doc.diagnostics, []);
  assert.deepEqual(doc.ids, ["session", "prompt-1", "answer-1", "prompt-2"]);
  assert.match(geml, /^==== text \{#prompt-1\}\n<system-reminder>\nworktree\n<\/system-reminder>\n\nruntime 的 PR 能合吗\n===\n第二行\n====$/m, "the prompt as it was sent");
  assert.match(geml, /^==== text \{#answer-1\}\n能，先跑 CI。\n\n=== 不是围栏\n====$/m);
  const index = doc.children.find((b) => b.kind === "block" && b.id === "session").value;
  assert.deepEqual(index.turns, [{ turn: 1, at: "2026-10-12T08:00:00Z", uuid: "row-1", decisions: ["合并前先跑三平台 CI"] }, { turn: 2, at: "2026-10-12T08:30:00Z", decisions: [] }]);
  assert.deepEqual([index.session, index.host, index.branch], ["s-2", "codex", "feat/y"]);
});

test("the same export as Markdown, for the share dialog's copy: turn by turn, the prompt as typed (the host's reminders out), its answer and decisions", () => {
  const md = logExport(S, t, "md");
  assert.match(md, /^# 会话 s-2 · Codex\n/, "the host it ran on, by its name");
  assert.match(md, /^## 第 1 轮 · \d\d:\d\d\n\n\*\*提问\*\*\n\nruntime 的 PR 能合吗\n===\n第二行\n\n\*\*回答\*\*\n\n能，先跑 CI。/m);
  assert.doesNotMatch(md, /system-reminder/);
  assert.match(md, /^\*\*决定\*\*\n\n- 合并前先跑三平台 CI$/m);
  assert.ok(md.indexOf("## 第 1 轮") < md.indexOf("## 第 2 轮"), "oldest first");
  assert.doesNotMatch(md.slice(md.indexOf("## 第 2 轮")), /\*\*回答\*\*|\*\*决定\*\*/, "a turn with no answer or decision says none");
});

test("this session's export carries the row ids the tab learnt after the log was written: by the same words within moments; a logged id stays", () => {
  const log = { ...S, turns: [{ turn: 1, at: "2026-10-12T08:00:00.000Z", prompt: "先补测试", decisions: [] }, { turn: 2, at: "2026-10-12T08:30:00.000Z", prompt: "再开 PR", uuid: "row-logged", decisions: [] }, { turn: 3, at: "2026-10-12T09:00:00.000Z", prompt: "没人知道它的行", decisions: [] }] };
  const held = [
    { id: "p1", at: "2026-10-12T08:00:01.200Z", text: "先补测试", uuid: "row-1", tools: 0, refusals: 0, entered: [], signals: [] },
    { id: "p2", at: "2026-10-12T08:30:00.500Z", text: "再开 PR", uuid: "row-held", tools: 0, refusals: 0, entered: [], signals: [] },
    { id: "p3", at: "2026-10-13T09:00:00.000Z", text: "没人知道它的行", uuid: "row-next-day", tools: 0, refusals: 0, entered: [], signals: [] },
  ];
  assert.deepEqual(withRowIds(log, held).turns.map((x) => x.uuid ?? null), ["row-1", "row-logged", null], "the same words a day apart are another prompt");
  assert.deepEqual(log.turns.map((x) => x.uuid ?? null), [null, "row-logged", null], "the log itself is left as it was");
});

test("an import reads back what the export wrote: the session, its turns and its first prompt as typed; any other file is none", () => {
  assert.deepEqual(sessionExportOf(logExport(S, t)), { session: "s-2", turns: 2, first: "runtime 的 PR 能合吗" });
  assert.deepEqual(sessionExportOf(logExport(S, t).replace(/\n/g, "\r\n")), { session: "s-2", turns: 2, first: "runtime 的 PR 能合吗" }, "CRLF, as an editor on Windows saves it");
  // What 0.4.20 and earlier wrote of a session's own prompts: gemworks' own file, read as well.
  const before = '=== meta\ntitle = "会话 s-1"\n===\n\n=== data {#session format=json}\n{\n  "session": "s-1",\n  "prompts": [\n    { "id": "prompt-1", "at": "2026-10-12T13:40:00Z" }\n  ]\n}\n===\n\n==== text {#prompt-1}\n把测试补上\n===\n第二行\n====\n';
  assert.deepEqual(sessionExportOf(before), { session: "s-1", turns: 1, first: "把测试补上" });
  const flow = '=== meta\ntitle   = "新功能"\nprofile = "geml-statechart/v1"\n===\n\n=== diagram {#flow format=geml-statechart caption="新功能"}\n{"initial":"a","states":{},"transitions":[]}\n===\n';
  for (const other of ["", "hello", flow, '=== data {#session format=json}\n{"session": ""}\n===\n', '=== data {#session format=json}\n{"session": "x"}\n===\n', '=== data {#session format=json}\nnot json\n===\n', '=== data {#session format=json}\n{"session":"x","turns":[]}\n'])
    assert.equal(sessionExportOf(other), undefined, JSON.stringify(other.slice(0, 40)));
});

test("an export says the project it came from, and its first prompt is the first that is the person's: a gemworks notice pasted in is passed over", () => {
  const geml = logExport(S, t, "geml", "dgwh");
  const index = parse(geml).children.find((b) => b.kind === "block" && b.id === "session").value;
  assert.equal(index.project, "dgwh");
  assert.deepEqual(sessionExportOf(geml), { session: "s-2", turns: 2, first: "runtime 的 PR 能合吗", project: "dgwh" });
  assert.equal(parse(logExport(S, t, "geml", "")).children.find((b) => b.kind === "block" && b.id === "session").value.project, undefined, "no name, no field");
  const pasted = { ...S, turns: [
    { turn: 1, at: "2026-10-12T08:00:00Z", prompt: "gemworks: 导出失败：没有工作流", decisions: [] },
    { turn: 2, at: "2026-10-12T08:10:00Z", prompt: "gemworks：已导出 .geml/exports/x.geml", decisions: [] },
    { turn: 3, at: "2026-10-12T08:20:00Z", prompt: "这里会话跟 workflow 怎么耦合在一起", decisions: [] },
  ] };
  assert.equal(sessionExportOf(logExport(pasted, t)).first, "这里会话跟 workflow 怎么耦合在一起");
  assert.equal(sessionExportOf(logExport({ ...pasted, turns: pasted.turns.slice(0, 2) }, t)).first, undefined, "only notices: none, and the id says the session");
});

test("a path typed under a dialog's Other: its quotes, a leading @ and the spaces taken off; the host's sentences for a skip or a dismissal are none", () => {
  for (const [typed, path] of [
    ['"C:\\Users\\me\\Downloads\\session-287c4764-3.geml"', "C:\\Users\\me\\Downloads\\session-287c4764-3.geml"],
    ["  '/home/me/out'  ", "/home/me/out"],
    ['@"~/.gemworks/exports/session-a.geml"', "~/.gemworks/exports/session-a.geml"],
    ["“D:\\exports\\a.geml”", "D:\\exports\\a.geml"],
    ["~", "~"], ["~/notes", "~/notes"], ["./out", "./out"], ["../out", "../out"], ["/tmp/out", "/tmp/out"], ["D:\\out", "D:\\out"],
    ["exports/session-a.geml", "exports/session-a.geml"], ["session-a.geml", "session-a.geml"],
  ]) assert.equal(pathTyped(typed), path, typed);
  for (const none of ["", "  ", "notes", "无偏好", "[No preference]", "[User dismissed — do not proceed, wait for next instruction]",
    "[User did not answer this question — they sent a message instead. Treat that message as their response; do not re-ask.]", "~/a\n~/b", '""'])
    assert.equal(pathTyped(none), undefined, JSON.stringify(none));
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
