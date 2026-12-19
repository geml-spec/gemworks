import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COACH_FLOWS, manualRows, readCoachFlow } from "../../dist/shell/coach.js";
import { applyToFlow, expireEvent, expiring, flowText, hasRulesBlock, holding, isRulesFile, newFlow, newProposals, parseProposals, parseRules, pendingRule, pendingRuleOf, proposalsText, renameContext, ruleAsk, ruleRefusal, rulesText, rulesWatched, SEEN_KEPT, SEEN_WIDTH, sharedRule, skippedSteps, staleNames, stepId } from "../../dist/shell/growth.js";
import { wordsFor } from "../../dist/shell/text.js";
import { processGaps } from "../../dist/core/audit.js";
import { signoffPage } from "../../dist/core/signoff-page.js";
import { itemProgress, stepOwed } from "../../dist/core/work.js";

const t = wordsFor("zh");
const flows = COACH_FLOWS.map((name) => readCoachFlow(name, readFileSync(new URL(`../../flows/starter/${name}.geml`, import.meta.url), "utf8")));
const flow = (name) => flows.find((f) => f.name === name);
const m = (step, over = {}) => ({ step, at: "2026-10-26T09:00:00Z", turn: 1, ...over });
const item = (over) => ({ id: "a1", flow: "bugfix", title: "导出跳过不留", state: "verify", needs: "", goal: "", status: "open", at: "2026-10-26T10:00:00Z", session: "s1", met: [m("reproduce"), m("fix")], next: "", ...over });

test("the model's proposals are checked: a step after one the flow has, a new kind of work with its steps; one proposed before is not again", () => {
  const r = newProposals([
    { kind: "add-step", flow: "feature", after: "verify", title: "过三道门", need: "三项都过", judge: "fact", prevents: "带着类型错发出去", why: "bugfix 每次都过" },
    { kind: "new-flow", name: "release", title: "发版", steps: [{ title: "升版本", judge: "model" }, { title: "推送", need: "你点头", judge: "you" }], why: "连着三件归不进" },
    { kind: "add-step", flow: "feature", after: "done", title: "x", why: "" },
    { kind: "add-step", flow: "nowhere", after: "a", title: "x", why: "" },
    { kind: "new-flow", title: "空的", steps: [], why: "" },
    { kind: "rename", why: "" },
  ], flows, [], "2026-10-26T10:00:00Z", (n) => `q${n}`);
  assert.deepEqual(r.added.map((p) => [p.id, p.kind, p.flow, p.after ?? "", p.step?.title ?? p.title, p.status, p.by]), [
    ["q0", "add-step", "feature", "verify", "过三道门", "open", "model"], ["q1", "new-flow", "release", "", "发版", "open", "model"],
  ]);
  assert.deepEqual(r.added[1].steps.map((s) => [s.title, s.judge]), [["升版本", "model"], ["推送", "you"]]);
  assert.deepEqual(r.errors, ["proposal 3: feature has no step \"done\" to add after", "proposal 4: no flow \"nowhere\"", "proposal 5: a new kind of work needs its title and its steps", "proposal 6: no flow \"\""]);
  assert.deepEqual(newProposals([{ kind: "add-step", flow: "feature", after: "verify", title: "过三道门", why: "" }], flows, r.added, "x", () => "z").errors, ["proposal 1: already proposed"]);
  assert.deepEqual(parseProposals(proposalsText(r.added)), r.added, "the file reads back the same");
  assert.match(stepId("过三道门", []), /^s[0-9a-z]+$/);
  assert.equal(stepId("Sync Dev", ["sync-dev"]), "sync-dev-2");
});

test("a flow changed by a proposal: a step added after another, the way on through it; a step taken out, its ways joined around it; written back as the project's own and read the same", () => {
  const feat = flow("feature");
  const added = applyToFlow(feat, { kind: "add-step", after: "verify", step: { id: "gates", title: "过三道门", need: "三项都过", judge: "fact", prevents: "带着类型错发出去" } });
  assert.deepEqual(added.states.map((s) => s.id), ["settle", "mockup", "build", "verify", "gates", "critique", "confirm", "done"]);
  assert.deepEqual(added.edges.filter((e) => !e.back).map((e) => `${e.from}>${e.to}`), ["settle>mockup", "mockup>build", "build>verify", "verify>gates", "gates>critique", "critique>confirm", "confirm>done"]);
  const read = readCoachFlow("feature", flowText(added), feat);
  assert.deepEqual(read.states.map((s) => [s.id, s.judge, s.expires === true, s.background === true, s.since]), added.states.map((s) => [s.id, s.judge, s.expires === true, s.background === true, s.since]));
  assert.deepEqual(readCoachFlow("feature", flowText(added)).states.find((s) => s.id === "critique").since, "2026-12-01", "written back, the critique keeps its day without the shipped flow beside it");
  assert.deepEqual(read.diff, { added: ["过三道门"], removed: [] });
  assert.deepEqual(read.edges.filter((e) => e.back).map((e) => [e.from, e.to, e.label]), [["confirm", "build", "你说不对"], ["confirm", "settle", "方向不对"]]);
  const removed = applyToFlow(feat, { kind: "remove-step", remove: "settle" });
  assert.deepEqual(removed.states.map((s) => s.id), ["mockup", "build", "verify", "critique", "confirm", "done"]);
  assert.deepEqual(removed.edges.filter((e) => e.back).map((e) => [e.from, e.to]), [["confirm", "build"], ["confirm", "mockup"]], "a way back into the step taken out goes to the step after it");
  const fresh = readCoachFlow("release", flowText(newFlow({ flow: "release", title: "发版", steps: [{ id: "bump", title: "升版本", need: "", judge: "model", prevents: "" }, { id: "push", title: "推送", need: "你点头", judge: "you", prevents: "" }] })));
  assert.deepEqual([fresh.title, fresh.states.map((s) => s.id), fresh.states[1].judge], ["发版", ["bump", "push", "done"], "you"]);
});

