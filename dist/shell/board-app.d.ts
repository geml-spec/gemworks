import type { Asked } from "../core/ask-tool.js";
import type { PendingTriage } from "../core/critique.js";
import type { Practice } from "../core/practices.js";
import type { SessionEvent, SessionSummary } from "../core/session-log.js";
import type { JudgeOption, Judgement } from "../hosts/claude-code/judge.js";
import type { Settings } from "../hosts/claude-code/settings.js";
import type { BoardAction, BoardTab, Dialog, ShareHow, ShareWhat } from "./actions.js";
import type { AttentionFacts, AttentionMemory, Queued } from "./attention.js";
import type { BoardHost } from "./board-host.js";
import type { GemworksJson } from "./board-state.js";
import type { BoardRow, TurnMoved } from "./board.js";
import type { CoachFlow, Doing, GoneOn, WorkItem } from "./coach.js";
import type { HostInfo } from "./env.js";
import type { Proposal, Rule } from "./growth.js";
import type { InboxItem } from "./inbox.js";
import type { BoardData, CorrectionsView, ShellStatus } from "./protocol.js";
import type { PromptRecord } from "./sessions.js";
import type { T } from "./text.js";
import type { UsageBook } from "./usage.js";
import type { Pressable } from "./actions.js";
import type { BandView } from "./band.js";
/** One separator in a path: the system's, as the directories it was built from came. */
export declare const nativePath: (path: string) => string;
/** A path as typed: from the home (~), absolute (a root or a drive) as it is, any other from the project. */
export declare function fullPath(typed: string, home: string | undefined, root: string | null): string;
/**
 * The sessions tab's 导入, asked in the engine's own dialog: the newest session exports where an export goes (the
 * person's ~/.gemworks/exports/, which every project's export offers first; the project's .geml/exports/, Downloads,
 * the desktop), four at most, each session once by its newest export, said by its first prompt, its turns and the
 * project it came from (the folder, for an export that does not say); this session's own left out. A path typed under
 * Other, quoted or not, is taken when it is one (pathTyped), as the export's dialog takes a place; whatever file it
 * names, the import reads it.
 */
export declare function pickSessionExport($: BoardHost, t: T, home: string | undefined, root: string | null): Promise<string | undefined>;
/**
 * A session's export carried on from in this session: its file named in the prompt box as an @-mention, so the prompt
 * the person sends brings its turns to the model, with what to do next in their own words. The press sends nothing.
 */
export declare function carryOn($: BoardHost, t: T, path: string, of: {
    session: string;
}): Promise<void>;
/**
 * Words a press puts in the prompt box for the person to send with Enter: the module sends no prompt of its own. In at
 * the cursor, the person's draft on either side; a slash command over the draft, the only place the engine reads one.
 * Answers whether the box took them.
 */
export declare function fillPrompt($: BoardHost, text: string, mode?: 'insert' | 'replace'): Promise<boolean>;
/**
 * What the toast says of words a press handed on: on a host with a prompt box, that they wait there (`inBox`, in its
 * words); on one without, that they were said in the conversation for the person, or, a draft the person adds to
 * (`draft`), given to the model with their next message.
 */
export declare function told($: BoardHost, t: T, inBox: string, text: string, draft?: boolean): string;
/** How a press's words went: sent by the press itself, put in the prompt box for an Enter, or said where there is no box. */
export type Handed = 'sent' | 'filled' | 'said';
/** What a press keeps of its words as they go (handOn): `none` takes it back, for words that went nowhere after all. */
export type Keep = (how: Handed | 'none') => Promise<void>;
/** The consent a press's own prompt is sent under: the person's press on the board (never stored, never shown to a model). */
export declare const PRESS_CONSENT = "Pressed an option on the gemworks board";
/**
 * Words handed on as the person's own, the press being theirs. Where the host sends a prompt for a press, they go at
 * once; where it does not but a prompt box holds them, they wait there for the person's Enter; where there is none
 * they would go out unseen, so the person first reads them whole and says them, or not: nothing the model wrote (a
 * next step, a practice, a title) reaches the conversation as theirs unread. `before` runs before they go, so what
 * the press keeps is there when they arrive. False when they went nowhere: declined (nothing said, nothing to toast)
 * or not taken by the box (the toast says so).
 */
