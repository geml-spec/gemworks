import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANYWHERE_FOLDED, closeEvent, COACH_FLOWS, coachBand, doingNote, flowsIn, goneOnAfterTurn, goneOnSent, growthDays, GROWTH_SHOWN, goneOnNote, holdEvent, itemHistory, ledgerCardRows, manualRows, turnWords, itemProgress, metOf, pressEvent, readCoachFlow, stripText, takeOutEvents, turnItem, ruleItem, WORK_SHOWN, workContext, workEvents, workItemsOf, workPrompt, workRows } from "../../dist/shell/coach.js";
import { parseLog, summarize } from "../../dist/core/session-log.js";
import { wordsFor } from "../../dist/shell/text.js";

const t = wordsFor("zh");
const flows = COACH_FLOWS.map((name) => readCoachFlow(name, readFileSync(new URL(`../../flows/starter/${name}.geml`, import.meta.url), "utf8")));
const flow = (name) => flows.find((f) => f.name === name);
const m = (step, over = {}) => ({ step, at: "2026-10-23T09:00:00Z", turn: 1, ...over });
const item = (over) => ({ id: "a1", flow: "bugfix", title: "导出跳过不留", state: "confirm", needs: "你按一次跳过", goal: "跳过不留文件", status: "open", at: "2026-10-23T10:00:00Z", session: "s1", met: [m("reproduce"), m("rootcause"), m("failtest"), m("fix"), m("verify")], next: "", ...over });

test("the flows the plugin ships: 新设计, 新功能, bugfix, 优化, 线上事故, 代码审查, 调研选型, 重构, 文档, 数据分析, each its states in order, each a requirement, the way back dashed", () => {
  assert.deepEqual(flows.map((f) => [f.name, f.title]), [["design", "新设计"], ["feature", "新功能"], ["bugfix", "bugfix"], ["optimize", "优化"], ["incident", "线上事故"], ["review", "代码审查"], ["research", "调研选型"], ["refactor", "重构"], ["docs", "文档"], ["analysis", "数据分析"]]);
  assert.deepEqual(flow("bugfix").states.map((s) => [s.title, s.need, s.final]), [["复现", "版本已确认", false], ["找根因", "说得出为什么坏", false], ["先写会失败的测试", "有一个现在会失败、能复现问题的测试", false], ["修", "一个猜测一版", false], ["验证", "测试通过", false], ["验收", "你按过说对", false], ["完成", "", true]]);
  for (const f of flows) assert.ok(f.states.at(-1).final && f.states.slice(0, -1).every((s) => !s.final && s.need !== "" && s.prevents !== ""), `${f.name}: every step a requirement and a pitfall, the last one final`);
  const added = ["incident", "review", "research", "refactor", "docs", "analysis"];
  for (const n of added) assert.ok(flow(n).states.filter((s) => s.judge === "you").every((s) => s.answers?.length === 2), `${n}: a step the person judges names its two answers`);
  assert.deepEqual(added.map((n) => flow(n).edges.filter((e) => e.back).map((e) => [e.from, e.to])), [
    [["recovered", "mitigate"]], [["approve", "rest"]], [["decide", "options"]], [["confirm", "steps"]], [["confirm", "write"]], [["confirm", "question"]],
  ], "each new flow's way back from the person's step");
  assert.deepEqual(flow("bugfix").edges.filter((e) => e.back).map((e) => [e.from, e.to, e.label]), [["confirm", "reproduce", "你说没好"]]);
  assert.deepEqual(flow("design").states.map((s) => s.title), ["讨论", "需求", "出样稿", "评论", "你点头", "完成"]);
  assert.equal(readCoachFlow("x", "=== meta\ntitle = \"x\"\n===\n"), undefined, "no diagram: no flow");
  assert.equal(readCoachFlow("x", "=== diagram {#flow format=geml-statechart}\n{ not json\n===\n"), undefined);
});

test("需求 comes before any mockup: the first step of 新功能, between 讨论 and 出样稿 in 新设计; the person's to judge, its two answers, dated so that work already past it owes nothing", () => {
  const settled = (name) => flow(name).states.find((s) => s.id === "settle");
  for (const name of ["feature", "design"]) {
    const s = settled(name);
    assert.deepEqual([s.title, s.need, s.judge, s.prevents, s.answers, s.since, s.background], ["需求", "起草好、你评审过：参照物、定义存在哪、现状、不做什么、怎么验收，五项都有答案", "you", "照着猜的去做，做出来不是你要的；现状只看到一半，简报写错", ["定了", "还有没定的"], "2026-12-11", undefined], name);
    const order = flow(name).states.map((x) => x.id);
    assert.equal(order.indexOf("settle") + 1, order.indexOf("mockup"), `${name}: right before the mockup`);
    assert.ok(flow(name).edges.some((e) => e.from === "settle" && e.to === "mockup" && !e.back), `${name}: and on to it`);
  }
  assert.equal(flow("feature").states[0].id, "settle", "新功能 starts there");
  assert.deepEqual(flow("feature").edges.filter((e) => e.label === "方向不对").map((e) => [e.from, e.to, e.back]), [["confirm", "settle", true]], "and comes back there when the direction was wrong");
  assert.deepEqual(flow("design").edges.filter((e) => e.back).map((e) => [e.from, e.to, e.label]), [["approve", "mockup", "你要改"], ["approve", "settle", "方向不对"]], "新设计 too: changes go back one step, a wrong direction back to 定稿");
  assert.deepEqual(flow("design").states.slice(0, 3).map((s) => s.id), ["discuss", "settle", "mockup"]);
  assert.ok(flow("design").edges.some((e) => e.from === "discuss" && e.to === "settle" && !e.back));
  for (const name of COACH_FLOWS.filter((n) => n !== "feature" && n !== "design")) assert.equal(settled(name), undefined, `${name} keeps its steps`);
  // A new item stands at it, the person's turn; one that had its mockup, or its direction, agreed before the day does not.
  const fresh = itemProgress({ met: [] }, flow("feature"));
  assert.deepEqual([fresh.here, fresh.whose], ["settle", "you"]);
  const on = (day) => (step) => ({ step, at: `${day}T09:00:00Z`, turn: 1 });
  assert.equal(itemProgress({ met: [on("2026-12-10")("mockup")] }, flow("feature")).here, "build");
  assert.equal(itemProgress({ met: [on("2026-12-10")("discuss")] }, flow("design")).here, "mockup");
  assert.equal(itemProgress({ met: [on("2026-12-11")("discuss")] }, flow("design")).here, "settle");
  assert.deepEqual(itemProgress({ met: [on("2026-12-11")("mockup")] }, flow("feature")).cells[0], { id: "settle", cell: "skipped" }, "skipped since: it reminds");
});

test("every step says who judges it and what it prevents; a step the person judges may name its buttons' words", () => {
  assert.deepEqual(flow("feature").states.filter((s) => !s.final).map((s) => [s.title, s.need, s.judge, s.prevents]), [
    ["需求", "起草好、你评审过：参照物、定义存在哪、现状、不做什么、怎么验收，五项都有答案", "you", "照着猜的去做，做出来不是你要的；现状只看到一半，简报写错"],
    ["方案", "有界面给样稿，没界面给做法；你看过说行", "you", "做出来不是你要的，返工最贵"], ["实现", "一个模块一版", "model", "一次改太多，出了错找不到在哪"],
    ["验证", "测试通过", "fact", "说做完了，其实跑不起来"], ["评论", "各视角挑过刺，每条你都挑过", "fact", "自己写的代码自己审，意图偏差和安全漏洞看不出来"], ["验收", "你用过说对", "you", "测试过了，但不是你要的样子"],
  ]);
  assert.deepEqual(flow("feature").edges.filter((e) => e.back).map((e) => [e.to, e.label]), [["build", "你说不对"], ["settle", "方向不对"]]);
  assert.deepEqual(flow("optimize").states.map((s) => [s.id, s.judge]).slice(0, 4), [["baseline", "fact"], ["change", "model"], ["measure", "fact"], ["confirm", "you"]]);
  assert.equal(flow("optimize").states[2].need, "数字比基线好，测试照样通过");
  assert.deepEqual([flow("design").states[4].answers, flow("bugfix").states[5].answers], [["行", "要改"], null]);
});

test("a project's own flow takes who judges a step, what it prevents and its words from the shipped step of the same id; a step of its own is the model's", () => {
  const own = readCoachFlow("bugfix", [
    "=== diagram {#flow format=geml-statechart caption=\"bugfix\"}",
    JSON.stringify({ initial: "reproduce", states: { reproduce: { title: "复现", description: "版本已确认" }, gates: { title: "过三道门", description: "三项都过" }, confirm: { title: "你确认", description: "你按过说对" }, done: { title: "完成", final: true } },
      transitions: [{ from: "reproduce", to: "gates" }, { from: "gates", to: "confirm" }, { from: "confirm", to: "done" }] }),
    "===",
  ].join("\n"), flow("bugfix"));
  assert.deepEqual(own.states.map((s) => [s.id, s.judge, s.prevents !== ""]), [["reproduce", "model", true], ["gates", "model", false], ["confirm", "you", true], ["done", "model", false]]);
});

test("an older event names only the state it stood in: every step before it is met; at a final state every step is", () => {
  const bug = flow("bugfix");
  assert.deepEqual(metOf({ state: "confirm", at: "2026-10-01T00:00:00Z", turn: 3 }, bug).map((x) => x.step), ["reproduce", "rootcause", "failtest", "fix", "verify"]);
  assert.deepEqual(metOf({ state: "done", at: "2026-10-01T00:00:00Z", turn: 3 }, bug).map((x) => x.step), ["reproduce", "rootcause", "failtest", "fix", "verify", "confirm"]);
  assert.deepEqual(metOf({ state: "nowhere", at: "2026-10-01T00:00:00Z", turn: 3 }, bug), []);
  assert.deepEqual(metOf({ state: "confirm", at: "2026-10-01T00:00:00Z", turn: 3 }, undefined), [], "its flow unread: nothing met");
  const log = [{ t: "session", id: "s1", host: "claude-code", at: "2026-10-01T00:00:00Z" }, { t: "item", turn: 3, at: "2026-10-01T00:00:00Z", id: "ozl", flow: "bugfix", title: "旧的", state: "confirm", needs: "", goal: "", status: "open" }];
  const [old] = workItemsOf([summarize(parseLog(log.map((e) => JSON.stringify(e)).join("\n")))], flows);
  assert.deepEqual([itemProgress(old, bug).here, itemProgress(old, bug).whose], ["confirm", "you"]);
});

test("a session's log keeps its work item events; the items as they stand are the newest event of each id, whichever session wrote it", () => {
  const log = (id, lines) => [{ t: "session", id, host: "claude-code", at: "2026-10-23T09:00:00Z" }, ...lines].map((e) => JSON.stringify(e)).join("\n");
  const ev = (at, over) => ({ t: "item", turn: 1, at, id: "a1", flow: "bugfix", title: "导出", state: "fix", needs: "", goal: "", status: "open", ...over });
  const one = summarize(parseLog(log("s1", [ev("2026-10-23T10:00:00Z", {}), ev("2026-10-23T10:05:00Z", { state: "verify" })])));
  assert.deepEqual(one.items.map((e) => e.state), ["verify"], "the newest of an id in one session");
  const two = summarize(parseLog(log("s2", [ev("2026-10-23T10:10:00Z", { state: "confirm" }), ev("2026-10-23T09:30:00Z", { id: "b2", title: "对齐", flow: "optimize", state: "change" })])));
  assert.equal(summarize(parseLog(log("s3", [{ ...ev("2026-10-23T10:00:00Z", {}), status: "maybe" }]))).items, undefined, "an event that is no item is left out");
  const items = workItemsOf([one, two]);
  assert.deepEqual(items.map((i) => [i.id, i.state, i.session]), [["a1", "confirm", "s2"], ["b2", "change", "s2"]], "newest first, across sessions");
});