test("gemworks proposes taking out a step skipped in most of a flow's recent finished items; one declined is not proposed again", () => {
  const done = (n, met) => item({ id: `d${n}`, status: "done", at: `2026-10-2${n}T00:00:00Z`, met: met.map((s) => m(s)) });
  const rest = ["rootcause", "failtest", "fix", "verify", "confirm"];
  const items = [done(1, rest), done(2, rest), done(3, rest), done(4, ["reproduce", ...rest]), done(5, rest)];
  assert.deepEqual(skippedSteps(items, flows, []), [{ flow: "bugfix", step: "reproduce", skipped: 4 }]);
  assert.deepEqual(skippedSteps(items.slice(1), flows, []), [], "fewer than five finished: too few to tell");
  assert.deepEqual(skippedSteps(items, flows, [{ id: "k", kind: "remove-step", flow: "bugfix", remove: "reproduce", why: "", at: "x", by: "gemworks", status: "declined" }]), []);
});

test("a step the flow gained on a day is owed only by the items not past its place before that day: the others do not skip it, have no gap for it, count nothing toward taking it out, and their sheet says why", () => {
  // 定目标 joined on 2026-12-11, before 做 and 查; it is the person's to judge and no background step.
  const chart = { initial: "aim", states: { aim: { title: "定目标", description: "目标写下了", judge: "you", since: "2026-12-11" }, make: { title: "做", judge: "model" }, check: { title: "查", judge: "model" }, done: { title: "完成", final: true } }, transitions: [{ from: "aim", to: "make" }, { from: "make", to: "check" }, { from: "check", to: "done" }] };
  const trial = readCoachFlow("trial", `=== diagram {#flow format=geml-statechart caption="试"}\n${JSON.stringify(chart)}\n===\n`);
  const aim = trial.states[0];
  assert.deepEqual([aim.id, aim.since, aim.background], ["aim", "2026-12-11", undefined], "the day is kept on a step that is no background step");
  assert.equal(readCoachFlow("trial", flowText(trial)).states[0].since, "2026-12-11", "and written back");
  const on = (day) => (step) => ({ step, at: `${day}T09:00:00.000Z`, turn: 1 });
  const one = (over) => item({ flow: "trial", status: "done", state: "done", ...over });
  const cellsOf = (i) => itemProgress(i, trial).cells.map((c) => `${c.id}:${c.cell}`);

  const before = one({ met: ["make", "check"].map(on("2026-12-10")) });
  assert.equal(stepOwed(before, trial, aim), false);
  assert.deepEqual(cellsOf(before), ["aim:ahead", "make:met", "check:met", "done:met"], "finished before the day: not skipped");
  assert.deepEqual(processGaps(before, trial), [], "no gap");
  const zh = wordsFor("zh");
  const sheet = signoffPage({ item: before, flow: trial, opened: before.met[0].at, commits: [], artifacts: [], clock: (x) => x.slice(5, 16).replace("T", " "), day: (x) => x.slice(0, 16).replace("T", " "), t: zh, self: "验收单.geml" });
  assert.ok(sheet.includes("已完成：2 步都过了。"), "the sheet counts the steps it owed");
  assert.ok(sheet.includes("| 定目标 | 你判 | 此步加入流程前已通过 |"), "and the step's row says why it is not owed");
  assert.ok(!sheet.includes("已跳过") && !sheet.includes("「定目标」"), "no skip, no gap on the sheet");

  const under = one({ status: "open", state: "check", met: [on("2026-12-10")("make")] });
  assert.deepEqual(cellsOf(under), ["aim:ahead", "make:met", "check:here", "done:ahead"], "on its way and past the place before the day: not skipped either");
  assert.deepEqual(processGaps({ ...under, met: [...under.met, on("2026-12-12")("check")] }, trial), [], "nor once it finishes after the day");

  const after = one({ met: ["make", "check"].map(on("2026-12-11")) });
  assert.equal(stepOwed(after, trial, aim), true);
  assert.deepEqual(cellsOf(after), ["aim:skipped", "make:met", "check:met", "done:met"], "past the place on the day or later: skipped");
  assert.deepEqual(processGaps(after, trial), [{ step: "aim", kind: "skipped" }]);
  // A step in the middle: the step before it met before the day is past its place too (the item was on its way to the next).
  const mid = readCoachFlow("mid", `=== diagram {#flow format=geml-statechart caption="试"}\n${JSON.stringify({ ...chart, states: { make: chart.states.make, aim: chart.states.aim, check: chart.states.check, done: chart.states.done } })}\n===\n`);
  const onWay = (day) => one({ flow: "mid", status: "open", state: "check", met: [on(day)("make")] });
  assert.deepEqual([stepOwed(onWay("2026-12-10"), mid, mid.states[1]), itemProgress(onWay("2026-12-10"), mid).here], [false, "check"], "it stays where it stood");
  assert.deepEqual([stepOwed(onWay("2026-12-11"), mid, mid.states[1]), itemProgress(onWay("2026-12-11"), mid).here], [true, "aim"], "one that got there on the day stands at the new step");
  const fresh = one({ status: "open", state: "aim", met: [] });
  assert.deepEqual([itemProgress(fresh, trial).here, itemProgress(fresh, trial).whose], ["aim", "you"], "an item not yet there stands at it, whenever it was opened");
  assert.deepEqual(processGaps(one({ met: [] }), trial).map((g) => `${g.step}:${g.kind}`), ["aim:unfinished", "make:unfinished", "check:unfinished"], "closed with nothing met: every step owed");

  const five = (day) => [1, 2, 3, 4, 5].map((n) => one({ id: `t${n}`, at: `${day}T0${n}:00:00Z`, met: ["make", "check"].map(on(day)) }));
  assert.deepEqual(skippedSteps(five("2026-12-10"), [trial], []), [], "five finished before the day: no proposal to take the step out");
  assert.deepEqual(skippedSteps(five("2026-12-12"), [trial], []), [{ flow: "trial", step: "aim", skipped: 5 }], "five that skipped it since: proposed");
  // A step with no day is owed by every item, as before.
  const plain = { ...trial, states: trial.states.map((s) => (s.id === "aim" ? { ...s, since: undefined } : s)) };
  assert.deepEqual(processGaps(before, plain), [{ step: "aim", kind: "skipped" }]);
});