export declare function handOn($: BoardHost, t: T, text: string, before?: Keep): Promise<Handed | false>;
/** What the toast says of a task handed to the model: on its way, waiting in the box, or said where there is no box. */
export declare function handedToast($: BoardHost, t: T, how: Handed, text: string): string;
/**
 * A press said in the person's words (handOn), kept with what it decided until the words arrive (pressSent); `before`
 * keeps what the caller shows of it, before they go. Answers how they went, or false where they went nowhere.
 */
export declare function pressSay($: BoardHost, t: T, text: string, decided?: readonly string[], before?: Keep): Promise<Handed | false>;
/** How long a region capture may stay open: the longest a command may run (the engine's ten minutes). */
export declare const CAPTURE_MS: number;
/**
 * The band's screenshot button: the system's region capture, with no word of its own (the button's hover says how it
 * goes). Each way is tried until one starts; one that starts is the person's (how it ends, a cancel included, says
 * nothing); when none starts, the toast says why.
 */
export declare function capture($: BoardHost, platform: string): Promise<void>;
/** A press on the band or the board: what it does. */
export declare function act($: BoardHost, action: BoardAction, surface?: string): Promise<void>;
export declare function waitingTriage($: BoardHost, id: string): Promise<PendingTriage | undefined>;
/** The critique's lenses, from the bridge, read once a session; none when it does not answer. */
export declare function loadOutward($: BoardHost, change?: {
    allow?: string[];
    forget?: string[];
}): Promise<string[] | null>;
/** The keys let through, as last read: none until they are. */
export declare function outwardKept($: BoardHost): Promise<string[]>;
/**
 * Whether the session draws anywhere a question can be put: `surfaces()` is empty in a `-p` run; an engine from before
 * it says the same with `surface()`, null where nothing draws; one with neither is taken to have someone there. Not
 * session.start's isInteractive, which is false for the desktop app's sessions too.
 */
export declare const bar: (color: string, opacity: number, dash?: string) => string;
export declare const goneOnKept: ($: BoardHost) => Promise<GoneOn[]>;
/** The work item the person's own turn took up, as it stood then (coach.ts Doing): 我在做 in place of 好，做吧 until that turn ends. */
export declare const doingKept: ($: BoardHost) => Promise<Doing | null>;
/** The proposals to change the flows (growth.ts), and the rules (the project's and the team's): null until read. */
export declare const readQueued: ($: BoardHost) => Promise<Queued[]>;
export declare function setQueued($: BoardHost, f: (was: Queued[]) => Queued[]): Promise<void>;
/** A start that got no answer is tried again on a tool call or a prompt, at most this often. */
export declare const STORE_SETTINGS = "settings";
/** The Node an earlier start found (findNode), tried first: finding one runs a shell and each candidate. */
export declare const reasonOf: (err: unknown) => string;
/** The new item parts are taken out into: an id no item has, the first part's title (等 N 条 with more), their titles its goal. */
export declare function takenOut(items: readonly WorkItem[], parts: readonly WorkItem[], at: string, t: T): {
    id: string;
    title: string;
    goal: string;
};
export declare function nowIso($: BoardHost): Promise<string>;
export declare function readShell($: BoardHost): Promise<ShellStatus | null>;
export declare function readBoard($: BoardHost): Promise<BoardData | null>;
export declare function readPrompts($: BoardHost): Promise<PromptRecord[]>;
/**
 * The settings live in the store every session shares; this session reads them again at most every five seconds
 * (and at each prompt, which sets settingsReadAt back), so a switch turned in another session reaches this one
 * without a restart. The engine tells no session that the store changed. Until the first read, or when the store
 * cannot be read, the session's own copy stands.
 */
export declare let settingsReadAt: number;
export declare let settingsStored: Settings | undefined;
/** The settings read again on the next look: another session may have changed them. `forget`: this session's copy goes too. */
export declare function settingsStale(forget?: boolean): void;
export declare const SETTINGS_FRESH_MS = 5000;
export declare function readSettings($: BoardHost): Promise<Settings>;
/** The words in the language chosen: the setting, else the CLI's locale, else the host's LANG. */
export declare function wordsNow($: BoardHost): Promise<T>;
/**
 * Node ≥ 22: on the session's PATH; else where a shell finds it — a login
 * shell on Unix (the app's own PATH may lack what the shell's profile adds),
 * `where` through cmd.exe on Windows; the one that is not this OS's fails at
 * once — else in the places the installers put it; or why there is none.
 * The first candidate that answers with a new enough version is the one.
 */
