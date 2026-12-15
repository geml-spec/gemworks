/** The directory under the project's shared `.geml/` that holds the logs, and the ignore file that keeps them out of git. */
export declare const SESSIONS_DIR = "sessions";
export declare const SESSIONS_GITIGNORE = "*\n";
export type SessionEvent = 
/** `backfilled`: read from the host's own transcript after the fact (transcript.ts), not recorded as it happened; `scheduled`: a scheduled task's session, by name. */
{
    t: "session";
    id: string;
    host: string;
    at: string;
    branch?: string;
    checkout?: string;
    backfilled?: boolean;
    scheduled?: string;
}
/** `uuid`: the prompt's row in the host's transcript, where known; `kind`: whose the prompt was when not the person's. */
 | {
    t: "prompt";
    turn: number;
    at: string;
    text: string;
    uuid?: string;
    backfilled?: boolean;
    kind?: "scheduled" | "peer";
} | {
    t: "answer";
    turn: number;
    at: string;
    text: string;
}
/**
 * A decision, and whose it is (`by`, DecidedBy): the person's words for it (`said`), or their press (`pressed`). An
 * event written before `by` was reads as the person's press when its text is one of the session's prompts — a press
 * says its words as the prompt and records them as the decision — and as the model's otherwise. `item`: the work
 * item it was made on, where the note said (core/brief.ts gathers an item's decisions by it).
 */
 | {
    t: "decision";
    turn: number;
    at: string;
    text: string;
    by?: DecidedBy;
    said?: string;
    pressed?: boolean;
    item?: string;
} | {
    t: "file";
    turn: number;
    at: string;
    path: string;
    branch?: string;
} | {
    t: "commit";
    turn: number;
    at: string;
    sha: string;
    subject: string;
    branch?: string;
}
/**
 * A work item the turn was about, as the model reported it (the work tool) or a press set it: which flow, the steps whose
 * leave requirement is met (`met`; an event written before steps were met names only `state`), the step it stands at,
 * what it still needs, what comes next and what it should be at the end. The newest event of an id, in any session, is
 * the item as it stands. `parent` and `finding`: an item made from a finding of another's critique, the person taking
 * it (core/critique.ts triageEvents) — the item and the finding's id in its critique. `unreviewed`: its critique came
 * due while the background critique was switched off, so it was not critiqued. `answered`: the items of its steps'
 * checklists answered so far (Answered); an event that names none leaves the earlier ones standing. `accepted`: its
 * acceptance lines with the evidence of each (Accepted), kept the same way.
 */
 | {
    t: "item";
    turn: number;
    at: string;
    id: string;
    flow: string;
    title: string;
    state: string;
    needs: string;
    goal: string;
    status: ItemStatus;
    met?: MetStep[];
    next?: string;
    parent?: string;
    finding?: string;
    unreviewed?: boolean;
    answered?: Answered[];
    accepted?: Accepted[];
    owes?: string[];
}
/**
 * A question the turn ends with, as the model registered it (the ask tool) on a host with no status band: what the
 * GEML board lists under 等你 until the session's next prompt, which answers it or leaves it for the model to ask again.
 */
 | {
    t: "ask";
    turn: number;
    at: string;
    question: string;
    options: string[];
    recommended?: string;
    item?: string;
}
/**
 * A work item's critique handed back (the findings tool, core/critique.ts): the findings its lenses raised, merged and
 * checked. The newest of an item, in any session, is its critique as it stands. `size`: how big the model measured the
 * item's results, which set how many lenses ran.
 */
 | {
    t: "findings";
    turn: number;
    at: string;
    item: string;
    findings: FindingRecord[];
    size?: CritiqueSize;
}
/**
 * The person's word on findings of a work item's critique (core/critique.ts): each taken (a work item made of it,
 * `child`), declined, or left for later (a work item put aside). `critique`: the findings event's time, so a later
 * critique of the item starts untriaged.
 */
 | {
    t: "triage";
    turn: number;
    at: string;
    item: string;
    critique: string;
    picks: TriagePick[];
}
/**
 * What one of a work item's critique subagents cost when its run ended (core/critique.ts spendOf): its tokens weighed
 * by price, cache reads a tenth. A project's critiques stop for the day once its spend reaches the daily limit.
 */
 | {
    t: "spend";
    turn: number;
    at: string;
    item: string;
    agent: string;
    tokens: number;
};
/** How big a critique's work item is, as the model measured it: small, medium, large (docs/critique.zh.md §3.4). */
export type CritiqueSize = "small" | "medium" | "large";
/** How the person took a finding: taken, declined, later, or already fixed; the work item made of it when one was. */
export type Verdict = "take" | "decline" | "later" | "fixed";
export interface TriagePick {
    finding: string;
    verdict: Verdict;
    child?: string;
}
/** A finding as the record keeps it (core/critique.ts Finding). */
export interface FindingRecord {
    id: string;
    severity: "must" | "should" | "taste";
    title: string;
    why: string;
    where?: string;
    fix?: string;
    lenses: string[];
}
/**
 * Whose a decision is: `person` — their press, or their own words (`said`) found in a prompt they typed in the session
 * that recorded it; `model` — a model's note with no such words. Only the person's are passed on as theirs.
 */