test("the work tool's items: steps met by id or title, where it stands follows from them; an update by id keeps what it does not say; every step met finishes it", () => {
  const on = [item({})];
  const r = workEvents({ items: [
    { title: "新的", flow: "feature", met: ["实现"], needs: "一个模块", goal: "能用", next: "跑测试" },
    { id: "#a1", title: "", flow: "bugfix", met: ["reproduce", "rootcause", "failtest", "fix", "verify", "confirm"], said: "好了" },
    { title: "x", flow: "release", met: [] },
    { title: "x", flow: "bugfix", met: ["nowhere"] },
    { id: "zz", title: "x", flow: "bugfix", met: [] },
    { title: " ", flow: "bugfix", met: [] },
    { id: "a1", title: "", flow: "bugfix", met: ["reproduce", "rootcause", "failtest", "fix", "verify", "confirm"] },
  ] }, flows, on, "2026-10-23T11:00:00Z", 4, (n) => `new${n}`);
  assert.deepEqual(r.events.map((e) => [e.id, e.flow, e.title, e.state, e.needs, e.goal, e.status, e.turn, e.next]), [
    ["new0", "feature", "新的", "verify", "一个模块", "能用", "open", 4, "跑测试"],
    ["a1", "bugfix", "导出跳过不留", "done", "你按一次跳过", "跳过不留文件", "done", 4, undefined],
  ]);
  assert.deepEqual(r.events[0].met, [{ step: "build", at: "2026-10-23T11:00:00Z", turn: 4 }], "the mockup skipped: not met");
  assert.deepEqual(r.events[1].met.map((x) => [x.step, x.turn, x.said]), [["reproduce", 1, undefined], ["rootcause", 1, undefined], ["failtest", 1, undefined], ["fix", 1, undefined], ["verify", 1, undefined], ["confirm", 4, "好了"]], "a step kept keeps when it was met; the person's step keeps their words");
  assert.deepEqual(r.errors, [
    "item 3: flow must be one of design, feature, bugfix, optimize, incident, review, research, refactor, docs, analysis",
    "item 4: bugfix has no step \"nowhere\" (reproduce, rootcause, failtest, fix, verify, confirm, done)",
    "item 5: no work item #zz is on the way",
    "item 6 has no title",
    "item 7: 验收 is the person's to meet: put what they said in `said`, or leave it for their press",
  ]);
  const kept = workEvents({ items: [{ id: "a1", title: "", flow: "bugfix", needs: "再看一眼" }] }, flows, on, "2026-10-23T12:00:00Z", 5, () => "x").events[0];
  assert.deepEqual([kept.met.map((x) => x.step), kept.state, kept.needs], [["reproduce", "rootcause", "failtest", "fix", "verify"], "confirm", "再看一眼"], "met left out: kept");
  const back = workEvents({ items: [{ id: "a1", title: "", flow: "bugfix", met: ["reproduce"] }] }, flows, on, "2026-10-23T12:00:00Z", 5, () => "x").events[0];
  assert.equal(back.state, "rootcause", "a way back is fewer steps met");
  // The project's flow changed since the item met its steps: one it no longer has is kept as it was, and the item can still be closed.
  const changed = { ...flow("bugfix"), states: flow("bugfix").states.filter((s) => s.id !== "verify") };
  const old = [item({ status: "held" })];
  const closed = workEvents({ items: [{ id: "a1", title: "", flow: "bugfix", status: "done", said: "照这样" }] }, [changed], old, "2026-10-23T12:00:00Z", 5, () => "x");
  assert.deepEqual(closed.errors, []);
  assert.deepEqual([closed.events[0].status, closed.events[0].met.map((x) => x.step)], ["done", ["reproduce", "rootcause", "failtest", "fix", "verify"]]);
});

test("a press on a step the person judges: yes meets it; no goes the step's first way back, every step from there unmet; holding keeps the steps", () => {
  const bug = flow("bugfix");
  const yes = pressEvent(item({}), bug, "confirm", true, "2026-10-23T12:00:00Z", 7);
  assert.deepEqual([yes.status, yes.state, yes.met.at(-1)], ["done", "done", { step: "confirm", at: "2026-10-23T12:00:00Z", turn: 7, pressed: true }]);
  const no = pressEvent(item({}), bug, "confirm", false, "2026-10-23T12:00:00Z", 7);
  assert.deepEqual([no.status, no.state, no.met], ["open", "reproduce", []], "你说没好: back to 复现");
  const feat = pressEvent(item({ flow: "feature", met: [m("mockup"), m("build"), m("verify")] }), flow("feature"), "confirm", false, "x", 7);
  assert.deepEqual([feat.state, feat.met.map((x) => x.step)], ["build", ["mockup"]], "its first way back: 你说不对, to 实现");
  const held = holdEvent(item({}), true, "x", 7);
  assert.deepEqual([held.status, held.met.length, holdEvent(item({ status: "held" }), false, "x", 7).status], ["held", 5, "open"]);
});

test("what the model is told: the flows once, with their steps and who judges each; beside each prompt the items on the way, by id, with the steps met", () => {
  assert.match(workPrompt(flows), /`work` tool/);
  assert.match(workPrompt(flows), /bugfix bugfix: reproduce 复现 \(model\) → rootcause 找根因 \(model\) → failtest 先写会失败的测试 \(model\) → fix 修 \(model\) → verify 验证 \(fact\) → confirm 验收 \(you\);/);
  assert.match(workPrompt(flows), /incident 线上事故: triage 定级 \(model\) → mitigate 止血 \(model\) → recovered 确认恢复 \(you\) → postmortem 复盘 \(model\) → followup 跟进 \(model\);/);
  assert.match(workPrompt(flows), /only with their own words in `said`/);
  assert.deepEqual(workContext([item({}), item({ id: "b2", status: "done" })], flows), ["[gemworks] work items on the way: #a1 «导出跳过不留» (bugfix: met reproduce, rootcause, failtest, fix, verify; at confirm 验收, needs 你按一次跳过)"]);
  assert.deepEqual(workContext([], flows), []);
});

test("the work items tab: items by whose turn it is, each its steps as cells; the person's step its two buttons, the model's next step 开始执行 and 暂缓", () => {
  const rows = workRows([
    item({}),
    item({ id: "f2", flow: "feature", title: "回合结束补报", met: [m("build"), m("verify")], needs: "" }),
    item({ id: "d3", flow: "design", title: "流程手册", met: [m("discuss")], needs: "", next: "出工作项页样稿" }),
    item({ id: "e4", flow: "design", title: "别处的", met: [m("discuss")], next: "出样稿", session: "s2" }),
    item({ id: "h5", status: "held" }),
    item({ id: "b6", status: "dropped" }),
  ], flows, t, { own: "s1" });
  assert.deepEqual(rows.filter((r) => r.kind === "section").map((r) => [r.text, r.count, r.fold?.label]), [["待你处理", 2, undefined], ["我来", 2, undefined], ["已暂缓", 1, "展开"]]);
  const a1 = rows.find((r) => r.key === "work-a1");
  assert.deepEqual(a1.cells.map((c) => `${c.title}:${c.cell}`), ["复现:met", "找根因:met", "先写会失败的测试:met", "修:met", "验证:met", "验收:here", "完成:ahead"]);
  assert.deepEqual([a1.detail, a1.actions.map((b) => [b.label, b.action])], ["还需：你按一次跳过", [
    ["好了", { op: "work-meet", id: "a1", step: "confirm", yes: true, label: "好了" }], ["没好", { op: "work-meet", id: "a1", step: "confirm", yes: false, label: "没好" }],
  ]]);
  assert.deepEqual(rows.find((r) => r.key === "work-f2").cells.map((c) => c.cell), ["ahead", "skipped", "met", "met", "ahead", "here", "ahead"], "the critique, a background step, ahead and never where it stands; nor 定稿, which the flow gained after this item was past it");
  assert.equal(rows.find((r) => r.key === "work-f2").detail, "还需：你用过说对", "no needs: the step's own requirement");
  const d3 = rows.find((r) => r.key === "work-d3");
  assert.deepEqual([d3.detail, d3.actions.map((b) => [b.label, b.action.op])], ["下一步：出工作项页样稿", [["开始执行", "work-go-on"], ["标为完成", "work-close"], ["暂缓", "work-hold"]]]);
  const e4 = rows.find((r) => r.key === "work-e4");
  assert.deepEqual([e4.detail, e4.actions.map((b) => b.label)], ["下一步：出样稿 · 在其他会话中", ["转到本会话", "标为完成", "暂缓"]], "another session's next step: no 开始执行 here, but it can be taken over");
  assert.equal(rows.find((r) => r.key === "work-h5"), undefined, "the held group folded");
  const opened = workRows([item({ id: "h5", status: "held" })], flows, t, { open: ["held"] });
  assert.deepEqual(opened.at(-1).actions.map((b) => [b.label, b.action]), [["取消暂缓", { op: "work-hold", id: "h5", held: false }]]);
  assert.equal(stripText(a1.cells), "✓复现 ✓找根因 ✓先写会失败的测试 ✓修 ✓验证 ▸验收 ·完成");
});

test("the work items tab: an item whose flow cannot be read still shows, with no cells; many items list the first few of a group until its heading's press", () => {
  const lost = workRows([item({ flow: "gone" })], flows, t);
  assert.deepEqual(lost.filter((r) => r.kind === "work").map((r) => [r.title, r.tag, r.cells, r.actions.map((b) => b.label)]), [["导出跳过不留", "gone", [], ["标为完成", "暂缓"]]]);
  const many = Array.from({ length: 60 }, (_, n) => item({ id: `i${n}` }));
  const folded = workRows(many, flows, t);
  assert.equal(folded.filter((r) => r.kind === "work").length, WORK_SHOWN);
  assert.deepEqual([folded[0].count, folded[0].fold.label, folded[0].fold.action], [60, "展开", { op: "work-fold", group: "you", open: true }]);
  assert.equal(workRows(many, flows, t, { open: ["you"] }).filter((r) => r.kind === "work").length, 60);
});

test("the flow tab counts the items closed short of what their steps' judges ask for: the process audit's gaps", () => {
  // One closed with every step met and a press for 验收, one reported done with nothing met at all.
  const whole = item({ id: "w1", status: "done", met: [m("reproduce"), m("rootcause"), m("failtest"), m("fix"), { ...m("verify"), evidence: "`npm test`", seen: { command: "npm test", exit: 0, at: "2026-10-23T08:00:00Z" } }, { ...m("confirm"), pressed: true }] });
  const empty = item({ id: "e1", status: "done", met: [] });
  const rows = manualRows([item({}), whole, empty], flows, [], t, { focus: null, expanded: null });
  assert.deepEqual(rows.filter((r) => r.kind === "text" && r.text.startsWith("共 ")).map((r) => r.text), ["共 3 项 · 完成 2 · 有差距 1"]);
});

