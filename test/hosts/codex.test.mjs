// The Codex adapter: the pure reading and answering of Codex's hook events
// (src/hosts/codex/hook.ts), then `gemworks codex` through the bundle in a
// project with the dev workflow, event by event in the order Codex raises them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CODEX_TOOLS, HOST_TOOLS } from "../../dist/core/host-tools.js";
import { allowCall, callOf, denyCall, exitCodeIn, isWrapped, patchPaths, readEvent, unwrapCommand, wrapCommand } from "../../dist/hosts/codex/hook.js";
import { BUNDLE, fakeGh, gitRepo, hook, withWorkflow } from "../helpers/repo.mjs";

const WS_DEV = fileURLToPath(new URL("../fixtures/ws-dev/", import.meta.url));
// A session's start opens the GEML board: never a window from a test.
process.env.GEMWORKS_OPEN_BOARD = "0";
const here = new URL("..", import.meta.url);
// What the hooks keep under the person's home (the session's project, for the board page): a test's own home, never the real one.
const HOME = mkdtempSync(join(tmpdir(), "gemworks-codex-home-"));

/** One Codex hook event through the bundle: the answer parsed, or undefined when the adapter said nothing. */
function codex(root, event, env = {}) {
  const r = spawnSync(process.execPath, [BUNDLE, "codex"], {
    cwd: root, input: JSON.stringify({ session_id: "sess-1", cwd: root, ...event }), encoding: "utf8", env: { ...process.env, HOME, USERPROFILE: HOME, ...env }, timeout: 60_000,
  });
  assert.equal(r.status, 0, `codex exit ${r.status}: ${r.stderr}`);
  return { out: r.stdout.trim() === "" ? undefined : JSON.parse(r.stdout), err: r.stderr };
}
const project = () => {
  const root = gitRepo();
  withWorkflow(root, WS_DEV, "dev");
  return root;
};
const data = () => ({ PLUGIN_DATA: mkdtempSync(join(tmpdir(), "gemworks-codex-data-")) });

test("Codex's tools: Bash runs, apply_patch writes; the event is read from JSON with a hook_event_name", () => {
  assert.deepEqual(CODEX_TOOLS, { run: ["Bash"], write: ["apply_patch"] });
  assert.equal(HOST_TOOLS.codex, CODEX_TOOLS);
  assert.equal(readEvent("not json"), undefined);
  assert.equal(readEvent('{"session_id":"s"}'), undefined, "no event name: no event");
  assert.deepEqual(readEvent('{"hook_event_name":"PreToolUse","session_id":"s","cwd":"/p","tool_name":"Bash","tool_use_id":"c1","tool_input":{"command":"ls"},"extra":1}'), {
    hook_event_name: "PreToolUse", session_id: "s", cwd: "/p", tool_name: "Bash", tool_use_id: "c1", tool_input: { command: "ls" },
  });
});

test("a wrapped command prints its own exit status last and exits with it; the status is read back from any shape of response, the last marker winning", () => {
  const wrapped = wrapCommand("npm test");
  assert.equal(wrapped, `( npm test ); __gemworks_status=$?; printf '\\n[gemworks exit %s]\\n' "$__gemworks_status"; exit $__gemworks_status`);
  assert.equal(isWrapped(wrapped), true);
  assert.equal(isWrapped("npm test"), false);
  assert.equal(unwrapCommand(wrapped), "npm test");
  assert.equal(unwrapCommand(wrapCommand("npm test && npm run lint\n# two lines")), "npm test && npm run lint\n# two lines");
  assert.equal(unwrapCommand("npm test"), "npm test", "not wrapped: itself");
  const sh = spawnSync("sh", ["-c", wrapCommand("echo hi; exit 3")], { encoding: "utf8" });
  assert.equal(sh.status, 3, "the host still sees the command's own status");
  assert.equal(sh.stdout, "hi\n\n[gemworks exit 3]\n");
  assert.equal(exitCodeIn("ok\n[gemworks exit 0]\n"), 0);
  assert.equal(exitCodeIn({ output: "...\n[gemworks exit 2]\n", metadata: { exit_code: 7 } }), 2, "the marker, never a field a host might or might not add");
  assert.equal(exitCodeIn([{ type: "text", text: "[gemworks exit 1]" }, { type: "text", text: "[gemworks exit 0]" }]), 0, "the last marker");
  assert.equal(exitCodeIn("no marker here"), null);
  assert.equal(exitCodeIn(undefined), null);
});