test("a rule holds a call matching its key while the step it requires is unmet on this session's work item; the rules files are the person's", () => {
  const rules = [{ id: "r1", flow: "bugfix", requires: "verify", key: "Bash(node scripts/sync-dev.mjs*)", text: "三道门都过才同步", why: "0.2.55", at: "x", layer: "project" }];
  assert.deepEqual(parseRules(rulesText(rules), "project"), rules);
  const held = ruleRefusal(rules, item({}), flows, ["Bash(node scripts/sync-dev.mjs ../dev)"]);
  assert.equal(held.reason, "规定：三道门都过才同步（「导出跳过不留」的「验证」还没满足）");
  assert.equal(ruleRefusal(rules, item({ met: [m("reproduce"), m("fix"), m("verify")] }), flows, ["Bash(node scripts/sync-dev.mjs ../dev)"]), undefined, "the step met: through");
  assert.equal(ruleRefusal(rules, item({}), flows, ["Bash(npm test)"]), undefined, "another call: through");
  assert.equal(ruleRefusal(rules, item({ flow: "feature" }), flows, ["Bash(node scripts/sync-dev.mjs x)"]), undefined, "another flow's item: through");
  assert.equal(ruleRefusal(rules, undefined, flows, ["Bash(node scripts/sync-dev.mjs x)"]), undefined, "no work item on the way: through");
  for (const p of ["C:\\w\\.geml\\rules.geml", "/w/.gemworks/rules.geml"]) assert.equal(isRulesFile(p), true, p);
  // Every other spelling the file system takes for the same file: doubled separators, . and .., either case, no folder before it.
  for (const p of [".geml/rules.geml", "/w/.geml//rules.geml", "/w/.geml/./rules.geml", "/w/.geml/x/../rules.geml", "/w/.GEML/Rules.geml", "C:\\w\\.gemworks\\\\rules.geml", "/w/src/../.gemworks/rules.geml"]) assert.equal(isRulesFile(p), true, p);
  // What Windows opens as the same file: dots and blanks after the name, a stream after it, a drive before a relative path.
  for (const p of ["/w/.geml/rules.geml.", "/w/.geml/rules.geml ", "C:\\w\\.geml\\rules.geml::$DATA", "C:.geml\\rules.geml", "\\\\server\\share\\w\\.gemworks\\rules.geml"]) assert.equal(isRulesFile(p), true, p);
  assert.equal(isRulesFile("/w/docs/rules.geml"), false);
  for (const p of ["/w/.geml/rules.geml.bak", "/w/.geml/coach/rules.geml", "/w/.geml/../rules.geml", "/w/x.geml/rules.geml", ""]) assert.equal(isRulesFile(p), false, p);
  assert.match(ruleAsk({ id: "p1", flow: "bugfix", step: "fix", text: "三道门都过才同步" }, "bugfix", "修"), /改成规定（bugfix · 修，id p1）/);
});