test("the flow tab's manual: each flow with items on the way, the focused first; its steps with who judges and what each prevents, the focused item's step marked, the ways back", () => {
  const items = [item({}), item({ id: "b2", title: "工具页对齐", at: "2026-10-23T09:00:00Z" }), item({ id: "c3", flow: "design", title: "流程改成教练", met: [m("discuss")], at: "2026-10-23T11:00:00Z" })];
  const rows = manualRows(items, flows, [], t, { focus: { flow: "bugfix", id: "b2" }, expanded: null });
  assert.deepEqual([rows[0].kind, rows[0].lead, rows[0].items.map((x) => [x.judge, x.word, x.means])], ["judges", "判定：", [["fact", "事实", "要有凭据"], ["you", "你", "需你确认"], ["model", "模型", "模型判断"]]]);
  // How the flows run, said once: nobody picks them, and only a rule holds anything up.
  assert.equal(rows[1].text, "这些流程自动套用，不用你选：每轮结束，模型把手上的事归到一条，报它过了哪几步。只提醒、不拦；改成规定的做法（🔒）才拦。");
  assert.equal(rows[2].text, "来自「工具页对齐」· 停在「验收」");
  assert.deepEqual(rows.filter((r) => r.kind === "section").map((r) => [r.text, r.note]), [["bugfix", ""], ["新设计", ""]]);
  assert.deepEqual(rows.filter((r) => r.kind === "text" && r.text.startsWith("共 ")).map((r) => r.text), ["共 2 项 · 完成 0", "共 1 项 · 完成 0"], "under each heading, how many went through it");
  assert.deepEqual(rows.filter((r) => r.kind === "rule").map((r) => r.key), ["manual-rule-design", "manual-rule-idle"], "a line between flows, and before those with none on the way");
  // The work on its way, under its flow's heading, as the work items tab lists it — its presses too — but not named by its flow.
  const going = rows.filter((r) => r.kind === "work");
  assert.deepEqual(going.map((r) => [r.key, r.tag, r.actions.map((b) => b.label)]), [["work-a1", "", ["好了", "没好"]], ["work-b2", "", ["好了", "没好"]], ["work-c3", "", ["标为完成", "暂缓"]]]);
  assert.ok(rows.findIndex((r) => r.key === "work-a1") < rows.findIndex((r) => r.key === "step-bugfix-reproduce"), "before the steps");
  // Every step a piece of work stands at is shaded and says so: one by its title, several by how many.
  const bug = rows.filter((r) => r.kind === "step" && r.key.startsWith("step-bugfix-"));
  assert.deepEqual(bug.map((r) => [r.title, r.need, r.judge, r.here, r.on]), [["复现", "版本已确认", "模型", false, undefined], ["找根因", "说得出为什么坏", "模型", false, undefined], ["先写会失败的测试", "有一个现在会失败、能复现问题的测试", "模型", false, undefined], ["修", "一个猜测一版", "模型", false, undefined], ["验证", "测试通过", "事实", false, undefined], ["验收", "你按过说对", "你", true, "← 2 项在此步"], ["完成", "", "", false, undefined]]);
  assert.equal(rows.find((r) => r.key === "step-design-mockup").on, "← 流程改成教练 在此步");
  assert.deepEqual(manualRows([item({ status: "held" }), item({ id: "b2" })], flows, [], t, { focus: null, expanded: null }).filter((r) => r.kind === "text" && r.text.startsWith("暂缓")).map((r) => r.text), ["暂缓 1 件"], "the work put aside, counted");
  assert.equal(bug[0].prevents, "防止：修的不是真正出问题的那个版本或现象");
  assert.ok(rows.some((r) => r.kind === "text" && r.text === "↩ 你说没好，回到复现"));
  // The flows with none on the way: one line of their names, each a press that opens it.
  const idle = rows.find((r) => r.key === "manual-idle");
  assert.deepEqual([idle.kind, idle.lead, idle.items.map((b) => [b.label, b.action])], ["presses", "未在使用：", [
    ["新功能 ▸", { op: "manual-open", flow: "feature", open: true }], ["优化 ▸", { op: "manual-open", flow: "optimize", open: true }],
    ["线上事故 ▸", { op: "manual-open", flow: "incident", open: true }], ["代码审查 ▸", { op: "manual-open", flow: "review", open: true }], ["调研选型 ▸", { op: "manual-open", flow: "research", open: true }],
    ["重构 ▸", { op: "manual-open", flow: "refactor", open: true }], ["文档 ▸", { op: "manual-open", flow: "docs", open: true }], ["数据分析 ▸", { op: "manual-open", flow: "analysis", open: true }],
  ]]);
  const none = manualRows([], flows, [], t, { focus: null, expanded: null });
  assert.deepEqual([none.filter((r) => r.kind === "section").length, none.find((r) => r.key === "manual-idle").items.length, none.some((r) => r.kind === "rule")], [0, flows.length, false], "nothing on the way: every flow a press");
  assert.equal(manualRows([], flows, [], t, { focus: null, expanded: ["optimize"] }).filter((r) => r.kind === "step").length, 5, "a flow opened shows whole");
});

test("a flow's growth, a day at a time, newest first: practices by how they came, steps put back or not taken out, rules; the flow opened, a line a day; folded, its latest day and a press", () => {
  // Noon UTC: the same local day on any machine from UTC-11 to UTC+11.
  const pr = (over) => ({ id: "g1", flow: "bugfix", step: "fix", text: "x", why: "", at: "2026-11-09T12:00:00Z", by: "model", layer: "project", ...over });
  const practices = [pr({ why: "2026-11-09 截图按钮猜错两版" }), pr({ id: "g2", step: "reproduce", at: "2026-10-26T12:00:00Z", by: "memory" }), pr({ id: "g3", at: "2026-10-26T13:00:00Z", by: "memory" }),
    pr({ id: "g4", step: "*", at: "2026-10-29T12:00:00Z" }), pr({ id: "g5", deleted: true, at: "2026-11-20T12:00:00Z" }), pr({ id: "g6", flow: "design", at: "2026-11-21T12:00:00Z" }), pr({ id: "g7", layer: "team", at: "2026-10-29T13:00:00Z" })];
  const step = (id, title) => ({ id, title, need: "", judge: "model", prevents: "" });
  const proposals = [
    { id: "q1", kind: "add-step", flow: "bugfix", after: "fix", step: step("verify", "验证"), why: "从参考加回来", at: "2026-11-25T12:00:00Z", by: "reference", status: "accepted" },
    { id: "q2", kind: "remove-step", flow: "bugfix", remove: "confirm", why: "", at: "2026-11-11T12:00:00Z", by: "gemworks", status: "declined" },
    { id: "q3", kind: "add-step", flow: "bugfix", after: "fix", step: step("gates", "过三道门"), why: "", at: "2026-11-11T13:00:00Z", by: "model", status: "open" },
    { id: "q4", kind: "add-step", flow: "bugfix", after: "fix", step: step("sync", "同步"), why: "", at: "2026-11-12T12:00:00Z", by: "model", status: "declined" },
  ];
  const rules = [{ id: "r1", flow: "bugfix", requires: "verify", key: "Bash(x)", text: "验证过了才同步", why: "", at: "2026-11-13T12:00:00Z", layer: "project" }];
  const days = growthDays(flow("bugfix"), practices, proposals, rules, t);
  assert.deepEqual(days.map((d) => [d.day, d.text]), [
    ["11-25", "加回「验证」"],
    ["11-13", "验证 新增规定"],
    ["11-12", "提议加一步「同步」，已拒绝"],
    ["11-11", "提议去掉「验收」，已保留"],
    ["11-09", "修 新增 1 条做法 — 截图按钮猜错两版"],
    ["10-29", "本流程通用 新增 1 条做法；修 团队加了 1 条"],
    ["10-26", "复现、修 从记忆学到 2 条"],
  ], "an open proposal is no growth yet; a practice deleted, or another flow's, is none of it");
  // Folded (新设计 moved last, opened instead): its latest day, and a press that opens it.
  const items = [item({}), item({ id: "c3", flow: "design", met: [m("discuss")], at: "2026-10-23T11:00:00Z" })];
  const folded = manualRows(items, flows, practices, t, { focus: null, expanded: null, proposals, rules });
  assert.deepEqual(folded.find((r) => r.key === "manual-growth-bugfix"), { kind: "presses", key: "manual-growth-bugfix", lead: "趋势：最近 11-25 加回「验证」", items: [{ key: "manual-growth-open-bugfix", label: "共 7 天 ▸", action: { op: "manual-open", flow: "bugfix", open: true } }] });
  assert.ok(folded.findIndex((r) => r.key === "manual-growth-bugfix") > folded.findIndex((r) => r.key === "step-bugfix-done"), "after its steps");
  // Opened: a line a day, at most GROWTH_SHOWN of them.
  const opened = manualRows(items, flows, practices, t, { focus: null, expanded: ["bugfix"], proposals, rules });
  const at = opened.findIndex((r) => r.kind === "text" && r.text === "趋势");
  assert.deepEqual(opened.slice(at + 1, at + 3).map((r) => r.text), ["11-25  加回「验证」", "11-13  验证 新增规定"]);
  assert.equal(opened.some((r) => r.key === "manual-growth-bugfix"), false);
  const many = Array.from({ length: GROWTH_SHOWN + 2 }, (_, n) => pr({ id: `m${n}`, at: `2026-10-${String(n + 1).padStart(2, "0")}T12:00:00Z` }));
  const long = manualRows(items, flows, many, t, { focus: null, expanded: ["bugfix"] });
  assert.equal(long.filter((r) => r.kind === "text" && /^\d\d-\d\d {2}/.test(r.text)).length, GROWTH_SHOWN);
  assert.ok(long.some((r) => r.kind === "text" && r.text === "更早 2 天"));
  assert.equal(manualRows(items, flows, [], t, { focus: null, expanded: null }).some((r) => r.key?.startsWith("manual-growth-")), false, "nothing grown: no line");
});

test("the flows this project grew stand on their own: the day each grew, why, whether any work went through it; a press opens it; not among the ones with none on the way", () => {
  const ui = readCoachFlow("ui", '=== meta\ntitle = "界面"\n===\n\n=== diagram {#flow format=geml-statechart caption="界面"}\n{"initial":"a","states":{"a":{"title":"先给样稿","description":"图已发"},"b":{"title":"位置定夺","description":"说明了位置"},"done":{"title":"完成","final":true}},"transitions":[{"from":"a","to":"b"},{"from":"b","to":"done"}]}\n===\n');
  const all = [...flows, ui];
  const proposals = [{ id: "n1", kind: "new-flow", flow: "ui", title: "界面", steps: [], why: "近 7 天纠正 36 次，没有流程可挂", at: "2026-10-30T12:00:00Z", by: "gemworks", status: "accepted" }];
  const rows = manualRows([item({})], all, [], t, { focus: null, expanded: null, proposals });
  assert.deepEqual(rows.find((r) => r.key === "manual-grown"), { kind: "section", key: "manual-grown", text: "本项目自生成流程", note: "由你的纠正生成" });
  assert.deepEqual(rows.find((r) => r.key === "manual-grown-ui"), { kind: "entry", key: "manual-grown-ui", title: "界面 · 2 步", tag: "10-30", tone: "normal", detail: "近 7 天纠正 36 次，没有流程可挂 · 暂无工作项", action: { op: "manual-open", flow: "ui", open: true } });
  assert.equal(rows.find((r) => r.key === "manual-idle").items.some((b) => b.label.startsWith("界面")), false, "not again among the ones with none on the way");
  assert.ok(rows.findIndex((r) => r.key === "manual-grown") < rows.findIndex((r) => r.key === "manual-idle"));
  const used = manualRows([item({}), item({ id: "u1", flow: "ui", status: "done", met: [] })], all, [], t, { focus: null, expanded: ["ui"] });
  assert.deepEqual([used.find((r) => r.key === "manual-grown-ui").detail, used.find((r) => r.key === "manual-grown-ui").tag, used.find((r) => r.key === "manual-grown-ui").action.open], ["共 1 项", "", false], "no proposal kept: no day; opened above, its press folds it");
  assert.ok(used.some((r) => r.key === "manual-ui"), "opened: listed above with its steps");
  assert.equal(manualRows([], flows, [], t, { focus: null, expanded: null }).some((r) => r.key === "manual-grown"), false, "none grown: no section");
});

