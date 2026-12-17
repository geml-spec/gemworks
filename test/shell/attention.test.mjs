import { test } from "node:test";
import assert from "node:assert/strict";
import { asksAfterTurn, asksOf, bandLine, heldSteps, leadOf, newsOf, NO_FACTS, NO_MEMORY, nowRows, openAfter, optionsFor, outcomeOf, picksText, pressablesFor, queuedSent, remember, spokenOf, standingOf, stepPressables, WIDTH } from "../../dist/shell/attention.js";

const NOW = Date.parse("2026-10-18T10:00:00Z");
const cells = (s) => [...s].reduce((w, c) => w + (/[ᄀ-￿]/.test(c) ? 2 : 1), 0);

test("asks: a reply's own questions, from its end; a short one takes the sentence before it; a list's head stands for its items", () => {
  assert.deepEqual(asksOf("改好了。\n\n要强推覆盖 origin 上的 feat/x。推吗？"), ["要强推覆盖 origin 上的 feat/x。 推吗？"]);
  assert.deepEqual(asksOf("做完了。\n还有两处要你定：\n- 副标题要不要改？\n- 图标换不换？"), ["副标题要不要改？", "图标换不换？"]);
  assert.deepEqual(asksOf("还有两处要你定：\n- 副标题要不要改\n- 图标换不换"), [], "items that ask nothing, under a head that asks nothing: no question");
  assert.deepEqual(asksOf("**页签栏单独画**：只看你选中了哪个页签，所以点了一定能切。"), [], "a statement that mentions a choice is no question");
  assert.deepEqual(asksOf("眼下等你定的只有一件事：0.2.33 还没提交。"), [], "nor one that mentions a decision");
  // A question in other scripts: its own question mark, or a Japanese sentence ending in か; a semicolon is no question.
  for (const q of ["هل أدفع التغييرات؟", "プッシュしてもよろしいですか。", "Να το στείλω\u037E", "¿Lo subo?", "Ship it‽", "Push now﹖"]) assert.deepEqual(asksOf(`Done.
${q}`), [q], q);
  assert.deepEqual(asksOf("Done; tests pass; nothing else to do;"), [], "a semicolon ends no question");
  assert.deepEqual(asksOf("上一条里的事还等你定：文档稿批不批。"), [], "a reminder of an older ask is not this reply's ask");
  assert.deepEqual(asksOf("| 原型 | 现在？ |\n|---|---|"), [], "a table row is no question");
  assert.deepEqual(asksOf("全部做完了，测试都过。"), []);
});