export declare let turnBusy: boolean;
/** Whether a turn of this session runs now, as the host's turn hooks tell it. */
export declare function setTurnBusy(busy: boolean): void;
/** This turn, on the main thread: whether a call changed something (wrote, ran, published, asked), and whether its work items were reported or asked for once already. */
export declare function loadMade($: BoardHost): Promise<void>;
export declare function loadBoard($: BoardHost): Promise<string | null>;
/** The last reply as the band keeps it. `consumed`: the person has answered it; its asks no longer lead. */
/** `picks`: the answers given so far to the reply's several asks, by their place; said together once all are given. */
/** `asks`: the questions the model registered in the turn the reply ends (the ask tool); none, and a question in the reply is only a hint. */
export interface Attention {
    reply: string;
    replyAt: number;
    memory: AttentionMemory;
    consumed: boolean;
    picks?: (string | null)[];
    asks?: Asked[];
}
export declare function readAttention($: BoardHost): Promise<Attention | null>;
/** The repository's facts for the band, with the reload a command made due. */
export declare function factsNow($: BoardHost): Promise<AttentionFacts>;
/** What the band and the board's 此刻 show now: the lead, the standing steps, the memory, the line. Reads only. */
export declare function attentionNow($: BoardHost, t: T): Promise<{
    attention: Attention | null;
    reply: string;
    standing: import("./attention.js").Standing[];
    memory: AttentionMemory;
    lead: import("./attention.js").Lead | null;
    line: import("./attention.js").BandLine | null;
    held: {
        branches: {
            branch: string;
            ahead: number;
            newestAt?: string;
        }[];
        prs: {
            number: number;
            branch: string;
            green: boolean;
            failing: string[];
        }[];
    };
}>;
/**
 * The person's prompt ends the band's moment: its memory moves on (what led, how long each step has waited), the
 * questions the prompt answers are settled, and what changed in the repository since the reply is news for the model, so the person need
 * not say it. Answers the context lines to add.
 */
export declare function attentionOnPrompt($: BoardHost, said: string, typed?: boolean): Promise<string[]>;
/**
 * Which of the open questions a typed prompt settles: the questions are state, what the person wrote since the oldest
 * of them was asked is the change (the prompt the last of it), and a small model reads both after the prompt is on its
 * way. Reading the whole stretch, not the prompt alone, settles a question answered in an earlier message that an older
 * version took for an answer to another. A settled question leaves the state; the others stay for the next reply's
 * band. With no reading (the call failed, the reply was no answer) typing settles the one the band showed, the first,
 * as it always did.
 */
export declare function judgeOpenAsks($: BoardHost, open: Asked[], said: string): Promise<void>;
/** Where the session runs and who drives it (env.ts): the parts of one line, and whether a person may be away from the machine. */
export declare function envNow($: BoardHost, t: T, surface?: string): Promise<{
    parts: string[];
    host: HostInfo | null;
    remote: boolean;
}>;
/**
 * Whether a prompt is the person's: typed here, sent over Remote Control or by
 * an SDK host, or an option they pressed on the board (the module's own prompt
 * as theirs); not a background task's notification, a scheduled trigger or
 * another session's message.
 */
export declare const OWN_HOST = "claude-code";
/** How far back a session's first prompt hears the other sessions' decisions. */
export declare function ownLogText($: BoardHost, dir: string, id: string): Promise<string>;
/** This session's log, the events `make` adds at its end (given the events so far, a session line first when there was none); nothing when the project has no record. */
export declare function appendOwn($: BoardHost, make: (events: SessionEvent[]) => SessionEvent[]): Promise<SessionEvent[]>;
/** Logs read again only when they changed: by name, the size and time they were read at. */
export declare const logsRead: Map<string, {
    size: number;
    mtimeMs: number;
    summary: SessionSummary | undefined;
}>;
/** Every session's log in the project's record, read into the session tab's state (answers left out: the tab shows the decisions). */
export declare function loadProjectSessions($: BoardHost): Promise<SessionSummary[]>;
/**
 * A prompt that carries a brief's mark ties this session to the project the brief came from: its record goes there from
 * now on. Only where that project already keeps a record that holds the work item; anything else leaves the session
 * where it was, and says nothing.
 */
