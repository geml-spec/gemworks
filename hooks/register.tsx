import type { EngineInterface, Register, ToolCallResult } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { GemworksJson, GemworksTab } from './state'
import { preferAnswer, preferQuestion } from '../dist/core/asking.js'
import type { Answered } from '../dist/core/asking.js'
import { CLAUDE_CODE_TOOLS } from '../dist/core/host-tools.js'
import { commitMessageFiles } from '../dist/core/commit-message.js'
import { FLOW_TOOLS } from '../dist/core/verb-specs.js'
import type { VerbName } from '../dist/core/verb-specs.js'
import type { BoardAction, BoardTab, Dialog, JournalFilter, Pressable, ShareHow, ShareWhat } from '../dist/shell/actions.js'
import { asksAfterTurn, bandLine, heldSteps, leadOf, newsOf, NO_FACTS, NO_MEMORY, nowRows, openAfter, pendingNote, pressablesFor, pressedOf, queuedSent, remember, standingOf, stepPressables } from '../dist/shell/attention.js'
import type { Queued } from '../dist/shell/attention.js'
import type { AttentionFacts, AttentionMemory } from '../dist/shell/attention.js'
import { envParts, remoteInPlay } from '../dist/shell/env.js'
import { engineGapText, engineVersionOf, failureText, goneCallOf, isNeeded } from '../dist/hosts/claude-code/engine.js'
import { captureHint, offersCapture } from '../dist/hosts/claude-code/screenshot.js'
import { appendEvents, currentTurn, decisionsContext, decisionsSince, formatLog, isLogName, legacyLogName, logName, nextTurn, NOTE_TOOL, noteEvents, noteReply, parseLog, personPrompts, pressedPrompt, readNote, SAME_PROMPT_MS, SESSIONS_GITIGNORE, SESSIONS_PROMPT, summarize, withEarlierTurns } from '../dist/core/session-log.js'
import type { NoteRead, SeenRun, SessionEvent, SessionSummary } from '../dist/core/session-log.js'
import { checkRequest, flowRequest, labelRequest, linkKey, promptId, readChecks, readFlowDraft, readLabels, readThemes, themeRequest, typedWords } from '../dist/core/corrections.js'
import type { LabelledPrompt } from '../dist/core/corrections.js'
import { ARTIFACT_TOOL, isMadeForPeople } from '../dist/core/artifact-tool.js'
import { ASK_PROMPT, ASK_TOOL, askedOf } from '../dist/core/ask-tool.js'
import { BRIEF_TOOL, briefText, decisionsOfItem, NO_BRIEF } from '../dist/core/brief.js'
import { askedElsewhere, askedElsewhereContext, readMark, sessionsDirIn } from '../dist/core/bind.js'
import { processGaps } from '../dist/core/audit.js'
import { FINDINGS_TOOL } from '../dist/core/critique.js'
import type { PendingTriage, Verdict } from '../dist/core/critique.js'
import { COACH_FLOWS, coachBand, flowsIn, goneOnAfterTurn, goneOnSent, itemProgress, readCoachFlow, ruleItem, turnItem, turnWords, WORK_REMINDER, WORK_TOOL, workContext, workEvents, workItemsOf, workPrompt } from '../dist/shell/coach.js'
import type { CoachFlow, CoachFocus, Doing, GoneOn, WorkGroup, WorkItem } from '../dist/shell/coach.js'
import { memoryMoveContext, PRACTICE_PROMPT, PRACTICE_TOOL, practiceAnswer, practiceContext } from '../dist/hosts/claude-code/practice.js'
import { isNew, newPractices, type Practice } from '../dist/core/practices.js'
import { expireEvent, expiring, exportText as flowExport, flowText, GROWTH_PROMPT, isRulesFile, newProposals, parseProposals, parseRules, PROPOSE_TOOL, proposalsText, renameContext, RULE_TOOL, RULES_FILE_HELD, ruleRefusal, rulesText, rulesWatched, skippedSteps, type Proposal, type Rule } from '../dist/shell/growth.js'
import { keysOf } from '../dist/core/dictionary.js'
import { isVisualTool, visualFileName, visualPage } from '../dist/hosts/claude-code/visual.js'
import { promptShown, transcriptEvents, type Transcript } from '../dist/core/transcript.js'
import type { Asked } from '../dist/core/ask-tool.js'
import type { AttachedClient, HostInfo } from '../dist/shell/env.js'
import { BROWSER_PROGID_ARGV, baseName, browserCommandArgv, browserExeOf, openersFor, opensInBrowser, progIdOf } from '../dist/shell/open-file.js'
import { bandView, cellWidth, MARK, MARK_SVG, SEP, SVG_XMLNS, toneProps, truncate, wrapCells } from '../dist/shell/band.js'
import type { BandView, Tone } from '../dist/shell/band.js'
import { BOARD_ID, ciSuggestions, DIALOG_ID, glyphSvg, heldRows, HOME_TAB, hostName, ICON_CHAR, ICON_SVG, ICON_TONE, paneRows, projectPath, sessionLabel, TAB_IDS, tabs, toolSuggestions } from '../dist/shell/board.js'
import type { BoardRow, Glyph, Icon } from '../dist/shell/board.js'
import { boardFailure, boardText, COMMAND_HINT, commandText, parseCommand, traceText } from '../dist/hosts/claude-code/command.js'
import { afterNeeded, beforeDecision, checkoutProbe, isOwnTool, matchesUnit, paramsToFill } from '../dist/shell/fastpath.js'
import type { BeforeDecision, CallFacts } from '../dist/shell/fastpath.js'
import { inboxItems, othersWaiting, pendingList, shortReason } from '../dist/shell/inbox.js'
import type { InboxItem } from '../dist/shell/inbox.js'
import { BRIDGE_TIMEOUT_MS, decodeResponse, encodeRequest, OWN_PROCESS_OPS, SLOW_TIMEOUT_MS, unreadableText } from '../dist/shell/protocol.js'
import type { BoardData, BridgeOp, BridgeRequest, BridgeResponse, CorrectionsView, ShellStatus, TodoCount } from '../dist/shell/protocol.js'
import { encodeServed, servedAnswer } from '../dist/shell/protocol.js'
import { bashExitCode, bridgeInput, contextOf, hasGitOperation, nodeMajor, toolArgs, touchedPath, writtenPath } from '../dist/shell/readers.js'
import { answerGist, logExport, promptLine, withLogged, withRowIds } from '../dist/shell/sessions.js'
import type { PromptRecord } from '../dist/shell/sessions.js'
import type { TurnMoved } from '../dist/shell/board.js'
import { MADE_VIEW, type MadeView } from '../dist/shell/made.js'
import type { MadeAll } from '../dist/shell/protocol.js'
import type { MemoryList } from '../dist/store/memory.js'
import { fitToBudget, stepDown } from '../dist/hosts/claude-code/budget.js'
import { hhmm } from '../dist/shell/time.js'
import { dayKey, mergeBooks, noteUse, pruneBook, usageKeys, usesSince } from '../dist/shell/usage.js'
import type { UsageBook } from '../dist/shell/usage.js'
import { DEFAULT_SETTINGS, settingsFrom } from '../dist/hosts/claude-code/settings.js'
import type { Settings } from '../dist/hosts/claude-code/settings.js'
import { statusShareText } from '../dist/hosts/claude-code/share.js'
import { HEADER_LOCKUP, LOCKUP_SVG } from '../dist/hosts/claude-code/brand.js'
import { releaseNotesOf } from '../dist/hosts/claude-code/release-notes.js'
import { waitingNotices } from '../dist/hosts/claude-code/notices.js'
import { asksJudgeRequest, judgementLine, judgeOptions, judgeRequest, JUDGEMENT_MS, readAsksJudgement, readJudgement } from '../dist/hosts/claude-code/judge.js'
import type { Judgement, JudgeOption } from '../dist/hosts/claude-code/judge.js'
import { langOf, wordsFor } from '../dist/shell/text.js'
import type { T } from '../dist/shell/text.js'
import { picksText } from '../dist/shell/attention.js'
import { isDeferral } from '../dist/core/session-log.js'
import { ANYWHERE_FOLDED, closeEvent, holdEvent, pressEvent, stripText } from '../dist/shell/coach.js'
import { triageEvents, critiqueAgentItem, critiqueBrief, critiqueDue, critiqueMet, CRITIQUE_DAILY, findingsOf, lensesForSize, pendingTriage, readFindings, spendOf, spentSince, unreviewedEvent } from '../dist/core/critique.js'
import { applyToFlow, referenceName, referenceProposals, newFlow, ruleAsk } from '../dist/shell/growth.js'
import { pathTyped, sessionExportOf } from '../dist/shell/sessions.js'
import { MADE_PAGE } from '../dist/shell/made.js'
import { captureFailed, capturesFor } from '../dist/hosts/claude-code/screenshot.js'
import { withSetting } from '../dist/hosts/claude-code/settings.js'
import type { FindingLine, FlowEdgeRow } from '../dist/shell/board.js'
import { lensesFor } from '../dist/core/lenses.js'
import type { Lens } from '../dist/core/lenses.js'
import { allowedOutward, outwardAnswer, outwardOf, outwardQuestion } from '../dist/core/outward.js'
import { publishedLink } from '../dist/core/artifact-tool.js'
import { mayWriteOnlineDoc, onlineDocWrites } from '../dist/core/online-docs.js'
import type { Judge } from '../dist/core/progress.js'
import { BRAND_RED } from '../dist/shell/band.js'
import { inputAction } from '../dist/shell/board.js'
import { BOARD_READ_MS, LATE, LEDGER_MODEL, OWN_HOST, PANE_TITLE, PROMPTS_KEPT, STORE_SETTINGS, STRICT_FLOW, act, appendOwn, attentionNow, attentionOnPrompt, bandNow, bar, boardView, briefFor, capture, coachFlows, coachFlowsKept, correctionsKept, dialogRows, dismissedOf, doingKept, envNow, gemlDir, goneOnKept, headerRows, inboxOf, loadBoard, loadCorrections, loadFacts, loadGrowth, loadMemory, loadOutward, loadPractices, loadProjectSessions, loadStored, logsRead, marketplaceOf, nowIso, openBoard, ownLogText, practicesKept, pressSay, pressSent, proposalsKept, readAttention, readBoard, readPrompts, readQueued, readSettings, readShell, reasonOf, restoreFromLog, rulesFresh, rulesKept, saveProposals, saveRules, setQueued, setTurnBusy, settingsStale, share, shareStatus, signoffAfter, storePrompts, storeUsage, tabRows, takeOption, themeLedger, traceLine, turnBusy, usageDrawn, within, wordsNow, workItems, freshWorkItems, writeRule } from '../dist/shell/board-app.js'
import type { Attention, Header } from '../dist/shell/board-app.js'
import type { InitState } from '../dist/shell/board-state.js'
import type { BoardHost } from '../dist/shell/board-host.js'
import { answeredSlot, artifactMenuSlot, askedSlot, attentionSlot, boardProblemSlot, boardSlot, boundSlot, browserSlot, clientsSlot, coachFlowsSlot, coachFocusSlot, committedSlot, composeCutSlot, composedSlot, correctionsSlot, critiqueAgentsSlot, critiqueHeldSlot, critiqueRunsSlot, critiqueToldSlot, renameToldSlot, decisionsSeenSlot, decisionsShownSlot, deliveredSlot, dialogSlot, dismissedSlot, docsOpenSlot, doingSlot, doneOpenSlot, droppedOpenSlot, engineGapSlot, engineSlot, evidenceSlot, expandedSlot, expandedTurnSlot, exportedForSlot, exportedSlot, factsAtReplySlot, factsSlot, filterSlot, flowStateSlot, flowSwitchSlot, goneOnSlot, heldOpenSlot, hostSlot, initSlot, judgedSlot, lastFileSlot, leftAsksSlot, lensesSlot, localeSlot, madeAllSlot, madeElsewhereSlot, madeHereSlot, madeOnlineSlot, madeViewSlot, manualAnywhereSlot, manualExpandedSlot, manualMenuSlot, memoryAskedSlot, memoryEditSlot, memoryGroupSlot, memoryMenuSlot, memoryShownSlot, memorySlot, nodeSlot, notMadeSlot, notifiedSlot, notifiedWaitingSlot, openSessionSlot, originSlot, outwardSlot, passesSlot, pendingRuleSlot, pickedSlot, practicesSlot, preferPassedSlot, pressedSlot, problemSlot, projectSessionsSlot, promptsSlot, proposalsSlot, queuedSlot, reloadSlot, rootSlot, rulesSlot, runsSlot, seenInboxSlot, sessionFlowSlot, sessionLineSlot, sessionRunsSlot, sessionsAllSlot, sessionsDirSlot, settingsSlot, setupSlot, shareSlot, sharedTextSlot, shellSlot, startedAtSlot, tabSlot, tidyingSlot, todoSlot, toldSlot, toolMenuSlot, toolNamingSlot, toolQuerySlot, toolsOpenSlot, triageChoicesSlot, triageDetailsSlot, partsOpenSlot, partsChosenSlot, triageFoldedSlot, triageGroupsFoldedSlot, turnsShownSlot, usageBookSlot, usagePendingSlot, versionSlot, workOpenSlot, workUnfoldedSlot, workflowsSlot } from '../dist/shell/board-state.js'
import type { Slot } from '../dist/shell/board-state.js'

// Gemworks's Claude Code shell. This module runs with no Node and no DOM: from
// the latest policy snapshot it decides whether a tool call can matter to the
// workflow, and asks the bundled CLI (dist/gemworks.mjs: one JSON request on
// stdin, one JSON answer on stdout) only when it can. The files written under a
// lock — journals, .geml/context.geml, the dictionary, the backlog, the
// artifacts table — belong to the CLI; the session record, the proposals, the
// rules and the project's own starter flows this module writes whole itself. Gemworks fails
// open: when Node is missing, the bridge fails or times out, or an answer does
// not parse, the call goes through, nothing is recorded, and the band says
// what is wrong; a start that got no answer is tried again by a later tool
// call, prompt or /gemworks, at most once a minute. Each tool call carries the
// directory it starts in, and one that may act in another checkout (a
// worktree, another repository) always goes to the bridge, which attributes
// it to that checkout's work item; the band stays on the session's. A
// main-loop call carries the stage the main loop last read, so an answer on
// another work item (a branch switch, another episode) hands that item over
// in the result. A call no row of the dictionary takes goes through: whether
// it is safe is Claude Code's permission system's call, not the workflow's.
// The one question asked here, with $.ui.ask, is about a tool that is not its
// use's preferred one; the answer goes through the bridge into the dictionary.
//
// What the person sees (spec §8): the band above the prompt — the mark, the
// one thing that is the person's now with up to three options, how many more
// wait — and the board's five tabs, each drawn from the pure modules under
// src/hosts/claude-code/ and run through `act`. The settings live in the
// plugin's store; the words follow the chosen language.
// ─── what the board keeps
// Each slot of the board's logic (dist/shell/board-state.js) is this module's atom of the same key, with its initial:
// the engine reads a module's state through atoms it declares, so the board's host reads and writes a slot through its
// atom, by key (readSlot, updateSlot).
const lensesAtom = atom({ plugin: 'gemworks', key: 'lenses' } as const, lensesSlot.initial)
const critiqueToldAtom = atom({ plugin: 'gemworks', key: 'critiqueTold' } as const, critiqueToldSlot.initial)
const renameToldAtom = atom({ plugin: 'gemworks', key: 'renameTold' } as const, renameToldSlot.initial)
const critiqueAgentsAtom = atom({ plugin: 'gemworks', key: 'critiqueAgents' } as const, critiqueAgentsSlot.initial)
const critiqueRunsAtom = atom({ plugin: 'gemworks', key: 'critiqueRuns' } as const, critiqueRunsSlot.initial)
const critiqueHeldAtom = atom({ plugin: 'gemworks', key: 'critiqueHeld' } as const, critiqueHeldSlot.initial)
const outwardAtom = atom({ plugin: 'gemworks', key: 'outward' } as const, outwardSlot.initial)
const madeOnlineAtom = atom({ plugin: 'gemworks', key: 'madeOnline' } as const, madeOnlineSlot.initial)
const shellAtom = atom({ plugin: 'gemworks', key: 'shell' } as const, shellSlot.initial)
const problemAtom = atom({ plugin: 'gemworks', key: 'problem' } as const, problemSlot.initial)
const nodeAtom = atom({ plugin: 'gemworks', key: 'node' } as const, nodeSlot.initial)
const rootAtom = atom({ plugin: 'gemworks', key: 'root' } as const, rootSlot.initial)
const runsAtom = atom({ plugin: 'gemworks', key: 'runs' } as const, runsSlot.initial)
const deliveredAtom = atom({ plugin: 'gemworks', key: 'delivered' } as const, deliveredSlot.initial)
const toldAtom = atom({ plugin: 'gemworks', key: 'told' } as const, toldSlot.initial)
const composedAtom = atom({ plugin: 'gemworks', key: 'composed' } as const, composedSlot.initial)
const composeCutAtom = atom({ plugin: 'gemworks', key: 'composeCut' } as const, composeCutSlot.initial)
const lastFileAtom = atom({ plugin: 'gemworks', key: 'lastFile' } as const, lastFileSlot.initial)
const boardAtom = atom({ plugin: 'gemworks', key: 'board' } as const, boardSlot.initial)
const tabAtom = atom({ plugin: 'gemworks', key: 'tab' } as const, tabSlot.initial)
const doneOpenAtom = atom({ plugin: 'gemworks', key: 'doneOpen' } as const, doneOpenSlot.initial)
const droppedOpenAtom = atom({ plugin: 'gemworks', key: 'droppedOpen' } as const, droppedOpenSlot.initial)
const heldOpenAtom = atom({ plugin: 'gemworks', key: 'heldOpen' } as const, heldOpenSlot.initial)
const artifactMenuAtom = atom({ plugin: 'gemworks', key: 'artifactMenu' } as const, artifactMenuSlot.initial)
const docsOpenAtom = atom({ plugin: 'gemworks', key: 'docsOpen' } as const, docsOpenSlot.initial)
const madeAllAtom = atom({ plugin: 'gemworks', key: 'madeAll' } as const, madeAllSlot.initial)
const madeViewAtom = atom({ plugin: 'gemworks', key: 'madeView' } as const, madeViewSlot.initial)
const madeElsewhereAtom = atom({ plugin: 'gemworks', key: 'madeElsewhere' } as const, madeElsewhereSlot.initial)
const madeHereAtom = atom({ plugin: 'gemworks', key: 'madeHere' } as const, madeHereSlot.initial)
const notMadeAtom = atom({ plugin: 'gemworks', key: 'notMade' } as const, notMadeSlot.initial)
const askedAtom = atom({ plugin: 'gemworks', key: 'asked' } as const, askedSlot.initial)
const leftAsksAtom = atom({ plugin: 'gemworks', key: 'leftAsks' } as const, leftAsksSlot.initial)
const answeredAtom = atom({ plugin: 'gemworks', key: 'answered' } as const, answeredSlot.initial)
const flowStateAtom = atom({ plugin: 'gemworks', key: 'flowState' } as const, flowStateSlot.initial)
const flowSwitchAtom = atom({ plugin: 'gemworks', key: 'flowSwitch' } as const, flowSwitchSlot.initial)
const toolQueryAtom = atom({ plugin: 'gemworks', key: 'toolQuery' } as const, toolQuerySlot.initial)
const toolMenuAtom = atom({ plugin: 'gemworks', key: 'toolMenu' } as const, toolMenuSlot.initial)
const toolNamingAtom = atom({ plugin: 'gemworks', key: 'toolNaming' } as const, toolNamingSlot.initial)
const toolsOpenAtom = atom({ plugin: 'gemworks', key: 'toolsOpen' } as const, toolsOpenSlot.initial)
const usageBookAtom = atom({ plugin: 'gemworks', key: 'usageBook' } as const, usageBookSlot.initial)
const usagePendingAtom = atom({ plugin: 'gemworks', key: 'usagePending' } as const, usagePendingSlot.initial)
const dismissedAtom = atom({ plugin: 'gemworks', key: 'dismissed' } as const, dismissedSlot.initial)
const judgedAtom = atom({ plugin: 'gemworks', key: 'judged' } as const, judgedSlot.initial)
const todoAtom = atom({ plugin: 'gemworks', key: 'todo' } as const, todoSlot.initial)
const boardProblemAtom = atom({ plugin: 'gemworks', key: 'boardProblem' } as const, boardProblemSlot.initial)
const setupAtom = atom({ plugin: 'gemworks', key: 'setup' } as const, setupSlot.initial)
const startedAtAtom = atom({ plugin: 'gemworks', key: 'startedAt' } as const, startedAtSlot.initial)
const passesAtom = atom({ plugin: 'gemworks', key: 'passes' } as const, passesSlot.initial)
const preferPassedAtom = atom({ plugin: 'gemworks', key: 'preferPassed' } as const, preferPassedSlot.initial)
const promptsAtom = atom({ plugin: 'gemworks', key: 'prompts' } as const, promptsSlot.initial)
const sessionLineAtom = atom({ plugin: 'gemworks', key: 'sessionLine' } as const, sessionLineSlot.initial)
const sessionFlowAtom = atom({ plugin: 'gemworks', key: 'sessionFlow' } as const, sessionFlowSlot.initial)
const sessionRunsAtom = atom({ plugin: 'gemworks', key: 'sessionRuns' } as const, sessionRunsSlot.initial)
const filterAtom = atom({ plugin: 'gemworks', key: 'filter' } as const, filterSlot.initial)
const expandedAtom = atom({ plugin: 'gemworks', key: 'expanded' } as const, expandedSlot.initial)
const evidenceAtom = atom({ plugin: 'gemworks', key: 'evidence' } as const, evidenceSlot.initial)
const dialogAtom = atom({ plugin: 'gemworks', key: 'dialog' } as const, dialogSlot.initial)
const settingsAtom = atom({ plugin: 'gemworks', key: 'settings' } as const, settingsSlot.initial)
const notifiedAtom = atom({ plugin: 'gemworks', key: 'notified' } as const, notifiedSlot.initial)
const seenInboxAtom = atom({ plugin: 'gemworks', key: 'seenInbox' } as const, seenInboxSlot.initial)
const notifiedWaitingAtom = atom({ plugin: 'gemworks', key: 'notifiedWaiting' } as const, notifiedWaitingSlot.initial)
const localeAtom = atom({ plugin: 'gemworks', key: 'locale' } as const, localeSlot.initial)
const workflowsAtom = atom({ plugin: 'gemworks', key: 'workflows' } as const, workflowsSlot.initial)
const shareAtom = atom({ plugin: 'gemworks', key: 'share' } as const, shareSlot.initial)
const versionAtom = atom({ plugin: 'gemworks', key: 'version' } as const, versionSlot.initial)
const engineAtom = atom({ plugin: 'gemworks', key: 'engine' } as const, engineSlot.initial)
const engineGapAtom = atom({ plugin: 'gemworks', key: 'engineGap' } as const, engineGapSlot.initial)
const attentionAtom = atom({ plugin: 'gemworks', key: 'attention' } as const, attentionSlot.initial)
const factsAtom = atom({ plugin: 'gemworks', key: 'facts' } as const, factsSlot.initial)
const factsAtReplyAtom = atom({ plugin: 'gemworks', key: 'factsAtReply' } as const, factsAtReplySlot.initial)
const reloadAtom = atom({ plugin: 'gemworks', key: 'reload' } as const, reloadSlot.initial)
const hostAtom = atom({ plugin: 'gemworks', key: 'host' } as const, hostSlot.initial)
const browserAtom = atom({ plugin: 'gemworks', key: 'browser' } as const, browserSlot.initial)
const clientsAtom = atom({ plugin: 'gemworks', key: 'clients' } as const, clientsSlot.initial)
const originAtom = atom({ plugin: 'gemworks', key: 'origin' } as const, originSlot.initial)
const queuedAtom = atom({ plugin: 'gemworks', key: 'queued' } as const, queuedSlot.initial)
const sessionsDirAtom = atom({ plugin: 'gemworks', key: 'sessionsDir' } as const, sessionsDirSlot.initial)
const boundAtom = atom({ plugin: 'gemworks', key: 'bound' } as const, boundSlot.initial)
const projectSessionsAtom = atom({ plugin: 'gemworks', key: 'projectSessions' } as const, projectSessionsSlot.initial)
const openSessionAtom = atom({ plugin: 'gemworks', key: 'openSession' } as const, openSessionSlot.initial)
const initAtom = atom({ plugin: 'gemworks', key: 'init' } as const, initSlot.initial)
const sessionsAllAtom = atom({ plugin: 'gemworks', key: 'sessionsAll' } as const, sessionsAllSlot.initial)
const decisionsShownAtom = atom({ plugin: 'gemworks', key: 'decisionsShown' } as const, decisionsShownSlot.initial)
const turnsShownAtom = atom({ plugin: 'gemworks', key: 'turnsShown' } as const, turnsShownSlot.initial)
const pickedAtom = atom({ plugin: 'gemworks', key: 'picked' } as const, pickedSlot.initial)
const tidyingAtom = atom({ plugin: 'gemworks', key: 'tidying' } as const, tidyingSlot.initial)
const memoryAtom = atom({ plugin: 'gemworks', key: 'memory' } as const, memorySlot.initial)
const memoryGroupAtom = atom({ plugin: 'gemworks', key: 'memoryGroup' } as const, memoryGroupSlot.initial)
const memoryMenuAtom = atom({ plugin: 'gemworks', key: 'memoryMenu' } as const, memoryMenuSlot.initial)
const memoryEditAtom = atom({ plugin: 'gemworks', key: 'memoryEdit' } as const, memoryEditSlot.initial)
const memoryShownAtom = atom({ plugin: 'gemworks', key: 'memoryShown' } as const, memoryShownSlot.initial)
const decisionsSeenAtom = atom({ plugin: 'gemworks', key: 'decisionsSeen' } as const, decisionsSeenSlot.initial)
const committedAtom = atom({ plugin: 'gemworks', key: 'committed' } as const, committedSlot.initial)
const expandedTurnAtom = atom({ plugin: 'gemworks', key: 'expandedTurn' } as const, expandedTurnSlot.initial)
const exportedAtom = atom({ plugin: 'gemworks', key: 'exported' } as const, exportedSlot.initial)
const exportedForAtom = atom({ plugin: 'gemworks', key: 'exportedFor' } as const, exportedForSlot.initial)
const coachFlowsAtom = atom({ plugin: 'gemworks', key: 'coachFlows' } as const, coachFlowsSlot.initial)
const coachFocusAtom = atom({ plugin: 'gemworks', key: 'coachFocus' } as const, coachFocusSlot.initial)
const workOpenAtom = atom({ plugin: 'gemworks', key: 'workOpen' } as const, workOpenSlot.initial)
const practicesAtom = atom({ plugin: 'gemworks', key: 'practices' } as const, practicesSlot.initial)
const pressedAtom = atom({ plugin: 'gemworks', key: 'pressed' } as const, pressedSlot.initial)
const correctionsAtom = atom({ plugin: 'gemworks', key: 'corrections' } as const, correctionsSlot.initial)
const memoryAskedAtom = atom({ plugin: 'gemworks', key: 'memoryAsked' } as const, memoryAskedSlot.initial)
const manualExpandedAtom = atom({ plugin: 'gemworks', key: 'manualExpanded' } as const, manualExpandedSlot.initial)
const manualMenuAtom = atom({ plugin: 'gemworks', key: 'manualMenu' } as const, manualMenuSlot.initial)
const manualAnywhereAtom = atom({ plugin: 'gemworks', key: 'manualAnywhere' } as const, manualAnywhereSlot.initial)
const workUnfoldedAtom = atom({ plugin: 'gemworks', key: 'workUnfolded' } as const, workUnfoldedSlot.initial)
const triageFoldedAtom = atom({ plugin: 'gemworks', key: 'triageFolded' } as const, triageFoldedSlot.initial)
const triageGroupsFoldedAtom = atom({ plugin: 'gemworks', key: 'triageGroupsFolded' } as const, triageGroupsFoldedSlot.initial)
const triageChoicesAtom = atom({ plugin: 'gemworks', key: 'triageChoices' } as const, triageChoicesSlot.initial)
const triageDetailsAtom = atom({ plugin: 'gemworks', key: 'triageDetails' } as const, triageDetailsSlot.initial)
const partsOpenAtom = atom({ plugin: 'gemworks', key: 'partsOpen' } as const, partsOpenSlot.initial)
const partsChosenAtom = atom({ plugin: 'gemworks', key: 'partsChosen' } as const, partsChosenSlot.initial)
const goneOnAtom = atom({ plugin: 'gemworks', key: 'goneOn' } as const, goneOnSlot.initial)
const doingAtom = atom({ plugin: 'gemworks', key: 'doing' } as const, doingSlot.initial)
const proposalsAtom = atom({ plugin: 'gemworks', key: 'proposals' } as const, proposalsSlot.initial)
const rulesAtom = atom({ plugin: 'gemworks', key: 'rules' } as const, rulesSlot.initial)
const pendingRuleAtom = atom({ plugin: 'gemworks', key: 'pendingRule' } as const, pendingRuleSlot.initial)
const sharedTextAtom = atom({ plugin: 'gemworks', key: 'sharedText' } as const, sharedTextSlot.initial)