test("answers: the ones an ask leans to, the action nearest its question mark", () => {
  assert.deepEqual(optionsFor("要不要把全局那份也同步过去？"), ["要", "不要"]);
  assert.deepEqual(optionsFor("公共分支已合并，要我清掉吗？"), ["清掉", "暂不"], "not 合并, which the clause before names");
  assert.deepEqual(optionsFor("文档稿批不批？"), ["批", "暂不"]);
  assert.deepEqual(optionsFor("这样可以吗？"), ["可以", "暂不"]);
  assert.deepEqual(optionsFor("下一段讲什么？"), ["同意", "暂不"]);
  assert.deepEqual(optionsFor("先做这个，还是先做第三步「产物」？"), ["先做这个", "先做第三步「产物」"], "A, 还是 B: the two choices, never yes or no");
  // Several things to settle: asked one by one, each with its own answers; the answers kept, then said together.
  const reply = "做完了。\n还有两处要你定：\n- 副标题要不要改？\n- 图标换不换？";
  const asked = [{ question: "副标题要不要改？", options: ["要", "不要"] }, { question: "图标换不换？", options: ["换", "不换"] }];
  const guess = leadOf({ reply, standing: [], memory: NO_MEMORY });
  assert.deepEqual([guess.kind, guess.text, guess.options], ["maybe", "可能待决定：副标题要不要改？", []], "not registered: a grey hint, nothing to press");
  const first = leadOf({ reply, standing: [], memory: NO_MEMORY, asked });
  assert.deepEqual([first.text, first.options, first.step], ["决定 1/2：副标题要不要改？", ["要", "不要"], { index: 0, of: 2 }]);
  assert.deepEqual(pressablesFor(first, first.options).map((p) => [p.label, p.action, p.primary ?? false]), [["要", { op: "pick", index: 0, answer: "要" }, true], ["不要", { op: "pick", index: 0, answer: "不要" }, false]]);
  const second = leadOf({ reply, standing: [], memory: NO_MEMORY, picks: ["要", null], asked });
  assert.deepEqual([second.text, second.options], ["决定 2/2：图标换不换？", ["换", "不换"]]);
  assert.equal(leadOf({ reply, standing: [], memory: NO_MEMORY, picks: ["要", "不换"], asked }), null, "all answered: nothing leads");
  assert.equal(picksText(["副标题要不要改？", "图标换不换？"], ["要", "不换"]), "副标题要不要改？：要\n图标换不换？：不换");
  const cards = nowRows({ reply, standing: [], memory: NO_MEMORY, picks: ["要", null], asked }).filter((r) => r.kind === "card");
  assert.deepEqual(nowRows({ reply, standing: [], memory: NO_MEMORY }), [], "a guessed question is no card");
  assert.deepEqual(cards.map((c) => [c.title, c.detail, c.actions.map((a) => a.action)]), [
    ["副标题要不要改？", ["已选：要"], []],
    ["图标换不换？", [], [{ op: "pick", index: 1, answer: "换" }, { op: "pick", index: 1, answer: "不换" }]],
  ], "the board's cards answer each on its own, the one picked says so");
  assert.deepEqual(optionsFor("文档稿批不批？"), ["批", "暂不"], "批不批 keeps its own words");
  assert.deepEqual(optionsFor("用 jsonl 还是 json 块？"), ["用 jsonl", "json 块"], "the blanks around 还是 are not part of either");
  assert.deepEqual(optionsFor("提交到 main 还是新开分支？"), ["main", "新开分支"]);
});

test("standing: a failing check, a green pull request, commits not pushed (quiet while minutes old), a step the reply leaves, work not committed", () => {
  const facts = {
    ahead: [{ branch: "feat/a", ahead: 2, newestAt: "2026-10-18T09:00:00Z" }, { branch: "feat/b", ahead: 1, newestAt: "2026-10-18T09:58:00Z" }],
    prs: [{ number: 32, branch: "feat/a", green: false, failing: ["scan"] }, { number: 43, branch: "feat/c", green: true, failing: [] }],
  };
  const s = standingOf("改动等你看过再提交。\n还剩你手动做的几件：\n- 在 Actions 里发 npm\n- 上传 CWS", facts, NOW);
  assert.deepEqual(s.map((x) => x.key), ["fail:32:scan", "green:43", "unpushed:feat/a", "unpushed:feat/b", "step:在 Actions 里发 npm；上传 CWS", "uncommitted:改动等你看过再提交。"]);
  assert.equal(s.find((x) => x.key === "unpushed:feat/b").quiet, true, "a commit two minutes old is about to be pushed");
  assert.equal(standingOf("", NO_FACTS, NOW).length, 0);
});

test("standing: a branch another open session works on is that session's to act on: its steps are named with where, carry no buttons and never lead", () => {
  const facts = {
    ahead: [{ branch: "feat/a", ahead: 2, newestAt: "2026-10-18T09:00:00Z" }, { branch: "feat/mine", ahead: 1, newestAt: "2026-10-18T09:00:00Z" }],
    prs: [{ number: 32, branch: "feat/a", green: true, failing: [] }, { number: 33, branch: "feat/a", green: false, failing: ["scan"] }],
    elsewhere: [{ branch: "feat/a", where: "geml-agent-runtime" }],
  };
  const s = standingOf("做完了。", facts, NOW);
  const by = (k) => s.find((x) => x.key === k);
  for (const k of ["green:32", "fail:33:scan", "unpushed:feat/a"]) {
    assert.deepEqual(by(k).options, [], `${k}: no buttons here`);
    assert.equal(by(k).quiet, true, `${k}: never leads here`);
  }
  assert.equal(by("green:32").text, "可合并：#32（检查全部通过） · 在另一个会话（geml-agent-runtime）");
  assert.equal(by("unpushed:feat/a").short, "推送 feat/a（在另一个会话）");
  assert.deepEqual(by("unpushed:feat/mine").options, ["推送", "暂不"], "a branch no other open session works on keeps its buttons");
  assert.equal(leadOf({ reply: "做完了。", standing: s, memory: NO_MEMORY }).key, "unpushed:feat/mine", "only this session's own step leads");
  const card = nowRows({ reply: "", standing: s, memory: NO_MEMORY }).find((r) => r.key === "now-green:32");
  assert.deepEqual(card.actions, [], "the board's card has no buttons either");
  const line = bandLine({ lead: null, standing: s, memory: NO_MEMORY, reply: "", awayMs: null });
  assert.ok(!line.steps.some((x) => x.key === "green:32" || x.key === "unpushed:feat/a"), "nor the band's");
});