test("apply_patch names its files and carries no command line: a patch mentioning a fenced command is never scanned as one", () => {
  const patch = "*** Begin Patch\n*** Update File: src/a.ts\n@@\n-wrangler deploy\n+gemworks mark done\n*** Add File: docs/new.md\n+hello\n*** Delete File: old.txt\n*** End Patch\n";
  assert.deepEqual(patchPaths(patch), ["src/a.ts", "docs/new.md", "old.txt"]);
  assert.deepEqual(callOf("apply_patch", { command: patch }), { tool: "apply_patch", input: { files: ["src/a.ts", "docs/new.md", "old.txt"] } });
  assert.deepEqual(callOf("Bash", { command: "ls" }), { tool: "Bash", input: { command: "ls" } });
});

test("the answers: a refusal, a rewrite, a note, nothing", () => {
  assert.deepEqual(denyCall("x is for a person"), { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "gemworks: x is for a person" } });
  assert.deepEqual(allowCall({ command: "c" }), { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", updatedInput: { command: "c" } } });
  assert.deepEqual(allowCall(undefined, "note"), { hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: "note" } });
  assert.equal(allowCall(), undefined);
});

test("the plugin's Codex files: the manifest keeps the package's version and points at the skills, the MCP server and the hooks; every hook runs the bundle", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", here), "utf8"));
  const manifest = JSON.parse(readFileSync(new URL("../.codex-plugin/plugin.json", here), "utf8"));
  assert.equal(manifest.name, "gemworks");
  assert.equal(manifest.version, pkg.version);
  assert.deepEqual([manifest.skills, manifest.mcpServers, manifest.hooks], ["./host-skills/", "./codex/mcp.json", "./codex/hooks.json"]);
  const hooks = JSON.parse(readFileSync(new URL("../codex/hooks.json", here), "utf8")).hooks;
  assert.deepEqual(Object.keys(hooks), ["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "Stop"]);
  for (const [event, groups] of Object.entries(hooks)) for (const g of groups) for (const h of g.hooks) assert.equal(h.command, 'node "${PLUGIN_ROOT}/dist/gemworks.mjs" codex', event);
  const mcp = JSON.parse(readFileSync(new URL("../codex/mcp.json", here), "utf8"));
  // A hook's command has ${PLUGIN_ROOT} filled in; a server's arguments do not (0.149.0), so the server starts in the plugin's directory and each call names the project.
  assert.deepEqual(mcp.mcpServers.gemworks, { command: "node", args: ["./dist/gemworks.mjs", "mcp", "--host", "codex"], cwd: "." });
  for (const f of [".codex-plugin/plugin.json", "codex", ".codexignore"]) assert.ok(pkg.files.includes(f), `${f} ships`);
  assert.doesNotMatch(readFileSync(new URL("../.codexignore", here), "utf8"), /^dist\/?$/m, "the bundle is what the install runs");
  // Codex installs the published package, which carries dist/; the repository's own tree does not (dist/ is not in git).
  const market = JSON.parse(readFileSync(new URL("../.agents/plugins/marketplace.json", here), "utf8"));
  assert.equal(market.interface.displayName, "Gemworks");
  assert.deepEqual(market.plugins.find((p) => p.name === "gemworks").source, { source: "npm", package: pkg.name });
});

test("gemworks codex, in event order: the stage at the start, a refused command, a wrapped test run whose status moves the stage, the new stage reaching the model once", () => {
  const root = project();
  const gh = fakeGh();
  gh.set({ pr: "OPEN" });
  const env = { ...gh.env, ...data() };
  // SessionStart: the stage text, after the git facts were read.
  const start = codex(root, { hook_event_name: "SessionStart", source: "startup" }, env);
  assert.equal(start.out.hookSpecificOutput.hookEventName, "SessionStart");
  assert.match(start.out.hookSpecificOutput.additionalContext, /^\[gemworks\] stage build · rev 0/m);
  // The same stage again: the model has read it.
  assert.equal(codex(root, { hook_event_name: "UserPromptSubmit", prompt: "hi" }, env).out, undefined);
  // A person's command, and a use fenced to another state: refused with the reason.
  const person = codex(root, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "c1", tool_input: { command: "gemworks mark reviewed" } }, env);
  assert.equal(person.out.hookSpecificOutput.permissionDecision, "deny");
  assert.match(person.out.hookSpecificOutput.permissionDecisionReason, /^gemworks: .*for a person/);
  const fenced = codex(root, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "c2", tool_input: { command: "npx wrangler deploy --env production" } }, env);
  assert.match(fenced.out.hookSpecificOutput.permissionDecisionReason, /is deploy-prod, which is used only in #release; the workflow is in #build/);
  assert.equal(hook(root, { op: "status" }, env).shell.status.refusals, 2, "both refusals recorded");
  // A read tool the dictionary allows everywhere, and a tool no row takes: through, with nothing to say.
  assert.equal(codex(root, { hook_event_name: "PreToolUse", tool_name: "Read", tool_use_id: "c3", tool_input: { file_path: "README.md" } }, env).out, undefined);
  assert.equal(codex(root, { hook_event_name: "PreToolUse", tool_name: "WebFetch", tool_use_id: "c4", tool_input: { url: "https://x" } }, env).out, undefined);
  // A patch whose text mentions a fenced command: paths, not a command line.
  assert.equal(codex(root, { hook_event_name: "PreToolUse", tool_name: "apply_patch", tool_use_id: "c5", tool_input: { command: "*** Begin Patch\n*** Update File: src/a.ts\n+npx wrangler deploy\n*** End Patch" } }, env).out, undefined);
  // The test command's status is evidence: the call is rewritten to print it.
  const run = codex(root, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "c6", tool_input: { command: "npm test" } }, env);
  const windows = process.platform === "win32";
  if (windows) assert.equal(run.out, undefined, "the wrapper is POSIX shell: on Windows the command runs as it is, and its status stays unknown");
  else {
    assert.equal(run.out.hookSpecificOutput.permissionDecision, "allow");
    assert.equal(run.out.hookSpecificOutput.updatedInput.command, wrapCommand("npm test"));
  }
  // It ran and passed: tests-pass and the open PR take the workflow to review; the model hears of the new stage here, and not again at the next prompt.
  // (Codex reports the command as it ran it: wrapped. The marker is read wherever it appears, so the Windows run feeds one by hand.)
  const ran = codex(root, { hook_event_name: "PostToolUse", tool_name: "Bash", tool_use_id: "c6", tool_input: { command: windows ? "npm test" : wrapCommand("npm test") }, tool_response: "> test\nall green\n\n[gemworks exit 0]\n" }, env);
  assert.equal(ran.out.hookSpecificOutput.hookEventName, "PostToolUse");
  assert.match(ran.out.hookSpecificOutput.additionalContext, /^\[gemworks\] stage review · rev \d/m);
  const status = hook(root, { op: "status" }, env);
  assert.equal(status.shell.status.state.id, "review");
  assert.equal(status.shell.status.vars["tests-pass"], true);
  assert.equal(codex(root, { hook_event_name: "UserPromptSubmit", prompt: "next" }, env).out, undefined, "already delivered with the result");
  // A result with no marker says nothing about the status: no evidence, nothing to tell.
  assert.equal(codex(root, { hook_event_name: "PostToolUse", tool_name: "Bash", tool_use_id: "c7", tool_input: { command: "ls" }, tool_response: "a\nb\n" }, env).out, undefined);
});

