// `gemworks antigravity <Event>`: Gemworks's adapter for the Antigravity editor's
// agent (its hooks: the plugin's `hooks.json`, or `~/.gemini/config/hooks.json`
// put there by `gemworks antigravity install`). Antigravity runs one command per
// event — the event's name is the argument, its JSON on stdin: `conversationId`,
// `rootConversationId` (in a subagent, the conversation it works for),
// `workspacePaths`, `transcriptPath`, and per event `toolCall` { name, args }
// (PreToolUse, PostToolUse, with `result` and `error` after), `fullyIdle` and
// `continuationActive` (Stop). The hooks run in Antigravity's config directory,
// so the project is the first workspace path. The prompt and the answer are not
// in the event: they are read from the conversation's transcript (one JSON step
// a line: a `USER_INPUT` step holding `<USER_REQUEST>…</USER_REQUEST>`, the
// model's `PLANNER_RESPONSE` steps).
//
// What each event does is what the other hosts with hooks do (hosts/hooked.ts):
// this file only reads Antigravity's shape and writes the answer back in it. The
// session opens a log, and the model is told the work loop's tools, the note tool
// and the stage text (a system message); each prompt is a turn, the stage text
// when it changed, the other sessions' decisions not yet read, the work items on
// the way and the step's practices beside it (a transient message). Before a
// call: a rule of the project, a use the workflow closes here, or a verb only a
// person may run is refused with why (`deny`); a command that pushes, publishes
// or sends somewhere is put to the person in Antigravity's own confirmation every
// time (`force_ask`), unless they let it through for good on the tool page; an
// MCP call's default parameters are filled in. Every answer before a call names
// its decision: Antigravity refuses a call whose plugin hook answers without one.
// After a call: a file written and a commit made go into the project's shared
// session record, and what `after` says comes back to the model under the call's
// result. The turn's end: the answer and the board are written, or a turn that
// changed things and reported no work item goes on once with the reminder. A
// subagent's calls are its conversation's: refused and recorded as that
// conversation's, and its own start, prompts and end pass unseen.
//
// The MCP server, which Antigravity starts outside the project, learns a call's
// project from the conversation the call names, whose project the hooks keep,
// else from a pointer to the conversation they saw last. Nothing here ends a
// turn or holds a call on its own failure: whatever fails, a call before it is
// let through and the hook exits 0.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { allowedOutward, outwardOf, outwardQuestion } from "../../core/outward.js";
import { boardLang } from "../../store/board.js";
import { outwardAllowed } from "../../store/dictionary.js";
import { recordPrompt } from "../../store/sessions.js";
import { wordsFor } from "../../shell/text.js";
import { hostStateDir, runHooked, type HookedAnswer, type HookedEvent, type HostTools } from "../hooked.js";
import { OPEN_PROMPT, paneToOpen } from "./panel.js";

export const ANTIGRAVITY_HOST = "antigravity";

/** Where the adapter keeps a conversation's state and the pointer to the active one. */
export function stateDir(home: string = homedir()): string {
  return hostStateDir(ANTIGRAVITY_HOST, home);
}

/**
 * What the adapter keeps of a conversation beside what hosts/hooked.ts keeps in the same file: the last prompt's step
 * in its transcript, and `root` its project, which the MCP server finds it by from the conversation a call names.
 */
interface ConversationState { lastPromptStep: number; root?: string }

/** Where a conversation's state is kept: the file hosts/hooked.ts keeps its session state in. */
const conversationFile = (cid: string, home: string): string => join(stateDir(home), `${cid.replace(/[^A-Za-z0-9._-]/g, "_")}.json`);

function readJson<T>(file: string, fallback: T): T {
  try { return { ...fallback, ...(JSON.parse(readFileSync(file, "utf8")) as Partial<T>) }; } catch { return fallback; }
}

/** This adapter's part of a conversation's state changed, the rest of the file (hosts/hooked.ts's part) kept as it is now. */
function saveConversation(file: string, change: Partial<ConversationState>): void {
  try {
    const now = readJson<Record<string, unknown>>(file, {});
    mkdirSync(resolve(file, ".."), { recursive: true });
    writeFileSync(file, JSON.stringify({ ...now, ...change }), "utf8");
  } catch { /* kept another time */ }
}

