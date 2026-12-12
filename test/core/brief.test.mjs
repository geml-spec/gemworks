// A work item's brief (src/core/brief.ts): the decisions gathered for the item — the ones a note recorded on it, and of
// the rest those of a turn that moved it — and the text put together from the record: the fixed line first, the goal,
// each checklist's answers, the person's choices in their own words apart from what a model recorded, and where the
// item stands. Through the brief tool on a host with no status band, from a project's record on disk.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BRIEF_TOOL, briefName, briefText, decisionsOfItem, NO_BRIEF } from "../../dist/core/brief.js";
import { NOTE_TOOL, noteEvents, readNote, summarize } from "../../dist/core/session-log.js";
import { readCoachFlow, workEvents, workItemsOf } from "../../dist/core/work.js";
import { callLoopTool, isLoopTool, recordWork, workItemsAt, coachFlowsAt } from "../../dist/loop.js";
import { flowsIn } from "../../dist/shell/coach.js";
import { wordsFor } from "../../dist/shell/text.js";
import { readSessions, recordNote, recordPrompt } from "../../dist/store/sessions.js";
import { gitRepo } from "../helpers/repo.mjs";

// The person's own practices live under the home directory: this machine's must not reach the tests.
const HOME = mkdtempSync(join(tmpdir(), "gemworks-brief-home-"));
process.env.HOME = HOME;
process.env.USERPROFILE = HOME;
delete process.env.GEMWORKS_STATECHART;
// The brief speaks the machine's language: these cases read the Chinese one, whatever machine runs them.
process.env.GEMWORKS_LANG = "zh";

const FEATURE = readCoachFlow("feature", readFileSync(new URL("../../flows/starter/feature.geml", import.meta.url), "utf8"));
const AT = "2026-12-12T08:00:00.000Z";
const at = (min) => `2026-12-12T08:${String(min).padStart(2, "0")}:00.000Z`;
const session = (name, events) => summarize([{ t: "session", id: name, host: "claude-code", at: AT }, ...events]);
const item = (id, turn, when) => ({ t: "item", turn, at: when, id, flow: "feature", title: id, state: "settle", needs: "", goal: "", status: "open", met: [] });

test("a note names the work item its decisions were made on; an older note names none", () => {
  assert.ok(NOTE_TOOL.inputSchema.properties.item !== undefined);
  const note = readNote({ item: "#a1", decisions: ["缓存放内存"], theirs: [{ text: "先做导出", said: "先做导出" }] }, ["那就先做导出吧"]);
  assert.equal(note.item, "a1", "the id as the board writes it, without its mark");
  assert.deepEqual(noteEvents(note, 3, AT), [
    { t: "decision", turn: 3, at: AT, text: "缓存放内存", by: "model", item: "a1" },
    { t: "decision", turn: 3, at: AT, text: "先做导出", by: "person", said: "先做导出", item: "a1" },
  ]);
  const bare = readNote({ decisions: ["缓存放内存"] }, []);
  assert.equal(bare.item, undefined);
  assert.deepEqual(noteEvents(bare, 1, AT), [{ t: "decision", turn: 1, at: AT, text: "缓存放内存", by: "model" }]);
  assert.equal(readNote({ item: "  ", decisions: ["x 定了"] }, []).item, undefined);
  // Read back from a log, the decision still names its item.
  assert.deepEqual(session("s", noteEvents(note, 3, AT)).decisions.map((d) => d.item), ["a1", "a1"]);
});

