import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { OWN_PROCESS_OPS, PROTOCOL_VERSION, decodeRequest, decodeResponse, encodeRequest, encodeServed, servedAnswer, servedRequest, unreadableText } from "../../dist/shell/protocol.js";

test("requests: one JSON line; the CLI refuses what it cannot run", () => {
  const req = { v: 1, root: "/r", op: "before", tool: "Bash", callId: "c1", input: { command: "ls" }, cwd: "/r/sub" };
  assert.equal(encodeRequest(req), `${JSON.stringify(req)}\n`);
  assert.deepEqual(decodeRequest(encodeRequest(req)), req);
  assert.deepEqual(decodeRequest("nope"), { error: "the request is not JSON" });
  assert.deepEqual(decodeRequest('{"v":2,"root":"/r","op":"status"}'), { error: "protocol version 2; this CLI speaks 1" });
  assert.deepEqual(decodeRequest('{"v":1,"op":"status"}'), { error: "root is required" });
  assert.deepEqual(decodeRequest('{"v":1,"root":"/r","op":"nope"}'), { error: "unknown op nope" });
  assert.deepEqual(decodeRequest('{"v":1,"root":"/r","op":"before","tool":"Bash"}'), { error: "op before: missing or mistyped fields" });
  assert.deepEqual(decodeRequest('{"v":1,"root":"/r","op":"verb","name":"rm","args":{}}'), { error: "op verb: missing or mistyped fields" });
});

test("before and after carry the directory the call starts in; one that has none starts at the root", () => {
  const before = { v: 1, root: "/r", op: "before", tool: "Bash", callId: "c1", input: { command: "ls" }, cwd: "/r/.claude/worktrees/w" };
  assert.deepEqual(decodeRequest(encodeRequest(before)), before);
  const after = { v: 1, root: "/r", op: "after", tool: "Bash", callId: "c1", input: { command: "ls" }, isError: false, exitCode: 0, gitOperation: false, cwd: "/r/sub" };
  assert.deepEqual(decodeRequest(encodeRequest(after)), after);
  const { cwd: _b, ...bare } = before;
  assert.deepEqual(decodeRequest(JSON.stringify(bare)), { ...bare, cwd: "/r" });
  const { cwd: _a, ...plain } = after;
  assert.deepEqual(decodeRequest(JSON.stringify(plain)), { ...plain, cwd: "/r" });
  assert.equal(decodeRequest(JSON.stringify({ v: 1, root: "/r", op: "status" })).cwd, undefined, "only a tool call starts somewhere");
  for (const cwd of [42, "", null]) {
    assert.deepEqual(decodeRequest(JSON.stringify({ ...before, cwd })), { error: "op before: missing or mistyped fields" }, JSON.stringify(cwd));
    assert.deepEqual(decodeRequest(JSON.stringify({ ...after, cwd })), { error: "op after: missing or mistyped fields" }, JSON.stringify(cwd));
  }
});

test("answers: the last line that parses as this protocol's version", () => {
  const ok = { v: PROTOCOL_VERSION, ok: true, shell: { status: null, policy: null, contextKey: null } };
  assert.deepEqual(decodeResponse(`noise\n${JSON.stringify(ok)}\n`), ok);
  assert.equal(decodeResponse('{"v":9,"ok":true}\n'), undefined);
  assert.equal(decodeResponse(""), undefined);
});

test("an answer that did not parse: stderr's error line, and the build to run when a module is missing", () => {
  const missing = "node:internal/modules/cjs/loader:1479\n  throw err;\n  ^\n\nError: Cannot find module '/plugin/dist/gemworks.mjs'\n    at Module._resolveFilename (node:internal/modules/cjs/loader:1476:15)\n";
  assert.equal(unreadableText(1, missing, "/plugin"),
    "gemworks：桥接没有构建 — 在 /plugin 运行 npm run build（Error: Cannot find module '/plugin/dist/gemworks.mjs'）");
  assert.equal(unreadableText(1, "Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@geml/geml' imported from /plugin/dist/gemworks.mjs\n", "/plugin"),
    "gemworks：桥接没有构建 — 在 /plugin 运行 npm run build（Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@geml/geml' imported from /plugin/dist/gemworks.mjs）");
  assert.equal(unreadableText(1, "file:///plugin/dist/gemworks.mjs:3\n    at x\nTypeError: x is not a function\n", "/plugin"),
    "gemworks：桥接的应答无法解析（退出码 1：TypeError: x is not a function）");
  assert.equal(unreadableText(134, "Aborted\n", "/plugin"), "gemworks：桥接的应答无法解析（退出码 134：Aborted）", "no error line: the first line");
  assert.equal(unreadableText(0, "", "/plugin"), "gemworks：桥接的应答无法解析（退出码 0）");
});

test("every op the hooks module may send is one the CLI runs: none is refused as unknown", () => {
  const src = readFileSync(fileURLToPath(new URL("../../src/shell/protocol.ts", import.meta.url)), "utf8").replace(/\r\n/g, "\n");
  const union = src.slice(src.indexOf("export type BridgeOp"), src.indexOf(";\n\n", src.indexOf("export type BridgeOp")));
  const ops = [...union.matchAll(/op: "([\w-]+)"/g)].map((m) => m[1]);
  assert.ok(ops.includes("attention") && ops.length > 15, `read the union: ${ops.join(", ")}`);
  for (const op of ops) assert.notEqual(decodeRequest(JSON.stringify({ v: 1, root: "/r", op })).error, `unknown op ${op}`, op);
});

test("the held bridge's lines: the request with its seq, the answer carrying it back; any other line is no answer", () => {
  const req = { v: 1, root: "/r", op: "status" };
  const line = encodeServed(req, 7);
  assert.ok(line.endsWith("\n") && !line.slice(0, -1).includes("\n"), "one line");
  assert.deepEqual(servedRequest(line.trim()), { text: JSON.stringify(req), seq: 7 });
  assert.deepEqual(servedRequest("not json"), { text: "not json" });
  assert.deepEqual(servedRequest(JSON.stringify(req)), { text: JSON.stringify(req) }, "no seq: the line as it is");
  assert.deepEqual(servedRequest(JSON.stringify({ ...req, seq: 1.5 })), { text: JSON.stringify({ ...req, seq: 1.5 }) }, "a seq that is no integer is none");
  const answer = { v: 1, ok: true, shell: { status: null } };
  assert.deepEqual(servedAnswer(JSON.stringify({ ...answer, seq: 7 }), 7), answer);
  assert.equal(servedAnswer(JSON.stringify({ ...answer, seq: 6 }), 7), undefined, "an earlier request's answer");
  assert.equal(servedAnswer(JSON.stringify(answer), 7), undefined, "no seq");
  assert.equal(servedAnswer(JSON.stringify({ v: 2, ok: true, seq: 7 }), 7), undefined, "another protocol");
  assert.equal(servedAnswer("(node:12) ExperimentalWarning", 7), undefined, "a log line");
  assert.deepEqual([...OWN_PROCESS_OPS].sort(), ["attention", "backfill-list"], "the slow ones start a process of their own");
});