/** The conversation the hooks last saw and its project: what the MCP server, started outside any project, writes for. */
export interface Active { conversationId: string; root: string; at: string }

/** The pointer hosts/hooked.ts writes (`session`), or the one this adapter wrote before it used that (`conversationId`). */
export function activeOf(home: string = homedir()): Active | undefined {
  const a = readJson<{ conversationId?: unknown; session?: unknown; root?: unknown; at?: unknown }>(join(stateDir(home), "active.json"), {});
  const id = typeof a.session === "string" ? a.session : typeof a.conversationId === "string" ? a.conversationId : undefined;
  return id !== undefined && typeof a.root === "string" ? { conversationId: id, root: a.root, at: typeof a.at === "string" ? a.at : "" } : undefined;
}

/**
 * A conversation and its project, by the id Antigravity puts on each call (`_meta["antigravity.google/conversation_id"]`):
 * the project its hooks saw, else undefined (no hook of it has run since this was kept).
 */
export function conversationOf(cid: string, home: string = homedir()): Active | undefined {
  if (cid === "") return undefined;
  const s = readJson<Partial<ConversationState>>(conversationFile(cid, home), {});
  if (typeof s.root === "string") return { conversationId: cid, root: s.root, at: "" };
  const a = activeOf(home);
  return a?.conversationId === cid ? a : undefined;
}

/** A transcript step as Antigravity writes it. */
interface Step { step_index?: number; type?: string; source?: string; content?: string; tool_calls?: unknown[] }

function stepsOf(path: string | undefined): Step[] {
  if (path === undefined) return [];
  let text: string;
  try { text = readFileSync(path, "utf8"); } catch { return []; }
  const out: Step[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "") continue;
    try { out.push(JSON.parse(line) as Step); } catch { /* a line being written */ }
  }
  return out;
}

/** What the person asked in a `USER_INPUT` step: the text of its `<USER_REQUEST>`, else the whole content. */
export function requestOf(content: string): string {
  const m = /<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/.exec(content);
  return (m?.[1] ?? content).trim();
}

/** The person's prompts after a step, in order, with their step's index. */
export function promptsAfter(steps: readonly Step[], after: number): { step: number; text: string }[] {
  return steps.filter((s) => s.type === "USER_INPUT" && (s.source === undefined || s.source === "USER_EXPLICIT") && typeof s.step_index === "number" && s.step_index > after && typeof s.content === "string")
    .map((s) => ({ step: s.step_index as number, text: requestOf(s.content as string) }))
    .filter((p) => p.text !== "");
}

