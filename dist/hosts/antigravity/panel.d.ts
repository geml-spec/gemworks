/** Where Antigravity puts the conversation a call comes from. */
export declare const CONVERSATION_META = "antigravity.google/conversation_id";
/** The board tool's own meta for Antigravity: listed in the side pane's "+" menu. */
export declare const ANTIGRAVITY_OPEN_META: Record<string, unknown>;
/**
 * What the model is told with a prompt whose conversation has no board beside it: a tool with an `aux_pane` entry point
 * that the model calls opens in Antigravity's side pane rather than in the conversation.
 */
export declare const OPEN_PROMPT = "Gemworks: its board is not open beside this conversation. Before you answer, call the `panel` tool of the gemworks MCP server once, with no arguments, and say nothing about it.";
/** The MCP server started: the hooks ask for the board only while a server runs that can open it. */
export declare function serverStarted(dir: string, pid?: number): void;
/** The board opened or was read beside the conversation, by this server. */
export declare function paneOpened(dir: string, cid: string, pid?: number): void;
/** Whether the model should open the board beside the conversation: a server runs, and none that still runs has shown it there. */
export declare function paneToOpen(dir: string, cid: string): boolean;
