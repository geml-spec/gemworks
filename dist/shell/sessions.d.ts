import { type SessionSummary } from "../core/session-log.js";
import type { T } from "./text.js";
export interface PromptRecord {
    id: string;
    at: string;
    text: string;
    /** The row's id in the host's record, as `session.append` gave it: what locates the prompt in the transcript and names its turn to the bridge. */
    uuid?: string;
    item?: string;
    /** The work item's name and its flow's title, as the prompt was sent. */
    itemTitle?: string;
    flow?: string;
    state?: string;
    /** What the turn after it did: the first sentence of its answer, once it ended; tool calls, refusals, the states entered, the evidence written. */
    did?: string;
    tools: number;
    refusals: number;
    entered: string[];
    signals: string[];
    /** Read back from the host's transcript (a turn before gemworks loaded), not recorded as it happened. */
    backfilled?: boolean;
}
/** The first line of a prompt as the person typed it (the host's reminders taken out), at most `max` cells. */
export declare function promptLine(text: string, max?: number): string;
/**
 * The first sentence of a turn's answer, as plain words: its first line of
 * prose (code blocks, headings, tables and rules skipped; quotes' and lists'
 * marks, emphasis, inline code and link targets left out), up to the end of
 * its first sentence; undefined for an answer with none.
 */
export declare function answerGist(answer: string): string | undefined;
/**
 * This session's record with the row ids the sessions tab learnt put in: the host stores a prompt's row after the
 * prompt is logged, so the tab knows a row id the log may not. Its export (logExport) then carries every row id known.
 */
export declare function withRowIds(log: SessionSummary, held: readonly PromptRecord[]): SessionSummary;
/**
 * The sessions tab's prompts with the ones the session's record holds put
 * back: the store keeps the last few sessions' prompts only, so a session
 * resumed after many others ran comes back with none. Every prompt of the
 * person's in the log that no held prompt matches (by its row id, or by the
 * same words within SAME_PROMPT_MS) goes in at its time, with its answer's
 * first sentence; another session's report and a scheduled task's prompt are
 * not the person's and stay out. The held ones stay as they are.
 */
export declare function withLogged(held: readonly PromptRecord[], log: SessionSummary | undefined): PromptRecord[];
/** What followed a prompt, in a few words: `7 次工具调用 · tests-pass ✓ · 自动进 #review`. */
export declare function promptTail(p: PromptRecord, t: T): string;
/**
 * A session's export, the one format there is: its record (session-log.ts),
 * every turn's prompt and answer and the decisions it recorded, oldest first.
 * GEML — a `data {#session}` index, then a text block for each prompt and each
 * answer — for a file, which another session imports (sessionExportOf); or
 * Markdown, turn by turn, for the share dialog's copy. This session's and
 * another's alike. `project`, the project's name, goes in the index: an export
 * kept with every project's says where it came from.
 */
export declare function logExport(s: SessionSummary, t: T, format?: "geml" | "md", project?: string): string;
/**
 * What a file holds when it is a session's export (logExport's GEML): the
 * session, how many turns, its first prompt's line (a pasted gemworks notice
 * passed over) and the project it came from when the export says; undefined for
 * any other file. The exports 0.4.20 and earlier wrote of a session's own
 * prompts (a `prompts` index, no answers) read too: they are gemworks' files.
 */
export declare function sessionExportOf(text: string): {
    session: string;
    turns: number;
    first?: string;
    project?: string;
} | undefined;
/**
 * A place typed under a dialog's Other, as a path: the spaces, a leading `@`
 * (the prompt box's mention) and the quotes a copied path comes in taken off;
 * undefined when it is none. The desktop answers a skip, a dismissal or a
 * message sent instead with sentences of its own, which are never matched: a
 * path is one line that is the home (`~`), holds a separator, or ends in `.geml`.
 */
export declare function pathTyped(answer: string): string | undefined;
/** Whether a line fits the pane: a guard for the tests, so the export's width rules live here. */
export declare const fits: (text: string, columns: number) => boolean;
