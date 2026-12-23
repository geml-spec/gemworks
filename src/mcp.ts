// `gemworks mcp`: the three model verbs (spec §8.5) and the work loop's tools
// (loop.ts: work, practice, propose, answer, ask, artifact) over stdio MCP, for
// hosts with no Gemworks shell of their own (Codex, Antigravity, Grok, …). JSON-RPC
// 2.0, one message per line: initialize, ping, tools/list, tools/call. Each
// call opens the workspace fresh, so the server shares a project with the CLI
// and any other host. A verb that changes the stage appends the new #current
// text to its result: these hosts have no other channel for it. Nothing on
// such a host shows Gemworks its tool calls, so `status` reads git and the
// file variables afresh before it answers; `tool` evidence is never observed
// here, the dictionary never asked, and no call refused: every stage text this
// server returns ends with a line saying so. What a host with hooks hears
// beside each prompt (the work items on the way, the step's practices, the
// other sessions' decisions) an MCP-only host reads here: `status` carries the
// work items and practices, and any result the decisions it has not read yet.
// A client of MCP 2026-07-28 (Antigravity) opens with `server/discover` and tags
// each request with its version: it is answered so, its results marked complete.
// Codex opens with it too, but is refused it: it then initializes, the one place its
// desktop app was seen to say it draws MCP Apps (2026-12-21).
// For Antigravity the server also offers the shared board as an MCP App (hosts/mcp-app.ts): a `ui://` page, the tool
// that opens it in the side pane, and the two its page asks.
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { RULE_TOOL } from "./core/growth.js";
import { HOST_TOOLS, NO_TOOLS } from "./core/host-tools.js";
import { FLOW_TOOLS } from "./core/verb-specs.js";
import { decisionsContext, NOTE_TOOL, noteReply, SESSIONS_PROMPT } from "./core/session-log.js";
import { callLoopTool, coachFlowsAt, isLoopTool, LOOP_TOOLS, loopContext, loopPrompt } from "./loop.js";
import { pageToolRefusal } from "./shell/board-web.js";
import { boardHasWork, openBoardOnce } from "./store/board.js";
import { decisionsFor, hostLabel, latestSessionOf, recordNote } from "./store/sessions.js";
import { activeOf, ANTIGRAVITY_HOST, conversationOf, stateDir as antigravityState } from "./hosts/antigravity/adapter.js";
import { ANTIGRAVITY_OPEN_META, CONVERSATION_META, paneOpened, serverStarted } from "./hosts/antigravity/panel.js";
import { BOARD_RESOURCE, BOARD_URI, boardCall, boardTools, isBoardTool, readBoardResource } from "./hosts/mcp-app.js";
import { activeOf as cursorActiveOf, CURSOR_HOST } from "./hosts/cursor/adapter.js";
import { QWEN_HOST } from "./hosts/qwen/adapter.js";
import { OPENCODE_HOST } from "./hosts/opencode/adapter.js";
import { DEVIN_HOST, mcpRootOf as devinRootOf } from "./hosts/devin/adapter.js";
import { TRAE_HOST } from "./hosts/trae/adapter.js";
import { KIRO_HOST } from "./hosts/kiro/adapter.js";
import { mcpRootOf as hookedMcpRootOf, sessionRootOf } from "./hosts/hooked.js";
import { codexThreadRoot } from "./hosts/codex/threads.js";
import { ghOncePerBranch } from "./host-git.js";
import { runVerb } from "./verbs.js";
import { openWorkspace } from "./workspace.js";

/** The package's folder: the bundle's parent (dist/gemworks.mjs), where its skills are. */
function packageRoot(): string {
  return fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");
}

/** The package's version, read when a client first asks: the bundle starts without a package.json beside it (the bundle test copies it alone). */
let version: string | undefined;
function packageVersion(): string {
  if (version !== undefined) return version;
  try {
    version = (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }).version;
  } catch {
    version = "unknown";
  }
  return version;
}
const PROTOCOLS: readonly string[] = ["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"];
/** The version a client that opens with `server/discover` speaks, and where each of its requests names it. */
const DISCOVERED = "2026-07-28";
const VERSION_META = "io.modelcontextprotocol/protocolVersion";
const SERVER_INFO_META = "io.modelcontextprotocol/serverInfo";

