import { HOME_TAB } from "./board.js";
import { MADE_VIEW } from "./made.js";
/** How many of this session's turns the sessions tab draws, the newest; a press adds as many again. */
export const TURNS_SHOWN = 30;
/** A slot: pure, it builds a frozen description and calls nothing. */
export function slot(key, initial) {
    return Object.freeze({ ref: Object.freeze({ plugin: "gemworks", key }), initial });
}
/** A slot's value, its initial while nothing is kept. */
export function read($, slot) {
    return $.state.read(slot);
}
/** A slot's value changed from what it is now; what was written. */
export function update($, slot, change) {
    return $.state.update(slot, change);
}
export const lensesSlot = slot('lenses', null);
export const critiqueToldSlot = slot('critiqueTold', []);
/** The project's own flows the model was asked, in this session, to draft new step names for. */
export const renameToldSlot = slot('renameTold', []);
export const critiqueAgentsSlot = slot('critiqueAgents', null);
export const critiqueRunsSlot = slot('critiqueRuns', null);
export const critiqueHeldSlot = slot('critiqueHeld', []);
/** The start of the person's day, as an ISO time: the daily limit counts from it. */
export const outwardSlot = slot('outward', null);
/** The tools whose `command` is a command line. */
export const madeOnlineSlot = slot('madeOnline', []);
/** A turn's end, on a work item: the files it wrote that git does not keep get a version where their content changed, and each online document it wrote its next one. */
export const shellSlot = slot('shell', null);
export const problemSlot = slot('problem', null);
export const nodeSlot = slot('node', null);
export const rootSlot = slot('root', null);
/** The commands this session ran and how each ended, the newest RUNS_KEPT: what a fact step's evidence is checked against. */
export const runsSlot = slot('runs', []);
export const deliveredSlot = slot('delivered', null);
/** Whether this conversation was told about the other sessions and the ask tool through a prompt's context: once, then again after a /clear or a compaction. */
export const toldSlot = slot('told', false);
/** Whether prompt.compose ran this session: then the system prompt carries those instructions itself, every turn, and no prompt need. */
export const composedSlot = slot('composed', false);
/** Whether a plugin above gemworks keeps prompt.compose (probed once a session: true cut, false reaching, null not known). */
export const composeCutSlot = slot('composeCut', null);
export const lastFileSlot = slot('lastFile', null);
export const boardSlot = slot('board', null);
export const tabSlot = slot('tab', HOME_TAB);
export const doneOpenSlot = slot('doneOpen', false);
/** Whether the work items tab lists the dropped work items, or only counts them. */
export const droppedOpenSlot = slot('droppedOpen', false);
/** Whether 此刻 lists the branches and pull requests held back (已暂缓), or only counts them. */
export const heldOpenSlot = slot('heldOpen', false);
export const artifactMenuSlot = slot('artifactMenu', null);
export const docsOpenSlot = slot('docsOpen', false);
/** 全部产物: every artifact the project's work made, as the bridge last read it; how the list stands. */
export const madeAllSlot = slot('madeAll', null);
export const madeViewSlot = slot('madeView', MADE_VIEW);
export const madeElsewhereSlot = slot('madeElsewhere', []);
/** The project paths this turn wrote, made for a person: with no workflow journal to hold them, what the turn's end versions. */
export const madeHereSlot = slot('madeHere', []);
/** Files handed to git commit as its message this turn: not artifacts, taken out again at the turn's end. */
export const notMadeSlot = slot('notMade', []);
/** The questions the model registered this turn (the ask tool): the band's once the turn ends. */
export const askedSlot = slot('asked', []);
/** The questions the person's last prompt left open: the next reply's band asks them again, after its own. */
export const leftAsksSlot = slot('leftAsks', []);
/** The questions answered since the last reply: a reply that registers one again, not having seen the answer (it waited in the queue), does not ask it again. */
export const answeredSlot = slot('answered', []);
export const flowStateSlot = slot('flowState', null);
export const flowSwitchSlot = slot('flowSwitch', false);
export const toolQuerySlot = slot('toolQuery', '');
export const toolMenuSlot = slot('toolMenu', null);
export const toolNamingSlot = slot('toolNaming', null);
export const toolsOpenSlot = slot('toolsOpen', []);
/** The usage book as last stored (null before it is read), and what this session added since. */
export const usageBookSlot = slot('usageBook', null);
export const usagePendingSlot = slot('usagePending', {});
export const dismissedSlot = slot('dismissed', null);
/** The last turn's judgement (Judgement), or null. */
export const judgedSlot = slot('judged', null);
/** The work item's to-do count as the last refresh or board answer carried it (spec §7.2); null when that work item is no media entry. */
export const todoSlot = slot('todo', null);
/** Why the last board request brought no board; null when it did. */
export const boardProblemSlot = slot('boardProblem', null);
/** A tool or command this session would not register: kept for the whole session, unlike the bridge's problem. */
export const setupSlot = slot('setup', null);
/** When the bridge was last started (Node found, the first status asked), in $.clock.now()'s milliseconds. */
export const startedAtSlot = slot('startedAt', null);
export const passesSlot = slot('passes', []);
export const preferPassedSlot = slot('preferPassed', []);
export const promptsSlot = slot('prompts', []);
/** The sessions this one carries on, newest first: the app started it from them (a rewind, a fork). Their work items are its own. */
export const sessionLineSlot = slot('sessionLine', []);
export const sessionFlowSlot = slot('sessionFlow', null);
export const sessionRunsSlot = slot('sessionRuns', []);
export const filterSlot = slot('filter', 'all');
export const expandedSlot = slot('expanded', null);
export const evidenceSlot = slot('evidence', null);
export const dialogSlot = slot('dialog', null);
export const settingsSlot = slot('settings', null);
export const notifiedSlot = slot('notified', {});
export const seenInboxSlot = slot('seenInbox', null);
/** What a turn's end told the desktop of (notices.ts keys): a question, a work item at the person's step; each once. */
export const notifiedWaitingSlot = slot('notifiedWaiting', []);
export const localeSlot = slot('locale', null);
export const workflowsSlot = slot('workflows', null);
export const shareSlot = slot('share', { what: 'status', how: 'copy', strip: true });
export const versionSlot = slot('version', null);
/** The Claude Code the session runs in, for the about dialog and the trace. */
export const engineSlot = slot('engine', null);
/** The calls the module needs that the engine was found to lack (engine.ts); any, and the module lets everything through. */
export const engineGapSlot = slot('engineGap', []);
/** The band's attention (attention.ts): the last reply, when it came, the prompt it answered, and what the band remembers. */
export const attentionSlot = slot('attention', null);
/** The repository as the bridge last read it for the band: branches ahead of their upstream, open pull requests. */
export const factsSlot = slot('facts', null);
/** The facts when the last reply ended: what changed since is news for the model. */
export const factsAtReplySlot = slot('factsAtReply', null);
/** A command changed the plugin's own folder since it was loaded. */
export const reloadSlot = slot('reload', false);
/** The machine and checkout the session runs on, as the bridge read them ({ name, platform, user, branch }). */
export const hostSlot = slot('host', null);
/** The default browser's program on Windows, once asked: '' when there is none to name. */
export const browserSlot = slot('browser', null);
/** The clients attached to the session (session.attach): [{ clientId, surface }]. */
export const clientsSlot = slot('clients', []);
/** Where the last prompt came from: composer (this machine), bridge (Remote Control), sdk. */
export const originSlot = slot('origin', null);
/** The steps the person pressed: on their way (or in the prompt box, waiting for an Enter), then entered and being done until that turn ends. */
export const queuedSlot = slot('queued', []);
/** The project's shared session logs: where they are, what they hold, the other session unfolded, the decisions already passed on, a commit in this turn. */
export const sessionsDirSlot = slot('sessionsDir', null);
/** The other project's record this session writes to, once a brief tied it to a work item there (core/bind.ts): the bridge's own answer no longer moves it. */
export const boundSlot = slot('bound', null);
export const projectSessionsSlot = slot('projectSessions', []);
export const openSessionSlot = slot('openSession', null);
/** The initialization (the host's transcripts read into the record, once): its count while it runs, its outcome until the next prompt. */
export const initSlot = slot('init', null);
/** Whether the sessions tab lists every other session. */
export const sessionsAllSlot = slot('sessionsAll', false);
/** Whether the sessions tab lists every decision. */
export const decisionsShownSlot = slot('decisionsShown', 20);
export const turnsShownSlot = slot('turnsShown', TURNS_SHOWN);
/** This session's turns checked on the sessions tab, by prompt id. */
export const pickedSlot = slot('picked', []);
/** Whether the sessions tab is picking turns to split or delete (整理). */
export const tidyingSlot = slot('tidying', false);
/** The project's Claude Code memory, as the bridge last read it. */
export const memorySlot = slot('memory', null);
/** The memory group unfolded, the memory whose card is open, the one being edited, and whether the group lists all. */
export const memoryGroupSlot = slot('memoryGroup', null);
export const memoryMenuSlot = slot('memoryMenu', null);
export const memoryEditSlot = slot('memoryEdit', null);
export const memoryShownSlot = slot('memoryShown', 10);
export const decisionsSeenSlot = slot('decisionsSeen', null);
export const committedSlot = slot('committed', false);
/** The turn unfolded on the session tab (where the conversation cannot be scrolled): its prompt's id and its answer. */
export const expandedTurnSlot = slot('expandedTurn', null);
/** The file the last export wrote: the board links to it. */
export const exportedSlot = slot('exported', null);
/** The session the last export on the sessions tab was of (`own` or its id), where its file is linked. */
export const exportedForSlot = slot('exportedFor', null);
/** The coach's light flows with the version that read them (coachFlows, keptFlows); the work item whose arrow was pressed. */
export const coachFlowsSlot = slot('coachFlows', null);
export const coachFocusSlot = slot('coachFocus', null);
/** The work items tab's groups listed whole (coach.ts WorkGroup). */
export const workOpenSlot = slot('workOpen', []);
/** Every layer's practices (core/practices.ts) and whether the project's memory was moved in; null until read. */
export const practicesSlot = slot('practices', null);
/** Presses said in the person's words, with what each decided, waiting for the words to go in (pressSent); `sent` when the press sent them itself. */
export const pressedSlot = slot('pressed', []);
/** The person's ledger of corrections as the flow tab shows it (protocol.ts CorrectionsView); null until read. */
export const correctionsSlot = slot('corrections', null);
/** Whether this session was asked to move the project's memory onto the steps. */
export const memoryAskedSlot = slot('memoryAsked', false);
/** The flows of the flow tab whose practices are listed (`*` those for every flow); null: the first flow's. */
export const manualExpandedSlot = slot('manualExpanded', null);
export const manualMenuSlot = slot('manualMenu', null);
export const manualAnywhereSlot = slot('manualAnywhere', 0);
/** The work item unfolded under its row on the work items tab (its history). */
export const workUnfoldedSlot = slot('workUnfolded', null);
export const triageFoldedSlot = slot('triageFolded', []);
export const triageGroupsFoldedSlot = slot('triageGroupsFolded', []);
export const triageChoicesSlot = slot('triageChoices', null);
export const triageDetailsSlot = slot('triageDetails', []);
/** The items whose parts are listed under their row, and the parts left for later the person chose (coach.ts partRows). */
export const partsOpenSlot = slot('partsOpen', []);
export const partsChosenSlot = slot('partsChosen', []);
/** The 好，做吧 the person pressed, on their way until their own turn ends (coach.ts GoneOn). */
export const goneOnSlot = slot('goneOn', []);
export const doingSlot = slot('doing', null);
export const proposalsSlot = slot('proposals', null);
export const rulesSlot = slot('rules', null);
/** The practice whose 改成规定 was pressed: the one practice the rule tool may write a rule for. */
export const pendingRuleSlot = slot('pendingRule', null);
/** The share dialog's text, shown to select where nothing can be copied (the desktop has no clipboard for a plugin). */
export const sharedTextSlot = slot('sharedText', null);