export declare function pressSent($: BoardHost, said: string, behind: boolean): Promise<{
    text: string;
    decisions: string[];
} | undefined>;
/** What a press decided, into this session's log as the person's, under the prompt of theirs it filled, just recorded (pressedPrompt: not twice). */
export declare function coachFlows($: BoardHost): Promise<CoachFlow[]>;
/** The flows kept and the version of the plugin that read them; a version before 0.3.2 kept them bare, with none. */
export declare function keptFlows(kept: GemworksJson): {
    version: string | null;
    flows: CoachFlow[];
};
/** The flows as read so far: what a drawing uses, since a drawing writes nothing (coachFlows reads them). */
export declare function coachFlowsKept($: BoardHost): Promise<CoachFlow[]>;
/**
 * The questions the person has not answered: the last reply's not yet picked, or, while a turn runs, the ones it left
 * open for the next reply's band.
 */
export declare function openAsks($: BoardHost): Promise<Asked[]>;
/** The work items the project's sessions reported, as they stand now; those of the sessions this one carries on are its own. */
/**
 * The work items as the record stands now, for what is written from them (a press, a report, a pick): read again
 * first, as another session may have written to it since this one last did, and an event made from what this one
 * held then would undo it. Never from a drawing: reading again writes the state the board is drawn from.
 */
export declare function freshWorkItems($: BoardHost): Promise<WorkItem[]>;
export declare function workItems($: BoardHost): Promise<WorkItem[]>;
/**
 * A session the app started from another (a rewind, a fork) carries that one on: its prompts up to where the transcript
 * leaves off, its work items, and its board when the board was up. The store keeps nothing under the new id while the
 * transcript already holds the person's words: the session whose kept prompts the transcript holds most is the one.
 * A reload of a session carried on reads the line again from the store.
 */
export declare function movedOf($: BoardHost, t: T): Promise<(p: PromptRecord) => TurnMoved>;
/** A work item's brief from the record as this session holds it, in the person's language; undefined for an id not on record. */
export declare function briefFor($: BoardHost, id: string): Promise<string | undefined>;
/** The brief tool: the item's brief as the tool's answer, for the model to hand on whole. */
export declare function gemlDir($: BoardHost): Promise<string | null>;
/** The proposals and the rules as their files hold them: the project's (beside its sessions) and the team's (the repository's .gemworks/). */
export declare function loadGrowth($: BoardHost): Promise<void>;
export declare function proposalsKept($: BoardHost): Promise<Proposal[]>;
export declare function rulesKept($: BoardHost): Promise<Rule[]>;
/** The outward actions let through read again, after `change`. */
export declare function outwardChanged($: BoardHost, change: {
    forget?: string[];
}): Promise<void>;
/** The proposals written back, and kept. */
export declare function saveProposals($: BoardHost, list: readonly Proposal[]): Promise<void>;
/** The project's rules written back (the team's stay the repository's), and kept with the team's. */
export declare function saveRules($: BoardHost, list: readonly Rule[]): Promise<void>;
/** A flow changed or added by the person, written as the project's own; the flows read again. */
export declare function writeOwnFlow($: BoardHost, flow: CoachFlow): Promise<void>;
/** The propose tool: the proposals given, checked against the flows and the ones kept, for the person on the flow tab. */
export declare function loadPractices($: BoardHost): Promise<void>;
/** The practices as read so far: what a drawing uses. */
export declare function practicesKept($: BoardHost): Promise<{
    list: Practice[];
    memoryMoved: boolean;
} | null>;
/** An item's findings waiting on the person. */
export declare function triageOf($: BoardHost, id: string): Promise<PendingTriage | undefined>;
/** The model that labels the person's prompts and puts their corrections in themes. */
export declare const LEDGER_MODEL = "sonnet";
/** The most theme requests one run makes, the newest corrections first: enough to work off two months imported, behind the person's prompt. */
export declare const THEME_RUNS = 12;
/** Whether this session is putting corrections in themes now: one run at a time. */
export declare let theming: boolean;
/** The ledger as the flow tab shows it, kept; what was read stays when the bridge does not answer. */
export declare function loadCorrections($: BoardHost): Promise<CorrectionsView | undefined>;
export declare function correctionsKept($: BoardHost): Promise<CorrectionsView | null>;
/** What the flow tab draws of the ledger: its cards and each practice's count; none until read. */
export declare function ledgerKept($: BoardHost): Promise<{
    cards: CorrectionsView['cards'];
    counts: CorrectionsView['counts'];
} | undefined>;
/**
 * A prompt the person typed, labelled by the session's own model following the guide (never keyword rules), into their
 * ledger, with the step this session's work item stood at; a correction then goes into a theme. When the model or the
 * bridge does not answer, nothing is kept: `gemworks corrections pending` finds it later.
 */
