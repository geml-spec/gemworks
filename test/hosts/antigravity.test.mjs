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
// The words a refusal and a question are put in.
process.env.GEMWORKS_LANG = "zh";

/** One hook event through the adapter, its answer as Antigravity reads it. */
const agy = async (event, ev, home) => (await runAntigravity(event, ev, home)).stdout;
const agyJson = async (event, ev, home) => JSON.parse(await agy(event, ev, home));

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

test("the hooks into the project's record: a session's log and its note tool told; a prompt as a turn with the other sessions' decisions beside it; a file, a commit and the answer", async () => {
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

  const start = await agyJson("SessionStart", ev(), home);
  assert.match(start.injectSteps[0].systemMessage.systemMessage, /`note` tool of the gemworks MCP server/);
  assert.match(start.injectSteps[0].systemMessage.systemMessage, /gemworks `work` tool[\s\S]*feature 新功能: settle 需求 \(you\) \[reference 参照物, definition 定义存在哪, current 现状, scope 不做什么, acceptance 怎么验收\] → mockup 方案/, "and the work loop, with the flows' steps");
  assert.deepEqual(log().map((e) => [e.t, e.host]), [["session", "antigravity"]]);
  assert.deepEqual(activeOf(home), { conversationId: "conv-1", root, at: activeOf(home).at }, "the pointer the MCP server reads");

  recordPrompt(root, "codex", "cx1", "问一句");
  recordDecisions(root, "codex", "cx1", ["合并前先跑三平台 CI"]);
  writeFileSync(transcript, `${ask(0, "接 Antigravity")}\n`);
  const pre = await agyJson("PreInvocation", ev({ invocationNum: 0 }), home);
  assert.match(pre.injectSteps[0].ephemeralMessage, /- 合并前先跑三平台 CI（Codex · feat\/x，\d\d:\d\d）/);
  assert.equal(await agy("PreInvocation", ev({ invocationNum: 1 }), home), "", "the same prompt again: nothing new");

  await agy("PostToolUse", ev({ toolCall: { name: "write_to_file", args: { TargetFile: join(root, "src", "agy.ts") } }, error: "" }), home);
  await agy("PostToolUse", ev({ toolCall: { name: "write_to_file", args: { TargetFile: join(tmpdir(), "elsewhere.ts") } }, error: "" }), home);
  writeFileSync(join(root, "agy.txt"), "x");
  spawnSync("git", ["-C", root, "add", "agy.txt"]);
  spawnSync("git", ["-C", root, "commit", "-q", "-m", "agy commit"], { env: { ...process.env, GIT_COMMITTER_DATE: new Date(Date.now() + 60_000).toISOString() } });
  await agy("PostToolUse", ev({ toolCall: { name: "run_command", args: { CommandLine: "git commit -m 'agy commit'", Cwd: root } }, result: "Command exited with code 0.\n\nCommand output:\n", error: "" }), home);
  writeFileSync(transcript, `${ask(0, "接 Antigravity")}\n${step(1, "PLANNER_RESPONSE", { content: "接好了。" })}\n`);
  // The turn changed a file and reported no work item: it goes on once to report one, then ends.
  const back = await agyJson("Stop", ev({ fullyIdle: true, terminationReason: "NO_TOOL_CALL", error: "" }), home);
  assert.equal(back.decision, "continue");
  assert.equal(await agy("Stop", ev({ fullyIdle: true, continuationActive: true, error: "" }), home), "", "sent back once only");
  assert.deepEqual(log().map((e) => [e.t, e.text ?? e.path ?? e.subject ?? e.host]), [
    ["session", "antigravity"], ["prompt", "接 Antigravity"], ["file", "src/agy.ts"], ["answer", "接好了。"], ["commit", "agy commit"],
  ], "a file outside the project is not the project's");
  assert.equal(await agy("Stop", "not json", home), "");
  assert.deepEqual(await agyJson("PreToolUse", "not json", home), { decision: "allow" }, "before a call, whatever it cannot read is let through, and said so: Antigravity refuses a call whose hook names no decision");
});