test("a rule on watch holds nothing: the calls it would have held are counted, with when each came and during which work, until the person lets it hold", () => {
  const watching = { id: "r1", flow: "bugfix", requires: "verify", key: "Bash(node scripts/sync-dev.mjs*)", text: "三道门都过才同步", why: "", at: "x", layer: "project", watch: true };
  const other = { id: "r2", flow: "bugfix", requires: "verify", key: "Bash(npm publish*)", text: "验证过了才发布", why: "", at: "x", layer: "project" };
  const rules = [watching, other];
  assert.deepEqual(parseRules(rulesText(rules), "project"), rules, "watch is kept in the file");
  const call = ["Bash(node scripts/sync-dev.mjs ../dev --token abcDEF123456)"];
  const AT = "2026-12-19T04:00:00.000Z";
  assert.equal(ruleRefusal(rules, item({}), flows, call), undefined, "on watch: through");
  const once = rulesWatched(rules, item({}), flows, call, AT);
  assert.deepEqual(once.counted.map((r) => [r.id, r.would, r.seen]), [["r1", 1, [{ at: AT, item: "导出跳过不留" }]]]);
  // The call's own words are kept nowhere: a command line can carry a secret, and no reading of it finds every one.
  assert.doesNotMatch(rulesText(once.rules), /sync-dev\.mjs \.\.|abcDEF|--token/);
  assert.equal(once.rules[1], other, "a rule the call did not meet is as it was");
  // The newest first, and no more kept than SEEN_KEPT.
  let kept = once.rules;
  for (const n of [2, 3, 4]) kept = rulesWatched(kept, item({ title: `第 ${n} 件` }), flows, call, `2026-12-19T0${n}:00:00.000Z`).rules;
  assert.equal(kept[0].would, 4);
  assert.deepEqual(kept[0].seen, [{ at: "2026-12-19T04:00:00.000Z", item: "第 4 件" }, { at: "2026-12-19T03:00:00.000Z", item: "第 3 件" }, { at: "2026-12-19T02:00:00.000Z", item: "第 2 件" }]);
  assert.equal(kept[0].seen.length, SEEN_KEPT);
  // A work item's name is the model's words: cut short, with nothing in it that draws nothing or turns the line around.
  const named = rulesWatched(rules, item({ title: `a\u001b]0;t\u0007 \u202Eb ${"字".repeat(200)}` }), flows, call, AT).counted[0].seen[0].item;
  assert.deepEqual([[...named].length, /[\u0000-\u001f\u202e]/.test(named), named.startsWith("a ]0;t b 字")], [SEEN_WIDTH, false, true]);
  // Nothing is counted for a call that would not have been held, or one a holding rule refuses (it did not run).
  assert.deepEqual(rulesWatched(rules, item({ met: [m("reproduce"), m("fix"), m("verify")] }), flows, call, AT).counted, [], "the step met");
  assert.deepEqual(rulesWatched(rules, item({}), flows, ["Bash(npm test)"], AT).counted, [], "another call");
  assert.deepEqual(rulesWatched(rules, undefined, flows, call, AT).counted, [], "no work item on the way");
  const both = [watching, { ...other, key: "Bash(node scripts/*)" }];
  assert.equal(ruleRefusal(both, item({}), flows, call).rule.id, "r2", "the rule that holds refuses it, whichever comes first");
  assert.deepEqual(rulesWatched(both, item({}), flows, call, AT).counted, [], "and the one on watch counts nothing of a call that did not run");
  // 开始拦: it holds from then on, and what it counted while it watched goes.
  const now = holding(kept[0]);
  assert.deepEqual(now, { id: "r1", flow: "bugfix", requires: "verify", key: "Bash(node scripts/sync-dev.mjs*)", text: "三道门都过才同步", why: "", at: "x", layer: "project" });
  assert.equal(ruleRefusal([now], item({}), flows, call).rule.id, "r1");
  // A file written by hand: only `"watch": true` watches. A slip there leaves a rule that holds, never a line that is lost.
  for (const slip of ["yes", "true", 1, false, null]) {
    const read = parseRules(rulesText([{ ...watching, watch: slip, would: 3, seen: [{ at: AT, item: "x" }] }]), "project");
    assert.deepEqual(read, [{ id: "r1", flow: "bugfix", requires: "verify", key: "Bash(node scripts/sync-dev.mjs*)", text: "三道门都过才同步", why: "", at: "x", layer: "project" }], String(slip));
    assert.equal(ruleRefusal(read, item({}), flows, call).rule.id, "r1");
  }
  // What it counted is read as this module writes it: a whole number above nothing; a few entries, each short, nothing undrawn in them.
  const wild = parseRules(rulesText([{ ...watching, would: -5.5, seen: [...Array.from({ length: 500 }, () => ({ at: "y".repeat(5000), item: "x".repeat(5000) })), 7, "Bash(x)", { at: AT }] }]), "project")[0];
  assert.deepEqual([wild.would, wild.seen.length, [...wild.seen[0].item].length, [...wild.seen[0].at].length], [undefined, SEEN_KEPT, SEEN_WIDTH, SEEN_WIDTH]);
  assert.deepEqual(parseRules(rulesText([{ ...watching, would: "2", seen: "Bash(x)" }]), "project")[0], watching, "a count or calls of the wrong kind are left out, the rule stays on watch");
  assert.deepEqual(parseRules(rulesText([{ ...watching, seen: ["Bash(curl -u a:b)", { at: AT, item: "a\u001b]0;t\u0007 \u202Eb" }] }]), "project")[0].seen, [{ at: AT, item: "a ]0;t b" }], "a line of an earlier kind, a call's words, is not read");
  // The team's file is the repository's: a rule read from it always holds, whatever is written there, and carries no count.
  const team = parseRules(rulesText([{ ...watching, would: 4, seen: [{ at: AT, item: "x" }] }]), "team");
  assert.deepEqual(team, [{ id: "r1", flow: "bugfix", requires: "verify", key: "Bash(node scripts/sync-dev.mjs*)", text: "三道门都过才同步", why: "", at: "x", layer: "team" }]);
  assert.equal(ruleRefusal(team, item({}), flows, call).rule.id, "r1");
  // A project rule as the team's file takes it: it holds there, with nothing it counted here.
  assert.deepEqual(sharedRule({ ...watching, watch: false, held: 2, would: 4, seen: [{ at: AT, item: "x" }] }), { id: "r1", flow: "bugfix", requires: "verify", key: "Bash(node scripts/sync-dev.mjs*)", text: "三道门都过才同步", why: "", at: "x", layer: "team" });
});

