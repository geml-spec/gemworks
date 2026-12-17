import type { Lens } from "./lenses.js";
import type { CritiqueSize, SessionEvent, SessionSummary, TriagePick, Verdict } from "./session-log.js";
import { type CoachFlow, type CoachState, type ItemEvent, type WorkItem } from "./work.js";
export type { CritiqueSize, TriagePick, Verdict };
export declare const SIZES: readonly CritiqueSize[];
/** How much a finding matters: must change, should change, a matter of taste. */
export type Severity = "must" | "should" | "taste";
export declare const SEVERITIES: readonly Severity[];
/**
 * A finding: its id within its critique, how much it matters, what is wrong in a few words, where (a file and line, a
 * passage, a screen), why it is wrong and what it costs, how to fix it, and the lenses that raised it (by name; several
 * once duplicates were merged).
 */
export interface Finding {
    id: string;
    severity: Severity;
    title: string;
    why: string;
    where?: string;
    fix?: string;
    lenses: string[];
}
export type FindingsEvent = Extract<SessionEvent, {
    t: "findings";
}>;
export type TriageEvent = Extract<SessionEvent, {
    t: "triage";
}>;
export type SpendEvent = Extract<SessionEvent, {
    t: "spend";
}>;
/** The step of a flow the critique is: its background step, if it has one. */
export declare function critiqueStep(flow: CoachFlow): CoachState | undefined;
/** The newest findings handed back for an item, from whichever session handed them back; undefined for none yet. */
export declare function findingsOf(sessions: readonly SessionSummary[], item: string): FindingsEvent | undefined;
/**
 * Whether the item stands where its critique runs: its flow has a critique step not met, and the step just before it
 * is met (照着做一遍: the work is done and tried), on an item on its way or just closed. Its findings handed back, it no
 * longer does. A part of another item is not critiqued on its own: its item goes through its check again.
 */
export declare function critiqueDue(item: WorkItem, flow: CoachFlow, handedBack: boolean): boolean;
/** How a critique subagent's description begins, so gemworks can tell which item's critique its run belongs to. */
export declare const AGENT_TAG = "critique #";
/** The work item a subagent's description says its run critiques (`critique #<id> <lens>`); undefined for any other. */
export declare function critiqueAgentItem(description: string): string | undefined;
/**
 * What the model is told once a work item's critique is due: the lenses, most important first, how many to run for the
 * item's size, how to run them, how to hand the findings back. `fixes`: for an item made from a finding of another's
 * critique, that finding — every lens given looks first at whether it is gone (the re-check before it closes), whatever
 * the size.
 */