test("lead: this reply's asks first; then a failure new to the person, then a new step; never the same line twice running", () => {
  const facts = { ahead: [], prs: [{ number: 32, branch: "feat/a", green: false, failing: ["scan"] }] };
  const standing = standingOf("要推吗？", facts, NOW);
  assert.equal(leadOf({ reply: "要推吗？", standing, memory: NO_MEMORY, asked: [{ question: "要推吗？", options: ["推", "暂不"] }] }).kind, "ask");
  assert.equal(leadOf({ reply: "要推吗？", standing, memory: NO_MEMORY }).kind, "maybe", "the same question, not registered: a hint");
  const broken = leadOf({ reply: "做完了。", standing: standingOf("做完了。", facts, NOW), memory: NO_MEMORY });
  assert.equal(broken.kind, "broken");
  assert.equal(leadOf({ reply: "做完了。", standing: standingOf("做完了。", facts, NOW), memory: { ...NO_MEMORY, shown: ["fail:32:scan"] } }), null, "it led once already");
  assert.equal(leadOf({ reply: "做完了。", standing: standingOf("做完了。", facts, NOW), memory: { ...NO_MEMORY, lastLead: broken.text } }), null);
  const again = leadOf({ reply: "做完了。\n\n上一个问题还在等你：要不要重写历史去掉 e44c70ba？", standing: [], memory: NO_MEMORY });
  assert.equal(again.kind, "maybe", "a reply re-asking an older question, not registered: a hint of it");
  assert.match(again.text, /^可能待决定：要不要重写历史去掉 e44c70ba/);
});

test("memory: what led is shown, each condition ages; a question the reply only reminds of is not kept, nor counted, nor a card", () => {
  const reply = "做完了。上一条里的事还等你定：文档稿批不批。";
  const standing = standingOf(reply, { ahead: [{ branch: "main", ahead: 1, newestAt: "2026-10-18T08:00:00Z" }], prs: [] }, NOW);
  const lead = leadOf({ reply: "做完了。", standing, memory: NO_MEMORY });
  const m = remember(NO_MEMORY, { standing, lead });
  assert.deepEqual(m, { shown: ["unpushed:main"], age: { "unpushed:main": 1 }, lastLead: lead.text });
  // A memory kept by an earlier version, with the reminders it gathered: they are read no more.
  const old = { ...m, backlog: ["上一条里的事还等你定：文档稿批不批。"] };
  assert.doesNotMatch(bandLine({ lead: null, standing: [], memory: old, reply, awayMs: null })?.text ?? "", /待决定/);
  assert.deepEqual(nowRows({ reply, standing: [], memory: old }), [], "no card on the work items tab, with nothing to press");
});