/** What one server keeps between calls: when its host last read the other sessions' decisions. */
export interface McpState { decisionsSeen: string | null }
export interface McpOptions { root: string; host: string; state?: McpState }

/** Antigravity's marks of this server: that it runs, and the conversations it has shown the board beside (hosts/antigravity/panel.ts). */
const marked = { started: false, panes: new Set<string>() };

/** Codex, by the name its adapter and records use. */
const CODEX_HOST = "codex";

/**
 * Where Codex's desktop app offers the board: a tab inside each conversation, opened by the person (OpenAI's MCP Apps
 * entry points), with the page also named the way OpenAI's apps name it, as the probe Codex showed did (2026-12-21).
 */
const CODEX_OPEN_META: Record<string, unknown> = { "openai/outputTemplate": BOARD_URI, "openai/ui": { entrypoints: [{ type: "thread" }] } };


/** The hosts whose hooks say beside each prompt what an MCP-only host reads in this server's results. */
const HOOKED: ReadonlySet<string> = new Set(["codex", ANTIGRAVITY_HOST, CURSOR_HOST, QWEN_HOST, OPENCODE_HOST, DEVIN_HOST, TRAE_HOST, KIRO_HOST]);
type Reply = Record<string, unknown>;

const result = (id: unknown, value: unknown): Reply => ({ jsonrpc: "2.0", id, result: value });
const failure = (id: unknown, code: number, message: string): Reply => ({ jsonrpc: "2.0", id, error: { code, message } });
const text = (id: unknown, body: string, isError: boolean): Reply => result(id, { content: [{ type: "text", text: body }], ...(isError ? { isError: true } : {}) });

/** Closes every stage text this server returns: this host shows Gemworks no tool calls, so the tools a stage lists are advice, and `tool` evidence is never written here. */
const NO_ENFORCEMENT_NOTE = "(this host shows Gemworks no tool calls: nothing is refused here, and a variable whose source is a tool is never written — tell the person what you ran, so they can tick a variable the guard accepts)";
const withNote = (stage: string): string => `${stage}\n\n${NO_ENFORCEMENT_NOTE}`;

/**
 * What Codex says of a call in `_meta["x-codex-turn-metadata"]`: its session,
 * and its project — the one workspace it names, of several the first holding
 * a `.geml/`, else the first. Codex starts a plugin's server in the plugin's
 * directory and fills in no `${PLUGIN_ROOT}` in its arguments, so the call is
 * the only place that names the project.
 */
function codexTurnOf(params: Record<string, unknown> | undefined): { root?: string; session?: string } {
  const meta = params?.["_meta"] as Record<string, unknown> | undefined;
  const turn = meta?.["x-codex-turn-metadata"];
  if (turn === null || typeof turn !== "object" || Array.isArray(turn)) return {};
  const t = turn as Record<string, unknown>;
  const spaces = t["workspaces"] !== null && typeof t["workspaces"] === "object" && !Array.isArray(t["workspaces"]) ? Object.keys(t["workspaces"] as object).filter(isAbsolute) : [];
  const root = spaces.find((p) => existsSync(join(p, ".geml"))) ?? spaces[0];
  const session = typeof t["session_id"] === "string" && t["session_id"] !== "" ? t["session_id"] : undefined;
  return { ...(root !== undefined ? { root } : {}), ...(session !== undefined ? { session } : {}) };
}

/**
 * Whether Codex's model made this call: Codex puts the call's id on every one, and the turn's metadata. A page's call
 * goes to the server past the model's turn and has neither, whether or not the person has trusted the plugin's hooks.
 */
const byCodexModel = (meta: Record<string, unknown> | undefined): boolean => meta?.["callId"] !== undefined || meta?.["x-codex-turn-metadata"] !== undefined;

/**
 * One parsed message in; the reply, or undefined for a notification. A request that names a version of its own
 * (2026-07-28) is answered as that version answers: its result marked complete, the server named beside it.
 */