test("通用化做法, open unless folded, lists a page of 20, a press for the next and one back to the start; a page past the end is the last", () => {
  const many = Array.from({ length: 45 }, (_, n) => ({ id: `a${n}`, flow: "*", step: "*", text: `第 ${n} 条`, why: "", at: "2026-10-01T00:00:00Z", by: "model", layer: "personal" }));
  const at = (from) => {
    const rows = manualRows([], flows, many, t, { focus: null, expanded: [], ...(from !== undefined ? { anywhereFrom: from } : {}) });
    const i = rows.findIndex((r) => r.key === "manual-anywhere");
    return rows.slice(i + 1).filter((r) => r.kind !== "input").map((r) => (r.kind === "practice" ? r.key.slice("practice-".length) : [r.label, r.action]));
  };
  const first = at(undefined);
  assert.deepEqual([first.length, first[0], first[19], first[20]], [21, "a0", "a19", ["再看 20 条（共 45）", { op: "manual-anywhere", from: 20 }]], "the first 20, then a press for the next 20");
  const second = at(20);
  assert.deepEqual([second[0], second[1], second[20], second[21]], [["前 20 条已收起 · 回到开头", { op: "manual-anywhere", from: 0 }], "a20", "a39", ["再看 5 条（共 45）", { op: "manual-anywhere", from: 40 }]]);
  assert.deepEqual(at(40), [["前 40 条已收起 · 回到开头", { op: "manual-anywhere", from: 0 }], "a40", "a41", "a42", "a43", "a44"], "the last page: no press for more");
  assert.deepEqual(at(999)[1], "a40", "a page past the end (some deleted since): the last one");
  assert.equal(at(undefined).length, 21, "folded and unfolded: the first page");
  assert.deepEqual(manualRows([], flows, many.slice(0, 20), t, { focus: null, expanded: null }).filter((r) => r.kind === "button"), [], "20 or fewer: no presses");
  const head = (expanded) => manualRows([], flows, many, t, { focus: null, expanded }).find((r) => r.key === "manual-anywhere");
  assert.deepEqual([head(null).text, head(null).fold.label, head(null).fold.action], ["通用化做法", "收起", { op: "manual-open", flow: ANYWHERE_FOLDED, open: true }], "open by default; 收起 folds them");
  const folded = manualRows([], flows, many, t, { focus: null, expanded: [ANYWHERE_FOLDED] });
  assert.deepEqual([folded.find((r) => r.key === "manual-anywhere").fold.label, folded.find((r) => r.key === "manual-anywhere").fold.action, folded.filter((r) => r.kind === "practice").length], ["展开", { op: "manual-open", flow: ANYWHERE_FOLDED, open: false }, 0], "folded: the heading alone, 展开 opens them");
});

test("the manual's practices: listed on the flow opened, each on its step, its tag and presses; the rest counted on their flow's heading; those for every flow at the end", () => {
  const pr = (over) => ({ id: "p1", flow: "bugfix", step: "fix", text: "同一现象再现，先回头读引擎契约", why: "10-22 页签连死四次", at: "2026-10-25T00:00:00Z", by: "model", layer: "project", ...over });
  const practices = [pr({}), pr({ id: "p2", step: "*", text: "修之前先复现", by: "memory", layer: "personal" }), pr({ id: "p3", flow: "design", step: "mockup", text: "用真实内容", by: "person" }),
    pr({ id: "p4", flow: "*", step: "*", text: "回复用中文", layer: "personal", by: "memory" }), pr({ id: "p5", deleted: true }), pr({ id: "p6", layer: "team", step: "verify", text: "过四道门", ref: "CLAUDE.md#build-and-check" })];
  const items = [item({}), item({ id: "c3", flow: "design", met: [m("discuss")], at: "2026-10-23T11:00:00Z" })];
  const rows = manualRows(items, flows, practices, t, { focus: null, expanded: null, now: "2026-10-26T00:00:00Z" });
  // A flow's heading is a heading: its name, the press that lists its practices or folds them (an icon), and one ⋯;
  // sharing and exporting are in its menu.
  const heads = rows.filter((r) => r.kind === "section").map((r) => [r.text, r.tucked, (r.actions ?? []).map((b) => [b.label, b.action])]);
  assert.deepEqual(heads, [["新设计", true, [["⋯", { op: "manual-menu", key: "flow:design" }]]], ["bugfix", true, [["⋯", { op: "manual-menu", key: "flow:bugfix" }]]], ["通用化做法", undefined, []]], "the flow moved last listed; the other folded");
  assert.deepEqual(rows.filter((r) => r.tucked === true).map((r) => [r.fold, r.open]), [
    [{ key: "manual-fold-design", label: "收起做法", action: { op: "manual-open", flow: "design", open: false } }, true],
    [{ key: "manual-fold-bugfix", label: "展开做法", action: { op: "manual-open", flow: "bugfix", open: true } }, false],
  ]);
  const opened = manualRows(items, flows, practices, t, { focus: null, expanded: ["bugfix"], now: "2026-10-26T00:00:00Z" }).find((r) => r.key === "manual-bugfix");
  assert.deepEqual([opened.fold.label, opened.fold.action, opened.open], ["收起做法", { op: "manual-open", flow: "bugfix", open: false }, true]);
  assert.equal(manualRows(items, flows, [], t, { focus: null, expanded: null }).find((r) => r.key === "manual-bugfix").fold, undefined, "no practices: nothing to fold");
  // A flow folded shows each step's newest practice alone; the flow opened, all of them.
  assert.deepEqual(rows.filter((r) => r.kind === "practice").map((r) => r.text), ["用真实内容", "修之前先复现", "同一现象再现，先回头读引擎契约", "过四道门", "回复用中文"]);
  assert.deepEqual(rows.filter((r) => r.kind === "step" && r.more !== undefined), [], "one practice a step: nothing more to list");
  // Two on a step, folded: the newer, and a press under the step that lists them all.
  const two = manualRows(items, flows, [...practices, pr({ id: "p7", text: "一个猜测一版", at: "2026-10-25T09:00:00Z" })], t, { focus: null, expanded: null, now: "2026-10-26T00:00:00Z" });
  const fixAt = two.findIndex((r) => r.key === "step-bugfix-fix");
  assert.deepEqual([two[fixAt].more, two[fixAt + 1].key], [{ key: "manual-more-bugfix-fix", label: "还有 1 条 ▾", action: { op: "manual-open", flow: "bugfix", open: true } }, "practice-p7"]);
  const bug = manualRows(items, flows, practices, t, { focus: null, expanded: ["bugfix", "*"], now: "2026-10-26T00:00:00Z" });
  // (新设计 stays folded, its newest practice shown: left out here.)
  const listed = bug.filter((r) => r.kind === "practice" && r.key !== "practice-p3");
  // Beside its words, as the design has it: 改成规定 on a step's, × on one learned or moved in, and ⋯ for the rest.
  assert.deepEqual(listed.map((r) => [r.text, r.tag, r.actions.map((b) => b.label)]), [
    ["修之前先复现", "从记忆学到", ["×", "⋯"]], ["同一现象再现，先回头读引擎契约", "新增", ["改成规定", "×", "⋯"]], ["过四道门", "团队", []], ["回复用中文", "从记忆学到", ["×", "⋯"]],
  ]);
  assert.equal(listed[2].why, "10-22 页签连死四次 · CLAUDE.md#build-and-check");
  assert.equal(manualRows(items, flows, practices, t, { focus: null, expanded: ["design"] }).find((r) => r.key === "practice-p3").tag, "做法", "one written by the person or the model: 做法");
  assert.deepEqual(listed[1].actions[1].action, { op: "practice-delete", id: "p1" });
  assert.deepEqual(listed[0].actions[1].action, { op: "manual-menu", key: "practice:p2" });
  // The block for the flow's own practices stands before its steps, its practices under it.
  const wide = bug.findIndex((r) => r.key === "step-bugfix-*");
  assert.deepEqual([bug[wide].title, bug[wide + 1].key], ["本流程通用：", "practice-p2"]);
  // ⋯ opens a menu under the row: a practice's layer and sharing; a flow's sharing and exporting. Its ⋯ then closes it.
  const menuOf = (menu, key) => { const r = manualRows(items, flows, practices, t, { focus: null, expanded: ["bugfix", "*"], now: "2026-10-26T00:00:00Z", menu }); const at = r.findIndex((x) => x.key === key); return [r[at + 1].kind, r[at + 1].items.map((b) => [b.label, b.action])]; };
  assert.deepEqual(menuOf("practice:p1", "practice-p1"), ["menu", [["改成个人", { op: "practice-layer", id: "p1", layer: "personal" }], ["改成规定，先观察", { op: "practice-rule", id: "p1", watch: true }], ["分享给团队", { op: "practice-share", id: "p1" }], ["取消", { op: "manual-menu", key: null }]]]);
  // A practice for every time hangs on no step, so no rule can be made of it, on watch or not.
  assert.deepEqual(menuOf("practice:p4", "practice-p4")[1].map(([l]) => l), ["改成项目", "写进 CLAUDE.md", "取消"]);
  assert.deepEqual(menuOf("flow:bugfix", "manual-bugfix"), ["menu", [["分享给团队", { op: "flow-share", flow: "bugfix" }], ["导出", { op: "flow-export", flow: "bugfix" }], ["取消", { op: "manual-menu", key: null }]]]);
  assert.deepEqual(manualRows(items, flows, practices, t, { focus: null, expanded: ["bugfix"], now: "2026-10-26T00:00:00Z", menu: "practice:p1" }).find((r) => r.key === "practice-p1").actions.at(-1).action, { op: "manual-menu", key: null });
  const own = readCoachFlow("bugfix", readFileSync(new URL("../../flows/starter/bugfix.geml", import.meta.url), "utf8").replace('"fix":', '"gates": { "title": "过三道门", "description": "三项都过" }, "fix":').replace(/"reproduce": \{[^}]*\},/, ""), flow("bugfix"));
  assert.deepEqual(own.diff, { added: ["过三道门"], removed: ["复现"] });
  // What the project changed is marked on the steps: one it added says so; one it took out stands crossed out where it
  // stood, with a press that puts it back after asking.
  assert.deepEqual(own.missing, [{ id: "reproduce", title: "复现", need: "版本已确认", judge: "model", prevents: "修的不是真正出问题的那个版本或现象", after: "rootcause" }], "with nothing before it, after the flow's first step");
  const changed = manualRows([item({})], flows.map((f) => (f.name === "bugfix" ? own : f)), [], t, { focus: null, expanded: null });
  assert.equal(changed.find((r) => r.key === "manual-bugfix").note, "", "nothing about it on the heading");
  assert.equal(changed.find((r) => r.key === "step-bugfix-gates").grown, "本项目新增");
  assert.equal(changed.find((r) => r.key === "step-bugfix-fix").grown, undefined);
  const back = changed.findIndex((r) => r.key === "step-bugfix-missing-reproduce");
  assert.equal(changed[back - 1].key, "step-bugfix-rootcause", "where it stood");
  assert.deepEqual([changed[back].title, changed[back].need, changed[back].judge, changed[back].missing], ["复现", "版本已确认", "参考里有", { key: "flow-step-back-bugfix-reproduce", label: "恢复", action: { op: "flow-step-back", flow: "bugfix", step: "reproduce", confirm: { question: "把「复现」恢复到bugfix？之后此类工作都要经过这一步。", yes: "恢复" } } }]);
  // Missing from the middle: after the nearest step before it that the project still has.
  const mid = readCoachFlow("bugfix", readFileSync(new URL("../../flows/starter/bugfix.geml", import.meta.url), "utf8").replace(/"rootcause":\s*\{[^}]*\},/, "").replace(/"failtest":\s*\{[^}]*\},/, ""), flow("bugfix"));
  assert.deepEqual(mid.missing.map((x) => [x.id, x.after]), [["rootcause", "reproduce"], ["failtest", "reproduce"]]);
});