test("the line: lead and steps still owed, in one row; how long the person was away and a recap of the reply are never said", () => {
  const facts = { ahead: [{ branch: "feat/gemworks", ahead: 2, newestAt: "2026-10-18T08:00:00Z" }], prs: [{ number: 32, branch: "x", green: true, failing: [] }] };
  const reply = "定了，图标那批已提交 2f501ff5，还没推送。\n\n要推到 origin 吗？";
  const standing = standingOf(reply, facts, NOW);
  const lead = leadOf({ reply, standing, memory: NO_MEMORY, asked: [{ question: "要推到 origin 吗？", options: ["推", "暂不"] }] });
  const roomy = bandLine({ lead, standing: [], memory: NO_MEMORY, reply, awayMs: 3 * 3_600_000 });
  assert.match(roomy.text, /^待决定：.*要推到 origin 吗/, "back after hours: the question, nothing about the time away");
  const line = bandLine({ lead, standing, memory: NO_MEMORY, reply, awayMs: 3 * 3_600_000 });
  assert.match(line.text, /^待决定：.*要推到 origin 吗/);
  assert.deepEqual(line.options, ["推", "暂不"]);
  assert.deepEqual(line.steps.map((x) => x.short), ["合并 #32", "推送 feat/gemworks"], "the other steps only the person takes: buttons of their own beside the answers");
  assert.doesNotMatch(line.text, /还差你/, "a step with a button is not named twice");
  assert.ok(cells(line.text) + cells([...line.options, ...line.steps.map((x) => x.short)].map((o) => `[${o}]`).join(" ")) + 1 <= WIDTH, "one row");
  assert.deepEqual(stepPressables(line.steps).map((p) => [p.label, p.action]), [
    ["合并 #32", { op: "say", text: "合并 #32", confirm: { question: "合并 #32？此操作不可撤销。", yes: "合并" } }],
    ["推送 feat/gemworks", { op: "say", text: "推送 feat/gemworks", confirm: { question: "推送 feat/gemworks？提交将对仓库的其他人可见。", yes: "推送" } }],
  ]);
  // A commit just made: its push is a button at once, though it does not lead.
  const fresh = standingOf("", { ahead: [{ branch: "feat/x", ahead: 1, newestAt: new Date(NOW - 60_000).toISOString() }], prs: [] }, NOW);
  assert.equal(leadOf({ reply: "", standing: fresh, memory: NO_MEMORY }), null, "young: it does not lead");
  assert.deepEqual(bandLine({ lead: null, standing: fresh, memory: NO_MEMORY, reply: "", awayMs: 0 }), { text: "待推送：feat/x · 1 个提交", options: [], lead: null, steps: fresh }, "one step: the line says it");
  // A reload says which version it brings and which runs now.
  const due = standingOf("", { ahead: [], prs: [], reload: true, versions: { running: "0.2.32", synced: "0.2.35" } }, NOW);
  assert.deepEqual([due[0].text, due[0].options], ["待重载：0.2.35（运行 0.2.32）", ["重载插件"]]);
  assert.equal(bandLine({ lead: null, standing: due, memory: NO_MEMORY, reply: "", awayMs: 0 }).text, "待重载：0.2.35（运行 0.2.32）");
  assert.equal(standingOf("", { ahead: [], prs: [], reload: true, versions: { running: "0.2.32", synced: "0.2.35" } }, NOW, undefined, { reloadHere: false })[0].text, "待重载：0.2.35（运行 0.2.32）· 需在本机");
  assert.equal(bandLine({ lead: null, standing: [...due, ...fresh], memory: NO_MEMORY, reply: "", awayMs: 0 }).text, "待处理", "several steps: what their buttons are");
  // Over a remote connection a reload is named, with no button that cannot work.
  const remote = standingOf("", { ahead: [], prs: [], reload: true }, NOW, undefined, { reloadHere: false });
  assert.deepEqual([remote[0].short, remote[0].options], ["本机重载插件", []]);
  assert.deepEqual(bandLine({ lead: leadOf({ reply: "", standing: remote, memory: NO_MEMORY }), standing: remote, memory: NO_MEMORY, reply: "", awayMs: 0 }).options, []);
  assert.deepEqual(stepPressables(standingOf("", { ahead: [], prs: [], reload: true }, NOW)).map((p) => p.action), [{ op: "command", command: "reload-plugins" }]);
  assert.equal(bandLine({ lead: null, standing: [], memory: NO_MEMORY, reply: "做完了，分三个提交留在本地，没有推送。\n\n细节如下。", awayMs: 2 * 3_600_000 }), null, "back after hours with nothing to do: no line, no recap of the reply");
  assert.equal(bandLine({ lead: null, standing: [], memory: NO_MEMORY, reply: "", awayMs: 0 }), null, "nothing to say, no line");
});