export async function answer(msg: unknown, o: McpOptions): Promise<Reply | undefined> {
  const r = await reply(msg, o);
  const meta = (msg as { params?: { _meta?: Record<string, unknown> } } | null)?.params?._meta;
  if (r === undefined || typeof meta?.[VERSION_META] !== "string" || !("result" in r)) return r;
  const value = r["result"] as Record<string, unknown>;
  const own = value["_meta"] !== null && typeof value["_meta"] === "object" ? (value["_meta"] as Record<string, unknown>) : {};
  return { ...r, result: { resultType: "complete", ...value, _meta: { ...own, [SERVER_INFO_META]: { name: "gemworks", version: packageVersion() } } } };
}

/** What the server says to one message, before the version it was asked in shapes it. */
async function reply(msg: unknown, o: McpOptions): Promise<Reply | undefined> {
  const m = msg as { id?: unknown; method?: unknown; params?: Record<string, unknown> } | null;
  const id = m?.id ?? null;
  const method = m?.method;
  if (typeof method !== "string") return failure(id, -32600, "invalid request: `method` is required");
  if (method.startsWith("notifications/")) return undefined;
  // The board's page and tools: Antigravity's and Codex's, the two hosts that name the conversation a page sits in.
  // Codex's on every connection: its desktop app learns a plugin's entry points from connections that say nothing of
  // drawing MCP Apps (mcpServerStatus/list, 2026-12-21), and a client that cannot draw the page just never opens it.
  const panel = o.host === ANTIGRAVITY_HOST || o.host === CODEX_HOST;
  if (o.host === ANTIGRAVITY_HOST && !marked.started && (method === "initialize" || method === "server/discover")) { marked.started = true; serverStarted(antigravityState()); }
  const capabilities = { tools: {}, ...(panel ? { resources: {} } : {}) };
  /** What the model is told once: the shared record, and the loop's tools with the flows' steps. */
  const instructionsOf = (): string => { try { return [SESSIONS_PROMPT, ...loopPrompt(coachFlowsAt(o.root))].join("\n\n"); } catch { return SESSIONS_PROMPT; } };
  if (method === "server/discover" && o.host === CODEX_HOST) return failure(id, -32601, "method not found: server/discover");
  if (method === "server/discover") return result(id, { supportedVersions: [DISCOVERED], capabilities, serverInfo: { name: "gemworks", version: packageVersion() }, instructions: instructionsOf(), ttlMs: 60_000, cacheScope: "public" });
  if (method === "initialize") {
    const asked = m?.params?.["protocolVersion"];
    const version = typeof asked === "string" && PROTOCOLS.includes(asked) ? asked : PROTOCOLS[PROTOCOLS.length - 1];
    const instructions = instructionsOf();
    // A host with no hooks starts its server with its session: the GEML board opens then, when it has work on it.
    if (!HOOKED.has(o.host) && boardHasWork(o.root)) openBoardOnce(o.root, latestSessionOf(o.root, o.host) ?? `mcp-${process.pid}`);
    return result(id, { protocolVersion: version, capabilities, serverInfo: { name: "gemworks", version: packageVersion() }, instructions });
  }
  if (method === "ping") return result(id, {});
  if (method === "tools/list") return result(id, { tools: [...FLOW_TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })), { name: NOTE_TOOL.name, description: NOTE_TOOL.description, inputSchema: NOTE_TOOL.inputSchema }, ...LOOP_TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })), ...(panel ? boardTools(o.host === ANTIGRAVITY_HOST ? ANTIGRAVITY_OPEN_META : CODEX_OPEN_META) : [])] });
  if (panel && method === "resources/list") return result(id, { resources: [BOARD_RESOURCE] });
  if (panel && method === "resources/templates/list") return result(id, { resourceTemplates: [] });
  if (panel && method === "resources/read") { const page = readBoardResource(m?.params?.["uri"]); return page !== undefined ? result(id, page) : failure(id, -32002, `resource not found: ${String(m?.params?.["uri"])}`); }
  if (method !== "tools/call") return failure(id, -32601, `method not found: ${method}`);
  const name = m?.params?.["name"];
  // The note: the session the call names (Codex), else this host's session that asked last (a host with hooks names it in the record), else one of the server's own.
  // Antigravity, Cursor and Codex start the server outside the project: Antigravity's and Cursor's is the one their hooks last saw, Codex's the one the call names.
  // Devin, TRAE and Kiro start it where their docs do not say: the project the hooks last saw, when the server's own folder has no `.geml/`.
  const hooked = o.host === DEVIN_HOST ? devinRootOf(o.root) : o.host === TRAE_HOST || o.host === KIRO_HOST ? hookedMcpRootOf(o.host, o.root) : undefined;
  // Antigravity names the conversation on each call: its project, else the one its hooks saw last.
  // Codex names its thread, the same id as its hooks' session.
  const meta = m?.params?.["_meta"] as Record<string, unknown> | undefined;
  const cid = o.host === ANTIGRAVITY_HOST ? meta?.[CONVERSATION_META] : o.host === CODEX_HOST ? (meta?.["threadId"] ?? meta?.["thread_id"]) : undefined;
  const active = o.host === ANTIGRAVITY_HOST ? (typeof cid === "string" ? conversationOf(cid) : undefined) ?? activeOf() : o.host === CURSOR_HOST ? cursorActiveOf() : hooked !== undefined ? { conversationId: hooked.session, root: hooked.root } : undefined;
  const codex = codexTurnOf(m?.params);
  // A Codex turn that names no workspace: the project its hooks noted for the session, else the folder Codex's own
  // session file names (the hooks are skipped until the person trusts them).
  const noted = o.host === CODEX_HOST && codex.root === undefined && codex.session !== undefined ? sessionRootOf(CODEX_HOST, codex.session) ?? codexThreadRoot(codex.session) : undefined;
  const root = active?.root ?? codex.root ?? noted ?? o.root;
  const sessionOf = (): string => active?.conversationId ?? codex.session ?? latestSessionOf(root, o.host) ?? `mcp-${process.pid}`;
  const state = o.state ?? { decisionsSeen: null };
  /** A result with the other sessions' decisions this host has not read yet after it, on a host with no hooks to say them. */
  const withNews = (body: string, isError: boolean): Reply => {
    if (HOOKED.has(o.host)) return text(id, body, isError);
    let news = "";
    try {
      const now = new Date().toISOString();
      const fresh = decisionsFor(root, sessionOf(), state.decisionsSeen, now);
      state.decisionsSeen = now;
      if (fresh.length > 0) news = decisionsContext(fresh, (d) => `${hostLabel(d.host)}${d.branch !== undefined ? ` · ${d.branch}` : ""}，${new Date(d.at).toTimeString().slice(0, 5)}`);
    } catch { /* read at the next call */ }
    return text(id, news !== "" ? `${body}\n\n${news}` : body, isError);
  };
  /** The work items on the way and this session's step's practices: what `status` carries on every host. */
  const loopLines = (): string => { try { return loopContext(root, sessionOf()).join("\n"); } catch { return ""; } };
  if (panel && isBoardTool(name)) {
    // Only the person presses: the model can read the page, its token too, so the token alone does not tell them apart.
    const refused = o.host === CODEX_HOST && byCodexModel(meta) ? pageToolRefusal(name) : undefined;
    if (refused !== undefined) return text(id, refused, true);
    // The board beside the conversation the call names, and no other: one no hook has named yet has no project to show (a
    // press there would act on another project), so the board says it waits for the first message.
    // Opened or read there: the hooks ask the model for it no more while this server runs.
    if (o.host === ANTIGRAVITY_HOST && typeof cid === "string" && cid !== "" && name !== RULE_TOOL.name && !marked.panes.has(cid)) { marked.panes.add(cid); paneOpened(antigravityState(), cid); }
    const codexRoot = o.host === CODEX_HOST && typeof cid === "string" ? sessionRootOf(CODEX_HOST, cid) ?? codexThreadRoot(cid) : undefined;
    const shown = typeof cid !== "string" ? undefined : o.host === ANTIGRAVITY_HOST ? conversationOf(cid) : codexRoot !== undefined ? { conversationId: cid, root: codexRoot } : undefined;
    const place = shown !== undefined ? { host: o.host, session: shown.conversationId, root: shown.root, pluginRoot: packageRoot(), version: packageVersion() } : undefined;
    try {
      return result(id, await boardCall(String(name), m?.params?.["arguments"], place, packageVersion()));
    } catch (e) {
      return text(id, `gemworks: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  }
  if (name === NOTE_TOOL.name) {
    try {
      const note = recordNote(root, o.host, sessionOf(), m?.params?.["arguments"]);
      const n = note.decided.length;
      // The GEML board says it now: opened the first time this session records something.
      if (n > 0) openBoardOnce(root, sessionOf());
      return withNews(noteReply(note), n === 0);
    } catch (e) {
      return text(id, `gemworks: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  }
  if (typeof name === "string" && isLoopTool(name)) {
    const given = m?.params?.["arguments"];
    const args = given !== null && typeof given === "object" && !Array.isArray(given) ? (given as Record<string, unknown>) : {};
    const r = await callLoopTool(root, o.host, sessionOf(), name, args);
    if (r?.ok === true) openBoardOnce(root, sessionOf());
    return r === undefined ? failure(id, -32602, `unknown tool: ${name}`) : withNews(r.text, !r.ok);
  }
  const spec = FLOW_TOOLS.find((t) => t.name === name);
  if (spec === undefined) return failure(id, -32602, `unknown tool: ${String(name)}`);
  const raw = m?.params?.["arguments"];
  const args = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  try {
    // A host name is looked up as a key of its own, never as a property every object has (`constructor`).
    const opened = openWorkspace({ root, tools: Object.hasOwn(HOST_TOOLS, o.host) ? HOST_TOOLS[o.host]! : NO_TOOLS, gh: ghOncePerBranch() });
    if (!opened.ok) {
      // No workflow: `status` still reads the work loop, which needs none.
      const loop = spec.name === "status" ? loopLines() : "";
      return loop !== "" ? withNews(`gemworks: ${opened.reason}\n\n${loop}`, false) : text(id, `gemworks: ${opened.reason}`, true);
    }
    // The one moment an MCP-only host lets Gemworks look: a merged PR or a file written since the last call may move the stage now; `status` then reports the stage it moved to.
    if (spec.name === "status") opened.ws.refresh({ reread: false });
    const a = runVerb(opened.ws, spec.name, args);
    if (spec.name === "status") { const loop = loopLines(); return withNews(withNote(loop !== "" ? `${a.text}\n\n${loop}` : a.text), !a.ok); }
    return withNews(a.context !== undefined ? `${a.text}\n\n${withNote(a.context)}` : a.text, !a.ok);
  } catch (e) {
    // A journal that cannot be read, a lock held past its timeout, a verb that kept conflicting: one line, never a crash.
    const message = e instanceof Error ? e.message : String(e);
    return text(id, message.startsWith("gemworks:") ? message : `gemworks: ${message}`, true);
  }
}

/** Serve stdin to stdout, one message at a time and in order; resolves when stdin closes and every answer is out. */
export function serveMcp(o: McpOptions): Promise<void> {
  const rl = createInterface({ input: process.stdin });
  const served: McpOptions = { ...o, state: o.state ?? { decisionsSeen: null } };
  let chain: Promise<void> = Promise.resolve();
  rl.on("line", (line) => {
    chain = chain.then(async () => {
      const t = line.trim();
      if (t === "") return;
      let msg: unknown;
      try {
        msg = JSON.parse(t);
      } catch {
        process.stdout.write(`${JSON.stringify(failure(null, -32700, "parse error"))}\n`);
        return;
      }
      const reply = await answer(msg, served);
      if (reply !== undefined) process.stdout.write(`${JSON.stringify(reply)}\n`);
    });
  });
  return new Promise((resolveDone) => {
    rl.on("close", () => {
      void chain.then(() => resolveDone());
    });
  });
}
