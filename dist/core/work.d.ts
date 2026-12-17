import { type Judge, type Progress } from "./progress.js";
import { type Accepted, type Answered, type Environment, type ItemStatus, type MetStep, type SeenRun, type SessionEvent, type SessionSummary } from "./session-log.js";
/** The light flows, by file name: the bundled `coach/<name>.geml`, or the project's own `.geml/coach/<name>.geml`. */
export declare const COACH_FLOWS: readonly ["design", "feature", "bugfix", "optimize", "incident", "review", "research", "refactor", "docs", "analysis"];
/**
 * A state: its words, what it needs to be left (its `description`), who judges that, what the step prevents, and for a
 * step the person judges the two words of its buttons (null: 好了 / 没好). `checklist`: the things the step asks to be
 * answered one by one before it is left, each by its own id and title; a work item keeps the answer of each (Answered).
 */
export interface CoachState {
    id: string;
    title: string;
    need: string;
    final: boolean;
    judge: Judge;
    prevents: string;
    answers: readonly [string, string] | null;
    expires?: boolean;
    background?: boolean;
    since?: string;
    checklist?: readonly ChecklistItem[];
    environment?: Environment;
}
/** One thing a step's checklist asks: its id (what an answer is kept under) and its words. */
export interface ChecklistItem {
    id: string;
    title: string;
}
/** A way between states; `back` when it does not go on to the next state in order (a way back, drawn dashed). */
export interface CoachEdge {
    from: string;
    to: string;
    label: string;
    back: boolean;
}
/** A step of the shipped flow that a project's own flow lacks: what it is, and the project's step it would come back after. */
export interface MissingStep {
    id: string;
    title: string;
    need: string;
    judge: Judge;
    prevents: string;
    after: string;
}
/**
 * A flow: its name (the file's), its title, its states and ways; `diff` how a project's own flow differs from the
 * shipped one, by step titles; `missing` the shipped flow's steps it lacks, each with where it would go back.
 */
export interface CoachFlow {
    name: string;
    title: string;
    states: CoachState[];
    edges: CoachEdge[];
    diff?: {
        added: string[];
        removed: string[];
    };
    missing?: MissingStep[];
}
export type ItemEvent = Extract<SessionEvent, {
    t: "item";
}>;
/** A work item as it stands: the newest event of its id, from whichever session reported it; `met` the steps met, `next` what the model will do next. */
export interface WorkItem {
    id: string;
    flow: string;
    title: string;
    state: string;
    needs: string;
    goal: string;
    status: ItemStatus;
    at: string;
    session: string;
    met: MetStep[];
    next: string;
    parent?: string;
    finding?: string;
    unreviewed?: true;
    answered?: Answered[];
    accepted?: Accepted[]; /** The steps the person sent it back to that it would not have owed (stepOwed): owed from then on. */
    owes?: string[]; /** The step it stands at, at most, while it has parts still to fix (workItemsOf): its rework step. Worked out, never recorded. */
    holds?: string;
}
/**
 * Whether the item owes a background step (the critique). A step the flow gained on a day (`since`, YYYY-MM-DD) is owed
 * only by an item that met the step before it on that day or later: one already past it is not critiqued, and its sheet
 * and the flow tab count no gap for it. An item not yet there owes it.
 */
export declare function backgroundOwed(item: Pick<WorkItem, "met">, flow: Pick<CoachFlow, "states">, step: CoachState): boolean;
/**
 * Whether the item owes a step. A step the flow gained on a day (`since`) is not owed by an item that was past its
 * place before that day: a background step as backgroundOwed has it; any other step when the item met the step before
 * it, or a step after it, before that day. Not owed, it is never skipped, counts no gap and no skip toward taking the
 * step out. An item with neither met owes it (it is not yet there), and a step with no `since` is owed by every item.
 * So is a step the person sent the item back to or past (`owes`): going back is asking for it.
 */
export declare function stepOwed(item: Pick<WorkItem, "met" | "owes">, flow: Pick<CoachFlow, "states">, step: CoachState): boolean;
/** Where the board looks when a work item's arrow is pressed: its flow first, the item marked. */
export interface CoachFocus {
    flow: string;
    id: string;
}
/**
 * A flow file read: its states in their order, its ways; undefined for a file with no statechart diagram in it. A state
 * that does not say who judges it, what it prevents, its buttons' words or its checklist takes them from `reference`'s state of the
 * same id (a project's own flow, from the one the plugin ships); a state with neither is the model's to judge.
 */