test("before a call: a project's rule refuses it with why, as the conversation's own when a subagent makes it; a push is put to the person every time; anything else is let through, said so", async () => {
  const { recordWork } = await import("../../dist/loop.js");
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const root = gitRepo();
  const ev = (extra = {}) => JSON.stringify({ conversationId: "conv-g", workspacePaths: [root.split("\\").join("/")], transcriptPath: join(home, "g.jsonl"), ...extra });
  await runAntigravity("SessionStart", ev(), home);
  recordWork(root, "antigravity", "conv-g", { items: [{ title: "规定测试", flow: "feature" }] });
  mkdirSync(join(root, ".geml"), { recursive: true });
  writeFileSync(join(root, ".geml", "rules.geml"), "# 规定\n\n=== data {#rules format=jsonl}\n" + JSON.stringify({ id: "r1", flow: "feature", requires: "mockup", key: "Edit(src/x.ts)", text: "先过样稿", why: "测试", at: "2026-12-15T00:00:00Z" }) + "\n===\n");
  const edit = { name: "replace_file_content", args: { TargetFile: join(root, "src", "x.ts") } };
  const held = await agyJson("PreToolUse", ev({ toolCall: edit }), home);
  assert.equal(held.decision, "deny");
  assert.match(held.reason, /^gemworks: 规定：先过样稿（「规定测试」的「方案」还没满足）/);
  const sub = await agyJson("PreToolUse", ev({ conversationId: "sub-1", rootConversationId: "conv-g", toolCall: edit }), home);
  assert.equal(sub.decision, "deny", "a subagent's call is its conversation's");
  assert.equal(await agy("SessionStart", ev({ conversationId: "sub-1", rootConversationId: "conv-g" }), home), "", "a subagent's own start passes unseen");
  const push = await agyJson("PreToolUse", ev({ toolCall: { name: "run_command", args: { CommandLine: "git push origin main", Cwd: root } } }), home);
  assert.equal(push.decision, "force_ask", "Antigravity's own confirmation, every time: gemworks never answers it");
  assert.match(push.reason, /git push origin main/);
  assert.deepEqual(await agyJson("PreToolUse", ev({ toolCall: { name: "run_command", args: { CommandLine: "echo hi", Cwd: root } } }), home), { decision: "allow" });
  assert.deepEqual(await agyJson("PreToolUse", ev({ toolCall: { name: "call_mcp_tool", args: { ServerName: "gemworks_gemworks", ToolName: "work", Arguments: {} } } }), home), { decision: "allow" }, "gemworks's own tools, under the plugin's server name");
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
  assert.deepEqual(Object.keys(hooks.gemworks), ["SessionStart", "PreInvocation", "PreToolUse", "PostToolUse", "Stop"]);
  assert.equal(hooks.gemworks.PreToolUse[0].hooks[0].timeout, 5, "before a call briefly: what is not decided in time is let through");
  assert.equal(hooks.gemworks.Stop[0].command, "node /opt/gemworks/dist/gemworks.mjs antigravity Stop", "no quotes: Antigravity passes them on as they are");
  const mcp = JSON.parse(readFileSync(join(dir, "mcp_config.json"), "utf8"));
  assert.deepEqual(Object.keys(mcp.mcpServers).sort(), ["gemworks", "pencil"]);
  assert.deepEqual(mcp.mcpServers.gemworks.args, ["/opt/gemworks/dist/gemworks.mjs", "mcp", "--host", "antigravity"]);
});

