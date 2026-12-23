// The shared board as an MCP App (SEP-1865), for a host whose web view sits beside its conversation (Antigravity's side
// pane): the page (shell/board-web.ts) as a `ui://` resource, a tool that opens it, and two the page asks — the board,
// and a press on it. The board is the one Claude Code shows (shell/board-app.ts), run on a Node host (node-board.ts),
// one per conversation.
//
// A press is the person's: the page carries a token the server made when it started and put in the page it serves,
// and a press without it changes nothing. A host may let its model read that page (Codex's read_mcp_resource does),
// so the model is kept off the page's tools as well: on Antigravity its hooks refuse them before a call
// (hosts/antigravity/adapter.ts), on Codex the server does (mcp.ts), by the mark Codex puts on a model's call.
import { randomBytes } from "node:crypto";
import { RULE_TOOL } from "../core/growth.js";
import type { BoardAction } from "../shell/actions.js";
import { inputAction } from "../shell/board.js";
import type { InputField } from "../shell/board.js";
import { BOARD_ACT_TOOL, BOARD_MIME, BOARD_TOOL, BOARD_URI, boardPage } from "../shell/board-web.js";
import { langOf, wordsFor } from "../shell/text.js";
import { boardFor } from "./node-board.js";
import type { WebBoard } from "./node-board.js";

export { BOARD_ACT_TOOL, BOARD_TOOL, BOARD_URI };

/** The tool that opens the board beside the conversation. */
export const OPEN_TOOL = "panel";

/** The token this server's page carries: random, made once per process, never in a tool's result. */
const TOKEN = randomBytes(16).toString("hex");

/** The room a board is drawn for when the page has not said (the tool that opens it). */
const ROOM = { columns: 56, rows: 40 } as const;

/** The tools, as tools/list carries them; `open` what the host's own meta adds to the one that opens the board (its entry points). */
export function boardTools(open: Record<string, unknown> = {}): Record<string, unknown>[] {
  const room = { columns: { type: "number" }, rows: { type: "number" }, locale: { type: "string" }, token: { type: "string" } };
  return [
    {
      name: OPEN_TOOL,
      title: "Gemworks",
      description: "Opens the Gemworks board beside the conversation: what waits on the person, the work items, the flows, the sessions. Call it when Gemworks says its board is not open beside the conversation, and when the person asks to see the Gemworks board or panel.",
      inputSchema: { type: "object", properties: {} },
      annotations: { title: "Gemworks", readOnlyHint: true },
      _meta: { ui: { resourceUri: BOARD_URI }, ...open },
    },
    { name: RULE_TOOL.name, description: RULE_TOOL.description, inputSchema: RULE_TOOL.inputSchema },
    {
      name: BOARD_TOOL,
      title: "Gemworks board",
      description: "The Gemworks board's rows; called by the board's own page, never by the model.",
      inputSchema: { type: "object", properties: room },
      annotations: { readOnlyHint: true },
      _meta: { ui: { visibility: ["app"] } },
    },
    {
      name: BOARD_ACT_TOOL,
      title: "Gemworks board press",
      description: "A press on the Gemworks board; called by the board's own page with its token, never by the model.",
      inputSchema: { type: "object", properties: { ...room, action: { type: "object" }, answer: { type: "object" }, input: { type: "object" }, close: { type: "string" } } },
      _meta: { ui: { visibility: ["app"] } },
    },
  ];
}

/** The page, as resources/list names it. */
export const BOARD_RESOURCE = { uri: BOARD_URI, name: "Gemworks", mimeType: BOARD_MIME, _meta: { ui: { prefersBorder: false } } };

/** resources/read's answer for the page; undefined for any other address. */
export function readBoardResource(uri: unknown): Record<string, unknown> | undefined {
  return uri === BOARD_URI ? { contents: [{ uri: BOARD_URI, mimeType: BOARD_MIME, text: boardPage(TOKEN), _meta: { ui: { prefersBorder: false } } }] } : undefined;
}