export declare function themeLedger($: BoardHost): Promise<void>;
/** The most check requests one run makes: a practice's backlog read in a few, the newest first. */
export declare const CHECK_RUNS = 4;
/**
 * The corrections a 失效 card would count, each read against the words of the practice it would count against, by the
 * session's own model, before any card counts it: a theme is given and linked in a batch and may take a message that
 * only resembles its rule, or reach a practice its quotes have nothing to do with. Each pair keeps its answer and is
 * not asked again. A reply that reads none is no answer: the batch is asked again another time.
 */
export declare function checkLedger($: BoardHost, session: string): Promise<void>;
/** A flow proposed, once, for each kind of work corrected often in the last days with no work item on a flow: its steps drafted by the model, the card the flow tab's own. */
export declare function proposeFlows($: BoardHost): Promise<void>;
/** The practice tool: the practices given, checked against the flows and the ones kept, into their layers. */
export declare function signoffAfter($: BoardHost, ids: readonly string[]): void;
/**
 * A visual drawn inline (the visualize tool) has no file or link of its own: a page of it in the project's `.geml/visuals/`,
 * named by its title (the same title, a new version), among the turn's artifacts at its end.
 */
export declare function answerOf($: BoardHost, p: PromptRecord): Promise<string | null>;
/** A file this session wrote: into its log once. */
export declare const USAGE_DAYS_KEPT = 7;
export declare const USAGE_DAYS_SHOWN = 2;
/** The usage book: the stored one, read once a session, with what this session added since. */
export declare function usageBook($: BoardHost): Promise<UsageBook>;
/** What the store keeps for this checkout — the usage book, the suggestions put away — read in once its root is set. */
export declare function loadStored($: BoardHost): Promise<void>;
/** How many sessions' prompts the store keeps (every project's together), and how much of each prompt's text. */
export declare const PROMPT_SESSIONS_KEPT = 10;
export declare const PROMPT_TEXT_KEPT = 2000;
/** This session's prompts into the store (under its id), the oldest sessions' let go; a store that refuses leaves the session's own. A session with none takes no place. */
export declare function storePrompts($: BoardHost): Promise<void>;
/** At a load with no prompts held (the app restarted under a resumed session), the ones the store kept for it. */
export declare function usageNow($: BoardHost): Promise<Record<string, number>>;
/**
 * The usage a drawing shows: the stored book alone. What this session's calls add joins it when the turn ends
 * (storeUsage), so a tool call, which notes its use, redraws neither the band nor the board.
 */
export declare function usageDrawn($: BoardHost): Promise<Record<string, number>>;
/** What this session added goes into the store, merged with what other sessions stored meanwhile. */
export declare function storeUsage($: BoardHost): Promise<void>;
/** The suggestions put away in this project. */
export declare function dismissedOf($: BoardHost): Promise<string[]>;
/** What waits on the person, as the band and the board list it. */
export declare function takeOption($: BoardHost, option: JudgeOption): Promise<Judgement['undo'] | undefined>;
/**
 * The turn's judgement (typing is pressing a button): whether the person's
 * prompt picks one of the options waiting on them. A small model reads them,
 * the last answer's first sentence and the prompt; a sure pick is taken and
 * shown with an undo, an unsure one is asked on the band. Run after the
 * prompt is on its way: the model's turn does not wait for it.
 */
