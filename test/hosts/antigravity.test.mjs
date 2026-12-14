// The Antigravity editor's adapter (src/hosts/antigravity/adapter.ts): its transcript read for the prompt and the answer, its hook
// events into the project's shared session record, the install, and the MCP server finding the project the hooks saw.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { activeOf, answerOf, installAntigravity, promptsAfter, requestOf, runAntigravity } from "../../dist/hosts/antigravity/adapter.js";
import { logName, parseLog } from "../../dist/core/session-log.js";
import { recordDecisions, recordPrompt, sessionsDirOf } from "../../dist/store/sessions.js";
import { BUNDLE, gitRepo } from "../helpers/repo.mjs";

// A session's start opens the GEML board: never a window from a test.
process.env.GEMWORKS_OPEN_BOARD = "0";

const step = (i, type, extra) => JSON.stringify({ step_index: i, source: type === "USER_INPUT" ? "USER_EXPLICIT" : "MODEL", type, status: "DONE", created_at: "2026-10-19T05:55:51Z", ...extra });
const ask = (i, text) => step(i, "USER_INPUT", { content: `<USER_REQUEST>\n${text}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nThe current local time is: 2026-10-19T13:55:51+08:00.\n</ADDITIONAL_METADATA>` });

test("the transcript: the prompt inside <USER_REQUEST>, the prompts after a step, the turn's answer the last model words since the prompt", () => {
  assert.equal(requestOf("<USER_REQUEST>\n列一下文件\n</USER_REQUEST>\n<ADDITIONAL_METADATA>x</ADDITIONAL_METADATA>"), "列一下文件");
  assert.equal(requestOf("  plain  "), "plain");
  const steps = [ask(0, "第一句"), step(1, "PLANNER_RESPONSE", { tool_calls: [{ name: "run_command", args: {} }] }), step(2, "GENERIC", { content: "output" }), step(3, "PLANNER_RESPONSE", { content: "答第一句" }), ask(4, "第二句"), step(5, "PLANNER_RESPONSE", { content: "答第二句" })].map((l) => JSON.parse(l));
  assert.deepEqual(promptsAfter(steps, -1).map((p) => [p.step, p.text]), [[0, "第一句"], [4, "第二句"]]);
  assert.deepEqual(promptsAfter(steps, 0).map((p) => p.step), [4]);
  assert.equal(answerOf(steps), "答第二句");
  assert.equal(answerOf(steps.slice(0, 3)), "", "no words since the prompt yet");
});