test("the band's line: what the last turn moved that waits on the person, with its two words and 暂缓; else this session's last item, what comes next and 开始执行", () => {
  const items = [item({ id: "x9", session: "other", title: "别处的" }), item({})];
  const line = coachBand(items, flows, "s1", t);
  assert.deepEqual([line.verb, line.title, line.note, line.actions.map((b) => [b.label, b.action.op])], ["待你处理 · bugfix", "导出跳过不留", "你按一次跳过", [["好了", "work-meet"], ["没好", "work-meet"], ["暂缓", "work-hold"]]]);
  assert.deepEqual(line.more, { count: 1, detail: "别处的" }, "the others waiting on the person, any session");
  assert.equal(line.detail, "✓复现 ✓找根因 ✓先写会失败的测试 ✓修 ✓验证 ▸验收 ·完成 · 最后：跳过不留文件", "hovered: its cells and what it ends as");
  assert.equal(coachBand(items, flows, "nobody", t), undefined);
  assert.equal(coachBand([item({ needs: "" })], flows, "s1", t).note, "你按过说对", "no needs: the step's own requirement");
  const next = coachBand([item({ met: [m("reproduce")], next: "改一处" })], flows, "s1", t);
  assert.deepEqual([next.verb, next.note, next.actions.map((b) => [b.label, b.action])], ["bugfix", "下一步：改一处", [["开始执行", { op: "work-go-on", id: "a1", next: "改一处", at: "2026-10-23T10:00:00Z" }], ["暂缓", { op: "work-hold", id: "a1", held: true }]]]);
  const two = coachBand([item({ at: "2026-10-23T12:00:00Z" }), item({ id: "a2", title: "工具页对齐", at: "2026-10-23T12:01:00Z" })], flows, "s1", t, "2026-10-23T11:59:00Z");
  assert.deepEqual([two.verb, two.title, two.actions.map((b) => b.label)], ["待你处理", "本轮 2 项待你处理：导出跳过不留 · 工具页对齐", ["逐项处理"]]);
});

test("开始执行 pressed puts the step in the prompt box: 回车发送 until the person sends it as it stood, through any turn's end; something else sent instead brings the button back", () => {
  const doing = item({ met: [m("reproduce")], next: "改一处" });
  const filled = [{ id: "a1", next: "改一处", at: doing.at, wait: 0, ends: 0, filled: true }];
  const row = (gone) => workRows([doing], flows, t, { own: "s1", gone }).find((r) => r.key === "work-a1");
  assert.deepEqual([coachBand([doing], flows, "s1", t, undefined, filled).note, coachBand([doing], flows, "s1", t, undefined, filled).actions], ["回车发送 改一处", []], "no button to put it in twice");
  assert.equal(row(filled).detail, "回车发送 改一处");
  assert.deepEqual(goneOnAfterTurn(filled), filled, "a turn that ends while it waits in the box is not its own");
  // Sent as it stood: behind the running turn, or as the turn it opens.
  assert.deepEqual(goneOnSent(filled, " 改一处\n", true), [{ id: "a1", next: "改一处", at: doing.at, wait: 1, ends: 0 }]);
  assert.deepEqual(goneOnSent(filled, "改一处", false), [{ id: "a1", next: "改一处", at: doing.at, wait: 0, ends: 0 }]);
  // Something else sent: the step was left in the box, and the button is offered again; one already sent is kept.
  const sent = [{ id: "a2", next: "补测试", at: doing.at, wait: 0, ends: 0 }];
  assert.deepEqual(goneOnSent([...filled, ...sent], "先看下日志", false), sent);
  assert.deepEqual(coachBand([doing], flows, "s1", t, undefined, goneOnSent(filled, "先看下日志", false)).actions.map((b) => b.label), ["开始执行", "暂缓"]);
});

test("开始执行 pressed sends the step itself: 排队中 until it goes in, through any turn's end and anything typed first; gone in, its turn counts", () => {
  const doing = item({ met: [m("reproduce")], next: "改一处" });
  const onWay = [{ id: "a1", next: "改一处", at: doing.at, wait: 0, ends: 0, filled: true, sent: true }];
  const row = (gone) => workRows([doing], flows, t, { own: "s1", gone }).find((r) => r.key === "work-a1");
  assert.deepEqual([coachBand([doing], flows, "s1", t, undefined, onWay).note, coachBand([doing], flows, "s1", t, undefined, onWay).actions], ["排队中 改一处", []], "no button to send it twice");
  assert.equal(row(onWay).detail, "排队中 改一处");
  assert.deepEqual(goneOnAfterTurn(onWay), onWay, "a turn that ends ahead of it is not its own");
  assert.deepEqual(goneOnSent(onWay, "先看下日志", false), onWay, "a prompt typed first leaves it on its way");
  assert.deepEqual(goneOnSent(onWay, "改一处", false), [{ id: "a1", next: "改一处", at: doing.at, wait: 0, ends: 0 }]);
});

test("开始执行 sent gives way to 排队中 behind a running turn, then 进行中 until its own turn ends, on the band and on the row; once the item is reported again it is offered again", () => {
  const doing = item({ met: [m("reproduce")], next: "改一处" });
  const pressedBusy = [{ id: "a1", next: "改一处", at: doing.at, wait: 1, ends: 0 }];
  const queued = coachBand([doing], flows, "s1", t, undefined, pressedBusy);
  assert.deepEqual([queued.note, queued.actions], ["排队中 改一处", []], "no button to press a second time");
  const row = (gone) => workRows([doing], flows, t, { own: "s1", gone }).find((r) => r.key === "work-a1");
  assert.deepEqual([row(pressedBusy).detail, row(pressedBusy).actions.map((b) => b.label)], ["排队中 改一处", ["标为完成", "暂缓"]]);
  // The running turn ends: its own turn is under way.
  const under = goneOnAfterTurn(pressedBusy);
  assert.deepEqual(under, [{ id: "a1", next: "改一处", at: doing.at, wait: 1, ends: 1 }]);
  assert.deepEqual([coachBand([doing], flows, "s1", t, undefined, under).note, row(under).detail], ["进行中 改一处", "进行中 改一处"]);
  // Its own turn ends: the press is spent, and a next step still standing is offered again.
  assert.deepEqual(goneOnAfterTurn(under), []);
  assert.deepEqual(coachBand([doing], flows, "s1", t, undefined, goneOnAfterTurn(under)).actions.map((b) => b.label), ["开始执行", "暂缓"]);
  // Sent while idle: under way at once, spent at the end of the turn it opened.
  const idle = [{ id: "a1", next: "改一处", at: doing.at, wait: 0, ends: 0 }];
  assert.equal(coachBand([doing], flows, "s1", t, undefined, idle).note, "进行中 改一处");
  assert.deepEqual(goneOnAfterTurn(idle), []);
  // The item reported again (its record changed), or another next step: the press says nothing about it.
  assert.equal(goneOnNote(item({ ...doing, at: "2026-10-23T11:00:00Z" }), pressedBusy, t), undefined);
  assert.equal(goneOnNote(item({ ...doing, next: "再改一处" }), pressedBusy, t), undefined);
});

test("the item the person's own turn took up says 我在做 and offers no 开始执行 on the band or its row, until the turn ends or reports it again", () => {
  const on = item({ met: [m("reproduce")], next: "改一处" });
  const other = item({ id: "a2", title: "工具页对齐", met: [m("reproduce")], next: "对齐中间列", at: "2026-10-23T09:30:00Z" });
  // The turn's item is this session's last on the way, the one whose practices go beside its prompt.
  assert.equal(turnItem([on, other], "s1"), on);
  assert.equal(turnItem([on, other], "s2"), undefined);
  assert.equal(turnItem([item({ status: "done" }), other], "s1"), other);
  // A rule reads the item the session was last about: one just finished holds nothing, and lets no older one hold.
  assert.equal(ruleItem([on, other], "s1"), on);
  assert.equal(ruleItem([item({ status: "done" }), other], "s1"), undefined);
  assert.equal(ruleItem([on, other], "s2"), undefined);
  const doing = { id: "a1", next: "改一处", at: on.at };
  const band = coachBand([on, other], flows, "s1", t, undefined, [], doing);
  assert.deepEqual([band.note, band.actions], ["进行中：改一处", []], "no button while it is being done");
  const rows = workRows([on, other], flows, t, { own: "s1", doing });
  const row = (id) => rows.find((r) => r.key === `work-${id}`);
  assert.deepEqual([row("a1").detail, row("a1").actions.map((b) => b.label)], ["进行中：改一处", ["标为完成", "暂缓"]]);
  assert.deepEqual([row("a2").detail, row("a2").actions.map((b) => b.label)], ["下一步：对齐中间列", ["开始执行", "标为完成", "暂缓"]], "the other item keeps its button");
  // Reported again during the turn: what it says next is for after this turn, and is offered.
  const again = item({ ...on, next: "跑测试", at: "2026-10-23T10:05:00Z" });
  assert.equal(doingNote(again, doing, t), undefined);
  assert.deepEqual(coachBand([again], flows, "s1", t, undefined, [], doing).actions.map((b) => b.label), ["开始执行", "暂缓"]);
  // No turn of the person's running: the button as before; a press under way says so first.
  assert.deepEqual(coachBand([on], flows, "s1", t, undefined, [], null).actions.map((b) => b.label), ["开始执行", "暂缓"]);
  assert.equal(coachBand([on], flows, "s1", t, undefined, [{ id: "a1", next: "改一处", at: on.at, wait: 0, ends: 0 }], doing).note, "进行中 改一处");
});

test("the work items tab: a question about no item on the way stands in 待你决定 at the top, one about an item under it; a press says question：answer, the band's own words", () => {
  const asks = [{ question: "装 geml 插件吗？", options: ["装", "先不装"], recommended: "装" }, { question: "logo 用哪版？", options: ["原版", "现在的"], item: "a1" }];
  const rows = workRows([item({})], flows, t, { asks });
  assert.deepEqual(rows.map((r) => r.kind), ["section", "card", "section", "work", "card"]);
  assert.deepEqual([rows[0].text, rows[0].count], ["待你决定", 1]);
  assert.deepEqual([rows[1].title, rows[1].verb, rows[1].icon], ["装 geml 插件吗？", "定", "ask"]);
  assert.deepEqual(rows[1].actions[0], { key: "ask-0-0", label: "装", primary: true, action: { op: "say", text: "装 geml 插件吗？：装", decisions: ["装 geml 插件吗？：装"] } });
  assert.equal(rows[4].title, "logo 用哪版？", "under the item it is about");
  assert.deepEqual(workRows([item({ status: "done" })], flows, t, { asks: [asks[1]] }).map((r) => r.kind), ["section", "card"], "an item no longer on the way: its question in 待你决定");
  assert.deepEqual(workRows([], flows, t, {}), [], "nothing waiting, nothing on the way: no rows");
});