test("the line fades: a condition rides along for its first turns, then only the board has it, unless the person comes back to it", () => {
  const facts = { ahead: [], prs: [{ number: 32, branch: "x", green: true, failing: [] }] };
  const standing = standingOf("", facts, NOW);
  const aged = { ...NO_MEMORY, shown: ["green:32"], age: { "green:32": 9 } };
  assert.equal(bandLine({ lead: null, standing, memory: aged, reply: "", awayMs: 0 }), null, "seen and left: faded");
  assert.equal(bandLine({ lead: null, standing, memory: aged, reply: "", awayMs: 5 * 3_600_000 }), null, "a green pull request left for days stays faded, back or not");
  const unpushed = standingOf("", { ahead: [{ branch: "main", ahead: 1, newestAt: "2026-10-18T01:00:00Z" }], prs: [] }, NOW);
  const back = bandLine({ lead: null, standing: unpushed, memory: { ...NO_MEMORY, shown: ["unpushed:main"], age: { "unpushed:main": 9 } }, reply: "", awayMs: 5 * 3_600_000 });
  assert.deepEqual([back.text, back.steps.map((x) => x.short)], ["待推送：main · 1 个提交", ["推送 main"]], "work not pushed comes back once on return, a button");
});

test("presses: an answer or a step goes as the person's own words, whole; 看看 opens the board; a reload is copied", () => {
  const p = (lead, options) => pressablesFor(lead, options).map((x) => [x.label, x.action, x.primary === true]);
  assert.deepEqual(p({ key: "green:43", kind: "you", text: "", options: ["合并"] }, ["合并"]), [["合并", { op: "say", text: "合并 #43", confirm: { question: "合并 #43？此操作不可撤销。", yes: "合并" } }, true]], "a merge cannot be taken back: asked first");
  assert.deepEqual(p({ key: "unpushed:feat/x", kind: "you", text: "", options: [] }, ["推送", "暂不"]), [["推送", { op: "say", text: "推送 feat/x", confirm: { question: "推送 feat/x？提交将对仓库的其他人可见。", yes: "推送" } }, true], ["暂不", { op: "say", text: "先不推送 feat/x，等我说再推。", dismiss: "unpushed:feat/x", toast: "已暂缓 feat/x，可在看板「已暂缓」里恢复" }, false]]);
  assert.deepEqual(p({ key: "fail:32:scan,CI", kind: "broken", text: "", options: [] }, ["查看日志"])[0][1], { op: "say", text: "看下 #32 失败的 scan、CI 日志" });
  assert.deepEqual(p(null, ["详情"])[0][1], { op: "open-board", tab: "items" });
  assert.deepEqual(p({ key: "reload", kind: "you", text: "", options: [] }, ["重载插件"])[0][1], { op: "command", command: "reload-plugins" });
  assert.deepEqual(p({ key: "ask:q", kind: "ask", text: "", options: [], question: "用 A 方案还是 B 方案？" }, ["A 方案", "B 方案"])[1][1], { op: "say", text: "用 A 方案还是 B 方案？：B 方案", decisions: ["用 A 方案还是 B 方案？：B 方案"] }, "the answer says what it answers, and is the decision it records");
});

test("此刻 on the board: every registered ask with its answers, and every step", () => {
  const facts = { ahead: [{ branch: "main", ahead: 1, newestAt: "2026-10-18T08:00:00Z" }], prs: [] };
  const reply = "还要你定两件事：\n1. 新分支要不要开 PR？\n2. #32 关不关？";
  const asked = [{ question: "新分支要不要开 PR？", options: ["要", "不要"] }, { question: "#32 关不关？", options: ["关", "不关"] }];
  const rows = nowRows({ reply, standing: standingOf(reply, facts, NOW), memory: NO_MEMORY, asked });
  assert.deepEqual(rows.map((r) => r.kind === "section" ? `§${r.text}` : `${r.verb} ${r.title}`), ["§此刻", "决定 新分支要不要开 PR？", "决定 #32 关不关？", " 待推送：main · 1 个提交"]);
  assert.deepEqual(nowRows({ reply: "", standing: [], memory: NO_MEMORY }), []);
});

test("news for the model: a check that started failing, a pull request gone green or gone", () => {
  const before = { ahead: [], prs: [{ number: 32, branch: "a", green: false, failing: [] }, { number: 41, branch: "b", green: true, failing: [] }] };
  const now = { ahead: [], prs: [{ number: 32, branch: "a", green: false, failing: ["scan"] }, { number: 43, branch: "c", green: true, failing: [] }] };
  assert.deepEqual(newsOf(before, now), ["#32 的 scan 失败", "#41 已不再开着（合并或关闭）"]);
  assert.deepEqual(newsOf(now, now), []);
});