test("the hooks into the project's record: a session's log and its note tool told; a prompt as a turn with the other sessions' decisions beside it; a file, a commit and the answer", () => {
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const root = gitRepo();
  // `git log --since` counts whole seconds, and the repository's init commit is made in the same second as the
  // prompt: dated a minute back, on both branches, it is not the turn's commit.
  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  spawnSync("git", ["-C", root, "commit", "-q", "--amend", "--allow-empty", "--no-edit"], { env: { ...process.env, GIT_AUTHOR_DATE: minuteAgo, GIT_COMMITTER_DATE: minuteAgo } });
  spawnSync("git", ["-C", root, "branch", "-f", "main", "HEAD"]);
  const transcript = join(home, "transcript_full.jsonl");
  const ev = (extra = {}) => JSON.stringify({ conversationId: "conv-1", workspacePaths: [root.split("\\").join("/")], transcriptPath: transcript, modelName: "m", ...extra });
  const log = () => parseLog(readFileSync(join(sessionsDirOf(root), logName("antigravity", "conv-1")), "utf8"));

  const start = JSON.parse(runAntigravity("SessionStart", ev(), home).stdout);
  assert.match(start.injectSteps[0].systemMessage.systemMessage, /`note` tool of the gemworks MCP server/);
  assert.match(start.injectSteps[0].systemMessage.systemMessage, /gemworks `work` tool[\s\S]*feature 新功能: settle 定稿 \(you\) \[reference 参照物, definition 定义存在哪, current 现状, scope 不做什么, acceptance 怎么验收\] → mockup 样稿/, "and the work loop, with the flows' steps");
  assert.deepEqual(log().map((e) => [e.t, e.host]), [["session", "antigravity"]]);
  assert.deepEqual(activeOf(home), { conversationId: "conv-1", root, at: activeOf(home).at }, "the pointer the MCP server reads");

  recordPrompt(root, "codex", "cx1", "问一句");
  recordDecisions(root, "codex", "cx1", ["合并前先跑三平台 CI"]);
  writeFileSync(transcript, `${ask(0, "接 Antigravity")}\n`);
  const pre = JSON.parse(runAntigravity("PreInvocation", ev({ invocationNum: 0 }), home).stdout);
  assert.match(pre.injectSteps[0].ephemeralMessage, /- 合并前先跑三平台 CI（Codex · feat\/x，\d\d:\d\d）/);
  assert.equal(runAntigravity("PreInvocation", ev({ invocationNum: 1 }), home).stdout, "", "the same prompt again: nothing new");

  runAntigravity("PostToolUse", ev({ toolCall: { name: "write_to_file", args: { TargetFile: join(root, "src", "agy.ts") } }, error: "" }), home);
  runAntigravity("PostToolUse", ev({ toolCall: { name: "write_to_file", args: { TargetFile: join(tmpdir(), "elsewhere.ts") } }, error: "" }), home);
  writeFileSync(join(root, "agy.txt"), "x");
  spawnSync("git", ["-C", root, "add", "agy.txt"]);
  spawnSync("git", ["-C", root, "commit", "-q", "-m", "agy commit"], { env: { ...process.env, GIT_COMMITTER_DATE: new Date(Date.now() + 60_000).toISOString() } });
  runAntigravity("PostToolUse", ev({ toolCall: { name: "run_command", args: { CommandLine: "git commit -m 'agy commit'", Cwd: root } }, error: "" }), home);
  writeFileSync(transcript, `${ask(0, "接 Antigravity")}\n${step(1, "PLANNER_RESPONSE", { content: "接好了。" })}\n`);
  runAntigravity("Stop", ev({ fullyIdle: true, terminationReason: "NO_TOOL_CALL", error: "" }), home);
  assert.deepEqual(log().map((e) => [e.t, e.text ?? e.path ?? e.subject ?? e.host]), [
    ["session", "antigravity"], ["prompt", "接 Antigravity"], ["file", "src/agy.ts"], ["answer", "接好了。"], ["commit", "agy commit"],
  ], "a file outside the project is not the project's");
  assert.equal(runAntigravity("Stop", "not json", home).stdout, "");
});

test("install: the adapter's hooks under its own name in the global hooks file, the probe taken out and every other hook kept; the MCP server added beside the others", () => {
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const dir = join(home, ".gemini", "config");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "hooks.json"), JSON.stringify({ "gemworks-probe": { Stop: [] }, "my-linter": { PostToolUse: [] } }));
  writeFileSync(join(dir, "mcp_config.json"), JSON.stringify({ mcpServers: { pencil: { command: "p" } } }));
  installAntigravity("/opt/gemworks/dist/gemworks.mjs", home);
  const hooks = JSON.parse(readFileSync(join(dir, "hooks.json"), "utf8"));
  assert.deepEqual(Object.keys(hooks).sort(), ["gemworks", "my-linter"]);
  assert.deepEqual(Object.keys(hooks.gemworks), ["SessionStart", "PreInvocation", "PostToolUse", "Stop"]);
  assert.equal(hooks.gemworks.Stop[0].command, "node /opt/gemworks/dist/gemworks.mjs antigravity Stop", "no quotes: Antigravity passes them on as they are");
  const mcp = JSON.parse(readFileSync(join(dir, "mcp_config.json"), "utf8"));
  assert.deepEqual(Object.keys(mcp.mcpServers).sort(), ["gemworks", "pencil"]);
  assert.deepEqual(mcp.mcpServers.gemworks.args, ["/opt/gemworks/dist/gemworks.mjs", "mcp", "--host", "antigravity"]);
});

