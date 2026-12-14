import type { DecidedBy, SessionSummary } from "./session-log.js";
import { type CoachFlow, type WorkItem } from "./work.js";
/** The words of a brief in the person's language: a key in Chinese, its holes filled (shell/text.ts gives one). */
export type BriefSay = (key: string, ...args: readonly (string | number)[]) => string;
/** A decision as a brief tells it. */
export interface BriefDecision {
    text: string;
    by: DecidedBy;
    at: string;
    said?: string;
    pressed?: boolean;
}
/** The directory under the project's `.geml/` the board's button writes briefs to, one a work item. */
export declare const BRIEF_DIR = "briefs";
/** A brief's file name: the item's id, unable to leave the directory. */
export declare const briefName: (id: string) => string;
/**
 * The decisions on a work item, oldest first, from every session: the ones recorded for it (the note tool's `item`),
 * and of the ones recorded for no item, those of a turn that moved it — how a decision was tied to an item before a
 * note could name one. The same words once.
 */
export declare function decisionsOfItem(id: string, sessions: readonly SessionSummary[]): BriefDecision[];
/** The brief of an item on its flow (the flow in the person's words), with the decisions on it. */
export declare function briefText(item: WorkItem, flow: CoachFlow, decisions: readonly BriefDecision[], t?: BriefSay, project?: string): string;
/** The tool a model asks an item's brief with, before it hands the work to another session. */
export declare const BRIEF_TOOL: {
    readonly name: "brief";
    readonly description: "The brief of a work item, put together from the record: where it should end, what its steps' checklists were answered, the decisions on it (the person's in their own words, a model's marked as such) and where it stands, under the line that tells the reader to check the background first. Call it before you start or instruct another session, a subagent or a teammate on a work item, and hand that text on whole instead of writing a brief yourself; add what only this conversation knows after it, never in place of it.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly item: {
                readonly type: "string";
                readonly description: "The work item, by its id.";
            };
        };
        readonly required: readonly ["item"];
        readonly additionalProperties: false;
    };
};
/** What the brief tool answers for an item that is not on record. */
export declare const NO_BRIEF = "No brief: no work item of that id is on record. Report it with the work tool first.";
