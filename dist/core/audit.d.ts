import { type CoachFlow, type WorkItem } from "./work.js";
/**
 * How a step falls short: `no-evidence`, `unseen` (the evidence names no run this session saw), `failed` (the run it
 * names ended non-zero), `unheard` (the person's words not found), `skipped` (behind a later step met), `unfinished`
 * (after the furthest step met, on an item closed as done), `pending` (a background step — the critique — not met
 * when the item closed: its findings not back, or not all triaged).
 */
export type GapKind = "no-evidence" | "unseen" | "failed" | "unheard" | "skipped" | "unfinished" | "pending";
/** A step that falls short, and how. */
export interface ProcessGap {
    step: string;
    kind: GapKind;
}
/** The item's gaps, in the flow's order of steps. A step met that the flow no longer has is left out. */
export declare function processGaps(item: Pick<WorkItem, "met" | "status" | "unreviewed">, flow: CoachFlow): ProcessGap[];