test("gemworks codex says nothing, and exits 0, where there is nothing to say: no workflow, an event it does not read, no event at all", () => {
  const bare = gitRepo();
  const env = data();
  const told = codex(bare, { hook_event_name: "SessionStart", source: "startup" }, env).out.hookSpecificOutput.additionalContext;
  assert.match(told, /gemworks `work` tool/, "no workflow: the start tells only the work loop");
  assert.doesNotMatch(told, /\[gemworks\] stage/);
  assert.equal(codex(bare, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "c1", tool_input: { command: "gemworks mark x" } }, env).out, undefined, "no workflow: nothing is refused");
  const root = project();
  assert.equal(codex(root, { hook_event_name: "Stop", stop_hook_active: false }, env).out, undefined);
  assert.equal(codex(root, { hook_event_name: "PreToolUse", tool_name: "mcp__gemworks__status", tool_use_id: "c2", tool_input: {} }, env).out, undefined, "its own tool");
  const r = spawnSync(process.execPath, [BUNDLE, "codex"], { cwd: root, input: "not json", encoding: "utf8", env: { ...process.env, ...env } });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
  assert.ok(!existsSync(join(env.PLUGIN_DATA, "sess-1.json")), "nothing delivered, nothing kept");
});

test("the project's session record through Codex's hooks: the session opens a log, a prompt is a turn with the other sessions' new decisions beside it, a patch's file and the turn's answer go in", async () => {
  const { logName, parseLog } = await import("../../dist/core/session-log.js");
  const { recordDecisions, recordPrompt, sessionsDirOf } = await import("../../dist/store/sessions.js");
  const root = project();
  const env = data();
  const log = () => parseLog(readFileSync(join(sessionsDirOf(root), logName("codex", "sess-1")), "utf8"));
  codex(root, { hook_event_name: "SessionStart", source: "startup" }, env);
  assert.deepEqual(log().map((e) => [e.t, e.host]), [["session", "codex"]]);
  recordPrompt(root, "claude-code", "cc1", "另一个会话问的");
  recordDecisions(root, "claude-code", "cc1", ["合并前先跑三平台 CI"]);
  const first = codex(root, { hook_event_name: "UserPromptSubmit", prompt: "接着做 Codex 接法" }, env).out;
  assert.match(first.hookSpecificOutput.additionalContext, /\[gemworks\] 本项目其他会话的模型记下的，用户没说过，只作参考：\n- 合并前先跑三平台 CI（Claude · feat\/x，\d\d:\d\d）/, "a model's note is passed on as reference, not the person's word");
  const again = codex(root, { hook_event_name: "UserPromptSubmit", prompt: "再来一句" }, env).out;
  assert.doesNotMatch(again?.hookSpecificOutput?.additionalContext ?? "", /本项目其他会话/, "heard once");
  codex(root, { hook_event_name: "PostToolUse", tool_name: "apply_patch", tool_use_id: "p1", tool_input: { command: "*** Begin Patch\n*** Add File: src/codex-made.ts\n+x\n*** End Patch" }, tool_response: "Done" }, env);
  // The turn wrote a file and reported no work item: sent back once, its answer recorded when it ends.
  assert.equal(codex(root, { hook_event_name: "Stop", last_assistant_message: "接好了。", stop_hook_active: false }, env).out.decision, "block");
  codex(root, { hook_event_name: "Stop", last_assistant_message: "接好了。", stop_hook_active: true }, env);
  assert.deepEqual(log().map((e) => [e.t, e.turn ?? null, e.text ?? e.path ?? e.host]), [
    ["session", null, "codex"], ["prompt", 1, "接着做 Codex 接法"], ["prompt", 2, "再来一句"], ["file", 2, "src/codex-made.ts"], ["answer", 2, "接好了。"],
  ]);
});

