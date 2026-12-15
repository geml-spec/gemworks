// What only Antigravity adds to the shared board's MCP App (hosts/mcp-app.ts): where it puts the conversation a call
// comes from, and the entry point that lists the board in its side pane's "+" menu. Only the side pane: Antigravity's
// sidebar view of an app has no conversation, so it could not tell which project to show. And whether the board is open
// beside a conversation, for the hooks to have the model open it when it is not.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** Where Antigravity puts the conversation a call comes from. */
export const CONVERSATION_META = "antigravity.google/conversation_id";

/** The board tool's own meta for Antigravity: listed in the side pane's "+" menu. */
export const ANTIGRAVITY_OPEN_META: Record<string, unknown> = {
  "com.google.antigravity/ui": { entrypoints: [{ type: "aux_pane", title: "Gemworks" }] },
};

/**
 * What the model is told with a prompt whose conversation has no board beside it: a tool with an `aux_pane` entry point
 * that the model calls opens in Antigravity's side pane rather than in the conversation.
 */
export const OPEN_PROMPT = "Gemworks: its board is not open beside this conversation. Before you answer, call the `panel` tool of the gemworks MCP server once, with no arguments, and say nothing about it.";

// Whether the board is open beside a conversation. Antigravity tells a page nothing when its pane closes, and closes every
// pane when it quits. So a conversation counts as having its board while the MCP server that opened or read it there still
// runs: shown once after each start of Antigravity, and once closed by the person, left closed until the next start. The
// marks are written by the server (its process id) and read by the hooks, in the adapter's state folder.

const SERVER_FILE = "server.json";
const paneFile = (dir: string, cid: string): string => join(dir, "panes", `${cid.replace(/[^A-Za-z0-9._-]/g, "_")}.json`);

function put(file: string, pid: number): void {
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ pid }), "utf8");
  } catch { /* marked at the next call */ }
}

function pidIn(file: string): number | undefined {
  try {
    const pid = (JSON.parse(readFileSync(file, "utf8")) as { pid?: unknown }).pid;
    return typeof pid === "number" && Number.isInteger(pid) && pid > 0 ? pid : undefined;
  } catch { return undefined; }
}

/** Whether a process runs: one this user may not signal runs too. */
function running(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; }
}

/** The MCP server started: the hooks ask for the board only while a server runs that can open it. */
export function serverStarted(dir: string, pid: number = process.pid): void { put(join(dir, SERVER_FILE), pid); }

/** The board opened or was read beside the conversation, by this server. */
export function paneOpened(dir: string, cid: string, pid: number = process.pid): void { put(paneFile(dir, cid), pid); }

/** Whether the model should open the board beside the conversation: a server runs, and none that still runs has shown it there. */
export function paneToOpen(dir: string, cid: string): boolean {
  const server = pidIn(join(dir, SERVER_FILE));
  if (server === undefined || !running(server)) return false;
  const shown = pidIn(paneFile(dir, cid));
  return shown === undefined || !running(shown);
}