test("an item's decisions: the ones recorded on it in any turn of any session, and of those recorded on no item the ones of a turn that moved it; never another item's, the same words once, oldest first", () => {
  const one = session("s1", [
    // Turn 1 settles things before any work item is reported: only a note that names the item ties them to it.
    { t: "decision", turn: 1, at: at(1), text: "参照签收单", by: "person", said: "照签收单", item: "a1" },
    { t: "decision", turn: 1, at: at(1), text: "顺口一提的别的事", by: "model" },
    // Turn 2 reports two items: a decision that names one is that one's only; one that names none is both's.
    item("a1", 2, at(2)), item("b1", 2, at(2)),
    { t: "decision", turn: 2, at: at(3), text: "b1 用另一套存储", by: "model", item: "b1" },
    { t: "decision", turn: 2, at: at(4), text: "两件都先不推送", by: "person", pressed: true },
  ]);
  const two = session("s2", [
    { t: "decision", turn: 1, at: at(0), text: "别的会话更早定的", by: "model", item: "a1" },
    { t: "decision", turn: 5, at: at(9), text: "参照签收单", by: "model", item: "a1" },
  ]);
  assert.deepEqual(decisionsOfItem("a1", [one, two]).map((d) => [d.text, d.by, d.said ?? (d.pressed === true ? "press" : "")]), [
    ["别的会话更早定的", "model", ""], ["参照签收单", "person", "照签收单"], ["两件都先不推送", "person", "press"],
  ]);
  assert.deepEqual(decisionsOfItem("b1", [one, two]).map((d) => d.text), ["b1 用另一套存储", "两件都先不推送"]);
  assert.deepEqual(decisionsOfItem("none", [one, two]), []);
});

test("the brief: the line that says to check first, the goal, each checklist's answers with the unanswered said so, the person's choices in their words apart from a model's, and where the item stands", () => {
  const zh = wordsFor("zh");
  const event = workEvents({ items: [{
    title: "导出\n跳过", flow: "feature", goal: "跳过的不留文件", needs: "你再定两项", next: "问不做什么",
    answered: [{ item: "reference", answer: "照签收单做" }, { item: "current", answer: "七处重建；\n退回会删记录" }],
  }] }, [FEATURE], [], AT, 1, (n) => `a${n}`).events[0];
  const it = workItemsOf([session("s1", [event])], [FEATURE])[0];
  const decisions = [
    { text: "参照签收单", by: "person", at: at(1), said: "照签收单" },
    { text: "两件都先不推送", by: "person", at: at(2), pressed: true },
    { text: "主检出依赖没装全", by: "model", at: at(3) },
  ];
  assert.equal(briefText(it, flowsIn([FEATURE], zh)[0], decisions, zh), [
    "# 简报：导出 跳过（#a0）",
    "",
    "先核对下面的背景和已定的事：和代码或实际情况对不上，就停下来问，不要照着做。",
    "",
    "## 目标",
    "",
    "跳过的不留文件",
    "",
    "## 定稿",
    "",
    "- 参照物：照签收单做",
    "- 定义存在哪：（未答）",
    "- 现状：七处重建； 退回会删记录",
    "- 不做什么：（未答）",
    "- 怎么验收：（未答）",
    "",
    "## 已定的事",
    "",
    "用户定的（引号里是原话）：",
    "",
    "- 参照签收单「照签收单」",
    "- 两件都先不推送（按钮）",
    "",
    "模型记下的，用户没说过，只作参考：",
    "",
    "- 主检出依赖没装全",
    "",
    "## 现在在哪",
    "",
    "新功能 · 定稿（已过：无）",
    "还需：你再定两项",
    "下一步：问不做什么",
    "",
  ].join("\n"));
  // Nothing decided, nothing wanted at the end, a flow with no checklist: those parts are left out, the first line never.
  const bugfix = readCoachFlow("bugfix", readFileSync(new URL("../../flows/starter/bugfix.geml", import.meta.url), "utf8"));
  const fix = workItemsOf([session("s1", [workEvents({ items: [{ title: "修", flow: "bugfix", met: ["reproduce"] }] }, [bugfix], [], AT, 1, (n) => `f${n}`).events[0]])], [bugfix])[0];
  const bare = briefText(fix, bugfix, []);
  assert.ok(bare.startsWith("# 简报：修（#f0）\n\n先核对下面的背景和已定的事："), bare);
  for (const part of ["## 目标", "## 已定的事", "用户定的", "模型记下的", "还需：", "下一步："]) assert.ok(!bare.includes(part), part);
  assert.ok(bare.includes("bugfix · 找根因（已过：复现）"), bare);
  // Only a model's decisions: no heading for the person's, and the other way round.
  assert.ok(!briefText(fix, bugfix, [decisions[2]]).includes("用户定的") && briefText(fix, bugfix, [decisions[2]]).includes("模型记下的"));
  assert.ok(briefText(fix, bugfix, [decisions[0]]).includes("用户定的") && !briefText(fix, bugfix, [decisions[0]]).includes("模型记下的"));
  // In English and Japanese the brief's own words are translated; what was answered and said stays as it was given.
  const en = briefText(it, flowsIn([FEATURE], wordsFor("en"))[0], decisions, wordsFor("en"));
  assert.ok(en.includes("First check the background and the decisions below") && en.includes("- Out of scope: (not answered)") && en.includes("- 参照签收单“照签收单”") && en.includes("- 两件都先不推送 (pressed)"), en);
  assert.ok(!/[一-鿿]/.test(en.replace(/导出 跳过|跳过的不留文件|照签收单做|七处重建； 退回会删记录|参照签收单|照签收单|两件都先不推送|主检出依赖没装全|你再定两项|问不做什么/g, "")), en);
  assert.ok(briefText(it, flowsIn([FEATURE], wordsFor("ja"))[0], decisions, wordsFor("ja")).includes("## 決定事項"));
  assert.equal(briefName("a/../b 1"), "a-..-b-1.geml", "a brief's file cannot leave its directory");
});

