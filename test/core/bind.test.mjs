// A session tied to a work item by its brief (src/core/bind.ts): the line a brief ends with and the two ways a prompt
// carries it; which project paths are taken; the brief tool's line naming a place that really keeps the record; and a
// question another session asked about an item — on the board under the item, and beside the prompt of every other
// session so it is not asked twice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { askedElsewhere, askedElsewhereContext, briefMark, readMark, sessionsDirIn, shortSession } from "../../dist/core/bind.js";
import { briefName, briefText } from "../../dist/core/brief.js";
import { summarize } from "../../dist/core/session-log.js";
import { readCoachFlow, workEvents, workItemsOf } from "../../dist/core/work.js";
import { callLoopTool, coachFlowsAt, recordWork, workItemsAt } from "../../dist/loop.js";
import { workRows } from "../../dist/shell/coach.js";
import { wordsFor } from "../../dist/shell/text.js";
import { sessionsDirOf } from "../../dist/store/sessions.js";
import { gitRepo } from "../helpers/repo.mjs";

// The person's own practices live under the home directory: this machine's must not reach the tests.
const HOME = mkdtempSync(join(tmpdir(), "gemworks-bind-home-"));
process.env.HOME = HOME;
process.env.USERPROFILE = HOME;
delete process.env.GEMWORKS_STATECHART;

const FEATURE = readCoachFlow("feature", readFileSync(new URL("../../flows/starter/feature.geml", import.meta.url), "utf8"));
const AT = "2026-12-12T08:00:00.000Z";
const session = (name, events) => summarize([{ t: "session", id: name, host: "claude-code", at: AT }, ...events]);
// Both kinds of path whatever machine runs the test: the mark is text, read the same everywhere.
const WIN = "C:\\work\\my app", POSIX = "/home/me/my app";

test("the brief's last line names the item and the project; a prompt carries it as that line or as the brief file it mentions, and anything else carries none", () => {
  for (const project of [WIN, POSIX, "/srv/app", "D:/repos/app"]) {
    assert.deepEqual(readMark(`照这份简报做\n\n# 简报\n\n${briefMark("ivdg0n0", project)}\n`), { item: "ivdg0n0", project });
    assert.deepEqual(readMark(`before\r\n${briefMark("a.b-1_2", project)}\r\nafter`), { item: "a.b-1_2", project }, "CRLF, and text after it");
  }
  // The board's button fills the prompt box with the brief's file: the path says both.
  assert.deepEqual(readMark(`照这份简报做：@"${WIN}\\.geml\\briefs\\${briefName("ivdg0n0")}"\n补一句`), { item: "ivdg0n0", project: WIN });
  assert.deepEqual(readMark(`Work from this brief: @"${POSIX}/.geml/briefs/ivdg0n0.geml"`), { item: "ivdg0n0", project: POSIX });
  assert.deepEqual(readMark("see @/srv/app/.geml/briefs/x1.geml please"), { item: "x1", project: "/srv/app" });
  assert.deepEqual(readMark("/srv/app/.geml/briefs/x1.geml"), { item: "x1", project: "/srv/app" });
  // The line wins over a path: it is the brief's own word.
  assert.deepEqual(readMark(`@"/other/.geml/briefs/zz.geml"\n${briefMark("a1", "/srv/app")}`), { item: "a1", project: "/srv/app" });
  for (const none of ["", "照这份简报做", "[gemworks] work items on the way: #a1 «导出»", "  [gemworks] item #a1 · project /srv/app", "[gemworks] item #a/../b · project /srv/app", "/srv/app/.geml/sessions/claude-code-1.geml", "/srv/app/.geml/briefs/a b.geml"]) {
    assert.equal(readMark(none), undefined, none);
  }
});

test("only a plain absolute directory is taken for the project: no relative path, no step up or in place, no control character; what is written stays under its .geml", () => {
  assert.equal(sessionsDirIn(WIN), `${WIN}/.geml/sessions`);
  assert.equal(sessionsDirIn(`${POSIX}/`), `${POSIX}/.geml/sessions`);
  assert.equal(sessionsDirIn("\\\\server\\share\\app\\"), "\\\\server\\share\\app/.geml/sessions");
  for (const bad of ["", "  ", "app", "./app", "../app", "~/app", "C:app", "/srv/../etc", "/srv/app/..", "C:\\work\\..\\Windows", "/srv/./app", "/srv/app\u0000", "/srv/a\nb"]) {
    assert.equal(sessionsDirIn(bad), undefined, JSON.stringify(bad));
  }
  // Whatever the mark says, the place written to ends in .geml/sessions.
  for (const p of [WIN, POSIX, "/", "C:\\"]) { const d = sessionsDirIn(p); assert.ok(d === undefined || d.endsWith("/.geml/sessions"), p); }
});

