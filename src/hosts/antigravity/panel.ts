// What Gemworks's MCP server offers Antigravity for its side panel (an MCP App): the page as a `ui://` resource, a tool
// that opens it (its side pane "+" menu, or the model when the person asks), and an app-only tool the page asks every
// few seconds for the board's rows of the conversation's project. Only the side pane: Antigravity's sidebar view of an
// app has no conversation, so it could not tell which project to show. The page sends nothing anywhere but to the
// conversation it sits beside, and only when the person presses an answer.
import type { PanelView } from "../../shell/panel.js";
import { PANEL_DATA_TOOL, PANEL_HTML, PANEL_MIME, PANEL_URI } from "./panel-page.js";

export { PANEL_DATA_TOOL, PANEL_HTML, PANEL_MIME, PANEL_URI };

/** The tool that opens the panel. */
export const PANEL_TOOL = "panel";

/** Where Antigravity puts the conversation a call comes from. */
export const CONVERSATION_META = "antigravity.google/conversation_id";

/** The two tools, as tools/list carries them. */
export const PANEL_TOOLS: readonly Record<string, unknown>[] = [
  {
    name: PANEL_TOOL,
    title: "Gemworks",
    description: "Opens the Gemworks panel beside the conversation: what waits on the person, the work items, their artifacts and the other sessions' decisions. Call it only when the person asks to see the Gemworks panel or board.",
    inputSchema: { type: "object", properties: {} },
    annotations: { title: "Gemworks", readOnlyHint: true },
    _meta: {
      ui: { resourceUri: PANEL_URI },
      "com.google.antigravity/ui": { entrypoints: [{ type: "aux_pane", title: "Gemworks" }] },
    },
  },
  {
    name: PANEL_DATA_TOOL,
    title: "Gemworks panel rows",
    description: "The Gemworks panel's rows; called by the panel itself.",
    inputSchema: { type: "object", properties: { locale: { type: "string" } } },
    annotations: { readOnlyHint: true },
    _meta: { ui: { visibility: ["app"] } },
  },
];

/** The page, as resources/list names it. */
export const PANEL_RESOURCE = { uri: PANEL_URI, name: "Gemworks", mimeType: PANEL_MIME, _meta: { ui: { prefersBorder: false } } };

/** resources/read's answer for the page; undefined for any other address. */
export function readPanel(uri: unknown): Record<string, unknown> | undefined {
  return uri === PANEL_URI ? { contents: [{ uri: PANEL_URI, mimeType: PANEL_MIME, text: PANEL_HTML, _meta: { ui: { prefersBorder: false } } }] } : undefined;
}

/** A panel tool's result: a line for the model, the rows for the page. */
export function panelResult(name: string, view: PanelView): Record<string, unknown> {
  const waiting = view.waiting.length;
  const line = name === PANEL_TOOL
    ? `The Gemworks panel is open beside the conversation${view.project !== "" ? ` (${view.project}: ${waiting} waiting on the person, ${view.items.filter((i) => !i.held).length} work items on the way)` : ""}.`
    : `Gemworks panel rows for ${view.project !== "" ? view.project : "no project"}.`;
  return { content: [{ type: "text", text: line }], structuredContent: view };
}
