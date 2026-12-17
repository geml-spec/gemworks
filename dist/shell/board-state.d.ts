import type { Asked } from "../core/ask-tool.js";
import type { MemoryList } from "../store/memory.js";
import type { BoardHost } from "./board-host.js";
/** What the board keeps: JSON, as the bridge answers it. */
export type GemworksJson = null | boolean | number | string | readonly GemworksJson[] | {
    readonly [key: string]: GemworksJson;
};
export type GemworksTab = "sessions" | "flow" | "items" | "made" | "journal" | "tools";
/** How many of this session's turns the sessions tab draws, the newest; a press adds as many again. */
export declare const TURNS_SHOWN = 30;
export interface InitState {
    state: "running" | "done";
    done: number;
    total: number;
    failed: number;
}
/** A kept value's name and its initial, the plugin engine's atom. */
export interface Slot<T> {
    readonly ref: {
        readonly plugin: "gemworks";
        readonly key: string;
    };
    readonly initial: T;
}
/** A slot: pure, it builds a frozen description and calls nothing. */
export declare function slot<T>(key: string, initial: T): Slot<T>;
/** A slot's value, its initial while nothing is kept. */
export declare function read<T>($: Pick<BoardHost, "state">, slot: Slot<T>): Promise<T>;
/** A slot's value changed from what it is now; what was written. */
export declare function update<T>($: Pick<BoardHost, "state">, slot: Slot<T>, change: (value: T) => T): Promise<T>;
export declare const lensesSlot: Slot<GemworksJson>;
export declare const critiqueToldSlot: Slot<string[]>;
/** The project's own flows the model was asked, in this session, to draft new step names for. */
export declare const renameToldSlot: Slot<string[]>;
export declare const critiqueAgentsSlot: Slot<GemworksJson>;
export declare const critiqueRunsSlot: Slot<GemworksJson>;
export declare const critiqueHeldSlot: Slot<string[]>;
/** The start of the person's day, as an ISO time: the daily limit counts from it. */
export declare const outwardSlot: Slot<string[] | null>;
/** The tools whose `command` is a command line. */
export declare const madeOnlineSlot: Slot<{
    url: string;
    name?: string;
}[]>;
/** A turn's end, on a work item: the files it wrote that git does not keep get a version where their content changed, and each online document it wrote its next one. */
export declare const shellSlot: Slot<GemworksJson>;
export declare const problemSlot: Slot<string | null>;
export declare const nodeSlot: Slot<string | null>;
export declare const rootSlot: Slot<string | null>;
/** The commands this session ran and how each ended, the newest RUNS_KEPT: what a fact step's evidence is checked against. */
export declare const runsSlot: Slot<GemworksJson>;
export declare const deliveredSlot: Slot<string | null>;
/** Whether this conversation was told about the other sessions and the ask tool through a prompt's context: once, then again after a /clear or a compaction. */
export declare const toldSlot: Slot<boolean>;
/** Whether prompt.compose ran this session: then the system prompt carries those instructions itself, every turn, and no prompt need. */
export declare const composedSlot: Slot<boolean>;
/** Whether a plugin above gemworks keeps prompt.compose (probed once a session: true cut, false reaching, null not known). */
export declare const composeCutSlot: Slot<boolean | null>;
export declare const lastFileSlot: Slot<string | null>;
export declare const boardSlot: Slot<GemworksJson>;
export declare const tabSlot: Slot<GemworksTab>;
export declare const doneOpenSlot: Slot<boolean>;
/** Whether the work items tab lists the dropped work items, or only counts them. */
export declare const droppedOpenSlot: Slot<boolean>;
/** Whether 此刻 lists the branches and pull requests held back (已暂缓), or only counts them. */
export declare const heldOpenSlot: Slot<boolean>;
export declare const artifactMenuSlot: Slot<string | null>;
export declare const docsOpenSlot: Slot<boolean>;
/** 全部产物: every artifact the project's work made, as the bridge last read it; how the list stands. */
export declare const madeAllSlot: Slot<GemworksJson>;
export declare const madeViewSlot: Slot<{
    kind: string;
    shown: number;
    item: string | null;
}>;
export declare const madeElsewhereSlot: Slot<string[]>;
/** The project paths this turn wrote, made for a person: with no workflow journal to hold them, what the turn's end versions. */
export declare const madeHereSlot: Slot<string[]>;
/** Files handed to git commit as its message this turn: not artifacts, taken out again at the turn's end. */
export declare const notMadeSlot: Slot<string[]>;
/** The questions the model registered this turn (the ask tool): the band's once the turn ends. */
export declare const askedSlot: Slot<Asked[]>;
/** The questions the person's last prompt left open: the next reply's band asks them again, after its own. */
export declare const leftAsksSlot: Slot<Asked[]>;
/** The questions answered since the last reply: a reply that registers one again, not having seen the answer (it waited in the queue), does not ask it again. */
export declare const answeredSlot: Slot<string[]>;
export declare const flowStateSlot: Slot<string | null>;
export declare const flowSwitchSlot: Slot<boolean>;
export declare const toolQuerySlot: Slot<string>;
export declare const toolMenuSlot: Slot<string | null>;
export declare const toolNamingSlot: Slot<string | null>;
export declare const toolsOpenSlot: Slot<GemworksJson>;
/** The usage book as last stored (null before it is read), and what this session added since. */
export declare const usageBookSlot: Slot<GemworksJson>;
export declare const usagePendingSlot: Slot<GemworksJson>;
export declare const dismissedSlot: Slot<GemworksJson>;
/** The last turn's judgement (Judgement), or null. */
export declare const judgedSlot: Slot<GemworksJson>;
/** The work item's to-do count as the last refresh or board answer carried it (spec §7.2); null when that work item is no media entry. */
export declare const todoSlot: Slot<GemworksJson>;
/** Why the last board request brought no board; null when it did. */
export declare const boardProblemSlot: Slot<string | null>;
/** A tool or command this session would not register: kept for the whole session, unlike the bridge's problem. */
export declare const setupSlot: Slot<string | null>;
/** When the bridge was last started (Node found, the first status asked), in $.clock.now()'s milliseconds. */
export declare const startedAtSlot: Slot<number | null>;
export declare const passesSlot: Slot<GemworksJson>;
export declare const preferPassedSlot: Slot<GemworksJson>;
export declare const promptsSlot: Slot<GemworksJson>;
/** The sessions this one carries on, newest first: the app started it from them (a rewind, a fork). Their work items are its own. */
export declare const sessionLineSlot: Slot<string[]>;
export declare const sessionFlowSlot: Slot<string | null>;
export declare const sessionRunsSlot: Slot<GemworksJson>;
export declare const filterSlot: Slot<string>;
export declare const expandedSlot: Slot<string | null>;
export declare const evidenceSlot: Slot<string | null>;
export declare const dialogSlot: Slot<string | null>;
export declare const settingsSlot: Slot<GemworksJson>;
export declare const notifiedSlot: Slot<GemworksJson>;
export declare const seenInboxSlot: Slot<GemworksJson>;
/** What a turn's end told the desktop of (notices.ts keys): a question, a work item at the person's step; each once. */
export declare const notifiedWaitingSlot: Slot<string[]>;
export declare const localeSlot: Slot<string | null>;
export declare const workflowsSlot: Slot<GemworksJson>;
export declare const shareSlot: Slot<GemworksJson>;
export declare const versionSlot: Slot<string | null>;
/** The Claude Code the session runs in, for the about dialog and the trace. */
export declare const engineSlot: Slot<string | null>;
/** The calls the module needs that the engine was found to lack (engine.ts); any, and the module lets everything through. */
export declare const engineGapSlot: Slot<string[]>;
/** The band's attention (attention.ts): the last reply, when it came, the prompt it answered, and what the band remembers. */
export declare const attentionSlot: Slot<GemworksJson>;
/** The repository as the bridge last read it for the band: branches ahead of their upstream, open pull requests. */
export declare const factsSlot: Slot<GemworksJson>;
/** The facts when the last reply ended: what changed since is news for the model. */
export declare const factsAtReplySlot: Slot<GemworksJson>;
/** A command changed the plugin's own folder since it was loaded. */
export declare const reloadSlot: Slot<boolean>;
/** The machine and checkout the session runs on, as the bridge read them ({ name, platform, user, branch }). */
export declare const hostSlot: Slot<GemworksJson>;
/** The default browser's program on Windows, once asked: '' when there is none to name. */
export declare const browserSlot: Slot<string | null>;
/** The clients attached to the session (session.attach): [{ clientId, surface }]. */
export declare const clientsSlot: Slot<GemworksJson>;
/** Where the last prompt came from: composer (this machine), bridge (Remote Control), sdk. */
export declare const originSlot: Slot<string | null>;
/** The steps the person pressed: on their way (or in the prompt box, waiting for an Enter), then entered and being done until that turn ends. */
export declare const queuedSlot: Slot<GemworksJson>;
/** The project's shared session logs: where they are, what they hold, the other session unfolded, the decisions already passed on, a commit in this turn. */
export declare const sessionsDirSlot: Slot<string | null>;
/** The other project's record this session writes to, once a brief tied it to a work item there (core/bind.ts): the bridge's own answer no longer moves it. */
export declare const boundSlot: Slot<string | null>;
export declare const projectSessionsSlot: Slot<GemworksJson>;
export declare const openSessionSlot: Slot<string | null>;
/** The initialization (the host's transcripts read into the record, once): its count while it runs, its outcome until the next prompt. */
export declare const initSlot: Slot<InitState | null>;
/** Whether the sessions tab lists every other session. */
export declare const sessionsAllSlot: Slot<boolean>;
/** Whether the sessions tab lists every decision. */
export declare const decisionsShownSlot: Slot<number>;
export declare const turnsShownSlot: Slot<number>;
/** This session's turns checked on the sessions tab, by prompt id. */
export declare const pickedSlot: Slot<string[]>;
/** Whether the sessions tab is picking turns to split or delete (整理). */
export declare const tidyingSlot: Slot<boolean>;
/** The project's Claude Code memory, as the bridge last read it. */
export declare const memorySlot: Slot<MemoryList | null>;
/** The memory group unfolded, the memory whose card is open, the one being edited, and whether the group lists all. */
export declare const memoryGroupSlot: Slot<string | null>;
export declare const memoryMenuSlot: Slot<string | null>;
export declare const memoryEditSlot: Slot<string | null>;
export declare const memoryShownSlot: Slot<number>;
export declare const decisionsSeenSlot: Slot<string | null>;
export declare const committedSlot: Slot<boolean>;
/** The turn unfolded on the session tab (where the conversation cannot be scrolled): its prompt's id and its answer. */
export declare const expandedTurnSlot: Slot<GemworksJson>;
/** The file the last export wrote: the board links to it. */
export declare const exportedSlot: Slot<string | null>;
/** The session the last export on the sessions tab was of (`own` or its id), where its file is linked. */
export declare const exportedForSlot: Slot<string | null>;
/** The coach's light flows with the version that read them (coachFlows, keptFlows); the work item whose arrow was pressed. */
export declare const coachFlowsSlot: Slot<GemworksJson>;
export declare const coachFocusSlot: Slot<GemworksJson>;
/** The work items tab's groups listed whole (coach.ts WorkGroup). */
export declare const workOpenSlot: Slot<string[]>;
/** Every layer's practices (core/practices.ts) and whether the project's memory was moved in; null until read. */
export declare const practicesSlot: Slot<GemworksJson>;
/** Presses said in the person's words, with what each decided, waiting for the words to go in (pressSent); `sent` when the press sent them itself. */
export declare const pressedSlot: Slot<{
    text: string;
    decisions: string[];
    sent?: boolean;
}[]>;
/** The person's ledger of corrections as the flow tab shows it (protocol.ts CorrectionsView); null until read. */
export declare const correctionsSlot: Slot<GemworksJson>;
/** Whether this session was asked to move the project's memory onto the steps. */
export declare const memoryAskedSlot: Slot<boolean>;
/** The flows of the flow tab whose practices are listed (`*` those for every flow); null: the first flow's. */
export declare const manualExpandedSlot: Slot<string[] | null>;
export declare const manualMenuSlot: Slot<string | null>;
export declare const manualAnywhereSlot: Slot<number>;
/** The work item unfolded under its row on the work items tab (its history). */
export declare const workUnfoldedSlot: Slot<string | null>;
export declare const triageFoldedSlot: Slot<string[]>;
export declare const triageGroupsFoldedSlot: Slot<string[]>;
export declare const triageChoicesSlot: Slot<GemworksJson>;
export declare const triageDetailsSlot: Slot<string[]>;
/** The items whose parts are listed under their row, and the parts left for later the person chose (coach.ts partRows). */
export declare const partsOpenSlot: Slot<string[]>;
export declare const partsChosenSlot: Slot<string[]>;
/** The 好，做吧 the person pressed, on their way until their own turn ends (coach.ts GoneOn). */
export declare const goneOnSlot: Slot<GemworksJson>;
export declare const doingSlot: Slot<GemworksJson>;
export declare const proposalsSlot: Slot<GemworksJson>;
export declare const rulesSlot: Slot<GemworksJson>;
/** The practice whose 改成规定 was pressed: the one practice the rule tool may write a rule for. */
export declare const pendingRuleSlot: Slot<string | null>;
/** The share dialog's text, shown to select where nothing can be copied (the desktop has no clipboard for a plugin). */
export declare const sharedTextSlot: Slot<string | null>;