test("a work item's history across sessions, and what a turn did in words: the steps it met and how, a way back, being put aside, the decisions, the practices learned", () => {
  const log = (id, lines) => summarize(parseLog([{ t: "session", id, host: "claude-code", at: "2026-10-26T09:00:00Z" }, ...lines].map((e) => JSON.stringify(e)).join("\n")));
  const ev = (turn, at, over) => ({ t: "item", turn, at, id: "d1", flow: "design", title: "流程手册", state: "discuss", needs: "", goal: "", status: "open", met: [], ...over });
  const one = log("s1", [
    { t: "prompt", turn: 1, at: "2026-10-26T09:04:00Z", text: "对得上" },
    ev(1, "2026-10-26T09:05:00Z", { state: "mockup", met: [{ step: "discuss", at: "2026-10-26T09:05:00Z", turn: 1, said: "对得上" }] }),
    { t: "decision", turn: 1, at: "2026-10-26T09:05:00Z", text: "进度放在工作项上" },
    { t: "decision", turn: 1, at: "2026-10-26T09:05:00Z", text: "流程手册先对一遍", by: "person", said: "对得上" },
  ]);
  const two = log("s2", [
    { t: "prompt", turn: 3, at: "2026-10-26T10:00:00Z", text: "要改" },
    ev(3, "2026-10-26T10:01:00Z", { state: "mockup", met: [{ step: "discuss", at: "2026-10-26T09:05:00Z", turn: 1, said: "对得上" }] }),
    { t: "prompt", turn: 4, at: "2026-10-26T11:00:00Z", text: "先放一放" },
    ev(4, "2026-10-26T11:01:00Z", { state: "mockup", status: "held", met: [{ step: "discuss", at: "2026-10-26T09:05:00Z", turn: 1, said: "对得上" }] }),
  ]);
  assert.deepEqual(itemHistory("d1", [one, two], flows, t).map((h) => h.text), ["✓讨论 · 你说「对得上」", "模型记：进度放在工作项上", "你定：流程手册先对一遍", "到「出样稿」", "已暂缓"]);
  const learned = [{ id: "p", flow: "design", step: "mockup", text: "用真实内容", why: "", at: "x", by: "model", layer: "project", session: "s1", turn: 1 }];
  assert.deepEqual(turnWords(one.turns[0], flows, learned, t), ["→ 流程手册 ✓讨论 · 你说「对得上」", "模型记：进度放在工作项上", "你定：流程手册先对一遍", "新增：用真实内容"]);
  const rows = workRows([item({ id: "d1", flow: "design", title: "流程手册", met: [m("discuss")], goal: "一套流程" })], flows, t, { unfolded: "d1", sessions: [one, two] });
  const after = rows.slice(rows.findIndex((r) => r.key === "work-d1") + 1);
  assert.deepEqual(after.filter((r) => r.kind === "text").map((r) => r.text.replace(/^\d\d:\d\d {2}/, "")), ["需求", "参照物  未答", "定义存在哪  未答", "现状  未答", "不做什么  未答", "怎么验收  未答", "✓讨论 · 你说「对得上」", "模型记：进度放在工作项上", "你定：流程手册先对一遍", "到「出样稿」", "已暂缓", "最后：一套流程"]);
  assert.deepEqual(after.find((r) => r.kind === "buttons").items.map((b) => [b.label, b.action.op]), [["查看此项提示词", "session-item"], ["看流程", "coach-go"], ["生成简报", "work-brief"], ["放弃", "work-close"]]);
  assert.deepEqual(rows.find((r) => r.key === "work-d1").open.action, { op: "work-unfold", id: null }, "unfolded: its press folds it");
});

test("an item of a session that ended is the person's to move: taken over it is this session's and offers 开始执行; closed it leaves the tab", () => {
  const other = item({ id: "x9", flow: "design", title: "别处的", met: [m("discuss")], next: "出样稿", session: "s2" });
  const silent = [{ id: "s2", last: "2026-10-28T00:00:00Z" }];
  const row = (rows) => rows.find((r) => r.key === "work-x9");
  assert.equal(row(workRows([other], flows, t, { own: "s1", sessions: silent, now: "2026-10-30T08:00:00Z" })).detail, "下一步：出样稿 · 在其他会话中（已结束）");
  assert.equal(row(workRows([other], flows, t, { own: "s1", sessions: silent, now: "2026-10-28T08:00:00Z" })).detail, "下一步：出样稿 · 在其他会话中", "silent less than a day: not said to be over");
  const taken = row(workRows([other], flows, t, { own: "s1" })).actions[0];
  assert.deepEqual([taken.label, taken.primary, taken.action], ["转到本会话", true, { op: "work-take", id: "x9" }]);
  // The press is one event in this session's log: the newest event names the session an item is on.
  const log = (id, events) => ({ id, host: "claude-code", started: "x", last: "x", turns: [], decisions: [], files: [], commits: [], items: events });
  const was = workItemsOf([log("s2", [{ ...holdEvent(other, false, "2026-10-26T00:00:00Z", 1), id: "x9" }])], flows)[0];
  const mine = workItemsOf([log("s2", [holdEvent(was, false, "2026-10-26T00:00:00Z", 1)]), log("s1", [closeEvent(was, "open", "2026-10-30T08:00:00Z", 2)])], flows)[0];
  assert.deepEqual([mine.session, mine.status, mine.next], ["s1", "open", "出样稿"]);
  assert.deepEqual(row(workRows([mine], flows, t, { own: "s1" })).actions.map((b) => b.label), ["开始执行", "标为完成", "暂缓"]);
  for (const status of ["done", "dropped"]) {
    const closed = workItemsOf([log("s2", [holdEvent(was, false, "2026-10-26T00:00:00Z", 1)]), log("s1", [closeEvent(was, status, "2026-10-30T08:00:00Z", 2)])], flows)[0];
    assert.deepEqual([closed.status, closed.next], [status, ""]);
    assert.equal(row(workRows([closed], flows, t, { own: "s1" })), undefined, `${status}: off the tab`);
  }
});

test("the starter flows speak the person's language: every title, need, pitfall, answer and way back has its English and Japanese, ids stay", () => {
  for (const lang of ["en", "ja"]) {
    const shown = flowsIn(flows, wordsFor(lang));
    const cjk = /[一-鿿]/;
    for (const [i, f] of shown.entries()) {
      assert.equal(f.name, flows[i].name);
      for (const [j, st] of f.states.entries()) {
        assert.equal(st.id, flows[i].states[j].id, "a press still names the step it meant");
        if (lang === "en") for (const text of [f.title, st.title, st.need, st.prevents, ...(st.answers ?? [])]) assert.ok(!cjk.test(text), `${f.name}.${st.id}: ${text}`);
      }
      for (const [j, e] of f.edges.entries()) {
        assert.deepEqual([e.from, e.to, e.back], [flows[i].edges[j].from, flows[i].edges[j].to, flows[i].edges[j].back], "a way back still joins the steps it joined");
        if (lang === "en") assert.ok(!cjk.test(e.label), `${f.name} ${e.from}→${e.to}: ${e.label}`);
      }
    }
  }
  const docs = flowsIn(flows, wordsFor("en")).find((f) => f.name === "docs");
  const back = docs.edges.find((e) => e.back);
  assert.equal(back.label, "You want changes", "你要改, the words before 回到 on the flow tab");
  const opened = manualRows([], flowsIn(flows, t).filter((f) => f.name === "docs"), [], wordsFor("en"), { focus: null, expanded: ["docs"] });
  assert.ok(opened.some((r) => r.kind === "text" && r.text === `↩ You want changes: back to ${docs.states.find((s) => s.id === back.to).title}`), "the flow tab, opened on the flow, says it");
  const feature = flowsIn(flows, wordsFor("en")).find((f) => f.name === "feature");
  assert.deepEqual([feature.title, feature.states[1].title, feature.states[1].need, feature.states[1].answers], ["feature", "Approach", "A mockup where there is a screen, the approach where there isn't; you've seen it and said yes", ["Yes", "Change it"]]);
  assert.deepEqual([feature.states[0].title, feature.states[0].answers], ["Requirements", ["Decided", "Not all yet"]]);
  const grown = { ...flow("bugfix"), states: [{ ...flow("bugfix").states[0], title: "先截图", need: "截图贴进来" }] };
  assert.deepEqual(flowsIn([grown], wordsFor("en"))[0].states[0].title, "先截图", "a step the project grew keeps its own words");
  assert.deepEqual(flowsIn(flows, t), flows, "in Chinese nothing changes");
});

test("a practice the model rewrote says which it took the place of, by that one's first words; the one replaced is not listed", () => {
  const pr = (over) => ({ id: "n1", flow: "bugfix", step: "fix", text: "改之前先复现一遍再动手", why: "11-26 又修错了地方", at: "2026-11-26T00:00:00Z", by: "model", layer: "project", ...over });
  const practices = [pr({ id: "o1", text: "修之前先复现：同一个现象出现两次就回头读引擎契约", why: "10-22", at: "2026-10-22T00:00:00Z", deleted: true, replacedBy: "n1" }), pr({ replaces: "o1" })];
  const rows = manualRows([item({ state: "fix" })], flows, practices, t, { focus: null, expanded: ["bugfix"], now: "2026-11-26T01:00:00Z" });
  assert.deepEqual(rows.filter((r) => r.kind === "practice").map((r) => [r.key, r.tag, r.why]), [["practice-n1", "新增", "11-26 又修错了地方 · 改写自「修之前先复现：同一个现象出现两次…」"]]);
  // One whose replaced practice is no longer there says nothing of it.
  assert.equal(manualRows([item({ state: "fix" })], flows, [pr({ replaces: "gone" })], t, { focus: null, expanded: ["bugfix"] }).find((r) => r.key === "practice-n1").why, "11-26 又修错了地方");
  // A short one is quoted whole.
  const short = [pr({ id: "o2", text: "先复现", deleted: true, replacedBy: "n1" }), pr({ replaces: "o2" })];
  assert.equal(manualRows([item({ state: "fix" })], flows, short, t, { focus: null, expanded: ["bugfix"] }).find((r) => r.key === "practice-n1").why, "11-26 又修错了地方 · 改写自「先复现」");
});

test("the work items tab: a fact step whose check is under way waits on its result with nothing to press; an item with nothing it needs says nothing, another session's says where it is", () => {
  const checking = item({ met: [m("reproduce"), m("rootcause"), m("failtest"), m("fix")], needs: "" });
  const waiting = workRows([checking], flows, t, { running: new Map([["a1", new Set(["verify"])]]) });
  assert.deepEqual(waiting.filter((r) => r.kind === "section").map((r) => r.text), ["等结果"]);
  const row = waiting.find((r) => r.key === "work-a1");
  assert.deepEqual([row.detail, row.actions], ["还需：测试通过", []]);
  assert.deepEqual(workRows([checking], flows, t).filter((r) => r.kind === "section").map((r) => r.text), ["我来"], "no check under way: the model's to run");
  const detail = (over, o = {}) => workRows([item({ flow: "gone", needs: "", ...over })], flows, t, { own: "s1", ...o }).find((r) => r.kind === "work").detail;
  assert.equal(detail({}), "", "its flow unread and nothing needed: nothing to say");
  assert.equal(detail({ session: "s2" }), "在其他会话中");
  assert.equal(detail({ session: "s2", needs: "先看日志" }), "还需：先看日志 · 在其他会话中");
  assert.equal(detail({ session: "s2", next: "出样稿" }, { now: "2026-10-30T08:00:00Z" }), "下一步：出样稿 · 在其他会话中", "no sessions read: not said to be over");
});