test("a rules file's text holds the rules block whole or says nothing about the rules: read as the rules themselves are read", () => {
  const rules = [{ id: "r1", flow: "bugfix", requires: "verify", key: "Bash(x*)", text: "x", why: "", at: "x", layer: "project" }];
  const whole = rulesText(rules);
  // An empty block says there are none; either line ending, blanks around its lines, a mark before its first: all read, as parseRules reads them.
  for (const text of [whole, rulesText([]), whole.replace(/\n/g, "\r\n"), whole.replace("=== data", "  \t=== data"), `\uFEFF=== data {#rules format=jsonl}\n===\n`]) {
    assert.equal(hasRulesBlock(text), true, JSON.stringify(text.slice(0, 40)));
  }
  assert.equal(parseRules(whole.replace("=== data", "  \t=== data"), "project").length, 1);
  // No block, or one cut short before the line that closes it (another process is writing it): nothing is known.
  const cut = whole.slice(0, whole.lastIndexOf("==="));
  for (const text of ["", "=== meta\ntitle = \"规定\"\n===", cut, cut.slice(0, cut.length - 20), "=== data {#rules format=jsonl}", whole.replace(/\n/g, "\r")]) {
    assert.equal(hasRulesBlock(text), false, JSON.stringify(text.slice(-40)));
  }
});

test("改成规定，先观察: the press's mark says the rule starts on watch, the model's words do not; no id reads as another id with a mode", () => {
  assert.deepEqual(pendingRuleOf(pendingRule("p1", false)), { id: "p1", watch: false });
  assert.deepEqual(pendingRuleOf(pendingRule("p1", true)), { id: "p1", watch: true });
  for (const id of ["p1?watch", `{"id":"p2","watch":true}`, "", "中文 id"]) assert.deepEqual(pendingRuleOf(pendingRule(id, false)), { id, watch: false }, id);
  // A mark a build before watch left is the practice's id alone.
  assert.deepEqual(pendingRuleOf("p1"), { id: "p1", watch: false });
  assert.match(ruleAsk({ id: "p1", flow: "bugfix", step: "fix", text: "三道门都过才同步" }, "bugfix", "修", true), /改成规定，先观察不拦（bugfix · 修，id p1）/);
});

test("a fact that expires is taken back once the work changes after it; one that does not, stays", () => {
  const i = item({ met: [m("reproduce"), m("fix"), m("verify")] });
  assert.deepEqual(expiring(i, flow("bugfix")), ["verify"]);
  const ev = expireEvent(i, ["verify"], "改过，要重跑", "2026-10-26T11:00:00Z", 4);
  assert.deepEqual([ev.met.map((x) => x.step), ev.needs, ev.turn], [["reproduce", "fix"], "改过，要重跑", 4]);
  assert.deepEqual(expiring(item({ flow: "optimize", met: [m("baseline")] }), flow("optimize")), [], "the baseline does not expire");
});

test("the manual shows the proposals on their flow and a new kind of work on top, the rules on the step they require, 改成规定 on a step's practice", () => {
  const proposals = [
    { id: "q0", kind: "add-step", flow: "bugfix", after: "verify", step: { id: "gates", title: "过三道门", need: "三项都过", judge: "fact", prevents: "" }, why: "每次都过", at: "x", by: "model", status: "open" },
    { id: "q1", kind: "new-flow", flow: "release", title: "发版", steps: [{ id: "bump", title: "升版本", need: "", judge: "model", prevents: "" }], why: "", at: "x", by: "model", status: "open" },
    { id: "q2", kind: "add-step", flow: "bugfix", after: "fix", step: { id: "y", title: "答过的", need: "", judge: "model", prevents: "" }, why: "", at: "x", by: "model", status: "declined" },
  ];
  const rules = [{ id: "r1", flow: "bugfix", requires: "verify", key: "Bash(x*)", text: "三道门都过才同步", why: "", at: "x", layer: "project", held: 2 }];
  const practices = [{ id: "p1", flow: "bugfix", step: "fix", text: "先读契约", why: "", at: "x", by: "person", layer: "project" }];
  const rows = manualRows([item({})], flows, practices, t, { focus: null, expanded: ["bugfix"], proposals, rules, skipped: [{ flow: "bugfix", step: "reproduce", skipped: 4 }] });
  const cards = rows.filter((r) => r.kind === "card").map((r) => [r.title, r.actions.map((b) => b.label)]);
  assert.deepEqual(cards, [["新流程「发版」：升版本", ["加上", "不用"]], ["在「验证」后面加一步「过三道门」", ["加上", "不用"]], ["「复现」在最近 5 项中被跳过 4 次，删除这一步吗？", ["删除", "保留"]]]);
  assert.deepEqual(rows.find((r) => r.key === "step-bugfix-verify").rules, ["规定：三道门都过才同步 · 已拦截 2 次"]);
  assert.deepEqual(rows.find((r) => r.key === "practice-p1").actions.map((b) => [b.label, b.action]), [["改成规定", { op: "practice-rule", id: "p1" }], ["⋯", { op: "manual-menu", key: "practice:p1" }]]);
});