export declare function inboxOf($: BoardHost, t?: T): Promise<InboxItem[]>;
/** Tell the desktop of inbox items it has not seen, when the settings say so; a bridge problem is not news. */
export declare function notifyInbox($: BoardHost): Promise<void>;
/** What waits on the person as a turn ends, when the settings say so: a question the band asks, a work item of this session at a step they judge. Each once. */
export declare const PANE_TITLE = "Gemworks";
/** The marketplace the plugin was installed from, read off its path; absent for a `--plugin-dir` plugin. */
export declare function openBoard($: BoardHost, tab?: BoardTab, readNow?: boolean): Promise<{
    isPlaced: boolean;
    reason?: string;
}>;
/**
 * A reload: a pane the module before this one left up still answers to that
 * module, so its presses do nothing — and opening an id that is open only
 * retitles it. The board is closed and opened again, which draws it anew from
 * this module (its tab is kept in the state); a dialog is closed.
 */
export declare function loadWorkflows($: BoardHost): Promise<void>;
export declare function openDialog($: BoardHost, dialog: Dialog | null): Promise<void>;
/** An export: through the bridge, which writes under .geml/exports/; the path is toasted, the text comes back. */
export declare function exportSession($: BoardHost, kind: 'journal' | 'workflow' | 'text', format: 'geml' | 'md' | 'json', extra?: {
    name?: string;
    text?: string;
    strip?: boolean;
    to?: string;
}): Promise<string | undefined>;
/**
 * A session's export (logExport, the one format), from its log in the project's record — `own`, this session, or
 * another's id alike — with the name its file takes and, for another session, its name on the tab: nothing when the
 * record holds no turn of it.
 */
export declare function sessionDoc($: BoardHost, which: string, format: 'geml' | 'md'): Promise<{
    text: string;
    name: string;
    label?: string;
} | undefined>;
/** The share dialog's pick for the strict workflow among the flows: no flow file is named so. */
export declare const STRICT_FLOW = "#strict";
export declare function share($: BoardHost, what: ShareWhat, how: ShareHow, strip: boolean, surface?: string, flowName?: string): Promise<void>;
/** The diagnosis lines of this module, the newest kept: written to the project's .geml/trace.log, where a reader outside the session finds them. */
export declare const traceLines: string[];
/**
 * A line for a diagnosis (what a press and a drawing did, on which surface):
 * into the transcript and .geml/trace.log, only while the trace setting is
 * on — it floods the conversation; never a failure of what it notes.
 */
export declare function traceLine($: BoardHost, text: string): void;
/** A press runs its action; a failure is one toast, never a crash of the drawing. */
/** The project's Claude Code memory, read through the bridge for the sessions tab; what was read stays when the bridge does not answer. */
export declare function loadMemory($: BoardHost): Promise<void>;
/** How far apart a message typed mid-turn and its queued record in the transcript may be, to be the same message. */
export declare const QUEUED_MATCH_MS: number;
/** How long an opener may take to hand the file to its app. */
export declare const OPEN_MS = 10000;
/**
 * Opens a local file or folder with the machine's own app, a press on the
 * artifacts' menu or the export (a `file:` link opens nothing on a remote
 * surface); with `reveal`, shows it selected in its folder. A missing path
 * says so and runs nothing; an opener that is not on the machine gives way to
 * the next, and so does one that fails; one still running at the timeout
 * started. At the machine nothing is said (the window that opens says it);
 * pressed from the phone, or with the last prompt over Remote Control, the
 * toast says it opened on the machine, where the person may not be.
 */
export declare function openFile($: BoardHost, path: string, reveal: boolean, surface?: string): Promise<void>;
/** The default browser's program on Windows, asked of the registry once (two quick `reg query`s) and kept; none when
 * it cannot be told, and the file's own app opens it. */
export declare function browserOf($: BoardHost): Promise<string | undefined>;
export declare function shareStatus($: BoardHost, t: T): Promise<string>;
/** A question takes the rows it needs on the band: shown whole (past the engine's rows, the band scrolls). */
export declare function tabRows($: BoardHost, e: {
    surface: string;
    props: {
        bodyColumns: number;
        scroll: {
            bodyRows: number;
        };
    };
}, t: T, tab: BoardTab): Promise<BoardRow[]>;
/** The board's header: the mark, the version, the dialogs; the work item, its stage and flow; where the session runs. */
export declare const REPO = "https://github.com/geml-spec/gemworks";
export declare const LICENSE = "AGPL-3.0-only";
/** The about and upgrade dialogs' links; the docs in the reader's language where there is a Chinese page. */
export declare const LINKS: {
    docs: {
        zh: string;
        other: string;
    };
    repo: string;
    feedback: string;
    changelog: string;
};
/**
 * Whether a directory holds a `.git` entry, as `$.fs.stat` first answered for
 * it: the module's memory, for the session. A directory that becomes a
 * checkout later in the session (git init in a directory seen before) is not
 * looked at again.
 */