export declare function readCoachFlow(name: string, text: string, reference?: CoachFlow): CoachFlow | undefined;
/**
 * The steps an event has met: the ones it names, or for an event that names only the state it stood in (written before
 * steps were met), every step before that state — every step, when that state is final.
 */
export declare function metOf(e: Pick<ItemEvent, "state" | "met" | "at" | "turn">, flow: CoachFlow | undefined): MetStep[];
/** Where an item stands on its flow (progress.ts); `running` the fact steps a check is under way for. */
export declare function itemProgress(item: Pick<WorkItem, "met" | "owes" | "holds">, flow: CoachFlow, running?: ReadonlySet<string>): Progress;
/**
 * An item's parts: the work items made of the findings of its critique the person took or left for later, or taken out
 * together into it (拿出来做) — each still a work item, listed under the item instead of on its own; none given up.
 */
export declare function partsOf<I extends Pick<WorkItem, "parent" | "status">>(items: readonly I[], id: string): I[];
/** The items standing on their own: every one but the parts of an item on the list, which are listed under it. */
export declare function ownItems<I extends Pick<WorkItem, "id" | "parent">>(items: readonly I[]): I[];
/**
 * The step an item with parts still to fix stands at, at most: where the step after its critique goes back to (改完再回到
 * 验收: the work step, then its check again). None for a flow with no critique, or no way back from the step after it.
 */
export declare function reworkStep(flow: Pick<CoachFlow, "states" | "edges">): CoachState | undefined;
/** The steps still met by an item sent back to its rework step: those before it, and its critique, which is not run again. */
export declare function sentBack(met: readonly MetStep[], flow: Pick<CoachFlow, "states" | "edges">): MetStep[];
/** A step's checklist on an item: each thing it asks, with the item's answer where it gave one. */
export interface ChecklistRow {
    id: string;
    title: string;
    answered?: Answered;
}
/** The item's checklists, by step in the flow's order: each step that has one, every thing it asks, answered or not. */
export declare function checklistsOf(item: Pick<WorkItem, "answered">, flow: Pick<CoachFlow, "states">): {
    step: CoachState;
    rows: ChecklistRow[];
}[];
/** The environment an acceptance line is to be proved in when its step names none: the real thing, locally. */
export declare const DEFAULT_ENVIRONMENT: Environment;
/** The checklist item whose answer says how the item is accepted: an item that answered it is expected to report lines. */
export declare const ACCEPTANCE_ITEM = "acceptance";
/** The step an item's acceptance lines are proved at: the flow's first step that a fact meets. */
export declare const acceptanceStep: (flow: Pick<CoachFlow, "states">) => CoachState | undefined;
/** An acceptance line as it stands: `none` with no evidence, `weak` proved in an environment below the step's, else `ok`. */
export interface AcceptanceRow extends Accepted {
    state: "none" | "weak" | "ok";
}
/**
 * The item's acceptance: the step it is proved at, the weakest environment that step takes, each line with how it
 * stands, and whether lines are expected of it (it answered how it is accepted).
 */