export declare function critiqueBrief(item: WorkItem, lenses: readonly Lens[], fixes?: {
    parent: string;
    finding: Finding;
}): string;
/** How many lenses a size runs, of `total` (docs/critique.zh.md §3.4): small one, medium two or three, large all. */
export declare function lensesForSize(size: CritiqueSize, total: number): {
    least: number;
    most: number;
};
/** A project's critiques stop for the day once their subagents have cost this many tokens (weighed: spendOf). */
export declare const CRITIQUE_DAILY = 1000000;
/** A run's tokens weighed by what they cost: input, cache writes and output in full, cache reads a tenth. */
export declare function spendOf(usage: {
    input_tokens?: number | null;
    output_tokens?: number | null;
    cache_read_input_tokens?: number | null;
    cache_creation_input_tokens?: number | null;
} | null | undefined): number;
/** What the project's critiques cost from `since` on (an ISO time: the start of the person's day), across every session. */
export declare function spentSince(sessions: readonly SessionSummary[], since: string): number;
/** What the project's critiques cost a day, newest first, the `days` last: the day as `dayOf` names it. */
export declare function spendByDay(sessions: readonly SessionSummary[], dayOf: (iso: string) => string, days?: number): {
    day: string;
    tokens: number;
    items: number;
}[];
/** The findings tool: the critique's findings handed back for a work item. */
export declare const FINDINGS_TOOL: {
    readonly name: "findings";
    readonly description: "Hand back a work item's critique: the findings its lenses raised, after merging the duplicates across lenses and checking each against the sources (drop the ones that do not hold). Call it once per critique, when gemworks has said the item reached its critique step; the findings go on the item's sign-off sheet for the person to triage.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly item: {
                readonly type: "string";
                readonly description: "The work item, by its id.";
            };
            readonly size: {
                readonly type: "string";
                readonly enum: readonly ["small", "medium", "large"];
                readonly description: "How big you measured the item's results, which set how many lenses ran.";
            };
            readonly findings: {
                readonly type: "array";
                readonly description: "The merged findings; an empty list when the lenses found nothing that holds.";
                readonly items: {
                    readonly type: "object";
                    readonly properties: {
                        readonly severity: {
                            readonly type: "string";
                            readonly enum: readonly ["must", "should", "taste"];
                            readonly description: "must: has to change; should: worth changing; taste: a matter of taste.";
                        };
                        readonly title: {
                            readonly type: "string";
                            readonly description: "What is wrong, in a few words, in the person's language.";
                        };
                        readonly where: {
                            readonly type: "string";
                            readonly description: "Where: a file and line, a passage, a screen.";
                        };
                        readonly why: {
                            readonly type: "string";
                            readonly description: "Why it is wrong and what it costs, with what the check found.";
                        };
                        readonly fix: {
                            readonly type: "string";
                            readonly description: "How to fix it.";
                        };
                        readonly lenses: {
                            readonly type: "array";
                            readonly items: {
                                readonly type: "string";
                            };
                            readonly description: "The lenses that raised it, by name.";
                        };
                    };
                    readonly required: readonly ["severity", "title", "why", "lenses"];
                    readonly additionalProperties: false;
                };
            };
        };
        readonly required: readonly ["item", "findings"];
        readonly additionalProperties: false;
    };
};
/**
 * The tool's arguments checked: the item must be one on record whose flow has a critique step; each finding needs a
 * severity, a title, why and the lenses that raised it. A finding that lacks one is left out and said; the rest go.
 */
export declare function readFindings(args: unknown, items: readonly WorkItem[], flows: readonly CoachFlow[], at: string, turn: number): {
    event?: FindingsEvent;
    errors: string[];
};
/** What gemworks recommends for a finding: must and should are taken, a matter of taste left for later (fixed is the person's alone). */
export declare function recommended(f: Pick<Finding, "severity">): Verdict;
/** The person's word on each finding of a critique (an item's findings event, by its time), from every session: the newest of each. */
export declare function picksOf(sessions: readonly SessionSummary[], item: string, critique: string): Map<string, TriagePick>;
/** The findings of a critique the person has not had their word on yet, in its order. */
export declare function untriaged(critique: FindingsEvent, picks: ReadonlyMap<string, TriagePick>): Finding[];
/** The item with its critique step met — by gemworks: every finding triaged, or none to triage — where it then stands. */
export declare function critiqueMet(item: WorkItem, flow: CoachFlow, at: string, turn: number): ItemEvent | undefined;
/**
 * The item with its critique not run because the background critique is switched off: where it stands is unchanged, and
 * the record says so — its sheet reads 关着没审, the audit owes nothing for it, and switching the critique back on does
 * not go back over it.
 */
export declare function unreviewedEvent(item: WorkItem, at: string, turn: number): ItemEvent;
/**
 * The person's word on findings of an item's critique, as events: one triage event; for each finding taken a work item
 * made of it on the item's own flow (its title the finding's, its goal the fix), for each left for later one put
 * aside — each a part of the item, listed under it; and, once every finding has the person's word, the item with its
 * critique step met: sent back to its rework step when it took any (改完再回到验收: the work, then its check again), and
 * taken up again if it was closed. A finding not in the critique, or already triaged, is left as it was.
 */
export declare function triageEvents(item: WorkItem, flow: CoachFlow, critique: FindingsEvent, picks: readonly {
    finding: string;
    verdict: Verdict;
}[], before: ReadonlyMap<string, TriagePick>, at: string, turn: number, newId: (n: number) => string): SessionEvent[];
/** A work item's critique with findings still waiting on the person's word. */
export interface PendingTriage {
    item: WorkItem;
    critique: FindingsEvent;
    picks: Map<string, TriagePick>;
    left: Finding[];
}
/** The items, on their way or closed (not dropped), whose newest critique has findings the person has not had their word on. */
export declare function pendingTriage(sessions: readonly SessionSummary[], items: readonly WorkItem[]): PendingTriage[];