export type DecidedBy = "person" | "model";
/** Where a work item stands: on its way, put aside by the person, finished, or given up. */
export type ItemStatus = "open" | "held" | "done" | "dropped";
/**
 * A step whose leave requirement is met: when, in which turn, and how — a step the person judges by their words or
 * their press (`said` then holds the button's words); a fact step by what proves it as the model gave it
 * (`evidence`), and the run this session saw that matches it (`seen`). `heard`: whether the words the model gave for a
 * step the person judges were found in the person's prompts (left out where they were never checked).
 */
export interface MetStep {
    step: string;
    at: string;
    turn: number;
    said?: string;
    pressed?: boolean;
    heard?: boolean;
    evidence?: string;
    seen?: SeenRun;
}
/**
 * One item of a step's checklist answered on a work item (core/work.ts CoachState.checklist): which step's, which item
 * of it, the answer, and the person's own words for it (`said`) with whether they were found in their prompts
 * (`heard`; left out where they were never checked). Kept on the item itself, not on the step met: a way back takes
 * the step met away and leaves what was answered.
 */
export interface Answered {
    step: string;
    item: string;
    answer: string;
    at: string;
    turn: number;
    said?: string;
    heard?: boolean;
}
/** Where a check ran, from the weakest to the strongest: unit tests, against stubs, the real thing locally, production. */
export declare const ENVIRONMENTS: readonly ["unit", "stub", "local", "production"];
export type Environment = (typeof ENVIRONMENTS)[number];
/** The four in the person's words, as keys of the text table. */
export declare const ENVIRONMENT_WORDS: Readonly<Record<string, string>>;
/** Whether `a` is weaker than `b`. */
export declare const weaker: (a: Environment, b: Environment) => boolean;
/**
 * One acceptance line of a work item and what proves it: the line in the model's words (what it is kept under), the
 * evidence as the model gave it ("" while there is none), the environment the model says the check ran in (never
 * checked: gemworks cannot tell a stub from the real thing), and the run this session saw that the evidence names.
 */
export interface Accepted {
    line: string;
    evidence: string;
    at: string;
    turn: number;
    environment?: Environment;
    seen?: SeenRun;
}
/** Two lists of acceptance lines as one, in the order first reported: the newest report of each line. */
export declare function mergeAccepted(a: readonly Accepted[] | undefined, b: readonly Accepted[] | undefined): Accepted[];
/**
 * Two lists of answers as one: the newest answer of each item of each step. An event that names none (a press, a hold,
 * one an earlier version wrote) takes nothing back: what was answered before it still holds.
 */
export declare function mergeAnswered(a: readonly Answered[] | undefined, b: readonly Answered[] | undefined): Answered[];
/** A command this session ran and how it ended: what a fact step's evidence is checked against. */
export interface SeenRun {
    command: string;
    exit: number;
    at: string;
}
/** A host's name for people: the session tab, the decisions beside a prompt, the board page, an export; a host it does not know, as recorded. */
export declare function hostName(host: string): string;
/** A log's file name: the host and the session's id, neither able to leave the directory. */
export declare function logName(host: string, id: string): string;
/** The name an earlier log had (plain JSON lines): read, and carried into the GEML one when the session writes next. */
export declare function legacyLogName(host: string, id: string): string;
/** Whether a directory entry is a log: a GEML one, or an earlier .jsonl one with no GEML one beside it. */
export declare function isLogName(name: string, names: readonly string[]): boolean;
/** The events of a log (its events block, or every line of an earlier log); a line that is no event (one cut short while its session wrote it) is left out. */
export declare function parseLog(text: string): SessionEvent[];
/** A log document holding `events`, one JSON event a line in its events block. */
export declare function formatLog(events: readonly SessionEvent[]): string;
/** The log with `events` added at the end of its events (an earlier log comes out as a GEML one). */
export declare function appendEvents(text: string, events: readonly SessionEvent[]): string;
/** The turn the next prompt opens: one past the last one the log holds. */
export declare function nextTurn(events: readonly SessionEvent[]): number;
/** The turn now under way: the last prompt's. */
export declare function currentTurn(events: readonly SessionEvent[]): number;
/**
 * A prompt the person pressed (an option the plugin said into the conversation as theirs), as it entered: the next turn,
 * and the decisions the press made, theirs, under it. Words already the last prompt, seconds before (the same prompt
 * recorded by its hook as well), add only the decisions.
 */