test("a work item unfolded: with no sessions read it has been nowhere yet; past eight moves the older ones are counted; put aside it is not dropped from there", () => {
  const bare = workRows([item({ goal: "" })], flows, t, { unfolded: "a1" });
  const after = bare.slice(bare.findIndex((r) => r.key === "work-a1") + 1);
  assert.deepEqual(after.map((r) => (r.kind === "text" ? r.text : r.items.map((b) => b.label).join(" "))), ["尚未经过", "查看此项提示词 看流程 生成简报 放弃"], "no goal: no 最后 line");
  const mv = (n) => ({ id: "a1", title: "导出跳过不留", flow: "bugfix", state: "fix", status: "open", met: [], at: `2026-10-23T09:${String(n).padStart(2, "0")}:00Z` });
  const session = { id: "s1", host: "claude-code", started: "x", last: "x", turns: Array.from({ length: 10 }, (_, n) => ({ turn: n + 1, at: mv(n).at, prompt: "p", decisions: [], moved: [mv(n)] })), decisions: [], files: [], commits: [] };
  const long = workRows([item({})], flows, t, { unfolded: "a1", sessions: [session] });
  assert.deepEqual(long.filter((r) => r.kind === "text").map((r) => r.text.replace(/^\d\d:\d\d {2}/, "")), ["…再往前 2 条", ...Array(8).fill("到「修」"), "最后：跳过不留文件"]);
  const held = workRows([item({ status: "held" })], flows, t, { open: ["held"], unfolded: "a1" });
  assert.deepEqual(held.find((r) => r.kind === "buttons").items.map((b) => b.label), ["查看此项提示词", "看流程", "生成简报"]);
});

test("what a turn did in words: a step the person pressed, an item dropped or finished with no step met, a step its flow does not know by its id; a turn that moved nothing says its decisions; an item's history is its own, oldest first", () => {
  const mv = (over) => ({ id: "a1", title: "导出", flow: "bugfix", state: "fix", status: "open", met: [], at: "2026-10-23T10:00:00Z", ...over });
  const turn = (moved, over = {}) => ({ turn: 1, at: "2026-10-23T10:00:00Z", prompt: "p", decisions: [], ...(moved !== undefined ? { moved } : {}), ...over });
  assert.deepEqual(turnWords(turn([mv({ met: [m("confirm", { pressed: true })] }), mv({ id: "b2", title: "对齐", status: "dropped" }), mv({ id: "c3", title: "收尾", status: "done" }), mv({ id: "d4", title: "别的", met: [m("gates")] })]), flows, [], t), [
    "→ 导出 ✓验收 · 你按的", "→ 对齐 放弃", "→ 收尾 完成", "→ 别的 ✓gates",
  ]);
  assert.deepEqual(turnWords(turn(undefined, { decisions: ["先跑 CI"] }), flows, [], t), ["模型记：先跑 CI"]);
  const s = (id, turns) => ({ id, host: "claude-code", started: "x", last: "x", turns, decisions: [], files: [], commits: [] });
  const sessions = [
    s("s2", [turn([mv({ at: "2026-10-23T11:00:00Z", status: "done" })]), turn(undefined, { decisions: ["无关"] }), turn([mv({ id: "zz" })])]),
    s("s1", [turn([mv({ at: "2026-10-23T09:00:00Z", met: [m("fix")] })], { decisions: ["一版一猜"] })]),
  ];
  assert.deepEqual(itemHistory("a1", sessions, flows, t).map((h) => h.text), ["✓修", "模型记：一版一猜", "完成"], "a turn that moved another item, or none, is not its history");
});

test("a flow's growth: a practice on a step the project took out by the shipped step's title, one on a step it does not know by its id, a long why cut; a step taken out or added as accepted", () => {
  const own = readCoachFlow("bugfix", readFileSync(new URL("../../flows/starter/bugfix.geml", import.meta.url), "utf8").replace(/"reproduce": \{[^}]*\},/, ""), flow("bugfix"));
  assert.deepEqual(own.missing.map((x) => [x.id, x.title]), [["reproduce", "复现"]]);
  // Noon UTC: the same local day on any machine from UTC-11 to UTC+11.
  const pr = (over) => ({ id: "g1", flow: "bugfix", step: "reproduce", text: "x", why: "", at: "2026-11-09T12:00:00Z", by: "model", layer: "project", ...over });
  const practices = [pr({}), pr({ id: "g2", step: "ghost", at: "2026-11-10T12:00:00Z", why: `2026-11-10 ${"一".repeat(70)}` })];
  const proposals = [
    { id: "q1", kind: "remove-step", flow: "bugfix", remove: "verify", why: "", at: "2026-11-11T12:00:00Z", by: "gemworks", status: "accepted" },
    { id: "q2", kind: "add-step", flow: "bugfix", after: "fix", step: { id: "gates", title: "过三道门", need: "", judge: "model", prevents: "" }, why: "", at: "2026-11-12T12:00:00Z", by: "model", status: "accepted" },
  ];
  assert.deepEqual(growthDays(own, practices, proposals, [], t).map((d) => [d.day, d.text]), [
    ["11-12", "加了一步「过三道门」"],
    ["11-11", "去掉「验证」"],
    ["11-10", `ghost 新增 1 条做法 — ${"一".repeat(60)}…`],
    ["11-09", "复现 新增 1 条做法"],
  ]);
});

test("the ledger's cards: a practice still corrected, with a newer one instead or none; a correction said again with a practice only on a step the flow does not know, or said at no step; quotes a day a line, long ones cut", () => {
  const p = (over) => ({ id: "p1", flow: "bugfix", step: "fix", text: "先复现", why: "", at: "2026-10-20T00:00:00Z", by: "model", layer: "project", ...over });
  const cards = [
    { kind: "failing", key: "failing:p1", practice: p({}), n: 2, quotes: [{ at: "2026-10-28T09:00:00Z", text: "又没复现" }, { at: "2026-10-28T10:00:00Z", text: "这".repeat(45), day: "10-29" }], instead: p({ id: "p2", text: "先截图", at: "2026-10-25T00:00:00Z" }) },
    { kind: "failing", key: "failing:p3", practice: p({ id: "p3" }), n: 3, quotes: [] },
    { kind: "repeat", key: "repeat:t1", theme: "t1", rule: "先给样稿", n: 4, quotes: [], narrow: p({ id: "p4", step: "ghost" }) },
    { kind: "repeat", key: "repeat:t2", theme: "t2", rule: "回复用中文", n: 3, quotes: [] },
  ];
  const rows = ledgerCardRows(cards, flows, t);
  assert.deepEqual(rows.map((r) => [r.icon, r.verb, r.title, r.detail, r.actions.map((a) => `${a.label}${a.primary ? "*" : ""}`)]), [
    ["warn", "失效", "生效后仍纠正 2 次：先复现", ["10-28「又没复现」", `10-29「${"这".repeat(40)}…」`, "已有替代做法（10-25）：先截图"], ["删除*", "保留"]],
    ["warn", "失效", "生效后仍纠正 3 次：先复现", [], ["删除", "保留"]],
    ["ask", "提议", "重复纠正 4 次：先给样稿", ["现有做法仅限「ghost」"], ["设为通用化做法*", "忽略"]],
    ["ask", "提议", "重复纠正 3 次：回复用中文", [], ["记为做法*", "忽略"]],
  ], "with a newer practice for it, deleting this one is the first answer");
  assert.deepEqual(rows[3].actions[0].action, { op: "practice-from-theme", theme: "t2", rule: "回复用中文", flow: "*", step: "*", why: "重复纠正 3 次" }, "said at no step: a practice for every time");
});

test("the flow tab's manual: the focused flow first wherever it stands, the rest by the one moved last; the work on a flow newest first; a new kind of work proposed with no title, steps or why; a step proposed after one the flow lost; a skipped step it does not know by its id", () => {
  const items = [item({ id: "c3", flow: "design", met: [m("discuss")], at: "2026-10-23T11:00:00Z" }), item({}), item({ id: "f4", flow: "feature", met: [m("mockup")], at: "2026-10-23T12:00:00Z" })];
  const heads = (focus) => manualRows(items, flows, [], t, { focus, expanded: null }).filter((r) => r.kind === "section").map((r) => r.text);
  assert.deepEqual(heads(null), ["新功能", "新设计", "bugfix"], "the one moved last first");
  assert.deepEqual(heads({ flow: "design", id: "c3" }), ["新设计", "新功能", "bugfix"], "the focused one first");
  assert.deepEqual(heads({ flow: "bugfix", id: "a1" }), ["bugfix", "新功能", "新设计"]);
  const three = [item({ id: "b1", at: "2026-10-23T08:00:00Z" }), item({ id: "b2", at: "2026-10-23T10:00:00Z" }), item({ id: "b3", at: "2026-10-23T09:00:00Z" })];
  assert.deepEqual(manualRows(three, flows, [], t, { focus: null, expanded: null }).filter((r) => r.kind === "work").map((r) => r.key), ["work-b2", "work-b3", "work-b1"]);
  const proposals = [
    { id: "n1", kind: "new-flow", flow: "ui", why: "", at: "2026-10-30T12:00:00Z", by: "gemworks", status: "open" },
    { id: "n2", kind: "new-flow", flow: "copy", title: "文案", steps: [{ id: "draft", title: "初稿", need: "", judge: "model", prevents: "" }, { id: "ok", title: "你看过", need: "", judge: "you", prevents: "" }], why: "近 7 天纠正 9 次", at: "2026-10-30T12:00:00Z", by: "gemworks", status: "open" },
    { id: "q1", kind: "add-step", flow: "bugfix", after: "ghost", step: { id: "x", title: "过门", need: "三项都过", judge: "model", prevents: "" }, why: "前两次漏了", at: "2026-10-30T12:00:00Z", by: "model", status: "open" },
  ];
  const rows = manualRows([item({})], flows, [], t, { focus: null, expanded: null, proposals, skipped: [{ flow: "bugfix", step: "ghost", skipped: 3 }] });
  const card = (key) => { const r = rows.find((x) => x.key === key); return [r.title, r.detail]; };
  assert.deepEqual(card("proposal-n1"), ["新流程「ui」：", []], "named by its flow");
  assert.deepEqual(card("proposal-n2"), ["新流程「文案」：初稿 → 你看过", ["近 7 天纠正 9 次"]]);
  assert.deepEqual(rows.find((r) => r.key === "proposal-n2").actions.map((a) => [a.label, a.action]), [["加上", { op: "proposal-answer", id: "n2", yes: true }], ["不用", { op: "proposal-answer", id: "n2", yes: false }]]);
  assert.deepEqual(card("proposal-q1"), ["在「ghost」后面加一步「过门」", ["三项都过", "前两次漏了"]]);
  assert.equal(rows.find((r) => r.key === "skipped-bugfix-ghost").title, "「ghost」在最近 5 项中被跳过 3 次，删除这一步吗？");
});

test("the band's line for an item whose flow cannot be read: its flow's name, where it stands by its state, nothing on hover; an item that is the model's with no next step says what it needs, or its step", () => {
  const lost = coachBand([item({ flow: "gone", needs: "", goal: "" })], flows, "s1", t);
  assert.deepEqual([lost.verb, lost.note, lost.detail, lost.actions], ["gone", "confirm", "", []]);
  assert.equal(coachBand([item({ flow: "gone", goal: "" })], flows, "s1", t).note, "还需：你按一次跳过");
  const idle = coachBand([item({ met: [m("reproduce")], needs: "" })], flows, "s1", t);
  assert.deepEqual([idle.verb, idle.note, idle.actions], ["bugfix", "找根因", []], "nothing next: no 开始执行");
});