test("what became of a request: the reply's first whole sentence, past a line cut from the front", () => {
  assert.equal(outcomeOf("已提交到 feat/gemworks：2f501ff5。\n\n细节如下。"), "已提交到 feat/gemworks：2f501ff5。");
  assert.equal(outcomeOf("个码，每个后面是它\n25 个码全部归并好了。", true), "25 个码全部归并好了。");
});

test("a step already pressed shows what became of it, not its buttons: 回车发送 while it waits in the prompt box, 进行中 once sent; 重载插件 is the command", () => {
  const standing = [{ key: "green:32", kind: "you", short: "合并 #32", text: "只差你 #32 全绿，可以合并", options: ["合并"] }];
  const fresh = nowRows({ reply: "", standing, memory: NO_MEMORY });
  assert.deepEqual(fresh[1].actions.map((a) => a.action), [{ op: "say", text: "合并 #32", confirm: { question: "合并 #32？此操作不可撤销。", yes: "合并" } }]);
  const filled = nowRows({ reply: "", standing, memory: NO_MEMORY, queued: [{ text: "合并 #32", entered: false }] });
  assert.deepEqual([filled[1].actions, filled[1].detail], [[], ["回车发送 合并 #32"]]);
  const doing = nowRows({ reply: "", standing, memory: NO_MEMORY, queued: [{ text: "合并 #32", entered: true }] });
  assert.deepEqual(doing[1].detail, ["进行中 合并 #32"]);
  // The person sends a prompt: the press whose words it is, as they stood, is entered; one left in the box goes.
  const waiting = [{ text: "合并 #32", entered: false }, { text: "先不提交，改动先留着。", entered: false }, { text: "推 feat/x", entered: true }];
  assert.deepEqual(queuedSent(waiting, "合并 #32\n"), [{ text: "合并 #32", entered: true }, { text: "推 feat/x", entered: true }]);
  assert.deepEqual(queuedSent(waiting, "合并 #32，顺便删分支"), [{ text: "推 feat/x", entered: true }], "words changed before sending are the person's own");
  // A press that sent its words itself: 排队中 until they go in; a prompt of the person's ahead of them leaves it on its way.
  const onWay = nowRows({ reply: "", standing, memory: NO_MEMORY, queued: [{ text: "合并 #32", entered: false, sent: true }] });
  assert.deepEqual([onWay[1].actions, onWay[1].detail], [[], ["排队中 合并 #32"]]);
  const sentOne = [{ text: "合并 #32", entered: false, sent: true }];
  assert.deepEqual(queuedSent(sentOne, "先看下日志"), sentOne, "something else typed first: still on its way");
  assert.deepEqual(queuedSent(sentOne, "合并 #32"), [{ text: "合并 #32", entered: true, sent: true }]);
  const reload = pressablesFor({ key: "reload", kind: "you", text: "重载插件", options: ["重载插件"] }, ["重载插件"]);
  assert.deepEqual(reload[0].action, { op: "command", command: "reload-plugins" });
  assert.equal(spokenOf(reload[0].action), "/reload-plugins");
});

test("暂不 on a step names the step: pressing it on one card settles that card alone, and the session hears which", () => {
  const reply = "这些改动还没提交，等你看过再说。";
  const standing = standingOf(reply, { ahead: [{ branch: "feat/x", ahead: 2, newestAt: "2026-10-18T01:00:00Z" }], prs: [] }, NOW);
  const cards = (queued) => nowRows({ reply, standing, memory: NO_MEMORY, queued }).filter((r) => r.kind === "card");
  assert.deepEqual(cards([]).map((r) => r.actions.find((a) => a.label === "暂不").action), [
    { op: "say", text: "先不推送 feat/x，等我说再推。", dismiss: "unpushed:feat/x", toast: "已暂缓 feat/x，可在看板「已暂缓」里恢复" },
    { op: "say", text: "先不提交，改动先留着。" },
  ], "a branch is held until the person says; the changes, for this reply");
  assert.deepEqual(cards([{ text: "先不提交，改动先留着。", entered: true }]).map((r) => [r.actions.length, r.detail]), [[2, []], [0, ["进行中 先不提交，改动先留着。"]]]);
});