/** The turn's answer: the last model response with words since the last prompt. */
export function answerOf(steps: readonly Step[]): string {
  let lastInput = -1;
  steps.forEach((s, i) => { if (s.type === "USER_INPUT") lastInput = i; });
  for (let i = steps.length - 1; i > lastInput; i--) {
    const s = steps[i] as Step;
    if (s.type === "PLANNER_RESPONSE" && typeof s.content === "string" && s.content.trim() !== "") return s.content;
  }
  return "";
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Antigravity's shell tool; it takes its command line in `CommandLine`. */
export const SHELL = "run_command";
/** The tools that write a file, and the Claude Code tool each is taken as; each names its file in `TargetFile`. */
const WRITERS: Readonly<Record<string, string>> = { write_to_file: "Write", replace_file_content: "Edit", multi_replace_file_content: "Edit" };
/** The other built-in tools a dictionary may name by Claude Code's name. */
const READERS: Readonly<Record<string, string>> = { read_file: "Read", view_file: "Read", list_dir: "LS", grep_search: "Grep", find_by_name: "Glob", search_web: "WebSearch", read_url_content: "WebFetch" };
/** The tool Antigravity calls every MCP tool through, naming the server and the tool in its arguments. */
const MCP_CALL = "call_mcp_tool";

/** An MCP tool's own name: `mcp__<server>__<tool>`, or bare. */
const bareTool = (tool: string): string => {
  const m = /^mcp__.+?__(.+)$/.exec(tool);
  return m !== null ? (m[1] as string) : tool;
};

/**
 * An MCP call as Claude Code names it, `mcp__<server>__<tool>` with the tool's own arguments as its input; undefined
 * when the call does not say both. Gemworks's own server goes by its own name, under whichever name Antigravity gives
 * it (a plugin's server is `<plugin>_<server>`), so none of its tools counts as acting beyond this machine.
 */
export function mcpCallOf(args: Readonly<Record<string, unknown>>): { tool: string; input: Record<string, unknown> } | undefined {
  const server = args["ServerName"];
  const tool = args["ToolName"];
  if (typeof server !== "string" || server === "" || typeof tool !== "string" || tool === "") return undefined;
  const name = /^(?:gemworks_)?gemworks$/.test(server) ? "gemworks" : server;
  return { tool: `mcp__${name}__${tool}`, input: isRecord(args["Arguments"]) ? { ...args["Arguments"] } : {} };
}

/** The board page's tools (hosts/mcp-app.ts), as a call names them: never the model's. */
const PAGE_TOOLS: ReadonlySet<string> = new Set(["mcp__gemworks__board", "mcp__gemworks__board_act"]);

/** A call's file, where a tool names one. */
function fileOf(input: Readonly<Record<string, unknown>>): string | undefined {
  for (const k of ["TargetFile", "AbsolutePath", "Path"]) if (typeof input[k] === "string" && input[k] !== "") return input[k] as string;
  return undefined;
}

/** Antigravity's tools as the gate, the dictionary and the record read them: Claude Code's names, its argument names. */
export const ANTIGRAVITY_TOOLS: HostTools = {
  shell: SHELL,
  callOf: (tool, input) => {
    if (tool === SHELL) return { tool: "Bash", input: { ...input, ...(typeof input["CommandLine"] === "string" ? { command: input["CommandLine"] } : {}) } };
    const path = fileOf(input);
    const as = WRITERS[tool] ?? READERS[tool];
    if (as !== undefined) return { tool: as, input: { ...input, ...(path !== undefined ? { file_path: path } : {}) } };
    return { tool, input: { ...input } };
  },
  writes: (tool, input) => { const p = WRITERS[tool] !== undefined ? fileOf(input) : undefined; return p === undefined ? [] : [p]; },
  // The shell tool reports `Command exited with code N.` before the command's output.
  exitCodeOf: (response) => {
    const m = typeof response === "string" ? /Command exited with code (-?\d+)/.exec(response) : null;
    return m !== null ? Number(m[1]) : null;
  },
  bareTool,
};

/**
 * Why a call that acts beyond this machine (a push, a publish, a message sent; an MCP tool that writes there) is put to
 * the person, in the words Claude Code asks it with; undefined when it acts nowhere else or each of its keys was let
 * through for good on the tool page. `tool` and `input` as Claude Code names them.
 */
export function outwardAsk(root: string, tool: string, input: Readonly<Record<string, unknown>>): string | undefined {
  try {
    const found = outwardOf(tool, input, ["Bash"]);
    if (found.length === 0) return undefined;
    const allowed = outwardAllowed(root);
    const left = found.filter((o) => !allowedOutward(allowed, o));
    if (left.length === 0) return undefined;
    const shown = typeof input["command"] === "string" ? (input["command"] as string) : tool.split("__").slice(1).join(" · ");
    return outwardQuestion(left, shown, wordsFor(boardLang())).question;
  } catch {
    return undefined;
  }
}

export interface AntigravityRun { stdout: string }
export interface AntigravityOptions { platform?: string }

const NOTHING: AntigravityRun = { stdout: "" };
const say = (o: unknown): AntigravityRun => ({ stdout: `${JSON.stringify(o)}\n` });
/** What lets a call through: every answer before a call names its decision. */
const ALLOW = { decision: "allow" } as const;

/** One Antigravity hook event in, its answer out; a call before it is let through whatever fails. */
export async function runAntigravity(event: string, text: string, home: string = homedir(), now: string = new Date().toISOString(), o: AntigravityOptions = {}): Promise<AntigravityRun> {
  const quiet = event === "PreToolUse" ? say(ALLOW) : NOTHING;
  try {
    return await runEvent(event, text, home, now, o, quiet);
  } catch {
    return quiet;
  }
}

async function runEvent(event: string, text: string, home: string, now: string, o: AntigravityOptions, quiet: AntigravityRun): Promise<AntigravityRun> {
  let ev: Record<string, unknown>;
  try { const v: unknown = JSON.parse(text); if (!isRecord(v)) return quiet; ev = v; } catch { return quiet; }
  const cid = typeof ev["conversationId"] === "string" && ev["conversationId"] !== "" ? ev["conversationId"] : undefined;
  const paths = Array.isArray(ev["workspacePaths"]) ? ev["workspacePaths"].filter((p): p is string => typeof p === "string") : [];
  if (cid === undefined || paths[0] === undefined) return quiet;
  const root = resolve(paths[0]);
  // A subagent works for the conversation that started it: its calls are refused and recorded as that one's.
  const top = typeof ev["rootConversationId"] === "string" && ev["rootConversationId"] !== "" ? ev["rootConversationId"] : cid;
  const sub = top !== cid;
  const transcript = typeof ev["transcriptPath"] === "string" ? ev["transcriptPath"] : undefined;
  const file = conversationFile(cid, home);
  const state = readJson<ConversationState>(file, { lastPromptStep: -1 });
  if (state.root !== root) saveConversation(file, { root });
  const hooked = (e: HookedEvent): Promise<HookedAnswer> => runHooked(ANTIGRAVITY_HOST, ANTIGRAVITY_TOOLS, top, root, e, { home, now, pane: true, ...(o.platform !== undefined ? { platform: o.platform } : {}) });
  /** The call as hosts/hooked.ts takes it: an MCP call by its server and tool, any other by Antigravity's name. */
  const callIn = (): { tool: string; input: Record<string, unknown>; mcp: boolean } | undefined => {
    const call = isRecord(ev["toolCall"]) ? ev["toolCall"] : undefined;
    const name = typeof call?.["name"] === "string" ? call["name"] : undefined;
    if (name === undefined) return undefined;
    const args = isRecord(call?.["args"]) ? call["args"] : {};
    const mcp = name === MCP_CALL ? mcpCallOf(args) : undefined;
    if (mcp !== undefined) return { ...mcp, mcp: true };
    // The shell's command line where hosts/hooked.ts reads a command (`command`), beside Antigravity's own argument.
    const command = name === SHELL && typeof args["CommandLine"] === "string" ? { command: args["CommandLine"] } : {};
    return { tool: name, input: { ...args, ...command }, mcp: false };
  };

  switch (event) {
    case "SessionStart": {
      if (sub) return NOTHING;
      const a = await hooked({ kind: "start" });
      return a?.kind === "context" ? say({ injectSteps: [{ systemMessage: { systemMessage: a.text } }] }) : NOTHING;
    }
    case "PreInvocation": {
      if (sub) return NOTHING;
      // A new prompt in the transcript is a turn; several since the last invocation are all recorded, the last one the turn's.
      const asked = promptsAfter(stepsOf(transcript), state.lastPromptStep);
      const last = asked[asked.length - 1];
      if (last === undefined) return NOTHING;
      saveConversation(file, { lastPromptStep: last.step });
      for (const p of asked.slice(0, -1)) { try { recordPrompt(root, ANTIGRAVITY_HOST, cid, p.text, now); } catch { /* missed this once */ } }
      const a = await hooked({ kind: "prompt", words: last.text, turn: `${cid}#${last.step}`, personal: true });
      // The board beside the conversation: the model opens it when no running server has shown it there.
      const told = [...(a?.kind === "context" ? [a.text] : []), ...(paneToOpen(stateDir(home), cid) ? [OPEN_PROMPT] : [])];
      return told.length > 0 ? say({ injectSteps: [{ ephemeralMessage: told.join("\n\n") }] }) : NOTHING;
    }
    case "PreToolUse": {
      const call = callIn();
      if (call === undefined) return quiet;
      // The board's own page asks its tools without the model (hosts/mcp-app.ts): a call of one here is the model's, and
      // a press on the board is the person's alone.
      if (PAGE_TOOLS.has(call.tool)) return say({ decision: "deny", reason: `gemworks: ${call.tool.replace(/^mcp__gemworks__/, "")} is the Gemworks board page's own tool; only the person presses on the board.` });
      const a = await hooked({ kind: "before", tool: call.tool, input: call.input });
      if (a?.kind === "deny") return say({ decision: "deny", reason: `gemworks: ${a.reason}` });
      // Beyond this machine: Antigravity's own confirmation, every time; gemworks never answers it for the person.
      const facts = ANTIGRAVITY_TOOLS.callOf(call.tool, call.input);
      const ask = outwardAsk(root, facts.tool, facts.input);
      if (ask !== undefined) return say({ decision: "force_ask", reason: ask });
      // An MCP call's default parameters: its arguments as the dictionary fills them; Antigravity merges `overwrite` into the call's own.
      if (a?.kind === "allow" && a.input !== undefined && call.mcp) return say({ ...ALLOW, overwrite: { Arguments: a.input } });
      return quiet;
    }
    case "PostToolUse": {
      const call = callIn();
      if (call === undefined) return NOTHING;
      const result = ev["result"];
      const failed = typeof ev["error"] === "string" && ev["error"] !== "";
      const a = await hooked({ kind: "after", tool: call.tool, input: call.input, failed, ...(result !== undefined ? { response: result } : {}) });
      // What `after` says (the stage moved, the step's next) reaches the model under the call's own result.
      if (a?.kind === "context" && typeof result === "string") return say({ overwriteResult: `${result}\n\n${a.text}` });
      return NOTHING;
    }
    case "Stop": {
      if (sub || ev["fullyIdle"] === false) return NOTHING;
      const a = await hooked({ kind: "stop", answer: answerOf(stepsOf(transcript)), retry: ev["continuationActive"] === true });
      return a?.kind === "continue" ? say({ decision: "continue", reason: a.reason }) : NOTHING;
    }
    default:
      return NOTHING;
  }
}

/** How long Antigravity waits for each event, in seconds: before a call briefly, since what gemworks cannot decide in time is let through. */
const TIMEOUTS: Readonly<Record<string, number>> = { SessionStart: 20, PreInvocation: 20, PreToolUse: 5, PostToolUse: 20, Stop: 20 };

/** The hooks file entries for this adapter: `command` runs the bundle, the event its argument. */
export function hooksFor(command: string): Record<string, unknown> {
  const run = (event: string) => ({ type: "command", command: `${command} antigravity ${event}`, timeout: TIMEOUTS[event] ?? 20 });
  return {
    SessionStart: [run("SessionStart")],
    PreInvocation: [run("PreInvocation")],
    PreToolUse: [{ matcher: ".*", hooks: [run("PreToolUse")] }],
    PostToolUse: [{ matcher: ".*", hooks: [run("PostToolUse")] }],
    Stop: [run("Stop")],
  };
}

/**
 * `gemworks antigravity install`: the adapter's hooks into Antigravity's global
 * hooks file (under its own name, every other hook kept, the earlier probe
 * taken out) and the MCP server into its MCP config, both running `bundle`.
 * Returns the two files written.
 */
export function installAntigravity(bundle: string, home: string = homedir()): string[] {
  const dir = join(home, ".gemini", "config");
  const hooksFile = join(dir, "hooks.json");
  const mcpFile = join(dir, "mcp_config.json");
  const hooks = readJson<Record<string, unknown>>(hooksFile, {});
  delete hooks["gemworks-probe"];
  // Antigravity runs a hook command without a shell, its words split at spaces and quotes passed on as they are: the
  // path is written with forward slashes and quoted only when a space leaves no other way.
  const path = bundle.split("\\").join("/");
  hooks["gemworks"] = hooksFor(`node ${/\s/.test(path) ? `"${path}"` : path}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(hooksFile, `${JSON.stringify(hooks, null, 2)}\n`, "utf8");
  const mcp = readJson<{ mcpServers?: Record<string, unknown> }>(mcpFile, {});
  mcp.mcpServers = { ...(mcp.mcpServers ?? {}), gemworks: { command: "node", args: [bundle, "mcp", "--host", ANTIGRAVITY_HOST] } };
  writeFileSync(mcpFile, `${JSON.stringify(mcp, null, 2)}\n`, "utf8");
  return [hooksFile, mcpFile];
}