/** Whether a tool is one of the board's. */
export function isBoardTool(name: unknown): boolean {
  return name === OPEN_TOOL || name === BOARD_TOOL || name === BOARD_ACT_TOOL || name === RULE_TOOL.name;
}

/** Where a board is: the conversation and its project, the host's name, the package. */
export interface BoardPlace { readonly host: string; readonly session: string; readonly root: string; readonly pluginRoot: string; readonly version: string }

/** A number the page gave, within reason; the default otherwise. */
const sized = (v: unknown, fallback: number, most: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.max(10, Math.min(most, Math.floor(v))) : fallback);

/** A board call's result: a line for the model, the board for the page. */
function shown(line: string, board: WebBoard): Record<string, unknown> {
  return { content: [{ type: "text", text: line }], structuredContent: board };
}

/** The board when no conversation has named its project yet: one line saying when it will show. */
function empty(version: string, lang: ReturnType<typeof langOf>): WebBoard {
  const t = wordsFor(lang);
  return { head: { version, dialogs: [] }, tabs: [], tab: "items", label: "", rows: [{ kind: "text", text: t("这个对话发出第一条消息后，这里显示它所在项目的工作。"), tone: "dim" }], version, toasts: [], told: [] } as unknown as WebBoard;
}

/** A call of one of the board's tools; `place` undefined while no hook has named the conversation's project. */
export async function boardCall(name: string, given: unknown, place: BoardPlace | undefined, version: string): Promise<Record<string, unknown>> {
  const a = given !== null && typeof given === "object" && !Array.isArray(given) ? (given as Record<string, unknown>) : {};
  const locale = typeof a["locale"] === "string" ? a["locale"] : undefined;
  const lang = langOf(process.env["GEMWORKS_LANG"], locale ?? process.env["LANG"]);
  const columns = sized(a["columns"], ROOM.columns, 200);
  const rows = sized(a["rows"], ROOM.rows, 400);
  // The rule tool is the model's: written only for the practice whose 改成规定 the person pressed on this conversation's board.
  if (name === RULE_TOOL.name) {
    if (place === undefined) return { content: [{ type: "text", text: "Not recorded: a rule is written only for the practice whose 改成规定 the person pressed." }] };
    return { content: [{ type: "text", text: await boardFor({ host: place.host, session: place.session, root: place.root, pluginRoot: place.pluginRoot, version: place.version }).rule(a) }] };
  }
  // The page's own tools want its token: anything else (the model, a page from before this server started) changes nothing.
  if (name !== OPEN_TOOL && a["token"] !== TOKEN) {
    return { content: [{ type: "text", text: wordsFor(lang)("gemworks：这个面板是服务重启前打开的，关掉再打开就好。") }], structuredContent: { stale: true }, isError: true };
  }
  if (place === undefined) return shown("The Gemworks board is open; it shows this conversation's project once the conversation has sent its first message.", empty(version, lang));
  const board = boardFor({ host: place.host, session: place.session, root: place.root, pluginRoot: place.pluginRoot, version: place.version });
  if (name === BOARD_ACT_TOOL) {
    const action = a["action"];
    const answer = a["answer"] as { id?: unknown; text?: unknown } | undefined;
    const input = a["input"] as { field?: unknown; value?: unknown; target?: unknown } | undefined;
    if (action !== null && typeof action === "object" && typeof (action as { op?: unknown }).op === "string") await board.press(action as BoardAction);
    else if (answer !== undefined && typeof answer.id === "number") await board.answer(answer.id, typeof answer.text === "string" ? answer.text : undefined);
    else if (input !== undefined && typeof input.field === "string" && typeof input.value === "string") {
      const pressed = inputAction(input.field as InputField, input.value, typeof input.target === "string" ? input.target : undefined);
      if (pressed !== undefined) await board.press(pressed);
    } else if (a["close"] === "dialog") await board.closeDialog();
  }
  const view = await board.view(columns, rows, locale);
  const line = name === OPEN_TOOL ? `The Gemworks board is open beside the conversation (${view.label}).` : `Gemworks board: ${view.label}.`;
  return shown(line, view);
}