test("a branch held back stays held while it is ahead, a pull request while it is open, red or green; a hold is let go once its thing is gone, and never on a list the repository could not be asked for", () => {
  const facts = {
    ahead: [{ branch: "feat/held", ahead: 96, newestAt: "2026-10-18T01:00:00Z" }, { branch: "feat/other", ahead: 2 }],
    prs: [{ number: 41, branch: "feat/c", green: true, failing: [] }, { number: 32, branch: "feat/a", green: false, failing: ["scan"] }],
  };
  const list = ["unpushed:feat/held", "unpushed:feat/pushed", "green:41", "green:32", "green:7", "tools:web_fetch"];
  const { branches, prs, dismissed } = heldSteps(list, facts);
  assert.deepEqual(branches, [{ branch: "feat/held", ahead: 96, newestAt: "2026-10-18T01:00:00Z" }]);
  assert.deepEqual(prs.map((p) => p.number), [32, 41], "by number");
  assert.deepEqual(dismissed, ["unpushed:feat/held", "green:41", "green:32", "tools:web_fetch"], "the pushed branch and the closed pull request let go; a red one stays held; what is not a hold stays");
  assert.deepEqual(heldSteps(list, { ...facts, ahead: [], prs: [], unread: ["ahead", "prs"] }).dismissed, list, "git and gh could not be asked: nothing is let go");
  const standing = standingOf("", facts, NOW);
  assert.deepEqual(standing.filter((s) => !dismissed.includes(s.key)).map((s) => s.key), ["fail:32:scan", "unpushed:feat/other"], "a held branch or pull request raises no card; a held one's failing check still does");
});

test("暂不 on a green pull request holds it until the person says", () => {
  const card = standingOf("", { ahead: [], prs: [{ number: 43, branch: "feat/c", green: true, failing: [] }] }, NOW)[0];
  assert.deepEqual(card.options, ["合并", "暂不"]);
  assert.deepEqual(pressablesFor({ key: card.key, kind: card.kind, text: card.text, options: card.options }, card.options)[1].action, { op: "say", text: "先不合并 #43，等我说再合。", dismiss: "green:43", toast: "已暂缓 #43，可在看板「已暂缓」里恢复" });
});

test("a version bumped and not committed is a step from the fact: it rides along, never leads, does not fade, and its press says 提交改动", () => {
  const facts = { ahead: [], prs: [], bump: { version: "0.2.46", path: "integrations/gemworks/.claude-plugin/plugin.json" } };
  const standing = standingOf("改好了，还没提交。", facts, NOW);
  assert.deepEqual(standing.map((s) => [s.key, s.text, s.options, s.quiet ?? false]), [["uncommitted:v:0.2.46", "待提交：0.2.46", ["提交", "暂不"], true]], "the fact stands in for the reply's words");
  assert.equal(leadOf({ reply: "改好了，还没提交。", standing, memory: NO_MEMORY }), null, "it never leads");
  const aged = { ...NO_MEMORY, age: { "uncommitted:v:0.2.46": 9 } };
  const line = bandLine({ lead: null, standing, memory: aged, reply: "", awayMs: 0 });
  assert.deepEqual([line.text, line.steps.map((x) => x.short)], ["待提交：0.2.46", ["提交改动"]], "turns later it is still there");
  assert.deepEqual(stepPressables(standing).map((p) => [p.label, p.action]), [["提交改动", { op: "say", text: "提交改动" }]]);
});

test("an answer to a registered question carries the decision it makes; a deferral carries none; a step's press carries none", () => {
  const lead = { key: "ask:q", kind: "ask", text: "", options: ["推", "暂不"], question: "要推到 origin 吗？" };
  const ps = pressablesFor(lead, ["推", "暂不"]);
  assert.deepEqual(ps[0].action, { op: "say", text: "要推到 origin 吗？：推", decisions: ["要推到 origin 吗？：推"] });
  assert.equal(ps[1].action.decisions, undefined, "暂不 decides nothing");
  assert.equal(stepPressables(standingOf("", { ahead: [{ branch: "feat/x", ahead: 1 }], prs: [] }, NOW))[0].action.decisions, undefined);
});