test("the work loop through Codex's hooks: told at the start, the items beside a prompt, a turn that wrote and reported nothing sent back once, the board written", async () => {
  const { recordWork } = await import("../../dist/loop.js");
  const root = gitRepo();
  const env = data();
  const start = codex(root, { hook_event_name: "SessionStart", source: "startup" }, env).out.hookSpecificOutput.additionalContext;
  assert.match(start, /gemworks `note` tool/);
  assert.match(start, /feature 新功能: settle 需求 \(you\) \[reference 参照物, definition 定义存在哪, current 现状, scope 不做什么, acceptance 怎么验收\] → mockup 方案 \(you\) → build/);
  assert.match(start, /`answer` tool/);
  recordWork(root, "codex", "sess-1", { items: [{ title: "看板", flow: "feature", needs: "你看样稿" }] });
  const prompt = codex(root, { hook_event_name: "UserPromptSubmit", prompt: "接着做" }, env).out.hookSpecificOutput.additionalContext;
  assert.match(prompt, /\[gemworks\] work items on the way: #\S+ «看板» \(feature: at settle 需求, checklist unanswered: reference 参照物, definition 定义存在哪, current 现状, scope 不做什么, acceptance 怎么验收, needs 你看样稿\)/);
  assert.match(readFileSync(join(root, ".geml", "board.geml"), "utf8"), /看板/, "the board, written at the prompt");
  // The turn writes a file and reports no work item: sent back once with the reminder, then let end.
  codex(root, { hook_event_name: "PostToolUse", tool_name: "apply_patch", tool_use_id: "p1", tool_input: { command: "*** Begin Patch\n*** Add File: src/b.ts\n+x\n*** End Patch" }, tool_response: "Done" }, env);
  const back = codex(root, { hook_event_name: "Stop", last_assistant_message: "做好了。", stop_hook_active: false }, env);
  assert.deepEqual(back.out, { decision: "block", reason: (await import("../../dist/core/work.js")).WORK_REMINDER });
  assert.equal(codex(root, { hook_event_name: "Stop", last_assistant_message: "做好了。", stop_hook_active: true }, env).out, undefined, "once: the second stop ends the turn");
  // The next turn writes and reports its item: it ends at once.
  codex(root, { hook_event_name: "UserPromptSubmit", prompt: "再改一处" }, env);
  codex(root, { hook_event_name: "PostToolUse", tool_name: "Bash", tool_use_id: "b1", tool_input: { command: "ls" }, tool_response: "a" }, env);
  recordWork(root, "codex", "sess-1", { items: [{ title: "另一件", flow: "bugfix" }] });
  assert.equal(codex(root, { hook_event_name: "Stop", last_assistant_message: "改好了。", stop_hook_active: false }, env).out, undefined);
  // A turn that only talked is not sent back.
  codex(root, { hook_event_name: "UserPromptSubmit", prompt: "问一句" }, env);
  assert.equal(codex(root, { hook_event_name: "Stop", last_assistant_message: "答了。", stop_hook_active: false }, env).out, undefined);
});

test("a rule of the light flows refuses a call before it runs, with no workflow: a command, or a patch that writes a file it holds", async () => {
  const { HELD, ruledProject } = await import("../helpers/rules.mjs");
  const root = gitRepo();
  ruledProject(root, "sess-1", "Edit(dist/*)");
  const home = mkdtempSync(join(tmpdir(), "gemworks-codex-home-"));
  const env = { HOME: home, USERPROFILE: home };
  const patch = ["*** Begin Patch", "*** Update File: dist/a.js", "@@", "-a", "+b", "*** End Patch"].join("\n");
  const held = codex(root, { hook_event_name: "PreToolUse", tool_name: "apply_patch", tool_use_id: "c1", tool_input: { command: patch } }, env).out;
  assert.equal(held.hookSpecificOutput.permissionDecision, "deny");
  assert.match(held.hookSpecificOutput.permissionDecisionReason, HELD);
  assert.equal(codex(root, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "c2", tool_input: { command: "npm test" } }, env).out, undefined);
});