export declare const LATE: unique symbol;
/** One request to the CLI. Undefined when the bridge is unavailable; the band then says why. */
/** The marketplace Claude Code installed the plugin from, as the folder it runs from names it; none on another host. */
export declare function marketplaceOf(root: string): string | undefined;
export interface Header {
    version: string;
    /** The version the plugin's folder holds, when it is not the one running: loaded at the next reload. */
    synced?: string;
    dialogs: Pressable[];
    name?: string;
    stage?: string;
    flow?: string;
    /** Why there is no work item, when there is none. */
    reason?: string;
}
export declare function headerRows($: BoardHost, t: T): Promise<Header>;
/** The settings, upgrade, about and share dialogs as rows. */
export declare function dialogRows($: BoardHost, t: T, dialog: Dialog, columns: number, surface: string): Promise<BoardRow[]>;
/** Where the work stands, as the share dialog says it: the same pending list as the band's, and what the work made. */
export declare const BOARD_READ_MS = 4000;
/**
 * `work`, or undefined once `ms` passed. The wait is cancelled when the work
 * answers first; where the engine gives no timer here, the work alone.
 */
export declare function within<V>($: BoardHost, ms: number, work: Promise<V>): Promise<V | undefined>;
/** The rows of one tab of the board, read for that tab alone; the work items open on 此刻. */
/** A tab of the board: its id and label, whether it is the one shown, and the press that shows it. */
export interface BoardTabView {
    readonly id: BoardTab;
    readonly label: string;
    readonly active: boolean;
    readonly action: BoardAction;
}
/** What a pane draws on: the surface, and the room its body has, in columns and rows. */
export interface PaneRoom {
    readonly surface: string;
    readonly props: {
        readonly bodyColumns: number;
        readonly scroll: {
            readonly bodyRows: number;
        };
    };
}
/** The board pane as every host draws it: its header, its tabs, and the shown tab's label and rows. */
export interface BoardView {
    readonly head: Header | undefined;
    readonly tabs: readonly BoardTabView[];
    readonly tab: BoardTab;
    readonly label: string;
    readonly rows: BoardRow[];
}
/**
 * The board pane: the header and the shown tab's rows, each read on its own within BOARD_READ_MS, so one that fails or
 * is slow leaves the other; a tab this version no longer has (one kept from before an update) opens the work items.
 */
export declare function boardView($: BoardHost, e: PaneRoom, t: T): Promise<BoardView>;
export declare function loadFacts($: BoardHost): Promise<void>;
/** The waits between a start that got no answer and the next try by itself: soon, then slower, then every minute. */
export declare const PROMPTS_KEPT = 300;
export declare function restoreFromLog($: BoardHost): Promise<void>;
/** One call noted in this session's book; a failure to count never stands in the call's way. */
export declare function critiqueBand($: BoardHost, t: T): Promise<Pressable | undefined>;
/** The findings of an item's critique still waiting on the person's word; undefined when none wait. */
export interface BandNow {
    view: BandView;
    workflow: boolean;
    question?: string;
    options: Pressable[];
    tail: Pressable[];
    critiqued?: Pressable;
    learned?: Pressable;
    proposed?: Pressable;
}
/**
 * The band's line, as every host shows it: what waits on the person, the work item, a fresh judgement, what needs them
 * now (attention.ts), and what grew; `gap` a line saying what the host lacks, `retrying` a start that got no answer yet.
 */
export declare function bandNow($: BoardHost, t: T, o: {
    gap: string | null;
    retrying: boolean;
}): Promise<BandNow>;
/**
 * The rule tool: the rule for the practice whose 改成规定 the person pressed on this board, and for no other; what it
 * says back to the model.
 */
export declare function writeRule($: BoardHost, args: Record<string, unknown>): Promise<string>;