export declare function acceptanceOf(item: Pick<WorkItem, "accepted" | "answered">, flow: Pick<CoachFlow, "states">): {
    step: CoachState | undefined;
    threshold: Environment;
    rows: AcceptanceRow[];
    expected: boolean;
};
/** The things a step's checklist asks that the item has not answered. */
export declare function unanswered(item: Pick<WorkItem, "answered">, step: CoachState): ChecklistItem[];
/** The work items the sessions reported, the newest event of each id, newest first; the steps an older event met read from its state. */
export declare function workItemsOf(sessions: readonly SessionSummary[], flows?: readonly CoachFlow[]): WorkItem[];
/** The tool the model reports a turn's work items with. */
export declare const WORK_TOOL: {
    readonly name: "work";
    readonly description: "Report, before the turn ends, the work items this turn was about, so the board shows the person where each stands: each a thing the person wants done (a new design, a new feature, a bugfix, an optimization), the flow that fits it, every step whose leave requirement is met now (where it stands follows from them, so steps may be skipped), what it still needs, what you will do next, and what it should be at the end. Update an item on the way by its id (listed beside the person's prompt); report a new one without an id. One turn may be about several items; a turn about none reports nothing.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly items: {
                readonly type: "array";
                readonly items: {
                    readonly type: "object";
                    readonly properties: {
                        readonly id: {
                            readonly type: "string";
                            readonly description: "An item already on the way, by its id; leave it out for a new one.";
                        };
                        readonly title: {
                            readonly type: "string";
                            readonly description: "What the item is, in a few words of the person's language.";
                        };
                        readonly flow: {
                            readonly type: "string";
                            readonly description: "The flow it belongs to, by its name: design 新设计, feature 新功能, bugfix, optimize 优化, incident 线上事故, review 代码审查, research 调研选型, refactor 重构, docs 文档, analysis 数据分析, or one the project added (the flows are listed once).";
                        };
                        readonly met: {
                            readonly type: "array";
                            readonly items: {
                                readonly type: "string";
                            };
                            readonly description: "Every step whose leave requirement is met now, by the id or title the flow lists; a way back is the same list with the later steps left out. Leave it out on an update to keep what was met.";
                        };
                        readonly said: {
                            readonly type: "string";
                            readonly description: "The person's own words, this turn, that meet a step they judge (marked you), e.g. 「好了」. Needed when met newly names such a step; without their words leave the step for their press.";
                        };
                        readonly answered: {
                            readonly type: "array";
                            readonly description: "The things of a step's checklist (listed with the flows as [id title, …]) answered this turn, one entry each: record an answer as soon as the person gives it, whether or not the step is met yet. An item answered again takes the new answer; one left out keeps what it had.";
                            readonly items: {
                                readonly type: "object";
                                readonly properties: {
                                    readonly step: {
                                        readonly type: "string";
                                        readonly description: "The step whose checklist it is, by id or title; may be left out when only one step of the flow asks this item.";
                                    };
                                    readonly item: {
                                        readonly type: "string";
                                        readonly description: "The checklist item, by the id or title the flow lists.";
                                    };
                                    readonly answer: {
                                        readonly type: "string";
                                        readonly description: "The answer, one or two sentences in the person's language, standing on its own.";
                                    };
                                    readonly said: {
                                        readonly type: "string";
                                        readonly description: "The person's own words for it, as they gave them in a prompt of this session; leave it out when the answer is your own conclusion.";
                                    };
                                };
                                readonly required: readonly ["item", "answer"];
                                readonly additionalProperties: false;
                            };
                        };
                        readonly accepted: {
                            readonly type: "array";
                            readonly description: "The item's acceptance lines, one entry each: what has to hold for the work to be accepted, as settled with the person. Report a line as soon as it is known, with empty evidence until it is checked; a line reported again (the same words) takes the new evidence and environment.";
                            readonly items: {
                                readonly type: "object";
                                readonly properties: {
                                    readonly line: {
                                        readonly type: "string";
                                        readonly description: "The acceptance line, one short sentence in the person's language; the same words each time it is reported.";
                                    };
                                    readonly evidence: {
                                        readonly type: "string";
                                        readonly description: "What proves this line: the check as it ran — the command in backticks and its result — or what was looked at. Empty while it is not checked.";
                                    };
                                    readonly environment: {
                                        readonly type: "string";
                                        readonly enum: readonly ["unit", "stub", "local", "production"];
                                        readonly description: "Where the check really ran, the weakest that applies: unit (unit tests), stub (against stubs, mocks or fixtures, or read from code without running it), local (the real thing run locally), production (the live system). Needed with evidence.";
                                    };
                                };
                                readonly required: readonly ["line"];
                                readonly additionalProperties: false;
                            };
                        };
                        readonly evidence: {
                            readonly type: "string";
                            readonly description: "What proves a step marked (fact) that met newly names: the check as it ran — the command in backticks and its result (`npm test` exit 0), the CI run, the numbers measured. It goes on the item's sign-off sheet beside the run gemworks saw.";
                        };
                        readonly next: {
                            readonly type: "string";
                            readonly description: "What you will do next for it: one short sentence in the person's language, as it would follow 「下一步：」 on the board.";
                        };
                        readonly needs: {
                            readonly type: "string";
                            readonly description: "What it still needs to leave the step it stands at: one short phrase, in the person's language.";
                        };
                        readonly goal: {
                            readonly type: "string";
                            readonly description: "What it should be at the end: one short sentence, in the person's language.";
                        };
                        readonly status: {
                            readonly type: "string";
                            readonly enum: readonly ["open", "done", "dropped"];
                            readonly description: "done once the person said it is, or for a part to fix (listed under its item), once it is fixed; dropped when given up; open to take up again one that was closed. Left out: a new item is open, one on record keeps how it stands.";
                        };
                    };
                    readonly required: readonly ["title", "flow"];
                    readonly additionalProperties: false;
                };
            };
        };
        readonly required: readonly ["items"];
        readonly additionalProperties: false;
    };
};
/** What the model is told when a turn that changed things ends with no work item reported: once, then the turn ends. */
export declare const WORK_REMINDER = "Gemworks: this turn changed things but reported no work item. Before ending, call the gemworks `work` tool with the work items this turn was about (update one on the way by its id, report a new one without), then end the turn.";
/** What the model is told once about the work tool, with the flows' states. */
export declare function workPrompt(flows: readonly CoachFlow[]): string;
/** The line beside a prompt: the work items on the way, by id, so the model updates them rather than reporting them anew. */
export declare function workContext(items: readonly WorkItem[], flows: readonly CoachFlow[], limit?: number): string[];
/**
 * The tool's items checked against the flows and the items on the way: the
 * events to write and what was wrong with the rest. A step may be named by its
 * id or its title; `met` lists every step met now (left out, an update keeps
 * what was met; an older caller's `state` meets every step before it). `answered`
 * records the things of a step's checklist answered now, each kept on the item
 * with the earlier ones; with `prompts`, whether the words given as the person's
 * are found there. A step
 * the person judges, newly met, needs their words in `said`. Every step met, or
 * a final one named, finishes the item; an id must be one on the way. `newId`
 * names a new item. A fact step newly met keeps the item's `evidence` and the
 * run of `runs` (this session's, oldest first) it names. A step the person
 * judges, newly met by their words, records whether those words are found in
 * `prompts` (the person's in this session); given none, it records nothing.
 */