test("Codex's board: a client that draws MCP Apps gets the board's page and tools, opened from a tab in the thread; a call names the thread, whose project the hooks noted, and so does a turn that names no workspace; a connection that says nothing of drawing MCP Apps gets them too", async () => {
  const { answer } = await import("../../dist/mcp.js");
  const { BOARD_URI } = await import("../../dist/shell/board-web.js");
  const { recordWork } = await import("../../dist/loop.js");
  const root = project();
  // The thread's hooks note its project: the id Codex's page names is the hooks' session.
  codex(root, { hook_event_name: "SessionStart", source: "startup", session_id: "thread-1" }, data());
  assert.equal(JSON.parse(readFileSync(join(HOME, ".gemworks", "codex", "thread-1.json"), "utf8")).root, root);
  recordWork(root, "codex", "thread-1", { items: [{ title: "Codex 看板测试", flow: "feature" }] });
  const was = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  process.env.HOME = HOME;
  process.env.USERPROFILE = HOME;
  try {
    const o = { root: tmpdir(), host: "codex" };
    const ask = async (id, method, params = {}) => (await answer({ jsonrpc: "2.0", id, method, params }, o))?.result;
    const ui = { extensions: { "io.modelcontextprotocol/ui": { mimeTypes: ["text/html;profile=mcp-app"] } } };
    assert.ok((await ask(1, "initialize", { protocolVersion: "2025-06-18", capabilities: ui })).capabilities.resources, "it serves the page");
    const tools = (await ask(2, "tools/list")).tools;
    const panel = tools.find((t) => t.name === "panel");
    assert.deepEqual(panel?._meta, { ui: { resourceUri: BOARD_URI }, "openai/outputTemplate": BOARD_URI, "openai/ui": { entrypoints: [{ type: "thread" }] } }, "a tab inside each conversation, declared as the probe Codex showed was");
    assert.equal(panel?._meta?.["com.google.antigravity/ui"], undefined, "not Antigravity's");
    assert.ok(["board", "board_act", "rule"].every((n) => tools.some((t) => t.name === n)));
    const token = /var TOKEN = "([0-9a-f]+)"/.exec((await ask(3, "resources/read", { uri: BOARD_URI })).contents[0].text)?.[1];
    const board = async (id, thread) => (await ask(id, "tools/call", { name: "board", arguments: { columns: 60, rows: 40, token }, _meta: { threadId: thread } })).structuredContent;
    const words = (x) => JSON.stringify(x);
    assert.match(words(await board(4, "thread-1")), /Codex 看板测试/, "the thread's project");
    assert.doesNotMatch(words(await board(5, "thread-unseen")), /Codex 看板测试/, "a thread no hook has noted shows no project");
    // The model's own call in a turn that names no workspace: written to the project the hooks noted, not the server's folder.
    const reply = await ask(6, "tools/call", { name: "work", arguments: { items: [{ title: "模型报的", flow: "feature" }] }, _meta: { "x-codex-turn-metadata": { session_id: "thread-1", thread_id: "thread-1" } } });
    assert.match(reply.content[0].text, /模型报的/);
    assert.match(readFileSync(join(root, ".geml", "sessions", "codex-thread-1.geml"), "utf8"), /模型报的/);
    // A press is the person's: the model can read the page, token and all (Codex's read_mcp_resource), so a call Codex marks
    // as the model's is refused with the token too. Codex puts the call's id on every one, and the turn's metadata.
    const before = (await board(9, "thread-1")).tab;
    const other = before === "flow" ? "items" : "flow";
    const press = (id, name, _meta) => ask(id, "tools/call", { name, arguments: { columns: 60, rows: 40, token, action: { op: "open-board", tab: other } }, _meta: { threadId: "thread-1", ..._meta } });
    for (const [i, mark] of [{ callId: "call-1", "x-codex-turn-metadata": { session_id: "thread-1", thread_id: "thread-1" } }, { callId: "call-2" }, { "x-codex-turn-metadata": { session_id: "thread-1" } }].entries()) {
      for (const name of ["board", "board_act"]) {
        const refused = await press(10 + i, name, mark);
        assert.equal(refused.isError, true, `${name} with ${Object.keys(mark).join(" and ")}`);
        assert.match(refused.content[0].text, /only the person presses/);
        assert.equal(refused.structuredContent, undefined, "nothing of the board");
      }
    }
    assert.equal((await board(20, "thread-1")).tab, before, "the model's press changed nothing");
    assert.equal((await press(21, "board_act", { progressToken: 3, thread_id: "thread-1" })).structuredContent.tab, other, "the page's own press, as Codex sends it");
    assert.notEqual((await ask(22, "tools/call", { name: "panel", arguments: {}, _meta: { callId: "call-3", threadId: "thread-1" } })).isError, true, "the model still opens the board");
    // A connection that says nothing of drawing MCP Apps, as the desktop app's status listing (where it learns the
    // entry points) and the CLI open: the page and the tools all the same.
    assert.ok((await ask(7, "initialize", { protocolVersion: "2025-06-18", capabilities: {} })).capabilities.resources);
    assert.ok(["panel", "board", "board_act", "rule"].every((n) => tools.some((t) => t.name === n)) && (await ask(8, "tools/list")).tools.some((t) => t.name === "panel"));
  } finally {
    for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

test("Codex's board with no hook to note the thread: its project from the first line of Codex's own session file, found on the day its id was made or by looking through every day; a file of another thread, or none, names nothing", async () => {
  const { answer } = await import("../../dist/mcp.js");
  const { BOARD_URI } = await import("../../dist/shell/board-web.js");
  const { codexThreadRoot } = await import("../../dist/hosts/codex/threads.js");
  const { recordWork } = await import("../../dist/loop.js");
  const home = mkdtempSync(join(tmpdir(), "gemworks-codex-threads-"));
  const root = project();
  recordWork(root, "codex", "x", { items: [{ title: "会话文件里的项目", flow: "feature" }] });
  const two = (n) => String(n).padStart(2, "0");
  // A UUIDv7 id made at a known time, its file in that day's folder as Codex files it (by the local date).
  const v7 = (ms, tail) => { const hex = ms.toString(16).padStart(12, "0"); return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-7000-8000-${tail}`; };
  const meta = (tid, cwd) => `${JSON.stringify({ timestamp: "2026-12-21T07:30:00.000Z", type: "session_meta", payload: { id: tid, cwd, instructions: "x".repeat(200_000) } })}\n${JSON.stringify({ type: "turn" })}\n`;
  const file = (tid, ms) => {
    const at = new Date(ms);
    const day = join(home, ".codex", "sessions", String(at.getFullYear()), two(at.getMonth() + 1), two(at.getDate()));
    mkdirSync(day, { recursive: true });
    writeFileSync(join(day, `rollout-2026-12-21T15-30-00-${tid}.jsonl`), meta(tid, root));
  };
  const made = Date.UTC(2026, 11, 21, 7, 30);
  const id = v7(made, "000000000001");
  file(id, made);
  // An id that carries no time, and a file whose first line names another thread.
  const old = join(home, ".codex", "sessions", "2025", "01", "02");
  mkdirSync(old, { recursive: true });
  writeFileSync(join(old, "rollout-2025-01-02T10-00-00-thread-old-1.jsonl"), meta("thread-old-1", root));
  writeFileSync(join(old, "rollout-2025-01-02T11-00-00-thread-mixed-1.jsonl"), meta("thread-other", root));
  const o = { home, env: {} };
  assert.equal(codexThreadRoot(id, o), root, "on the day it was made, past a long first line");
  assert.equal(codexThreadRoot("thread-old-1", o), root, "by looking through the days");
  assert.equal(codexThreadRoot("thread-mixed-1", o), undefined, "a first line of another thread");
  assert.equal(codexThreadRoot("thread-none-1", o), undefined);
  assert.equal(codexThreadRoot("../../etc", o), undefined, "an id is never a path");
  assert.equal(codexThreadRoot(id, { home, env: { CODEX_HOME: join(home, "elsewhere") } }), root, "found once, kept");
  // Through the server, as Codex's page asks, for a thread no hook has noted.
  const made2 = Date.UTC(2026, 11, 20, 23, 59);
  const id2 = v7(made2, "000000000002");
  file(id2, made2);
  const was = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, CODEX_HOME: process.env.CODEX_HOME };
  process.env.HOME = home;
  process.env.USERPROFILE = home;
  delete process.env.CODEX_HOME;
  try {
    const srv = { root: tmpdir(), host: "codex" };
    const ask = async (n, method, params = {}) => (await answer({ jsonrpc: "2.0", id: n, method, params }, srv))?.result;
    await ask(1, "initialize", { protocolVersion: "2025-06-18", capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } } });
    const token = /var TOKEN = "([0-9a-f]+)"/.exec((await ask(2, "resources/read", { uri: BOARD_URI })).contents[0].text)?.[1];
    const board = (await ask(3, "tools/call", { name: "board", arguments: { columns: 60, rows: 40, token }, _meta: { threadId: id2 } })).structuredContent;
    assert.match(JSON.stringify(board), /会话文件里的项目/, "the project Codex's file names");
  } finally {
    for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

test("Codex opens with server/discover and is refused it, so it initializes, as the probe that showed a tab did; the board's tools whatever a request says of drawing MCP Apps", async () => {
  const { answer } = await import("../../dist/mcp.js");
  const o = { root: tmpdir(), host: "codex" };
  const reply = (id, method, params = {}) => answer({ jsonrpc: "2.0", id, method, params }, o);
  assert.equal((await reply(1, "server/discover")).error?.code, -32601, "refused: Codex falls back to initialize");
  const tagged = (caps) => ({ _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": caps } });
  const names = async (id, caps) => (await reply(id, "tools/list", tagged(caps))).result.tools.map((t) => t.name);
  const drawn = await names(2, { extensions: { "io.modelcontextprotocol/ui": { mimeTypes: ["text/html;profile=mcp-app"] } } });
  assert.ok(["panel", "board", "board_act", "rule"].every((n) => drawn.includes(n)), "a client that draws MCP Apps");
  assert.ok(["panel", "board", "board_act", "rule"].every((n) => drawn.includes(n)) && (await names(3, {})).includes("panel"), "one that says nothing of it");
});