test("the MCP server for Antigravity, started outside the project: note writes to the conversation the hooks last saw, in its project", async () => {
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const root = gitRepo();
  await runAntigravity("SessionStart", JSON.stringify({ conversationId: "conv-9", workspacePaths: [root], transcriptPath: join(home, "t.jsonl") }), home);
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
  await runAntigravity("SessionStart", ev(), home);
  recordWork(root, "antigravity", "conv-2", { items: [{ title: "看板", flow: "feature", needs: "你看样稿" }] });
  writeFileSync(transcript, `${JSON.stringify({ step_index: 0, type: "USER_INPUT", source: "USER_EXPLICIT", content: "<USER_REQUEST>接着做</USER_REQUEST>" })}\n`);
  const pre = await agyJson("PreInvocation", ev({ invocationNum: 0 }), home);
  assert.match(pre.injectSteps[0].ephemeralMessage, /^\[gemworks\] work items on the way: #\S+ «看板» \(feature: at settle 需求, checklist unanswered: reference 参照物, definition 定义存在哪, current 现状, scope 不做什么, acceptance 怎么验收, needs 你看样稿\)/);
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
  // The Marketplace's submission asks for suggestedPrompts too: up to three starter prompts, none blank. The schema
  // (https://antigravity.google/schemas/v1/plugin.json) allows no other key.
  assert.equal(m.$schema, "https://antigravity.google/schemas/v1/plugin.json");
  assert.ok(Array.isArray(m.suggestedPrompts) && m.suggestedPrompts.length >= 1 && m.suggestedPrompts.length <= 3, "one to three suggestedPrompts");
  for (const p of m.suggestedPrompts) assert.match(p, /\S/);
  const schemaKeys = ["$schema", "name", "displayName", "description", "version", "disabled", "logo", "suggestedPrompts", "skills", "author", "homepage", "repository", "license", "keywords", "extensions"];
  assert.deepEqual(Object.keys(m).filter((k) => !schemaKeys.includes(k)), [], "only the schema's keys");
  assert.match(m.author.url, /^https:\/\//, "author.url is https");
  // The Marketplace shows a README before install. The package has no docs/, so every picture and link is absolute.
  const readme = readFileSync(at(".antigravity-plugin/README.md"), "utf8");
  const targets = [...readme.matchAll(/(?:src|href)="([^"]+)"|\]\(([^)]+)\)/g)].map((x) => x[1] ?? x[2]);
  assert.ok(targets.length > 0);
  assert.deepEqual(targets.filter((u) => !/^https:\/\//.test(u)), [], "absolute https pictures and links");
  assert.match(readme, /Node\.js 22 or later/);
  assert.match(readme, /agy plugin install https:\/\/github\.com\/geml-spec\/gemworks\/tree\/plugin\b/);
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

/** Every string a board's rows carry, deep: what the page could show. */
const wordsIn = (x) => (typeof x === "string" ? [x] : Array.isArray(x) ? x.flatMap(wordsIn) : x !== null && typeof x === "object" ? Object.values(x).flatMap(wordsIn) : []);

test("the hooks keep each conversation's project; the MCP server finds a call's project by the conversation it names; the board opened from a conversation shows its own project", async () => {
  const { conversationOf } = await import("../../dist/hosts/antigravity/adapter.js");
  const { recordWork } = await import("../../dist/loop.js");
  const { resolve } = await import("node:path");
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const [rootA, rootB] = [gitRepo(), gitRepo()];
  await runAntigravity("SessionStart", JSON.stringify({ conversationId: "conv-A", workspacePaths: [rootA], transcriptPath: join(home, "a.jsonl") }), home);
  await runAntigravity("SessionStart", JSON.stringify({ conversationId: "conv-B", workspacePaths: [rootB], transcriptPath: join(home, "b.jsonl") }), home);
  assert.equal(conversationOf("conv-A", home)?.root, resolve(rootA));
  assert.equal(conversationOf("conv-B", home)?.root, resolve(rootB));
  assert.equal(conversationOf("conv-unknown", home), undefined);
  recordWork(rootA, "antigravity", "conv-A", { items: [{ title: "甲的事", flow: "feature" }] });
  recordWork(rootB, "antigravity", "conv-B", { items: [{ title: "乙的事", flow: "feature" }] });
  const out = agyServe(home, [
    tagged(1, "tools/call", { name: "panel", arguments: { columns: 60, rows: 40 } }, "conv-A"),
    tagged(2, "tools/call", { name: "panel", arguments: { columns: 60, rows: 40 } }, "conv-B"),
    tagged(3, "tools/call", { name: "panel", arguments: {} }, "conv-unknown"),
    tagged(4, "tools/call", { name: "note", arguments: { decisions: ["甲这边定的"] } }, "conv-A"),
    tagged(5, "tools/call", { name: "note", arguments: { decisions: ["没说是哪个对话定的"] } }, "conv-unknown"),
  ]);
  const shown = (id) => wordsIn(out.get(id).result.structuredContent.rows);
  assert.ok(shown(1).includes("甲的事") && !shown(1).includes("乙的事"), "conv-A's own project, though conv-B was seen last");
  assert.ok(shown(2).includes("乙的事") && !shown(2).includes("甲的事"));
  assert.deepEqual(out.get(3).result.structuredContent.rows.map((r) => r.text), ["这个对话发出第一条消息后，这里显示它所在项目的工作。"], "a conversation no hook has named shows no project, not the one the hooks saw last");
  const e = parseLog(readFileSync(join(sessionsDirOf(rootA), logName("antigravity", "conv-A")), "utf8"));
  assert.deepEqual(e.filter((x) => x.t === "decision").map((x) => x.text), ["甲这边定的"], "the note goes to the conversation the call names");
  const b = parseLog(readFileSync(join(sessionsDirOf(rootB), logName("antigravity", "conv-B")), "utf8"));
  assert.deepEqual(b.filter((x) => x.t === "decision").map((x) => x.text), ["没说是哪个对话定的"], "a tool call from a conversation no hook has named still records where the hooks were last");
});

test("Antigravity's board over MCP: the 2026-07-28 handshake, the page as an app resource, a tool that opens it in the side pane only, the page's own two tools hidden from the model; another host gets none of it", () => {
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const version = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;
  const out = agyServe(home, [
    tagged(1, "server/discover"),
    tagged(2, "tools/list"),
    tagged(3, "resources/list"),
    tagged(4, "resources/read", { uri: "ui://gemworks/board.html" }),
    tagged(5, "resources/read", { uri: "ui://gemworks/other.html" }),
    tagged(6, "tools/call", { name: "panel", arguments: {} }, "conv-none"),
    tagged(7, "tools/call", { name: "board", arguments: {} }, "conv-none"),
    { jsonrpc: "2.0", id: 8, method: "tools/list" },
  ]);
  const discover = out.get(1).result;
  assert.deepEqual(discover.supportedVersions, ["2026-07-28"]);
  assert.deepEqual(discover.capabilities, { tools: {}, resources: {} });
  assert.equal(discover.resultType, "complete");
  assert.deepEqual(discover._meta["io.modelcontextprotocol/serverInfo"], { name: "gemworks", version });
  const tools = out.get(2).result.tools;
  const panel = tools.find((t) => t.name === "panel");
  assert.deepEqual(panel._meta, { ui: { resourceUri: "ui://gemworks/board.html" }, "com.google.antigravity/ui": { entrypoints: [{ type: "aux_pane", title: "Gemworks" }] } }, "the side pane only: the sidebar's view has no conversation to find a project by");
  assert.equal(tools.find((t) => t.name === "rule")?._meta, undefined, "the rule tool is the model's, written only after the person's press");
  for (const name of ["board", "board_act"]) assert.deepEqual(tools.find((t) => t.name === name)?._meta, { ui: { visibility: ["app"] } }, `the model never sees ${name}`);
  assert.deepEqual(out.get(3).result.resources.map((r) => [r.uri, r.mimeType]), [["ui://gemworks/board.html", "text/html;profile=mcp-app"]]);
  const page = out.get(4).result.contents[0];
  assert.equal(page.mimeType, "text/html;profile=mcp-app");
  assert.match(page.text, /^<!DOCTYPE html>/);
  const token = /var TOKEN = "([0-9a-f]+)"/.exec(page.text)?.[1];
  assert.ok(token !== undefined && token.length === 32, "the page carries this server's token");
  assert.equal(out.get(5).error.code, -32002);
  const opened = out.get(6).result;
  assert.match(opened.content[0].text, /^The Gemworks board is open/);
  const stale = out.get(7).result;
  assert.equal(stale.isError, true, "the page's own tool, called without the page's token");
  assert.deepEqual(stale.structuredContent, { stale: true });
  assert.ok(!JSON.stringify([opened, stale, out.get(2).result]).includes(token), "no result but the page carries the token");
  assert.equal(out.get(8).result.resultType, undefined, "a request that names no version of its own is answered as before");
  assert.deepEqual(out.get(8).result.tools.map((t) => t.name), tools.map((t) => t.name));
  const codex = agyServe(home, [tagged(1, "server/discover"), { jsonrpc: "2.0", id: 2, method: "tools/list" }, { jsonrpc: "2.0", id: 3, method: "resources/list" }], "codex");
  assert.deepEqual(codex.get(1).result.capabilities, { tools: {} });
  assert.ok(!codex.get(2).result.tools.some((t) => ["panel", "board", "board_act", "rule"].includes(t.name)));
  assert.equal(codex.get(3).error.code, -32601);
});

test("the board's presses, as the page makes them: a tab, a question's answer said in the conversation as Claude Code's band would put it, nothing done for a page without the token", async () => {
  const { boardCall, readBoardResource, BOARD_URI } = await import("../../dist/hosts/mcp-app.js");
  const { recordAsk, recordWork } = await import("../../dist/loop.js");
  const { fileURLToPath } = await import("node:url");
  // The board keeps its store under the home folder: a test's own.
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const was = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  process.env.HOME = home;
  process.env.USERPROFILE = home;
  try {
    const root = gitRepo();
    recordWork(root, "antigravity", "conv-p", { items: [{ title: "按钮测试", flow: "feature" }] });
    recordAsk(root, "antigravity", "conv-p", { question: "按钮测试：选哪个？", options: ["A", "B"], recommended: "A" });
    const token = /var TOKEN = "([0-9a-f]+)"/.exec(readBoardResource(BOARD_URI).contents[0].text)?.[1];
    assert.ok(token !== undefined && token.length === 32, "the page carries a token of its own");
    const place = { host: "antigravity", session: "conv-p", root, pluginRoot: fileURLToPath(new URL("../..", import.meta.url)), version: "0.0.0-test" };
    const call = async (name, a) => (await boardCall(name, { columns: 60, rows: 40, token, ...a }, place, "0.0.0-test")).structuredContent;
    const first = await call("board", {});
    assert.ok(wordsIn(first.rows).includes("按钮测试"), "the conversation's project");
    assert.match(first.band?.question ?? "", /：按钮测试：选哪个？$/, "the question the conversation registered leads the band");
    assert.deepEqual(first.band.options.map((o) => o.label), ["A", "B"]);
    const flow = await call("board_act", { action: { op: "open-board", tab: "flow" } });
    assert.equal(flow.tab, "flow");
    // Nothing is said as the person's until they have read it whole: the press shows it first, and 不说 says nothing.
    const shown = await call("board_act", { action: first.band.options[0].action });
    assert.deepEqual(shown.told, [], "not said on the press");
    assert.deepEqual(shown.asking?.options, ["说出去", "不说"]);
    assert.match(shown.asking?.question ?? "", /\n\n按钮测试：选哪个？：A$/, "the words in full");
    assert.deepEqual((await call("board_act", { answer: { id: shown.asking.id, text: "不说" } })).told, [], "declined: nothing said");
    const again = await call("board_act", { action: first.band.options[0].action });
    const answered = await call("board_act", { answer: { id: again.asking.id, text: "说出去" } });
    assert.deepEqual(answered.told, [{ as: "say", text: "按钮测试：选哪个？：A" }], "said in the conversation, as read");
    // 改成规定: the press says it in the conversation; the model's rule tool writes it for that practice, and only once.
    const { recordPractices } = await import("../../dist/loop.js");
    const rule = async (a) => (await boardCall("rule", a, place, "0.0.0-test")).content[0].text;
    const asked = { practice: "", key: "Bash(npm publish*)", requires: "verify", text: "发布前先验证" };
    assert.match(await rule({ ...asked, practice: "p-none" }), /^Not recorded: a rule is written only for the practice whose 改成规定 the person pressed/, "no press, no rule");
    recordPractices(root, "antigravity", "conv-p", { practices: [{ text: "发布前先在本机跑一遍", flow: "feature", step: "build", layer: "project", new: true }] });
    // The board reads the record again every 3 seconds: a practice the model recorded shows by then.
    await new Promise((r) => setTimeout(r, 3100));
    await call("board_act", { action: { op: "open-board", tab: "flow" } });
    const practice = JSON.parse(JSON.stringify((await call("board", {})).rows)).flatMap(function all(r) { return [r, ...Object.values(r).filter((v) => v !== null && typeof v === "object").flatMap((v) => (Array.isArray(v) ? v : [v])).flatMap(all)]; }).find((x) => x?.action?.op === "practice-rule")?.action;
    assert.ok(practice !== undefined, "the flow tab offers 改成规定 on a step's practice");
    const read = await call("board_act", { action: practice });
    const pressed = await call("board_act", { answer: { id: read.asking.id, text: "说出去" } });
    assert.match(pressed.told[0]?.text ?? "", new RegExp(`改成规定.*id ${practice.id}`), "said in the conversation for the model");
    assert.match(await rule({ ...asked, practice: practice.id }), /^Rule written: Bash\(npm publish\*\) is held while/);
    assert.match(readFileSync(join(root, ".geml", "rules.geml"), "utf8"), /"key":"Bash\(npm publish\*\)"/);
    assert.match(await rule({ ...asked, practice: practice.id }), /^Not recorded/, "one press, one rule");
    // 改成规定，先观察, in the practice's ⋯ menu: the rule the model then writes starts on watch, whatever its arguments say.
    const everything = async () => JSON.parse(JSON.stringify((await call("board", {})).rows)).flatMap(function all(r) { return [r, ...Object.values(r).filter((v) => v !== null && typeof v === "object").flatMap((v) => (Array.isArray(v) ? v : [v])).flatMap(all)]; });
    await call("board_act", { action: { op: "manual-menu", key: `practice:${practice.id}` } });
    const watch = (await everything()).find((x) => x?.action?.op === "practice-rule" && x.action.watch === true)?.action;
    assert.ok(watch !== undefined, "the menu offers the rule on watch");
    const readWatch = await call("board_act", { action: watch });
    const saidWatch = await call("board_act", { answer: { id: readWatch.asking.id, text: "说出去" } });
    assert.match(saidWatch.told[0]?.text ?? "", /改成规定，先观察不拦/);
    assert.match(await rule({ practice: practice.id, key: "Bash(git push*)", requires: "verify", text: "验证过了才推", watch: false }), /^Rule written, on watch: .*counted, not held/);
    const { parseRules } = await import("../../dist/core/growth.js");
    const kept = () => parseRules(readFileSync(join(root, ".geml", "rules.geml"), "utf8"), "project");
    assert.deepEqual(kept().map((r) => [r.key, r.watch]), [["Bash(npm publish*)", undefined], ["Bash(git push*)", true]]);
    // The flow tab shows it as a card; 开始拦 makes it hold, and only then is it a lock on its step.
    const card = (await everything()).find((x) => x?.kind === "card" && typeof x.key === "string" && x.key.startsWith("rule-watch-"));
    assert.deepEqual(card.actions.map((b) => b.label), ["开始拦", "删除"]);
    await call("board_act", { action: card.actions[0].action });
    assert.deepEqual(kept().map((r) => [r.key, r.watch]), [["Bash(npm publish*)", undefined], ["Bash(git push*)", undefined]]);
    assert.equal((await everything()).some((x) => x?.kind === "card" && typeof x.key === "string" && x.key.startsWith("rule-watch-")), false);
    // 删除 on one put back on watch by hand asks first, then takes the project's rule out; a rule that holds is not this press's to take out.
    const { rulesText } = await import("../../dist/core/growth.js");
    writeFileSync(join(root, ".geml", "rules.geml"), rulesText(kept().map((r) => (r.key === "Bash(git push*)" ? { ...r, watch: true } : r))), "utf8");
    await call("board_act", { action: { op: "rule-delete", id: kept()[0].id } });
    assert.equal(kept().length, 2, "a rule that holds stays");
    const asking = await call("board_act", { action: { op: "rule-delete", id: kept()[1].id, confirm: { question: "删除规定？", yes: "删除" } } });
    await call("board_act", { answer: { id: asking.asking.id, text: "删除" } });
    assert.deepEqual(kept().map((r) => r.key), ["Bash(npm publish*)"]);
    // 分享给团队: a rule that holds goes into the repository's .gemworks/ with nothing it counted on this machine, however
    // its line came to hold (by hand here, its count and calls left on it); one still on watch stays the project's.
    const raw = (list) => `=== meta\ntitle = "规定"\n===\n\n=== data {#rules format=jsonl}\n${list.map((r) => `${JSON.stringify(r)}\n`).join("")}===\n`;
    const { layer: _layer, ...holds } = kept()[0];
    const watches = { id: "rw", flow: "feature", requires: "verify", key: "Bash(git push*)", text: "验证过了才推", why: "", at: "2026-12-01T00:00:00.000Z", watch: true, would: 1, seen: [{ at: "2026-12-02T00:00:00.000Z", item: "发布" }] };
    writeFileSync(join(root, ".geml", "rules.geml"), raw([{ ...holds, watch: false, held: 3, would: 2, seen: [{ at: "2026-12-02T00:00:00.000Z", item: "发布" }] }, watches]), "utf8");
    await call("board_act", { action: { op: "flow-share", flow: "feature" } });
    const shared = readFileSync(join(root, ".gemworks", "rules.geml"), "utf8").split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
    assert.deepEqual(shared, [holds], "the rule alone: no count, no calls, no watch");
    assert.deepEqual(readFileSync(join(root, ".geml", "rules.geml"), "utf8").split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l)), [watches], "the one on watch stays, as it was");
    // This board keeps no rules its host's calls are held by: the hooks read the file at every call, so the board shows
    // what the file reads now. Its closing line lost, the rule on watch is still drawn, and 开始拦 writes nothing over a
    // file that may hold more than was read; emptied, no rule is drawn, as none holds.
    const open = raw([watches]).replace(/===\n$/, "");
    writeFileSync(join(root, ".geml", "rules.geml"), open, "utf8");
    await call("board_act", { action: { op: "tab", tab: "flow" } });
    const drawn = (await everything()).find((x) => x?.kind === "card" && x.key === "rule-watch-rw");
    assert.ok(drawn !== undefined, "drawn from what the file reads");
    const unchanged = await call("board_act", { action: drawn.actions[0].action });
    assert.equal(readFileSync(join(root, ".geml", "rules.geml"), "utf8"), open, "left as it was found");
    assert.match(unchanged.toasts.join(" "), /规定文件读不全/);
    writeFileSync(join(root, ".geml", "rules.geml"), "", "utf8");
    await call("board_act", { action: { op: "tab", tab: "flow" } });
    await new Promise((r) => setTimeout(r, 50));
    assert.equal((await everything()).some((x) => x?.kind === "card" && typeof x.key === "string" && x.key.startsWith("rule-watch-")), false, "an emptied file holds nothing, and nothing is drawn as if it did");
    const refused = await boardCall("board_act", { token: "not-the-token", action: { op: "open-board", tab: "items" } }, place, "0.0.0-test");
    assert.equal(refused.isError, true);
    assert.equal((await call("board", {})).tab, "flow", "a press without the token changed nothing");
  } finally {
    for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

test("a call of the board page's own tools by the model is refused before it runs: only the person presses on the board", async () => {
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const root = gitRepo();
  const ev = (extra = {}) => JSON.stringify({ conversationId: "conv-m", workspacePaths: [root.split("\\").join("/")], transcriptPath: join(home, "m.jsonl"), ...extra });
  await runAntigravity("SessionStart", ev(), home);
  for (const tool of ["board", "board_act"]) {
    const held = await agyJson("PreToolUse", ev({ toolCall: { name: "call_mcp_tool", args: { ServerName: "gemworks_gemworks", ToolName: tool, Arguments: {} } } }), home);
    assert.equal(held.decision, "deny", tool);
    assert.match(held.reason, new RegExp(`^gemworks: ${tool} is the Gemworks board page's own tool`));
  }
  for (const tool of ["panel", "rule"]) assert.deepEqual(await agyJson("PreToolUse", ev({ toolCall: { name: "call_mcp_tool", args: { ServerName: "gemworks_gemworks", ToolName: tool, Arguments: {} } } }), home), { decision: "allow" }, `${tool} is the model's to call`);
});

test("the board's page: one document that fetches nothing, puts no word of the record in as markup, parses, and draws every kind of row the shared board makes", async () => {
  const { boardPage } = await import("../../dist/shell/board-web.js");
  const { Script } = await import("node:vm");
  const html = boardPage("0123456789abcdef0123456789abcdef");
  assert.doesNotMatch(html, /<script[^>]*\ssrc=|<link[^>]*\shref=|@import/i, "nothing loaded from elsewhere");
  const script = /<script>([\s\S]*)<\/script>/.exec(html)[1];
  assert.doesNotMatch(script, /\bfetch\(|XMLHttpRequest|WebSocket|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/);
  assert.doesNotThrow(() => new Script(script), "the page's script parses");
  const source = readFileSync(new URL("../../src/shell/board.ts", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const declared = source.slice(source.indexOf("export type BoardRow"), source.indexOf("\n\n", source.indexOf("export type BoardRow")));
  const kinds = [...new Set([...declared.matchAll(/kind: "([a-z-]+)"/g)].map((m) => m[1]))];
  assert.ok(kinds.length >= 10, `found ${kinds.length} row kinds`);
  assert.deepEqual(kinds.filter((k) => !script.includes(`"${k}"`)), [], "every kind of row the board makes has its drawing");
});

test("updating the plugin where Antigravity installed it: a clone of the plugin branch is told the two git commands, quoted with its folder, any other folder nothing; the upgrade dialog shows them and that a restart loads the new version", async () => {
  const { gitUpdate } = await import("../../dist/hosts/node-board.js");
  const { boardCall, readBoardResource, BOARD_URI } = await import("../../dist/hosts/mcp-app.js");
  /** A plugin folder: a clone whose HEAD is the branch given, shallow as `agy plugin install` makes it unless said, or no clone at all (null). */
  const folder = (name, branch, shallow = true) => {
    const dir = join(mkdtempSync(join(tmpdir(), "gemworks-agy-plugin-")), name);
    mkdirSync(dir, { recursive: true });
    if (branch !== null) {
      mkdirSync(join(dir, ".git"));
      writeFileSync(join(dir, ".git", "HEAD"), `ref: refs/heads/${branch}\n`);
      if (shallow) writeFileSync(join(dir, ".git", "shallow"), "0123456789abcdef0123456789abcdef01234567\n");
    }
    return dir;
  };
  const plugin = folder("gemworks", "plugin");
  assert.deepEqual(gitUpdate(plugin), [`git -C "${plugin}" fetch --depth 1 origin plugin`, `git -C "${plugin}" reset --keep FETCH_HEAD`], "--keep: a file the person changed stops it");
  assert.deepEqual(gitUpdate(folder("gemworks", "main")), [], "a development checkout is never told to reset");
  assert.deepEqual(gitUpdate(folder("gemworks", "plugin", false)), [], "nor one on the plugin branch: a full clone is no install");
  assert.deepEqual(gitUpdate(folder("gem$works", "plugin")), [], "a folder the quotes would not hold");
  assert.deepEqual(gitUpdate(folder("gemworks", null)), [], "no clone: its host updates it");
  // The dialog, as the page opens it.
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const was = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  process.env.HOME = home;
  process.env.USERPROFILE = home;
  try {
    const token = /var TOKEN = "([0-9a-f]+)"/.exec(readBoardResource(BOARD_URI).contents[0].text)?.[1];
    const place = { host: "antigravity", session: "conv-u", root: gitRepo(), pluginRoot: plugin, version: "0.0.0-test" };
    const call = async (name, a) => (await boardCall(name, { columns: 60, rows: 40, token, ...a }, place, "0.0.0-test")).structuredContent;
    await call("board", {});
    const rows = (await call("board_act", { action: { op: "dialog", dialog: "upgrade" } })).dialog?.rows ?? [];
    assert.deepEqual(rows.filter((r) => r.kind === "prose").map((r) => r.text), gitUpdate(plugin), "the commands, in turn");
    const words = rows.map((r) => r.text ?? "").join(" | ");
    assert.match(words, /更新命令（在终端里依次运行）/);
    assert.match(words, /更新后要重启，新版本才会加载/);
    assert.doesNotMatch(JSON.stringify(rows), /claude plugin update|marketplace|下一个会话/, "nothing of Claude Code's");
  } finally {
    for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

test("the board opens by itself beside a conversation: a new prompt asks the model to open it while a gemworks server runs and none still running has shown it there; once shown, not again until Antigravity starts again", async () => {
  const { OPEN_PROMPT, paneOpened, paneToOpen, serverStarted } = await import("../../dist/hosts/antigravity/panel.js");
  const { stateDir } = await import("../../dist/hosts/antigravity/adapter.js");
  const home = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  const dir = stateDir(home);
  // A process that has ended: a server or a board of an earlier start of Antigravity.
  const gone = spawnSync(process.execPath, ["-e", ""]).pid;
  assert.equal(paneToOpen(dir, "conv-o"), false, "no server: nothing could open it");
  serverStarted(dir, gone);
  assert.equal(paneToOpen(dir, "conv-o"), false, "a server that has stopped");
  serverStarted(dir);
  assert.equal(paneToOpen(dir, "conv-o"), true, "a running server, the board never beside the conversation");
  paneOpened(dir, "conv-o", gone);
  assert.equal(paneToOpen(dir, "conv-o"), true, "shown under an earlier start: closed since");
  paneOpened(dir, "conv-o");
  assert.equal(paneToOpen(dir, "conv-o"), false, "shown by the running server: left as the person left it");
  // Through the hook: the prompt's transient message carries the ask, for the conversation the board has not been beside only.
  const root = gitRepo();
  const transcript = join(home, "transcript_full.jsonl");
  const ev = (cid, extra = {}) => JSON.stringify({ conversationId: cid, workspacePaths: [root.split("\\").join("/")], transcriptPath: transcript, modelName: "m", ...extra });
  writeFileSync(transcript, `${JSON.stringify({ step_index: 0, type: "USER_INPUT", source: "USER_EXPLICIT", content: "<USER_REQUEST>你好</USER_REQUEST>" })}\n`);
  for (const cid of ["conv-new", "conv-o"]) await runAntigravity("SessionStart", ev(cid), home);
  const fresh = await agyJson("PreInvocation", ev("conv-new", { invocationNum: 0 }), home);
  assert.ok(fresh.injectSteps[0].ephemeralMessage.includes(OPEN_PROMPT), JSON.stringify(fresh));
  assert.ok(!(await agy("PreInvocation", ev("conv-o", { invocationNum: 0 }), home)).includes(OPEN_PROMPT), "the board already beside it");
  // The server marks itself when it starts, and a conversation when its board opens or is read there; the model's rule tool is no board.
  const serve = mkdtempSync(join(tmpdir(), "gemworks-agy-home-"));
  agyServe(serve, [
    tagged(1, "server/discover"),
    tagged(2, "tools/call", { name: "panel", arguments: {} }, "conv-m"),
    tagged(3, "tools/call", { name: "rule", arguments: {} }, "conv-r"),
  ]);
  const pidOf = (file) => JSON.parse(readFileSync(join(stateDir(serve), file), "utf8")).pid;
  assert.equal(typeof pidOf("server.json"), "number");
  assert.equal(pidOf(join("panes", "conv-m.json")), pidOf("server.json"), "the board shown by that server");
  assert.throws(() => pidOf(join("panes", "conv-r.json")), "no board for a rule");
});
