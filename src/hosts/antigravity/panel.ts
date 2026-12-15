// What only Antigravity adds to the shared board's MCP App (hosts/mcp-app.ts): where it puts the conversation a call
// comes from, and the entry point that lists the board in its side pane's "+" menu. Only the side pane: Antigravity's
// sidebar view of an app has no conversation, so it could not tell which project to show.

/** Where Antigravity puts the conversation a call comes from. */
export const CONVERSATION_META = "antigravity.google/conversation_id";

/** The board tool's own meta for Antigravity: listed in the side pane's "+" menu. */
export const ANTIGRAVITY_OPEN_META: Record<string, unknown> = {
  "com.google.antigravity/ui": { entrypoints: [{ type: "aux_pane", title: "Gemworks" }] },
};