test("the MCP server for Antigravity, started outside the project: note writes to the conversation the hooks last saw, in its project", () => {
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const root = gitRepo();
  runAntigravity("SessionStart", JSON.stringify({ conversationId: "conv-9", workspacePaths: [root], transcriptPath: join(home, "t.jsonl") }), home);
  const r = spawnSync(process.execPath, [BUNDLE, "mcp", "--host", "antigravity"], {
    cwd: tmpdir(), encoding: "utf8", timeout: 60_000, env: { ...process.env, HOME: home, USERPROFILE: home },
    input: `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "note", arguments: { decisions: ["Antigravity 也记进来"] } } })}\n`,
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(JSON.parse(r.stdout.trim()).result.content[0].text, /^Recorded 1 decision/);
  const e = parseLog(readFileSync(join(sessionsDirOf(root), logName("antigravity", "conv-9")), "utf8"));
  assert.deepEqual(e.filter((x) => x.t === "decision").map((x) => x.text), ["Antigravity 也记进来"]);
});

test("the work loop through Antigravity's hooks: a new prompt's transient message carries the work items on the way and the step's practices; the board is written", async () => {
  const { recordWork } = await import("../../dist/loop.js");
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const root = gitRepo();
  const transcript = join(home, "transcript_full.jsonl");
  const ev = (extra = {}) => JSON.stringify({ conversationId: "conv-2", workspacePaths: [root.split("\\").join("/")], transcriptPath: transcript, modelName: "m", ...extra });
  runAntigravity("SessionStart", ev(), home);
  recordWork(root, "antigravity", "conv-2", { items: [{ title: "看板", flow: "feature", needs: "你看样稿" }] });
  writeFileSync(transcript, `${JSON.stringify({ step_index: 0, type: "USER_INPUT", source: "USER_EXPLICIT", content: "<USER_REQUEST>接着做</USER_REQUEST>" })}\n`);
  const pre = JSON.parse(runAntigravity("PreInvocation", ev({ invocationNum: 0 }), home).stdout);
  assert.match(pre.injectSteps[0].ephemeralMessage, /^\[gemworks\] work items on the way: #\S+ «看板» \(feature: at settle 定稿, checklist unanswered: reference 参照物, definition 定义存在哪, current 现状, scope 不做什么, acceptance 怎么验收, needs 你看样稿\)/);
  assert.match(readFileSync(join(root, ".geml", "board.geml"), "utf8"), /看板/);
});

test("the Antigravity plugin in this folder: its manifest has what the Marketplace asks, its hooks and MCP server run the bundle it ships, its skills are only the ones skills/ lacks", async () => {
  const { hooksFor } = await import("../../dist/hosts/antigravity/adapter.js");
  const { existsSync, readdirSync } = await import("node:fs");
  const at = (p) => new URL(`../../${p}`, import.meta.url);
  const json = (p) => JSON.parse(readFileSync(at(p), "utf8"));
  const m = json(".antigravity-plugin/plugin.json");
  assert.equal(m.name, "gemworks");
  assert.equal(m.displayName, "Gemworks", "no Antigravity/Gemini/Claude/Cursor in front, no Plugin or MCP behind");
  assert.ok(m.description.length >= 120 && m.description.length <= 160, `the Marketplace's 120 to 160 characters: ${m.description.length}`);
  for (const k of ["version", "author", "license", "logo"]) assert.ok(m[k] !== undefined, k);
  const logo = readFileSync(at(m.logo), "utf8");
  const [, , w, h] = /viewBox="([^"]+)"/.exec(logo)[1].split(/\s+/).map(Number);
  assert.equal(w, h, "a square logo");
  assert.match(logo, /width="128" height="128"/, "at least 128 pixels");
  // Claude Code's skills/ is read by Antigravity too: the manifest adds only the geml plugin's two, so no name comes twice.
  const own = readdirSync(at("skills"));
  for (const s of m.skills) {
    assert.ok(existsSync(at(`${s.slice(2)}/SKILL.md`)), s);
    assert.ok(!own.includes(s.split("/").pop()), `${s} is not also in skills/`);
  }
  // The hooks run from the plugin's root, on the bundle the package ships: the commands the global install writes, with the path relative.
  assert.deepEqual(json("hooks.json"), { gemworks: hooksFor("node ./dist/gemworks.mjs") });
  assert.deepEqual(json("mcp_config.json"), { mcpServers: { gemworks: { command: "node", args: ["${PLUGIN_ROOT}/dist/gemworks.mjs", "mcp", "--host", "antigravity"] } } });
});

/** Drive `gemworks mcp --host <host>` as Antigravity does, from outside any project, with `home` as the person's home: the answers by id. */
function agyServe(home, messages, host = "antigravity") {
  const r = spawnSync(process.execPath, [BUNDLE, "mcp", "--host", host], {
    cwd: tmpdir(), encoding: "utf8", timeout: 60_000, env: { ...process.env, HOME: home, USERPROFILE: home, GEMWORKS_OPEN_BOARD: "0", GEMWORKS_LANG: "zh" },
    input: `${messages.map((m) => JSON.stringify(m)).join("\n")}\n`,
  });
  assert.equal(r.status, 0, r.stderr);
  return new Map(r.stdout.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((m) => [m.id, m]));
}
/** A request tagged as Antigravity tags it: MCP 2026-07-28, and the conversation it comes from. */
const tagged = (id, method, params = {}, cid) => ({ jsonrpc: "2.0", id, method, params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", ...(cid !== undefined ? { "antigravity.google/conversation_id": cid } : {}) } } });

test("the hooks keep each conversation's project; the MCP server finds a call's project by the conversation it names; the panel shows no other conversation's project, nor its own decisions as another's", async () => {
  const { conversationOf } = await import("../../dist/hosts/antigravity/adapter.js");
  const { recordWork } = await import("../../dist/loop.js");
  const { basename, resolve } = await import("node:path");
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const [rootA, rootB] = [gitRepo(), gitRepo()];
  runAntigravity("SessionStart", JSON.stringify({ conversationId: "conv-A", workspacePaths: [rootA], transcriptPath: join(home, "a.jsonl") }), home);
  runAntigravity("SessionStart", JSON.stringify({ conversationId: "conv-C", workspacePaths: [rootA], transcriptPath: join(home, "c.jsonl") }), home);
  runAntigravity("SessionStart", JSON.stringify({ conversationId: "conv-B", workspacePaths: [rootB], transcriptPath: join(home, "b.jsonl") }), home);
  assert.equal(conversationOf("conv-A", home)?.root, resolve(rootA));
  assert.equal(conversationOf("conv-B", home)?.root, resolve(rootB));
  assert.equal(conversationOf("conv-unknown", home), undefined);
  recordWork(rootA, "antigravity", "conv-A", { items: [{ title: "甲的事", flow: "feature" }] });
  recordWork(rootB, "antigravity", "conv-B", { items: [{ title: "乙的事", flow: "feature" }] });
  const out = agyServe(home, [
    tagged(1, "tools/call", { name: "panel_data", arguments: {} }, "conv-A"),
    tagged(2, "tools/call", { name: "panel_data", arguments: {} }, "conv-B"),
    tagged(3, "tools/call", { name: "panel_data", arguments: {} }, "conv-unknown"),
    tagged(4, "tools/call", { name: "note", arguments: { decisions: ["甲这边定的"] } }, "conv-A"),
    tagged(5, "tools/call", { name: "panel_data", arguments: {} }, "conv-A"),
    tagged(6, "tools/call", { name: "panel_data", arguments: {} }, "conv-C"),
    tagged(7, "tools/call", { name: "note", arguments: { decisions: ["没说是哪个对话定的"] } }, "conv-unknown"),
  ]);
  const rows = (id) => out.get(id).result.structuredContent;
  assert.deepEqual([rows(1).project, rows(1).items.map((i) => i.title)], [basename(rootA), ["甲的事"]], "conv-A's own project, though conv-B was seen last");
  assert.deepEqual([rows(2).project, rows(2).items.map((i) => i.title)], [basename(rootB), ["乙的事"]]);
  assert.deepEqual([rows(3).project, rows(3).items, rows(3).waiting], ["", [], []], "a conversation no hook has named shows no project, not the one the hooks saw last");
  assert.deepEqual(rows(5).decisions.map((d) => d.text), [], "conv-A's own decision is not another session's");
  assert.deepEqual(rows(6).decisions.map((d) => d.text), ["甲这边定的"], "conv-C, in the same project, sees conv-A's");
  const e = parseLog(readFileSync(join(sessionsDirOf(rootA), logName("antigravity", "conv-A")), "utf8"));
  assert.deepEqual(e.filter((x) => x.t === "decision").map((x) => x.text), ["甲这边定的"], "the note goes to the conversation the call names");
  const b = parseLog(readFileSync(join(sessionsDirOf(rootB), logName("antigravity", "conv-B")), "utf8"));
  assert.deepEqual(b.filter((x) => x.t === "decision").map((x) => x.text), ["没说是哪个对话定的"], "a tool call from a conversation no hook has named still records where the hooks were last");
});

test("Antigravity's side panel over MCP: the 2026-07-28 handshake, the page as an app resource, a tool that opens it in the side pane only, a rows tool for the page only; another host gets none of it", () => {
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const version = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;
  const out = agyServe(home, [
    tagged(1, "server/discover"),
    tagged(2, "tools/list"),
    tagged(3, "resources/list"),
    tagged(4, "resources/read", { uri: "ui://gemworks/panel.html" }),
    tagged(5, "resources/read", { uri: "ui://gemworks/other.html" }),
    tagged(6, "tools/call", { name: "panel", arguments: {} }, "conv-none"),
    { jsonrpc: "2.0", id: 7, method: "tools/list" },
  ]);
  const discover = out.get(1).result;
  assert.deepEqual(discover.supportedVersions, ["2026-07-28"]);
  assert.deepEqual(discover.capabilities, { tools: {}, resources: {} });
  assert.equal(discover.resultType, "complete");
  assert.deepEqual(discover._meta["io.modelcontextprotocol/serverInfo"], { name: "gemworks", version });
  const tools = out.get(2).result.tools;
  const panel = tools.find((t) => t.name === "panel");
  const rows = tools.find((t) => t.name === "panel_data");
  assert.deepEqual(panel._meta, { ui: { resourceUri: "ui://gemworks/panel.html" }, "com.google.antigravity/ui": { entrypoints: [{ type: "aux_pane", title: "Gemworks" }] } }, "the side pane only: the sidebar's view has no conversation to find a project by");
  assert.deepEqual(rows._meta, { ui: { visibility: ["app"] } }, "the model never sees the rows tool");
  assert.deepEqual(out.get(3).result.resources.map((r) => [r.uri, r.mimeType]), [["ui://gemworks/panel.html", "text/html;profile=mcp-app"]]);
  const page = out.get(4).result.contents[0];
  assert.equal(page.mimeType, "text/html;profile=mcp-app");
  assert.match(page.text, /^<!DOCTYPE html>/);
  assert.equal(out.get(5).error.code, -32002);
  const opened = out.get(6).result;
  assert.match(opened.content[0].text, /^The Gemworks panel is open beside the conversation/);
  assert.deepEqual([opened.structuredContent.project, opened.structuredContent.items], ["", []], "no hook has named a project yet: an empty panel");
  assert.equal(out.get(7).result.resultType, undefined, "a request that names no version of its own is answered as before");
  assert.deepEqual(out.get(7).result.tools.map((t) => t.name), tools.map((t) => t.name));
  const codex = agyServe(home, [tagged(1, "server/discover"), { jsonrpc: "2.0", id: 2, method: "tools/list" }, { jsonrpc: "2.0", id: 3, method: "resources/list" }], "codex");
  assert.deepEqual(codex.get(1).result.capabilities, { tools: {} });
  assert.ok(!codex.get(2).result.tools.some((t) => t.name.startsWith("panel")));
  assert.equal(codex.get(3).error.code, -32601);
});

test("the panel's page: one document that fetches nothing, puts no word of the record in as markup, parses, and reads only labels the rows carry", async () => {
  const { PANEL_HTML, PANEL_DATA_TOOL } = await import("../../dist/hosts/antigravity/panel-page.js");
  const { PANEL_WORDS } = await import("../../dist/shell/panel.js");
  const { Script } = await import("node:vm");
  assert.doesNotMatch(PANEL_HTML, /<script[^>]*\ssrc=|<link[^>]*\shref=|@import/i, "nothing loaded from elsewhere");
  const script = /<script>([\s\S]*)<\/script>/.exec(PANEL_HTML)[1];
  assert.doesNotMatch(script, /\bfetch\(|XMLHttpRequest|WebSocket|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/);
  assert.doesNotThrow(() => new Script(script), "the page's script parses");
  assert.match(script, new RegExp(`var DATA_TOOL = "${PANEL_DATA_TOOL}"`));
  const read = [...script.matchAll(/\b(?:w|heading)\("([^"]+)"/g)].map((m) => m[1]);
  assert.ok(read.length >= 10, `found ${read.length} labels`);
  assert.deepEqual(read.filter((k) => !PANEL_WORDS.includes(k)), [], "every label the page reads is one the rows carry");
});