// An item's parts (core/work.ts partsOf): the findings of its critique the person took or left for later, listed under
// it instead of as items of their own; the item held at its work step while any is still to fix (改完再回到验收).
const part = (id, status, over = {}) => ({ id, flow: "feature", title: `问题 ${id}`, state: "settle", needs: "", goal: `改 ${id}`, status, at: "2026-12-15T09:00:00Z", session: "s1", met: [], next: `改 ${id}`, parent: "p1", finding: id, ...over });
const parent = (over = {}) => ({ id: "p1", flow: "feature", title: "起步流程加定稿", state: "confirm", needs: "", goal: "", status: "open", at: "2026-12-15T10:00:00Z", session: "s1", met: ["settle", "mockup", "build", "verify", "critique"].map((s) => m(s)), next: "", ...over });

test("an item's parts are listed under it, counted by how they stand; listed, the ones left for later are chosen and taken out together or given up", () => {
  const items = [parent(), part("x1", "open"), part("x2", "held"), part("x3", "held"), part("x4", "done"), part("x5", "dropped")];
  const rows = workRows(items, [flow("feature")], t, { own: "s1" });
  assert.deepEqual(rows.filter((r) => r.kind === "work").map((r) => r.key), ["work-p1"], "the parts are no rows of their own");
  const line = rows.find((r) => r.key === "parts-p1");
  assert.equal(line.lead, "评论 4 条：要改 1 · 以后再说 2 · 已改 1", "made of its critique's findings; the one given up not counted");
  assert.deepEqual(line.items[0].action, { op: "parts-open", id: "p1", open: true });
  assert.equal(rows.filter((r) => r.kind === "check").length, 0, "folded: the line alone");
  const open = workRows(items, [flow("feature")], t, { own: "s1", partsOpen: ["p1"], partsChosen: ["x2", "x1"] });
  const under = open.slice(open.findIndex((r) => r.key === "parts-p1") + 1);
  assert.deepEqual(under.slice(0, 4).map((r) => (r.kind === "check" ? `${r.on ? "[x]" : "[ ]"} ${r.label}` : r.text)), ["○ 要改 · 问题 x1", "[x] 问题 x2", "[ ] 问题 x3", "✓ 已改 · 问题 x4"]);
  assert.deepEqual(under[4].items.map((b) => [b.label, b.action]), [["拿出来做（1 条）", { op: "parts-take", parent: "p1", parts: ["x2"] }], ["放弃勾中的", { op: "parts-drop", parts: ["x2"] }]], "only a part left for later is chosen");
  // Taken out together into an item of their own: 功能点, its critique not met.
  const taken = workRows([parent({ id: "n1", met: [], state: "settle" }), part("x2", "open", { parent: "n1" })], [flow("feature")], t, {});
  assert.equal(taken.find((r) => r.key === "parts-n1").lead, "功能点 1：要改 1");
});

test("parts still to fix hold the item at its work step: the row says to fix them and go back to 验收, the model is told which, and it does not get past that step until they are done", () => {
  const items = workItemsOf([{ id: "s1", last: "2026-12-15T10:00:00Z", turns: [], files: [], commits: [], items: [
    { t: "item", turn: 1, ...parent(), met: ["settle", "mockup", "build", "verify", "critique"].map((s) => m(s)) },
    { t: "item", turn: 1, ...part("x1", "open") },
    { t: "item", turn: 1, ...part("x2", "held") },
  ] }], [flow("feature")]);
  const p1 = items.find((i) => i.id === "p1");
  assert.equal(p1.holds, "build");
  assert.equal(stripText(itemProgress(p1, flow("feature")).cells.map((c) => ({ title: c.id, cell: c.cell }))), "✓settle ✓mockup ▸build ·verify ✓critique ·confirm ·done");
  const row = workRows(items, [flow("feature")], t, { own: "s1" }).find((r) => r.key === "work-p1");
  assert.equal(row.detail, "下一步：改完 1 条要改的，再回到验收");
  assert.deepEqual(row.actions[0].action, { op: "work-go-on", id: "p1", next: "改完 #p1 的 1 条要改的，再回到验收", at: p1.at });
  assert.match(workContext(items, [flow("feature")])[0], /#p1 «起步流程加定稿» \(feature: met settle, mockup, critique; at build 实现, parts to fix \(report each with status done once fixed\): #x1 «问题 x1»\)$/);
  assert.ok(!workContext(items, [flow("feature")])[0].includes("#x2"), "a part left for later is not the model's to fix");
  // Sent back by the triage, the model meets 实现 again only once its part is reported done, in the same call or before.
  const back = items.map((i) => (i.id === "p1" ? { ...i, met: i.met.filter((x) => x.step !== "build" && x.step !== "verify"), holds: undefined } : i));
  const early = workEvents({ items: [{ id: "p1", flow: "feature", title: "起步流程加定稿", met: ["settle", "mockup", "build"] }] }, [flow("feature")], back, "2026-12-16T00:00:00Z", 2, () => "n");
  assert.match(early.errors[0], /#p1 has 1 part\(s\) still to fix \(#x1 «问题 x1»\)/);
  const both = workEvents({ items: [{ id: "x1", flow: "feature", title: "问题 x1", status: "done" }, { id: "p1", flow: "feature", title: "起步流程加定稿", met: ["settle", "mockup", "build"] }] }, [flow("feature")], back, "2026-12-16T00:00:00Z", 2, () => "n");
  assert.deepEqual([both.errors, both.events.map((e) => [e.id, e.status, e.state])], [[], [["x1", "done", "settle"], ["p1", "open", "verify"]]]);
  // All fixed: nothing holds it.
  assert.equal(workItemsOf([{ id: "s1", last: "", turns: [], files: [], commits: [], items: [{ t: "item", turn: 1, ...parent() }, { t: "item", turn: 1, ...part("x1", "done") }] }], [flow("feature")]).find((i) => i.id === "p1").holds, undefined);
});

test("a closed item stands among the work put aside while it has parts left for later, with no 取消暂缓 of its own; the band, the flow tab and the turn's item skip the parts", () => {
  const items = [parent({ status: "done", met: [...parent().met, m("confirm")], state: "done", needs: "你确认这件做完了" }), part("x1", "held"), part("x2", "done")];
  const rows = workRows(items, [flow("feature")], t, { open: ["held"] });
  assert.equal(rows.find((r) => r.kind === "section").text, "已暂缓");
  const row = rows.find((r) => r.key === "work-p1");
  assert.deepEqual([row.detail, row.actions], ["", []], "closed: what it needed is behind it, and nothing to take up but its parts");
  assert.equal(workRows([items[0], part("x1", "done")], [flow("feature")], t, { open: ["held"] }).length, 0, "none left for later: gone from the tab");
  const going = [parent(), part("x1", "open", { at: "2026-12-16T00:00:00Z" })];
  assert.equal(turnItem(going, "s1").id, "p1", "the newest on the way is a part: the turn is about its item");
  assert.equal(coachBand(going, [flow("feature")], "s1", t).title, "起步流程加定稿");
  assert.ok(!manualRows(going, [flow("feature")], [], t, { focus: null, expanded: null, menu: null }).some((r) => r.key === "work-x1"));
});

test("拿出来做: the chosen parts left for later become the parts of a new item at its flow's first step; a later report or press in the same session keeps the item a part is under", () => {
  const was = [parent({ status: "done", met: [...parent().met, m("confirm")] }), part("x1", "held"), part("x2", "held"), part("x3", "held")];
  const events = takeOutEvents([was[1], was[2]], flow("feature"), { id: "n1", title: "问题 x1 等 2 条", goal: "问题 x1、问题 x2" }, "2026-12-16T01:00:00Z", 4);
  assert.deepEqual(events.map((e) => [e.id, e.status, e.state, e.parent ?? null, e.finding ?? null]), [["n1", "open", "settle", null, null], ["x1", "open", "settle", "n1", "x1"], ["x2", "open", "settle", "n1", "x2"]]);
  assert.deepEqual(takeOutEvents([], flow("feature"), { id: "n1", title: "", goal: "" }, "", 4), []);
  // In one session's record, the press after the take-out names no parent: the session's summary keeps the item it is under.
  const at = (i) => `2026-12-16T0${i}:00:00Z`;
  const log = [{ t: "session", id: "s1", host: "claude-code", at: at(0) }, ...was.map((i) => ({ t: "item", turn: 1, ...i, at: at(0) })), ...events, { t: "item", turn: 5, ...holdEvent({ ...was[1], status: "open" }, true, at(2), 5) }];
  const items = workItemsOf([summarize(parseLog(log.map((e) => JSON.stringify(e)).join("\n")))], [flow("feature")]);
  assert.deepEqual(items.filter((i) => i.parent !== undefined).map((i) => [i.id, i.parent, i.finding, i.status]).sort(), [["x1", "n1", "x1", "held"], ["x2", "n1", "x2", "open"], ["x3", "p1", "x3", "held"]]);
  const rows = workRows(items, [flow("feature")], t, { open: ["held"] });
  assert.deepEqual(rows.filter((r) => r.kind === "presses").map((r) => r.lead), ["功能点 2：要改 1 · 以后再说 1", "评论 1 条：以后再说 1"]);
});

test("the item parts are taken out into, by 拿出来做 or by 标为完成 on an item with parts still to fix: an id no item has, the first part's title with how many, their titles its goal", async () => {
  const { takenOut } = await import("../../dist/shell/board-app.js");
  const at = "2026-12-16T09:00:00.000Z", stamp = Date.parse(at).toString(36).slice(-6);
  const parts = [part("x1", "open"), part("x2", "open")];
  assert.deepEqual(takenOut([parent(), ...parts], parts, at, t), { id: `${stamp}0`, title: "问题 x1 等 2 条", goal: "问题 x1、问题 x2" });
  assert.equal(takenOut([parent({ id: `${stamp}0` })], parts.slice(0, 1), at, t).id, `${stamp}1`, "an id taken already: the next");
  assert.equal(takenOut([], parts.slice(0, 1), at, t).title, "问题 x1", "one part: its title alone");
  assert.equal(takenOut([], parts, at, wordsFor("en")).title, "问题 x1 and others (2)", "in English");
});

test("a report that names no status leaves an item as it stands: closed or given up by the person stays so, open said outright takes it up again", () => {
  const was = (status) => [item({ id: "a1", flow: "bugfix", status, met: [m("reproduce")], state: "rootcause" })];
  const report = (over = {}) => ({ items: [{ id: "a1", flow: "bugfix", title: "导出跳过不留", needs: "等你看", ...over }] });
  const status = (st, over) => workEvents(report(over), [flow("bugfix")], was(st), "2026-12-16T10:00:00Z", 3, () => "n").events[0].status;
  assert.deepEqual(["done", "dropped", "held", "open"].map((st) => status(st)), ["done", "dropped", "held", "open"]);
  assert.deepEqual(["done", "dropped"].map((st) => status(st, { status: "open" })), ["open", "open"], "taken up again when the report says so");
  assert.equal(status("held", { status: "open" }), "held", "out of 已暂缓 only by the person");
  assert.equal(workEvents({ items: [{ flow: "bugfix", title: "新的" }] }, [flow("bugfix")], [], "2026-12-16T10:00:00Z", 3, () => "n").events[0].status, "open", "a new item is open");
});