test("a brief names the project only when it is given one; through the brief tool the line names the main checkout, where the record that holds the item really is", async () => {
  const event = workEvents({ items: [{ title: "导出", flow: "feature" }] }, [FEATURE], [], AT, 1, (n) => `a${n}`).events[0];
  const item = workItemsOf([session("s1", [event])], [FEATURE])[0];
  assert.equal(readMark(briefText(item, FEATURE, [])), undefined);
  const text = briefText(item, FEATURE, [], undefined, POSIX);
  assert.ok(text.endsWith(`\n\n${briefMark("a0", POSIX)}\n`), text);
  assert.deepEqual(readMark(text), { item: "a0", project: POSIX });
  const root = gitRepo();
  assert.equal(recordWork(root, "codex", "cx1", { items: [{ title: "导出跳过", flow: "feature" }] }, AT).ok, true);
  const id = workItemsAt(root, coachFlowsAt(root))[0].id;
  const r = await callLoopTool(root, "codex", "cx1", "brief", { item: id });
  const mark = readMark(r.text);
  assert.equal(mark.item, id);
  assert.ok(isAbsolute(mark.project), mark.project);
  const dir = sessionsDirIn(mark.project);
  assert.ok(dir !== undefined && existsSync(dir), `${dir} is where the project's sessions are`);
  assert.ok(existsSync(sessionsDirOf(root)) && existsSync(join(mark.project, ".geml", "sessions")));
});

test("a question another session asked about a work item: listed under the item without a button, told to every other session's model, and gone once that session takes its next prompt", () => {
  const zh = wordsFor("zh");
  const item = { t: "item", turn: 1, at: AT, id: "a1", flow: "feature", title: "导出", state: "mockup", needs: "", goal: "", status: "open", met: [] };
  const ask = { t: "ask", turn: 1, at: AT, question: "门槛默认用本地真实，\n可以吗？", options: ["可以", "不行"], item: "a1" };
  const parent = session("11111111-aaaa", [item]);
  const child = session("3f9a1c2e-bbbb", [{ t: "prompt", turn: 1, at: AT, text: "做" }, ask, { t: "ask", turn: 1, at: AT, question: "不挂工作项的问题", options: ["a", "b"] }]);
  const sessions = [parent, child];
  assert.deepEqual(askedElsewhere(sessions, "11111111-aaaa"), [{ session: "3f9a1c2e-bbbb", item: "a1", question: ask.question }]);
  assert.deepEqual(askedElsewhere(sessions, "3f9a1c2e-bbbb"), [], "the session that asked is not told of its own question");
  assert.equal(shortSession("3f9a1c2e-bbbb"), "3f9a1c2e");
  const told = askedElsewhereContext(askedElsewhere(sessions, "11111111-aaaa"), ["a1"]);
  assert.deepEqual(told, ["[gemworks] #a1 has a question open in another session (3f9a1c2e): «门槛默认用本地真实， 可以吗？» — do not ask it again here; tell the person it waits in that session."]);
  assert.deepEqual(askedElsewhereContext(askedElsewhere(sessions, "11111111-aaaa"), ["b9"]), [], "an item no longer on the way is not spoken of");
  // The parent's board: two lines of text under the item, nothing to press.
  const items = workItemsOf(sessions, [FEATURE]);
  const rows = workRows(items, [FEATURE], zh, { sessions, own: "11111111-aaaa" });
  const at = rows.findIndex((r) => r.kind === "work");
  assert.deepEqual(rows.slice(at + 1, at + 3).map((r) => [r.kind, r.text]), [["text", "会话 3f9a1c2e 在问：门槛默认用本地真实， 可以吗？"], ["text", "去那个会话里回答"]]);
  assert.ok(!rows.some((r) => r.kind === "ask"), "no card: a press here could not reach that session");
  // The child's own board shows its question as its own card (from its band), never as another session's.
  const own = workRows(items, [FEATURE], zh, { sessions, own: "3f9a1c2e-bbbb", asks: [{ question: ask.question, options: ask.options, item: "a1" }] });
  assert.ok(!own.some((r) => r.kind === "text" && r.text === "去那个会话里回答"));
  // Asked in two sessions with the same words (one relayed the other): this session's card stands for both.
  const both = workRows(items, [FEATURE], zh, { sessions, own: "11111111-aaaa", asks: [{ question: ask.question, options: ask.options, item: "a1" }] });
  assert.ok(!both.some((r) => r.kind === "text" && r.text === "去那个会话里回答"));
  // Its next prompt there answers it or leaves it behind: gone from every board.
  const after = [parent, session("3f9a1c2e-bbbb", [{ t: "prompt", turn: 1, at: AT, text: "做" }, ask, { t: "prompt", turn: 2, at: AT, text: "可以" }])];
  assert.deepEqual(askedElsewhere(after, "11111111-aaaa"), []);
  assert.equal(workRows(items, [FEATURE], wordsFor("en"), { sessions, own: "11111111-aaaa" })[at + 2].text, "Answer it in that session");
});
