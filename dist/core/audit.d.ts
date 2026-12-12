import { type CoachFlow, type WorkItem } from "./work.js";
/**
 * How a step falls short: `no-evidence`, `unseen` (the evidence names no run this session saw), `failed` (the run it
 * names ended non-zero), `unheard` (the person's words not found), `skipped` (behind a later step met), `unfinished`
 * (after the furthest step met, on an item closed as done), `pending` (a background step — the critique — not met
 * when the item closed: its findings not back, or not all triaged), `unanswered` (the step's checklist has things
 * with no answer, and the step is met).
 */
export type GapKind = "no-evidence" | "unseen" | "failed" | "unheard" | "skipped" | "unfinished" | "pending" | "unanswered" | "unproven" | "weak" | "unreported";
/**
 * A step that falls short, and how; `items`: for `unanswered`, the things of its checklist with no answer, by their
 * words; for `unproven` the acceptance lines with no evidence, for `weak` the ones proved only in an environment below
 * the step's (`unreported`: the item settled how it is accepted and reported no line).
 */
export interface ProcessGap {
    step: string;
    kind: GapKind;
    items?: string[];
}
/** The item's gaps, in the flow's order of steps. A step met that the flow no longer has is left out. */
export declare function processGaps(item: Pick<WorkItem, "met" | "status" | "unreviewed" | "answered" | "accepted">, flow: CoachFlow): ProcessGap[];
