import { type HostTools } from "../hooked.js";
export declare const ANTIGRAVITY_HOST = "antigravity";
/** Where the adapter keeps a conversation's state and the pointer to the active one. */
export declare function stateDir(home?: string): string;
/** The conversation the hooks last saw and its project: what the MCP server, started outside any project, writes for. */
export interface Active {
    conversationId: string;
    root: string;
    at: string;
}
/** The pointer hosts/hooked.ts writes (`session`), or the one this adapter wrote before it used that (`conversationId`). */
export declare function activeOf(home?: string): Active | undefined;
/**
 * A conversation and its project, by the id Antigravity puts on each call (`_meta["antigravity.google/conversation_id"]`):
 * the project its hooks saw, else undefined (no hook of it has run since this was kept).
 */
export declare function conversationOf(cid: string, home?: string): Active | undefined;
/** A transcript step as Antigravity writes it. */
interface Step {
    step_index?: number;
    type?: string;
    source?: string;
    content?: string;
    tool_calls?: unknown[];
}
/** What the person asked in a `USER_INPUT` step: the text of its `<USER_REQUEST>`, else the whole content. */
export declare function requestOf(content: string): string;
/** The person's prompts after a step, in order, with their step's index. */
export declare function promptsAfter(steps: readonly Step[], after: number): {
    step: number;
    text: string;
}[];
/** The turn's answer: the last model response with words since the last prompt. */
export declare function answerOf(steps: readonly Step[]): string;
/** Antigravity's shell tool; it takes its command line in `CommandLine`. */
export declare const SHELL = "run_command";
/**
 * An MCP call as Claude Code names it, `mcp__<server>__<tool>` with the tool's own arguments as its input; undefined
 * when the call does not say both. Gemworks's own server goes by its own name, under whichever name Antigravity gives
 * it (a plugin's server is `<plugin>_<server>`), so none of its tools counts as acting beyond this machine.
 */
export declare function mcpCallOf(args: Readonly<Record<string, unknown>>): {
    tool: string;
    input: Record<string, unknown>;
} | undefined;
/** Antigravity's tools as the gate, the dictionary and the record read them: Claude Code's names, its argument names. */
export declare const ANTIGRAVITY_TOOLS: HostTools;
/**
 * Why a call that acts beyond this machine (a push, a publish, a message sent; an MCP tool that writes there) is put to
 * the person, in the words Claude Code asks it with; undefined when it acts nowhere else or each of its keys was let
 * through for good on the tool page. `tool` and `input` as Claude Code names them.
 */
export declare function outwardAsk(root: string, tool: string, input: Readonly<Record<string, unknown>>): string | undefined;
export interface AntigravityRun {
    stdout: string;
}
export interface AntigravityOptions {
    platform?: string;
}
/** One Antigravity hook event in, its answer out; a call before it is let through whatever fails. */
export declare function runAntigravity(event: string, text: string, home?: string, now?: string, o?: AntigravityOptions): Promise<AntigravityRun>;
/** The hooks file entries for this adapter: `command` runs the bundle, the event its argument. */
export declare function hooksFor(command: string): Record<string, unknown>;
/**
 * `gemworks antigravity install`: the adapter's hooks into Antigravity's global
 * hooks file (under its own name, every other hook kept, the earlier probe
 * taken out) and the MCP server into its MCP config, both running `bundle`.
 * Returns the two files written.
 */
export declare function installAntigravity(bundle: string, home?: string): string[];
export {};