test("a flow exported is one GEML file: its route reads back as the flow, its practices and rules ride along, the person's own stay home", async () => {
  const { parsePractices } = await import("../../dist/core/practices.js");
  const { exportText, referenceName } = await import("../../dist/shell/growth.js");
  const practices = [
    { id: "p1", flow: "bugfix", step: "fix", text: "先读契约", why: "10-22", at: "x", by: "model", layer: "project", session: "s1", turn: 3 },
    { id: "p2", flow: "bugfix", step: "fix", text: "回复用中文", why: "", at: "x", by: "memory", layer: "personal" },
    { id: "p3", flow: "feature", step: "build", text: "别的流程的", why: "", at: "x", by: "model", layer: "project" },
  ];
  const rules = [{ id: "r1", flow: "bugfix", requires: "verify", key: "Bash(x*)", text: "过了才同步", why: "", at: "x", layer: "project", held: 3 }, { id: "r2", flow: "bugfix", requires: "verify", key: "Bash(y*)", text: "先观察的", why: "", at: "x", layer: "project", watch: true, would: 2, seen: [{ at: "2026-12-02T12:30:00Z", item: "一件事" }] }];
  const text = exportText(flow("bugfix"), practices, rules);
  assert.deepEqual(parseRules(text, "project").find((r) => r.id === "r2"), { id: "r2", flow: "bugfix", requires: "verify", key: "Bash(y*)", text: "先观察的", why: "", at: "x", layer: "project", watch: true }, "a rule on watch is exported on watch; what it counted here, and the calls it met, stay home");
  assert.deepEqual(readCoachFlow("bugfix", text).states.map((s) => s.id), flow("bugfix").states.map((s) => s.id));
  assert.deepEqual(parsePractices(text, "team").practices.map((p) => [p.id, p.session]), [["p1", undefined]], "the person's own and other flows' stay out; where it was learned stays home");
  assert.deepEqual(parseRules(text, "team").map((r) => [r.id, r.held]), [["r1", undefined], ["r2", undefined]]);
  assert.equal(referenceName("/x/exports/flow-bugfix.geml", "ref"), "bugfix");
  assert.equal(referenceName("C:\\x\\中文.geml", "ref"), "ref");
});

test("a reference offers back each step it has that the project's flow lacks, after the step before it; a kind of work the project lacks, as a new one; not twice", async () => {
  const { referenceProposals } = await import("../../dist/shell/growth.js");
  const ref = applyToFlow(flow("feature"), { kind: "add-step", after: "verify", step: { id: "gates", title: "过三道门", need: "三项都过", judge: "fact", prevents: "带着类型错发出去" } });
  const offered = referenceProposals(ref, "team-x", flows, [], "x", (n) => `f${n}`);
  assert.deepEqual(offered.map((p) => [p.kind, p.flow, p.after, p.step.id, p.by, p.ref]), [["add-step", "feature", "verify", "gates", "reference", "team-x"]]);
  assert.deepEqual(referenceProposals(ref, "team-x", flows, offered, "x", () => "g"), [], "offered once");
  const other = { ...newFlow({ flow: "release", title: "发版", steps: [{ id: "bump", title: "升版本", need: "", judge: "model", prevents: "" }] }) };
  assert.deepEqual(referenceProposals(other, "release", flows, [], "x", (n) => `h${n}`).map((p) => [p.kind, p.flow, p.title]), [["new-flow", "release", "发版"]]);
});