/** A slot of the board's logic, read through this module's atom of its key; its initial for a key of none. */
async function readSlot<T>($: EngineInterface, slot: Slot<T>): Promise<T> {
  switch (slot.ref.key) {
    case 'lenses': return (await read($, lensesAtom)) as T
    case 'critiqueTold': return (await read($, critiqueToldAtom)) as T
    case 'renameTold': return (await read($, renameToldAtom)) as T
    case 'critiqueAgents': return (await read($, critiqueAgentsAtom)) as T
    case 'critiqueRuns': return (await read($, critiqueRunsAtom)) as T
    case 'critiqueHeld': return (await read($, critiqueHeldAtom)) as T
    case 'outward': return (await read($, outwardAtom)) as T
    case 'madeOnline': return (await read($, madeOnlineAtom)) as T
    case 'shell': return (await read($, shellAtom)) as T
    case 'problem': return (await read($, problemAtom)) as T
    case 'node': return (await read($, nodeAtom)) as T
    case 'root': return (await read($, rootAtom)) as T
    case 'runs': return (await read($, runsAtom)) as T
    case 'delivered': return (await read($, deliveredAtom)) as T
    case 'told': return (await read($, toldAtom)) as T
    case 'composed': return (await read($, composedAtom)) as T
    case 'composeCut': return (await read($, composeCutAtom)) as T
    case 'lastFile': return (await read($, lastFileAtom)) as T
    case 'board': return (await read($, boardAtom)) as T
    case 'tab': return (await read($, tabAtom)) as T
    case 'doneOpen': return (await read($, doneOpenAtom)) as T
    case 'droppedOpen': return (await read($, droppedOpenAtom)) as T
    case 'heldOpen': return (await read($, heldOpenAtom)) as T
    case 'artifactMenu': return (await read($, artifactMenuAtom)) as T
    case 'docsOpen': return (await read($, docsOpenAtom)) as T
    case 'madeAll': return (await read($, madeAllAtom)) as T
    case 'madeView': return (await read($, madeViewAtom)) as T
    case 'madeElsewhere': return (await read($, madeElsewhereAtom)) as T
    case 'madeHere': return (await read($, madeHereAtom)) as T
    case 'notMade': return (await read($, notMadeAtom)) as T
    case 'asked': return (await read($, askedAtom)) as T
    case 'leftAsks': return (await read($, leftAsksAtom)) as T
    case 'answered': return (await read($, answeredAtom)) as T
    case 'flowState': return (await read($, flowStateAtom)) as T
    case 'flowSwitch': return (await read($, flowSwitchAtom)) as T
    case 'toolQuery': return (await read($, toolQueryAtom)) as T
    case 'toolMenu': return (await read($, toolMenuAtom)) as T
    case 'toolNaming': return (await read($, toolNamingAtom)) as T
    case 'toolsOpen': return (await read($, toolsOpenAtom)) as T
    case 'usageBook': return (await read($, usageBookAtom)) as T
    case 'usagePending': return (await read($, usagePendingAtom)) as T
    case 'dismissed': return (await read($, dismissedAtom)) as T
    case 'judged': return (await read($, judgedAtom)) as T
    case 'todo': return (await read($, todoAtom)) as T
    case 'boardProblem': return (await read($, boardProblemAtom)) as T
    case 'setup': return (await read($, setupAtom)) as T
    case 'startedAt': return (await read($, startedAtAtom)) as T
    case 'passes': return (await read($, passesAtom)) as T
    case 'preferPassed': return (await read($, preferPassedAtom)) as T
    case 'prompts': return (await read($, promptsAtom)) as T
    case 'sessionLine': return (await read($, sessionLineAtom)) as T
    case 'sessionFlow': return (await read($, sessionFlowAtom)) as T
    case 'sessionRuns': return (await read($, sessionRunsAtom)) as T
    case 'filter': return (await read($, filterAtom)) as T
    case 'expanded': return (await read($, expandedAtom)) as T
    case 'evidence': return (await read($, evidenceAtom)) as T
    case 'dialog': return (await read($, dialogAtom)) as T
    case 'settings': return (await read($, settingsAtom)) as T
    case 'notified': return (await read($, notifiedAtom)) as T
    case 'seenInbox': return (await read($, seenInboxAtom)) as T
    case 'notifiedWaiting': return (await read($, notifiedWaitingAtom)) as T
    case 'locale': return (await read($, localeAtom)) as T
    case 'workflows': return (await read($, workflowsAtom)) as T
    case 'share': return (await read($, shareAtom)) as T
    case 'version': return (await read($, versionAtom)) as T
    case 'engine': return (await read($, engineAtom)) as T
    case 'engineGap': return (await read($, engineGapAtom)) as T
    case 'attention': return (await read($, attentionAtom)) as T
    case 'facts': return (await read($, factsAtom)) as T
    case 'factsAtReply': return (await read($, factsAtReplyAtom)) as T
    case 'reload': return (await read($, reloadAtom)) as T
    case 'host': return (await read($, hostAtom)) as T
    case 'browser': return (await read($, browserAtom)) as T
    case 'clients': return (await read($, clientsAtom)) as T
    case 'origin': return (await read($, originAtom)) as T
    case 'queued': return (await read($, queuedAtom)) as T
    case 'sessionsDir': return (await read($, sessionsDirAtom)) as T
    case 'bound': return (await read($, boundAtom)) as T
    case 'projectSessions': return (await read($, projectSessionsAtom)) as T
    case 'openSession': return (await read($, openSessionAtom)) as T
    case 'init': return (await read($, initAtom)) as T
    case 'sessionsAll': return (await read($, sessionsAllAtom)) as T
    case 'decisionsShown': return (await read($, decisionsShownAtom)) as T
    case 'turnsShown': return (await read($, turnsShownAtom)) as T
    case 'picked': return (await read($, pickedAtom)) as T
    case 'tidying': return (await read($, tidyingAtom)) as T
    case 'memory': return (await read($, memoryAtom)) as T
    case 'memoryGroup': return (await read($, memoryGroupAtom)) as T
    case 'memoryMenu': return (await read($, memoryMenuAtom)) as T
    case 'memoryEdit': return (await read($, memoryEditAtom)) as T
    case 'memoryShown': return (await read($, memoryShownAtom)) as T
    case 'decisionsSeen': return (await read($, decisionsSeenAtom)) as T
    case 'committed': return (await read($, committedAtom)) as T
    case 'expandedTurn': return (await read($, expandedTurnAtom)) as T
    case 'exported': return (await read($, exportedAtom)) as T
    case 'exportedFor': return (await read($, exportedForAtom)) as T
    case 'coachFlows': return (await read($, coachFlowsAtom)) as T
    case 'coachFocus': return (await read($, coachFocusAtom)) as T
    case 'workOpen': return (await read($, workOpenAtom)) as T
    case 'practices': return (await read($, practicesAtom)) as T
    case 'pressed': return (await read($, pressedAtom)) as T
    case 'corrections': return (await read($, correctionsAtom)) as T
    case 'memoryAsked': return (await read($, memoryAskedAtom)) as T
    case 'manualExpanded': return (await read($, manualExpandedAtom)) as T
    case 'manualMenu': return (await read($, manualMenuAtom)) as T
    case 'manualAnywhere': return (await read($, manualAnywhereAtom)) as T
    case 'workUnfolded': return (await read($, workUnfoldedAtom)) as T
    case 'triageFolded': return (await read($, triageFoldedAtom)) as T
    case 'triageGroupsFolded': return (await read($, triageGroupsFoldedAtom)) as T
    case 'triageChoices': return (await read($, triageChoicesAtom)) as T
    case 'triageDetails': return (await read($, triageDetailsAtom)) as T
    case 'partsOpen': return (await read($, partsOpenAtom)) as T
    case 'partsChosen': return (await read($, partsChosenAtom)) as T
    case 'goneOn': return (await read($, goneOnAtom)) as T
    case 'doing': return (await read($, doingAtom)) as T
    case 'proposals': return (await read($, proposalsAtom)) as T
    case 'rules': return (await read($, rulesAtom)) as T
    case 'pendingRule': return (await read($, pendingRuleAtom)) as T
    case 'sharedText': return (await read($, sharedTextAtom)) as T
    default: return slot.initial
  }
}

/** A slot of the board's logic, changed through this module's atom of its key; unchanged for a key of none. */
async function updateSlot<T>($: EngineInterface, slot: Slot<T>, change: (value: T) => T): Promise<T> {
  switch (slot.ref.key) {
    case 'lenses': return (await update($, lensesAtom, change as never)) as T
    case 'critiqueTold': return (await update($, critiqueToldAtom, change as never)) as T
    case 'renameTold': return (await update($, renameToldAtom, change as never)) as T
    case 'critiqueAgents': return (await update($, critiqueAgentsAtom, change as never)) as T
    case 'critiqueRuns': return (await update($, critiqueRunsAtom, change as never)) as T
    case 'critiqueHeld': return (await update($, critiqueHeldAtom, change as never)) as T
    case 'outward': return (await update($, outwardAtom, change as never)) as T
    case 'madeOnline': return (await update($, madeOnlineAtom, change as never)) as T
    case 'shell': return (await update($, shellAtom, change as never)) as T
    case 'problem': return (await update($, problemAtom, change as never)) as T
    case 'node': return (await update($, nodeAtom, change as never)) as T
    case 'root': return (await update($, rootAtom, change as never)) as T
    case 'runs': return (await update($, runsAtom, change as never)) as T
    case 'delivered': return (await update($, deliveredAtom, change as never)) as T
    case 'told': return (await update($, toldAtom, change as never)) as T
    case 'composed': return (await update($, composedAtom, change as never)) as T
    case 'composeCut': return (await update($, composeCutAtom, change as never)) as T
    case 'lastFile': return (await update($, lastFileAtom, change as never)) as T
    case 'board': return (await update($, boardAtom, change as never)) as T
    case 'tab': return (await update($, tabAtom, change as never)) as T
    case 'doneOpen': return (await update($, doneOpenAtom, change as never)) as T
    case 'droppedOpen': return (await update($, droppedOpenAtom, change as never)) as T
    case 'heldOpen': return (await update($, heldOpenAtom, change as never)) as T
    case 'artifactMenu': return (await update($, artifactMenuAtom, change as never)) as T
    case 'docsOpen': return (await update($, docsOpenAtom, change as never)) as T
    case 'madeAll': return (await update($, madeAllAtom, change as never)) as T
    case 'madeView': return (await update($, madeViewAtom, change as never)) as T
    case 'madeElsewhere': return (await update($, madeElsewhereAtom, change as never)) as T
    case 'madeHere': return (await update($, madeHereAtom, change as never)) as T
    case 'notMade': return (await update($, notMadeAtom, change as never)) as T
    case 'asked': return (await update($, askedAtom, change as never)) as T
    case 'leftAsks': return (await update($, leftAsksAtom, change as never)) as T
    case 'answered': return (await update($, answeredAtom, change as never)) as T
    case 'flowState': return (await update($, flowStateAtom, change as never)) as T
    case 'flowSwitch': return (await update($, flowSwitchAtom, change as never)) as T
    case 'toolQuery': return (await update($, toolQueryAtom, change as never)) as T
    case 'toolMenu': return (await update($, toolMenuAtom, change as never)) as T
    case 'toolNaming': return (await update($, toolNamingAtom, change as never)) as T
    case 'toolsOpen': return (await update($, toolsOpenAtom, change as never)) as T
    case 'usageBook': return (await update($, usageBookAtom, change as never)) as T
    case 'usagePending': return (await update($, usagePendingAtom, change as never)) as T
    case 'dismissed': return (await update($, dismissedAtom, change as never)) as T
    case 'judged': return (await update($, judgedAtom, change as never)) as T
    case 'todo': return (await update($, todoAtom, change as never)) as T
    case 'boardProblem': return (await update($, boardProblemAtom, change as never)) as T
    case 'setup': return (await update($, setupAtom, change as never)) as T
    case 'startedAt': return (await update($, startedAtAtom, change as never)) as T
    case 'passes': return (await update($, passesAtom, change as never)) as T
    case 'preferPassed': return (await update($, preferPassedAtom, change as never)) as T
    case 'prompts': return (await update($, promptsAtom, change as never)) as T
    case 'sessionLine': return (await update($, sessionLineAtom, change as never)) as T
    case 'sessionFlow': return (await update($, sessionFlowAtom, change as never)) as T
    case 'sessionRuns': return (await update($, sessionRunsAtom, change as never)) as T
    case 'filter': return (await update($, filterAtom, change as never)) as T
    case 'expanded': return (await update($, expandedAtom, change as never)) as T
    case 'evidence': return (await update($, evidenceAtom, change as never)) as T
    case 'dialog': return (await update($, dialogAtom, change as never)) as T
    case 'settings': return (await update($, settingsAtom, change as never)) as T
    case 'notified': return (await update($, notifiedAtom, change as never)) as T
    case 'seenInbox': return (await update($, seenInboxAtom, change as never)) as T
    case 'notifiedWaiting': return (await update($, notifiedWaitingAtom, change as never)) as T
    case 'locale': return (await update($, localeAtom, change as never)) as T
    case 'workflows': return (await update($, workflowsAtom, change as never)) as T
    case 'share': return (await update($, shareAtom, change as never)) as T
    case 'version': return (await update($, versionAtom, change as never)) as T
    case 'engine': return (await update($, engineAtom, change as never)) as T
    case 'engineGap': return (await update($, engineGapAtom, change as never)) as T
    case 'attention': return (await update($, attentionAtom, change as never)) as T
    case 'facts': return (await update($, factsAtom, change as never)) as T
    case 'factsAtReply': return (await update($, factsAtReplyAtom, change as never)) as T
    case 'reload': return (await update($, reloadAtom, change as never)) as T
    case 'host': return (await update($, hostAtom, change as never)) as T
    case 'browser': return (await update($, browserAtom, change as never)) as T
    case 'clients': return (await update($, clientsAtom, change as never)) as T
    case 'origin': return (await update($, originAtom, change as never)) as T
    case 'queued': return (await update($, queuedAtom, change as never)) as T
    case 'sessionsDir': return (await update($, sessionsDirAtom, change as never)) as T
    case 'bound': return (await update($, boundAtom, change as never)) as T
    case 'projectSessions': return (await update($, projectSessionsAtom, change as never)) as T
    case 'openSession': return (await update($, openSessionAtom, change as never)) as T
    case 'init': return (await update($, initAtom, change as never)) as T
    case 'sessionsAll': return (await update($, sessionsAllAtom, change as never)) as T
    case 'decisionsShown': return (await update($, decisionsShownAtom, change as never)) as T
    case 'turnsShown': return (await update($, turnsShownAtom, change as never)) as T
    case 'picked': return (await update($, pickedAtom, change as never)) as T
    case 'tidying': return (await update($, tidyingAtom, change as never)) as T
    case 'memory': return (await update($, memoryAtom, change as never)) as T
    case 'memoryGroup': return (await update($, memoryGroupAtom, change as never)) as T
    case 'memoryMenu': return (await update($, memoryMenuAtom, change as never)) as T
    case 'memoryEdit': return (await update($, memoryEditAtom, change as never)) as T
    case 'memoryShown': return (await update($, memoryShownAtom, change as never)) as T
    case 'decisionsSeen': return (await update($, decisionsSeenAtom, change as never)) as T
    case 'committed': return (await update($, committedAtom, change as never)) as T
    case 'expandedTurn': return (await update($, expandedTurnAtom, change as never)) as T
    case 'exported': return (await update($, exportedAtom, change as never)) as T
    case 'exportedFor': return (await update($, exportedForAtom, change as never)) as T
    case 'coachFlows': return (await update($, coachFlowsAtom, change as never)) as T
    case 'coachFocus': return (await update($, coachFocusAtom, change as never)) as T
    case 'workOpen': return (await update($, workOpenAtom, change as never)) as T
    case 'practices': return (await update($, practicesAtom, change as never)) as T
    case 'pressed': return (await update($, pressedAtom, change as never)) as T
    case 'corrections': return (await update($, correctionsAtom, change as never)) as T
    case 'memoryAsked': return (await update($, memoryAskedAtom, change as never)) as T
    case 'manualExpanded': return (await update($, manualExpandedAtom, change as never)) as T
    case 'manualMenu': return (await update($, manualMenuAtom, change as never)) as T
    case 'manualAnywhere': return (await update($, manualAnywhereAtom, change as never)) as T
    case 'workUnfolded': return (await update($, workUnfoldedAtom, change as never)) as T
    case 'triageFolded': return (await update($, triageFoldedAtom, change as never)) as T
    case 'triageGroupsFolded': return (await update($, triageGroupsFoldedAtom, change as never)) as T
    case 'triageChoices': return (await update($, triageChoicesAtom, change as never)) as T
    case 'triageDetails': return (await update($, triageDetailsAtom, change as never)) as T
    case 'partsOpen': return (await update($, partsOpenAtom, change as never)) as T
    case 'partsChosen': return (await update($, partsChosenAtom, change as never)) as T
    case 'goneOn': return (await update($, goneOnAtom, change as never)) as T
    case 'doing': return (await update($, doingAtom, change as never)) as T
    case 'proposals': return (await update($, proposalsAtom, change as never)) as T
    case 'rules': return (await update($, rulesAtom, change as never)) as T
    case 'pendingRule': return (await update($, pendingRuleAtom, change as never)) as T
    case 'sharedText': return (await update($, sharedTextAtom, change as never)) as T
    default: return slot.initial
  }
}

// ─── the board's host
// The board's logic (dist/shell/board-app.js) runs on a BoardHost: this engine's calls, each a closure over $ here,
// so $ itself stays in this file, and the bridge.

/** Claude Code updates the plugin from the marketplace it came from, which the folder it runs from names. */
function claudeUpdate(root: string): string {
  const market = marketplaceOf(root)
  return `claude plugin update gemworks${market !== undefined ? `@${market}` : ''}`
}

/** The board's host made of this engine: a new one each time, $ being only ever called (claude plugin validate). */
function hostOf($: EngineInterface): BoardHost {
  return {
    host: OWN_HOST,
    can: { fill: true, copy: true, model: true, scroll: true, capture: true, critique: true, edit: true, holds: true },
    // Keys quoted where they match read and update from claude-code: the plugin directory takes a bare one for a use of that function.
    state: { 'read': (slot) => readSlot($, slot), 'update': (slot, change) => updateSlot($, slot, change) },
    fs: {
      'read': (path) => $.fs.read(path),
      write: (path, text) => $.fs.write(path, text),
      exists: (path) => $.fs.exists(path),
      list: (dir) => $.fs.list(dir),
      stat: (path) => $.fs.stat(path),
    },
    clock: { now: () => $.clock.now(), after: (ms, fn) => $.clock.after(ms, fn), sleep: (ms, o) => $.clock.sleep(ms, o) },
    // The engine reads a variable by its literal name: the two the board reads, each spelled out.
    env: { get: (name) => (name === 'HOME' ? $.env.get('HOME') : $.env.get('USERPROFILE')) },
    plugin: { root: $.plugin.root, 'update': [claudeUpdate($.plugin.root)] },
    session: { id: () => $.session.id() },
    store: { get: (key) => $.store.get(key), set: (key, value) => $.store.set(key, value), delete: (key) => $.store.delete(key) },
    prompt: { fill: (o) => $.prompt.fill({ text: o.text, mode: o.mode }), submit: (o) => $.prompt.submit({ text: o.text, asUser: true, consent: o.consent }) },
    process: { run: (argv, o) => $.process.run(argv, o) },
    model: { complete: (o) => $.model.complete(o) },
    ui: {
      toast: (text) => $.ui.toast(text),
      ask: (question, options) => $.ui.ask(question, options),
      open: (o) => $.ui.open(o),
      close: (o) => $.ui.close(o),
      copy: (o) => $.ui.copy(o),
      notify: (text, o) => $.ui.notify(text, o),
      invalidate: () => $.ui.invalidate('ui.render'),
      log: (text) => $.ui.log(text),
      scroll: (o) => $.ui.scroll(o),
      panes: () => $.ui.panes(),
    },
    request: (op, timeoutMs, onFile) => bridge($, op, timeoutMs, onFile),
    restart: () => startBridge($),
  }
}


