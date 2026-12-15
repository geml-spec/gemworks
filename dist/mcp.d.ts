/** What one server keeps between calls: when its host last read the other sessions' decisions. */
export interface McpState {
    decisionsSeen: string | null;
}
export interface McpOptions {
    root: string;
    host: string;
    state?: McpState;
}
type Reply = Record<string, unknown>;
/**
 * One parsed message in; the reply, or undefined for a notification. A request that names a version of its own
 * (2026-07-28) is answered as that version answers: its result marked complete, the server named beside it.
 */
export declare function answer(msg: unknown, o: McpOptions): Promise<Reply | undefined>;
/** Serve stdin to stdout, one message at a time and in order; resolves when stdin closes and every answer is out. */
export declare function serveMcp(o: McpOptions): Promise<void>;
export {};