test("practices shared with the team move into the repository's .gemworks/; the bridge does it with no workflow in the project", async () => {
  const { mkdtempSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { readPractices, sharePractices, writePractices } = await import("../../dist/store/practices.js");
  const { gitRepo, hook } = await import("../helpers/repo.mjs");
  const root = gitRepo();
  const home = mkdtempSync(join(tmpdir(), "gw-home-"));
  writePractices(root, [{ id: "a", flow: "bugfix", step: "fix", text: "先读契约", why: "", at: "x", by: "model", layer: "project", session: "s", turn: 1 }], false, home);
  assert.equal(sharePractices(root, ["a", "nobody"], home), 1);
  assert.deepEqual(readPractices(root, home).practices.map((p) => [p.id, p.layer, p.session]), [["a", "team", undefined]]);
  // A home of its own (HOME on POSIX, USERPROFILE on Windows): the machine's personal practices are not this test's.
  const empty = mkdtempSync(join(tmpdir(), "gw-home-"));
  const r = hook(gitRepo(), { op: "practice-share", ids: ["x"] }, { HOME: empty, USERPROFILE: empty });
  assert.deepEqual([r.ok, r.practices.list], [true, []]);
});

test("a rule on watch is a card on top of the flow tab, whatever its flow and whether that flow is shown: how often it would have held, the last calls it met, 开始拦 and 删除; its step shows no lock", () => {
  const rules = [
    { id: "r1", flow: "bugfix", requires: "verify", key: "Bash(x*)", text: "三道门都过才同步", why: "", at: "2026-12-01T12:00:00Z", layer: "project", held: 2 },
    { id: "r2", flow: "bugfix", requires: "verify", key: "Bash(npm publish*)", text: "验证过了才发布", why: "", at: "2026-12-02T12:00:00Z", layer: "project", watch: true, would: 2, seen: [{ at: "2026-12-02T12:30:00Z", item: "发 0.4.70" }, { at: "不是时间", item: "手写的" }] },
    { id: "r3", flow: "bugfix", requires: "fix", key: "Bash(git push*)", text: "修好再推", why: "", at: "2026-12-02T12:00:00Z", layer: "project", watch: true },
    { id: "r5", flow: "feature", requires: "verify", key: "Bash(z*)", text: "别的流程的", why: "", at: "x", layer: "project", watch: true, would: 1 },
    { id: "r6", flow: "*", requires: "verify", key: "Bash(w*)", text: "每条都管的", why: "", at: "x", layer: "project", watch: true },
    { id: "r7", flow: "gone", requires: "nowhere", key: "Bash(v*)", text: "流程没了的", why: "", at: "x", layer: "project", watch: true },
  ];
  // feature has no item on the way and is not opened: its rule on watch is shown all the same, or nobody could let it hold.
  const rows = manualRows([item({})], flows, [], t, { focus: null, expanded: ["bugfix"], rules });
  assert.deepEqual(rows.find((r) => r.key === "step-bugfix-verify").rules, ["规定：三道门都过才同步 · 已拦截 2 次"], "only a rule that holds is a lock on its step");
  assert.equal(rows.find((r) => r.key === "step-bugfix-fix").rules, undefined);
  const cards = rows.filter((r) => r.kind === "card");
  assert.deepEqual(cards.map((r) => r.key), ["rule-watch-r2", "rule-watch-r3", "rule-watch-r5", "rule-watch-r6", "rule-watch-r7"]);
  assert.ok(rows.indexOf(cards[0]) < rows.findIndex((r) => r.kind === "section"), "before the flows");
  assert.deepEqual([cards[0].verb, cards[0].title, cards[0].detail], ["观察中", "规定「验证过了才发布」本来会拦的调用：2 次", ["bugfix ·「验证」没满足时拦 Bash(npm publish*)；观察中只记不拦", cards[0].detail[1], "本来会拦：不是时间，在做「手写的」"]]);
  // When each came, in the person's own day and time, and during which work.
  assert.match(cards[0].detail[1], /^本来会拦：12-0[23] \d\d:\d\d，在做「发 0\.4\.70」$/);
  assert.deepEqual(cards[0].actions.map((b) => [b.label, b.primary, b.action.op, b.action.id]), [["开始拦", true, "rule-hold", "r2"], ["删除", undefined, "rule-delete", "r2"]]);
  assert.deepEqual(cards[0].actions[1].action.confirm, { question: "删除规定「验证过了才发布」？", yes: "删除" });
  // One that met nothing yet says so, and 开始拦 is not the press put forward.
  assert.deepEqual([cards[1].title, cards[1].actions.map((b) => b.primary)], ["规定「修好再推」还没遇到会拦的调用", [undefined, undefined]]);
  // Where each would hold: its flow by its title, every flow, or the names its line has when the project no longer has them.
  assert.deepEqual(cards.slice(2).map((c) => c.detail[0]), [`${flows.find((f) => f.name === "feature").title} ·「验证」没满足时拦 Bash(z*)；观察中只记不拦`, "每条流程 ·「验证」没满足时拦 Bash(w*)；观察中只记不拦", "gone ·「nowhere」没满足时拦 Bash(v*)；观察中只记不拦"]);
  // An id a hand-written file repeats: the rows' keys stay apart.
  const twice = manualRows([item({})], flows, [], t, { focus: null, expanded: ["bugfix"], rules: [rules[1], { ...rules[2], id: "r2" }] }).filter((r) => r.kind === "card");
  assert.deepEqual([twice.map((r) => r.key), twice.map((r) => r.actions.map((b) => b.key))], [["rule-watch-r2", "rule-watch-r2-1"], [["rule-hold-r2", "rule-delete-r2"], ["rule-hold-r2-1", "rule-delete-r2-1"]]]);
  // A flow's trend says which of its rules only watch.
  const trend = rows.filter((r) => r.kind === "text" && /新增规定/.test(r.text)).map((r) => r.text.replace(/^\S+\s+/, ""));
  assert.deepEqual(trend, ["验证 新增规定（观察中）；修 新增规定（观察中）", "验证 新增规定"]);
  // Its words in the other languages; one call reads as well as several.
  const en = manualRows([item({})], flows, [], wordsFor("en"), { focus: null, expanded: ["bugfix"], rules });
  assert.deepEqual([en.find((r) => r.key === "rule-watch-r2").verb, en.find((r) => r.key === "rule-watch-r2").title, en.find((r) => r.key === "rule-watch-r5").title, en.find((r) => r.key === "rule-watch-r2").actions.map((b) => b.label)], ["On watch", "Calls the rule «验证过了才发布» would have held: 2", "Calls the rule «别的流程的» would have held: 1", ["Let it hold", "Delete"]]);
});

test("the manual offers to share and export each flow, to share a step's practice or write one for every time into CLAUDE.md, and a field to import a reference", async () => {
  const { inputAction } = await import("../../dist/shell/board.js");
  const practices = [{ id: "p1", flow: "bugfix", step: "fix", text: "先读契约", why: "", at: "x", by: "person", layer: "project" }, { id: "p2", flow: "*", step: "*", text: "回复用中文", why: "", at: "x", by: "person", layer: "personal" }];
  const rows = manualRows([item({})], flows, practices, t, { focus: null, expanded: ["bugfix", "*"] });
  // Each in a menu under a ⋯: the flow's on its heading, a practice's on its row.
  const menu = (key, row) => { const r = manualRows([item({})], flows, practices, t, { focus: null, expanded: ["bugfix", "*"], menu: key }); return r[r.findIndex((x) => x.key === row) + 1].items.map((b) => [b.label, b.action.op]); };
  assert.deepEqual(rows.find((r) => r.key === "manual-bugfix").actions.map((b) => b.label), ["⋯"]);
  assert.deepEqual(menu("flow:bugfix", "manual-bugfix"), [["分享给团队", "flow-share"], ["导出", "flow-export"], ["取消", "manual-menu"]]);
  assert.deepEqual(rows.find((r) => r.key === "practice-p1").actions.map((b) => b.label), ["改成规定", "⋯"]);
  assert.deepEqual(menu("practice:p1", "practice-p1"), [["改成个人", "practice-layer"], ["改成规定，先观察", "practice-rule"], ["分享给团队", "practice-share"], ["取消", "manual-menu"]]);
  assert.deepEqual(menu("practice:p2", "practice-p2"), [["改成项目", "practice-layer"], ["写进 CLAUDE.md", "practice-claude-md"], ["取消", "manual-menu"]]);
  // The + last on 没有在走的 opens the field to import a reference under it, and closes it; no field until then.
  assert.deepEqual(rows.find((r) => r.key === "manual-idle").icon, { press: { key: "manual-import", label: "导入参考", action: { op: "manual-menu", key: "import" } }, glyph: "plus", on: false });
  assert.equal(rows.some((r) => r.kind === "input"), false);
  const opened = manualRows([item({})], flows, practices, t, { focus: null, expanded: ["bugfix", "*"], menu: "import" });
  const idle = opened.findIndex((r) => r.key === "manual-idle");
  assert.deepEqual([opened[idle].icon.on, opened[idle].icon.press.action, opened[idle + 1].field], [true, { op: "manual-menu", key: null }, "import-reference"]);
  // Every flow on the way or opened: the + on a line of its own.
  const alone = manualRows([item({})], flows, practices, t, { focus: null, expanded: flows.map((f) => f.name) }).find((r) => r.key === "manual-idle");
  assert.deepEqual([alone.lead, alone.items, alone.icon.glyph], ["", [], "plus"]);
  assert.deepEqual(inputAction("import-reference", "  ../other/.gemworks  "), { op: "import-file", path: "../other/.gemworks" });
});

test("a project's own flow still showing a name gemworks has since changed: the model is asked to draft new words; they are a proposal, and accepted, the titles change and the ids stay", () => {
  // A copy made before 0.4.61: 验收 was 你确认 then; 过三道门 is the project's own name, which gemworks cannot tell is old.
  const old = { ...flow("bugfix"), states: flow("bugfix").states.map((s) => (s.id === "confirm" ? { ...s, title: "你确认" } : s.id === "verify" ? { ...s, title: "过三道门", need: "三项都过" } : s)) };
  assert.deepEqual(staleNames(old), [{ id: "confirm", was: "你确认", now: "验收" }]);
  assert.deepEqual(flows.flatMap(staleNames), [], "the shipped flows have the names of now");
  const asked = renameContext([old, flow("feature")], []);
  assert.deepEqual(asked.flows, ["bugfix"]);
  assert.equal(asked.lines.length, 1);
  assert.match(asked.lines[0], /confirm «你确认» \(now «验收»\)/);
  assert.match(asked.lines[0], /verify «过三道门» \(三项都过\)/, "every step as it reads, so a name of its own can be drafted too");
  assert.match(asked.lines[0], /kind rename/);
  assert.deepEqual(renameContext([old], [], ["bugfix"]).lines, [], "asked once a session");

  const confirmNeed = old.states.find((s) => s.id === "confirm").need;
  const r = newProposals([
    { kind: "rename", flow: "bugfix", steps: [{ id: "confirm", title: "验收" }, { id: "verify", title: "验证", need: "构建和测试都过" }, { id: "fix", title: "修" }], why: "旧名" },
    { kind: "rename", flow: "bugfix", steps: [{ id: "nowhere", title: "x" }], why: "" },
    { kind: "rename", flow: "bugfix", steps: [{ id: "fix", title: "修" }], why: "" },
    { kind: "rename", flow: "bugfix", steps: [{ id: "fix", title: "改" }], why: "" },
  ], [old], [], "2026-12-17T10:00:00Z", (n) => `q${n}`);
  assert.deepEqual(r.added.map((p) => [p.id, p.kind, p.flow, p.status, p.by]), [["q0", "rename", "bugfix", "open", "model"]]);
  assert.deepEqual(r.added[0].names, [
    { id: "verify", title: "验证", need: "构建和测试都过", was: "过三道门", wasNeed: "三项都过" },
    { id: "confirm", title: "验收", need: confirmNeed, was: "你确认", wasNeed: confirmNeed },
  ], "in the flow's order; a step whose words stay the same is no change");
  assert.deepEqual(r.errors, ["proposal 2: bugfix has no step \"nowhere\" to rename", "proposal 3: none of its steps would change", "proposal 4: a renaming of bugfix already waits on the person"]);
  assert.deepEqual(parseProposals(proposalsText(r.added)), r.added, "the file reads back the same");
  assert.deepEqual(renameContext([old], r.added).lines, [], "not asked again once proposed");
  assert.deepEqual(renameContext([old], [{ ...r.added[0], status: "declined" }]).lines, [], "nor once declined");

  const renamed = readCoachFlow("bugfix", flowText(applyToFlow(old, r.added[0])));
  assert.deepEqual(renamed.states.map((s) => s.id), old.states.map((s) => s.id), "the ids stay, so the items on them stand where they stood");
  assert.deepEqual(renamed.states.filter((s) => ["verify", "confirm"].includes(s.id)).map((s) => [s.title, s.need]), [["验证", "构建和测试都过"], ["验收", confirmNeed]]);
  assert.deepEqual(renamed.edges, old.edges);
  assert.deepEqual(staleNames(renamed), []);

  const rows = manualRows([item({})], [old, ...flows.filter((f) => f.name !== "bugfix")], [], t, { focus: null, expanded: ["bugfix"], proposals: r.added, rules: [], skipped: [] });
  const card = rows.find((x) => x.key === "proposal-q0");
  assert.equal(card.title, "2 个步骤换新名字");
  assert.deepEqual(card.detail, ["「过三道门」→「验证」：三项都过 → 构建和测试都过", "「你确认」→「验收」", "旧名"]);
  assert.deepEqual(card.actions.map((b) => [b.label, b.action]), [["采纳", { op: "proposal-answer", id: "q0", yes: true }], ["不要", { op: "proposal-answer", id: "q0", yes: false }]]);
});