export declare function pressedPrompt(events: readonly SessionEvent[], text: string, at: string, decisions?: readonly string[], uuid?: string): SessionEvent[];
/** `gist`: the answer's first sentence, kept by a reader that lets the answer itself go. */
/** A work item a turn moved: the steps it met in that turn (with their words or press), where the item then stood, and when. */
export interface TurnMove {
    id: string;
    title: string;
    flow: string;
    state: string;
    met: MetStep[];
    status: ItemStatus;
    at: string;
}
/** `byPerson`: of `decisions`, the ones that are the person's own (DecidedBy); the rest a model recorded. */
export interface SessionTurn {
    turn: number;
    at: string;
    prompt: string;
    answer?: string;
    gist?: string;
    decisions: string[];
    byPerson?: string[];
    uuid?: string;
    backfilled?: boolean;
    kind?: "scheduled" | "peer";
    moved?: TurnMove[];
}
/** A decision as a session's record holds it: when, in which turn, and whose (DecidedBy). */
export interface Decision {
    turn: number;
    at: string;
    text: string;
    by: DecidedBy;
    said?: string;
    pressed?: boolean;
    item?: string;
}
/** One session as the record holds it: who, where, when, and what it asked, decided and made. */
export interface SessionSummary {
    id: string;
    host: string;
    branch?: string;
    checkout?: string;
    /** Read from the host's transcript after the fact; `scheduled` names the task whose session it was. */
    backfilled?: boolean;
    scheduled?: string;
    started: string;
    last: string;
    turns: SessionTurn[];
    decisions: Decision[];
    files: {
        path: string;
        at: string;
        branch?: string;
    }[];
    commits: {
        sha: string;
        subject: string;
        at: string;
        branch?: string;
    }[];
    /** The work items it reported, the newest event of each. */
    items?: Extract<SessionEvent, {
        t: "item";
    }>[];
    /** The questions its last turn ended with (the ask tool, on a host with no status band); gone at its next prompt. */
    asks?: Extract<SessionEvent, {
        t: "ask";
    }>[];
    /** The critiques it handed back, the newest of each item. */
    findings?: Extract<SessionEvent, {
        t: "findings";
    }>[];
    /** The person's word on critiques' findings, every one in order. */
    triages?: Extract<SessionEvent, {
        t: "triage";
    }>[];
    /** What its critique subagents cost, one event a subagent's run. */
    spends?: Extract<SessionEvent, {
        t: "spend";
    }>[];
}
/** A log read as one session; undefined for a log with no session line. */
export declare function summarize(events: readonly SessionEvent[]): SessionSummary | undefined;
/** The prompts the person gave in a session: the ones they typed or pressed, not a scheduled task's or another session's. */
export declare function personPrompts(events: readonly SessionEvent[]): string[];
/** Whether `said` is the person's own words: found in one of the prompts they gave. */
export declare function saidByPerson(said: string, prompts: readonly string[]): boolean;
/** A note read: the decisions to record and whose each is, the lines left out as status, and the choices recorded as the model's because the person's words were not found. */
export interface NoteRead {
    decided: {
        text: string;
        by: DecidedBy;
        said?: string;
    }[];
    status: string[];
    unfound: string[];
    item?: string;
}
/** A note's decisions as this session's events, under the turn under way; each on the work item the note named, if it named one. */
export declare function noteEvents(note: NoteRead, turn: number, at: string): SessionEvent[];
/**
 * The note tool's arguments read against the person's prompts in this session: `decisions` are the model's, `theirs`
 * the person's when their words (`said`) are found in one of those prompts, the model's otherwise. A line that records
 * status rather than a decision is left out.
 */