export declare function workEvents(args: Record<string, unknown>, flows: readonly CoachFlow[], items: readonly WorkItem[], at: string, turn: number, newId: (n: number) => string, runs?: readonly SeenRun[], prompts?: readonly string[]): {
    events: ItemEvent[];
    errors: string[];
};
/**
 * The run evidence names: the newest of `runs` whose command the evidence
 * holds, or that holds a backticked command of the evidence; undefined for none.
 */
export declare function seenIn(evidence: string, runs: readonly SeenRun[]): SeenRun | undefined;
/**
 * The ways back a step offers the person to choose between: its edges to an earlier step, each named and each to a step
 * of its own. Fewer than two, or one with no name to put on a button, is no choice: none are offered.
 */
export declare function waysBack(flow: Pick<CoachFlow, "states" | "edges">, step: string): CoachEdge[];
/**
 * A press on a step the person judges: `yes` meets it, with the button's words
 * when given; no takes the item back the way the step's first way back goes
 * (every step from there on unmet), or the way back to `to` where the person chose one of several (a `to` that is
 * none of the step's ways back is not followed), or unmeets the step itself where it has none.
 */
export declare function pressEvent(item: WorkItem, flow: CoachFlow, step: string, yes: boolean, at: string, turn: number, label?: string, to?: string): ItemEvent;
/** The person putting an item aside, or taking it up again: the item as it stands, with that status. */
export declare function holdEvent(item: WorkItem, held: boolean, at: string, turn: number): ItemEvent;
/**
 * The person's word on an item, as this session's event: taken over (`open`: the newest event names the session an
 * item is on, so it is this one's from now), closed as done, or dropped — another session's too, and one whose session
 * has ended, which would never close it itself.
 */
export declare function closeEvent(item: WorkItem, status: "open" | "done" | "dropped", at: string, turn: number): ItemEvent;
/**
 * 拿出来做: parts left for later made the parts of a new work item (`id`, titled and aimed by the caller) on their
 * flow, at its first step, so what it asks is answered once for all of them; each part to fix now, under the new item.
 */
export declare function takeOutEvents(parts: readonly WorkItem[], flow: CoachFlow, made: {
    id: string;
    title: string;
    goal: string;
}, at: string, turn: number): ItemEvent[];
/** The work item a turn of this session is about: its last on the way (the one whose step's practices go beside the prompt). */
export declare function turnItem(items: readonly WorkItem[], session: string): WorkItem | undefined;
/**
 * The work item a rule reads for a call of this session: the one it was last about, open or not, and only while that
 * one is open. Not the last one on the way (turnItem): with the item just finished, an older one about something
 * else would hold the call.
 */
export declare function ruleItem(items: readonly WorkItem[], session: string): WorkItem | undefined;