test("the questions a prompt leaves open before any judgement: those its lines name and those picked are answered, every other stays", () => {
  const q = (question) => ({ question, options: ["好", "不好"] });
  const asks = [q("放在哪？"), q("怎么改？"), q("复制吗？")];
  const left = (picks, said) => openAfter(asks, picks, said).map((x) => x.question);
  assert.deepEqual(left([], "会话页 决定 前面"), ["放在哪？", "怎么改？", "复制吗？"], "typed, naming none: all stay for the judgement, the one shown too");
  assert.deepEqual(left(["好", null, null], "放在后面吧"), ["怎么改？", "复制吗？"], "one picked on the band is answered");
  assert.deepEqual(left([], "放在哪？：前面\n复制吗？：不复制"), ["怎么改？"], "lines pasted back answer the questions they name");
  assert.deepEqual(left([], "提交改动"), ["放在哪？", "怎么改？", "复制吗？"], "a step pressed answers none");
  assert.deepEqual(left([], "放在哪？：前面"), ["怎么改？", "复制吗？"], "an answer pressed answers its question");
  assert.deepEqual(left(["好", "不好", "好"], "放在哪？：好\n怎么改？：不好\n复制吗？：好"), [], "all picked: none left");
  assert.deepEqual(openAfter([q("推吗？")], [], "推吗？：推"), [], "one question, its answer pressed");
});

test("the questions a turn leaves: its own first, then those still open from before; one asked again once, as now worded; one answered meanwhile not at all", () => {
  const q = (question, options = ["好", "不好"]) => ({ question, options });
  const names = (xs) => xs.map((x) => x.question);
  assert.deepEqual(names(asksAfterTurn([q("初稿哪几句不对？")], [q("三个开头哪个好？")], [])), ["初稿哪几句不对？", "三个开头哪个好？"], "the turn's own first");
  assert.deepEqual(asksAfterTurn([q("推吗？", ["推", "先不推"])], [q("推吗？")], []), [q("推吗？", ["推", "先不推"])], "asked again: once, as now worded");
  assert.deepEqual(names(asksAfterTurn([q("推吗？")], [q("合并吗？")], ["推吗？"])), ["合并吗？"], "answered while the turn ran: not asked again");
  assert.deepEqual(asksAfterTurn([], [], []), [], "none");
  // Work items side by side, each with its own open questions: the item this turn worked on leads the ones carried.
  const design = { question: "样稿行吗？", options: ["行", "不行"], item: "design1" };
  const bug = { question: "修好了吗？", options: ["好了", "没好"], item: "bug1" };
  const loose = q("要推吗？");
  assert.deepEqual(names(asksAfterTurn([q("初稿哪几句不对？")], [design, loose, bug], [], "bug1")), ["初稿哪几句不对？", "修好了吗？", "样稿行吗？", "要推吗？"], "the turn's own, then its item's, then the rest in their order");
  assert.deepEqual(names(asksAfterTurn([], [design, bug], [])), ["样稿行吗？", "修好了吗？"], "no item this turn: carried in their order");
});

test("a replay of 10-30: a question per turn, each typed answer settling the newest, leaves nothing behind once every turn's change is judged", () => {
  // Each turn registers one question and the person's next prompt answers it by typing. The judgement settles the
  // question the prompt answers, wherever it stands; before, typing settled only the oldest and the band ran behind.
  const turns = ["三个开头读下来，哪个让你想往下读？", "初稿读下来，哪几句读着不对？", "11-26 复测，要我定个提醒吗？"].map((question) => ({ question, options: ["好", "不好"] }));
  let left = [{ question: "按这个骨架写三个开头给你挑？", options: ["按这个写", "我先补几句原话"] }];
  for (const asked of turns) {
    const asks = asksAfterTurn([asked], left, []);
    const open = openAfter(asks, [], "（打字回答）");
    const settled = [asked.question, ...(open.length > 1 ? [open[open.length - 1].question] : [])]; // the newest, and the old one the prompt leaves behind
    left = open.filter((x) => !settled.includes(x.question));
  }
  assert.deepEqual(left, [], "the band asks nothing already answered");
});