export declare function readNote(args: unknown, prompts: readonly string[]): NoteRead;
/** What the note tool answers, on every host alike. */
export declare function noteReply(r: NoteRead): string;
/** How close in time two prompts with the same words are one prompt recorded twice (live, and read back from the transcript): the same moment, seconds apart; a person repeats a sentence minutes apart. */
export declare const SAME_PROMPT_MS = 30000;
/**
 * A session's events with turns read from its transcript put before the ones
 * it recorded live: the earlier turns, numbered from 1, go after the session
 * line, and every turn recorded live moves up by as many. An earlier turn
 * whose prompt is already there (the same words within five minutes) is left
 * out, so reading the transcript again adds nothing.
 */
export declare function withEarlierTurns(events: readonly SessionEvent[], earlier: readonly SessionEvent[]): SessionEvent[];
/** Another session's decision, whose it is (DecidedBy) and how the person gave it: their words (`said`) or their press. */
export interface SharedDecision {
    text: string;
    at: string;
    session: string;
    host: string;
    branch?: string;
    by: DecidedBy;
    said?: string;
    pressed?: boolean;
}
/** The other sessions' decisions recorded after `since` (all of them when null), oldest first, at most `limit` (the newest kept). */
export declare function decisionsSince(sessions: readonly SessionSummary[], ownId: string, since: string | null, limit?: number): SharedDecision[];
/** The files the sessions changed, each with the sessions that changed it; more than one is a clash to settle before merging. Newest first. */
export declare function filesBySession(sessions: readonly SessionSummary[]): {
    path: string;
    at: string;
    sessions: string[];
}[];
/** The tool every host lists for the model to record a turn's conclusions and decisions in its session's log. */
export declare const NOTE_TOOL: {
    readonly name: "note";
    readonly description: "Record this turn's decisions in the project's shared session record, so the project's other sessions (on other branches, worktrees and tools) know them. A decision is a choice that changes what comes next, or a finding the other sessions would otherwise discover again. A choice the person made goes in `theirs`, with their own words for it in `said` as they gave them in a prompt of this session: it is recorded as the person's only when those words are found there, and as yours otherwise. Your own conclusions, findings and the choices you made for them go in `decisions`. Never status (what was pushed, synced, committed, merged, built, or what a version does), progress or plans: git, the board and the journal hold those. Call it once before the turn ends, each decision a short sentence that stands on its own.";
    readonly inputSchema: {
        readonly type: "object";
        readonly properties: {
            readonly decisions: {
                readonly type: "array";
                readonly items: {
                    readonly type: "string";
                };
                readonly description: "Your own conclusions, findings and the choices you made for the person, one short sentence each.";
            };
            readonly theirs: {
                readonly type: "array";
                readonly items: {
                    readonly type: "object";
                    readonly properties: {
                        readonly text: {
                            readonly type: "string";
                            readonly description: "The choice, one short sentence.";
                        };
                        readonly said: {
                            readonly type: "string";
                            readonly description: "The person's own words for it, as they gave them in a prompt of this session.";
                        };
                    };
                    readonly required: readonly ["text", "said"];
                    readonly additionalProperties: false;
                };
                readonly description: "The choices the person made, each with their own words.";
            };
            readonly item: {
                readonly type: "string";
                readonly description: "The work item these decisions were made on, by its id (listed beside the person's prompt); leave it out when they are about none. An item's brief is put together from the decisions that name it.";
            };
        };
        readonly additionalProperties: false;
    };
};
/** What the model is told once, in the system prompt, about the project's other sessions. */
export declare const SESSIONS_PROMPT = "Gemworks: this project is worked on in several sessions at once, on other branches, worktrees and tools. When a turn reaches a decision the other sessions should know \u2014 a choice the person made that changes what comes next, or a finding they would otherwise discover again \u2014 record it with the gemworks `note` tool before the turn ends, one short sentence each: the person's choices with their own words, yours and your findings apart; never status (pushed, synced, committed, what a version does) or plans. Decisions the other sessions recorded arrive beside the person's prompts, marked [gemworks]: the person's own apart from the ones only a model recorded, which are for reference and not the person's word.";
/**
 * Whether a line records status rather than a decision: a version and what
 * it does, something pushed, synced, committed, merged, released or built, a
 * test count. Git, the board and the journal hold those; the record does not.
 */
export declare function isStatusLine(text: string): boolean;
/** Whether an answer puts a question off rather than answering it (暂不, later): no decision to record. */
export declare function isDeferral(label: string): boolean;
/**
 * The other sessions' decisions as the line beside a prompt says them: the person's first, with how they gave each; then
 * the ones only a model recorded, marked as reference — a model's note is never passed on as the person's word.
 */
export declare function decisionsContext(decisions: readonly SharedDecision[], label: (d: SharedDecision) => string): string;