test("the brief tool on a host with no status band: an item's brief from the project's record, and for an id not on record why there is none", async () => {
  assert.ok(isLoopTool(BRIEF_TOOL.name));
  const root = gitRepo();
  recordPrompt(root, "codex", "cx1", "先把这五件事定下来，照签收单", AT);
  const made = recordWork(root, "codex", "cx1", { items: [{ title: "导出跳过", flow: "feature", goal: "跳过的不留文件", answered: [{ item: "reference", answer: "照签收单做", said: "照签收单" }] }] }, at(1));
  assert.equal(made.ok, true, made.text);
  const id = workItemsAt(root, coachFlowsAt(root))[0].id;
  // A later turn that reports nothing on the item, in another session: its note names the item.
  recordPrompt(root, "pi", "p1", "不要推送", at(2));
  assert.deepEqual(recordNote(root, "pi", "p1", { item: id, theirs: [{ text: "先不推送", said: "不要推送" }], decisions: ["存储有两套"] }, at(3)).unfound, []);
  recordNote(root, "pi", "p1", { decisions: ["和这件事无关的结论"] }, at(4));
  assert.deepEqual(decisionsOfItem(id, readSessions(root)).map((d) => [d.text, d.by]).sort(), [["先不推送", "person"], ["存储有两套", "model"]].sort());
  const r = await callLoopTool(root, "codex", "cx1", "brief", { item: `#${id}` });
  assert.equal(r.ok, true, r.text);
  for (const line of [`（#${id}）`, "- 参照物：照签收单做", "- 怎么验收：（未答）", "- 先不推送「不要推送」", "- 存储有两套"]) assert.ok(r.text.includes(line), `${line}\n${r.text}`);
  assert.ok(/Brief: |简报：|ブリーフ：/.test(r.text.split("\n")[0]));
  assert.ok(!r.text.includes("和这件事无关的结论"));
  assert.deepEqual(await callLoopTool(root, "codex", "cx1", "brief", { item: "nope" }), { ok: false, text: NO_BRIEF });
  assert.deepEqual(await callLoopTool(root, "codex", "cx1", "brief", {}), { ok: false, text: NO_BRIEF });
});