async function dayStart($: EngineInterface): Promise<string> {
  const d = new Date(await $.clock.now().catch(() => Date.now()))
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

/** A subagent started: one whose description says it critiques a work item (`critique #<id> <lens>`) is kept, to count its cost. */
async function critiqueSpawned($: EngineInterface, description: string, agentId: string | undefined): Promise<void> {
  const item = critiqueAgentItem(description)
  if (item === undefined || agentId === undefined) return
  await update($, critiqueAgentsAtom, (was) => ({ ...((was ?? {}) as Record<string, string>), [agentId]: item }) as unknown as GemworksJson)
  await update($, critiqueRunsAtom, (was) => { const runs = (was ?? {}) as Record<string, number>; return { ...runs, [item]: (runs[item] ?? 0) + 1 } as unknown as GemworksJson })
}

/** A subagent's run ended: a critique's, its cost into this session's log (core/critique.ts spendOf), where the daily limit reads it. */
async function critiqueSpent($: EngineInterface, agentId: string, usage: Parameters<typeof spendOf>[0]): Promise<void> {
  const agents = ((await read($, critiqueAgentsAtom)) ?? {}) as Record<string, string>
  const item = agents[agentId]
  if (item === undefined) return
  await update($, critiqueAgentsAtom, (was) => Object.fromEntries(Object.entries((was ?? {}) as Record<string, string>).filter(([k]) => k !== agentId)) as unknown as GemworksJson)
  const tokens = spendOf(usage)
  if (tokens <= 0 || (await read($, sessionsDirAtom)) === null) return
  const at = await nowIso(hostOf($))
  await appendOwn(hostOf($), (so) => [{ t: 'spend', turn: currentTurn(so), at, item, agent: agentId, tokens }])
  await loadProjectSessions(hostOf($))
}

/**
 * The band's word on the critique: the findings waiting on the person (a press to the work items tab, where they are
 * triaged); else, a critique held for the day's limit (a press to the tools tab, where the spend is).
 */
async function lensesKept($: EngineInterface): Promise<Lens[]> {
  const kept = (await read($, lensesAtom)) as unknown as Lens[] | null
  if (kept !== null) return kept
  const res = await bridge($, { op: 'lenses' }).catch(() => undefined)
  if (res === undefined || !res.ok || res.lenses === undefined) return []
  // None read is not kept: a catalog the bridge could not find is looked for again on the next prompt that needs it.
  if (res.lenses.length > 0) await update($, lensesAtom, () => res.lenses as unknown as GemworksJson)
  return res.lenses
}

/**
 * The work items of this session whose critique is due and that the model was not told of yet: the brief for each,
 * told once (core/critique.ts). A flow with no lenses has nothing to run.
 */
async function critiqueContext($: EngineInterface): Promise<string[]> {
  const me = await $.session.id().catch(() => '')
  const sessions = ((await read($, projectSessionsAtom)) as unknown as SessionSummary[] | null) ?? []
  const flows = await coachFlows(hostOf($))
  const told = ((await read($, critiqueToldAtom)) as string[] | null) ?? []
  const due = (await workItems(hostOf($))).filter((i) => i.session === me && !told.includes(i.id)).filter((i) => {
    const flow = flows.find((f) => f.name === i.flow)
    return flow !== undefined && critiqueDue(i, flow, findingsOf(sessions, i.id) !== undefined)
  })
  if (due.length === 0) { if (((await read($, critiqueHeldAtom)) ?? []).length > 0) await update($, critiqueHeldAtom, () => []); return [] }
  // Switched off: nothing runs, and each item is recorded as not critiqued (its sheet says so; it owes nothing for it).
  if (!(await readSettings(hostOf($))).critique.enabled) {
    const at = await nowIso(hostOf($))
    await appendOwn(hostOf($), (so) => due.map((i) => unreviewedEvent(i, at, currentTurn(so))))
    await loadProjectSessions(hostOf($))
    signoffAfter(hostOf($), due.map((i) => i.id))
    return []
  }
  // The day's limit spent: nothing starts until a later day; the band says so. A critique under way runs to its end.
  if (spentSince(sessions, await dayStart($)) >= CRITIQUE_DAILY) { await update($, critiqueHeldAtom, () => due.map((i) => i.id)); return [] }
  if (((await read($, critiqueHeldAtom)) ?? []).length > 0) await update($, critiqueHeldAtom, () => [])
  const lenses = await lensesKept($)
  const out: string[] = []
  const briefed: string[] = []
  const none: WorkItem[] = []
  for (const i of due) {
    // An item made from a finding: the lenses that raised it look again, first at whether it is gone.
    const parent = i.parent !== undefined ? findingsOf(sessions, i.parent) : undefined
    const finding = parent?.findings.find((f) => f.id === i.finding)
    const all = lensesFor(lenses, i.flow)
    const raised = finding !== undefined ? all.filter((l) => finding.lenses.includes(l.name)) : []
    const mine = raised.length > 0 ? raised : all
    if (mine.length > 0) { out.push(critiqueBrief(i, mine, finding !== undefined && i.parent !== undefined ? { parent: i.parent, finding } : undefined)); briefed.push(i.id) }
    // The person took every lens of the flow out: nothing to run, and the step is met rather than left owed.
    else if (lenses.length > 0) none.push(i)
  }
  if (none.length > 0) {
    const at = await nowIso(hostOf($))
    await appendOwn(hostOf($), (so) => none.flatMap((i) => { const flow = flows.find((f) => f.name === i.flow); const met = flow !== undefined ? critiqueMet(i, flow, at, currentTurn(so)) : undefined; return met !== undefined ? [met] : [] }))
    await loadProjectSessions(hostOf($))
    signoffAfter(hostOf($), none.map((i) => i.id))
  }
  // Told only of what went out: with no lenses read (the bridge did not answer), it is told on a later prompt.
  if (briefed.length > 0) await update($, critiqueToldAtom, () => [...told, ...briefed])
  return out
}

/** The findings tool: a work item's critique handed back, into this session's log; its sign-off sheet lists them. */
async function recordFindings($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  if ((event as { agentId?: string }).agentId !== undefined) return { result: 'Not recorded: the main conversation hands the critique back, once its lenses are merged and checked.' }
  if ((await read($, sessionsDirAtom)) === null) return { result: 'Nothing recorded: this project has no shared session record yet (gemworks has not read the repository).' }
  const flows = await coachFlows(hostOf($))
  const items = await freshWorkItems(hostOf($))
  const at = await nowIso(hostOf($))
  let read_: ReturnType<typeof readFindings> = { errors: [] }
  await appendOwn(hostOf($), (so) => {
    read_ = readFindings(toolArgs(event as Record<string, unknown>), items, flows, at, currentTurn(so))
    const handed = read_.event
    if (handed === undefined) return []
    // Nothing that holds: nothing to triage, and the critique step is met at once.
    const item = items.find((i) => i.id === handed.item), flow = flows.find((f) => f.name === item?.flow)
    const met = handed.findings.length === 0 && item !== undefined && flow !== undefined ? critiqueMet(item, flow, at, currentTurn(so)) : undefined
    return [handed, ...(met !== undefined ? [met] : [])]
  })
  const ev = read_.event
  if (ev === undefined) return { result: `Nothing recorded: ${read_.errors.join('; ')}.` }
  await loadProjectSessions(hostOf($))
  signoffAfter(hostOf($), [ev.item])
  // How many lenses ran, against what the size the model measured asks for: said back, never refused.
  const runs = (((await read($, critiqueRunsAtom)) ?? {}) as Record<string, number>)[ev.item] ?? 0
  await update($, critiqueRunsAtom, (was) => Object.fromEntries(Object.entries((was ?? {}) as Record<string, number>).filter(([k]) => k !== ev.item)) as unknown as GemworksJson)
  const item = items.find((i) => i.id === ev.item)
  const total = item !== undefined ? lensesFor(await lensesKept($), item.flow).length : 0
  const want = ev.size !== undefined && item?.parent === undefined ? lensesForSize(ev.size, total) : undefined
  const runNote = runs === 0 ? ` No subagent described \`critique #${ev.item} …\` ran, so its cost was not counted against the daily limit.`
    : want !== undefined && (runs < want.least || runs > want.most) ? ` Size ${ev.size} runs ${want.least === want.most ? want.least : `${want.least}–${want.most}`} of the ${total} lenses; ${runs} ran.` : ''
  if (ev.findings.length === 0) return { result: `Recorded: the lenses found nothing that holds for #${ev.item}; its critique step is met.${runNote}` }
  const count = (s: string): number => ev.findings.filter((f) => f.severity === s).length
  return { result: `Recorded ${ev.findings.length} findings for #${ev.item} (must ${count('must')}, should ${count('should')}, taste ${count('taste')}); the person triages them on the board (the status band says how many wait).${read_.errors.length > 0 ? ` Left out: ${read_.errors.join('; ')}.` : ''}${runNote}` }
}
type Row<K extends BoardRow['kind']> = Extract<BoardRow, { kind: K }>

/** Where the block stands in from the item's row, in cells. */
const INDENT = 2
/** The block's bar down its left edge where the surface draws pictures: amber, as sketch A has it. */
const BAR = '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2000" viewBox="0 0 2 2000" preserveAspectRatio="none"><line x1="1" y1="0" x2="1" y2="2000" stroke="#c08a1e" stroke-opacity="0.7" stroke-width="2"/></svg>'

/** A finding: its title whole and wrapped (its press opens why, where and fix under it), its lenses' column, the three words at the top of the row. */
function drawFinding($: EngineInterface, els: Els, f: FindingLine, pictures: boolean): unknown {
  const { Box, Text, Button } = els
  return (
    <Box key={f.key} gap={2} alignItems="flex-start" {...(pictures ? { marginTop: 'xs' } : {})}>
      <Box flexGrow={1} flexShrink={1} minWidth={0} flexDirection="column">
        <Button key={f.toggle.key} plain label={f.toggle.label} onPress={pressFor($, f.toggle.action)}><Text wrap="wrap">{`${f.detail !== undefined ? '▾' : '▸'} ${f.title}`}</Text></Button>
        {(f.detail ?? []).map((line, n) => <Text key={`${f.key}-detail-${n}`} dimColor wrap="wrap">{`  ${line}`}</Text>)}
      </Box>
      <Box width={f.lensWidth} flexShrink={0} overflow="hidden"><Text dimColor wrap="truncate-end">{f.lenses}</Text></Box>
      <Box flexShrink={0}>
        {f.options.map((o) => (
          <Box key={`${o.press.key}-cell`} width={o.width} flexShrink={0} justifyContent="center">
            <Button key={o.press.key} plain label={o.press.label} onPress={pressFor($, o.press.action)}>
              {o.on
                ? <Text weight="semibold" color="inverseText" backgroundColor="text">{` ${o.press.label} `}</Text>
                : <Text dimColor>{` ${o.press.label} `}</Text>}
            </Button>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

/**
 * The critique's block under its item, apart from the rows above and below it by a line each and, where the surface
 * draws pictures, by an amber bar down its left edge: its line (how many, each severity in its colour, the presses at
 * the right end); unfolded, each severity's heading and its findings, then 确定 at the right end.
 */
function drawCritique($: EngineInterface, els: Els, row: Row<'critique'>): unknown {
  const { Box, Text, Button, Svg } = els
  const pictures = Svg !== undefined
  return (
    <Box key={row.key} flexDirection="column" marginLeft={INDENT} marginTop={1} marginBottom={1} paddingLeft={pictures ? 2 : 1} paddingRight={1}>
      {pictures && (
        <Box key={`${row.key}-bar`} position="absolute" top={0} bottom={0} left={0} overflow="hidden">
          <Svg source={BAR} alt="│" width={2} height={2000} />
        </Box>
      )}
      <Box gap={2} alignItems="center">
        <Text>{row.text}</Text>
        <Box gap={2} flexShrink={1} minWidth={0}>
          {row.counts.map((c) => <Text key={`${row.key}-${c.word}`} {...toneProps(c.tone)} wrap="truncate-end">{`${c.word} ${c.n}`}</Text>)}
        </Box>
        <Box flexGrow={1} />
        <Box flexShrink={0} gap={1}>
          {row.actions.map((b) => <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={pressFor($, b.action)} />)}
        </Box>
      </Box>
      {row.groups.map((g) => (
        <Box key={g.key} flexDirection="column" marginTop={1}>
          <Button key={g.fold.key} plain label={g.text} onPress={pressFor($, g.fold.action)}><Text {...toneProps(g.tone)}>{`${g.fold.label} ${g.text}`}</Text></Button>
          {g.findings.map((f) => drawFinding($, els, f, pictures))}
        </Box>
      ))}
      {row.confirm !== undefined && (
        <Box key={`${row.key}-confirm-row`} marginTop={1} justifyContent="flex-end">
          <Button key={row.confirm.key} label={row.confirm.label} variant="primary" onPress={pressFor($, row.confirm.action)} />
        </Box>
      )}
    </Box>
  )
}

// ─── outward
// Outward actions — a push, a pull request or a release, a package published, a deployment, a message sent — asked
// about before they run, unless the project's dictionary lets them through (core/outward.ts).

/** The project dictionary's keys that let a call through in every state, as last read; null until read. */
const SHELLS: readonly string[] = ['Bash', 'PowerShell', 'Monitor']

/** How long a first read of the keys may take before the call goes through unasked. */
const READ_MS = 2000

/**
 * The keys let through, read through the CLI (the dictionary is GEML, which only the CLI reads), after `change` is
 * written in; kept for the next call and the tools tab. Null when the CLI did not answer.
 */
async function someoneToAsk($: EngineInterface): Promise<boolean> {
  try { return (await $.session.surfaces()).length > 0 } catch { /* an engine from before surfaces() */ }
  try { return (await $.session.surface()) !== null } catch { return true }
}

/**
 * Why a call with outward actions is held, or undefined to let it run. One the dictionary lets through runs unasked;
 * the rest are put to the person in the engine's own question, once for the call. No one to ask (a `-p` run: the
 * session draws on no surface), keys that cannot be read in time, or anything else gemworks cannot settle lets the
 * call through; a question put away, or words typed instead of an answer, hold it.
 */
async function outwardHold($: EngineInterface, tool: string, input: Record<string, unknown>): Promise<string | undefined> {
  let found
  try {
    found = outwardOf(tool, input, SHELLS)
    if (found.length === 0) return undefined
    const allowed = (await read($, outwardAtom)) ?? (await within(hostOf($), READ_MS, loadOutward(hostOf($))))
    if (allowed === null || allowed === undefined) return undefined
    found = found.filter((o) => !allowedOutward(allowed, o))
    if (found.length === 0 || !(await someoneToAsk($))) return undefined
  } catch {
    return undefined
  }
  const t = await wordsNow(hostOf($))
  const shown = typeof input['command'] === 'string' ? input['command'] : tool.split('__').slice(1).join(' · ')
  const q = outwardQuestion(found, shown, t)
  let answer: string | undefined
  try {
    answer = await $.ui.ask(q.question, { options: q.options, header: q.header })
  } catch {
    answer = undefined
  }
  const a = outwardAnswer(answer, found, t)
  if (a.kind === 'pass') return undefined
  if (a.kind === 'allow') {
    try { await loadOutward(hostOf($), { allow: a.keys }) } catch { /* asked again the next time */ }
    return undefined
  }
  return a.reason
}

// ─── artifacts
// What a turn made, among its work item's artifacts: the files it wrote that git does not keep, the online documents it
// wrote (core/online-docs.ts), the pages the Artifact tool published, what the person gave with a prompt, and what the
// model records with the artifact tool.
async function artifactsOnTurn($: EngineInterface): Promise<void> {
  const [workOn, made, drafts, here, docs] = await Promise.all([artifactItem($), read($, madeElsewhereAtom), read($, notMadeAtom), read($, madeHereAtom), read($, madeOnlineAtom)])
  const elsewhere = ((made as unknown) as string[] | null) ?? []
  const notMade = ((drafts as unknown) as string[] | null) ?? []
  const written = ((here as unknown) as string[] | null) ?? []
  const online = docs ?? []
  if (elsewhere.length > 0) await update($, madeElsewhereAtom, () => [] as unknown as GemworksJson)
  if (notMade.length > 0) await update($, notMadeAtom, () => [] as string[])
  if (written.length > 0) await update($, madeHereAtom, () => [] as string[])
  if (online.length > 0) await update($, madeOnlineAtom, () => [])
  // A turn on no work item made nothing that is one's.
  if (workOn === undefined) return
  // The workflow item's journal names what it wrote; with the coach's item, the turn's own list does.
  const own = workOn.item !== undefined && written.length > 0 ? { written } : {}
  await bridge($, { op: 'artifacts', ...workOn, ...own, ...(elsewhere.length > 0 ? { elsewhere } : {}), ...(notMade.length > 0 ? { notMade } : {}) }, SLOW_TIMEOUT_MS).catch(() => undefined)
  for (const d of online) await bridge($, { op: 'artifact', ...workOn, kind: 'link', where: d.url, online: true, ...(d.name !== undefined ? { name: d.name } : {}) }).catch(() => undefined)
  // What the turn recorded shows on an open board now: nothing else reads the board again while the stage stays put.
  try { if ((await $.ui.panes()).some((p) => p.id === BOARD_ID)) await reloadBoardLater($) } catch { /* read when next opened */ }
}

/** A call that may have written an online document: the ones it wrote, kept for the turn's end — once each, by address, named as last named. */
function noteOnlineDocs($: EngineInterface, tool: string, input: Record<string, unknown>, result: string): void {
  if (!mayWriteOnlineDoc(tool, input)) return
  const docs = onlineDocWrites(tool, input, result)
  if (docs.length === 0) return
  $.clock.after(0, () => {
    void update($, madeOnlineAtom, (was) => {
      const out = (was ?? []).map((d) => ({ ...d }))
      for (const d of docs) {
        const same = out.find((x) => x.url === d.url)
        if (same === undefined) out.push(d.name !== undefined ? { url: d.url, name: d.name } : { url: d.url })
        else if (d.name !== undefined) same.name = d.name
      }
      return out
    }).catch(() => undefined)
  })
}

/** What the person gave with a prompt (images, documents): their bytes, as the conversation holds them, among the work item's artifacts. */
async function uploadsOnPrompt($: EngineInterface, named: readonly { type: string; mediaType?: string; filename?: string }[]): Promise<void> {
  const workOn = await artifactItem($)
  if (workOn === undefined) return
  const messages = await $.session.messages({ as: 'api' })
  if (!Array.isArray(messages)) return
  const last = [...messages].reverse().find((m) => m.role === 'user' && m.content.some((b) => b.type === 'image' || b.type === 'document'))
  if (last === undefined) return
  const media = last.content.filter((b) => b.type === 'image' || b.type === 'document')
  for (const [i, b] of media.entries()) {
    const source = b['source'] as { type?: string; media_type?: string; data?: string } | undefined
    if (source?.type !== 'base64' || typeof source.data !== 'string' || source.data === '') continue
    const name = named[i]?.filename
    const mediaType = source.media_type ?? named[i]?.mediaType
    await bridge($, { op: 'artifact', ...workOn, kind: b.type === 'image' ? 'image' : 'file', where: 'upload', data: source.data, ...(name !== undefined ? { name } : {}), ...(mediaType !== undefined ? { mediaType } : {}) }, SLOW_TIMEOUT_MS)
  }
  await reloadBoardLater($)
}

/** What the model says the work item made that gemworks did not see: a link, a picture, a file — under the current work item's artifacts. */
async function recordArtifact($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  const args = toolArgs(event as Record<string, unknown>)
  const kind = args['kind']
  const where = typeof args['where'] === 'string' ? args['where'].trim() : ''
  if ((kind !== 'link' && kind !== 'image' && kind !== 'file') || where === '') return { result: 'Nothing recorded: kind is link, image or file, and where is the address or the path.' }
  const name = typeof args['name'] === 'string' ? args['name'] : undefined
  const version = typeof args['version'] === 'string' ? args['version'] : undefined
  const workOn = await artifactItem($)
  if (workOn === undefined) return { result: 'Nothing recorded: no work item is on the way in this session; report the one this is for with the work tool first.' }
  const res = await bridge($, { op: 'artifact', ...workOn, kind, where, ...(name !== undefined ? { name } : {}), ...(version !== undefined ? { version } : {}) })
  if (res === undefined) return { result: 'Nothing recorded: gemworks did not answer.' }
  if (!res.ok) return { result: `Nothing recorded: ${res.error.replace(/^gemworks: /, '')}` }
  await reloadBoardLater($)
  return { result: res.text ?? 'Recorded.' }
}

/** A page the Artifact tool published: its link among the current work item's artifacts, named by its title. */
async function publishedArtifact($: EngineInterface, said: string | undefined, input: Record<string, unknown>): Promise<void> {
  if ((input['action'] !== undefined && input['action'] !== 'publish') || input['asset'] === true) return
  const link = publishedLink(said ?? '')
  if (link === undefined) return
  const title = typeof input['title'] === 'string' && input['title'] !== '' ? input['title'] : undefined
  const page = typeof input['file_path'] === 'string' && input['file_path'] !== '' ? input['file_path'] : undefined
  const workOn = await artifactItem($)
  if (workOn === undefined) return
  const res = await bridge($, { op: 'artifact', ...workOn, kind: 'link', where: link.url, ...(link.version !== undefined ? { version: link.version } : {}), ...(title !== undefined ? { name: title } : {}), ...(page !== undefined ? { page } : {}) })
  if (res !== undefined && res.ok) await reloadBoardLater($)
}

// ─── manual
// The flow tab's manual: who judges a step as a chip, each step a block with a bar down its left edge, its practices
// inside it, a flow's heading as a heading.
/** A step's bar: three pixels wide and taller than any block, cut to its block by the box it stands in. */
const MANUAL_BAR = bar('#8a8986', 0.35)
const BAR_HERE = bar('#2a6fdb', 1)
const BAR_END = bar('#8a8986', 0.35, '6 5')
/** A grey cell or block behind what is not the person's; the accent's, behind what is chosen. */
const SHADE = '#8a89861a'
const SELECTED = '#2a6fdb24'
const CHIP: Record<Judge, { color: string; backgroundColor: string }> = {
  fact: { color: 'success', backgroundColor: '#3a9a4a24' },
  you: { color: '#2a6fdb', backgroundColor: SELECTED },
  model: { color: '#8a8986', backgroundColor: SHADE },
}
const TERMINAL: Record<Judge, Tone> = { fact: 'success', you: 'warning', model: 'dim' }

/** Who judges a step: a tinted chip where the surface draws pictures, the word in its colour on the terminal. */
function judgeChip(els: Els, kind: Judge, word: string, key: string): unknown {
  const { Text, Svg } = els
  return Svg !== undefined ? <Text key={key} {...CHIP[kind]}>{` ${word} `}</Text> : <Text key={key} {...toneProps(TERMINAL[kind])}>{word}</Text>
}

/** 谁判： then each judge's chip and what it means. */
function drawJudges(els: Els, row: Row<'judges'>, i: number): unknown {
  const { Box, Text } = els
  return (
    <Box key={`judges-${i}`} gap={1} flexWrap="wrap">
      <Text dimColor>{row.lead}</Text>
      {row.items.flatMap((x) => [judgeChip(els, x.judge, x.word, `judge-${x.judge}`), <Text key={`means-${x.judge}`} dimColor>{x.means}</Text>])}
    </Box>
  )
}

/** Words, then the presses after them on one line: 没有在走的：优化 ▸; last an icon that is a press (the +), its name under the pointer. */
function drawPresses($: EngineInterface, els: Els, row: Row<'presses'>): unknown {
  const { Box, Text, Button } = els
  return (
    <Box key={row.key} gap={1} flexWrap="wrap" alignItems="center">
      {row.lead !== '' && <Text dimColor>{row.lead}</Text>}
      {row.items.map((b) => <Button key={b.key} plain dimColor label={b.label} onPress={pressFor($, b.action)} />)}
      {row.icon !== undefined && iconButton($, els, row.icon.press, row.icon.glyph, { tone: row.icon.on ? 'active' : 'dim', from: 'left', size: 17 })}
    </Box>
  )
}

/**
 * A flow's heading: its name and how it stands in one run of words, wrapped; at the end of the line the press that
 * lists its practices or folds them (an icon, its name under the pointer; the words on the terminal), then ⋯.
 */
function drawHeading($: EngineInterface, els: Els, row: Row<'section'>, i: number): unknown {
  const { Box, Text, Button } = els
  return (
    <Box key={row.key} gap={1} marginTop={i > 0 ? 1 : 0} alignItems="center">
      <Box flexGrow={1} flexShrink={1} minWidth={0}>
        <Text wrap="wrap"><Text weight="semibold" size="body">{row.text}</Text>{row.note !== undefined && row.note !== '' && <Text dimColor>{`  ${row.note}`}</Text>}</Text>
      </Box>
      {row.fold !== undefined && iconButton($, els, row.fold, row.open === true ? 'gather' : 'spread', { from: 'right', size: 18 })}
      {(row.actions ?? []).map((b) => <Button key={b.key} label={b.label} onPress={pressFor($, b.action)} />)}
    </Box>
  )
}

/** A practice: its tag, what to do and (dim) where it came from in one run of words, wrapped; its presses right after them. */
function drawPractice($: EngineInterface, els: Els, row: Row<'practice'>, pad: number): unknown {
  const { Box, Text, Button } = els
  return (
    <Box key={row.key} gap={1} paddingX={pad} alignItems="center">
      <Box flexShrink={1} minWidth={0}>
        <Text wrap="wrap">
          <Text {...toneProps(row.fresh ? 'warning' : 'dim')}>{`${row.tag}：`}</Text>
          {row.text}
          {row.why !== '' && <Text dimColor>{` — ${row.why}`}</Text>}
        </Text>
      </Box>
      {row.count !== undefined && <Box flexShrink={0}><Text {...toneProps(row.count.held ? 'success' : 'warning')}>{row.count.text}</Text></Box>}
      {row.actions.map((b) => <Button key={b.key} label={b.label} onPress={pressFor($, b.action)} />)}
    </Box>
  )
}

/**
 * Practices that stand under no step (通用化做法) as a block of their own, drawn as a step's practices are: a bar
 * down its left edge where the surface draws pictures, the same inset, each practice and its menu inside.
 */
function drawPracticeBlock($: EngineInterface, els: Els, key: string, inner: readonly BoardRow[], draw: (r: BoardRow, n: number) => unknown): unknown {
  const { Box, Svg } = els
  const pictures = Svg !== undefined
  return (
    <Box key={`${key}-block`} flexDirection="column" paddingLeft={pictures ? 2 : 1} paddingRight={1} {...(pictures ? { marginTop: 'xs', paddingY: 'xs' } : {})}>
      {pictures && (
        <Box key={`${key}-bar`} position="absolute" top={0} bottom={0} left={0} overflow="hidden">
          <Svg source={MANUAL_BAR} alt="│" width={3} height={2000} />
        </Box>
      )}
      {inner.map((x, n) => (x.kind === 'practice' ? drawPractice($, els, x, 0) : draw(x, n)))}
    </Box>
  )
}

/**
 * A step as a block: its title, the requirement to leave it and who judges it, what it prevents, the rules on it, then
 * its own rows (its practices, a practice's menu) and the press that lists its practices on a flow folded. Where the
 * surface draws pictures, a bar down its left edge (dashed on the last step) in a box laid over the block's height,
 * which cuts the bar to it; the step an item stands at is shaded, its bar in the accent.
 */
function drawStep($: EngineInterface, els: Els, row: Row<'step'>, inner: readonly BoardRow[], draw: (r: BoardRow, n: number) => unknown): unknown {
  const { Box, Text, Button, Svg } = els
  const pictures = Svg !== undefined
  // A step of the shipped flow the project took out: crossed out on a dashed bar, where it stood, with the press that puts it back.
  if (row.missing !== undefined) return (
    <Box key={row.key} flexDirection="column" paddingLeft={pictures ? 2 : 1} paddingRight={1} {...(pictures ? { marginTop: 'xs', paddingY: 'xs' } : {})}>
      {pictures && (
        <Box key={`${row.key}-bar`} position="absolute" top={0} bottom={0} left={0} overflow="hidden">
          <Svg source={BAR_END} alt="┆" width={3} height={2000} />
        </Box>
      )}
      <Box gap={1} alignItems="center">
        <Box flexShrink={1} minWidth={0}><Text dimColor strikethrough wrap="truncate-end">{row.need !== '' ? `${row.title} · ${row.need}` : row.title}</Text></Box>
        <Box flexGrow={1} />
        {row.judge !== '' && <Box flexShrink={0}><Text dimColor>{row.judge}</Text></Box>}
        <Button key={row.missing.key} plain dimColor label={row.missing.label} onPress={pressFor($, row.missing.action)} />
      </Box>
    </Box>
  )
  return (
    <Box key={row.key} flexDirection="column" paddingLeft={pictures ? 2 : 1} paddingRight={1} {...(pictures ? { marginTop: 'xs', paddingY: 'xs' } : {})} {...(row.here && pictures ? { backgroundColor: SELECTED } : {})}>
      {pictures && (
        <Box key={`${row.key}-bar`} position="absolute" top={0} bottom={0} left={0} overflow="hidden">
          <Svg source={row.here ? BAR_HERE : row.final ? BAR_END : MANUAL_BAR} alt="│" width={3} height={2000} />
        </Box>
      )}
      <Box gap={1}>
        {/* The title and the chip in boxes that never shrink, the need truncating instead: Try it and the model's chip went
            onto two lines when all three shrank alike. The chip's box is the one that pushes it right. */}
        <Box flexShrink={0}><Text {...(row.final ? { dimColor: true } : row.here ? { weight: 'semibold' as const } : {})}>{row.here && !pictures ? `▸${row.title}` : row.title}</Text></Box>
        {row.grown !== undefined && <Box flexShrink={0}><Text {...toneProps('warning')}>{row.grown}</Text></Box>}
        {row.need !== '' && <Box flexShrink={1} minWidth={0}><Text dimColor wrap="truncate-end">{`· ${row.need}`}</Text></Box>}
        <Box flexGrow={1} flexShrink={0} justifyContent="flex-end">{row.judge !== '' && judgeChip(els, row.judgeKind, row.judge, `${row.key}-judge`)}</Box>
      </Box>
      {row.prevents !== '' && <Text dimColor wrap="wrap">{row.prevents}</Text>}
      {row.on !== undefined && <Text color="#2a6fdb" wrap="truncate-end">{row.on}</Text>}
      {(row.rules ?? []).map((r, n) => <Text key={`rule${n}`} {...toneProps('warning')} wrap="truncate-end">{`🔒 ${r}`}</Text>)}
      {inner.map((x, n) => (x.kind === 'practice' ? drawPractice($, els, x, 0) : draw(x, n)))}
      {row.more !== undefined && <Box><Button key={row.more.key} plain dimColor label={row.more.label} onPress={pressFor($, row.more.action)} /></Box>}
    </Box>
  )
}

// ─── rows
// One row of the board as it is drawn: a tab's rows in their groups, a tool's line, the flow's chart, and drawRow over
// every kind of row the pure modules make (shell/board.ts).

/** One row as drawRow draws it; a row that cannot be drawn says so in its place. */
function safeRow($: EngineInterface, els: Els, row: BoardRow, i: number, toolWidth?: number): unknown {
  try {
    return drawRow($, els, row, i, toolWidth)
  } catch (err) {
    return <els.Text key={`row-failed-${i}-${'key' in row ? String(row.key) : row.kind}`} color="error">{`gemworks：${reasonOf(err)}`}</els.Text>
  }
}

/**
 * The rows in the prototype's grouping: a run of work items sits in one rounded box, a rule between them; any other
 * row as it is. Only where the surface draws pictures; the terminal's rows stand alone.
 */
function drawRows($: EngineInterface, els: Els, rows: BoardRow[], columns: number): unknown[] {
  // One name column for every tool on the tab: the uses line up across the groups, and across a menu opened between rows.
  const tools = rows.filter((r): r is Extract<BoardRow, { kind: 'tool' }> => r.kind === 'tool')
  const toolWidth = tools.length === 0 ? 0 : Math.min(Math.max(...tools.map((x) => cellWidth(x.name))) + 2, Math.floor(columns * 0.45))
  if (els.Svg === undefined) return rows.map((r, i) => safeRow($, els, r, i, toolWidth))
  const { Box, Text } = els
  const out: unknown[] = []
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] as BoardRow
    if (r.kind === 'tool') {
      const run: Extract<BoardRow, { kind: 'tool' }>[] = []
      while (i < rows.length && (rows[i] as BoardRow).kind === 'tool') run.push(rows[i++] as Extract<BoardRow, { kind: 'tool' }>)
      i--
      out.push(<Box key={`tools-${r.key}`} flexDirection="column">{run.map((x) => drawTool($, els, x, toolWidth))}</Box>)
      continue
    }
    if (r.kind === 'turn' || r.kind === 'menu') {
      const run: Extract<BoardRow, { kind: 'turn' | 'menu' | 'prose' }>[] = []
      while (i < rows.length && ((rows[i] as BoardRow).kind === 'turn' || (rows[i] as BoardRow).kind === 'menu' || (rows[i] as BoardRow).kind === 'prose')) run.push(rows[i++] as Extract<BoardRow, { kind: 'turn' | 'menu' | 'prose' }>)
      i--
      out.push(
        <Box key={`turns-${r.key}`} flexDirection="column">
          {run.map((x, n) => safeRow($, els, x, n))}
        </Box>,
      )
      continue
    }
    // A step of the flow tab's manual takes its practices and their menus into its block (the manual section).
    if (r.kind === 'step') {
      const inner: BoardRow[] = []
      while (i + 1 < rows.length && ['practice', 'menu'].includes((rows[i + 1] as BoardRow).kind)) inner.push(rows[++i] as BoardRow)
      out.push(drawStep($, els, r, inner, (x, n) => safeRow($, els, x, n)))
      continue
    }
    // Practices under no step (通用化做法, after its heading): a block of their own, as a step's are in its block.
    if (r.kind === 'practice') {
      const inner: BoardRow[] = [r]
      while (i + 1 < rows.length && ['practice', 'menu'].includes((rows[i + 1] as BoardRow).kind)) inner.push(rows[++i] as BoardRow)
      out.push(drawPracticeBlock($, els, r.key, inner, (x, n) => safeRow($, els, x, n)))
      continue
    }
    if (r.kind !== 'entry') { out.push(safeRow($, els, r, i)); continue }
    const run: Extract<BoardRow, { kind: 'entry' }>[] = []
    while (i < rows.length && (rows[i] as BoardRow).kind === 'entry') run.push(rows[i++] as Extract<BoardRow, { kind: 'entry' }>)
    i--
    out.push(
      <Box key={`list-${r.key}`} flexDirection="column" borderStyle="round" borderColor={RULE} paddingX={1}>
        {run.flatMap((x, n) => n === 0 ? [safeRow($, els, x, n)] : [hairline(els, `sep-${x.key}`), safeRow($, els, x, n)])}
      </Box>,
    )
  }
  return out
}

/**
 * A tool's row where the surface draws pictures: the name as words in a column of the run's width (a press laid
 * over it when it opens a menu), so every name starts at the same edge and the uses line up after them.
 */
function drawTool($: EngineInterface, els: Els, row: Extract<BoardRow, { kind: 'tool' }>, width: number): unknown {
  const { Box, Text, Button } = els
  return (
    <Box key={row.key} gap={2} paddingX={1} hover={{ backgroundColor: SHADE }}>
      <Box width={width} flexShrink={0} overflow="hidden">
        {row.action !== undefined
          ? <Button key={`open-${row.key}`} plain onPress={pressFor($, row.action)}><Text {...toneProps(row.tone)}>{row.name}</Text></Button>
          : <Text {...toneProps(row.tone)} wrap="truncate-end">{row.name}</Text>}
      </Box>
      <Text dimColor wrap="truncate-end">{row.use}</Text>
      {row.guess !== '' && <Text {...toneProps('warning')}>{row.guess}</Text>}
      <Box flexGrow={1} />
      <Text {...toneProps(row.tone === 'normal' ? 'dim' : row.tone)}>{row.count}</Text>
    </Box>
  )
}

function drawRow($: EngineInterface, els: Els, row: BoardRow, i: number, toolWidth?: number): unknown {
  const { Box, Text, Button, Link, Input } = els
  switch (row.kind) {
    case 'section': return row.tucked === true ? drawHeading($, els, row, i) : (
      <Box key={row.key} gap={1} marginTop={i > 0 ? 1 : 0} {...(row.actions !== undefined ? { flexWrap: 'wrap' as const } : {})}>
        {els.Svg !== undefined ? <Text color={HEADING} weight="semibold">{row.text}</Text> : <Text dimColor weight="semibold">{row.text}</Text>}
        {row.count !== undefined && <Text dimColor>{String(row.count)}</Text>}
        {row.note !== undefined && <Text dimColor>{row.note}</Text>}
        {(row.fold !== undefined || row.actions !== undefined) && <Box flexGrow={1} />}
        {(row.actions ?? []).map((b) => <Button key={b.key} plain label={b.label} onPress={pressFor($, b.action)} />)}
        {row.fold !== undefined && <Button key={row.fold.key} plain label={row.fold.label} onPress={pressFor($, row.fold.action)} />}
      </Box>
    )
    case 'judges': return drawJudges(els, row, i)
    case 'presses': return drawPresses($, els, row)
    case 'critique': return drawCritique($, els, row)
    case 'card': return (
      <Box key={row.key} flexDirection="column" borderStyle="round" borderDimColor paddingX={1}>
        <Box gap={1}>
          {drawIcon(els, row.icon)}
          {/* Its words in a box that never shrinks, the title wrapping instead: To decide went onto two lines beside a long
              title, and a title made to give up more room (flexShrink) did not hold it on the desktop. */}
          {row.verb !== '' && <Box flexShrink={0}><Text dimColor>{row.verb}</Text></Box>}
          <Box flexShrink={1} minWidth={0}><Text weight="semibold" wrap="wrap">{row.title}</Text></Box>
          {row.tag !== undefined && row.tag !== '' && <Text dimColor>{row.tag}</Text>}
        </Box>
        {row.detail.map((d, n) => <Text key={`d${n}`} dimColor wrap="truncate-end">{d}</Text>)}
        {row.actions.length > 0 && (
          <Box gap={1}>
            {row.actions.map((b) => <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={pressFor($, b.action)} />)}
          </Box>
        )}
      </Box>
    )
    case 'entry': return row.detail === undefined ? (
      <Box key={row.key} gap={2} paddingX={els.Svg !== undefined ? 0 : 1}>
        {row.action !== undefined
          ? <Button key={`go-${row.key}`} plain label={row.title} onPress={pressFor($, row.action)} />
          : <Text {...toneProps(row.tone)} wrap="truncate-end">{row.title}</Text>}
        {/* The tag in the box that pushes it right, which never shrinks: a long title once squeezed 11 月 12 日 into a column. */}
        <Box flexGrow={1} flexShrink={0} justifyContent="flex-end">{row.tag !== '' && <Text dimColor>{row.tag}</Text>}</Box>
        {row.link !== undefined && drawLink(els, `open-${row.key}`, row.link.href, row.link.label)}
        {row.extra !== undefined && <Button key={row.extra.key} plain dimColor label={row.extra.label} onPress={pressFor($, row.extra.action)} />}
        {row.open !== undefined && (els.Svg !== undefined ? <Box flexShrink={0} alignItems="center">{drawGlyph(els, row.open ? 'unfold' : 'fold', 'dim', 15)}</Box> : <Text dimColor>{row.open ? '▾' : '▸'}</Text>)}
      </Box>
    ) : (
      // Two lines: the name and its tags, then where it is and what it has; the whole row takes the press.
      <Box key={row.key} flexDirection="column" paddingX={1} {...(row.current === true && els.Svg !== undefined ? { backgroundColor: SELECTED } : row.action !== undefined ? { hover: { backgroundColor: SHADE } } : {})}>
        <Box gap={2}>
          {row.action !== undefined
            ? <Button key={`go-${row.key}`} plain onPress={pressFor($, row.action)}><Text {...toneProps(row.tone)} {...(row.current === true ? { weight: 'semibold' as const } : {})}>{row.title}</Text></Button>
            : <Text {...toneProps(row.tone)} {...(row.current === true ? { weight: 'semibold' as const } : {})} wrap="truncate-end">{row.title}</Text>}
          <Box flexGrow={1} flexShrink={0} justifyContent="flex-end">{row.tag !== '' && <Text dimColor>{row.tag}</Text>}</Box>
          {row.link !== undefined && drawLink(els, `open-${row.key}`, row.link.href, row.link.label)}
        </Box>
        {row.action !== undefined
          ? <Button key={`go-2-${row.key}`} plain dimColor label={row.detail} onPress={pressFor($, row.action)} />
          : <Text dimColor wrap="truncate-end">{row.detail}</Text>}
      </Box>
    )
    // The dialogs' parts, as the 2026-10-13 dialogs draw them (BoardRow says what each is).
    case 'label': return (
      <Box key={row.key} marginTop={i > 0 ? 1 : 0}>
        <Text dimColor size="caption" weight="semibold">{row.text}</Text>
      </Box>
    )
    case 'check':
    case 'radio': {
      const isOn = row.on
      if (els.Svg === undefined) {
        const mark = row.kind === 'check' ? (isOn ? '[x]' : '[ ]') : (isOn ? '(•)' : '( )')
        return (
          <Box key={`${row.key}-row`} flexDirection="column">
            <Button key={row.key} plain label={`${mark} ${row.label}`} onPress={pressFor($, row.action)} />
            {row.note !== undefined && <Text dimColor>{`    ${row.note}`}</Text>}
          </Box>
        )
      }
      // The mark takes the press laid over it and the words are a button of the same press; the note under them wraps.
      const glyph: Glyph = row.kind === 'check' ? (isOn ? 'boxon' : 'box') : (isOn ? 'radioon' : 'radio')
      return (
        <Box key={`${row.key}-row`} gap={1} alignItems="flex-start" hover={{ backgroundColor: SHADE }}>
          {iconButton($, els, { key: `${row.key}-mark`, label: row.label, action: row.action }, glyph, { tone: isOn ? 'active' : 'dim', from: 'left', size: 16, tip: false })}
          <Box flexDirection="column" flexGrow={1} minWidth={0}>
            <Button key={row.key} plain label={row.label} onPress={pressFor($, row.action)} />
            {/* The note as words that wrap: a long one in a button might be cut at the pane's edge. */}
            {row.note !== undefined && <Text dimColor size="footnote" wrap="wrap">{row.note}</Text>}
          </Box>
        </Box>
      )
    }
    case 'select': {
      const { Select } = els
      const pick = (value: string): void => { const a = row.actions[value]; if (a !== undefined) void act(hostOf($), a).catch((err: unknown) => $.ui.toast(`gemworks：${reasonOf(err)}`)) }
      if (Select === undefined) return (
        <Box key={row.key} gap={1} flexWrap="wrap">
          {row.options.map((o) => <Button key={`${row.key}-${o.value}`} label={o.label} {...(o.value === row.value ? { variant: 'primary' } : {})} onPress={() => pick(o.value)} />)}
        </Box>
      )
      return <Select key={row.key} label={row.label} options={row.options} value={row.value} onSelect={(value: string) => pick(value)} />
    }
    case 'facts': return (
      <Box key={row.key} flexDirection="column">
        {row.rows.map(([name, value], n) => (
          <Box key={`${row.key}-${n}`} gap={2}>
            <Box width={Math.max(...row.rows.map(([k]) => cellWidth(k))) + 1} flexShrink={0}><Text dimColor>{name}</Text></Box>
            <Text>{value}</Text>
          </Box>
        ))}
      </Box>
    )
    case 'panel': return (
      <Box key={row.key} gap={1} borderStyle="round" {...(els.Svg !== undefined ? { borderColor: RULE, backgroundColor: SHADE } : { borderDimColor: true })} paddingX={1} alignItems="center">
        <Box flexDirection="column" flexGrow={1} minWidth={0}>
          {row.lines.map((l, n) => <Text key={`${row.key}-${n}`} {...toneProps(l.tone)} {...(l.bold === true ? { weight: 'semibold' as const } : {})} wrap="wrap">{l.text}</Text>)}
        </Box>
        {row.action !== undefined && <Button key={row.action.key} label={row.action.label} onPress={pressFor($, row.action.action)} />}
      </Box>
    )
    case 'linkrow': return (
      <Box key={row.key} gap={3} flexWrap="wrap">
        {row.items.map((x, n) => drawLink(els, `${row.key}-${n}`, x.href, x.label))}
      </Box>
    )
    case 'rule': return hairline(els, row.key)
    case 'text': return <Text key={`r${i}`} {...toneProps(row.tone)}>{row.text}</Text>
    case 'button': return <Button key={row.key} plain label={row.label} {...(row.primary ? { variant: 'primary' } : {})} onPress={pressFor($, row.action)} />
    case 'buttons': return (
      <Box key={`b${i}`} gap={row.tight === true ? 1 : 2}>
        {row.end === true && <Box flexGrow={1} />}
        {row.items.map((b) => <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={pressFor($, b.action)} />)}
      </Box>
    )
    case 'link': return Link !== undefined ? <Link key={row.key} href={row.href} label={row.label} /> : <Text key={row.key} dimColor>{row.label}: {row.href}</Text>
    case 'links': {
      const items = row.items.map((x) => x.href !== undefined
        ? drawLink(els, x.key, x.href, x.label)
        : x.action !== undefined ? <Button key={x.key} plain label={x.label} onPress={pressFor($, x.action)} /> : null)
      return els.Svg !== undefined
        ? <Box key={row.key} flexDirection="column" borderStyle="round" borderColor={RULE} marginLeft={2} paddingX={1}>{items}</Box>
        : <Box key={row.key} gap={2} paddingX={1}>{items}</Box>
    }
    // A search is read as typed; any other field when submitted.
    case 'input': {
      const run = (value: string): void => { const a = inputAction(row.field, value, row.target); if (a !== undefined) void act(hostOf($), a).catch((err: unknown) => $.ui.toast(`gemworks：${reasonOf(err)}`)) }
      if (Input === undefined) return <Text key={row.key} dimColor>{row.placeholder}</Text>
      return row.field === 'tool-search'
        ? <Input key={row.key} placeholder={row.placeholder} {...(row.value !== undefined ? { value: row.value } : {})} onInput={(value: string) => run(value)} onSubmit={run} />
        : <Input key={row.key} placeholder={row.placeholder} {...(row.value !== undefined ? { value: row.value } : {})} onSubmit={run} />
    }
    // A tool in one line: its name as the press that opens its menu, its use, what it looks like, how often it ran.
    // The name in the tab's one name column (drawRows measures it), so the uses start at the same edge in every group.
    // A work item on the way: its flow's word, its name and the arrow to its flow; its steps as cells (one line of marks
    // where no pictures are drawn); what it needs or what comes next, and the presses that are the person's.
    case 'work': return (
      <Box key={row.key} flexDirection="column" paddingX={1} {...(els.Svg !== undefined ? { marginTop: 'xs' } : {})}>
        <Box gap={1}>
          {row.tag !== '' && <Text {...toneProps(row.flow === 'bugfix' ? 'error' : row.flow === 'design' ? 'warning' : 'success')}>{els.Svg !== undefined ? row.tag : `[${row.tag}]`}</Text>}
          <Box flexShrink={1} minWidth={0}>{row.open !== undefined ? <Button key={row.open.key} plain label={row.title} onPress={pressFor($, row.open.action)} /> : <Text wrap="truncate-end">{row.title}</Text>}</Box>
          <Box flexGrow={1} />
          {row.made !== undefined && <Button key={row.made.key} plain dimColor label={row.made.label} onPress={pressFor($, row.made.action)} />}
          {els.Svg !== undefined ? iconButton($, els, row.go, 'go', { from: 'right', size: 15 }) : <Button key={row.go.key} plain label="›" onPress={pressFor($, row.go.action)} />}
        </Box>
        {row.cells.length > 0 && (els.Svg !== undefined
          ? <Box gap={1}>{row.cells.map((c, n) => <Text key={`c${n}`} {...CELL_TONE[c.cell]}>{`${CELL_MARK[c.cell]}${c.title}`}</Text>)}</Box>
          : <Text dimColor wrap="truncate-end">{stripText(row.cells)}</Text>)}
        {(row.detail !== '' || row.actions.length > 0) && (
          <Box gap={1}>
            <Box flexShrink={1} minWidth={0}><Text dimColor wrap="truncate-end">{row.detail}</Text></Box>
            <Box flexGrow={1} />
            {row.actions.map((b) => <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={pressFor($, b.action)} />)}
          </Box>
        )}
      </Box>
    )
    // The flow tab's manual (drawn in the manual section): a step alone where its practices are drawn on their own (the terminal).
    case 'step': return drawStep($, els, row, [], (x, n) => safeRow($, els, x, n))
    case 'practice': return drawPractice($, els, row, 2)
    case 'tool': return (
      <Box key={row.key} gap={2} paddingX={1}>
        <Box {...(toolWidth !== undefined && toolWidth > 0 ? { width: toolWidth } : {})} flexShrink={0} overflow="hidden">
          {row.action !== undefined ? <Button key={`open-${row.key}`} plain label={row.name} onPress={pressFor($, row.action)} /> : <Text {...toneProps(row.tone)} wrap="truncate-end">{row.name}</Text>}
        </Box>
        {row.use !== '' && <Text dimColor>{row.use}</Text>}
        {row.guess !== '' &&<Text {...toneProps('warning')}>{row.guess}</Text>}
        <Box flexGrow={1} />
        <Text {...toneProps(row.tone === 'normal' ? 'dim' : row.tone)}>{row.count}</Text>
      </Box>
    )
    // The flow picture: the parser's drawing where the surface draws pictures, the boxes and ways out in elements elsewhere.
    case 'flow': return els.Svg !== undefined && row.svg !== '' ? <els.Svg key={row.key} source={row.svg} alt="flow" /> : drawFlow($, els, row)
    case 'image': return els.Svg !== undefined
      ? <els.Svg key={row.key} source={row.svg} alt={row.alt} {...(row.width !== undefined ? { width: row.width } : {})} />
      : <Text key={row.key} weight="semibold">{row.alt}</Text>
    // A work item's way through its flow, in one line: the passed states ticked, the current one in the accent.
    case 'steps': return (
      <Box key={row.key} gap={1} flexWrap="wrap">
        {row.steps.map((s, n) => <Text key={`s${n}`} {...(s.current ? { color: BRAND_RED, weight: 'semibold' as const } : s.passed ? {} : { dimColor: true })}>{`${n > 0 ? '→ ' : ''}${s.title}${s.passed ? ' ✓' : ''}`}</Text>)}
      </Box>
    )
    case 'heading': return (
      <Box key={row.key} gap={1}>
        <Text weight="semibold">{row.text}</Text>
        {row.sub !== '' && <Text dimColor>{row.sub}</Text>}
        {row.action !== undefined && <Box flexGrow={1} />}
        {row.action !== undefined && <Button key={row.action.key} plain label={row.action.label} onPress={pressFor($, row.action.action)} />}
      </Box>
    )
    // Something that happened, in one line: its time, its kind, what, why, which turn; its evidence under it when shown.
    case 'event': return (
      <Box key={row.key} flexDirection="column">
        <Box gap={1}>
          {drawGlyph(els, row.glyph, row.tone === 'normal' ? 'dim' : row.tone, 14)}
          <Text dimColor>{row.at}</Text>
          <Text {...toneProps(row.tone === 'normal' ? 'dim' : row.tone)}>{row.label}</Text>
          <Button key={`open-${row.key}`} plain label={row.text} onPress={pressFor($, row.action)} />
          {row.why !== '' && <Text dimColor wrap="truncate-end">{row.why}</Text>}
          {row.turn !== '' && <Text dimColor wrap="truncate-end">{row.turn}</Text>}
        </Box>
        {row.open && row.detail.map((d, n) => <Text key={`d${n}`} dimColor wrap="truncate-end">{`      ${d}`}</Text>)}
      </Box>
    )
    // A prompt in one line: a triangle saying whether it is unfolded, its time, its first line, what its turn did; at its
    // right the scroll to it, where the conversation scrolls. The press on any of the first four unfolds it (the card of
    // what can be done to the turn, then the whole prompt and answer, come as rows under it). A folded row is twelve
    // nodes and two buttons: the desktop goes blank and takes no press once a tab draws thousands, so nothing else —
    // no per-row icons, no hover labels, no rule between rows — rides on it.
    case 'turn': {
      const icons = row.icons ?? []
      return els.Svg !== undefined ? (
        <Box key={row.key} gap={2} paddingX={1} {...(row.open || row.check === true ? { backgroundColor: SELECTED } : { hover: { backgroundColor: SHADE } })}>
          <Box flexGrow={1} minWidth={0} gap={2}>
            {row.check !== undefined
              ? (row.check !== null
                // The box takes the press itself: the row's words are its buttons, and a drawn box beside them would take none.
                ? iconButton($, els, { key: `pick-${row.key}`, label: row.checkLabel ?? '', action: row.action }, row.check ? 'boxon' : 'box', { tone: row.check ? 'active' : 'dim', from: 'left', size: 15, tip: false })
                : <Box flexShrink={0} alignItems="center" width={2}><Text> </Text></Box>)
              : row.fold === true && <Box flexShrink={0} alignItems="center">{drawGlyph(els, row.open ? 'unfold' : 'fold', 'dim', 15)}</Box>}
            {/* Two cells over its words: a plain button pads its label, and 13:05 cut to 13… at five. */}
            <Box width={cellWidth(row.at) + 2} flexShrink={0}><Button key={`at-${row.key}`} plain dimColor label={row.at} onPress={pressFor($, row.action)} /></Box>
            {/* Its time, its words and what it did take the press, each a button labelled with them: no box laid over the row, which
                costs the desktop elements it counts against its limit. */}
            <Box flexDirection="column" flexGrow={1} minWidth={0}>
              <Button key={`open-${row.key}`} plain label={row.text} onPress={pressFor($, row.action)} />
              {row.did !== '' && <Button key={`open-2-${row.key}`} plain dimColor label={row.did} onPress={pressFor($, row.action)} />}
            </Box>
          </Box>
          {icons.map((ic) => iconButton($, els, ic.button, ic.glyph, { size: 15 }))}
        </Box>
      ) : (
        <Box key={row.key} flexDirection="column">
          <Box gap={1}>
            {row.check !== undefined && (row.check !== null
              ? <Button key={`pick-${row.key}`} plain {...(row.check ? {} : { dimColor: true })} label={row.check ? '[x]' : '[ ]'} onPress={pressFor($, row.action)} />
              : <Text>{'   '}</Text>)}
            <Text dimColor>{row.at}</Text>
            <Button key={`open-${row.key}`} plain label={row.text} onPress={pressFor($, row.action)} />
            {row.fold === true && row.check === undefined && <Text dimColor>{row.open ? '▾' : '▸'}</Text>}
            {icons.length > 0 && <Box flexGrow={1} />}
            {icons.map((ic) => iconButton($, els, ic.button, ic.glyph))}
          </Box>
          {row.did !== '' && <Text dimColor wrap="truncate-end">{`      ${row.did}`}</Text>}
        </Box>
      )
    }
    // A sentence shown whole, its tag under it at the right; the whole of it takes the press.
    case 'note': {
      // Each line and the tag a button labelled with its words: no blank Button laid over them in a box, which costs the desktop
      // elements it counts against its limit (budget.ts).
      if (els.Svg !== undefined) return (
        <Box key={row.key} flexDirection="column" paddingX={1} hover={{ backgroundColor: SHADE }}>
          {row.lines.map((l, n) => <Button key={`go-${row.key}-${n}`} plain label={l} onPress={pressFor($, row.action)} />)}
          <Box><Box flexGrow={1} /><Button key={`go-${row.key}-${row.lines.length}`} plain dimColor label={row.tag} onPress={pressFor($, row.action)} /></Box>
        </Box>
      )
      return (
        <Box key={row.key} flexDirection="column" paddingX={1}>
          <Button key={`go-${row.key}`} plain label={row.lines[0] ?? ''} onPress={pressFor($, row.action)} />
          {row.lines.slice(1).map((l, n) => <Text key={`l${n}`}>{l}</Text>)}
          <Text dimColor>{`  ${row.tag}`}</Text>
        </Box>
      )
    }
    case 'prose': return (
      <Box key={row.key} paddingX={1} marginLeft={els.Svg !== undefined ? 8 : 2} backgroundColor={els.Svg !== undefined ? SHADE : undefined}>
        {row.markdown === true && els.Markdown !== undefined ? <els.Markdown key={`md-${row.key}`} text={row.text} /> : <Text wrap="wrap">{row.text}</Text>}
      </Box>
    )
    // A row's menu: a small card under the row, the entry that destroys in the error colour, the one that closes dim.
    case 'menu': return els.Svg !== undefined ? (
      <Box key={row.key} flexDirection="column" borderStyle="round" borderColor={RULE} marginLeft={8} width={20} paddingX={1}>
        {row.items.map((b) => <Button key={b.key} plain onPress={pressFor($, b.action)}><Text {...(b.tone === 'danger' ? { color: 'error' } : b.tone === 'quiet' ? { dimColor: true } : {})}>{b.label}</Text></Button>)}
      </Box>
    ) : (
      <Box key={row.key} gap={2}>
        {row.items.map((b) => <Button key={b.key} label={b.label} onPress={pressFor($, b.action)} />)}
      </Box>
    )
  }
}

/**
 * The flow picture (spec §8.2) in the pane's own elements, on every surface:
 * each rank a row of state boxes (the current one in the accent, a final one
 * double-framed, the start marked, a badge for the items standing there),
 * and under it the ways out of its states, one line each — a way out a
 * person may take now is a numbered button, its number the hotkey; the
 * transition last taken is in the success colour; one that needs approval in
 * the warning colour; the rest dim, a machine-judged condition marked ✓ or ✗.
 */
function drawFlow($: EngineInterface, els: Els, row: Extract<BoardRow, { kind: 'flow' }>): unknown {
  const { Box, Text, Button } = els
  const arrow = (e: FlowEdgeRow): string => (e.kind === 'self' ? '↻' : e.kind === 'forward' ? '↓' : e.back ? '↩' : '↷')
  return (
    <Box key={row.key} flexDirection="column">
      {row.ranks.map((rank, r) => {
        const many = rank.length > 1
        return (
          <Box key={`rank${r}`} flexDirection="column">
            <Box gap={1} flexWrap="wrap">
              {rank.map((s) => (
                <Box key={s.id} borderStyle={s.final ? 'double' : 'round'} {...(s.current ? { borderColor: BRAND_RED } : { borderDimColor: true })} paddingX={1}>
                  <Text {...(s.current ? { color: BRAND_RED, weight: 'semibold' as const } : {})}>{`${s.initial ? '● ' : ''}${s.current ? '▶ ' : ''}${s.title}`}</Text>
                  {s.count > 0 && <Text dimColor>{` ${s.count}`}</Text>}
                </Box>
              ))}
            </Box>
            {rank.flatMap((s) => row.edges.filter((e) => e.from === s.id)).map((e) => {
              const mark = e.holds === true ? ' ✓' : e.holds === false ? ' ✗' : ''
              const label = `${arrow(e)} ${many ? `#${e.from} ` : ''}→ #${e.to}  ${e.text}${mark}`
              if (e.press !== undefined) return <Button key={`advance-${e.name}`} plain {...(e.press.n <= 9 ? { hotkey: String(e.press.n) } : {})} label={label} onPress={pressFor($, e.press.action)} />
              return <Text key={`edge-${e.name}`} {...toneProps(e.taken ? 'success' : e.approval && e.holds !== false ? 'warning' : 'dim')}>{`    ${label}`}</Text>
            })}
          </Box>
        )
      })}
    </Box>
  )
}

const RUNS_KEPT = 30
const START_RETRY_MS = 60_000
/** After a start that found no Node: sooner, since a first probe can fail on a cold machine. */
const NODE_RETRY_MS = 10_000
/** A probe's time: a first run of node.exe behind an antivirus, or off a cold disk, takes longer than a warm one. */
const PROBE_MS = 10_000
/** One desktop notification per refusal reason this often. */
const REFUSAL_NOTIFY_MS = 3 * 60_000
/** The prompts kept for the sessions tab. */
const STORE_NODE = 'node'
/** This project's repository and license, as package.json names them (the smoke test holds them to it). */
const gitEntries = new Map<string, boolean>()

/** An error's message, without the `gemworks: ` the engine puts before a refused `$` call of this plugin. */
const readPasses = async ($: EngineInterface): Promise<string[]> => ((await read($, passesAtom)) as unknown as string[] | null) ?? []
async function findNode($: EngineInterface): Promise<{ node: string } | { problem: string }> {
  const major = async (bin: string): Promise<number | undefined> => {
    try {
      const r = await $.process.run([bin, '--version'], { timeoutMs: PROBE_MS })
      return r.exitCode === 0 ? nodeMajor(r.stdout) : undefined
    } catch {
      return undefined
    }
  }
  // The node on the PATH first: asking a shell where node is takes longer than running it.
  const onPath = await major('node')
  if (onPath !== undefined && onPath >= 22) return { node: 'node' }
  const candidates: string[] = ['node']
  const offer = (p: string): void => { const q = p.trim(); if (q !== '' && !candidates.includes(q)) candidates.push(q) }
  for (const argv of [['/bin/sh', '-lc', 'command -v node'], ['cmd.exe', '/d', '/c', 'where node']]) {
    try {
      const r = await $.process.run(argv, { timeoutMs: PROBE_MS })
      if (r.exitCode === 0) for (const line of r.stdout.split(/\r?\n/)) offer(line)
    } catch { /* not this OS, or no such shell */ }
  }
  // The installers' places: Windows (the installer, nvm-windows, Volta), then macOS (Homebrew, the installer) and Linux.
  // Each variable is named at its own call: the engine lists what a module reads, so the name must be a literal there.
  try { const v = await $.env.get('ProgramFiles'); if (v) offer(`${v}\\nodejs\\node.exe`) } catch { /* no env */ }
  try { const v = await $.env.get('LOCALAPPDATA'); if (v) { offer(`${v}\\Programs\\nodejs\\node.exe`); offer(`${v}\\Volta\\bin\\node.exe`) } } catch { /* no env */ }
  try { const v = await $.env.get('NVM_SYMLINK'); if (v) offer(`${v}\\node.exe`) } catch { /* no env */ }
  for (const p of ['/opt/homebrew/bin/node', '/usr/local/bin/node', '/usr/bin/node']) offer(p)
  let seen: number | undefined = onPath
  for (const bin of candidates.slice(1)) {
    const m = await major(bin)
    if (m === undefined) continue
    if (m >= 22) return { node: bin }
    seen = seen === undefined ? m : Math.max(seen, m)
  }
  const t = await wordsNow(hostOf($))
  return { problem: seen !== undefined ? t('gemworks：Node {0} 太旧 — 请到 nodejs.org 安装 Node ≥ 22', seen) : t('gemworks：找不到 node — 请到 nodejs.org 安装 Node ≥ 22') }
}

/**
 * Since when the bridge has not answered (the first request of the run that
 * did not come back), or undefined while it answers. A busy machine is no
 * news: the band says so only once none has come back for QUIET_MS; a board
 * or an export the person asked for says so at once.
 */
let missedSince: number | undefined
/** Whether a turn of the main loop is under way: background reading waits for it to end. */
let turnActed = false
let turnReported = false
const QUIET_MS = 120_000
/** How long a finished tool call waits for its evidence to be recorded before its result goes on regardless. */
const AFTER_WAIT_MS = 2_000
/** What a race with `$.clock.sleep` gives when the sleep ends first. */
type ResidentChild = Awaited<ReturnType<EngineInterface['process']['open']>>['token']

/** The child held now: what it was started as (the Node, the bundle, the root), its token, and what it wrote past its last answer. */
let residentHeld: { key: string; token: ResidentChild; pending: string } | undefined
/** Given up for this load: opens or sends refused, or children ending, GIVE_UP_AFTER times in a row. */
let residentOff = false
/** Opens refused, sends refused and children lost, in a row; an answer sets it back. */
let residentLost = 0
let residentSeq = 0
/** A request is with the child: it answers one at a time, and its output is read by that request alone. */
let residentBusy = false

const RESIDENT_GIVE_UP_AFTER = 3
const RESIDENT_TIMEOUT = Symbol('timeout')

/**
 * A fresh load (session.start) starts again: its children are new, and what an earlier one held or gave up on is not
 * this one's. A token works only in the load that opened it, and that load's children ended with it: none is closed.
 */
function resetHeld(): void {
  residentHeld = undefined
  residentOff = false
  residentLost = 0
  residentBusy = false
}

/** `request` through the held bridge started as `argv` in `cwd`, answered within `timeoutMs`; 'unsent' when it is busy or given up. */
async function askHeld($: EngineInterface, argv: readonly string[], cwd: string, request: BridgeRequest, timeoutMs: number): Promise<BridgeResponse | 'unsent' | 'lost'> {
  if (residentOff || residentBusy) return 'unsent'
  residentBusy = true
  try {
    return await residentOne($, argv, cwd, request, timeoutMs)
  } finally {
    residentBusy = false
  }
}

async function residentOne($: EngineInterface, argv: readonly string[], cwd: string, request: BridgeRequest, timeoutMs: number): Promise<BridgeResponse | 'unsent' | 'lost'> {
  const deadline = (await $.clock.now()) + timeoutMs
  const key = JSON.stringify([...argv, cwd])
  if (residentHeld !== undefined && residentHeld.key !== key) await residentDrop($)
  if (residentHeld === undefined) {
    try {
      const { token } = await $.process.open({ argv: [...argv], cwd })
      residentHeld = { key, token, pending: '' }
    } catch (err) {
      // An engine from before held children has no such call (a TypeError where it is made): never asked again.
      // Refused, or a Node that is gone (the start finds another): asked again by the next request, three times at most.
      if (err instanceof TypeError || (residentLost += 1) >= RESIDENT_GIVE_UP_AFTER) residentOff = true
      return 'unsent'
    }
  }
  const child = residentHeld
  const n = (residentSeq += 1)
  try {
    await $.process.send({ token: child.token, text: encodeServed(request, n) })
  } catch {
    // Not taken: refused, or the child is gone. Nothing was asked of it.
    await residentDrop($)
    if ((residentLost += 1) >= RESIDENT_GIVE_UP_AFTER) residentOff = true
    return 'unsent'
  }
  for (;;) {
    const nl = child.pending.indexOf('\n')
    if (nl >= 0) {
      const line = child.pending.slice(0, nl).trim()
      child.pending = child.pending.slice(nl + 1)
      const res = servedAnswer(line, n)
      if (res !== undefined) { residentLost = 0; return res }
      continue
    }
    const left = deadline - (await $.clock.now())
    let piece: Awaited<ReturnType<EngineInterface['process']['read']>> | typeof RESIDENT_TIMEOUT
    try {
      // A read that loses the race ends when the child is let go below; its rejection is the race's, handled.
      piece = left <= 0 ? RESIDENT_TIMEOUT : await Promise.race([$.process.read({ token: child.token }), $.clock.sleep(left).then((): typeof RESIDENT_TIMEOUT => RESIDENT_TIMEOUT)])
    } catch {
      piece = RESIDENT_TIMEOUT
    }
    if (piece === RESIDENT_TIMEOUT || 'exit' in piece) {
      // No answer in time, or the child ended: the read still waiting ends with it, and the next request starts another.
      await residentDrop($)
      if ((residentLost += 1) >= RESIDENT_GIVE_UP_AFTER) residentOff = true
      return 'lost'
    }
    if ('text' in piece && piece.stream === 'stdout') child.pending += piece.text
  }
}

/** Let the held child go, and its tree with it. */
async function residentDrop($: EngineInterface): Promise<void> {
  const was = residentHeld
  residentHeld = undefined
  if (was !== undefined) await $.process.close({ token: was.token }).catch(() => undefined)
}

async function bridge($: EngineInterface, op: BridgeOp, timeoutMs: number = BRIDGE_TIMEOUT_MS, onFile?: string): Promise<BridgeResponse | undefined> {
  const node = await read($, nodeAtom)
  const root = await read($, rootAtom)
  if (node === null || root === null) return undefined
  // `onFile`: this one request acts on that work item's file; the current one stays the shell's.
  const lastFile = onFile ?? (await read($, lastFileAtom))
  const gh = (await readShell(hostOf($)))?.status?.gh
  const request = { v: 1, root, ...(lastFile !== null ? { lastFile } : {}), ...(gh ? { gh } : {}), ...op } as BridgeRequest
  const bundle = `${$.plugin.root}/dist/gemworks.mjs`
  // The session's held Node first (askHeld, above); a request it could not be sent starts a process of its own.
  let served: BridgeResponse | 'unsent' | 'lost' = 'unsent'
  if (!OWN_PROCESS_OPS.has(request.op)) served = await askHeld($, [node, bundle, 'hook', '--serve'], root, request, timeoutMs)
  if (served === 'lost') return missed($, op, `no answer within ${timeoutMs} ms`)
  let res: BridgeResponse | undefined
  if (served !== 'unsent') res = served
  else {
    let out: { exitCode: number; stdout: string; stderr: string }
    try {
      out = await $.process.run([node, bundle, 'hook'], { cwd: root, stdin: encodeRequest(request), timeoutMs })
    } catch (err) {
      await noteEngineGap($, err)
      return missed($, op, reasonOf(err))
    }
    res = decodeResponse(out.stdout)
    if (res === undefined) {
      missedSince = undefined
      await update($, problemAtom, () => unreadableText(out.exitCode, out.stderr, $.plugin.root))
      return undefined
    }
  }
  missedSince = undefined
  // An answer without a shell is a request that failed (it threw, or the CLI could not read it): it says
  // nothing about the workflow, so the last shell and its policy stay and the band shows the error.
  const failed = !res.ok && res.shell === undefined ? res.error.replace(/^gemworks: /, '') : null
  // Each written only when it changed: every tool call asks the bridge, and a write redraws whatever read the value.
  const problem = failed !== null ? `gemworks：${failed}` : null
  if ((await read($, problemAtom)) !== problem) await update($, problemAtom, () => problem)
  const shell = res.shell
  if (shell !== undefined && JSON.stringify(shell) !== JSON.stringify(await read($, shellAtom))) await update($, shellAtom, () => shell as unknown as GemworksJson)
  // Refresh and board answers carry the to-do count; every other answer leaves the last one standing.
  if (res.ok && res.todo !== undefined) {
    const todo = res.todo
    await update($, todoAtom, () => todo as unknown as GemworksJson)
  }
  // The stage moved under a tool call, a verb or a catch-up, the dictionary learned, or a call was refused: the board is read again, after this hook.
  const refused = op.op === 'before' && res.ok && res.refusal !== undefined
  if (((op.op === 'after' || op.op === 'verb' || op.op === 'refresh') && movedStage(res)) || op.op === 'learn' || refused) await reloadBoardLater($)
  if (res.ok && (res.entered?.length ?? 0) > 0) await notifyStage($, res)
  return res
}

/** A request the bridge did not answer: the band says so once none has come back for QUIET_MS, or at once for a board or an export someone is waiting on. */
async function missed($: EngineInterface, op: BridgeOp, reason: string): Promise<undefined> {
  const now = await $.clock.now()
  missedSince ??= now
  if (now - missedSince >= QUIET_MS || op.op === 'board' || op.op === 'export') await update($, problemAtom, () => `gemworks：暂时没应答，不拦操作（${reason}）`)
  return undefined
}

const movedStage = (res: BridgeResponse): boolean => res.ok && (res.context !== undefined || (res.entered?.length ?? 0) > 0)

/** Read the board again once the current hook is done. */
async function reloadBoardLater($: EngineInterface): Promise<void> {
  $.clock.after(0, () => {
    void loadBoard(hostOf($))
  })
}

/**
 * A result with the new stage's text after it, for the model only — after the
 * handoff line when the answer is on another work item than the one the main
 * loop last read. On the main loop it is recorded as delivered; a subagent's
 * result reaches only the subagent, so the main thread's next prompt still
 * carries the stage. The stage text of another work item the call was
 * attributed to (the checkout a subagent works in) is the subagent's alone:
 * the main loop's stays the session's.
 */
async function withStage<X extends { result?: unknown; context?: readonly string[] }>($: EngineInterface, ran: X, res: BridgeResponse | undefined, agentId: unknown): Promise<X> {
  if (res === undefined || !res.ok) return ran
  const texts: string[] = []
  if (res.context !== undefined) {
    const key = res.shell.contextKey
    if (key !== null && agentId === undefined) await update($, deliveredAtom, () => key)
    texts.push(res.handoff !== undefined ? `${res.handoff}\n${res.context}` : res.context)
  }
  if (res.routed !== undefined && agentId !== undefined) texts.push(res.routed.context)
  return texts.length === 0 ? ran : { ...ran, context: [...(ran.context ?? []), ...texts] }
}

/** The directory the loop making a call stands in, read before the call runs; undefined when the engine does not say. */
async function callCwd($: EngineInterface): Promise<string | undefined> {
  try {
    return await $.session.cwd()
  } catch {
    return undefined
  }
}

/** Whether a directory holds a `.git` entry — a worktree's file or a repository's directory — asked once per directory. */
async function hasGitEntry($: EngineInterface, dir: string): Promise<boolean> {
  const seen = gitEntries.get(dir)
  if (seen !== undefined) return seen
  let found: boolean
  try {
    await $.fs.stat(`${dir}/.git`)
    found = true
  } catch {
    found = false
  }
  gitEntries.set(dir, found)
  return found
}

/** Whether a call may act outside the session's checkout: checkoutProbe, then a `.git` entry between its directory and the root. */
async function actsElsewhere($: EngineInterface, call: CallFacts, cwd: string, root: string): Promise<boolean> {
  const probe = checkoutProbe(call, cwd, root)
  if (probe.elsewhere) return true
  for (const dir of probe.dirs) if (await hasGitEntry($, dir)) return true
  return false
}

/** What the main loop last read, `<item>@<rev>`, for a call of the main loop; null for a subagent's, which no handoff is for. */
async function deliveredFor($: EngineInterface, agentId: unknown): Promise<string | null> {
  return agentId === undefined ? read($, deliveredAtom) : null
}

/**
 * The standing instructions (the other sessions, the ask tool) for a prompt's
 * context, the first time this conversation gets them. The system prompt is
 * where they belong, but under a Team or Enterprise organization a built-in
 * plugin runs before gemworks on prompt.compose and keeps the event, so its
 * sections never reach the model; where compose did run, the prompt carries
 * nothing. A failure tells nothing: the turn goes on.
 */
async function prefaceFor($: EngineInterface): Promise<string[]> {
  try {
    const [told, composed, cut] = await Promise.all([read($, toldAtom), read($, composedAtom), read($, composeCutAtom)])
    // Told already; or compose ran, so the system prompt carries them; or the probe saw the event reach the engine.
    if (told === true || composed === true || cut === false) return []
    await update($, toldAtom, () => true)
    const flows = await coachFlows(hostOf($)).catch(() => [] as CoachFlow[])
    return [SESSIONS_PROMPT, ASK_PROMPT, ...(flows.length > 0 ? [workPrompt(flows), PRACTICE_PROMPT, GROWTH_PROMPT] : [])]
  } catch {
    return []
  }
}

/**
 * Whether prompt.compose reaches gemworks: composed once through the other
 * plugins' hooks, the table holds the engine's own sections (bare ids, `intro`,
 * `system`, `lean_body`…) unless a plugin above kept the event. Not known
 * when the call fails: the first prompt then carries the instructions unless
 * compose is seen running.
 */
async function probeCompose($: EngineInterface): Promise<void> {
  try {
    const { sections } = await $.prompt.compose()
    const cut = !sections.some((x) => !x.id.includes(':'))
    await update($, composeCutAtom, () => cut)
  } catch { /* not known */ }
}

/**
 * Ask the person about a tool that is not its use's preferred one (spec
 * §5.3, preferences): $.ui.ask puts the question to them whatever the
 * permission mode, and returns the option they chose. A dismissed question,
 * or one that could not be asked, lets the call through once: the module
 * fails open. Gemworks asks nothing else: whether a call no row takes is safe
 * to run is the host's permission system's call.
 */
async function askPerson($: EngineInterface, d: Extract<BeforeDecision, { kind: 'prefer' }>): Promise<Answered> {
  const q = preferQuestion(d.key, d.use, d.preferred)
  let chosen: string | undefined
  try {
    const answer: unknown = await $.ui.ask(q.question, q.options)
    chosen = typeof answer === 'string' ? answer : undefined
  } catch {
    chosen = undefined
  }
  return preferAnswer(chosen, d.key, d.use, d.preferred)
}

/** One of the three model tools, answered by the bridge's verb op. */
async function serveVerb($: EngineInterface, name: VerbName, event: unknown): Promise<ToolCallResult> {
  const ev = event as Record<string, unknown>
  await retryStart($)
  const callId = typeof ev['tool_use_id'] === 'string' ? ev['tool_use_id'] : undefined
  const delivered = await deliveredFor($, ev['agentId'])
  const res = await bridge($, { op: 'verb', name, args: toolArgs(ev), ...(callId !== undefined ? { callId } : {}), ...(delivered !== null ? { delivered } : {}) })
  if (res === undefined) return { result: `gemworks is unavailable: ${(await read($, problemAtom)) ?? 'no workflow here'}` }
  if (!res.ok) return { result: `gemworks: ${res.error}` }
  if (ev['agentId'] === undefined) await notePrompt($, (p) => ({ ...p, entered: [...p.entered, ...(res.entered ?? [])] }))
  return withStage($, { result: res.text ?? '' }, res, ev['agentId'])
}

/** Read the board; null when it came, else why not (kept for the pane, which shows it). The inbox is told of new items. */
/** 全部产物: every artifact the project's work made, read again; the list read before stays when it cannot be. */
const fromPerson = (o: { kind: string; asUser?: boolean }): boolean => o.kind === 'composer' || o.kind === 'bridge' || o.kind === 'sdk' || (o.kind === 'plugin' && o.asUser === true)

/** How this host names its logs. */
const DECISIONS_BACK_MS = 3 * 24 * 60 * 60 * 1000

/** This session's log as it stands: the GEML one, else an earlier .jsonl one (carried into the GEML one at the next write), else nothing. */
async function bindFromPrompt($: EngineInterface, text: string): Promise<void> {
  if ((await read($, boundAtom)) !== null) return
  const mark = readMark(text)
  const dir = mark !== undefined ? sessionsDirIn(mark.project) : undefined
  if (mark === undefined || dir === undefined) return
  const own = await read($, sessionsDirAtom)
  if (own !== null && own.replace(/\\/g, '/') === dir.replace(/\\/g, '/')) return
  let entries: { name: string; kind: string }[]
  try { entries = [...(await $.fs.list(dir))] } catch { return }
  const names = entries.map((en) => en.name)
  let held = false
  for (const en of entries) {
    if (en.kind !== 'file' || !isLogName(en.name, names)) continue
    try { held = parseLog(String(await $.fs.read(`${dir}/${en.name}`))).some((x) => x.t === 'item' && x.id === mark.item) } catch { held = false }
    if (held) break
  }
  if (!held) return
  await update($, boundAtom, () => dir)
  await update($, sessionsDirAtom, () => dir)
  logsRead.clear()
  await loadProjectSessions(hostOf($))
  $.ui.toast((await wordsNow(hostOf($)))('这个会话记到 {0} 的 #{1}', mark.project, mark.item))
}

/** A person's prompt: into this session's log as the next turn; the other sessions' decisions it has not heard come back as the line beside it. */
async function sessionsOnPrompt($: EngineInterface, text: string): Promise<string[]> {
  const at = await nowIso(hostOf($))
  await appendOwn(hostOf($), (events) => [{ t: 'prompt', turn: nextTurn(events), at, text }])
  const sessions = await loadProjectSessions(hostOf($))
  if (sessions.length === 0) return []
  const seen = await read($, decisionsSeenAtom)
  const since = seen ?? new Date(Date.parse(at) - DECISIONS_BACK_MS).toISOString()
  const fresh = decisionsSince(sessions, await $.session.id(), since)
  await update($, decisionsSeenAtom, () => at)
  if (fresh.length === 0) return []
  return [decisionsContext(fresh, (d) => `${hostName(d.host)}${d.branch !== undefined ? ` · ${d.branch}` : ''}，${hhmm(d.at)}`)]
}

/**
 * A prompt this module sent for a press entered the conversation: the press is settled as sent (pressSent: its card says
 * 进行中, its 好，做吧 counts this turn) and its words go into this session's log as the person's, with what it decided.
 */
async function pressEntered($: EngineInterface, text: string, uuid: string): Promise<void> {
  // It enters as its own turn starts: nothing runs ahead of it now.
  const press = await pressSent(hostOf($), text, false)
  const at = await nowIso(hostOf($))
  const events = await appendOwn(hostOf($), (so) => pressedPrompt(so, text, at, press?.decisions ?? [], uuid))
  if (events.length > 0) await loadProjectSessions(hostOf($))
}

/** What a press decided, into this session's log as the person's, under the prompt of theirs it filled, just recorded (pressedPrompt: not twice). */
async function pressDecided($: EngineInterface, text: string, decisions: readonly string[]): Promise<void> {
  const at = await nowIso(hostOf($))
  const events = await appendOwn(hostOf($), (so) => pressedPrompt(so, text, at, decisions))
  if (events.length > 0) await loadProjectSessions(hostOf($))
}

/**
 * The model's note: the decisions into this session's log, under the turn under way. A choice it says the person made
 * is theirs only when their words are found in a prompt they gave in this session (readNote); status is left out.
 */
async function noteDecisions($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  const args = toolArgs(event as Record<string, unknown>)
  // Read once with no prompts to tell an empty note at once; whose each choice is waits for the session's prompts.
  if (readNote(args, []).decided.length === 0) return { result: noteReply(readNote(args, [])) }
  if ((await read($, sessionsDirAtom)) === null) return { result: 'Nothing recorded: this project has no shared session record yet (gemworks has not read the repository).' }
  const at = await nowIso(hostOf($))
  let note: NoteRead = { decided: [], status: [], unfound: [] }
  const events = await appendOwn(hostOf($), (so) => {
    note = readNote(args, personPrompts(so))
    return noteEvents(note, currentTurn(so), at)
  })
  if (events.length === 0) return { result: 'Nothing recorded: the session record could not be written.' }
  await loadProjectSessions(hostOf($))
  return { result: noteReply(note) }
}

/**
 * The coach's light flows: the project's own (`.geml/coach/<name>.geml` beside its sessions), else the ones the plugin
 * ships; read once a session. A flow neither has, or one that does not read, is left out.
 */
async function continueFrom($: EngineInterface): Promise<void> {
  try {
    const id = await $.session.id()
    const known = await $.store.get(`continues:${id}`)
    if (Array.isArray(known)) { await update($, sessionLineAtom, () => known as string[]); return }
    if ((await readPrompts(hostOf($))).length > 0) return
    const said = (await $.session.messages()).filter((m) => m.role === 'user' && m.text.trim() !== '').map((m) => m.text)
    if (said.length === 0) return
    const held = (p: PromptRecord): boolean => { const head = p.text.slice(0, 80).trim(); return head !== '' && said.some((s) => s.includes(head)) }
    const order = await $.store.get('prompts:sessions')
    let from: string | undefined
    let kept: PromptRecord[] = []
    for (const other of (Array.isArray(order) ? (order as string[]) : []).filter((x) => x !== id).reverse()) {
      const theirs = await $.store.get(`prompts:${other}`)
      const carried = Array.isArray(theirs) ? (theirs as unknown as PromptRecord[]).filter(held) : []
      if (carried.length > kept.length) { from = other; kept = carried }
    }
    if (from === undefined) return
    const before = await $.store.get(`continues:${from}`)
    const line = [from, ...(Array.isArray(before) ? (before as string[]).filter((x) => x !== id) : [])]
    await update($, sessionLineAtom, () => line)
    await $.store.set(`continues:${id}`, line)
    await update($, promptsAtom, () => kept as unknown as GemworksJson)
    $.clock.after(0, () => { void storePrompts(hostOf($)) })
    traceLine(hostOf($), `continue: from ${from}, ${kept.length} prompts`)
    if ((await $.store.get(`board:${from}`)) === true) await openBoard(hostOf($))
  } catch { /* taken for a new session, as before */ }
}

/** Whether the board is up, kept per session (only when it changed): a session carried on from this one opens it again. */
async function noteBoard($: EngineInterface): Promise<void> {
  try {
    const id = await $.session.id()
    const up = (await $.ui.panes()).some((p) => p.id === BOARD_ID)
    if ((await $.store.get(`board:${id}`)) !== up) await $.store.set(`board:${id}`, up)
  } catch { /* noted at the next */ }
}

/**
 * What each of this session's prompts moved, decided and learned, as the record holds it: the turn whose prompt is
 * the same text sent nearest in time. A turn that moved one work item names it, so the sessions tab folds a run of them.
 */
async function serveBrief($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  const id = String(toolArgs(event as Record<string, unknown>)['item'] ?? '').trim().replace(/^#/, '')
  await loadProjectSessions(hostOf($))
  return { result: (await briefFor(hostOf($), id)) ?? NO_BRIEF }
}

/** The project's .geml/ directory: where its sessions are kept; null until the bridge said. */
async function recordProposals($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  if ((event as { agentId?: string }).agentId !== undefined) return { result: 'Not recorded: only the main conversation proposes.' }
  if ((await gemlDir(hostOf($))) === null) return { result: 'Nothing recorded: this project has no shared record yet.' }
  const args = toolArgs(event as Record<string, unknown>)
  const given = Array.isArray(args['proposals']) ? (args['proposals'] as unknown[]) : []
  await loadGrowth(hostOf($))
  const kept = await proposalsKept(hostOf($))
  const at = await nowIso(hostOf($))
  const stamp = Date.parse(at).toString(36).slice(-6)
  const r = newProposals(given, await coachFlows(hostOf($)), kept, at, (n) => `q${stamp}${n}`)
  if (r.added.length === 0) return { result: `Nothing recorded: ${r.errors.join('; ') || 'proposals is a list'}.` }
  await saveProposals(hostOf($), [...kept, ...r.added])
  return { result: `Proposed ${r.added.length}; the person answers on the flow tab.${r.errors.length > 0 ? ` Left out: ${r.errors.join('; ')}.` : ''}` }
}

/** The rule tool: the rule for the practice whose 改成规定 the person pressed, and for no other (board-app.ts writeRule). */
async function recordRule($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  return { result: await writeRule(hostOf($), toolArgs(event as Record<string, unknown>)) }
}

/**
 * What holds a tool call, if anything does: a write to a file that keeps rules (they are the person's to change), or
 * a rule whose key the call matches while the step it requires is unmet on this session's work item; a rule on watch
 * holds nothing and counts the call. A write also takes back the facts of that item that expire once the work changes.
 */
async function ruleHold($: EngineInterface, tool: string, input: Record<string, unknown>): Promise<string | undefined> {
  const writes = CLAUDE_CODE_TOOLS.write.includes(tool)
  const target = typeof input['file_path'] === 'string' ? input['file_path'] : typeof input['notebook_path'] === 'string' ? input['notebook_path'] : ''
  if (writes && isRulesFile(target)) return RULES_FILE_HELD
  const session = await $.session.id().catch(() => '')
  // The item this session was last about: one it just finished holds nothing, and lets no older item hold the call.
  const item = ruleItem(await workItems(hostOf($)), session)
  if (item === undefined) return undefined
  const flows = await coachFlowsKept(hostOf($))
  let rules = await rulesKept(hostOf($))
  if (rules.length > 0) {
    const keys = keysOf(tool, input, CLAUDE_CODE_TOOLS.run, CLAUDE_CODE_TOOLS.write)
    // A call a rule meets is counted in the rules file, so the file is read again first: the call is judged by, and the
    // count written on, the rules as their file has them now, not as this session last read them. Another session's
    // board may since have let a rule on watch hold, taken one out or counted a call. A file that does not read whole
    // just then leaves the rules as kept, so it takes no hold off, and then nothing is written back (rulesFresh).
    let writable = false
    if (ruleRefusal(rules, item, flows, keys) !== undefined || rulesWatched(rules, item, flows, keys, '').counted.length > 0) {
      // Within the time a call may be kept waiting: past it, the call is judged by the rules as kept and nothing is written.
      const fresh = await within(hostOf($), READ_MS, rulesFresh(hostOf($)))
      if (fresh !== undefined) { rules = fresh.rules; writable = fresh.read }
    }
    const held = ruleRefusal(rules, item, flows, keys)
    if (held !== undefined) {
      // The count is beside the point of the hold: a count that cannot be written does not let the call through.
      if (writable && held.rule.layer === 'project') await saveRules(hostOf($), rules.map((r) => (r === held.rule ? { ...r, held: (r.held ?? 0) + 1 } : r))).catch(() => undefined)
      $.clock.after(0, () => { void notifyRefusal($, tool, held.reason).catch(() => undefined) })
      return held.reason
    }
    // A rule on watch holds nothing: a project rule that would have held the call counts it, with when and during
    // which work. The team's rules stay as their file has them.
    const watched = rulesWatched(rules, item, flows, keys, await nowIso(hostOf($)))
    if (writable && watched.counted.some((r) => r.layer === 'project')) await saveRules(hostOf($), watched.rules.map((r, n) => (r.layer === 'project' ? r : (rules[n] as Rule)))).catch(() => undefined)
  }
  const flow = flows.find((f) => f.name === item.flow)
  if (writes && flow !== undefined) {
    const gone = expiring(item, flow)
    if (gone.length > 0) {
      const at = await nowIso(hostOf($))
      const t = await wordsNow(hostOf($))
      await appendOwn(hostOf($), (so) => [expireEvent(item, gone, t('改过，要重跑'), at, currentTurn(so))])
      await loadProjectSessions(hostOf($))
    }
  }
  return undefined
}

/** Every layer's practices, as the bridge reads them; kept for the board and the next prompt. */
async function labelPrompt($: EngineInterface, p: { text: string; before: string; at: string; session: string; project: string; flow?: string; step?: string }): Promise<void> {
  const ask = labelRequest([{ text: p.text, before: p.before }])
  const r = await $.model.complete({ model: LEDGER_MODEL, system: ask.system, prompt: ask.prompt, maxTokens: 300, effort: 'low', timeoutMs: 60_000 })
  if (!r.isAnswered) return
  const label = readLabels(r.text, 1)[0]
  if (label === undefined) return
  const row: LabelledPrompt = {
    id: promptId(p.session, p.at, new Set()), at: p.at, session: p.session, text: p.text, ...label, project: p.project,
    ...(p.flow !== undefined && p.step !== undefined ? { flow: p.flow, step: p.step } : {}), by: 'model',
  }
  const res = await bridge($, { op: 'corrections-add', prompts: [row] }).catch(() => undefined)
  if (res === undefined || !res.ok || res.corrections === undefined) return
  await update($, correctionsAtom, () => res.corrections as unknown as GemworksJson)
  // A correction goes into a theme; so do any waiting from before (imported, or a session that stopped), and the links follow changed practices;
  // corrections a 失效 card would count are read against their rule first.
  if (label.kind === 'correct' || res.corrections.unthemed > 0 || res.corrections.stale || res.corrections.unchecked > 0) await themeLedger(hostOf($))
}

/**
 * The ledger's corrections put into themes, and the themes linked to the practices that state them, by the session's
 * own model, a batch a request; then a flow proposed for a kind of work corrected often with none. A correction the
 * reply left out is given no theme, so it is not asked again.
 */
async function recordPractices($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  if ((event as { agentId?: string }).agentId !== undefined) return { result: 'Not recorded: only the main conversation records practices.' }
  const args = toolArgs(event as Record<string, unknown>)
  const given = Array.isArray(args['practices']) ? (args['practices'] as unknown[]) : []
  const memory = args['memory'] === true
  const flows = await coachFlows(hostOf($))
  await loadPractices(hostOf($))
  const kept = (await practicesKept(hostOf($)))?.list ?? []
  const at = await nowIso(hostOf($))
  const stamp = Date.parse(at).toString(36).slice(-6)
  const session = await $.session.id().catch(() => '')
  const turn = currentTurn(parseLog(await ownLogText(hostOf($), (await read($, sessionsDirAtom)) ?? '', session).catch(() => '')))
  const r = newPractices(given, kept, at, memory ? 'memory' : 'model', (n) => `p${stamp}${n}`, flows.map((f) => ({ name: f.name, steps: f.states.map((s) => s.id) })), { session, turn })
  // Held back or not, the answer lists the closest kept with how each fared: the ledger as last read.
  const answer = practiceAnswer(r, kept, (await correctionsKept(hostOf($)))?.counts ?? {})
  if (r.added.length === 0 && !memory) return { result: r.unreviewed.length > 0 ? answer.text : `Nothing recorded: ${r.errors.join('; ') || 'practices is a list'}.` }
  const res = await bridge($, { op: 'practice-add', practices: r.added, ...(memory ? { memory: true } : {}) }).catch(() => undefined)
  if (res === undefined || !res.ok) return { result: 'Nothing recorded: gemworks could not write the practices.' }
  if (res.practices !== undefined) await update($, practicesAtom, () => res.practices as unknown as GemworksJson)
  // A new practice may state a theme the person kept saying: the themes are linked again, behind.
  if (r.added.length > 0) $.clock.after(0, () => { void themeLedger(hostOf($)).catch(() => undefined) })
  return { result: answer.text }
}

/** The work tool: the turn's work items, checked against the flows, into this session's log; the board shows them. */
async function recordWork($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  if ((event as { agentId?: string }).agentId !== undefined) return { result: 'Not recorded: only the main conversation reports work items.' }
  if ((await read($, sessionsDirAtom)) === null) return { result: 'Nothing recorded: this project has no shared session record yet (gemworks has not read the repository).' }
  const flows = await coachFlows(hostOf($))
  const items = await freshWorkItems(hostOf($))
  const at = await nowIso(hostOf($))
  const stamp = Date.parse(at).toString(36).slice(-6)
  let errors: string[] = []
  let made: SessionEvent[] = []
  const runs = ((await read($, runsAtom)) as unknown as SeenRun[] | null) ?? []
  await appendOwn(hostOf($), (so) => {
    // A failure says what failed: the log not written is no reason to blame the model's list.
    try {
      const r = workEvents(toolArgs(event as Record<string, unknown>), flows, items, at, currentTurn(so), (n) => `${stamp}${n}`, runs, personPrompts(so))
      errors = r.errors
      made = r.events
      return r.events
    } catch (err) {
      errors = [`gemworks failed reading them (${err instanceof Error ? err.message : String(err)})`]
      return []
    }
  })
  if (made.length === 0) return { result: `Nothing recorded: ${errors.join('; ') || 'items is a list of work items'}.` }
  turnReported = true
  // The board reads the sessions it was drawn from: their new record draws it again.
  await loadProjectSessions(hostOf($))
  signoffAfter(hostOf($), made.flatMap((e) => (e.t === 'item' ? [e.id] : [])))
  const said = made.map((e) => (e.t === 'item' ? `#${e.id} «${e.title}» (${e.flow}: ${e.state}${e.status !== 'open' ? `, ${e.status}` : ''})` : '')).join('; ')
  // The process audit, told back: an item closed short of what its steps' judges ask for is recorded all the same.
  const short = made.flatMap((e) => {
    const flow = e.t === 'item' && e.status === 'done' ? flows.find((f) => f.name === e.flow) : undefined
    const gaps = e.t === 'item' && flow !== undefined ? processGaps({ met: e.met ?? [], status: e.status, ...(e.unreviewed === true ? { unreviewed: true as const } : {}), ...(e.answered !== undefined ? { answered: e.answered } : {}), ...(e.accepted !== undefined ? { accepted: e.accepted } : {}) }, flow) : []
    return gaps.length > 0 && e.t === 'item' ? [`#${e.id} closed with gaps (${gaps.map((g) => `${g.step} ${g.kind}`).join(', ')}): its sign-off sheet lists them`] : []
  })
  return { result: `Recorded ${said}.${short.length > 0 ? ` ${short.join('; ')}.` : ''}${errors.length > 0 ? ` Left out: ${errors.join('; ')}.` : ''}` }
}

/** The sign-off sheets of these work items written again (store/signoffs.ts), in the person's language; nothing waits on it. */
async function keepVisual($: EngineInterface, input: Record<string, unknown>): Promise<void> {
  const code = typeof input['widget_code'] === 'string' ? input['widget_code'] : ''
  const dir = await read($, sessionsDirAtom)
  if (code.trim() === '' || dir === null) return
  const title = typeof input['title'] === 'string' ? input['title'] : ''
  const path = `${dir.replace(/[\\/]sessions[\\/]?$/, '')}/visuals/${visualFileName(title)}`
  await $.fs.write(path, visualPage(title, code))
  await update($, madeElsewhereAtom, (was) => [...new Set([...(was ?? []), path])])
}

/**
 * The work item an artifact goes under: the workflow's current one, which the bridge knows ({}); else the one this
 * session's turn is on (the coach's); undefined when there is neither, and the artifact is no work item's.
 */
async function artifactItem($: EngineInterface): Promise<{ item?: string } | undefined> {
  if ((await readShell(hostOf($)))?.status?.item.kind === 'item') return {}
  const item = turnItem(await workItems(hostOf($)), await $.session.id().catch(() => ''))
  return item !== undefined ? { item: item.id } : undefined
}

/** A question the model registered (the ask tool): kept for the band, which asks it once the turn ends. A subagent's goes nowhere. */
async function registerAsk($: EngineInterface, event: unknown): Promise<ToolCallResult> {
  if ((event as { agentId?: string }).agentId !== undefined) return { result: 'Not registered: only the main conversation asks the person.' }
  const asked = askedOf(toolArgs(event as Record<string, unknown>))
  if ('error' in asked) return { result: `Not registered: ${asked.error}.` }
  const stamped = { ...asked, at: await nowIso(hostOf($)) }
  await update($, askedAtom, (was) => [...(was ?? []).filter((q) => q.question !== asked.question), stamped])
  // Into the project's record too, so its other sessions know it is asked here; this session's next prompt takes it away.
  try { await appendOwn(hostOf($), (so) => [{ t: 'ask', turn: currentTurn(so), at: stamped.at, question: asked.question, options: asked.options, ...(asked.recommended !== undefined ? { recommended: asked.recommended } : {}), ...(asked.item !== undefined ? { item: asked.item } : {}) }]) } catch { /* the band asks it all the same */ }
  return { result: 'Registered: the status band asks it with these answers once this turn ends.' }
}

/** A turn's end: its answer into this session's log, and the commits a command in it made. */
async function sessionsOnAnswer($: EngineInterface, answer: string): Promise<void> {
  const at = await nowIso(hostOf($))
  const committed = await read($, committedAtom)
  if (committed) await update($, committedAtom, () => false)
  let commits: { sha: string; at: string; subject: string }[] = []
  const root = await read($, rootAtom)
  const events = await appendOwn(hostOf($), (so) => [{ t: 'answer', turn: currentTurn(so), at, text: answer }])
  const asked = [...events].reverse().find((x): x is Extract<SessionEvent, { t: 'prompt' }> => x.t === 'prompt')
  if (committed && root !== null && asked !== undefined) {
    try {
      const r = await $.process.run(['git', '-C', root, 'log', `--since=${asked.at}`, '--format=%H%x09%cI%x09%s', 'HEAD'], { timeoutMs: BRIDGE_TIMEOUT_MS })
      if (r.exitCode === 0) commits = r.stdout.split(/\r?\n/).filter((l) => l !== '').map((l) => { const [sha = '', when = at, ...rest] = l.split('\t'); return { sha, at: when, subject: rest.join('\t') } })
    } catch { commits = [] }
  }
  if (commits.length > 0) {
    const branch = ((await read($, hostAtom)) as unknown as HostInfo | null)?.branch
    await appendOwn(hostOf($), (so) => commits.filter((c) => !so.some((x) => x.t === 'commit' && x.sha === c.sha)).map((c): SessionEvent => ({ t: 'commit', turn: currentTurn(so), at: c.at, sha: c.sha, subject: c.subject, ...(branch !== undefined ? { branch } : {}) })))
  }
  await loadProjectSessions(hostOf($))
}

/** The answer of the turn a prompt opened, as this session's log holds it; null when it has none. */
async function sessionsOnFile($: EngineInterface, path: string): Promise<void> {
  const at = await nowIso(hostOf($))
  const branch = ((await read($, hostAtom)) as unknown as HostInfo | null)?.branch
  await appendOwn(hostOf($), (so) => (so.some((x) => x.t === 'file' && x.path === path) ? [] : [{ t: 'file', turn: currentTurn(so), at, path, ...(branch !== undefined ? { branch } : {}) }]))
}

/** Ask the bridge what the repository says (pushed or not, pull requests green or failing); the band redraws when it changed. */
const START_BACKOFF_MS = [5_000, 15_000, 30_000, 60_000]
let startTries = 0
/** Whether a start is waiting to try again: the band says so while the stage is not there. */
let startRetrying = false

/**
 * A start that got no shell (no Node, no answer in time — the machine busy
 * while the session restarts) tries again by itself, in 5 s, then 15 s, 30 s,
 * then every minute, until a shell comes; the band says 桥接未应答，重试中
 * meanwhile instead of 启动中… for good. A prompt or a tool call in between
 * tries at once (retryStart).
 */
function scheduleStartRetry($: EngineInterface): void {
  const wait = START_BACKOFF_MS[Math.min(startTries, START_BACKOFF_MS.length - 1)] as number
  startTries += 1
  startRetrying = true
  $.ui.invalidate('ui.render')
  $.clock.after(wait, () => {
    void (async () => { if ((await read($, rootAtom)) !== null && (await read($, shellAtom)) === null) await startBridge($) })().catch(() => undefined)
  })
}

/** Node, then the first status; a start that got no answer tries again by itself (scheduleStartRetry). */
async function startBridge($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  await update($, startedAtAtom, () => now)
  let kept = false
  if ((await read($, nodeAtom)) === null) {
    const stored = await $.store.get(STORE_NODE).catch(() => undefined)
    if (typeof stored === 'string' && stored !== '') { kept = true; await update($, nodeAtom, () => stored) }
    else if (!(await foundNode($))) return
  }
  // The first status of a session also moves the earlier layout (a workflow directory in the checkout) into the project's home.
  let res = await bridge($, { op: 'status', migrate: true })
  if (res === undefined && kept) {
    // The kept Node may be gone (an upgrade, an uninstall): one found now, if it is another, is asked at once.
    const was = await read($, nodeAtom)
    await $.store.delete(STORE_NODE).catch(() => undefined)
    if (!(await foundNode($))) return
    if ((await read($, nodeAtom)) !== was) res = await bridge($, { op: 'status', migrate: true })
  }
  if (res === undefined) { scheduleStartRetry($); return }
  startTries = 0
  startRetrying = false
  const dir = res.ok ? res.sessions : undefined
  if (dir !== undefined && dir !== (await read($, sessionsDirAtom)) && (await read($, boundAtom)) === null) await update($, sessionsDirAtom, () => dir)
  if (res.ok && res.practices !== undefined) await update($, practicesAtom, () => res.practices as unknown as GemworksJson)
  // The coach's flows, read once the project's home is known (its own flows sit beside its sessions).
  $.clock.after(0, () => { void coachFlows(hostOf($)).catch(() => undefined); void loadGrowth(hostOf($)).catch(() => undefined); void restoreFromLog(hostOf($)) })
  // git and gh can take seconds: read the board the inbox is built from outside the start the first prompt waits on.
  // The board's request catches up on its own (a refresh, the stage it entered), so no refresh goes before it.
  $.clock.after(0, () => { void loadBoard(hostOf($)) })
}

/** Find Node (findNode) and keep it for the next start; the band says why when there is none. */
async function foundNode($: EngineInterface): Promise<boolean> {
  const found = await findNode($)
  if ('problem' in found) {
    await update($, problemAtom, () => found.problem)
    return false
  }
  await update($, nodeAtom, () => found.node)
  await $.store.set(STORE_NODE, found.node).catch(() => undefined)
  return true
}

/** The top of the checkout a directory is in, by git, asked once per directory; undefined when it is in none or git cannot say. */
const checkouts = new Map<string, string | undefined>()
async function checkoutOf($: EngineInterface, dir: string): Promise<string | undefined> {
  if (checkouts.has(dir)) return checkouts.get(dir)
  let top: string | undefined
  try {
    const r = await $.process.run(['git', '-C', dir, 'rev-parse', '--show-toplevel'], { timeoutMs: BRIDGE_TIMEOUT_MS })
    const line = r.stdout.trim()
    top = r.exitCode === 0 && line !== '' ? line : undefined
  } catch {
    top = undefined
  }
  checkouts.set(dir, top)
  return top
}

/** A path as compared: forward slashes, and a Windows drive's path in one case. */
function samePath(a: string, b: string): boolean {
  const norm = (p: string) => { const s = p.split('\\').join('/').replace(/\/+$/, ''); return /^[a-z]:\//i.test(s) ? s.toLowerCase() : s }
  return norm(a) === norm(b)
}

/**
 * The session moved to another checkout (a directory added or switched to, a
 * worktree entered): the root follows it, and what was read for the old one
 * is dropped and read again there. A directory in no checkout leaves the root.
 */
async function followCwd($: EngineInterface): Promise<void> {
  const cwd = await callCwd($)
  if (cwd === undefined) return
  const to = await checkoutOf($, cwd)
  if (to === undefined) return
  const root = await read($, rootAtom)
  // The root is the checkout's top, where .geml/ is: a session started in a subdirectory moves up to it too.
  if (root !== null && samePath(root, to)) return
  // The old checkout's counts are stored under it; the new one reads its own.
  try { await storeUsage(hostOf($)) } catch { /* kept for the session */ }
  await update($, rootAtom, () => to)
  await update($, usageBookAtom, () => null)
  await update($, usagePendingAtom, () => ({}) as GemworksJson)
  await update($, dismissedAtom, () => null)
  await loadStored(hostOf($))
  await update($, shellAtom, () => null)
  await update($, boardAtom, () => null)
  await update($, boardProblemAtom, () => null)
  await update($, problemAtom, () => null)
  await update($, todoAtom, () => null)
  await update($, deliveredAtom, () => null)
  await update($, lastFileAtom, () => null)
  await update($, passesAtom, () => [] as unknown as GemworksJson)
  await update($, workflowsAtom, () => null)
  await startBridge($)
}

/** After a start that got no shell (no Node, no answer), a tool call or a prompt starts again — at most once a minute. */
async function retryStart($: EngineInterface): Promise<void> {
  if ((await read($, rootAtom)) === null || (await read($, shellAtom)) !== null) return
  const last = await read($, startedAtAtom)
  const wait = (await read($, nodeAtom)) === null ? NODE_RETRY_MS : START_RETRY_MS
  if (last !== null && (await $.clock.now()) - last < wait) return
  await startBridge($)
}

/** Register one tool or command; a refusal is noted for the band, and the start goes on. */
/**
 * A failure that says the engine lacks a call (engine.ts): one the module needs is kept, and from then on the module lets
 * every call through and the band names what is gone; any other is only traced. Never throws.
 */
async function noteEngineGap($: EngineInterface, err: unknown): Promise<void> {
  try {
    const call = goneCallOf(err)
    if (call === null) return
    traceLine(hostOf($), `engine lacks ${call}: ${failureText(err)}`)
    if (!isNeeded(call)) return
    const gone = (await read($, engineGapAtom)) ?? []
    if (!gone.includes(call)) await update($, engineGapAtom, () => [...gone, call])
  } catch { /* nothing to note it with */ }
}

/** The band's line for an engine that lacks calls the module needs, in the person's words; null while it lacks none. */
async function engineGapLine($: EngineInterface, t: T): Promise<string | null> {
  const gone = (await read($, engineGapAtom)) ?? []
  return gone.length > 0 ? engineGapText(t, await read($, engineAtom), gone) : null
}

async function registerOne($: EngineInterface, name: string, make: () => Promise<unknown>): Promise<void> {
  try {
    await make()
  } catch (err) {
    await noteEngineGap($, err)
    const reason = reasonOf(err)
    await update($, setupAtom, (was) => `${was ?? 'gemworks：没有注册上'} ${name}（${reason}）`)
  }
}

// ---- the host's transcripts into the record, once (transcript.ts) --------------------------

/** Between files: how often a turn under way is looked at, how long at most one file waits for it, and the breath between two files. */
const BUSY_POLL_MS = 500
const BUSY_WAIT_MAX_MS = 5 * 60_000
const FILE_GAP_MS = 100

/**
 * The first start after the plugin is installed: every transcript of this
 * project's checkouts, this session's too, goes into the shared session record
 * (workflow or none: the record is the project's, as soon as the bridge names
 * its directory) and the work items' artifacts, one at a time in the
 * background, the band counting along; the store remembers it was done.
 * Nothing here holds anything up: a transcript that cannot be read is counted
 * and passed over.
 */
async function initBackfill($: EngineInterface): Promise<void> {
  const dir = await read($, sessionsDirAtom)
  if (dir === null) return
  const key = `init:${dir}`
  try { if ((await $.store.get(key)) === true) return } catch { return }
  const listed = await bridge($, { op: 'backfill-list' }, SLOW_TIMEOUT_MS).catch(() => undefined)
  if (listed === undefined || !listed.ok || listed.backfill === undefined || !('sessions' in listed.backfill)) return
  const sessions = listed.backfill.sessions
  const done = async () => { try { await $.store.set(key, true) } catch { /* done again at the next start */ } }
  // No transcript: nothing to say, nothing to do again.
  if (sessions.length === 0) { await done(); return }
  let own = ''
  try { own = await $.session.id() } catch { /* headless */ }
  const state: InitState = { state: 'running', done: 0, total: sessions.length, failed: 0 }
  await update($, initAtom, () => ({ ...state }))
  $.ui.invalidate('ui.render')
  for (const s of sessions) {
    // Between the person's turns only, and a breath between files: the reading never competes with a turn under way.
    for (let waited = 0; turnBusy && waited < BUSY_WAIT_MAX_MS; waited += BUSY_POLL_MS) await $.clock.sleep(BUSY_POLL_MS)
    await $.clock.sleep(FILE_GAP_MS)
    const mine = s.id === own
    const res = await bridge($, { op: 'backfill-one', file: s.file, ...(mine ? { own: true } : {}) }, SLOW_TIMEOUT_MS).catch(() => undefined)
    if (res === undefined || !res.ok) state.failed += 1
    else if (mine && res.backfill !== undefined && 'transcript' in res.backfill && res.backfill.transcript !== undefined) {
      try { await mergeOwnBackfill($, res.backfill.transcript) } catch { state.failed += 1 }
    }
    state.done += 1
    await update($, initAtom, () => ({ ...state }))
    $.ui.invalidate('ui.render')
  }
  await done()
  await update($, initAtom, () => ({ ...state, state: 'done' }))
  try { await loadProjectSessions(hostOf($)) } catch { /* read at the next prompt */ }
  await reloadBoardLater($)
  $.ui.invalidate('ui.render')
}

/** How recent a prompt must be to be left alone by a reconciliation: the host may not have written its row yet. */
const RECENT_MS = 2 * 60_000
/** How long the reconciliation waits before reading the transcript a second time: two reads that agree are a fact, a file that changed between them is not. */
const RECHECK_MS = 1_000

/**
 * The sessions tab and this session's log against the host's transcript on
 * disk: a prompt whose row the transcript no longer holds was removed or split
 * away (the split-session skill rewrites the file), so its line leaves the tab
 * and its turn's events leave the log — into the new session's log when the
 * turns were split there (`moveTo`). A prompt from the last two minutes, or
 * one without a row id, is left alone; without a transcript nothing changes.
 */
async function reconcileTurns($: EngineInterface, moveTo?: string): Promise<void> {
  let session: string
  try { session = await $.session.id() } catch { return }
  const was = await readPrompts(hostOf($))
  const now = Date.parse(await nowIso(hostOf($)))
  const settled = was.filter((p) => p.uuid !== undefined && now - Date.parse(p.at) >= RECENT_MS)
  if (settled.length === 0) return
  const res = await bridge($, { op: 'turn-ids', session }, SLOW_TIMEOUT_MS).catch(() => undefined)
  if (res === undefined || !res.ok || res.backfill === undefined || !('uuids' in res.backfill)) return
  // Read again a second later: a transcript being rewritten changes between the reads, and a changing file is no fact.
  await $.clock.sleep(RECHECK_MS)
  const again = await bridge($, { op: 'turn-ids', session }, SLOW_TIMEOUT_MS).catch(() => undefined)
  if (again === undefined || !again.ok || again.backfill === undefined || !('uuids' in again.backfill)) return
  if (JSON.stringify(again.backfill.uuids) !== JSON.stringify(res.backfill.uuids) || JSON.stringify(again.backfill.messages ?? []) !== JSON.stringify(res.backfill.messages ?? [])) return
  const held = new Set([...res.backfill.uuids, ...(res.backfill.messages ?? []).map((m) => m.uuid)])
  const gone = settled.filter((p) => !held.has(p.uuid as string))
  if (gone.length === 0) return
  const goneIds = new Set(gone.map((p) => p.id))
  await update($, promptsAtom, (w) => (((w as unknown) as PromptRecord[] | null) ?? []).filter((p) => !goneIds.has(p.id)) as unknown as GemworksJson)
  $.clock.after(0, () => { void storePrompts(hostOf($)) })
  // The log: the gone prompts' turns (the same words within half a minute), whole, out; into the new session's log when they were split there.
  const dir = await read($, sessionsDirAtom)
  if (dir !== null) {
    try {
      const events = parseLog(await ownLogText(hostOf($), dir, session))
      const turns = new Set<number>()
      for (const ev of events) if (ev.t === 'prompt' && gone.some((p) => p.text === ev.text && Math.abs(Date.parse(p.at) - Date.parse(ev.at)) < SAME_PROMPT_MS)) turns.add(ev.turn)
      if (turns.size > 0) {
        const kept = events.filter((e) => !('turn' in e) || !turns.has(e.turn))
        const moved = events.filter((e) => 'turn' in e && turns.has(e.turn))
        await $.fs.write(`${dir}/${logName(OWN_HOST, session)}`, formatLog(kept))
        if (moveTo !== undefined && moveTo !== '') {
          const head = events.find((e): e is Extract<SessionEvent, { t: 'session' }> => e.t === 'session')
          const path = `${dir}/${logName(OWN_HOST, moveTo)}`
          let there: SessionEvent[] = []
          try { there = parseLog(String(await $.fs.read(path))) } catch { there = [] }
          const from = nextTurn(there)
          const numbers = new Map([...turns].sort((a, b) => a - b).map((n, i) => [n, from + i]))
          const first = moved.find((e) => e.t === 'prompt')?.at ?? await nowIso(hostOf($))
          const opening: SessionEvent[] = there.some((e) => e.t === 'session') ? [] : [{ t: 'session', id: moveTo, host: OWN_HOST, at: first, ...(head?.branch !== undefined ? { branch: head.branch } : {}), ...(head?.checkout !== undefined ? { checkout: head.checkout } : {}) }]
          await $.fs.write(path, formatLog([...there, ...opening, ...moved.map((e): SessionEvent => ('turn' in e ? { ...e, turn: numbers.get(e.turn) as number } : e))]))
        }
      }
    } catch { /* the record stays as it was */ }
  }
  try { await loadProjectSessions(hostOf($)) } catch { /* read at the next prompt */ }
  await reloadBoardLater($)
}

/** What the split-session script printed last, when a command ran it: whether turns were removed, and the session they were split into. */
function splitSummary(done: unknown): { removed?: boolean; created?: { cliId: string } } | undefined {
  const d = done as { result?: unknown; text?: unknown } | undefined
  const r = d?.result as { stdout?: unknown } | undefined
  const out = typeof r?.stdout === 'string' ? r.stdout : typeof d?.text === 'string' ? d.text : ''
  const at = out.lastIndexOf('\n{')
  const text = at >= 0 ? out.slice(at + 1) : out.trimStart().startsWith('{') ? out : ''
  if (text === '') return undefined
  try {
    const v = JSON.parse(text) as { removed?: unknown; created?: { cliId?: unknown } }
    const created = typeof v.created?.cliId === 'string' ? v.created.cliId : undefined
    if (v.removed !== true && created === undefined) return undefined
    return { ...(v.removed === true ? { removed: true } : {}), ...(created !== undefined ? { created: { cliId: created } } : {}) }
  } catch { return undefined }
}

/** This session's turns before gemworks loaded: into its log before the ones recorded live, and onto the sessions tab, marked. */
async function mergeOwnBackfill($: EngineInterface, tr: Transcript): Promise<void> {
  if (tr.turns.length === 0) return
  const dir = await read($, sessionsDirAtom)
  if (dir === null) return
  const earlier = transcriptEvents(tr, OWN_HOST, { head: false })
  // The log, with its session line (appendOwn writes one when there is none), then the earlier turns put before its own.
  const events = await appendOwn(hostOf($), () => [])
  if (events.length > 0) await $.fs.write(`${dir}/${logName(OWN_HOST, await $.session.id())}`, formatLog(withEarlierTurns(events, earlier)))
  const was = await readPrompts(hostOf($))
  const there = (t: Transcript['turns'][number]): boolean => was.some((p) => p.text === t.text && Math.abs(Date.parse(p.at) - Date.parse(t.at)) < SAME_PROMPT_MS)
  const records: PromptRecord[] = tr.turns.filter((t) => !there(t)).map((t) => {
    const did = t.answer !== undefined ? answerGist(t.answer) : undefined
    return { id: `b-${t.uuid}`, at: t.at, text: t.text, uuid: t.uuid, ...(did !== undefined ? { did } : {}), tools: 0, refusals: 0, entered: [], signals: [], backfilled: true }
  })
  if (records.length === 0) return
  await update($, promptsAtom, (w) => [...records, ...(((w as unknown) as PromptRecord[] | null) ?? [])].slice(-PROMPTS_KEPT) as unknown as GemworksJson)
  $.clock.after(0, () => { void storePrompts(hostOf($)) })
}

// ---- how often each tool ran ------------------------------------------------------------

/** How many days of use the store keeps, and how many the tools tab counts. */
async function restorePrompts($: EngineInterface): Promise<void> {
  if ((await readPrompts(hostOf($))).length > 0) return
  try {
    const kept = await $.store.get(`prompts:${await $.session.id()}`)
    if (Array.isArray(kept) && kept.length > 0) await update($, promptsAtom, () => kept as unknown as GemworksJson)
  } catch { /* none kept */ }
}

/** Once the project's record is known: the prompts the store let go (it keeps the last few sessions' only) back from this session's log. */
async function noteUsage($: EngineInterface, tool: string, input: Record<string, unknown>): Promise<void> {
  try {
    const keys = usageKeys(tool, input)
    const day = dayKey(await nowIso(hostOf($)))
    await update($, usagePendingAtom, (was) => noteUse((((was as unknown) as UsageBook | null) ?? {}), day, keys) as unknown as GemworksJson)
  } catch { /* the count is a nicety */ }
}

/** These two days' counts, by key. */
async function pendingNow($: EngineInterface, t: T): Promise<InboxItem[]> {
  const shell = await readShell(hostOf($))
  const board = await readBoard(hostOf($))
  const item = shell?.status?.item
  return pendingList(await inboxOf(hostOf($), t), [...othersWaiting(board, item?.kind === 'item' ? item.id : undefined, t), ...(board !== null ? [...toolSuggestions(board, await usageDrawn(hostOf($)), await dismissedOf(hostOf($)), t), ...ciSuggestions(board, shell?.units ?? [], await dismissedOf(hostOf($)), t)] : [])])
}

/** Take a judged option: a way out (and how to take it back: the revision before), or a work item to come back to. Nothing is said: the person's prompt said it. */
async function judgeTurn($: EngineInterface, said: string, lastAnswer: string): Promise<void> {
  const t = await wordsNow(hostOf($))
  const options = judgeOptions(await pendingNow($, t))
  if (options.length === 0) { await update($, judgedAtom, () => null); return }
  const ask = judgeRequest(options, lastAnswer, said)
  const r = await $.model.complete({ model: 'haiku', system: ask.system, prompt: ask.prompt, maxTokens: 200, effort: 'low', timeoutMs: 20_000 })
  const found = r.isAnswered ? readJudgement(r.text, options) : undefined
  if (found === undefined) { await update($, judgedAtom, () => null); return }
  const undo = found.sure ? await takeOption(hostOf($), found.option) : undefined
  const judged: Judgement = { at: await nowIso(hostOf($)), said: promptLine(said, 60), option: found.option, ...(found.alternatives.length > 0 ? { alternatives: found.alternatives } : {}), sure: found.sure, why: found.why, taken: found.sure, ...(undo !== undefined ? { undo } : {}) }
  await update($, judgedAtom, () => judged as unknown as GemworksJson)
}

// ---- the inbox, the digest and the notifications -------------------------------

/** The inbox as it stands: the shell, the board's timeline, the questions nobody answered, the bridge's problem. */
async function notifyWaiting($: EngineInterface, asks: readonly Asked[]): Promise<void> {
  const s = await readSettings(hostOf($))
  if (!s.notify.inbox && !s.notify.confirm) return
  const [t, items, flows, session, seen] = await Promise.all([wordsNow(hostOf($)), workItems(hostOf($)), coachFlowsKept(hostOf($)), $.session.id().catch(() => ''), read($, notifiedWaitingAtom)])
  const w = waitingNotices(asks, items, flows, session, (seen as string[] | null) ?? [], t)
  await update($, notifiedWaitingAtom, () => w.keys)
  for (const text of [s.notify.inbox ? w.ask : undefined, s.notify.confirm ? w.confirm : undefined]) {
    if (text !== undefined) { try { await $.ui.notify(text, { title: 'Gemworks' }) } catch { /* no channel */ } }
  }
}

/** A refusal: one notification per reason every few minutes, when the settings say so. */
async function notifyRefusal($: EngineInterface, tool: string, reason: string): Promise<void> {
  if (!(await readSettings(hostOf($))).notify.refusal) return
  const short = shortReason(reason)
  const now = await $.clock.now()
  const notified = ((await read($, notifiedAtom)) as unknown as Record<string, string> | null) ?? {}
  const last = Date.parse(notified[short] ?? '')
  if (Number.isFinite(last) && now - last < REFUSAL_NOTIFY_MS) return
  await update($, notifiedAtom, () => ({ ...notified, [short]: new Date(now).toISOString() }) as unknown as GemworksJson)
  const t = await wordsNow(hostOf($))
  try { await $.ui.notify(t('拦下了 {0}：{1}', tool, short), { title: 'Gemworks' }) } catch { /* no channel */ }
}

/** A stage change, when the settings say so. */
async function notifyStage($: EngineInterface, res: Extract<BridgeResponse, { ok: true }>): Promise<void> {
  if (!(await readSettings(hostOf($))).notify.stage) return
  const item = res.shell.status?.item
  const t = await wordsNow(hostOf($))
  try { await $.ui.notify(t('{0} 进了 #{1}', item?.kind === 'item' ? item.id : 'Gemworks', (res.entered ?? []).join(' → ')), { title: 'Gemworks' }) } catch { /* no channel */ }
}

/** The last prompt's record changed by `fn`: what the turn after it did. */
async function notePrompt($: EngineInterface, fn: (p: PromptRecord) => PromptRecord): Promise<void> {
  await update($, promptsAtom, (was) => {
    const list = [...(((was as unknown) as PromptRecord[] | null) ?? [])]
    const last = list[list.length - 1]
    if (last === undefined) return was
    list[list.length - 1] = fn(last)
    return list as unknown as GemworksJson
  })
}

// ---- the actions -------------------------------------------------------------------

const VERB_FAILED = { result: 'gemworks failed; the line above the prompt says why' }

async function adoptPanes($: EngineInterface): Promise<void> {
  try {
    const up = await $.ui.panes()
    traceLine(hostOf($), `adopt: panes up ${JSON.stringify(up.map((p) => `${p.id}${p.isShown ? '*' : ''}`))}`)
    if (up.some((p) => p.id === BOARD_ID)) { await $.ui.close({ id: BOARD_ID }); const o = await $.ui.open({ id: BOARD_ID, title: PANE_TITLE }); traceLine(hostOf($), `adopt: board closed and opened, placed ${String(o.isPlaced)}`) }
    if (up.some((p) => p.id === DIALOG_ID)) { await update($, dialogAtom, () => null); await $.ui.close({ id: DIALOG_ID }) }
  } catch { /* no pane to adopt */ }
}

/** The bundled and the installed workflows, for the settings dialog. */
function pressFor($: EngineInterface, action: BoardAction): (e: { surface: string }) => void {
  return (e) => {
    traceLine(hostOf($), `press ${action.op}${'tab' in action ? ` ${String((action as { tab?: unknown }).tab)}` : ''}${'dialog' in action ? ` ${String((action as { dialog?: unknown }).dialog)}` : ''} on ${e.surface}`)
    // A transcript row moves only while the plugin answers the person's own input: 跳转 asks for the scroll first,
    // before anything is awaited, the prompt's row at the top of the window.
    if (action.op === 'locate' && action.uuid !== undefined && e.surface === 'terminal') {
      const moving = $.ui.scroll({ to: { requestId: action.uuid }, block: 'start' })
      void moving.then(async (r) => { if (r.deny !== undefined) $.ui.toast((await wordsNow(hostOf($)))('对话没有滚到那一处：{0}', r.deny)) }).catch(async (err: unknown) => $.ui.toast((await wordsNow(hostOf($)))('对话没有滚到那一处：{0}', reasonOf(err))))
      return
    }
    void act(hostOf($), action, e.surface).catch((err: unknown) => $.ui.toast(`gemworks：${reasonOf(err)}`))
  }
}

// ---- the drawings ---------------------------------------------------------------------

/** The elements, loosely typed: the pane is drawn on every surface, and only some have Input or Link. */
type Els = { Box: any; Text: any; Button: any; Link?: any; Input?: any; Select?: any; Svg?: any; Markdown?: any }

/** A link that opens `href`; its words and the address where the surface draws no links. */
function drawLink(els: Els, key: string, href: string, label: string): unknown {
  const { Link, Text } = els
  return Link !== undefined ? <Link key={key} href={href} label={label} /> : <Text key={key} dimColor>{label}: {href}</Text>
}

/** The surface's elements, with no Svg on the terminal: its table answers one, drawn as an empty box, where a character reads better. */
function elementsOf($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0]): Els {
  const els = $.ui.resolve(e) as unknown as Els
  return (e as { surface?: string }).surface === 'terminal' ? { ...els, Svg: undefined } : els
}

/** A card's icon: a line drawing where the surface draws pictures, its character in the icon's colour elsewhere. */
function drawIcon(els: Els, k: Icon): unknown {
  const { Svg, Text } = els
  return Svg !== undefined ? <Svg source={ICON_SVG[k]} alt={k} width={14} height={14} /> : <Text {...toneProps(ICON_TONE[k])}>{ICON_CHAR[k]}</Text>
}

/**
 * The blank label of a button laid over an icon: two ideographic spaces, the icon's width and the room around it. A
 * desktop draws the label as HTML, where a run of plain spaces collapses to nothing: the button shrank to its padding
 * at the box's left edge, in front of the icon, and a press on the icon itself missed.
 */
const HIT = '　　'

/** A blank label as wide as `cells` columns, in ideographic spaces (two columns each), which HTML does not collapse. */
function blankOf(cells: number): string {
  return '　'.repeat(Math.max(1, Math.ceil(cells / 2)))
}

/** A glyph where the surface draws pictures; nothing elsewhere, where the words beside it say what it would. */
function drawGlyph(els: Els, g: Glyph, tone: Tone | 'active' = 'dim', size = 15): unknown {
  const { Svg } = els
  return Svg !== undefined ? <Svg source={glyphSvg(g, tone)} alt={g} width={size} height={size} /> : null
}

/** The columns a picture of `size` pixels takes, as the blank box that keeps its place in the flow: a column is about 9 px. */
function glyphCells(size: number): number {
  return Math.max(1, Math.ceil(size / 9))
}

/**
 * An icon that is a press by itself (the dialogs): a Button holds only words, so a blank one is laid over the icon,
 * named by the label; the label shows under the pointer. Where the surface draws no pictures, the label as a button.
 */
function iconButton($: EngineInterface, els: Els, b: Pressable, g: Glyph, o: { tone?: Tone | 'active'; from?: 'left' | 'right'; size?: number; lines?: number; tip?: false; card?: unknown; pad?: { left?: number; right?: number } } = {}): unknown {
  const { Box, Button, Text, Svg } = els
  if (Svg === undefined) return <Button key={b.key} plain dimColor label={b.label} onPress={pressFor($, b.action)} />
  const edge = o.from === 'left' ? { left: 0 } : { right: 0 }
  // The rows the icon stands in (a row of two lines stretches it): each takes the press.
  const lines = Math.max(1, o.lines ?? 1)
  const size = o.size ?? 18
  return (
    <Box key={`${b.key}-icon`} flexShrink={0} alignItems="center" paddingLeft={o.pad?.left ?? 1} paddingRight={o.pad?.right ?? 1}>
      {/* The picture out of the flow, under the press, and a blank box of about its size in its place: a picture in the
          flow of a box that holds a press walks the desktop's pane (19.9903) back up a row at each drawing once the pane
          holds the keys, until the press is in view again (found with a test pane, 2026-12-14). */}
      <Box width={glyphCells(size)} height={1} />
      <Box position="absolute" top={0} left={0} right={0} bottom={0} justifyContent="center" alignItems="center">
        {drawGlyph(els, g, o.tone ?? 'dim', size)}
      </Box>
      {/* Its name under the pointer, below the box, so it never lies over the press; `tip: false` shows none (the 整理 box). */}
      {o.tip !== false && (
        <Box position="absolute" top={lines} {...edge} width={cellWidth(b.label) + 2} paddingX={1} display="none" hover={{ display: 'flex' }} backgroundColor="inverseText">
          <Text wrap="truncate-end">{b.label}</Text>
        </Box>
      )}
      {/* A card of its own in place of the tip: inside this keyed box, the scope the pointer on the icon lights (a card
          beside it, under an outer keyed box, never showed: the inner key scopes the hover). */}
      {o.card ?? null}
      {/* The press over the box: one blank button centred in it, painted last — the one layout the desktop takes a press
          through (a column of buttons under overflow hidden took none: every icon of the board went dead, 0.2.43–0.2.47). */}
      <Box position="absolute" top={0} left={0} right={0} bottom={0} justifyContent="center" alignItems="center">
        <Button key={b.key} plain label={HIT} onPress={pressFor($, b.action)} />
      </Box>
    </Box>
  )
}

/** The prototype's greys, with alpha so they read on a light and a dark ground: a rule, a heading, a band behind a row. */
const RULE = '#8a898666'
const HEADING = '#8a8986'
/** A work item's step as a cell: met, the one it stands at (bold), not reached (dim), passed unmet (a warning). */
const CELL_MARK = { met: '✓', here: '●', ahead: '○', skipped: '⚠' } as const
const CELL_TONE = { met: {}, here: { weight: 'semibold' as const }, ahead: { dimColor: true as const }, skipped: toneProps('warning') } as const
/** A rule one CSS pixel high in the grey at 22%: wider than any slot, so drawn with no width it spans the slot it is in. */
const RULE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="1" viewBox="0 0 4000 1" preserveAspectRatio="none"><rect width="4000" height="1" fill="#8a8986" fill-opacity="0.22"/></svg>'
function hairline(els: Els, key: string): unknown {
  const { Box, Svg } = els
  return Svg !== undefined ? <Box key={key} paddingY="xs"><Svg source={RULE_SVG} alt="—" height={1} /></Box> : null
}

/** The board's header: the mark, the name, the version; the dialogs; the work item, its stage and flow, and its hold. */
const QUESTION_ROWS = Number.POSITIVE_INFINITY
/** The fewest cells the band's one thing keeps on its row before what grew (新学到, 提议) gives way. */
const ROOM_MIN = 16

/** How long a part of the board may take to read before it says so: a read that never answers costs a part, never the pane. */
function drawHeader($: EngineInterface, els: Els, head: Header | undefined, t: T, columns: number): unknown {
  const { Box, Text, Button } = els
  return (
    <Box key="header" flexDirection="column">
      {head !== undefined && (
        <Box gap={1} alignItems="center">
          {els.Svg !== undefined ? <els.Svg source={LOCKUP_SVG} alt="Gemworks" width={HEADER_LOCKUP.width} height={HEADER_LOCKUP.height} /> : <Text {...toneProps(MARK.tone)}>{MARK.text}</Text>}
          {els.Svg === undefined && <Text weight="semibold">Gemworks</Text>}
          {head.version !== '' && (els.Svg !== undefined
            ? <Box key="version" borderStyle="round" borderColor={RULE} paddingX={1}><Text dimColor>{head.version}</Text></Box>
            : <Text dimColor>{head.version}</Text>)}
          {head.synced !== undefined && <Text key="synced" color="warning">{t('已同步 {0}', head.synced)}</Text>}
          <Box flexGrow={1} />
          <Box key="dialogs" gap={els.Svg !== undefined ? 2 : 1} alignItems="center">
            {head.dialogs.map((d) => iconButton($, els, d, d.key.replace(/^dialog-/, '') as Glyph))}
          </Box>
        </Box>
      )}
      {head !== undefined && hairline(els, 'rule-top')}
      {head?.name !== undefined && (els.Svg !== undefined
        ? (
          <Box key="item-row" gap={1} alignItems="center" backgroundColor={SHADE} paddingX={1}>
            <Text weight="semibold">{head.name}</Text>
            {head.stage !== undefined && <Text weight="semibold" color="inverseText" backgroundColor="text">{` ${head.stage} `}</Text>}
            {head.flow !== undefined && <Text dimColor>{head.flow}</Text>}
            <Box flexGrow={1} />
          </Box>
        )
        : (
          <Box gap={1}>
            <Text weight="semibold">{head.name}</Text>
            {head.stage !== undefined && <Text {...toneProps('brand')} weight="semibold">{head.stage}</Text>}
            {head.flow !== undefined && <Text dimColor>{head.flow}</Text>}
            <Box flexGrow={1} />
          </Box>
        ))}
      {head?.reason !== undefined && <Text dimColor>{head.reason}</Text>}
    </Box>
  )
}

/** What the band says and offers: its line, the presses after it, the question it asks, and what grew. */
export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    resetHeld()
    settingsStale(true)
    // The root is the checkout's top, where .geml/ is: a session started (or reloaded) in a subdirectory moves up to it.
    const top = await checkoutOf($, e.cwd).catch(() => undefined)
    await update($, rootAtom, () => top ?? e.cwd)
    await update($, setupAtom, () => null)
    await loadStored(hostOf($))
    await restorePrompts($)
    await continueFrom($)
    for (const t of FLOW_TOOLS) {
      await registerOne($, t.name, () => $.tool.register({ name: t.name, description: t.description, inputSchema: t.inputSchema, isDeferred: false }))
    }
    await registerOne($, NOTE_TOOL.name, () => $.tool.register({ name: NOTE_TOOL.name, description: NOTE_TOOL.description, inputSchema: NOTE_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, ARTIFACT_TOOL.name, () => $.tool.register({ name: ARTIFACT_TOOL.name, description: ARTIFACT_TOOL.description, inputSchema: ARTIFACT_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, ASK_TOOL.name, () => $.tool.register({ name: ASK_TOOL.name, description: ASK_TOOL.description, inputSchema: ASK_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, WORK_TOOL.name, () => $.tool.register({ name: WORK_TOOL.name, description: WORK_TOOL.description, inputSchema: WORK_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, BRIEF_TOOL.name, () => $.tool.register({ name: BRIEF_TOOL.name, description: BRIEF_TOOL.description, inputSchema: BRIEF_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, FINDINGS_TOOL.name, () => $.tool.register({ name: FINDINGS_TOOL.name, description: FINDINGS_TOOL.description, inputSchema: FINDINGS_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, PRACTICE_TOOL.name, () => $.tool.register({ name: PRACTICE_TOOL.name, description: PRACTICE_TOOL.description, inputSchema: PRACTICE_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, PROPOSE_TOOL.name, () => $.tool.register({ name: PROPOSE_TOOL.name, description: PROPOSE_TOOL.description, inputSchema: PROPOSE_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, RULE_TOOL.name, () => $.tool.register({ name: RULE_TOOL.name, description: RULE_TOOL.description, inputSchema: RULE_TOOL.inputSchema as unknown as Record<string, unknown>, isDeferred: false }))
    await registerOne($, '/gemworks', () => $.command.register({ name: 'gemworks', description: 'Gemworks：当前阶段、看板、暂停与继续、切换或添加流程', argumentHint: COMMAND_HINT }))
    // The settings, from the store; the host's language; the plugin's version.
    try {
      const stored = await $.store.get(STORE_SETTINGS)
      await update($, settingsAtom, () => settingsFrom(stored) as unknown as GemworksJson)
    } catch { await update($, settingsAtom, () => DEFAULT_SETTINGS as unknown as GemworksJson) }
    try { const lang = await $.env.get('LANG'); if (lang !== undefined) await update($, localeAtom, () => lang) } catch { /* no env */ }
    try {
      const manifest = JSON.parse(String(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`))) as { version?: unknown }
      if (typeof manifest.version === 'string') { const v = manifest.version; await update($, versionAtom, () => v); traceLine(hostOf($), `loaded ${v} in ${e.cwd}`) }
    } catch { /* no manifest */ }
    // The engine's version, for the about dialog and the trace. A call it lacks is found where it fails (noteEngineGap).
    let engine: string | null = null
    // Called, never read as a value: the engine refuses a module that reads $.noun.event; one from before version() throws.
    try { engine = engineVersionOf(await $.session.version()) } catch { /* an engine from before version() */ }
    await update($, engineAtom, () => engine)
    traceLine(hostOf($), `engine ${engine ?? 'unknown'}`)
    $.clock.after(0, () => { void probeCompose($) })
    await adoptPanes($)
    await startBridge($)
    $.clock.after(0, () => { void initBackfill($).then(() => reconcileTurns($)).catch(() => undefined) })
    // A load is a reload: nothing is due. The repository's facts now and every two minutes; the band every minute, so a
    // person away from the keyboard comes back to the steps still waiting on them without having to type first.
    await update($, reloadAtom, () => false)
    await update($, queuedAtom, () => [])
    await update($, goneOnAtom, () => [])
    await update($, doingAtom, () => null)
    $.clock.after(0, () => { void loadFacts(hostOf($)) })
    // The ledger, behind the start: the practice reminders beside the first prompt carry its counts.
    $.clock.after(0, () => { void loadCorrections(hostOf($)).catch(() => undefined) })
    $.clock.every(120_000, () => { void loadFacts(hostOf($)) })
    $.clock.every(60_000, () => {
      $.ui.invalidate('ui.render')
      void loadProjectSessions(hostOf($))
      // The flow tab's ledger, while it is the tab shown: other sessions label into it too.
      void read($, tabAtom).then((tab) => (tab === 'flow' ? loadCorrections(hostOf($)) : undefined)).catch(() => undefined)
    })
    return next(e)
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // The clients driving the session (the desktop app, a phone over Remote Control): kept for the environment line.
  on('session.attach', async ($, e, next) => {
    const done = await next(e)
    try {
      await update($, clientsAtom, (was) => [...(((was as unknown) as AttachedClient[] | null) ?? []).filter((c) => c.clientId !== e.clientId), { clientId: e.clientId, surface: e.surface }] as unknown as GemworksJson)
      $.ui.invalidate('ui.render')
    } catch { /* the roster stays */ }
    return done
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })
  on('session.detach', async ($, e, next) => {
    const done = await next(e)
    try {
      await update($, clientsAtom, (was) => (((was as unknown) as AttachedClient[] | null) ?? []).filter((c) => c.clientId !== e.clientId) as unknown as GemworksJson)
      $.ui.invalidate('ui.render')
    } catch { /* the roster stays */ }
    return done
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // A /clear ends the conversation the model read the stage and the standing instructions in: the next prompt delivers them again. What ran is stored.
  on('session.end', async ($, e, next) => {
    await update($, deliveredAtom, () => null)
    try { await update($, toldAtom, () => false) } catch { /* said again at the next */ }
    try { await storeUsage(hostOf($)) } catch { /* kept for the session */ }
    await noteBoard($)
    return next(e)
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // A compaction may fold the first prompt's standing instructions away: the main loop's next prompt carries them again, where the system prompt
  // does not. A summary computed ahead of time (`precompute`) replaces nothing yet.
  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId === undefined && e.trigger !== 'precompute' && !('skip' in done)) { try { await update($, toldAtom, () => false) } catch { /* said again after the next /clear */ } }
    return done
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // Every tool call. A broken gemworks never blocks one: where next already ran, next(e) replays its result.
  on('tool.call', async ($, e, next) => {
    // An engine without a call the module needs: every call goes through, and the band says why.
    if (((await read($, engineGapAtom)) ?? []).length > 0) return next(e)
    const tool = String(e.tool)
    // What the turn did, for its end: a call that writes, runs, publishes or asks the person something.
    if (e.agentId === undefined && (CLAUDE_CODE_TOOLS.write.includes(tool) || CLAUDE_CODE_TOOLS.run.includes(tool) || tool === 'Artifact' || tool === `mcp__gemworks__${ASK_TOOL.name}`)) turnActed = true
    // How often each tool is used: every call is noted under its day as it starts, by the key the dictionary would give it, gemworks's own too.
    await noteUsage($, tool, toolArgs(e as unknown as Record<string, unknown>))
    if (isOwnTool(tool) || tool === `mcp__gemworks__${NOTE_TOOL.name}` || tool === `mcp__gemworks__${ARTIFACT_TOOL.name}` || tool === `mcp__gemworks__${ASK_TOOL.name}` || tool === `mcp__gemworks__${WORK_TOOL.name}` || tool === `mcp__gemworks__${BRIEF_TOOL.name}` || tool === `mcp__gemworks__${FINDINGS_TOOL.name}` || tool === `mcp__gemworks__${PRACTICE_TOOL.name}` || tool === `mcp__gemworks__${PROPOSE_TOOL.name}` || tool === `mcp__gemworks__${RULE_TOOL.name}`) return next(e)
    // A rule the person made holds a call while the step it requires is unmet; an outward action not let through is asked
    // about (outwardHold); a check that fails lets the call through.
    try {
      const args = toolArgs(e as unknown as Record<string, unknown>)
      const held = (await ruleHold($, tool, args)) ?? (await outwardHold($, tool, args))
      if (held !== undefined) return { deny: `gemworks: ${held}` }
    } catch { /* never in the way on its own failure */ }
    await retryStart($)
    if (e.agentId === undefined) await notePrompt($, (p) => ({ ...p, tools: p.tools + 1 }))
    const input = toolArgs(e as unknown as Record<string, unknown>)
    const call = { tool, input }
    const policy = (await readShell(hostOf($)))?.policy ?? null
    const root = await read($, rootAtom)
    // Where the call starts, read before it runs: a `cd` in its own command line has not moved the loop yet.
    const cwd = policy !== null ? await callCwd($) : undefined
    const elsewhere = cwd !== undefined && root !== null && (await actsElsewhere($, call, cwd, root))
    // An engine that cannot say where the call starts: at the root, as the session did.
    const from = cwd ?? root ?? ''
    const passes = await readPasses($)
    let consulted = false
    let decision = beforeDecision(policy, call, elsewhere, passes)
    // A question about the preferred tool is asked here, once a session for a row; the answer goes through the bridge into the dictionary, and the CLI then judges and records.
    const passed = ((await read($, preferPassedAtom)) as unknown as string[] | null) ?? []
    if (decision.kind === 'prefer' && passed.includes(decision.key)) decision = { kind: 'pass' }
    if (decision.kind === 'prefer') {
      const asked = decision
      const answered = await askPerson($, asked)
      if (answered.kind === 'pass') await update($, preferPassedAtom, (was) => [...new Set([...((((was as unknown) as string[] | null) ?? [])), asked.key])] as unknown as GemworksJson)
      if (answered.kind === 'deny') return { deny: `gemworks: ${answered.reason}` }
      if (answered.kind === 'learn') {
        await bridge($, { op: 'learn', lessons: answered.lessons, tool, input: bridgeInput(input), cwd: from })
        decision = { kind: 'consult' }
      } else decision = { kind: 'pass' }
    }
    if (decision.kind === 'consult') {
      const waived = decision.waived
      const before = { op: 'before' as const, tool, callId: e.tool_use_id, input: bridgeInput(input), cwd: from, ...(waived !== undefined ? { waived } : {}) }
      const res = await bridge($, before)
      if (res !== undefined && res.ok && res.refusal !== undefined) {
        if (e.agentId === undefined) await notePrompt($, (p) => ({ ...p, refusals: p.refusals + 1 }))
        await notifyRefusal($, tool, res.refusal)
        return { deny: `gemworks: ${res.refusal}` }
      }
      // The waiver was spent on this call.
      if (waived !== undefined && res !== undefined && res.ok) await update($, passesAtom, (was) => ((((was as unknown) as string[] | null) ?? []).filter((k) => !waived.includes(k))) as unknown as GemworksJson)
      consulted = res !== undefined && res.ok && res.recorded === true
    }
    // A tool with default parameters in the dictionary: the ones the model left out are filled in.
    const fill = paramsToFill(policy, call)
    const ran = await next(fill === undefined ? e : { ...e, ...fill })
    if (ran.deny !== undefined) return ran
    // A page the Artifact tool published is one of the work item's artifacts: recorded once the call is answered.
    // A visual drawn inline is kept as a page: it has no file or link of its own.
    if (isVisualTool(tool) && ran.isError !== true) $.clock.after(0, () => { void keepVisual($, input).catch(() => undefined) })
    if (tool === 'Artifact' && ran.isError !== true) { const said = ran.text ?? (typeof ran.result === 'string' ? ran.result : undefined); $.clock.after(0, () => { void publishedArtifact($, said, input).catch(() => undefined) }) }
    // An online document the call wrote (a Lark doc, a Google sheet): one of the work item's artifacts at the turn's end, one version a turn.
    if (ran.isError !== true) noteOnlineDocs($, tool, input, ran.text ?? (typeof ran.result === 'string' ? ran.result : ''))
    const wrotePath = touchedPath(tool, input, root ?? '')
    // A file written in another checkout is that checkout's work item, never the session's current one.
    if (!elsewhere && wrotePath !== undefined && matchesUnit(policy, wrotePath, (await readShell(hostOf($)))?.units ?? [])) await update($, lastFileAtom, () => wrotePath)
    if (wrotePath !== undefined && ran.isError !== true) { const path = wrotePath; $.clock.after(0, () => { void sessionsOnFile($, path) }) }
    // A file made for a person in the project: versioned at the turn's end, when no workflow journal names it.
    if (!elsewhere && wrotePath !== undefined && ran.isError !== true && isMadeForPeople(wrotePath)) { const path = wrotePath; $.clock.after(0, () => { void update($, madeHereAtom, (was) => [...new Set([...(was ?? []), path])]).catch(() => undefined) }) }
    // A page, a picture, a draft made for the person outside the project (a scratchpad): one of the work item's artifacts at the turn's end.
    const outside = wrotePath === undefined && ran.isError !== true && CLAUDE_CODE_TOOLS.write.includes(tool) ? writtenPath(tool, input) : undefined
    if (outside !== undefined && isMadeForPeople(outside)) $.clock.after(0, () => { void update($, madeElsewhereAtom, (was) => [...new Set([...(was ?? []), outside])]).catch(() => undefined) })
    // A file handed to git commit as its message was a draft for the commit, not for the person: no artifact, and out again if recorded before.
    const command = CLAUDE_CODE_TOOLS.run.includes(tool) && typeof input['command'] === 'string' ? input['command'] as string : undefined
    const drafts = command !== undefined && /\bcommit\b/.test(command) ? commitMessageFiles(command) : []
    if (drafts.length > 0) {
      const cwd = await $.session.cwd().catch(() => root ?? '')
      // On Windows a Git Bash path names its drive as a folder (/c/Users/…): the file the write tools named C:\Users\….
      const windows = /^[A-Za-z]:[\\/]/.test(cwd)
      const drive = (f: string): string => (windows ? f.replace(/^\/([A-Za-z])(?=\/)/, (_, d: string) => `${d.toUpperCase()}:`) : f)
      const named = drafts.map(drive).map((f) => (/^(\/|[A-Za-z]:[\\/])/.test(f) ? f : `${cwd}/${f}`))
      const same = (a: string, b: string): boolean => a.split('\\').join('/').toLowerCase() === b.split('\\').join('/').toLowerCase()
      $.clock.after(0, () => {
        void (async () => {
          await update($, madeElsewhereAtom, (was) => (was ?? []).filter((p) => !named.some((n) => same(n, p))))
          await update($, notMadeAtom, (was) => [...new Set([...(was ?? []), ...named])])
        })().catch(() => undefined)
      })
    }
    const exitCode = CLAUDE_CODE_TOOLS.run.includes(tool) ? bashExitCode(ran) : undefined
    if (command !== undefined && typeof exitCode === 'number') {
      const run = { command: command.slice(0, 400), exit: exitCode }
      $.clock.after(0, () => {
        void (async () => {
          const at = await nowIso(hostOf($))
          await update($, runsAtom, (was) => [...(((was as unknown) as SeenRun[] | null) ?? []), { ...run, at }].slice(-RUNS_KEPT) as unknown as GemworksJson)
        })().catch(() => undefined)
      })
    }
    const outcome = {
      isError: ran.isError === true,
      gitOperation: hasGitOperation(ran),
      ...(exitCode !== undefined ? { exitCode } : {}),
      ...(wrotePath !== undefined ? { wrotePath } : {}),
    }
    if (!afterNeeded(policy, call, { ...outcome, consulted }, elsewhere)) return ran
    const delivered = await deliveredFor($, e.agentId)
    const before = (await readShell(hostOf($)))?.status?.vars ?? {}
    const agentId = e.agentId
    const settled = async (res: BridgeResponse | undefined): Promise<void> => {
      if (res === undefined || !res.ok || agentId !== undefined) return
      const after = res.shell.status?.vars ?? {}
      const signals = Object.keys(after).filter((k) => after[k] === true && before[k] !== true)
      const entered = res.entered ?? []
      if (signals.length > 0 || entered.length > 0) await notePrompt($, (p) => ({ ...p, signals: [...p.signals, ...signals], entered: [...p.entered, ...entered] }))
    }
    // The call's result does not wait on gemworks: AFTER_WAIT_MS at most. The evidence is recorded meanwhile; a stage it
    // moved reaches the model with the next prompt, as a stage moved between prompts does.
    const pending = bridge($, { op: 'after', tool, callId: e.tool_use_id, input: bridgeInput(input), ...outcome, cwd: from, ...(delivered !== null ? { delivered } : {}) })
    const res = await Promise.race([pending, $.clock.sleep(AFTER_WAIT_MS).then((): typeof LATE => LATE)])
    if (res === LATE) {
      void pending.then(settled).catch(() => undefined)
      return ran
    }
    await settled(res)
    return withStage($, ran, res, e.agentId)
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // The three tools. Each hook is a function literal: the engine reads hooks statically and refuses one that is a call's result.
  on('tool.call', { tool: 'mcp__gemworks__status' }, ($, e) => serveVerb($, 'status', e)).catch(() => VERB_FAILED)
  on('tool.call', { tool: 'mcp__gemworks__move' }, ($, e) => serveVerb($, 'move', e)).catch(() => VERB_FAILED)
  on('tool.call', { tool: 'mcp__gemworks__set' }, ($, e) => serveVerb($, 'set', e)).catch(() => VERB_FAILED)
  on('tool.call', { tool: 'mcp__gemworks__note' }, ($, e) => noteDecisions($, e)).catch(() => ({ result: 'gemworks could not record that' }))
  on('tool.call', { tool: 'mcp__gemworks__artifact' }, ($, e) => recordArtifact($, e)).catch(() => ({ result: 'gemworks could not record that' }))
  on('tool.call', { tool: 'mcp__gemworks__ask' }, ($, e) => registerAsk($, e)).catch(() => ({ result: 'gemworks could not register that' }))
  on('tool.call', { tool: 'mcp__gemworks__work' }, ($, e) => recordWork($, e)).catch(() => ({ result: 'gemworks could not record that' }))
  on('tool.call', { tool: 'mcp__gemworks__brief' }, ($, e) => serveBrief($, e)).catch(() => ({ result: 'gemworks could not put that brief together' }))
  on('tool.call', { tool: 'mcp__gemworks__findings' }, ($, e) => recordFindings($, e)).catch(() => ({ result: 'gemworks could not record that' }))
  on('tool.call', { tool: 'mcp__gemworks__practice' }, ($, e) => recordPractices($, e)).catch(() => ({ result: 'gemworks could not record that' }))
  on('tool.call', { tool: 'mcp__gemworks__propose' }, ($, e) => recordProposals($, e)).catch(() => ({ result: 'gemworks could not record that' }))
  on('tool.call', { tool: 'mcp__gemworks__rule' }, ($, e) => recordRule($, e)).catch(() => ({ result: 'gemworks could not record that' }))

  // The model is told about the project's other sessions and the ask tool in the system prompt, where this event reaches gemworks (see prefaceFor).
  on('prompt.compose', async ($, e, next) => {
    const done = await next(e)
    try { await update($, composedAtom, () => true) } catch { /* the next prompt may say it once more */ }
    const flows = await coachFlows(hostOf($)).catch(() => [] as CoachFlow[])
    return { ...done, sections: [...done.sections, { id: 'gemworks:sessions', text: SESSIONS_PROMPT, scope: 'session' as const }, { id: 'gemworks:ask', text: ASK_PROMPT, scope: 'session' as const }, ...(flows.length > 0 ? [{ id: 'gemworks:work', text: workPrompt(flows), scope: 'session' as const }, { id: 'gemworks:practice', text: PRACTICE_PROMPT, scope: 'session' as const }, { id: 'gemworks:growth', text: GROWTH_PROMPT, scope: 'session' as const }] : [])] }
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // A turn that changed things and reported no work item goes back once to report it; the next stop ends it whatever it did.
  // Nothing to record into (no project read yet, no flows) asks nothing.
  on('classic.Stop', async ($, e, next) => {
    if (turnActed && !turnReported && e.stop_hook_active !== true && (await read($, sessionsDirAtom)) !== null && (await coachFlowsKept(hostOf($))).length > 0) {
      turnReported = true
      return { block: WORK_REMINDER }
    }
    return next(e)
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // A main-loop turn's end: the first sentence of its answer goes on its prompt's row, as what the turn did.
  // The critique's subagents: kept as they start, their cost recorded as their runs end (the critique section).
  on('agent.spawn', async ($, e, next) => {
    const r = await next(e)
    try { await critiqueSpawned($, e.description, r.agentId) } catch { /* its cost goes uncounted */ }
    return r
  }).catch(($, e, next) => next(e))
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId !== undefined) try { await critiqueSpent($, e.agentId, e.usage) } catch { /* its cost goes uncounted */ }
    if (e.agentId === undefined) {
      setTurnBusy(false)
      try { await setQueued(hostOf($), (q) => q.filter((x) => !x.entered)) } catch { /* shown till the next */ }
      try { if ((await goneOnKept(hostOf($))).length > 0) await update($, goneOnAtom, (was) => goneOnAfterTurn(((was as unknown) as GoneOn[] | null) ?? []) as unknown as GemworksJson) } catch { /* shown till the next */ }
      try { if ((await doingKept(hostOf($))) !== null) await update($, doingAtom, () => null) } catch { /* shown till the next */ }
      $.clock.after(0, () => { void storePrompts(hostOf($)) })
      $.clock.after(0, () => { void noteBoard($) })
      if (!e.isAborted) { const answer = e.answer; $.clock.after(0, () => { void sessionsOnAnswer($, answer) }) }
      $.clock.after(0, () => { void artifactsOnTurn($).catch(() => undefined) })
      $.clock.after(0, () => { void loadMemory(hostOf($)) })
      try { await storeUsage(hostOf($)) } catch { /* kept for the next turn */ }
      try {
        const did = answerGist(e.answer)
        if (did !== undefined) await notePrompt($, (p) => (p.did === undefined ? { ...p, did } : p))
      } catch { /* the row stays without it */ }
      if (!e.isAborted) {
        try {
          const [was, at, registered, left] = await Promise.all([readAttention(hostOf($)), $.clock.now(), read($, askedAtom), read($, leftAsksAtom)])
          // The state the turn leaves: this reply's own questions first, then those still open from before (attention.ts).
          // A question the person answered while this turn ran is not asked again: the answer waits in the queue, unseen by it.
          const done = ((await read($, answeredAtom)) as string[] | null) ?? []
          const item = turnItem(await workItems(hostOf($)), await $.session.id().catch(() => ''))?.id
          const asks = asksAfterTurn(((registered as unknown) as Asked[] | null) ?? [], ((left as unknown) as Asked[] | null) ?? [], done, item)
          await update($, askedAtom, () => [] as unknown as GemworksJson)
          await update($, leftAsksAtom, () => [] as Asked[])
          await update($, answeredAtom, () => [] as string[])
          const kept: Attention = { reply: e.answer, replyAt: at, memory: was?.memory ?? NO_MEMORY, consumed: false, ...(asks.length > 0 ? { asks } : {}) }
          await update($, attentionAtom, () => kept as unknown as GemworksJson)
          $.clock.after(0, () => { void notifyWaiting($, asks).catch(() => undefined) })
          const facts = await read($, factsAtom)
          await update($, factsAtReplyAtom, () => facts)
          $.clock.after(0, () => { void loadFacts(hostOf($)) })
        } catch { /* the band keeps the last reply */ }
      }
    }
    return done
  })

  // The person's prompt is recorded for the sessions tab; the stage changed between prompts (a person moved it, session start caught up git): the model hears of it now.
  on('prompt.submit', async ($, e, next) => {
    // A setting turned in another session counts from this prompt on.
    settingsStale()
    // So does a rule made, let hold or taken out on another session's board: read behind the prompt, kept for its calls.
    $.clock.after(0, () => { void rulesFresh(hostOf($)).catch(() => undefined) })
    // Where it came from: this machine's prompt box, or Remote Control (a plugin's own prompt keeps the last).
    const person = fromPerson(e.origin as { kind: string; asUser?: boolean })
    // A brief's mark in the prompt, whoever sent it (the person, or the session that started this one): the record follows the work item.
    if (e.origin.kind !== 'plugin' || person) { try { await bindFromPrompt($, e.text) } catch { /* the session stays where it was */ } }
    const behind = turnBusy
    setTurnBusy(true)
    turnActed = false
    turnReported = false
    try { if (((await read($, initAtom)) as unknown as InitState | null)?.state === 'done') await update($, initAtom, () => null) } catch { /* stays */ }
    if (person && e.origin.kind !== 'plugin') { try { await update($, originAtom, () => e.origin.kind) } catch { /* unknown */ } }
    // The person's own turn takes up this session's work item: 我在做 in place of its 好，做吧 until the turn ends.
    if (person) {
      try {
        const i = turnItem(await workItems(hostOf($)), await $.session.id().catch(() => ''))
        await update($, doingAtom, () => (i !== undefined ? { id: i.id, next: i.next, at: i.at } : null))
      } catch { /* the button stays */ }
    }
    // The first prompt of a conversation carries the standing instructions, where the system prompt did not.
    // The record and the log keep the words the person typed, not the reminders the host put before them.
    const heard = promptShown(e.text)
    // A press's words sent as they stood in the box (pressSay): what they settle is what they name, with no reading of the
    // rest, and what the press decided goes into the record under this prompt.
    let press: { text: string; decisions: string[] } | undefined
    if (person) { try { press = await pressSent(hostOf($), heard, behind) } catch { /* taken for typed */ } }
    const news = [...(await prefaceFor($)), ...(person ? [...(await attentionOnPrompt(hostOf($), e.text, press === undefined)), ...(await sessionsOnPrompt($, heard).catch(() => [] as string[]))] : [])]
    if (press !== undefined && press.decisions.length > 0) { try { await pressDecided($, heard, press.decisions) } catch { /* its decisions go unrecorded */ } }
    // The work items on the way, by id, so the turn's report updates them rather than reporting them anew.
    try { news.push(...workContext(await workItems(hostOf($)), await coachFlows(hostOf($)))) } catch { /* the model reports them anew */ }
    // A project's own flow still showing step names gemworks has since changed: the model is asked once a session to draft new ones.
    try {
      const told = ((await read($, renameToldAtom)) as string[] | null) ?? []
      const flows = await coachFlows(hostOf($))
      if (renameContext(flows, [], told).flows.length > 0) {
        await loadGrowth(hostOf($))
        const ask = renameContext(flows, await proposalsKept(hostOf($)), told)
        if (ask.flows.length > 0) { news.push(...ask.lines); await update($, renameToldAtom, () => [...told, ...ask.flows]) }
      }
    } catch { /* asked on a later prompt */ }
    // A question another session has open on one of them: not asked again here.
    try {
      const sessions = ((await read($, projectSessionsAtom)) as unknown as SessionSummary[] | null) ?? []
      news.push(...askedElsewhereContext(askedElsewhere(sessions, await $.session.id().catch(() => '')), (await workItems(hostOf($))).filter((i) => i.status === 'open').map((i) => i.id)))
    } catch { /* it may be asked twice */ }
    // A work item whose critique is due: the model is told once to run its lenses in the background.
    try { news.push(...(await critiqueContext($))) } catch { /* the critique waits for the next prompt */ }
    // The practices of the step this session's work item stands at; on a project's first start, the ask to move its memory onto the steps.
    try {
      const kept = await practicesKept(hostOf($))
      // Each with how often it was corrected, from the ledger as last read (none yet: the why alone; never waited for).
      if (kept !== null) news.push(...practiceContext(await workItems(hostOf($)), await coachFlows(hostOf($)), kept.list, await $.session.id().catch(() => ''), (await correctionsKept(hostOf($)))?.counts ?? {}))
      if (person && kept !== null && !kept.memoryMoved && (await read($, memoryAskedAtom)) !== true) {
        const res = await bridge($, { op: 'memory' }).catch(() => undefined)
        const memory = res !== undefined && res.ok ? res.memory : undefined
        if (memory !== undefined && memory.entries.length > 0) {
          news.push(...memoryMoveContext(memory.dir, memory.entries))
          await update($, memoryAskedAtom, () => true)
        }
      }
    } catch { /* a reminder missed, not a prompt stopped */ }
    // What the person gave with it (images, documents) is one of the work item's artifacts: copied once the prompt entered, behind it.
    const given = person ? e.attachments ?? [] : []
    const go = (ev: typeof e) => next(news.length > 0 ? { ...ev, context: [...(ev.context ?? []), ...news] } : ev).then((done) => {
      if (given.length > 0) $.clock.after(0, () => { void uploadsOnPrompt($, given).catch(() => undefined) })
      return done
    })
    // Between turns, where the person may have moved the session: the root follows. Within a turn it stays, so a call in another checkout stays elsewhere.
    await followCwd($)
    const root = await read($, rootAtom)
    if (root === null) return go(e)
    await retryStart($)
    if (person) {
      const s = (await readShell(hostOf($)))?.status
      const record: PromptRecord = {
        id: `p${(await readPrompts(hostOf($))).length + 1}-${Date.now().toString(36)}`, at: await nowIso(hostOf($)), text: heard,
        ...(s?.item.kind === 'item' ? { item: s.item.id, itemTitle: s.title ?? s.item.id } : {}), ...(s?.state !== undefined ? { state: s.state.id } : {}),
        ...(s?.workflow !== undefined ? { flow: s.workflow.title } : {}),
        tools: 0, refusals: 0, entered: [], signals: [],
      }
      const before = await readPrompts(hostOf($))
      await update($, promptsAtom, (was) => [...((((was as unknown) as PromptRecord[] | null) ?? [])), record].slice(-PROMPTS_KEPT) as unknown as GemworksJson)
      $.clock.after(0, () => { void storePrompts(hostOf($)) })
      // A typed prompt goes into the person's ledger of corrections, labelled behind it: its words without the host's
      // reminders, the reply it answers, the step its session's work item stood at. Another session's report arrives as
      // a prompt that is one reminder: nothing typed, nothing labelled.
      const typed = typedWords(e.text)
      if (e.origin.kind !== 'plugin' && typed !== undefined) {
        try {
          const session = await $.session.id().catch(() => '')
          const item = turnItem(await workItems(hostOf($)), session)
          const flow = item !== undefined ? (await coachFlowsKept(hostOf($))).find((f) => f.name === item.flow) : undefined
          const step = item !== undefined && flow !== undefined ? itemProgress(item, flow).here ?? undefined : undefined
          const said = { text: typed, before: (await readAttention(hostOf($)))?.reply ?? '', at: record.at, session, project: root, ...(flow !== undefined && step !== undefined ? { flow: flow.name, step } : {}) }
          // Learning off (settings): the prompt is not read by the small model.
          if (session !== '' && (await readSettings(hostOf($))).learn.enabled) $.clock.after(0, () => { void labelPrompt($, said).catch(() => undefined) })
        } catch { /* this prompt stays unlabelled; gemworks corrections pending finds it */ }
      }
      // A typed prompt is judged (an option pressed said what it chose already), after it is on its way.
      if (e.origin.kind !== 'plugin' && (await readSettings(hostOf($))).judge.enabled) {
        const lastAnswer = before[before.length - 1]?.did ?? ''
        const text = e.text
        $.clock.after(0, () => { void judgeTurn($, text, lastAnswer).catch(() => update($, judgedAtom, () => null)) })
      } else await update($, judgedAtom, () => null)
    }
    let doc: string
    try {
      doc = String(await $.fs.read(`${root}/.geml/context.geml`))
    } catch {
      return go(e)
    }
    const seen = contextOf(doc)
    if (seen === undefined || seen.key === (await read($, deliveredAtom))) return go(e)
    const item = (await readShell(hostOf($)))?.status?.item
    if (item === undefined || item.kind !== 'item' || item.id !== seen.item) return go(e)
    await update($, deliveredAtom, () => seen.key)
    return go({ ...e, context: [...(e.context ?? []), seen.text] })
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // A command that writes into the plugin's own folder (a developer copying a new build in): a reload is due.
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const done = await next(e)
    try {
      const command = String(e.command ?? '').replace(/\\/g, '/')
      const root = $.plugin.root.replace(/\\/g, '/')
      if (command.includes(root) || /local-marketplaces/.test(command)) await update($, reloadAtom, () => true)
      if (/\bgit\b[^\n|;&]*\bcommit\b/.test(command) && !(await read($, committedAtom))) await update($, committedAtom, () => true)
      // The split-session skill rewrote the transcript (turns removed, or split into a new session): the tab and the record follow.
      if (/split-session\.mjs\b[^\n|;&]*\b(remove|split)\b/.test(command) && !/--dry-run/.test(command)) {
        const said = splitSummary(done)
        if (said !== undefined) { const to = said.created?.cliId; $.clock.after(0, () => { void reconcileTurns($, to).catch(() => undefined) }) }
      }
    } catch { /* nothing due */ }
    return done
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // The host stores the person's prompt as a row with an id, the same the transcript file holds: the sessions tab's newest record without one learns it, so a press can scroll to the row.
  on('session.append', { door: 'prompt' }, async ($, e, next) => {
    if (e.agentId === undefined && e.message.role === 'user' && e.message.isMeta !== true && e.origin.kind !== 'plugin' && fromPerson(e.origin as { kind: string; asUser?: boolean })) {
      const uuid = e.uuid
      await update($, promptsAtom, (was) => {
        const list = [...(((was as unknown) as PromptRecord[] | null) ?? [])]
        for (let i = list.length - 1; i >= 0; i -= 1) {
          const p = list[i] as PromptRecord
          if (p.uuid === undefined) { list[i] = { ...p, uuid }; return list as unknown as GemworksJson }
        }
        return was
      })
    }
    // A press this module sent as the person's (handOn): its own prompt hook never sees it, so the press is settled and
    // its words go into the record, with what it decided, as they enter.
    const own = e.origin as { kind: string; name?: string; asUser?: boolean }
    if (e.agentId === undefined && e.message.role === 'user' && e.message.isMeta !== true && own.kind === 'plugin' && own.name === 'gemworks' && own.asUser === true) {
      const first = e.message.content.find((b) => b.type === 'text') as { text?: unknown } | undefined
      const text = typeof first?.text === 'string' ? promptShown(first.text) : ''
      const uuid = e.uuid
      if (text !== '') {
        // Its turn starts here: what the prompt hook sets for a turn of the person's, set for this one.
        setTurnBusy(true)
        turnActed = false
        turnReported = false
        $.clock.after(0, () => { void pressEntered($, text, uuid).catch(() => undefined) })
      }
    }
    return next(e)
  }).catch(async ($, e, next) => { await noteEngineGap($, next.error); return next(e) })

  // The band (spec §8.1): Gemworks's mark, the one thing that is the person's now with its options, how many more wait, the board.
  // Hovering the thing's name, or `还有 N 件`, shows it whole in the line's place: a card drawn over the line, never beyond it.
  // A render that throws (a shell this module cannot read) draws one line saying so, never the engine's blank.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const els = elementsOf($, e)
    const { Box, Text, Button, Svg } = els
    const t = await wordsNow(hostOf($))
    // What the band says and offers (board-app.ts bandNow): the same line on every host; only its drawing is this module's.
    const line = await bandNow(hostOf($), t, { gap: await engineGapLine($, t), retrying: startRetrying })
    let { view, critiqued, learned, proposed } = line
    const { workflow, question, options, tail } = line
    if (view.title === '' && options.length === 0 && tail.length === 0) return next(e)
    // The engine draws one band: what a plugin below drew (gemsbang's line) goes under this one, or it would not show.
    // A chain with nothing beneath that draws ends in no tree.
    const below = await next(e).catch(() => null)
    const stack = (own: JSX.Element): JSX.Element => (below === null ? own : <Box flexDirection="column" flexGrow={1}>{own}{below}</Box>)
    const columns: number = e.props.bodyColumns
    const env = await envNow(hostOf($), t, e.surface).catch(() => ({ parts: [] as string[], host: null as HostInfo | null, remote: false }))
    const at = env.remote && env.host !== null ? `@${env.host.name}` : ''
    // The screenshot button, left of the board's icon: on the desktop app, Remote Control on or not.
    const platform = env.host?.platform
    const shotButton: Pressable | undefined = Svg !== undefined && tail.some((b) => b.key === 'board') && offersCapture({ surface: e.surface, platform })
      ? { key: 'capture', label: t('截图'), action: { op: 'capture', platform: platform ?? '' } }
      : undefined
    const reserve = [...options, ...tail].reduce((w, b) => w + (b.key === 'board' && Svg !== undefined ? 4 : cellWidth(b.label) + 5), 0) + (at !== '' ? cellWidth(at) + 1 : 0) + (shotButton !== undefined ? 4 : 0)
    const lead = 2 + (view.verb !== '' ? cellWidth(view.verb) + 1 : 0)
    // What grew (新学到, 提议) counts in the line's width too.
    const sides = (critiqued !== undefined ? cellWidth(critiqued.label) + 1 : 0) + (learned !== undefined ? cellWidth(learned.label) + 1 : 0) + (proposed !== undefined ? cellWidth(proposed.label) + 1 : 0)
    const roomAll = columns - reserve - lead - sides
    // Words that do not fit beside their options go on rows of their own, the options on a row under them: a question
    // always did, and so does a line with options (等你 and its 好了 / 没好), never squeezed to a character a row.
    const lineWords = question ?? `${view.title}${view.note !== '' ? `${SEP}${view.note}` : ''}`
    const rows = question !== undefined ? cellWidth(question) > roomAll : options.length > 0 && cellWidth(lineWords) > roomAll
    // What grew goes where it does not fit (the flow tab lists both): on the options' row, or beside the one thing
    // where that would leave it fewer than ROOM_MIN cells.
    if (rows ? reserve + sides > columns - 2 : roomAll < ROOM_MIN) { critiqued = undefined; learned = undefined; proposed = undefined }
    const room = Math.max(8, columns - reserve - lead - (critiqued !== undefined || learned !== undefined || proposed !== undefined ? sides : 0))
    // Whole where the room holds it; otherwise the note gets at most a third of it.
    const whole = view.note !== '' ? `${SEP}${view.note}` : ''
    const fits = cellWidth(view.title) + cellWidth(whole) <= room
    const noteRoom = fits ? cellWidth(whole) : view.note !== '' ? Math.min(cellWidth(view.note) + 3, Math.floor(room / 3)) : 0
    const title = fits ? view.title : truncate(view.title, Math.max(6, room - noteRoom))
    const note = fits ? whole : view.note !== '' ? truncate(whole, noteRoom) : ''
    /** The whole of something, drawn over the line while the pointer is on what it belongs to. */
    // `whole`: wrapped rather than cut (the desktop draws a card as a bubble narrower than the line).
    const card = (text: string, anchor: { left: number } | { right: number }, width: number, whole = false) => text === '' ? null : (
      <Box position="absolute" top={0} {...anchor} width={Math.max(10, width)} display="none" hover={{ display: 'flex' }} backgroundColor="inverseText">
        <Text wrap={whole ? 'wrap' : 'truncate-end'}>{text}</Text>
      </Box>
    )
    // Where the surface draws pictures, a native button as the design has it (a hotkey there draws a number badge);
    // the terminal's rows read "1: label", a survey's way.
    const pressable = (b: Pressable, i: number) => Svg !== undefined
      ? (b.key === 'board'
        ? iconButton($, els, b, 'board', { from: 'right', size: 15 })
        : <Button key={b.key} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={pressFor($, b.action)} />)
      : <Button key={b.key} plain hotkey={String(i + 1)} label={b.label} {...(b.primary ? { variant: 'primary' } : {})} onPress={pressFor($, b.action)} />
    const board = tail.find((b) => b.key === 'board')
    // Under the pointer the line says how it goes, the paste key for this system with it; the icon's own tip is off.
    const shot = shotButton !== undefined && iconButton($, els, shotButton, 'capture', { from: 'right', size: 15, tip: false, card: card(captureHint(platform, t), { right: 0 }, columns - 4, true), pad: { right: 0 } })
    // The screenshot and the board side by side, a cell between them (each icon's own padding kept only on the outside).
    const boardPress = board === undefined ? null
      : Svg !== undefined ? iconButton($, els, board, 'board', { from: 'right', size: 15, ...(shot !== false ? { pad: { left: 0 } } : {}) })
      : pressable(board, options.length + tail.indexOf(board))
    const icons = shot !== false && Svg !== undefined
      ? <Box key="band-icons" flexShrink={0} gap={1} alignItems="center">{shot}{boardPress}</Box>
      : boardPress
    const grew = (critiqued !== undefined || learned !== undefined || proposed !== undefined) && (
      <Box key="band-grew" flexShrink={0} gap={1} alignItems="center">
        {critiqued !== undefined && <Button key={critiqued.key} plain label={critiqued.label} onPress={pressFor($, critiqued.action)}><Text {...toneProps('warning')}>{critiqued.label}</Text></Button>}
        {learned !== undefined && <Button key={learned.key} plain label={learned.label} onPress={pressFor($, learned.action)}><Text {...toneProps('warning')}>{learned.label}</Text></Button>}
        {proposed !== undefined && <Button key={proposed.key} plain label={proposed.label} onPress={pressFor($, proposed.action)}><Text {...toneProps('warning')}>{proposed.label}</Text></Button>}
      </Box>
    )
    if (rows) {
      const lines = wrapCells(question ?? `${view.verb !== '' ? `${view.verb} ` : ''}${lineWords}`, Math.max(20, columns - 4), QUESTION_ROWS)
      // The mark a column of its own; beside it, one column for the words' lines and the row of options, so every line
      // and the options start at one edge, whatever width each surface gives the mark. A step of space between the words
      // and the options, whose buttons stand taller than a line on the desktop (the terminal draws `sm` down as none).
      return stack(
        <Box gap={1} alignItems="flex-start" flexGrow={1}>
          {Svg !== undefined
            ? (
              <Box key="band-mark" flexShrink={0} alignItems="center" paddingX={1}>
                <Svg source={MARK_SVG} alt="Gemworks" width={13} height={13} />
                <Box position="absolute" top={0} left={0} right={0} bottom={0} justifyContent="center" alignItems="center">
                  <Button key="band-mark-open" plain label={HIT} onPress={pressFor($, { op: 'open-board', tab: 'items' })} />
                </Box>
              </Box>
            )
            : <Button key="band-mark-open" plain label={t('看板')} onPress={pressFor($, { op: 'open-board', tab: 'items' })}><Text {...toneProps(MARK.tone)}>{MARK.text}</Text></Button>}
          <Box key="band-q-body" flexDirection="column" flexGrow={1} minWidth={0} rowGap="sm">
            <Box key="band-q-words" flexDirection="column">
              {lines.map((l, n) => <Text key={`band-q-${n}`} {...(Svg !== undefined ? { color: 'suggestion' } : {})} wrap="truncate-end">{l}</Text>)}
            </Box>
            {/* What grew and the icons at the right. */}
            <Box key="band-q-actions" gap={1} alignItems="center">
              {options.map(pressable)}
              {at !== '' && <Text dimColor>{at}</Text>}
              <Box flexGrow={1} />
              {grew}
              {icons}
            </Box>
          </Box>
        </Box>
      )
    }
    return stack(
      <Box gap={1} alignItems="center" flexGrow={1}>
        {/* The mark opens the board: a blank button laid over the picture (a Button holds only words), the mark itself as the button on the terminal. */}
        {Svg !== undefined
          ? (
            <Box key="band-mark" flexShrink={0} alignItems="center" paddingX={1}>
              <Svg source={MARK_SVG} alt="Gemworks" width={13} height={13} />
              <Box position="absolute" top={0} left={0} right={0} bottom={0} justifyContent="center" alignItems="center">
                <Button key="band-mark-open" plain label={HIT} onPress={pressFor($, { op: 'open-board', tab: 'items' })} />
              </Box>
            </Box>
          )
          : <Button key="band-mark-open" plain label={t('看板')} onPress={pressFor($, { op: 'open-board', tab: 'items' })}><Text {...toneProps(MARK.tone)}>{MARK.text}</Text></Button>}
        {/* Only the one thing gives way: everything else keeps its width, and the one thing is cut to the room left. */}
        {view.verb !== '' && <Box key="band-verb" flexShrink={0}><Text dimColor>{view.verb}</Text></Box>}
        {Svg !== undefined
          ? (
            <Box key="band-title" flexShrink={1} minWidth={0}>
              <Box flexShrink={1} minWidth={0} overflow="hidden">
                <Text wrap="truncate-end"><Text {...(view.tone === 'normal' ? { color: 'suggestion' } : toneProps(view.tone))} underline={workflow && view.tone === 'normal'}>{title}</Text>{note !== '' && <Text dimColor>{note}</Text>}</Text>
                {workflow && (
                  <Box position="absolute" top={0} left={0} right={0} bottom={0}>
                    <Button key="title" plain label={blankOf(cellWidth(title))} onPress={pressFor($, { op: 'open-board', tab: 'items' })} />
                  </Box>
                )}
              </Box>
              {card([view.detail !== '' ? `${view.verb !== '' ? `${view.verb} ` : ''}${view.title}${SEP}${view.detail}` : view.title, env.parts.join(SEP)].filter((x) => x !== '').join(`${SEP}`), { left: 0 }, columns - lead)}
            </Box>
          )
          : (
            <Box key="band-title">
              {workflow
                ? <Button key="title" plain label={view.title} onPress={pressFor($, { op: 'open-board', tab: 'items' })}><Text {...toneProps(view.tone)} underline={view.tone === 'normal'}>{title}</Text></Button>
                : <Text {...toneProps(view.tone)}>{title}</Text>}
              {card([view.detail !== '' ? `${view.verb !== '' ? `${view.verb} ` : ''}${view.title}${SEP}${view.detail}` : '', env.parts.join(SEP)].filter((x) => x !== '').join(`${SEP}`), { left: 0 }, columns - lead)}
            </Box>
          )}
        {Svg === undefined && note !== '' && <Text dimColor>{note}</Text>}
        {(options.length > 0 || at !== '') && (
          <Box key="band-options" gap={1} flexShrink={0} alignItems="center">
            {options.map(pressable)}
            {at !== '' && <Text dimColor>{at}</Text>}
          </Box>
        )}
        {tail.map((b, i) => b.key === 'more'
          ? <Box key="band-more" flexShrink={0}>{pressable(b, options.length + i)}{card(view.more.detail, { right: 0 }, columns - 4)}</Box>
          : null)}
        {board !== undefined && <Box key="band-push" flexGrow={1} />}
        {grew}
        {icons}
      </Box>
    )
  })

  // The board (spec §8.2): the header, five tabs as a row of buttons over the tab atom, and rows from board.ts.
  // The matcher spells BOARD_ID's value: the engine reads matchers statically (an imported constant shows as requestId=?).
  on('ui.render', { component: 'Pane', requestId: 'gemworks-board' }, async ($, e) => {
    traceLine(hostOf($), `draw board on ${e.surface}, tab ${String(await read($, tabAtom))}, window at ${e.props.scroll.offset} of ${e.props.scroll.bodyRows} rows`)
    const els = elementsOf($, e)
    const { Box, Text, Button } = els
    const columns = e.props.bodyColumns
    // The tab bar needs the chosen tab and the words alone: it is drawn whatever else fails, so a press always switches.
    const t = await wordsNow(hostOf($)).catch(() => wordsFor('zh'))
    // The header, the tabs and the shown tab's rows, as every host's board shows them (board-app.ts boardView).
    const { head, rows, tab, label } = await boardView(hostOf($), e, t)
    let header: unknown
    try {
      header = drawHeader($, els, head, t, columns)
    } catch (err) {
      header = <Text key="header-failed" color="error">{t('gemworks：{0}画不出来（{1}）', t('页头'), reasonOf(err))}</Text>
    }
    let body: unknown[]
    try {
      body = drawRows($, els, rows, columns)
    } catch (err) {
      body = [<Text key="rows-failed" color="error">{t('gemworks：{0}画不出来（{1}）', label, reasonOf(err))}</Text>]
    }
    // The desktop draws and presses a pane of some 1,500 elements and none past it (诊断's test pages: 1,476 fine, 1,676 not):
    // the body stops at BODY_NODES, and says what it left out, whatever a tab or an unfolded list would draw.
    let drawn = 0
    if (els.Svg !== undefined) {
      // One text size down from the header and the tab bar, so more of a tab fits; counted after, as drawn.
      body = body.map((x) => stepDown(x))
      const fit = fitToBudget(body)
      drawn = fit.drawn
      if (fit.left > 0) body = [...fit.kept, <Text key="rows-cut" dimColor>{t('内容太多，后面 {0} 项没画出来：收起一些，或换个页签。', fit.left)}</Text>]
    }
    traceLine(hostOf($), `drew board on ${e.surface}: tab ${tab}, ${rows.length} rows, ${drawn} elements`)
    return (
      <Box flexDirection="column">
        {header}
        {/* Under the header's own rule nothing else is drawn when no work item's row or reason is: a second rule there doubles it. */}
        {(head === undefined || head.name !== undefined || head.reason !== undefined) && hairline(els, 'rule-head')}
        <Box gap={els.Svg !== undefined ? 3 : 2} flexWrap="wrap" alignItems="center">
          {tabs(t).map((x) => els.Svg !== undefined
            ? iconButton($, els, { key: `tab-${x.id}`, label: x.label, action: { op: 'tab', tab: x.id } }, x.id, { tone: x.id === tab ? 'active' : 'dim', from: 'left' })
            : x.id === tab
              ? <Button key={`tab-${x.id}`} plain onPress={pressFor($, { op: 'tab', tab: x.id })}><Text weight="semibold" underline>{x.label}</Text></Button>
              : <Button key={`tab-${x.id}`} plain dimColor label={x.label} onPress={pressFor($, { op: 'tab', tab: x.id })} />)}
        </Box>
        {hairline(els, 'rule-tabs')}
        {body}
      </Box>
    )
  })

  // The dialogs (settings, upgrade, about, share): one pane, its content by the dialog atom.
  // The board's window: every move passed on. The diagnosis says who moved it, by how much, over how many rows.
  on('ui.scroll', { component: 'Pane', requestId: 'gemworks-board' }, ($, e, next) => {
    traceLine(hostOf($), `scroll board by ${e.by} to ${e.offset}, ${e.origin.kind}, tree ${e.contentRows} rows, window ${e.bodyRows}`)
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: 'gemworks-dialog' }, async ($, e) => {
    const els = elementsOf($, e)
    const { Box, Text, Button } = els
    const t = await wordsNow(hostOf($))
    const dialog = (await read($, dialogAtom)) as Dialog | null
    let rows: BoardRow[]
    try {
      rows = dialog === null ? [] : await dialogRows(hostOf($), t, dialog, e.props.bodyColumns, e.surface)
    } catch (err) {
      rows = [{ kind: 'text', text: `gemworks：${reasonOf(err)}`, tone: 'error' }]
    }
    return (
      <Box flexDirection="column">
        {rows.map((r, i) => drawRow($, els, r, i))}
        {/* Set apart from the last row by a rule, and in the middle with its frame: a dim word at the left edge read as one more row. */}
        {hairline(els, 'close-rule')}
        <Box key="close-row" justifyContent="center">
          <Button key="close" role="dismiss" label={t('关闭')} onPress={pressFor($, { op: 'dialog', dialog: null })} />
        </Box>
        {dialog === null && <Text dimColor> </Text>}
      </Box>
    )
  })

  // /gemworks (spec §8.3). The board opens only when asked, so it is placed at any width.
  on('command.run', { command: 'gemworks' }, async ($, e) => {
    await retryStart($)
    const t = await wordsNow(hostOf($))
    const intent = parseCommand(e.args)
    if (intent.kind === 'board') {
      const failure = await loadBoard(hostOf($))
      if (failure !== null) return { text: boardText(undefined, failure, t) }
      const opened = await openBoard(hostOf($), intent.tab, false)
      return { text: boardText(opened.isPlaced ? undefined : opened.reason, undefined, t) }
    }
    // The diagnosis by name: the same setting as the settings dialog's last switch.
    if (intent.kind === 'trace') {
      await act(hostOf($), { op: 'setting', key: 'trace.enabled', value: intent.on })
      return { text: traceText(intent.on, t) }
    }
    const op: BridgeOp | undefined = intent.kind === 'status' ? { op: 'status' }
      : intent.kind === 'pause' ? { op: 'pause' }
      : intent.kind === 'resume' ? { op: 'resume' }
      : intent.kind === 'use' ? { op: 'use', workflow: intent.workflow }
      : intent.kind === 'add' ? { op: 'add', ...(intent.workflow !== undefined ? { workflow: intent.workflow } : {}) }
      : undefined
    const res = op === undefined ? undefined : await bridge($, op, intent.kind === 'status' ? BRIDGE_TIMEOUT_MS : SLOW_TIMEOUT_MS)
    // Another workflow (use, or add's first one), or a hold: another board.
    if (res !== undefined && res.ok && (intent.kind === 'use' || intent.kind === 'pause' || intent.kind === 'resume' || (intent.kind === 'add' && res.added?.activated === true))) await reloadBoardLater($)
    return { text: commandText(intent, res, await read($, problemAtom), t) }
  }).catch(() => ({ text: 'gemworks：命令没有完成，原因见输入框上方的状态带' }))
}
