// The board's logic, the same under every host: what each tab shows (tabRows: the rows paneRows draws, from what is
// kept), what a press does (act), and what they read and keep — the project's session record, the flows, the
// practices and rules, the attention, the settings. It runs on a BoardHost (board-host.ts): the engine's calls as
// Claude Code's plugin engine names them, and the bridge to the Node side. Claude Code's hooks module gives it its
// engine's (hooks/register.tsx hostOf); a host whose board runs beside Node gives Node's (hosts/node-board.ts). The
// drawing stays with each host: Claude Code's engine draws the rows, a web view draws them as HTML.
//
// Node-free, as everything the hooks module reaches (test/claude-code/hooks-purity.test.mjs).
import type { Asked } from "../core/ask-tool.js";
import { briefText, decisionsOfItem } from "../core/brief.js";
import { checkRequest, flowRequest, linkKey, readChecks, readFlowDraft, readThemes, themeRequest } from "../core/corrections.js";
import { pendingTriage, triageEvents } from "../core/critique.js";
import type { PendingTriage, Verdict } from "../core/critique.js";
import { newPractices } from "../core/practices.js";
import type { Practice } from "../core/practices.js";
import { SESSIONS_GITIGNORE, appendEvents, currentTurn, isDeferral, isLogName, legacyLogName, logName, parseLog, pressedPrompt, summarize } from "../core/session-log.js";
import type { SessionEvent, SessionSummary } from "../core/session-log.js";
import { boardFailure, boardText } from "../hosts/claude-code/command.js";
import { asksJudgeRequest, readAsksJudgement } from "../hosts/claude-code/judge.js";
import type { JudgeOption, Judgement } from "../hosts/claude-code/judge.js";
import { captureFailed, capturesFor } from "../hosts/claude-code/screenshot.js";
import { settingsFrom, withSetting } from "../hosts/claude-code/settings.js";
import type { Settings } from "../hosts/claude-code/settings.js";
import { statusShareText } from "../hosts/claude-code/share.js";
import type { MemoryList } from "../store/memory.js";
import type { BoardAction, BoardTab, Dialog, JournalFilter, ShareHow, ShareWhat } from "./actions.js";
import { NO_FACTS, NO_MEMORY, bandLine, heldSteps, leadOf, newsOf, nowRows, openAfter, picksText, queuedSent, remember, standingOf } from "./attention.js";
import type { AttentionFacts, AttentionMemory, Queued } from "./attention.js";
import { SVG_XMLNS } from "./band.js";
import type { BoardHost } from "./board-host.js";
import { TURNS_SHOWN, answeredSlot, artifactMenuSlot, attentionSlot, boardSlot, boardProblemSlot, browserSlot, clientsSlot, coachFlowsSlot, coachFocusSlot, correctionsSlot, decisionsShownSlot, dialogSlot, dismissedSlot, docsOpenSlot, doingSlot, doneOpenSlot, droppedOpenSlot, evidenceSlot, expandedSlot, expandedTurnSlot, exportedSlot, exportedForSlot, factsAtReplySlot, factsSlot, filterSlot, flowStateSlot, flowSwitchSlot, goneOnSlot, heldOpenSlot, hostSlot, judgedSlot, lastFileSlot, leftAsksSlot, localeSlot, madeAllSlot, madeViewSlot, manualAnywhereSlot, manualExpandedSlot, manualMenuSlot, memorySlot, memoryEditSlot, memoryGroupSlot, memoryMenuSlot, memoryShownSlot, openSessionSlot, originSlot, outwardSlot, passesSlot, pendingRuleSlot, pickedSlot, practicesSlot, pressedSlot, problemSlot, projectSessionsSlot, promptsSlot, proposalsSlot, queuedSlot, read, reloadSlot, rootSlot, rulesSlot, seenInboxSlot, sessionFlowSlot, sessionLineSlot, sessionRunsSlot, sessionsAllSlot, sessionsDirSlot, settingsSlot, shareSlot, sharedTextSlot, shellSlot, tabSlot, tidyingSlot, toolMenuSlot, toolNamingSlot, toolQuerySlot, toolsOpenSlot, triageChoicesSlot, triageDetailsSlot, partsOpenSlot, partsChosenSlot, triageFoldedSlot, triageGroupsFoldedSlot, turnsShownSlot, update, usageBookSlot, usagePendingSlot, versionSlot, workOpenSlot, workUnfoldedSlot, workflowsSlot } from "./board-state.js";
import type { GemworksJson, GemworksTab } from "./board-state.js";
import { BOARD_ID, DIALOG_ID, heldRows, HOME_TAB, paneRows, projectPath, sessionLabel, TAB_IDS, tabs, toolSuggestions } from "./board.js";
import type { BoardRow, TurnMoved } from "./board.js";
import { ANYWHERE_FOLDED, COACH_FLOWS, closeEvent, flowsIn, goneOnSent, holdEvent, pressEvent, readCoachFlow, takeOutEvents, turnWords, workItemsOf } from "./coach.js";
import type { CoachFlow, CoachFocus, Doing, GoneOn, WorkGroup, WorkItem } from "./coach.js";
import { envParts, remoteInPlay } from "./env.js";
import type { AttachedClient, HostInfo } from "./env.js";
import { applyToFlow, exportText as flowExport, flowText, hasRulesBlock, holding, newFlow, newProposals, parseProposals, parseRules, pendingRule, pendingRuleOf, proposalsText, referenceName, referenceProposals, ruleAsk, rulesText, sharedRule, skippedSteps } from "./growth.js";
import type { Proposal, Rule } from "./growth.js";
import { inboxItems, othersWaiting, pendingList } from "./inbox.js";
import type { InboxItem } from "./inbox.js";
import { MADE_PAGE, MADE_VIEW } from "./made.js";
import type { MadeView } from "./made.js";
import { BROWSER_PROGID_ARGV, baseName, browserCommandArgv, browserExeOf, openersFor, opensInBrowser, progIdOf } from "./open-file.js";
import { BRIDGE_TIMEOUT_MS, SLOW_TIMEOUT_MS } from "./protocol.js";
import type { BoardData, BridgeOp, BridgeResponse, CorrectionsView, MadeAll, ShellStatus } from "./protocol.js";
import { answerGist, logExport, pathTyped, promptLine, sessionExportOf, withRowIds } from "./sessions.js";
import type { PromptRecord } from "./sessions.js";
import { langOf, wordsFor } from "./text.js";
import type { T } from "./text.js";
import { hhmm } from "./time.js";
import { mergeBooks, pruneBook, usesSince } from "./usage.js";
import type { UsageBook } from "./usage.js";
import type { Pressable } from "./actions.js";
import { truncate } from "./band.js";
import type { Tone } from "./band.js";
import { releaseNotesOf } from "../hosts/claude-code/release-notes.js";
import { LOCKUP_SVG } from "../hosts/claude-code/brand.js";
import { engineSlot } from "./board-state.js";
import { turnItem } from "./coach.js";
import { boundSlot } from "./board-state.js";
import { withLogged } from "./sessions.js";
import { critiqueHeldSlot, initSlot, setupSlot, todoSlot } from "./board-state.js";
import type { InitState } from "./board-state.js";
import { SEP, bandView } from "./band.js";
import type { BandView } from "./band.js";
import { ciSuggestions } from "./board.js";
import type { TodoCount } from "./protocol.js";
import { coachBand } from "./coach.js";
import { JUDGEMENT_MS, judgementLine } from "../hosts/claude-code/judge.js";
import { pendingNote, pressablesFor, pressedOf, stepPressables } from "./attention.js";
import { isNew } from "../core/practices.js";

// ─── act
// A press on the band or the board, and what it does. Only the drawing calls act.
/** One separator in a path: the system's, as the directories it was built from came. */
export const nativePath = (path: string): string => (path.includes('\\') ? path.replace(/\//g, '\\') : path)

/** A path as typed: from the home (~), absolute (a root or a drive) as it is, any other from the project. */
export function fullPath(typed: string, home: string | undefined, root: string | null): string {
  const s = typed.trim()
  return nativePath(/^~(?:$|[\\/])/.test(s) && home !== undefined ? `${home}${s.slice(1)}` : !/^(?:[\\/]|[A-Za-z]:[\\/])/.test(s) && root !== null ? `${root}/${s}` : s)
}

/**
 * The sessions tab's 导入, asked in the engine's own dialog: the newest session exports where an export goes (the
 * person's ~/.gemworks/exports/, which every project's export offers first; the project's .geml/exports/, Downloads,
 * the desktop), four at most, each session once by its newest export, said by its first prompt, its turns and the
 * project it came from (the folder, for an export that does not say); this session's own left out. A path typed under
 * Other, quoted or not, is taken when it is one (pathTyped), as the export's dialog takes a place; whatever file it
 * names, the import reads it.
 */
export async function pickSessionExport($: BoardHost, t: T, home: string | undefined, root: string | null): Promise<string | undefined> {
  let own = ''
  try { own = await $.session.id() } catch { /* headless */ }
  const geml = await gemlDir($)
  const dirs: (readonly [string, string])[] = [
    ...(home !== undefined ? [[`${home}/.gemworks/exports`, '~/.gemworks/exports'] as const] : []),
    ...(geml !== null ? [[`${geml}/exports`, '.geml/exports'] as const] : []),
    ...(home !== undefined ? [[`${home}/Downloads`, '~/Downloads'] as const, [`${home}/Desktop`, '~/Desktop'] as const] : []),
  ]
  const files = (await Promise.all(dirs.map(async ([dir, where]) => {
    try { return [...(await $.fs.list(dir))].filter((en) => en.kind === 'file' && /^session-.+\.geml$/.test(en.name)).map((en) => ({ path: nativePath(`${dir}/${en.name}`), where, mtimeMs: en.mtimeMs })) } catch { return [] }
  }))).flat().sort((a, b) => b.mtimeMs - a.mtimeMs)
  const offered: { path: string; label: string }[] = []
  const seen = new Set<string>()
  for (const f of files) {
    if (offered.length === 4) break
    const of = sessionExportOf(await $.fs.read(f.path).then(String, () => ''))
    // A session exported more than once, wherever to: its newest export stands for all.
    if (of === undefined || of.session === own || seen.has(of.session)) continue
    seen.add(of.session)
    const said = t('{0} · {1} 轮 · {2}', of.first !== undefined ? `「${of.first}」` : of.session.slice(0, 8), of.turns, of.project ?? f.where)
    // Two sessions said alike: the session's id tells them apart, as the press finds its file by the words.
    const label = offered.some((o) => o.label === said) ? `${said} · ${of.session.slice(0, 8)}` : said
    offered.push({ path: f.path, label })
  }
  if (offered.length === 0) { $.ui.toast(t('没找到导出的会话（找过 ~/.gemworks/exports/、.geml/exports/、下载、桌面）')); return undefined }
  // The dialog takes two options at least.
  const options = [...offered.map((o) => o.label), ...(offered.length < 2 ? [t('取消')] : [])]
  let answer: string
  try { answer = (await $.ui.ask(t('把哪个导出的会话接到本会话？'), { options, header: t('导入') })).trim() } catch { return undefined }
  const picked = offered.find((o) => o.label === answer)
  if (picked !== undefined) return picked.path
  // The desktop answers a skip or a dismissal with sentences of its own: only a path is a file.
  const typed = pathTyped(answer)
  return typed !== undefined ? fullPath(typed, home, root) : undefined
}

/**
 * A session's export carried on from in this session: its file named in the prompt box as an @-mention, so the prompt
 * the person sends brings its turns to the model, with what to do next in their own words. The press sends nothing.
 */
export async function carryOn($: BoardHost, t: T, path: string, of: { session: string }): Promise<void> {
  let own = ''
  try { own = await $.session.id() } catch { /* headless */ }
  if (of.session === own) { $.ui.toast(t('这是本会话自己的导出')); return }
  const text = `${t('接着会话 {0} 往下做，它导出的提问、回答和决定：@"{1}"', of.session.slice(0, 8), path)}\n`
  const filled = await $.prompt.fill({ text, mode: 'insert', as: 'draft' }).catch(() => undefined)
  $.ui.toast(filled?.isFilled === true ? told($, t, '已放进输入框，补上接下来要做的再发出', text, true) : t('放不进输入框'))
}

/**
 * Words a press puts in the prompt box for the person to send with Enter: the module sends no prompt of its own. In at
 * the cursor, the person's draft on either side; a slash command over the draft, the only place the engine reads one.
 * Answers whether the box took them.
 */
export async function fillPrompt($: BoardHost, text: string, mode: 'insert' | 'replace' = 'insert'): Promise<boolean> {
  const filled = await $.prompt.fill({ text, mode }).catch(() => undefined)
  return filled?.isFilled === true
}

/**
 * What the toast says of words a press handed on: on a host with a prompt box, that they wait there (`inBox`, in its
 * words); on one without, that they were said in the conversation for the person, or, a draft the person adds to
 * (`draft`), given to the model with their next message.
 */
export function told($: BoardHost, t: T, inBox: string, text: string, draft = false): string {
  if ($.can.fill) return t(inBox)
  return draft ? t('已交给模型，你发下一条消息时它会看到') : t('已在对话里替你说：「{0}」', promptLine(text, 30))
}

/** How a press's words went: sent by the press itself, put in the prompt box for an Enter, or said where there is no box. */
export type Handed = 'sent' | 'filled' | 'said'

/** What a press keeps of its words as they go (handOn): `none` takes it back, for words that went nowhere after all. */
export type Keep = (how: Handed | 'none') => Promise<void>

/** The consent a press's own prompt is sent under: the person's press on the board (never stored, never shown to a model). */
export const PRESS_CONSENT = 'Pressed an option on the gemworks board'

/**
 * Words handed on as the person's own, the press being theirs. Where the host sends a prompt for a press, they go at
 * once; where it does not but a prompt box holds them, they wait there for the person's Enter; where there is none
 * they would go out unseen, so the person first reads them whole and says them, or not: nothing the model wrote (a
 * next step, a practice, a title) reaches the conversation as theirs unread. `before` runs before they go, so what
 * the press keeps is there when they arrive. False when they went nowhere: declined (nothing said, nothing to toast)
 * or not taken by the box (the toast says so).
 */
export async function handOn($: BoardHost, t: T, text: string, before?: Keep): Promise<Handed | false> {
  if (!$.can.fill) {
    if (!(await readFirst($, t, text))) return false
    if (!(await fillPrompt($, text))) { $.ui.toast(t('放不进输入框')); return false }
    await before?.('said')
    return 'said'
  }
  const submit = $.prompt.submit
  if (submit !== undefined) {
    await before?.('sent')
    // It resolves as the prompt enters, after any turn under way. Refused (over a remote connection, say), the words
    // wait in the box for the person's Enter after all.
    try {
      await submit({ text, consent: PRESS_CONSENT })
      return 'sent'
    } catch {
      if (await fillPrompt($, text)) { await before?.('filled'); $.ui.toast(t('没能直接发出，已放进输入框，回车发出')); return 'filled' }
      await before?.('none')
      $.ui.toast(t('放不进输入框'))
      return false
    }
  }
  if (!(await fillPrompt($, text))) { $.ui.toast(t('放不进输入框')); return false }
  await before?.('filled')
  return 'filled'
}

/** What the toast says of a task handed to the model: on its way, waiting in the box, or said where there is no box. */
export function handedToast($: BoardHost, t: T, how: Handed, text: string): string {
  return how === 'sent' ? t('已交给模型，结果看对话') : told($, t, '已放进输入框，回车交给模型', text)
}

/** The person's read of words about to be said for them where nothing holds them for an Enter: yes only on 说出去. */
async function readFirst($: BoardHost, t: T, text: string): Promise<boolean> {
  const say = t('说出去')
  try {
    return (await $.ui.ask(t('替你在对话里说下面这段话：\n\n{0}', text), { options: [say, t('不说')], header: t('替你说') })).trim() === say
  } catch { return false }
}

/**
 * A press said in the person's words (handOn), kept with what it decided until the words arrive (pressSent); `before`
 * keeps what the caller shows of it, before they go. Answers how they went, or false where they went nowhere.
 */
export async function pressSay($: BoardHost, t: T, text: string, decided: readonly string[] = [], before?: Keep): Promise<Handed | false> {
  const how = await handOn($, t, text, async (h) => {
    await update($, pressedSlot, (was) => [...(was ?? []).filter((p) => p.text !== text), ...(h === 'sent' || h === 'filled' ? [{ text, decisions: [...decided], ...(h === 'sent' ? { sent: true } : {}) }] : [])])
    await before?.(h)
  })
  // Said once read where there is no box: nothing waits for an Enter, and the toast says what was said.
  if (how === 'said') $.ui.toast(told($, t, '', text))
  return how
}

/** How long a region capture may stay open: the longest a command may run (the engine's ten minutes). */
export const CAPTURE_MS = 10 * 60 * 1000

/**
 * The band's screenshot button: the system's region capture, with no word of its own (the button's hover says how it
 * goes). Each way is tried until one starts; one that starts is the person's (how it ends, a cancel included, says
 * nothing); when none starts, the toast says why.
 */
export async function capture($: BoardHost, platform: string): Promise<void> {
  let why = ''
  for (const c of capturesFor(platform)) {
    try {
      await $.process.run(c.argv, { timeoutMs: CAPTURE_MS })
      return
    } catch (err) {
      why = reasonOf(err)
      if (/still running|timed out/i.test(why)) return
    }
  }
  $.ui.toast(captureFailed(platform, why, await wordsNow($)))
}

/** A press on the band or the board: what it does. */
export async function act($: BoardHost, action: BoardAction, surface?: string): Promise<void> {
  // An entry of a flow-tab menu closes the menu, whatever it then does.
  if (['practice-layer', 'practice-share', 'practice-claude-md', 'flow-share', 'flow-export', 'manual-open', 'manual-anywhere'].includes(action.op) || (action.op === 'practice-rule' && action.watch === true)) await update($, manualMenuSlot, () => null)
  // A view change first, before anything is read: a tab, a filter, a fold or a menu shows at once.
  switch (action.op) {
    case 'manual-menu': await update($, manualMenuSlot, () => action.key); return
    case 'coach-go': {
      await update($, coachFocusSlot, () => ({ flow: action.flow, id: action.id }))
      await update($, tabSlot, () => 'flow')
      return
    }
    // A step the person judges, pressed on its row: into this session's record at once; said too when the item is this session's, so the turn hears it.
    case 'work-meet':
    case 'work-hold':
    case 'work-take':
    case 'work-close': {
      const items = await freshWorkItems($)
      const item = items.find((i) => i.id === action.id)
      const flow = (await coachFlowsKept($)).find((f) => f.name === item?.flow)
      if (item === undefined || (flow === undefined && action.op === 'work-meet')) return
      const at = await nowIso($)
      // 标为完成 with parts still to fix: done as it is, and those parts taken out together into a new item, so none
      // is left to fix under an item that is closed.
      const fixing = action.op === 'work-close' && action.status === 'done' && flow !== undefined ? items.filter((i) => i.parent === item.id && i.status === 'open') : []
      const made = fixing.length > 0 ? takenOut(items, fixing, at, await wordsNow($)) : undefined
      await appendOwn($, (so) => [
        action.op === 'work-meet' && flow !== undefined ? pressEvent(item, flow, action.step, action.yes, at, currentTurn(so), action.label, action.to)
          : action.op === 'work-take' ? closeEvent(item, 'open', at, currentTurn(so))
          : action.op === 'work-close' ? closeEvent(item, action.status, at, currentTurn(so))
          : holdEvent(item, action.op === 'work-hold' ? action.held : false, at, currentTurn(so)),
        ...(made !== undefined && flow !== undefined ? takeOutEvents(fixing, flow, made, at, currentTurn(so)) : []),
      ])
      await loadProjectSessions($)
      signoffAfter($, made !== undefined ? [item.id, made.id] : [item.id])
      if (action.op === 'work-meet' && item.session === (await $.session.id().catch(() => ''))) {
        const step = flow?.states.find((s) => s.id === action.step)?.title ?? action.step
        await act($, { op: 'say', text: `${item.title} · ${step}：${action.label}` }, surface)
      }
      return
    }
    // The person's word on findings of a critique: the items made of those taken or left for later, the critique step
    // met once every finding has it (core/critique.ts triageEvents); the sheet says each word.
    case 'critique-pick': {
      await loadProjectSessions($)
      const waiting = await triageOf($, action.item)
      const flow = (await coachFlowsKept($)).find((f) => f.name === waiting?.item.flow)
      if (waiting === undefined || flow === undefined || waiting.critique.at !== action.critique) return
      const at = await nowIso($)
      const stamp = Date.parse(at).toString(36).slice(-6)
      await appendOwn($, (so) => triageEvents(waiting.item, flow, waiting.critique, action.picks, waiting.picks, at, currentTurn(so), (n) => `${stamp}${n}`))
      // Given: the item's choices go, and its findings fold.
      await update($, triageChoicesSlot, (was) => Object.fromEntries(Object.entries((was ?? {}) as Record<string, string>).filter(([k]) => !k.startsWith(`${action.item}:`))))
      await loadProjectSessions($)
      signoffAfter($, [action.item])
      return
    }
    // 好，做吧: the step is sent (or, where the host sends nothing, put in the prompt box), and the button gives way to
    // 排队中 (回车发送), so a second press does not send it twice; arrived, it counts its turn (pressSent).
    case 'work-go-on': {
      await pressSay($, await wordsNow($), action.next, [], async (how) => {
        const kept = how === 'none' ? [] : [{ id: action.id, next: action.next, at: action.at, wait: 0, ends: 0, filled: how !== 'said', ...(how === 'sent' ? { sent: true } : {}) }]
        await update($, goneOnSlot, (was) => [...(((was as unknown) as GoneOn[] | null) ?? []).filter((g) => g.id !== action.id), ...kept] as unknown as GemworksJson)
      })
      return
    }
    case 'manual-open': {
      const now = (await read($, manualExpandedSlot)) as string[] | null
      const first = (await workItems($)).filter((i) => i.status === 'open').sort((a, b) => (a.at < b.at ? 1 : -1))[0]?.flow
      const was = now ?? (first !== undefined ? [first] : [])
      await update($, manualExpandedSlot, () => [...was.filter((f) => f !== action.flow), ...(action.open ? [action.flow] : [])])
      // The practices for every flow open again on their first page.
      if (action.flow === ANYWHERE_FOLDED && !action.open) await update($, manualAnywhereSlot, () => 0)
      return
    }
    case 'manual-anywhere': await update($, manualAnywhereSlot, () => Math.max(0, action.from)); return
    case 'practice-delete':
    case 'practice-layer':
    case 'practice-everywhere': {
      const change = action.op === 'practice-delete' ? { deleted: true } : action.op === 'practice-everywhere' ? { everywhere: true } : { layer: action.layer }
      const res = await $.request({ op: 'practice-set', id: action.id, ...change }).catch(() => undefined)
      if (res !== undefined && res.ok && res.practices !== undefined) await update($, practicesSlot, () => res.practices as unknown as GemworksJson)
      // The ledger's cards and counts are read against the practices.
      await loadCorrections($)
      return
    }
    // A theme of corrections written as a practice, and linked to it at once: its card gives way to the practice's count.
    case 'practice-from-theme': {
      const flows = await coachFlows($)
      await loadPractices($)
      const kept = (await practicesKept($))?.list ?? []
      const at = await nowIso($)
      const r = newPractices([{ flow: action.flow, step: action.step, text: action.rule, why: action.why, layer: 'personal' }], kept, at, 'person', (n) => `p${Date.parse(at).toString(36).slice(-6)}${n}`, flows.map((f) => ({ name: f.name, steps: f.states.map((s) => s.id) })))
      const added = r.added[0]
      if (added === undefined) { $.ui.toast(`gemworks：${r.errors.join('；') || '没有记下'}`); return }
      const res = await $.request({ op: 'practice-add', practices: [added] }).catch(() => undefined)
      if (res === undefined || !res.ok) { $.ui.toast('gemworks：做法没有写进去'); return }
      if (res.practices !== undefined) await update($, practicesSlot, () => res.practices as unknown as GemworksJson)
      // The links were current but for this practice: they are again. Else the next theme run links every practice.
      const current = (await correctionsKept($))?.stale === false
      const linked = current ? linkKey((res.practices?.list ?? []).filter((p) => p.deleted !== true)) : ''
      const done = await $.request({ op: 'corrections-themes', answer: { assign: [], links: [{ theme: action.theme, practices: [added.id] }] }, linked }).catch(() => undefined)
      if (done !== undefined && done.ok && done.corrections !== undefined) await update($, correctionsSlot, () => done.corrections as unknown as GemworksJson)
      if (!current) $.clock.after(0, () => { void themeLedger($).catch(() => undefined) })
      return
    }
    case 'ledger-dismiss': {
      const res = await $.request({ op: 'corrections-dismiss', key: action.key, n: action.n }).catch(() => undefined)
      if (res !== undefined && res.ok && res.corrections !== undefined) await update($, correctionsSlot, () => res.corrections as unknown as GemworksJson)
      return
    }
    case 'work-unfold': await update($, workUnfoldedSlot, () => action.id); return
    // The triage's view, listed whole unless folded: an item's findings folded or not, a severity's, a word chosen before 确定.
    case 'triage-open': await update($, triageFoldedSlot, (was) => [...((was ?? []) as string[]).filter((i) => i !== action.item), ...(action.open ? [] : [action.item])]); return
    case 'triage-group': await update($, triageGroupsFoldedSlot, (was) => [...((was ?? []) as string[]).filter((g) => g !== action.group), ...(action.open ? [] : [action.group])]); return
    case 'triage-detail': await update($, triageDetailsSlot, (was) => [...((was ?? []) as string[]).filter((k) => k !== `${action.item}:${action.finding}`), ...(action.open ? [`${action.item}:${action.finding}`] : [])]); return
    // An item's parts listed under its row or folded; a part left for later chosen or not.
    case 'parts-open': await update($, partsOpenSlot, (was) => [...((was ?? []) as string[]).filter((i) => i !== action.id), ...(action.open ? [action.id] : [])]); return
    case 'part-choose': await update($, partsChosenSlot, (was) => [...((was ?? []) as string[]).filter((i) => i !== action.id), ...(action.on ? [action.id] : [])]); return
    // 拿出来做: the chosen parts left for later become the parts of a new item, at its flow's first step, whose questions
    // are answered once for all of them; its title the first part's, 等 n 条.
    case 'parts-take': {
      const items = await freshWorkItems($)
      const parent = items.find((i) => i.id === action.parent)
      const flow = (await coachFlowsKept($)).find((f) => f.name === parent?.flow)
      const parts = items.filter((i) => action.parts.includes(i.id) && i.parent === action.parent && i.status === 'held')
      if (parent === undefined || flow === undefined || parts.length === 0) return
      const at = await nowIso($)
      const made = takenOut(items, parts, at, await wordsNow($))
      await appendOwn($, (so) => takeOutEvents(parts, flow, made, at, currentTurn(so)))
      await update($, partsChosenSlot, (was) => ((was ?? []) as string[]).filter((i) => !action.parts.includes(i)))
      await loadProjectSessions($)
      signoffAfter($, [parent.id, made.id])
      return
    }
    // 放弃勾中的: the chosen parts given up; their item's sheet says so.
    case 'parts-drop': {
      const parts = (await freshWorkItems($)).filter((i) => action.parts.includes(i.id) && i.parent !== undefined && i.status !== 'dropped')
      if (parts.length === 0) return
      const at = await nowIso($)
      await appendOwn($, (so) => parts.map((p) => closeEvent(p, 'dropped', at, currentTurn(so))))
      await update($, partsChosenSlot, (was) => ((was ?? []) as string[]).filter((i) => !action.parts.includes(i)))
      await loadProjectSessions($)
      signoffAfter($, [...new Set(parts.map((p) => p.parent as string))])
      return
    }
    // A work item's brief: written by the bridge beside the record the session writes to, and named in the prompt box; the press sends nothing.
    case 'work-brief': {
      const t = await wordsNow($)
      const text = await briefFor($, action.id)
      const geml = await gemlDir($)
      if (text === undefined || geml === null) { $.ui.toast(t('简报没有生成')); return }
      const res = await $.request({ op: 'brief', id: action.id, text, geml })
      const path = res?.ok === true ? res.brief : undefined
      if (path === undefined) { $.ui.toast(t('简报没有生成')); return }
      const said = `${t('照这份简报做：@"{0}"', path)}\n`
      const filled = await $.prompt.fill({ text: said, mode: 'insert', as: 'draft' }).catch(() => undefined)
      $.ui.toast(filled?.isFilled === true ? told($, t, '已放进输入框，补上接下来要做的再发出', said, true) : t('简报已写到 {0}', path))
      return
    }
    case 'triage-choose': await update($, triageChoicesSlot, (was) => ({ ...((was ?? {}) as Record<string, string>), [`${action.item}:${action.finding}`]: action.verdict })); return
    // A work item's prompts: the sessions tab, showing only the turns that moved it.
    case 'session-item':
      await update($, sessionFlowSlot, () => action.id)
      if (action.id !== null) await update($, tabSlot, () => 'sessions')
      return
    // A proposal answered: accepted, the flow changes (the project's own); declined, it is not proposed again.
    case 'proposal-answer': {
      const list = await proposalsKept($)
      const p = list.find((x) => x.id === action.id)
      if (p === undefined) return
      if (action.yes) {
        if (p.kind === 'new-flow') await writeOwnFlow($, newFlow(p))
        else {
          const flow = (await coachFlowsKept($)).find((f) => f.name === p.flow)
          if (flow !== undefined) await writeOwnFlow($, applyToFlow(flow, p))
        }
      }
      await saveProposals($, list.map((x) => (x.id === p.id ? { ...x, status: action.yes ? 'accepted' as const : 'declined' as const } : x)))
      return
    }
    case 'proposal-skip': {
      const flow = (await coachFlowsKept($)).find((f) => f.name === action.flow)
      if (flow === undefined) return
      if (action.yes) await writeOwnFlow($, applyToFlow(flow, { kind: 'remove-step', remove: action.step }))
      const at = await nowIso($)
      const answered: Proposal = { id: `k${Date.parse(at).toString(36).slice(-6)}`, kind: 'remove-step', flow: action.flow, remove: action.step, why: '', at, by: 'gemworks', status: action.yes ? 'accepted' : 'declined' }
      await saveProposals($, [...(await proposalsKept($)), answered])
      return
    }
    // 改成规定: the model is asked, as the person's words, to write the rule; the rule tool takes it for this practice only.
    case 'practice-rule': {
      const practice = ((await practicesKept($))?.list ?? []).find((x) => x.id === action.id)
      const flow = (await coachFlowsKept($)).find((f) => f.name === practice?.flow)
      if (practice === undefined || flow === undefined) return
      const watch = action.watch === true
      await update($, pendingRuleSlot, () => pendingRule(practice.id, watch))
      await act($, { op: 'say', text: ruleAsk(practice, flow.title, flow.states.find((st) => st.id === practice.step)?.title ?? practice.step, watch) }, surface)
      return
    }
    // A flow shared with the team: its route (when the project changed it), its rules and its practices, into the repository's .gemworks/; the person commits.
    case 'flow-share': {
      const repo = await read($, rootSlot)
      const geml = await gemlDir($)
      const flow = (await coachFlowsKept($)).find((f) => f.name === action.flow)
      if (repo === null || geml === null || flow === undefined) return
      const t = await wordsNow($)
      // The rules are read first, the project's and the team's, before anything is written: what is written back must
      // not undo a press made on another session's board since, and a file that does not read whole is not written over.
      const fresh = await rulesFresh($)
      // A rule still on watch stays the project's: the team gets a rule once it holds, and without what it counted here.
      const mine = fresh.rules.filter((r) => r.flow === flow.name && r.layer === 'project' && r.watch !== true)
      const teamFile = `${repo}/.gemworks/rules.geml`
      const teamText = await $.fs.read(teamFile).then(String, () => null)
      const team = teamText !== null && hasRulesBlock(teamText) ? parseRules(teamText, 'team') : teamText === null && !(await $.fs.exists(teamFile).catch(() => true)) ? [] : null
      if (mine.length > 0 && (!fresh.read || team === null)) { $.ui.toast(t('规定文件读不全（是空的，或缺结尾的 ===），这次没有分享；修好或删掉它再试')); return }
      if (flow.diff !== undefined) await $.fs.write(`${repo}/.gemworks/flows/${flow.name}.geml`, flowText(flow))
      if (mine.length > 0 && team !== null) {
        await $.fs.write(teamFile, rulesText([...team, ...mine.map(sharedRule)]))
        await saveRules($, fresh.rules.map((r) => (mine.includes(r) ? sharedRule(r) : r)))
      }
      const ids = ((await practicesKept($))?.list ?? []).filter((p) => p.flow === flow.name && p.layer === 'project' && p.deleted !== true).map((p) => p.id)
      if (ids.length > 0) {
        const res = await $.request({ op: 'practice-share', ids }).catch(() => undefined)
        if (res !== undefined && res.ok && res.practices !== undefined) await update($, practicesSlot, () => res.practices as unknown as GemworksJson)
      }
      await loadGrowth($)
      $.ui.toast(t('已写进 .gemworks/，提交由你'))
      return
    }
    case 'flow-export': {
      const geml = await gemlDir($)
      const flow = (await coachFlowsKept($)).find((f) => f.name === action.flow)
      if (geml === null || flow === undefined) return
      const file = `${geml}/exports/flow-${flow.name}.geml`
      await $.fs.write(file, flowExport(flow, (await practicesKept($))?.list ?? [], await rulesKept($)))
      $.ui.toast((await wordsNow($))('已导出 {0}', file))
      return
    }
    case 'practice-share': {
      const res = await $.request({ op: 'practice-share', ids: [action.id] }).catch(() => undefined)
      if (res !== undefined && res.ok && res.practices !== undefined) await update($, practicesSlot, () => res.practices as unknown as GemworksJson)
      $.ui.toast((await wordsNow($))('已写进 .gemworks/，提交由你'))
      return
    }
    case 'practice-claude-md': {
      const practice = ((await practicesKept($))?.list ?? []).find((x) => x.id === action.id)
      if (practice === undefined) return
      await act($, { op: 'say', text: (await wordsNow($))('把做法「{0}」写进 CLAUDE.md：它每轮都要用。先把改动给我看，我批了再写；写好后用 practice 工具记一条 ref 指向那一段。', practice.text) }, surface)
      return
    }
    // A file imported, whichever gemworks export it is: one reader for every press that imports (the flow tab's field,
    // the sessions tab's 导入, which picks the file first). A session's export is carried on from in this session; a
    // flow's, or every flow in another project's .gemworks/flows, is a reference whose steps the project lacks are
    // offered back.
    case 'import-file': {
      const t = await wordsNow($)
      const home = (await $.env.get('HOME').catch(() => undefined)) ?? (await $.env.get('USERPROFILE').catch(() => undefined))
      const repo = await read($, rootSlot)
      const path = action.path !== undefined ? fullPath(action.path, home, repo) : await pickSessionExport($, t, home, repo)
      if (path === undefined) return
      const given = path.replace(/[\\/]+$/, '')
      let files: string[] = []
      try { files = [...(await $.fs.list(`${given}/flows`))].filter((en) => en.kind === 'file' && en.name.endsWith('.geml')).map((en) => `${given}/flows/${en.name}`) } catch { /* a file, not a directory */ }
      if (files.length === 0) {
        const text = await $.fs.read(given).then(String, () => undefined)
        if (text === undefined) { $.ui.toast(t('读不了 {0}', given)); return }
        const session = sessionExportOf(text)
        if (session !== undefined) { await carryOn($, t, given, session); return }
        files = [given]
      }
      const geml = await gemlDir($)
      if (geml === null) return
      const flows = await coachFlows($)
      const at = await nowIso($)
      const stamp = Date.parse(at).toString(36).slice(-6)
      let kept = await proposalsKept($)
      let taken = 0
      for (const file of files) {
        const text = await $.fs.read(file).then(String, () => undefined)
        const name = referenceName(file, 'ref')
        const ref = text !== undefined ? readCoachFlow(name, text) : undefined
        if (ref === undefined || text === undefined) continue
        taken++
        await $.fs.write(`${geml}/references/${name}.geml`, text)
        kept = [...kept, ...referenceProposals(ref, name, flows, kept, at, (n) => `f${stamp}${taken}${n}`)]
      }
      // Read: the field closes (the + opens it again); unread, it stays open for the path put right.
      if (taken === 0) { $.ui.toast(t('认不出这份导出：{0}（能导入的是导出的会话、导出的流程，或另一个项目的 .gemworks/）', given)); return }
      await update($, manualMenuSlot, () => null)
      await saveProposals($, kept)
      $.ui.toast(t('已导入 {0} 份参考，它有的步骤在流程页上提议', taken))
      return
    }
    case 'work-fold':
      await update($, workOpenSlot, (was) => [...((was ?? []) as string[]).filter((g) => g !== action.group), ...(action.open ? [action.group] : [])])
      return
    case 'tab': {
      await update($, tabSlot, () => action.tab)
      traceLine($, `tab is now ${action.tab}`)
      const filter = action.filter
      if (filter !== undefined) await update($, filterSlot, () => filter)
      // The outward actions let through, read when the tab that lists them is chosen: no session start pays for them.
      if (action.tab === 'tools') $.clock.after(0, () => { void outwardChanged($, {}).catch(() => undefined) })
      // The rules, read when the tab that shows them is chosen: a rule on watch counts in whichever session meets its call.
      if (action.tab === 'flow') $.clock.after(0, () => { void rulesFresh($).catch(() => undefined) })
      if (action.tab === 'sessions') {
        // Chosen anew, the sessions tab's memory and decisions start on their first page: a page kept from before is a tree the desktop may not take.
        await update($, decisionsShownSlot, () => 20)
        await update($, memoryShownSlot, () => 10)
        $.clock.after(0, () => { void loadMemory($) })
      }
      // The flow tab shows the ledger as it is now: other sessions write into it too.
      if (action.tab === 'flow') $.clock.after(0, () => { void loadCorrections($).catch(() => undefined) })
      // What the work made, read anew behind the tab (a project with no workflow has no board read to bring it):
      // the 产物 tab chosen from the tab bar starts on every work item's, newest first; the work items tab counts each one's.
      if (action.tab === 'made') await update($, madeViewSlot, () => MADE_VIEW)
      if (action.tab === 'made' || action.tab === 'items') $.clock.after(0, () => { void loadMade($) })
      return
    }
    // A work item's 产物 n: the 产物 tab with its own alone; × there shows every one's again.
    case 'made-item': {
      await update($, madeViewSlot, () => ({ ...MADE_VIEW, item: action.id }))
      if (action.id !== null) {
        await update($, tabSlot, () => 'made' as GemworksTab)
        $.clock.after(0, () => { void loadMade($) })
      }
      return
    }
    case 'made-kind': await update($, madeViewSlot, (was) => ({ ...(was ?? MADE_VIEW), kind: action.kind, shown: 0 })); return
    case 'made-more': await update($, madeViewSlot, (was) => ({ ...(was ?? MADE_VIEW), shown: Math.max(MADE_PAGE, was?.shown ?? 0) + MADE_PAGE })); return
    case 'memory-group': {
      await update($, memoryGroupSlot, () => action.group)
      await update($, memoryMenuSlot, () => null)
      await update($, memoryEditSlot, () => null)
      await update($, memoryShownSlot, () => 10)
      return
    }
    case 'memory-menu': await update($, memoryMenuSlot, () => action.file); await update($, memoryEditSlot, () => null); return
    case 'memory-edit': await update($, memoryEditSlot, () => action.file); return
    case 'memory-more': await update($, memoryShownSlot, () => action.shown); return
    case 'artifact-menu': await update($, artifactMenuSlot, () => action.key); return
    case 'open-file': await openFile($, action.path, action.reveal === true, surface); return
    case 'capture': await capture($, action.platform); return
    case 'filter': await update($, filterSlot, () => action.filter); return
    case 'expand': await update($, expandedSlot, () => action.entry); return
    case 'evidence': await update($, evidenceSlot, () => action.entry); return
    case 'fold':
      if (action.what === 'dropped') await update($, droppedOpenSlot, () => action.open)
      else if (action.what === 'held') await update($, heldOpenSlot, () => action.open)
      else if (action.what === 'docs') await update($, docsOpenSlot, () => action.open)
      else await update($, doneOpenSlot, () => action.open)
      return
    case 'tool-menu': await update($, toolMenuSlot, () => action.key); await update($, toolNamingSlot, () => null); return
    case 'tool-name': await update($, toolNamingSlot, () => action.key); return
    case 'tool-search': await update($, toolQuerySlot, () => action.query); return
    case 'tool-fold': await update($, toolsOpenSlot, (was) => {
      const list = new Set((((was as unknown) as string[] | null) ?? []))
      if (action.open) list.add(action.group); else list.delete(action.group)
      return [...list] as unknown as GemworksJson
    }); return
    case 'flow-state': await update($, flowStateSlot, () => action.id); return
    case 'session-open': await update($, openSessionSlot, () => action.id); return
    case 'sessions-more': await update($, sessionsAllSlot, () => action.all); return
    case 'pick-turn': {
      const was = ((await read($, pickedSlot)) as string[] | null) ?? []
      await update($, pickedSlot, () => (action.on ? (was.includes(action.id) ? was : [...was, action.id]) : was.filter((x) => x !== action.id)))
      return
    }
    case 'pick-clear': await update($, pickedSlot, () => [] as string[]); return
    case 'tidy': {
      await update($, tidyingSlot, () => action.on)
      if (!action.on) await update($, pickedSlot, () => [] as string[])
      return
    }
    case 'pick-after': {
      // Every turn after the newest one checked, but the one still running and those not yet known in the transcript.
      const [prompts, was] = await Promise.all([readPrompts($), read($, pickedSlot)])
      const checked = (was as string[] | null) ?? []
      const from = Math.max(...prompts.map((p, i) => (checked.includes(p.id) ? i : -1)))
      if (from < 0) return
      const live = (p: PromptRecord, i: number): boolean => i === prompts.length - 1 && p.did === undefined && p.backfilled !== true
      const after = prompts.filter((p, i) => i > from && !live(p, i)).map((p) => p.id)
      await update($, pickedSlot, () => [...checked, ...after.filter((id) => !checked.includes(id))])
      return
    }
    case 'decisions-more': await update($, decisionsShownSlot, () => action.shown); return
    case 'turns-more': await update($, turnsShownSlot, (n) => (typeof n === 'number' ? n : TURNS_SHOWN) + TURNS_SHOWN); return
    case 'session-flow': await update($, sessionFlowSlot, () => action.flow); return
    case 'session-run': await update($, sessionRunsSlot, (was) => {
      const list = new Set((((was as unknown) as string[] | null) ?? []))
      if (action.open) list.add(action.id); else list.delete(action.id)
      return [...list] as unknown as GemworksJson
    }); return
    // A turn unfolds the moment it is pressed (its answer reads in after), and the one unfolded before folds.
    case 'expand-turn': {
      await update($, expandedTurnSlot, () => (action.id === null ? null : { id: action.id, answer: null }) as unknown as GemworksJson)
      if (action.id === null) return
      const p = (await readPrompts($)).find((x) => x.id === action.id)
      const answer = p === undefined ? '' : (await answerOf($, p)) ?? ''
      await update($, expandedTurnSlot, (was) => (((was as unknown) as { id?: string } | null)?.id === action.id ? { id: action.id, answer } : was) as unknown as GemworksJson)
      return
    }
    default: break
  }
  const t = await wordsNow($)
  // A press that cannot be taken back asks first, with its own words.
  const confirm = 'confirm' in action ? action.confirm : undefined
  if (confirm !== undefined) {
    let answer: string
    try { answer = await $.ui.ask(confirm.question, [confirm.yes, t('取消')]) } catch { return }
    if (answer !== confirm.yes) return
  }
  const root = await read($, rootSlot)
  const through = async (op: BridgeOp, timeout = BRIDGE_TIMEOUT_MS): Promise<BridgeResponse | undefined> => {
    const res = await $.request(op, timeout)
    if (res !== undefined && !res.ok) $.ui.toast(`gemworks：${res.error.replace(/^gemworks: /, '')}`)
    return res
  }
  switch (action.op) {
    // A step the project took out of the shipped flow, put back where it stood; kept as a proposal accepted, so the flow's growth lists it.
    case 'flow-step-back': {
      const flow = (await coachFlowsKept($)).find((f) => f.name === action.flow)
      const m = flow?.missing?.find((x) => x.id === action.step)
      if (flow === undefined || m === undefined) return
      const step = { id: m.id, title: m.title, need: m.need, judge: m.judge, prevents: m.prevents }
      await writeOwnFlow($, applyToFlow(flow, { kind: 'add-step', after: m.after, step }))
      const at = await nowIso($)
      const back: Proposal = { id: `b${Date.parse(at).toString(36).slice(-6)}`, kind: 'add-step', flow: action.flow, after: m.after, step, why: t('从参考加回来'), at, by: 'reference', status: 'accepted' }
      await saveProposals($, [...(await proposalsKept($)), back])
      return
    }
    // 开始拦, 删除 (asked first) on a rule on watch: the project's own rule, read again first, since each call it would
    // have held is counted on disk. Only the rule on watch is changed: one that holds, were it to share the id, stays.
    case 'rule-hold':
    case 'rule-delete': {
      const fresh = await rulesFresh($)
      const pressed = (r: Rule): boolean => r.id === action.id && r.layer === 'project' && r.watch === true
      if (!fresh.read) { $.ui.toast(t('规定文件读不全（是空的，或缺结尾的 ===），没有改动；修好或删掉它再试')); return }
      if (!fresh.rules.some(pressed)) return
      await saveRules($, action.op === 'rule-hold' ? fresh.rules.map((r) => (pressed(r) ? holding(r) : r)) : fresh.rules.filter((r) => !pressed(r)))
      return
    }
    // A person's option: taken on its own work item, then put in the prompt box in their words, so the model hears what they chose once they send it.
    case 'advance': {
      const res = await $.request({ op: 'advance', to: action.to }, BRIDGE_TIMEOUT_MS, action.file)
      if (res !== undefined && !res.ok) $.ui.toast(`gemworks：${res.error.replace(/^gemworks: /, '')}`)
      await loadBoard($)
      if (res?.ok === true && action.say !== undefined && (await pressSay($, t, action.say)) === 'filled') $.ui.toast(t('已放进输入框，回车发出'))
      return
    }
    case 'mark': await through({ op: 'mark', variable: action.variable, checked: action.checked }); await loadBoard($); return
    case 'bind': await through({ op: 'bind', id: action.id }); await loadBoard($); return
    case 'pause': await through({ op: 'pause' }); await loadBoard($); return
    case 'resume': await through({ op: 'resume' }); await loadBoard($); return
    case 'refresh': await loadBoard($); return
    case 'learn':
      await through({ op: 'learn', lessons: action.lessons, tool: '', input: {}, cwd: root ?? '' })
      await update($, toolMenuSlot, () => null)
      await update($, toolNamingSlot, () => null)
      await loadBoard($)
      return
    // Taken out of the dictionary: asked about again before it runs.
    case 'outward-forget': await outwardChanged($, { forget: [action.key] }); return
    case 'pass-once':
      await update($, passesSlot, (was) => [...new Set([...((((was as unknown) as string[] | null) ?? [])), ...action.keys])] as unknown as GemworksJson)
      $.ui.toast(t('放行一次'))
      return
    case 'retry': await $.restart(); await loadBoard($); return
    // Going back is the person's, asked once more: the recorded state changes, nothing that was done is undone.
    case 'rollback': {
      const state = (await readBoard($))?.timeline.find((e) => e.kind === 'snapshot' && e.rev === action.rev)
      const where = state !== undefined && state.kind === 'snapshot' ? state.state : '?'
      let answer: string
      try { answer = await $.ui.ask(t('回到第 {0} 条修订（{1}）？只改记下的阶段和变量，已经做了的事不会撤销。', action.rev, where), [t('回到这里'), t('取消')]) } catch { return }
      if (answer !== t('回到这里')) return
      await update($, expandedSlot, () => null)
      await through({ op: 'rollback', rev: action.rev })
      await loadBoard($)
      return
    }
    case 'new-item': {
      const res = await through({ op: 'new-item', path: action.path, title: action.title, text: action.text })
      if (res?.ok === true) {
        $.ui.toast(t('已记成事项'))
        if (action.dismiss !== undefined) await act($, { op: 'dismiss', key: action.dismiss }, surface)
      }
      await loadBoard($)
      return
    }
    case 'judge-yes': {
      const j = (await read($, judgedSlot)) as unknown as Judgement | null
      if (j === null || j.taken) return
      const undo = await takeOption($, j.option)
      await update($, judgedSlot, () => ({ ...j, taken: true, ...(undo !== undefined ? { undo } : {}) }) as unknown as GemworksJson)
      return
    }
    case 'judge-pick': {
      const j = (await read($, judgedSlot)) as unknown as Judgement | null
      const pick = j?.alternatives?.[action.n - 1]
      if (j === null || j.taken || pick === undefined) return
      const undo = await takeOption($, pick)
      await update($, judgedSlot, () => ({ ...j, option: pick, alternatives: [], taken: true, ...(undo !== undefined ? { undo } : {}) }) as unknown as GemworksJson)
      return
    }
    case 'judge-no': await update($, judgedSlot, () => null); return
    case 'judge-undo': {
      const j = (await read($, judgedSlot)) as unknown as Judgement | null
      await update($, judgedSlot, () => null)
      if (j?.undo === undefined) return
      const res = await $.request({ op: 'rollback', rev: j.undo.rev }, BRIDGE_TIMEOUT_MS, j.undo.file)
      await loadBoard($)
      $.ui.toast(res?.ok === true ? t('已撤销') : `gemworks：${res !== undefined && !res.ok ? res.error.replace(/^gemworks: /, '') : t('撤销')}`)
      return
    }
    case 'dismiss':
    case 'undismiss': {
      const was = await dismissedOf($)
      const nextOnes = action.op === 'dismiss' ? [...new Set([...was, action.key])] : was.filter((k) => k !== action.key)
      await update($, dismissedSlot, () => nextOnes as unknown as GemworksJson)
      try { await $.store.set(`dismissed:${root ?? ''}`, nextOnes as unknown as GemworksJson) } catch { /* the session keeps its own */ }
      return
    }
    case 'flow-switch': {
      await update($, flowSwitchSlot, () => action.open)
      if (action.open && (await read($, workflowsSlot)) === null) await loadWorkflows($)
      return
    }
    case 'export': {
      // A session's record as GEML, where the person says: asked in the engine's own dialog, a folder or a file typed under
      // Other as a path. Nothing to export says so before asking; a dismissed dialog does nothing. The file is linked under the session.
      const t = await wordsNow($)
      const which = action.session
      // A press takes the last export's line away: what stands under a session after it is what this press wrote, if anything.
      await update($, exportedSlot, () => null)
      const s = await sessionDoc($, which, 'geml')
      if (s === undefined) return
      // The places offered: the person's exports folder first, which every project's 导入 looks in; then the home's
      // Downloads and desktop where it has them, else the home itself.
      const home = (await $.env.get('HOME').catch(() => undefined)) ?? (await $.env.get('USERPROFILE').catch(() => undefined))
      const has = async (dir: string): Promise<boolean> => home !== undefined && (await $.fs.exists(`${home}/${dir}`).catch(() => false))
      const [downloads, desktop] = await Promise.all([has('Downloads'), has('Desktop')])
      const places: (readonly [string, string])[] = [
        [t('导出目录 ~/.gemworks/exports/'), '~/.gemworks/exports'],
        ...(downloads ? [[t('下载 ~/Downloads'), '~/Downloads'] as const] : []),
        ...(desktop ? [[t('桌面 ~/Desktop'), '~/Desktop'] as const] : []),
      ]
      // The dialog takes two options at least.
      if (places.length < 2) places.push([t('主目录 ~'), '~'])
      const question = s.label !== undefined ? t('把会话「{0}」导出到哪？', s.label) : t('把本会话导出到哪？')
      let answer: string
      try { answer = (await $.ui.ask(question, { options: places.map(([label]) => label), header: t('导出') })).trim() } catch { return }
      // The desktop dialog answers a skip, a dismissal or a message sent instead with sentences of its own ("[No preference]"),
      // not a rejection. So typed text is a place only when it is a path (pathTyped, its quotes taken off) — never by
      // matching those sentences, which belong to the host and to whatever language and version it is.
      const to = places.find(([label]) => label === answer)?.[1] ?? pathTyped(answer)
      if (to === undefined) return
      await update($, exportedForSlot, () => which)
      await exportSession($, 'text', 'geml', { name: s.name, text: s.text, to })
      return
    }
    case 'dialog': await openDialog($, action.dialog); return
    case 'open-board': {
      $.clock.after(0, () => { void loadMemory($) })
      const expand = action.expand
      if (expand !== undefined) await update($, manualExpandedSlot, () => [...expand])
      if (action.tab === 'flow') $.clock.after(0, () => { void rulesFresh($).catch(() => undefined) })
      const opened = await openBoard($, action.tab)
      if (!opened.isPlaced) $.ui.toast(boardText(opened.reason))
      return
    }
    case 'use': await through({ op: 'use', workflow: action.workflow }, SLOW_TIMEOUT_MS); await loadWorkflows($); await loadBoard($); return
    case 'add': {
      const res = await through({ op: 'add', workflow: action.workflow }, SLOW_TIMEOUT_MS)
      if (res?.ok && res.added !== undefined) $.ui.toast(t('已添加 {0}', res.added.name))
      await loadWorkflows($); await loadBoard($)
      return
    }
    case 'import': {
      const res = await through({ op: 'import', path: action.path }, SLOW_TIMEOUT_MS)
      if (res?.ok && res.added !== undefined) $.ui.toast(t('已导入 {0}', res.added.name))
      await loadWorkflows($); await loadBoard($)
      return
    }
    case 'setting': {
      const changed = withSetting(await readSettings($), action.key, action.value)
      settingsStored = changed
      await update($, settingsSlot, () => changed as unknown as GemworksJson)
      try { await $.store.set(STORE_SETTINGS, changed) } catch { /* read-only store */ }
      return
    }
    // A press in the person's words goes in the prompt box for their Enter: the band's moment ends here. What it decided
    // waits for the prompt to be sent as it stood, and goes into the record with it as the person's own (pressSent).
    case 'say': {
      // A card put away goes first, so it leaves at once rather than showing the press under way.
      if (action.dismiss !== undefined) await act($, { op: 'dismiss', key: action.dismiss }, surface)
      if (action.toast !== undefined) $.ui.toast(action.toast)
      // Until it enters, the card says 排队中 (回车发送, where it waits in the box) in place of its buttons; a press whose
      // card was put away leaves nothing to show.
      const how = await pressSay($, t, action.text, action.decisions ?? [], async (h) => {
        if (action.dismiss !== undefined || h === 'said') return
        await setQueued($, (q) => [...q.filter((x) => x.text !== action.text), ...(h === 'none' ? [] : [{ text: action.text, entered: false, ...(h === 'sent' ? { sent: true } : {}) }])])
      })
      if (how === false) return
      await attentionOnPrompt($, action.text, false)
      return
    }
    // One of several asks answered: kept, the band moves to the next; the last answer puts them all in the prompt box as the person's words.
    case 'pick': {
      const a = await readAttention($)
      if (a === null || a.consumed) return
      const asks = (a.asks ?? []).map((q) => q.question)
      if (asks.length === 0) return
      const picks = asks.map((_, i) => (i === action.index ? action.answer : a.picks?.[i] ?? null))
      if (picks.some((p) => p === null)) { await update($, attentionSlot, () => ({ ...a, picks }) as unknown as GemworksJson); return }
      await update($, attentionSlot, () => ({ ...a, picks }) as unknown as GemworksJson)
      const decided = asks.flatMap((q, i) => { const p = picks[i]; return typeof p === 'string' && !isDeferral(p) ? [`${q}：${p}`] : [] })
      await act($, { op: 'say', text: picksText(asks, picks), ...(decided.length > 0 ? { decisions: decided } : {}) }, surface)
      return
    }
    // A slash command (重载插件): put in the prompt box for the person's Enter, never run by the module itself.
    case 'command': {
      const typed = `/${action.command}`
      $.ui.toast((await fillPrompt($, typed, 'replace')) ? t('回车执行 {0}', typed) : `gemworks：${typed}`)
      return
    }
    case 'copy': {
      const r = await $.ui.copy({ text: action.text, ...(surface !== undefined ? { surface: surface as never } : {}) })
      $.ui.toast(r.isCopied ? t('已复制') : `gemworks：${r.reason}`)
      return
    }
    case 'switch-file': {
      await update($, lastFileSlot, () => action.file)
      const res = await through({ op: 'status' })
      await loadBoard($)
      // Coming back to a work item is the person's word too: the model hears which one once they send it.
      if (res?.ok === true && action.say !== undefined && (await pressSay($, t, action.say)) === 'filled') $.ui.toast(t('已放进输入框，回车发出'))
      return
    }
    case 'use-decision': {
      const text = `${t('参照 {0}：{1}', action.from, action.text)}\n`
      const filled = await $.prompt.fill({ text, mode: 'insert', as: 'draft' }).catch(() => undefined)
      if (filled?.isFilled !== true) $.ui.toast(t('放不进输入框'))
      else if (!$.can.fill) $.ui.toast(told($, t, '', text, true))
      return
    }
    // The conversation scrolls to the prompt's row, by the id the host gave it (session.append); a press is the person's own input, which is when a transcript row may move.
    case 'locate': {
      const p = (await readPrompts($)).find((x) => x.id === action.id)
      // The desktop app draws the conversation itself and no plugin scrolls it: the turn unfolds on the session tab instead.
      if (surface !== undefined && surface !== 'terminal') {
        if (p === undefined) return
        const answer = (await answerOf($, p)) ?? ''
        await update($, expandedTurnSlot, () => ({ id: p.id, answer }) as unknown as GemworksJson)
        await update($, tabSlot, () => 'sessions')
        return
      }
      if (p?.uuid === undefined) { $.ui.toast(t('这条 prompt 在对话里的位置还不知道')); return }
      let deny: string | undefined
      try { deny = (await $.ui.scroll({ to: { requestId: p.uuid }, block: 'start' })).deny } catch (err) { deny = reasonOf(err) }
      if (deny !== undefined) $.ui.toast(t('对话没有滚到那一处：{0}', deny))
      return
    }
    // One memory's hook rewritten, or the memory taken out after a yes: the bridge answers the memory as it now stands.
    case 'memory-set':
    case 'memory-delete': {
      const list = (await read($, memorySlot)) as MemoryList | null
      const title = list?.entries.find((x) => x.file === action.file)?.title ?? action.file
      if (action.op === 'memory-delete') {
        let answer: string
        try { answer = await $.ui.ask(t('删除「{0}」？会先放进回收站；下一个会话起不再读它。', title), [t('删除'), t('取消')]) } catch { return }
        if (answer !== t('删除')) return
      }
      const res = await $.request(action.op === 'memory-set' ? { op: 'memory-set', file: action.file, hook: action.hook } : { op: 'memory-delete', file: action.file }, SLOW_TIMEOUT_MS)
      if (res === undefined || !res.ok || res.memory === undefined) { $.ui.toast(t('没改成：{0}', res !== undefined && !res.ok ? res.error : title)); return }
      const memory = res.memory
      await update($, memorySlot, () => memory)
      await update($, memoryEditSlot, () => null)
      if (action.op === 'memory-delete') await update($, memoryMenuSlot, () => null)
      $.ui.toast(action.op === 'memory-set' ? t('已改：{0}。下一个会话起生效', title) : t('已删除：{0}。下一个会话起生效', title))
      return
    }
    // The checked turns, named to the script by their record ids so the model matches nothing by hand: one new session, or gone.
    case 'split-picked': {
      const [known, was] = await Promise.all([readPrompts($), read($, pickedSlot)])
      const checked = (was as string[] | null) ?? []
      // A message typed mid-turn has no row id of its own until the transcript is read: learned from its queued record (same words, near in time).
      let prompts = known
      const unknown = known.filter((p) => checked.includes(p.id) && p.uuid === undefined)
      if (unknown.length > 0) {
        const session = await $.session.id().catch(() => '')
        const res = session !== '' ? await $.request({ op: 'turn-ids', session }, SLOW_TIMEOUT_MS).catch(() => undefined) : undefined
        const messages = res !== undefined && res.ok && res.backfill !== undefined && 'uuids' in res.backfill ? res.backfill.messages ?? [] : []
        const used = new Set(known.flatMap((p) => (p.uuid !== undefined ? [p.uuid] : [])))
        const learned = new Map<string, string>()
        for (const p of unknown) {
          const near = messages.filter((m) => !used.has(m.uuid) && m.text.trim() === p.text.trim() && Math.abs(Date.parse(m.at) - Date.parse(p.at)) < QUEUED_MATCH_MS)
            .sort((a, b) => Math.abs(Date.parse(a.at) - Date.parse(p.at)) - Math.abs(Date.parse(b.at) - Date.parse(p.at)))[0]
          if (near !== undefined) { learned.set(p.id, near.uuid); used.add(near.uuid) }
        }
        if (learned.size < unknown.length) { $.ui.toast(t('有 {0} 条在对话记录里找不到，没有交给模型', unknown.length - learned.size)); return }
        const withIds = (list: PromptRecord[]): PromptRecord[] => list.map((p) => (learned.has(p.id) ? { ...p, uuid: learned.get(p.id) as string } : p))
        await update($, promptsSlot, (w) => withIds(((w as unknown) as PromptRecord[] | null) ?? []) as unknown as GemworksJson)
        $.clock.after(0, () => { void storePrompts($) })
        prompts = withIds(known)
      }
      const picked = prompts.filter((p) => checked.includes(p.id) && p.uuid !== undefined)
      if (picked.length === 0) return
      const n = picked.length
      const question = action.remove ? t('删除选中的 {0} 轮？会先备份，可恢复；重启应用后才看不到。', n) : t('把选中的 {0} 轮拆到一个新会话？会先备份；重启应用后生效。', n)
      const yes = action.remove ? t('删除') : t('拆分')
      let answer: string
      try { answer = await $.ui.ask(question, [yes, t('取消')]) } catch { return }
      if (answer !== yes) return
      const script = `${$.plugin.root}/skills/split-session/split-session.mjs`
      const uuids = picked.map((p) => p.uuid as string).join(',')
      const lines = picked.map((p) => `${hhmm(p.at)}「${promptLine(p.text, 40)}」`).join('、')
      const text = action.remove
        ? t('用 gemworks:split-session skill（脚本 {0}）：用 remove --uuids {1} 删掉这 {2} 轮：{3}（不建新会话）。先加 --dry-run 核对是这几轮，再删；删完再 list 核对，然后汇报。', script, uuids, n, lines)
        : t('用 gemworks:split-session skill（脚本 {0}）：用 split --uuids {1} 把这 {2} 轮拆到一个新会话：{3}。标题概括这些轮的内容。先加 --dry-run 核对是这几轮，再拆；拆完再 list 核对，然后汇报。', script, uuids, n, lines)
      const how = await handOn($, t, text)
      if (how === false) return
      await update($, pickedSlot, () => [] as string[])
      $.ui.toast(handedToast($, t, how, text))
      return
    }
    // Moving turns out of the session is the split-session skill's work, done by the model in a turn of its own: the person says yes here, the prompt names the turn by its time and first line and the skill's script by its path.
    case 'split':
    case 'remove': {
      const p = (await readPrompts($)).find((x) => x.id === action.id)
      if (p === undefined) return
      const question = action.op === 'split' ? t('把这一轮及之后的轮次拆到新会话？最后一轮留下，会先备份；重启应用后生效。') : t('删除这一轮？会先备份，可恢复；重启应用后才看不到。')
      const yes = action.op === 'split' ? t('拆分') : t('删除')
      let answer: string
      try { answer = await $.ui.ask(question, [yes, t('取消')]) } catch { return }
      if (answer !== yes) return
      const script = `${$.plugin.root}/skills/split-session/split-session.mjs`
      const line = promptLine(p.text, 60)
      const text = action.op === 'split'
        ? t('用 gemworks:split-session skill（脚本 {0}）：先 list，找到 {1} 发的「{2}」那一轮，把它和之后的轮次（最后一轮除外）拆到新会话，标题概括这些轮的内容；拆完再 list 核对，然后汇报。', script, hhmm(p.at), line)
        : t('用 gemworks:split-session skill（脚本 {0}）：先 list，找到 {1} 发的「{2}」那一轮，用 remove 只删掉这一轮（不建新会话）；删完再 list 核对，然后汇报。', script, hhmm(p.at), line)
      const how = await handOn($, t, text)
      if (how !== false) $.ui.toast(handedToast($, t, how, text))
      return
    }
    case 'close-item': {
      const where = action.worktree !== undefined ? t('worktree {0} 和分支 {1}', action.worktree, action.id) : t('分支 {0}', action.id)
      let answer: string
      try { answer = await $.ui.ask(t('删掉 {0}？提交都在 main 里才删，远端分支不动。', where), [t('收尾'), t('取消')]) } catch { return }
      if (answer !== t('收尾')) return
      const steps = action.worktree !== undefined
        ? t('收尾工作项 {0}：先用 git branch --merged 确认它的提交都在 main 里；再 git worktree remove {1}（不加 --force，有没提交的改动就停下告诉我）；然后 git branch -d {0}（用 -d，不用 -D）；远端分支不动。做完汇报。', action.id, action.worktree)
        : t('收尾工作项 {0}：先用 git branch --merged 确认它的提交都在 main 里；然后 git branch -d {0}（用 -d，不用 -D）；远端分支不动。做完汇报。', action.id)
      const how = await handOn($, t, steps)
      if (how !== false) $.ui.toast(handedToast($, t, how, steps))
      return
    }
    case 'share': await share($, action.what, action.how, action.strip, surface, action.flow); return
    // A pick in the share dialog changes the dialog, nothing else.
    case 'share-pick': {
      const { op: _op, ...pick } = action
      await update($, shareSlot, (was) => ({ ...(((was as unknown) as Record<string, unknown> | null) ?? { what: 'status', how: 'copy', strip: true }), ...pick }) as unknown as GemworksJson)
      return
    }
    default: return
  }
}

// ─── critique
// The expert critique (core/critique.ts): the lenses read through the bridge, the brief that tells the model to run
// them once an item's critique is due, the findings tool, the findings still waiting on the person, and their triage
// on the work items tab.
export async function waitingTriage($: BoardHost, id: string): Promise<PendingTriage | undefined> {
  return pendingTriage(((await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null) ?? [], await workItems($)).find((x) => x.item.id === id)
}

/** The critique's lenses, from the bridge, read once a session; none when it does not answer. */
export async function loadOutward($: BoardHost, change: { allow?: string[]; forget?: string[] } = {}): Promise<string[] | null> {
  const res = await $.request({ op: 'outward', ...change })
  if (res === undefined || !res.ok || res.outward === undefined) return null
  const list = res.outward
  await update($, outwardSlot, () => list)
  return list
}

/** The keys let through, as last read: none until they are. */
export async function outwardKept($: BoardHost): Promise<string[]> {
  return (await read($, outwardSlot)) ?? []
}

/**
 * Whether the session draws anywhere a question can be put: `surfaces()` is empty in a `-p` run; an engine from before
 * it says the same with `surface()`, null where nothing draws; one with neither is taken to have someone there. Not
 * session.start's isInteractive, which is false for the desktop app's sessions too.
 */
export const bar = (color: string, opacity: number, dash = ''): string =>
  `<svg ${SVG_XMLNS} width="3" height="2000" viewBox="0 0 3 2000" preserveAspectRatio="none"><line x1="1.5" y1="0" x2="1.5" y2="2000" stroke="${color}" stroke-opacity="${opacity}" stroke-width="3"${dash !== '' ? ` stroke-dasharray="${dash}"` : ''}/></svg>`
export const goneOnKept = async ($: BoardHost): Promise<GoneOn[]> => ((await read($, goneOnSlot)) as unknown as GoneOn[] | null) ?? []
/** The work item the person's own turn took up, as it stood then (coach.ts Doing): 我在做 in place of 好，做吧 until that turn ends. */
export const doingKept = async ($: BoardHost): Promise<Doing | null> => (await read($, doingSlot)) as unknown as Doing | null
/** The proposals to change the flows (growth.ts), and the rules (the project's and the team's): null until read. */
export const readQueued = async ($: BoardHost): Promise<Queued[]> => ((await read($, queuedSlot)) as unknown as Queued[] | null) ?? []
export async function setQueued($: BoardHost, f: (was: Queued[]) => Queued[]): Promise<void> {
  await update($, queuedSlot, (was) => f(((was as unknown) as Queued[] | null) ?? []) as unknown as GemworksJson)
  $.ui.invalidate('ui.render')
}

/** A start that got no answer is tried again on a tool call or a prompt, at most this often. */
export const STORE_SETTINGS = 'settings'
/** The Node an earlier start found (findNode), tried first: finding one runs a shell and each candidate. */
export const reasonOf = (err: unknown): string => (err instanceof Error ? err.message : String(err)).replace(/^gemworks: /, '')

/** The new item parts are taken out into: an id no item has, the first part's title (等 N 条 with more), their titles its goal. */
export function takenOut(items: readonly WorkItem[], parts: readonly WorkItem[], at: string, t: T): { id: string; title: string; goal: string } {
  const stamp = Date.parse(at).toString(36).slice(-6)
  let n = 0
  while (items.some((i) => i.id === `${stamp}${n}`)) n++
  const first = parts[0]?.title ?? ''
  return { id: `${stamp}${n}`, title: parts.length > 1 ? t('{0} 等 {1} 条', first, parts.length) : first, goal: parts.map((p) => p.title).join(t('、')) }
}

export async function nowIso($: BoardHost): Promise<string> { return new Date(await $.clock.now()).toISOString() }

export async function readShell($: BoardHost): Promise<ShellStatus | null> {
  return (await read($, shellSlot)) as unknown as ShellStatus | null
}
export async function readBoard($: BoardHost): Promise<BoardData | null> { return (await read($, boardSlot)) as unknown as BoardData | null }
export async function readPrompts($: BoardHost): Promise<PromptRecord[]> { return ((await read($, promptsSlot)) as unknown as PromptRecord[] | null) ?? [] }
/**
 * The settings live in the store every session shares; this session reads them again at most every five seconds
 * (and at each prompt, which sets settingsReadAt back), so a switch turned in another session reaches this one
 * without a restart. The engine tells no session that the store changed. Until the first read, or when the store
 * cannot be read, the session's own copy stands.
 */
export let settingsReadAt = 0
export let settingsStored: Settings | undefined

/** The settings read again on the next look: another session may have changed them. `forget`: this session's copy goes too. */
export function settingsStale(forget = false): void {
  settingsReadAt = 0
  if (forget) settingsStored = undefined
}
export const SETTINGS_FRESH_MS = 5_000

export async function readSettings($: BoardHost): Promise<Settings> {
  const now = await $.clock.now().catch(() => Date.now())
  if (settingsReadAt === 0 || now - settingsReadAt >= SETTINGS_FRESH_MS) {
    settingsReadAt = now
    try { const stored = await $.store.get(STORE_SETTINGS); if (stored !== undefined) settingsStored = settingsFrom(stored) } catch { /* the copy stands */ }
  }
  // The copy is read every time, so a drawing still redraws when this session changes a setting.
  const own = await read($, settingsSlot)
  return settingsStored ?? settingsFrom(own)
}

/** The words in the language chosen: the setting, else the CLI's locale, else the host's LANG. */
export async function wordsNow($: BoardHost): Promise<T> {
  // Read at once: every drawing starts here, and each read is a trip to the host.
  const [s, shell, locale] = await Promise.all([readSettings($), readShell($), read($, localeSlot)])
  return wordsFor(langOf(s.language, shell?.locale ?? locale ?? undefined))
}

/**
 * Node ≥ 22: on the session's PATH; else where a shell finds it — a login
 * shell on Unix (the app's own PATH may lack what the shell's profile adds),
 * `where` through cmd.exe on Windows; the one that is not this OS's fails at
 * once — else in the places the installers put it; or why there is none.
 * The first candidate that answers with a new enough version is the one.
 */
export let turnBusy = false

/** Whether a turn of this session runs now, as the host's turn hooks tell it. */
export function setTurnBusy(busy: boolean): void { turnBusy = busy }
/** This turn, on the main thread: whether a call changed something (wrote, ran, published, asked), and whether its work items were reported or asked for once already. */
export async function loadMade($: BoardHost): Promise<void> {
  const res = await $.request({ op: 'made' }, SLOW_TIMEOUT_MS).catch(() => undefined)
  if (res !== undefined && res.ok && res.made !== undefined) { const made = res.made; await update($, madeAllSlot, () => made as unknown as GemworksJson) }
}

export async function loadBoard($: BoardHost): Promise<string | null> {
  // 全部产物 is read beside the board while the board is up on the work items tab: no workflow has no board, and still made things.
  const shown = ['items', 'made'].includes((await read($, tabSlot)) as string) && (await $.ui.panes().catch(() => [])).some((p) => p.id === BOARD_ID)
  const [res] = await Promise.all([$.request({ op: 'board' }, SLOW_TIMEOUT_MS), shown ? loadMade($) : Promise.resolve()])
  const failure = boardFailure(res, await read($, problemSlot), await wordsNow($)) ?? null
  await update($, boardProblemSlot, () => failure)
  if (res !== undefined && res.ok && res.board !== undefined) {
    const board = res.board
    await update($, boardSlot, () => board as unknown as GemworksJson)
  }
  await notifyInbox($)
  return failure
}

// ---- what needs the person now (attention.ts) ---------------------------------------------

/** The last reply as the band keeps it. `consumed`: the person has answered it; its asks no longer lead. */
/** `picks`: the answers given so far to the reply's several asks, by their place; said together once all are given. */
/** `asks`: the questions the model registered in the turn the reply ends (the ask tool); none, and a question in the reply is only a hint. */
export interface Attention { reply: string; replyAt: number; memory: AttentionMemory; consumed: boolean; picks?: (string | null)[]; asks?: Asked[] }
export async function readAttention($: BoardHost): Promise<Attention | null> { return (await read($, attentionSlot)) as unknown as Attention | null }

/** The repository's facts for the band, with the reload a command made due. */
export async function factsNow($: BoardHost): Promise<AttentionFacts> {
  const [kept, reload, shell, running] = await Promise.all([read($, factsSlot), read($, reloadSlot), readShell($), read($, versionSlot)])
  const f = (kept as unknown as AttentionFacts | null) ?? NO_FACTS
  // The version this module was loaded as, and the one the folder holds now (the CLI reads it on every request).
  const synced = shell?.versions?.gemworks
  const differ = typeof running === 'string' && running !== '' && synced !== undefined && synced !== '' && synced !== running
  return reload || differ ? { ...f, reload: true, ...(differ ? { versions: { running, synced } } : {}) } : f
}

/** What the band and the board's 此刻 show now: the lead, the standing steps, the memory, the line. Reads only. */
export async function attentionNow($: BoardHost, t: T) {
  // Everything at once: the band and the board's 此刻 wait on the slowest read, not on the sum of them.
  const [a, facts, now, clients, origin, dismissed] = await Promise.all([readAttention($), factsNow($), $.clock.now(), read($, clientsSlot), read($, originSlot), dismissedOf($)])
  const reply = a !== null && !a.consumed ? a.reply : ''
  const memory = a?.memory ?? NO_MEMORY
  // A reload is the machine's: over a remote connection it is named with no button.
  const remote = remoteInPlay({ clients: (clients as unknown as AttachedClient[] | null) ?? [], ...(origin !== null ? { origin } : {}) })
  // A branch or a pull request the person holds back raises no card: it waits under 已暂缓.
  const standing = standingOf(reply, facts, now, t, { reloadHere: !remote, restart: !$.can.fill }).filter((s) => !dismissed.includes(s.key))
  const { branches, prs } = heldSteps(dismissed, facts)
  const held = { branches, prs }
  const lead = a === null || a.consumed ? null : leadOf({ reply, standing, memory, picks: a.picks ?? [], ...(a.asks !== undefined ? { asked: a.asks } : {}), t })
  const line = bandLine({ lead, standing, memory, reply, awayMs: a === null ? null : now - a.replyAt, t })
  return { attention: a, reply, standing, memory, lead, line, held }
}

/**
 * The person's prompt ends the band's moment: its memory moves on (what led, how long each step has waited), the
 * questions the prompt answers are settled, and what changed in the repository since the reply is news for the model, so the person need
 * not say it. Answers the context lines to add.
 */
export async function attentionOnPrompt($: BoardHost, said: string, typed = true): Promise<string[]> {
  try {
    const t = await wordsNow($)
    const now = await attentionNow($, t)
    const a = now.attention
    if (a === null) return []
    if (!a.consumed) {
      const memory = remember(a.memory, { standing: now.standing, lead: now.lead })
      await update($, attentionSlot, () => ({ ...a, memory, consumed: true }) as unknown as GemworksJson)
      // What it did not answer stays for the next reply's band. When the person typed, a small model reads which of the
      // open questions the prompt settles, answered or left behind (judgeOpenAsks); a pressed step settles only what it names.
      const open = openAfter(a.asks ?? [], a.picks ?? [], said)
      await update($, leftAsksSlot, () => open)
      const settled = (a.asks ?? []).filter((q) => !open.some((x) => x.question === q.question)).map((q) => q.question)
      const before = ((await read($, answeredSlot)) as string[] | null) ?? []
      await update($, answeredSlot, () => [...new Set([...before, ...settled])])
      // Typed answers off (settings): a question is settled by its press alone.
      if (typed && open.length > 0 && (await readSettings($)).judge.enabled) $.clock.after(0, () => { void judgeOpenAsks($, open, said).catch(() => undefined) })
    } else {
      // The moment was the prompt's that began this turn: a press while it runs (the work items tab's 等你定) answers one
      // still open, which leaves them at once and is answered for the turn's end. Unrecorded, the card stayed (pressed a
      // second time) and the turn's end asked it again (2026-11-25).
      const left = ((await read($, leftAsksSlot)) as Asked[] | null) ?? []
      const open = openAfter(left, [], said)
      if (open.length < left.length) {
        const settled = left.filter((q) => !open.some((x) => x.question === q.question)).map((q) => q.question)
        await update($, leftAsksSlot, () => open)
        await update($, answeredSlot, (done) => [...new Set([...(((done as string[] | null) ?? [])), ...settled])])
      }
    }
    const news = newsOf((await read($, factsAtReplySlot)) as unknown as AttentionFacts | null, await factsNow($), t)
    return news.length > 0 ? [`[gemworks] since your last reply: ${news.join('; ')}`] : []
  } catch {
    return []
  }
}

/**
 * Which of the open questions a typed prompt settles: the questions are state, what the person wrote since the oldest
 * of them was asked is the change (the prompt the last of it), and a small model reads both after the prompt is on its
 * way. Reading the whole stretch, not the prompt alone, settles a question answered in an earlier message that an older
 * version took for an answer to another. A settled question leaves the state; the others stay for the next reply's
 * band. With no reading (the call failed, the reply was no answer) typing settles the one the band showed, the first,
 * as it always did.
 */
export async function judgeOpenAsks($: BoardHost, open: Asked[], said: string): Promise<void> {
  const from = open.every((q) => q.at !== undefined) ? open.map((q) => q.at as string).sort()[0] : undefined
  const since = (await readPrompts($)).filter((p) => from === undefined || p.at >= from).map((p) => ({ at: p.at, text: p.text }))
  const history = since.at(-1)?.text === said ? since : [...since, { at: await nowIso($), text: said }]
  const ask = asksJudgeRequest(open, history)
  const r = await $.model.complete({ model: 'haiku', system: ask.system, prompt: ask.prompt, maxTokens: 120, effort: 'low', timeoutMs: 20_000 }).catch(() => undefined)
  const places = r !== undefined && r.isAnswered ? readAsksJudgement(r.text, open.length) : undefined
  const settled = (places ?? [0]).flatMap((i) => (open[i] !== undefined ? [open[i].question] : []))
  if (settled.length === 0) return
  await update($, leftAsksSlot, (left) => ((left as Asked[] | null) ?? []).filter((x) => !settled.includes(x.question)))
  // While the turn runs, they are answered for the turn's end (which reads this); after, a later turn may ask them afresh.
  if (turnBusy) await update($, answeredSlot, (done) => [...new Set([...(((done as string[] | null) ?? [])), ...settled])])
  // The turn may have ended first and put them back on the band: take them off there, with their places among the picks.
  const a = await readAttention($)
  if (a === null || a.consumed || a.asks === undefined || !a.asks.some((x) => settled.includes(x.question))) return
  const { asks: _asks, picks: _picks, ...rest } = a
  const stays = a.asks.map((x) => !settled.includes(x.question))
  const asks = a.asks.filter((_, i) => stays[i])
  const picks = (a.picks ?? []).filter((_, i) => stays[i])
  const kept: Attention = { ...rest, ...(asks.length > 0 ? { asks } : {}), ...(a.picks !== undefined && asks.length > 0 ? { picks } : {}) }
  await update($, attentionSlot, () => kept as unknown as GemworksJson)
}

/** Where the session runs and who drives it (env.ts): the parts of one line, and whether a person may be away from the machine. */
export async function envNow($: BoardHost, t: T, surface?: string): Promise<{ parts: string[]; host: HostInfo | null; remote: boolean }> {
  const [hostSeen, c, o, root] = await Promise.all([read($, hostSlot), read($, clientsSlot), read($, originSlot), read($, rootSlot)])
  const host = hostSeen as unknown as HostInfo | null
  const clients = (c as unknown as AttachedClient[] | null) ?? []
  const origin = o ?? undefined
  const remote = remoteInPlay({ ...(surface !== undefined ? { surface } : {}), clients, ...(origin !== undefined ? { origin } : {}) })
  return { parts: envParts({ host, root, remote, t }), host, remote }
}

// ---- the project's shared session record (session-log.ts) -------------------------------

/**
 * Whether a prompt is the person's: typed here, sent over Remote Control or by
 * an SDK host, or an option they pressed on the board (the module's own prompt
 * as theirs); not a background task's notification, a scheduled trigger or
 * another session's message.
 */
export const OWN_HOST = 'claude-code'
/** How far back a session's first prompt hears the other sessions' decisions. */
export async function ownLogText($: BoardHost, dir: string, id: string): Promise<string> {
  for (const name of [logName($.host, id), legacyLogName($.host, id)]) {
    try { return String(await $.fs.read(`${dir}/${name}`)) } catch { /* the next */ }
  }
  return ''
}

/** This session's log, the events `make` adds at its end (given the events so far, a session line first when there was none); nothing when the project has no record. */
export async function appendOwn($: BoardHost, make: (events: SessionEvent[]) => SessionEvent[]): Promise<SessionEvent[]> {
  try {
    const dir = await read($, sessionsDirSlot)
    if (dir === null) return []
    const id = await $.session.id()
    const path = `${dir}/${logName($.host, id)}`
    const text = await ownLogText($, dir, id)
    const events = parseLog(text)
    const head: SessionEvent[] = []
    if (!events.some((x) => x.t === 'session')) {
      const host = (await read($, hostSlot)) as unknown as HostInfo | null
      const root = await read($, rootSlot)
      head.push({ t: 'session', id, host: $.host, at: await nowIso($), ...(host?.branch !== undefined ? { branch: host.branch } : {}), ...(root !== null ? { checkout: root } : {}) })
      // The directory keeps itself out of git, whichever branch the main working tree is on.
      if (!(await $.fs.exists(`${dir}/.gitignore`))) await $.fs.write(`${dir}/.gitignore`, SESSIONS_GITIGNORE)
    }
    const added = [...head, ...make([...events, ...head])]
    if (added.length > 0) await $.fs.write(path, appendEvents(text, added))
    return [...events, ...added]
  } catch { return [] }
}

/** Logs read again only when they changed: by name, the size and time they were read at. */
export const logsRead = new Map<string, { size: number; mtimeMs: number; summary: SessionSummary | undefined }>()

/** Every session's log in the project's record, read into the session tab's state (answers left out: the tab shows the decisions). */
export async function loadProjectSessions($: BoardHost): Promise<SessionSummary[]> {
  const dir = await read($, sessionsDirSlot)
  if (dir === null) return []
  let entries: { name: string; kind: string; size: number; mtimeMs: number }[]
  try { entries = [...(await $.fs.list(dir))] } catch { return [] }
  const sessions: SessionSummary[] = []
  const names = entries.map((en) => en.name)
  for (const en of entries) {
    if (en.kind !== 'file' || !isLogName(en.name, names)) continue
    const known = logsRead.get(en.name)
    let summary = known !== undefined && known.size === en.size && known.mtimeMs === en.mtimeMs ? known.summary : undefined
    if (summary === undefined) {
      try { summary = summarize(parseLog(String(await $.fs.read(`${dir}/${en.name}`)))) } catch { summary = undefined }
      if (summary !== undefined) summary = { ...summary, turns: summary.turns.map(({ answer, ...turn }) => { const gist = answer !== undefined ? answerGist(answer) : undefined; return gist !== undefined ? { ...turn, gist } : turn }) }
      logsRead.set(en.name, { size: en.size, mtimeMs: en.mtimeMs, summary })
    }
    if (summary !== undefined) sessions.push(summary)
  }
  if (JSON.stringify(sessions) !== JSON.stringify(await read($, projectSessionsSlot))) await update($, projectSessionsSlot, () => sessions as unknown as GemworksJson)
  return sessions
}

/**
 * A prompt that carries a brief's mark ties this session to the project the brief came from: its record goes there from
 * now on. Only where that project already keeps a record that holds the work item; anything else leaves the session
 * where it was, and says nothing.
 */
export async function pressSent($: BoardHost, said: string, behind: boolean): Promise<{ text: string; decisions: string[] } | undefined> {
  const presses = (await read($, pressedSlot)) ?? []
  const press = presses.find((p) => p.text.trim() === said.trim())
  // One the press sent itself is still on its way: it stays, for its own prompt to find.
  if (presses.length > 0) await update($, pressedSlot, () => presses.filter((p) => p !== press && p.sent === true))
  if ((await readQueued($)).some((q) => !q.entered)) await setQueued($, (q) => queuedSent(q, said))
  if ((await goneOnKept($)).some((g) => g.filled === true)) await update($, goneOnSlot, (was) => goneOnSent(((was as unknown) as GoneOn[] | null) ?? [], said, behind) as unknown as GemworksJson)
  return press
}

/** What a press decided, into this session's log as the person's, under the prompt of theirs it filled, just recorded (pressedPrompt: not twice). */
export async function coachFlows($: BoardHost): Promise<CoachFlow[]> {
  const dir = await read($, sessionsDirSlot)
  const own = dir !== null ? dir.replace(/[\\/]sessions[\\/]?$/, '/coach') : undefined
  // Read again when the plugin is another version (the session's state outlives a reload: flows another version read may
  // not be the ones it ships now) or a file of the project's own flows changed, by hand or by another session.
  const repo = await read($, rootSlot)
  const files: string[] = []
  for (const at of [own, repo !== null ? `${repo}/.gemworks/flows` : undefined]) {
    if (at === undefined) continue
    try { files.push(...[...(await $.fs.list(at))].filter((en) => en.kind === 'file').map((en) => `${at}/${en.name}:${en.size}:${en.mtimeMs}`)) } catch { /* none there */ }
  }
  const version = `${(await read($, versionSlot)) ?? ''}#${files.sort().join('|')}`
  const kept = keptFlows(await read($, coachFlowsSlot))
  if (kept.version === version && kept.flows.length > 0) return kept.flows
  const flows: CoachFlow[] = []
  const readAt = async (path: string): Promise<string | undefined> => $.fs.read(path).then(String, () => undefined)
  for (const name of COACH_FLOWS) {
    // The project's own flow takes who judges a step, what it prevents and its buttons' words from the shipped one's step of the same id.
    const shippedText = await readAt(`${$.plugin.root}/flows/starter/${name}.geml`)
    const shipped = shippedText !== undefined ? readCoachFlow(name, shippedText) : undefined
    const ownText = own !== undefined ? await readAt(`${own}/${name}.geml`) : undefined
    const teamText = ownText === undefined && repo !== null ? await readAt(`${repo}/.gemworks/flows/${name}.geml`) : undefined
    const flow = (ownText !== undefined ? readCoachFlow(name, ownText, shipped) : teamText !== undefined ? readCoachFlow(name, teamText, shipped) : undefined) ?? shipped
    if (flow !== undefined) flows.push(flow)
  }
  if (own !== undefined) {
    let entries: { name: string; kind: string }[] = []
    try { entries = [...(await $.fs.list(own))] } catch { /* none of its own */ }
    for (const en of entries) {
      const name = en.name.replace(/\.geml$/, '')
      if (en.kind !== 'file' || !en.name.endsWith('.geml') || (COACH_FLOWS as readonly string[]).includes(name)) continue
      const text = await readAt(`${own}/${en.name}`)
      const flow = text !== undefined ? readCoachFlow(name, text) : undefined
      if (flow !== undefined) flows.push(flow)
    }
  }
  if (flows.length > 0) await update($, coachFlowsSlot, () => ({ version, flows }) as unknown as GemworksJson)
  return flows
}

/** The flows kept and the version of the plugin that read them; a version before 0.3.2 kept them bare, with none. */
export function keptFlows(kept: GemworksJson): { version: string | null; flows: CoachFlow[] } {
  if (Array.isArray(kept)) return { version: null, flows: kept as unknown as CoachFlow[] }
  if (kept === null || typeof kept !== 'object') return { version: null, flows: [] }
  const { version, flows } = kept as { readonly [key: string]: GemworksJson }
  return { version: typeof version === 'string' ? version : null, flows: Array.isArray(flows) ? (flows as unknown as CoachFlow[]) : [] }
}

/** The flows as read so far: what a drawing uses, since a drawing writes nothing (coachFlows reads them). */
export async function coachFlowsKept($: BoardHost): Promise<CoachFlow[]> {
  return keptFlows(await read($, coachFlowsSlot)).flows
}

/**
 * The questions the person has not answered: the last reply's not yet picked, or, while a turn runs, the ones it left
 * open for the next reply's band.
 */
export async function openAsks($: BoardHost): Promise<Asked[]> {
  const a = await readAttention($)
  if (a !== null && !a.consumed) return (a.asks ?? []).filter((_, i) => (a.picks?.[i] ?? null) === null)
  return ((await read($, leftAsksSlot)) as Asked[] | null) ?? []
}

/** The work items the project's sessions reported, as they stand now; those of the sessions this one carries on are its own. */
/**
 * The work items as the record stands now, for what is written from them (a press, a report, a pick): read again
 * first, as another session may have written to it since this one last did, and an event made from what this one
 * held then would undo it. Never from a drawing: reading again writes the state the board is drawn from.
 */
export async function freshWorkItems($: BoardHost): Promise<WorkItem[]> {
  await loadProjectSessions($)
  return workItems($)
}

export async function workItems($: BoardHost): Promise<WorkItem[]> {
  const items = workItemsOf(((await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null) ?? [], await coachFlowsKept($))
  const line = ((await read($, sessionLineSlot)) as string[] | null) ?? []
  if (line.length === 0) return items
  const id = await $.session.id().catch(() => '')
  return id === '' ? items : items.map((i) => (line.includes(i.session) ? { ...i, session: id } : i))
}

/**
 * A session the app started from another (a rewind, a fork) carries that one on: its prompts up to where the transcript
 * leaves off, its work items, and its board when the board was up. The store keeps nothing under the new id while the
 * transcript already holds the person's words: the session whose kept prompts the transcript holds most is the one.
 * A reload of a session carried on reads the line again from the store.
 */
export async function movedOf($: BoardHost, t: T): Promise<(p: PromptRecord) => TurnMoved> {
  const session = await $.session.id().catch(() => '')
  const own = (((await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null) ?? []).find((x) => x.id === session)
  const flows = await coachFlowsKept($)
  const learned = ((await practicesKept($))?.list ?? []).filter((x) => x.session === session)
  return (p) => {
    const at = Date.parse(p.at)
    const turn = (own?.turns ?? []).filter((x) => x.prompt === p.text).sort((a, b) => Math.abs(Date.parse(a.at) - at) - Math.abs(Date.parse(b.at) - at))[0]
    if (turn === undefined) return { words: [] }
    const moved = turn.moved ?? []
    const one = moved.length === 1 ? moved[0] : undefined
    return { words: turnWords(turn, flows, learned.filter((x) => x.turn === turn.turn), t), ...(one !== undefined ? { item: { id: one.id, title: one.title } } : {}) }
  }
}

/** A work item's brief from the record as this session holds it, in the person's language; undefined for an id not on record. */
export async function briefFor($: BoardHost, id: string): Promise<string | undefined> {
  const t = await wordsNow($)
  const item = (await workItems($)).find((i) => i.id === id)
  const flow = flowsIn(await coachFlowsKept($), t).find((f) => f.name === item?.flow)
  if (item === undefined || flow === undefined) return undefined
  const geml = await gemlDir($)
  return briefText(item, flow, decisionsOfItem(id, ((await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null) ?? []), t, geml !== null ? geml.replace(/[\\/]\.geml[\\/]?$/, '') : undefined)
}

/** The brief tool: the item's brief as the tool's answer, for the model to hand on whole. */
export async function gemlDir($: BoardHost): Promise<string | null> {
  const dir = await read($, sessionsDirSlot)
  return dir === null ? null : dir.replace(/[\\/]sessions[\\/]?$/, '')
}

/** The proposals and the rules as their files hold them: the project's (beside its sessions) and the team's (the repository's .gemworks/). */
export async function loadGrowth($: BoardHost): Promise<void> {
  const geml = await gemlDir($)
  if (geml === null) return
  const readAt = async (p: string): Promise<string> => $.fs.read(p).then(String, () => '')
  const proposals = parseProposals(await readAt(`${geml}/proposals.geml`))
  await update($, proposalsSlot, () => proposals as unknown as GemworksJson)
  // The rules as rulesFresh reads them: a file that cannot be read just then leaves the ones kept.
  await rulesFresh($)
}

export async function proposalsKept($: BoardHost): Promise<Proposal[]> { return ((await read($, proposalsSlot)) as unknown as Proposal[] | null) ?? [] }
export async function rulesKept($: BoardHost): Promise<Rule[]> { return ((await read($, rulesSlot)) as unknown as Rule[] | null) ?? [] }
/**
 * The rules read again from their files, kept, and given back: what a count or a press is written on, so neither writes
 * over what another session's board did since this one read them. The rules are whatever parseRules reads from each
 * file's text, and a file that is not there holds none. `read` says the project's rules may be written back: its file
 * was read whole (hasRulesBlock) or is not there. A file that is there but cannot be read, or does not read whole
 * (empty, cut short while another process writes it, its closing line lost), may hold more than was read, so nothing is
 * written over it. On a host whose kept rules decide what its calls are held by (`can.holds`), such a file takes no hold
 * off: the rules kept from before stay, unless none were kept. Elsewhere the board shows what the file reads, as the
 * hooks judge by it.
 */
export async function rulesFresh($: BoardHost): Promise<{ rules: Rule[]; read: boolean }> {
  const kept = await rulesKept($)
  const geml = await gemlDir($)
  if (geml === null) return { rules: kept, read: false }
  const root = await read($, rootSlot)
  const layer = async (path: string, of: Rule['layer']): Promise<{ rules: Rule[]; read: boolean }> => {
    const text = await $.fs.read(path).then(String, () => null)
    if (text !== null && hasRulesBlock(text)) return { rules: parseRules(text, of), read: true }
    // Said to be gone, it holds no rules; when that could not be asked, it is taken to be there.
    if (text === null && !(await $.fs.exists(path).catch(() => true))) return { rules: [], read: true }
    const before = kept.filter((r) => r.layer === of)
    return { rules: $.can.holds === true && before.length > 0 ? before : parseRules(text ?? '', of), read: false }
  }
  const project = await layer(`${geml}/rules.geml`, 'project')
  const team = root !== null ? (await layer(`${root}/.gemworks/rules.geml`, 'team')).rules : kept.filter((r) => r.layer === 'team')
  const rules = [...project.rules, ...team]
  await update($, rulesSlot, () => rules as unknown as GemworksJson)
  return { rules, read: project.read }
}
/** The outward actions let through read again, after `change`. */
export async function outwardChanged($: BoardHost, change: { forget?: string[] }): Promise<void> { await loadOutward($, change) }

/** The proposals written back, and kept. */
export async function saveProposals($: BoardHost, list: readonly Proposal[]): Promise<void> {
  const geml = await gemlDir($)
  if (geml === null) return
  await $.fs.write(`${geml}/proposals.geml`, proposalsText(list))
  await update($, proposalsSlot, () => list as unknown as GemworksJson)
}

/** The project's rules written back (the team's stay the repository's), and kept with the team's. */
export async function saveRules($: BoardHost, list: readonly Rule[]): Promise<void> {
  const geml = await gemlDir($)
  if (geml === null) return
  await $.fs.write(`${geml}/rules.geml`, rulesText(list.filter((r) => r.layer === 'project')))
  await update($, rulesSlot, () => list as unknown as GemworksJson)
}

/** A flow changed or added by the person, written as the project's own; the flows read again. */
export async function writeOwnFlow($: BoardHost, flow: CoachFlow): Promise<void> {
  const geml = await gemlDir($)
  if (geml === null) return
  await $.fs.write(`${geml}/coach/${flow.name}.geml`, flowText(flow))
  await update($, coachFlowsSlot, () => null)
  await coachFlows($)
}

/** The propose tool: the proposals given, checked against the flows and the ones kept, for the person on the flow tab. */
export async function loadPractices($: BoardHost): Promise<void> {
  const res = await $.request({ op: 'practices' }).catch(() => undefined)
  if (res === undefined || !res.ok || res.practices === undefined) return
  if (JSON.stringify(res.practices) === JSON.stringify(await read($, practicesSlot))) return
  await update($, practicesSlot, () => res.practices as unknown as GemworksJson)
}

/** The practices as read so far: what a drawing uses. */
export async function practicesKept($: BoardHost): Promise<{ list: Practice[]; memoryMoved: boolean } | null> {
  return (await read($, practicesSlot)) as unknown as { list: Practice[]; memoryMoved: boolean } | null
}

/** An item's findings waiting on the person. */
export async function triageOf($: BoardHost, id: string): Promise<PendingTriage | undefined> { return waitingTriage($, id) }

// ---- the ledger of corrections (core/corrections.ts): labelled and put in themes by the session's own model ----------

/** The model that labels the person's prompts and puts their corrections in themes. */
export const LEDGER_MODEL = 'sonnet'
/** The most theme requests one run makes, the newest corrections first: enough to work off two months imported, behind the person's prompt. */
export const THEME_RUNS = 12
/** Whether this session is putting corrections in themes now: one run at a time. */
export let theming = false

/** The ledger as the flow tab shows it, kept; what was read stays when the bridge does not answer. */
export async function loadCorrections($: BoardHost): Promise<CorrectionsView | undefined> {
  const res = await $.request({ op: 'corrections' }).catch(() => undefined)
  if (res === undefined || !res.ok || res.corrections === undefined) return undefined
  await update($, correctionsSlot, () => res.corrections as unknown as GemworksJson)
  return res.corrections
}

export async function correctionsKept($: BoardHost): Promise<CorrectionsView | null> { return (await read($, correctionsSlot)) as unknown as CorrectionsView | null }

/** What the flow tab draws of the ledger: its cards and each practice's count; none until read. */
export async function ledgerKept($: BoardHost): Promise<{ cards: CorrectionsView['cards']; counts: CorrectionsView['counts'] } | undefined> {
  const view = await correctionsKept($)
  return view !== null ? { cards: view.cards, counts: view.counts } : undefined
}

/**
 * A prompt the person typed, labelled by the session's own model following the guide (never keyword rules), into their
 * ledger, with the step this session's work item stood at; a correction then goes into a theme. When the model or the
 * bridge does not answer, nothing is kept: `gemworks corrections pending` finds it later.
 */
export async function themeLedger($: BoardHost): Promise<void> {
  if (theming) return
  // Learning off (settings): the ledger is not themed, nor flows proposed from it.
  if (!(await readSettings($)).learn.enabled) return
  theming = true
  try {
    const session = await $.session.id().catch(() => '')
    if (session === '') return
    for (let run = 0; run < THEME_RUNS; run++) {
      const res = await $.request({ op: 'corrections', toTheme: true, session }).catch(() => undefined)
      const view = res !== undefined && res.ok ? res.corrections : undefined
      const given = view?.toTheme
      if (view === undefined || given === undefined || (given.corrections.length === 0 && !view.stale)) break
      const ask = themeRequest(given.corrections, given.themes, given.practices)
      const r = await $.model.complete({ model: LEDGER_MODEL, system: ask.system, prompt: ask.prompt, maxTokens: 6000, effort: 'low', timeoutMs: 180_000 })
      if (!r.isAnswered) break
      const answer = readThemes(r.text, ask.handles)
      // A reply that put none in a theme is no answer (cut short, unreadable): nothing is marked, the batch is asked again
      // another time. One that answered most: the few it left out have no theme, so they are not asked again and again.
      if (given.corrections.length > 0 && answer.assign.length === 0) break
      const answered = new Set(answer.assign.map((a) => a.id))
      const most = answer.assign.length * 2 >= given.corrections.length
      const whole = { ...answer, assign: [...answer.assign, ...(most ? given.corrections.filter((c) => !answered.has(c.id)).map((c) => ({ id: c.id, theme: null })) : [])] }
      const done = await $.request({ op: 'corrections-themes', answer: whole, linked: linkKey(given.practices) }).catch(() => undefined)
      if (done === undefined || !done.ok || done.corrections === undefined) break
      await update($, correctionsSlot, () => done.corrections as unknown as GemworksJson)
      if (done.corrections.unthemed === 0 && !done.corrections.stale) break
    }
    await checkLedger($, session)
    await proposeFlows($)
  } finally {
    theming = false
  }
}

/** The most check requests one run makes: a practice's backlog read in a few, the newest first. */
export const CHECK_RUNS = 4

/**
 * The corrections a 失效 card would count, each read against the words of the practice it would count against, by the
 * session's own model, before any card counts it: a theme is given and linked in a batch and may take a message that
 * only resembles its rule, or reach a practice its quotes have nothing to do with. Each pair keeps its answer and is
 * not asked again. A reply that reads none is no answer: the batch is asked again another time.
 */
export async function checkLedger($: BoardHost, session: string): Promise<void> {
  for (let run = 0; run < CHECK_RUNS; run++) {
    const res = await $.request({ op: 'corrections', toTheme: true, session }).catch(() => undefined)
    const items = res !== undefined && res.ok ? res.corrections?.toCheck : undefined
    if (items === undefined || items.length === 0) break
    const ask = checkRequest(items)
    const r = await $.model.complete({ model: LEDGER_MODEL, system: ask.system, prompt: ask.prompt, maxTokens: 400, effort: 'low', timeoutMs: 120_000 })
    if (!r.isAnswered) break
    const verdicts = readChecks(r.text, ask.handles)
    if (verdicts.length === 0) break
    const done = await $.request({ op: 'corrections-check', verdicts }).catch(() => undefined)
    if (done === undefined || !done.ok || done.corrections === undefined) break
    await update($, correctionsSlot, () => done.corrections as unknown as GemworksJson)
    if (done.corrections.unchecked === 0) break
  }
}

/** A flow proposed, once, for each kind of work corrected often in the last days with no work item on a flow: its steps drafted by the model, the card the flow tab's own. */
export async function proposeFlows($: BoardHost): Promise<void> {
  const view = await correctionsKept($)
  if (view === null || view.flowless.length === 0 || (await gemlDir($)) === null) return
  const flows = await coachFlowsKept($)
  const t = await wordsNow($)
  for (const f of view.flowless) {
    const kept = await proposalsKept($)
    if (flows.some((x) => x.name === f.work) || kept.some((p) => p.kind === 'new-flow' && p.flow === f.work)) continue
    const ask = flowRequest(f.work, f.quotes)
    const r = await $.model.complete({ model: LEDGER_MODEL, system: ask.system, prompt: ask.prompt, maxTokens: 1500, effort: 'low', timeoutMs: 120_000 })
    const draft = r.isAnswered ? readFlowDraft(r.text) : undefined
    if (draft === undefined) continue
    const at = await nowIso($)
    const made = newProposals([{ kind: 'new-flow', name: f.work, ...draft, why: t('近 7 天纠正 {0} 次，其中判断 {1} 次，无流程可挂', f.n, f.judgment) }], flows, kept, at, (n) => `c${Date.parse(at).toString(36).slice(-6)}${n}`)
    if (made.added.length > 0) await saveProposals($, [...kept, ...made.added.map((p) => ({ ...p, by: 'gemworks' as const }))])
  }
}

/** The practice tool: the practices given, checked against the flows and the ones kept, into their layers. */
export function signoffAfter($: BoardHost, ids: readonly string[]): void {
  if (ids.length === 0) return
  $.clock.after(0, () => {
    void (async () => {
      const [s, shell, locale] = await Promise.all([readSettings($), readShell($), read($, localeSlot)])
      await $.request({ op: 'signoff', ids: [...ids], lang: langOf(s.language, shell?.locale ?? locale ?? undefined) }, SLOW_TIMEOUT_MS)
    })().catch(() => undefined)
  })
}

/**
 * A visual drawn inline (the visualize tool) has no file or link of its own: a page of it in the project's `.geml/visuals/`,
 * named by its title (the same title, a new version), among the turn's artifacts at its end.
 */
export async function answerOf($: BoardHost, p: PromptRecord): Promise<string | null> {
  try {
    const dir = await read($, sessionsDirSlot)
    if (dir === null) return null
    const events = parseLog(await ownLogText($, dir, await $.session.id()))
    const at = Date.parse(p.at)
    const asked = events.filter((x): x is Extract<SessionEvent, { t: 'prompt' }> => x.t === 'prompt' && x.text === p.text)
      .sort((a, b) => Math.abs(Date.parse(a.at) - at) - Math.abs(Date.parse(b.at) - at))[0]
    if (asked === undefined) return null
    const answered = events.find((x): x is Extract<SessionEvent, { t: 'answer' }> => x.t === 'answer' && x.turn === asked.turn)
    return answered?.text ?? null
  } catch { return null }
}

/** A file this session wrote: into its log once. */
export const USAGE_DAYS_KEPT = 7
export const USAGE_DAYS_SHOWN = 2

/** The usage book: the stored one, read once a session, with what this session added since. */
export async function usageBook($: BoardHost): Promise<UsageBook> {
  // Read only: a drawing may call this, and drawing writes no state. The store's book is read in when the root is set (loadStored).
  const stored = ((await read($, usageBookSlot)) as unknown as UsageBook | null) ?? {}
  return mergeBooks(stored, ((await read($, usagePendingSlot)) as unknown as UsageBook | null) ?? {})
}

/** What the store keeps for this checkout — the usage book, the suggestions put away — read in once its root is set. */
export async function loadStored($: BoardHost): Promise<void> {
  const root = (await read($, rootSlot)) ?? ''
  let book: UsageBook = {}
  let dismissed: string[] = []
  try { book = ((await $.store.get(`usage:${root}`)) as unknown as UsageBook | null) ?? {} } catch { book = {} }
  try { dismissed = ((await $.store.get(`dismissed:${root}`)) as unknown as string[] | null) ?? [] } catch { dismissed = [] }
  await update($, usageBookSlot, () => book as unknown as GemworksJson)
  await update($, dismissedSlot, () => dismissed as unknown as GemworksJson)
}

/** How many sessions' prompts the store keeps (every project's together), and how much of each prompt's text. */
export const PROMPT_SESSIONS_KEPT = 10
export const PROMPT_TEXT_KEPT = 2000

/** This session's prompts into the store (under its id), the oldest sessions' let go; a store that refuses leaves the session's own. A session with none takes no place. */
export async function storePrompts($: BoardHost): Promise<void> {
  try {
    const id = await $.session.id()
    const prompts = (await readPrompts($)).map((p) => (p.text.length > PROMPT_TEXT_KEPT ? { ...p, text: p.text.slice(0, PROMPT_TEXT_KEPT) } : p))
    const was = await $.store.get('prompts:sessions')
    const others = Array.isArray(was) ? (was as string[]).filter((x) => x !== id) : []
    if (prompts.length === 0) {
      await $.store.delete(`prompts:${id}`)
      if (Array.isArray(was) && was.length !== others.length) await $.store.set('prompts:sessions', others)
      return
    }
    await $.store.set(`prompts:${id}`, prompts)
    const order = [...others, id]
    for (const old of order.slice(0, -PROMPT_SESSIONS_KEPT)) await $.store.delete(`prompts:${old}`)
    await $.store.set('prompts:sessions', order.slice(-PROMPT_SESSIONS_KEPT))
  } catch { /* the session's own state still holds them */ }
}

/** At a load with no prompts held (the app restarted under a resumed session), the ones the store kept for it. */
export async function usageNow($: BoardHost): Promise<Record<string, number>> {
  return usesSince(await usageBook($), await nowIso($), USAGE_DAYS_SHOWN)
}

/**
 * The usage a drawing shows: the stored book alone. What this session's calls add joins it when the turn ends
 * (storeUsage), so a tool call, which notes its use, redraws neither the band nor the board.
 */
export async function usageDrawn($: BoardHost): Promise<Record<string, number>> {
  const [book, now] = await Promise.all([read($, usageBookSlot), nowIso($)])
  return usesSince((book as unknown as UsageBook | null) ?? {}, now, USAGE_DAYS_SHOWN)
}

/** What this session added goes into the store, merged with what other sessions stored meanwhile. */
export async function storeUsage($: BoardHost): Promise<void> {
  const pending = ((await read($, usagePendingSlot)) as unknown as UsageBook | null) ?? {}
  if (Object.keys(pending).length === 0) return
  const key = `usage:${(await read($, rootSlot)) ?? ''}`
  try {
    const stored = ((await $.store.get(key)) as unknown as UsageBook | null) ?? {}
    const merged = pruneBook(mergeBooks(stored, pending), USAGE_DAYS_KEPT)
    await $.store.set(key, merged as unknown as GemworksJson)
    await update($, usageBookSlot, () => merged as unknown as GemworksJson)
    await update($, usagePendingSlot, () => ({}) as GemworksJson)
  } catch { /* a read-only store: the session keeps its own */ }
}

/** The suggestions put away in this project. */
export async function dismissedOf($: BoardHost): Promise<string[]> {
  // Read only, like usageBook: loadStored put the store's list here.
  return ((await read($, dismissedSlot)) as unknown as string[] | null) ?? []
}

// ---- each turn's judgement ---------------------------------------------------------------

/** What waits on the person, as the band and the board list it. */
export async function takeOption($: BoardHost, option: JudgeOption): Promise<Judgement['undo'] | undefined> {
  const a = option.action
  if (a.op === 'advance') {
    const before = a.file === undefined ? (await readShell($))?.status?.state?.rev : (await readBoard($))?.items.find((i) => i.file === a.file)?.rev
    const res = await $.request({ op: 'advance', to: a.to }, BRIDGE_TIMEOUT_MS, a.file)
    await loadBoard($)
    if (res !== undefined && !res.ok) $.ui.toast(`gemworks：${res.error.replace(/^gemworks: /, '')}`)
    return res?.ok === true && before !== undefined ? { ...(a.file !== undefined ? { file: a.file } : {}), rev: before } : undefined
  }
  if (a.op === 'switch-file') {
    await update($, lastFileSlot, () => a.file)
    await $.request({ op: 'status' })
    await loadBoard($)
  }
  return undefined
}

/**
 * The turn's judgement (typing is pressing a button): whether the person's
 * prompt picks one of the options waiting on them. A small model reads them,
 * the last answer's first sentence and the prompt; a sure pick is taken and
 * shown with an undo, an unsure one is asked on the band. Run after the
 * prompt is on its way: the model's turn does not wait for it.
 */
export async function inboxOf($: BoardHost, t?: T): Promise<InboxItem[]> {
  const [board, shell, problem, now, said] = await Promise.all([readBoard($), readShell($), read($, problemSlot), nowIso($), t !== undefined ? Promise.resolve(t) : wordsNow($)])
  return inboxItems({ shell, timeline: board?.timeline ?? [], problem, now, t: said })
}

/** Tell the desktop of inbox items it has not seen, when the settings say so; a bridge problem is not news. */
export async function notifyInbox($: BoardHost): Promise<void> {
  const t = await wordsNow($)
  const items = (await inboxOf($, t)).filter((i) => i.kind !== 'broken')
  const seen = (await read($, seenInboxSlot)) as unknown as string[] | null
  const keys = items.map((i) => i.key)
  await update($, seenInboxSlot, () => keys as unknown as GemworksJson)
  if (seen === null) return
  const fresh = items.filter((i) => !seen.includes(i.key))
  if (fresh.length === 0 || !(await readSettings($)).notify.inbox) return
  const first = fresh[0] as InboxItem
  const head = first.kind === 'approve' ? (first.closes === true ? t('需验收：{0}', first.title) : t('需决定：{0}', first.title)) : `${first.verb} ${first.title}`.trim()
  const text = [head, ...first.detail.slice(0, 1)].join('\n')
  try { await $.ui.notify(text, { title: 'Gemworks' }) } catch { /* no channel */ }
}

/** What waits on the person as a turn ends, when the settings say so: a question the band asks, a work item of this session at a step they judge. Each once. */
export const PANE_TITLE = 'Gemworks'

/** The marketplace the plugin was installed from, read off its path; absent for a `--plugin-dir` plugin. */
export async function openBoard($: BoardHost, tab?: BoardTab, readNow = true): Promise<{ isPlaced: boolean; reason?: string }> {
  if (tab !== undefined) await update($, tabSlot, () => tab)
  const opened = await $.ui.open({ id: BOARD_ID, title: PANE_TITLE })
  // Open first, then read it behind: a board not read yet says 正在读取看板… meanwhile (a read that fails says why again);
  // one read before shows what it had until the new read lands, so nothing recorded since is missing for long.
  if ((await readBoard($)) === null) await update($, boardProblemSlot, () => null)
  if (readNow) $.clock.after(0, () => { void loadBoard($) })
  else if (['items', 'made'].includes((await read($, tabSlot)) as string)) $.clock.after(0, () => { void loadMade($) })
  return opened
}

/**
 * A reload: a pane the module before this one left up still answers to that
 * module, so its presses do nothing — and opening an id that is open only
 * retitles it. The board is closed and opened again, which draws it anew from
 * this module (its tab is kept in the state); a dialog is closed.
 */
export async function loadWorkflows($: BoardHost): Promise<void> {
  const res = await $.request({ op: 'add' }, SLOW_TIMEOUT_MS)
  if (res !== undefined && res.ok) {
    const value = { bundled: res.workflows ?? [], installed: res.installed ?? [] }
    await update($, workflowsSlot, () => value as unknown as GemworksJson)
  }
}

export async function openDialog($: BoardHost, dialog: Dialog | null): Promise<void> {
  const [, , t] = await Promise.all([update($, dialogSlot, () => dialog), update($, sharedTextSlot, () => null), wordsNow($)])
  if (dialog === null) {
    await $.ui.close({ id: DIALOG_ID })
    return
  }
  const title = dialog === 'settings' ? t('设置') : dialog === 'upgrade' ? t('升级') : dialog === 'about' ? t('关于') : t('分享')
  await $.ui.open({ id: DIALOG_ID, title, focus: true, closeOnEscape: true, holdToasts: true })
  if (dialog === 'settings') void loadWorkflows($)
}

/** An export: through the bridge, which writes under .geml/exports/; the path is toasted, the text comes back. */
export async function exportSession($: BoardHost, kind: 'journal' | 'workflow' | 'text', format: 'geml' | 'md' | 'json', extra: { name?: string; text?: string; strip?: boolean; to?: string } = {}): Promise<string | undefined> {
  const t = await wordsNow($)
  const res = await $.request({ op: 'export', kind, format, ...extra }, SLOW_TIMEOUT_MS)
  if (res === undefined) return undefined
  if (!res.ok) { $.ui.toast(t('导出失败：{0}', res.error.replace(/^gemworks: /, ''))); return undefined }
  if (res.exported !== undefined) {
    const path = res.exported.path
    $.ui.toast(t('已导出 {0}', path))
    await update($, exportedSlot, () => path)
  }
  return res.exported?.text
}

/**
 * A session's export (logExport, the one format), from its log in the project's record — `own`, this session, or
 * another's id alike — with the name its file takes and, for another session, its name on the tab: nothing when the
 * record holds no turn of it.
 */
export async function sessionDoc($: BoardHost, which: string, format: 'geml' | 'md'): Promise<{ text: string; name: string; label?: string } | undefined> {
  const t = await wordsNow($)
  const dir = await read($, sessionsDirSlot)
  let own = ''
  try { own = await $.session.id() } catch { /* headless */ }
  const id = which === 'own' ? own : which
  const known = (((await read($, projectSessionsSlot)) as unknown) as SessionSummary[] | null)?.find((s) => s.id === id)
  // This session's log is this host's, even before the tab has read it.
  const host = known?.host ?? (id === own ? $.host : undefined)
  let summary: SessionSummary | undefined
  if (dir !== null && id !== '' && host !== undefined) {
    for (const name of [logName(host, id), legacyLogName(host, id)]) {
      try { summary = summarize(parseLog(String(await $.fs.read(`${dir}/${name}`)))); break } catch { /* the next */ }
    }
  }
  if (summary === undefined || summary.turns.length === 0) { $.ui.toast(t('没有可导出的内容')); return undefined }
  if (id === own) summary = withRowIds(summary, await readPrompts($))
  // The project's name, the folder its .geml/ is in (the main checkout's, whichever worktree exports).
  const project = (await gemlDir($))?.split(/[\\/]/).filter((p) => p !== '').slice(-2, -1)[0]
  return { text: logExport(summary, t, format, project), name: `session-${id.slice(0, 8)}`, ...(known !== undefined && id !== own ? { label: sessionLabel(known, '', t) } : {}) }
}

/** The share dialog's pick for the strict workflow among the flows: no flow file is named so. */
export const STRICT_FLOW = '#strict'

export async function share($: BoardHost, what: ShareWhat, how: ShareHow, strip: boolean, surface?: string, flowName?: string): Promise<void> {
  const t = await wordsNow($)
  const copy = async (text: string): Promise<void> => {
    const r = await $.ui.copy({ text, ...(surface !== undefined ? { surface: surface as never } : {}) })
    $.ui.toast(r.isCopied ? t('已复制') : `gemworks：${r.reason}`)
  }
  let text: string | undefined
  if (what === 'status') {
    text = await shareStatus($, t)
    if (how === 'file') text = await exportSession($, 'text', 'md', { name: 'status', text, strip })
  } else if (what === 'session') {
    const s = await sessionDoc($, 'own', how === 'copy' ? 'md' : 'geml')
    if (s === undefined) return
    text = how === 'copy' ? s.text : await exportSession($, 'text', 'geml', { name: s.name, text: s.text, strip })
  } else if (what === 'flow' && flowName === STRICT_FLOW) {
    text = await exportSession($, 'workflow', 'geml', { strip })
  } else if (what === 'flow') {
    // A light flow, with its practices and rules: the flow tab's export, as text or into .geml/exports/.
    const flow = (await coachFlowsKept($)).find((f) => f.name === flowName)
    if (flow === undefined) { $.ui.toast(t('没有可导出的内容')); return }
    const whole = flowExport(flow, (await practicesKept($))?.list ?? [], await rulesKept($))
    text = how === 'file' ? await exportSession($, 'text', 'geml', { name: `flow-${flow.name}`, text: whole, strip }) : whole
  } else text = await exportSession($, what, how === 'copy' ? 'md' : 'geml', { strip })
  if (text === undefined || text === '') { if (text === '') $.ui.toast(t('没有可导出的内容')); return }
  if (how === 'copy' && surface !== undefined && surface !== 'terminal') { await update($, sharedTextSlot, () => text as string); return }
  if (how === 'copy') await copy(text)
  else if (how === 'pr') {
    const root = await read($, rootSlot)
    let answer: string
    try { answer = await $.ui.ask(t('发到当前分支的 PR 评论？评论将对仓库的其他人可见。'), [t('发出去'), t('取消')]) } catch { return }
    if (answer !== t('发出去')) return
    try {
      const r = await $.process.run(['gh', 'pr', 'comment', '--body', text], { cwd: root ?? undefined, timeoutMs: SLOW_TIMEOUT_MS })
      $.ui.toast(r.exitCode === 0 ? r.stdout.trim() || 'gh: ok' : `gh: ${r.stderr.trim() || r.stdout.trim()}`)
    } catch (err) { $.ui.toast(`gh: ${reasonOf(err)}`) }
  }
}

/** The diagnosis lines of this module, the newest kept: written to the project's .geml/trace.log, where a reader outside the session finds them. */
export const traceLines: string[] = []
/**
 * A line for a diagnosis (what a press and a drawing did, on which surface):
 * into the transcript and .geml/trace.log, only while the trace setting is
 * on — it floods the conversation; never a failure of what it notes.
 */
export function traceLine($: BoardHost, text: string): void {
  void (async () => {
    if (!(await readSettings($)).trace.enabled) return
    traceLines.push(`${new Date().toISOString()} ${text}`)
    if (traceLines.length > 300) traceLines.splice(0, traceLines.length - 300)
    try { $.ui.log(`gemworks: ${text}`) } catch { /* no log */ }
    const root = await read($, rootSlot)
    if (root !== null) await $.fs.write(`${root}/.geml/trace.log`, `${traceLines.join('\n')}\n`)
  })().catch(() => undefined)
}

/** A press runs its action; a failure is one toast, never a crash of the drawing. */
/** The project's Claude Code memory, read through the bridge for the sessions tab; what was read stays when the bridge does not answer. */
export async function loadMemory($: BoardHost): Promise<void> {
  const res = await $.request({ op: 'memory' }).catch(() => undefined)
  if (res === undefined || !res.ok || res.memory === undefined) return
  const memory = res.memory
  if (JSON.stringify(memory) !== JSON.stringify(await read($, memorySlot))) await update($, memorySlot, () => memory)
}

/** How far apart a message typed mid-turn and its queued record in the transcript may be, to be the same message. */
export const QUEUED_MATCH_MS = 10 * 60_000

/** How long an opener may take to hand the file to its app. */
export const OPEN_MS = 10_000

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
export async function openFile($: BoardHost, path: string, reveal: boolean, surface?: string): Promise<void> {
  const t = await wordsNow($)
  const name = baseName(path)
  if (!(await $.fs.exists(path).catch(() => false))) { $.ui.toast(t('找不到：{0}', name)); return }
  const [hostSeen, o] = await Promise.all([read($, hostSlot), read($, originSlot)])
  const platform = (hostSeen as unknown as HostInfo | null)?.platform
  const away = remoteInPlay({ ...(surface !== undefined ? { surface } : {}), clients: [], ...(o !== null ? { origin: o } : {}) })
  const done = away ? (reveal ? '已在本机的文件夹里显示：{0}' : '已在本机打开：{0}') : undefined
  const browser = platform === 'win32' && !reveal && opensInBrowser(path) ? await browserOf($) : undefined
  for (const opener of openersFor(platform, path, reveal, browser)) {
    try {
      const r = await $.process.run(opener.argv, { timeoutMs: OPEN_MS, ...(opener.env !== undefined ? { env: opener.env } : {}) })
      if (r.exitCode !== 0) continue
      if (done !== undefined) $.ui.toast(t(done, name))
      return
    } catch (err) {
      if (/timed out|still running/i.test(reasonOf(err))) { if (done !== undefined) $.ui.toast(t(done, name)); return }
    }
  }
  $.ui.toast(t('打不开：{0}', name))
}

/** The default browser's program on Windows, asked of the registry once (two quick `reg query`s) and kept; none when
 * it cannot be told, and the file's own app opens it. */
export async function browserOf($: BoardHost): Promise<string | undefined> {
  const kept = await read($, browserSlot)
  if (kept !== null) return kept === '' ? undefined : kept
  let exe = ''
  try {
    const id = progIdOf(String((await $.process.run(BROWSER_PROGID_ARGV, { timeoutMs: 3000 })).stdout))
    if (id !== undefined) exe = browserExeOf(String((await $.process.run(browserCommandArgv(id), { timeoutMs: 3000 })).stdout)) ?? ''
  } catch { /* none to name */ }
  await update($, browserSlot, () => exe)
  return exe === '' ? undefined : exe
}

export async function shareStatus($: BoardHost, t: T): Promise<string> {
  const [shell, board, inbox, usage, dismissed] = await Promise.all([readShell($), readBoard($), inboxOf($, t), usageNow($), dismissedOf($)])
  const item = shell?.status?.item
  const pending = pendingList(inbox, [...othersWaiting(board, item?.kind === 'item' ? item.id : undefined, t), ...(board !== null ? toolSuggestions(board, usage, dismissed, t) : [])])
  return statusShareText(shell, pending, board?.artifacts, t)
}

/** A question takes the rows it needs on the band: shown whole (past the engine's rows, the band scrolls). */
export async function tabRows($: BoardHost, e: { surface: string; props: { bodyColumns: number; scroll: { bodyRows: number } } }, t: T, tab: BoardTab): Promise<BoardRow[]> {
  const columns = e.props.bodyColumns
  // Each read is a trip to the host: the ones a tab needs, at once; the ones written on every tool call only where the tab shows them.
  const shows = (visible: boolean) => <V,>(get: () => Promise<V>, otherwise: V): Promise<V> => (visible ? get() : Promise.resolve(otherwise))
  const attention = shows(tab === 'items')(() => Promise.all([attentionNow($, t), readQueued($), read($, heldOpenSlot)]).catch(() => null), null)
  const [inbox, board, problem, shell, now, root, filter, expanded, evidence, prompts, project, unfolded, doneOpen, sessionFlow, sessionRuns, flowState, switching, workflows, usage, dismissed, toolQuery, toolMenu, toolNaming, toolsOpen, exported, exportedFor, droppedOpen, artifactMenu, docsOpen] = await Promise.all([
    inboxOf($, t), readBoard($), read($, boardProblemSlot), readShell($), nowIso($), read($, rootSlot),
    read($, filterSlot), read($, expandedSlot), read($, evidenceSlot),
    shows(tab === 'sessions' || tab === 'journal')(() => readPrompts($), [] as PromptRecord[]),
    shows(tab === 'sessions' || tab === 'journal')(async () => {
      const [sessions, own, open, all, decisionsShown] = await Promise.all([read($, projectSessionsSlot), $.session.id().catch(() => ''), read($, openSessionSlot), read($, sessionsAllSlot), read($, decisionsShownSlot)])
      return { sessions: (sessions as unknown as SessionSummary[] | null) ?? [], own, open, all: all === true, decisionsShown: typeof decisionsShown === 'number' ? decisionsShown : 20 }
    }, null),
    shows(tab === 'sessions')(() => read($, expandedTurnSlot), null as GemworksJson),
    read($, doneOpenSlot), read($, sessionFlowSlot), read($, sessionRunsSlot),
    read($, flowStateSlot), read($, flowSwitchSlot), read($, workflowsSlot),
    usageDrawn($), dismissedOf($), read($, toolQuerySlot), read($, toolMenuSlot), read($, toolNamingSlot), read($, toolsOpenSlot),
    // The last export's line, while its file is there: one moved or deleted since draws none. A look that fails keeps it.
    shows(tab === 'sessions' || tab === 'journal')(async () => {
      const [path, at] = await Promise.all([read($, exportedSlot), read($, rootSlot)])
      if (path === null || path === '' || at === null) return path
      return (await $.fs.exists(projectPath(at, path)).catch(() => true)) ? path : null
    }, null),
    shows(tab === 'sessions')(() => read($, exportedForSlot), null),
    shows(tab === 'items')(() => read($, droppedOpenSlot), false),
    shows(tab === 'items')(() => read($, artifactMenuSlot), null),
    shows(tab === 'items')(() => read($, docsOpenSlot), false),
  ])
  // Where this session runs, after 本会话 on the sessions tab.
  const env = tab === 'sessions' ? await envNow($, t, e.surface).then((x) => x.parts, () => [] as string[]) : []
  const memory = tab === 'sessions'
    ? { list: (await read($, memorySlot)) as MemoryList | null, group: await read($, memoryGroupSlot), menu: await read($, memoryMenuSlot), edit: await read($, memoryEditSlot), shown: ((await read($, memoryShownSlot)) as number | null) ?? 10 }
    : undefined
  // What the work made: the 产物 tab's list, and each work item's 产物 n.
  const made = tab === 'items' || tab === 'made'
    ? { madeAll: (await read($, madeAllSlot)) as unknown as MadeAll | null, madeView: (await read($, madeViewSlot)) as unknown as MadeView }
    : {}
  const rows = paneRows({
    board, problem, shell, tab, columns, maxRows: Math.max(4, e.props.scroll.bodyRows - 4), t, now, root: root ?? '', env, inbox, ...made,
    edits: $.can.edit,
    filter: filter as JournalFilter, expanded, evidence, prompts,
    ...(project !== null ? { project, scrolls: e.surface === 'terminal', unfolded: unfolded as unknown as { id: string; answer: string | null } | null } : {}),
    ...(tab === 'items' || tab === 'flow' || tab === 'made' ? { coach: {
      items: await workItems($), flows: await coachFlowsKept($), focus: (await read($, coachFocusSlot)) as unknown as CoachFocus | null, asks: tab === 'items' ? await openAsks($) : [],
      own: await $.session.id().catch(() => ''), open: ((await read($, workOpenSlot)) ?? []) as WorkGroup[],
      practices: (await practicesKept($))?.list ?? [], expanded: (await read($, manualExpandedSlot)) as string[] | null, menu: (await read($, manualMenuSlot)) as string | null,
      anywhereFrom: Number((await read($, manualAnywhereSlot)) ?? 0) || 0,
      triageView: { folded: ((await read($, triageFoldedSlot)) as string[] | null) ?? [], groupsFolded: ((await read($, triageGroupsFoldedSlot)) as string[] | null) ?? [], choices: ((await read($, triageChoicesSlot)) as unknown as Record<string, Verdict> | null) ?? {}, details: ((await read($, triageDetailsSlot)) as string[] | null) ?? [] },
      unfolded: (await read($, workUnfoldedSlot)) as string | null, sessions: ((await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null) ?? [],
      proposals: await proposalsKept($), rules: await rulesKept($), skipped: skippedSteps(await workItems($), await coachFlowsKept($), await proposalsKept($)),
      gone: await goneOnKept($), doing: await doingKept($),
      parts: { open: ((await read($, partsOpenSlot)) as string[] | null) ?? [], chosen: ((await read($, partsChosenSlot)) as string[] | null) ?? [] },
      ...(tab === 'flow' ? { ledger: await ledgerKept($) } : {}),
    } } : {}),
    exportedFor, doneOpen, droppedOpen, sessionItem: sessionFlow as string | null, ...(tab === 'sessions' ? { moved: await movedOf($, t) } : {}), sessionLimit: await read($, turnsShownSlot), picked: ((await read($, pickedSlot)) as string[] | null) ?? [], tidying: (await read($, tidyingSlot)) === true, sessionRuns: (sessionRuns as unknown as string[] | null) ?? [],
    flowState, switching, workflows: workflows as unknown as { bundled: string[]; installed: string[] } | null,
    usage, dismissed, toolQuery, toolMenu, toolNaming, toolsOpen: (toolsOpen as unknown as string[] | null) ?? [], outward: await outwardKept($), ...(tab === 'tools' ? { spends: (await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null } : {}),
    exported, artifactMenu, docsOpen, ...(memory !== undefined ? { memory } : {}),
  })
  const here = await attention
  const asked = here !== null && here[0].attention !== null && !here[0].attention.consumed ? here[0].attention.asks : undefined
  return here === null ? rows : [...nowRows({ reply: here[0].reply, standing: here[0].standing, memory: here[0].memory, queued: here[1], picks: here[0].attention?.picks ?? [], ...(asked !== undefined ? { asked } : {}), t }), ...heldRows(here[0].held, here[2], t, now), ...rows]
}

/** The board's header: the mark, the version, the dialogs; the work item, its stage and flow; where the session runs. */
export const REPO = 'https://github.com/geml-spec/gemworks'
export const LICENSE = 'AGPL-3.0-only'
/** The about and upgrade dialogs' links; the docs in the reader's language where there is a Chinese page. */
export const LINKS = {
  docs: { zh: `${REPO}/blob/main/README.zh.md`, other: `${REPO}#readme` },
  repo: REPO,
  feedback: `${REPO}/issues`,
  changelog: `${REPO}/blob/main/CHANGELOG.md`,
}

/**
 * Whether a directory holds a `.git` entry, as `$.fs.stat` first answered for
 * it: the module's memory, for the session. A directory that becomes a
 * checkout later in the session (git init in a directory seen before) is not
 * looked at again.
 */
export const LATE = Symbol('late')

/** One request to the CLI. Undefined when the bridge is unavailable; the band then says why. */
// The bridge held open: one Node for the session (`gemworks hook --serve`), its requests a line each, one at a time.
// A request it cannot take is 'unsent', and the caller starts a process of its own for it, as every request once did:
// one made while another is with the child (a tool call's check never waits behind a board that asks gh), or one the
// engine will not send. One sent and not answered in time is 'lost', and is not sent again (it may have acted). An open or a send
// the engine refuses or a child lost, three in a row, and this load stops trying: the plugin never stops on its own failure.

/** The marketplace Claude Code installed the plugin from, as the folder it runs from names it; none on another host. */
export function marketplaceOf(root: string): string | undefined {
  return root.split('\\').join('/').match(/\/plugins\/(?:cache|marketplaces)\/([^/]+)\//)?.[1]
}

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

export async function headerRows($: BoardHost, t: T): Promise<Header> {
  const [shell, stored] = await Promise.all([readShell($), read($, versionSlot)])
  const s = shell?.status ?? null
  // The version this module was loaded as; the folder's, from the CLI, only when it was not read.
  const version = stored ?? shell?.versions?.gemworks ?? ''
  const synced = shell?.versions?.gemworks
  const dialogs: Pressable[] = (['share', 'settings', 'upgrade', 'about'] as const).map((d) => ({ key: `dialog-${d}`, label: d === 'share' ? t('分享') : d === 'settings' ? t('设置') : d === 'upgrade' ? t('升级') : t('关于'), action: { op: 'dialog', dialog: d } }))
  const head: Header = { version, dialogs, ...(synced !== undefined && synced !== '' && version !== '' && synced !== version ? { synced } : {}) }
  if (s !== null && s.item.kind === 'item') {
    return { ...head, name: s.title ?? s.item.id, ...(s.state !== undefined ? { stage: s.paused ? `${s.state.title} · ${t('已暂停')}` : s.state.title } : {}), flow: s.workflow.title }
  }
  if (s !== null && s.item.kind === 'inactive') return { ...head, reason: s.item.reason }
  return head
}

/** The settings, upgrade, about and share dialogs as rows. */
export async function dialogRows($: BoardHost, t: T, dialog: Dialog, columns: number, surface: string): Promise<BoardRow[]> {
  // Drawn as grouped dialogs: a small grey label over each group, switches and one-of-several
  // whose whole row takes the press, a Select for a pick from a list, a shaded panel, facts in two columns, links on
  // one line. The terminal has a clipboard and desktop notifications; the desktop app gives a plugin neither.
  const terminal = surface === 'terminal'
  const text = (s: string, tone: Tone = 'normal'): BoardRow => ({ kind: 'text', text: truncate(s, columns), tone })
  const label = (key: string, s: string): BoardRow => ({ kind: 'label', key, text: s })
  const check = (key: string, checked: boolean, said: string, note?: string): BoardRow => ({ kind: 'check', key: `set-${key}`, label: said, ...(note !== undefined ? { note } : {}), on: checked, action: { op: 'setting', key, value: !checked } })
  const rows: BoardRow[] = []
  const [shell, stored, s, locale, picked, shown, status] = await Promise.all([
    readShell($), read($, versionSlot), readSettings($), read($, localeSlot), read($, shareSlot), read($, sharedTextSlot),
    dialog === 'share' ? shareStatus($, t) : Promise.resolve(''),
  ])
  const version = stored ?? shell?.versions?.gemworks ?? '?'
  if (dialog === 'settings') {
    // Only what works on the light flows; a strict workflow's own (its stage changes) shows where one is open. The
    // diagnosis last, off by default: the same setting /gemworks trace switches.
    const system = langOf('system', shell?.locale ?? locale ?? undefined)
    const names: Record<string, string> = { zh: '中文', en: 'English', ja: '日本語' }
    const languages: [string, string][] = [['system', t('跟随系统（{0}）', names[system] ?? system)], ['zh', '中文'], ['en', 'English'], ['ja', '日本語']]
    rows.push(label('language', t('语言')), {
      kind: 'select', key: 'lang', label: t('偏好语言'), value: s.language,
      options: languages.map(([value, l]) => ({ value, label: l })),
      actions: Object.fromEntries(languages.map(([value]) => [value, { op: 'setting', key: 'language', value } as BoardAction])),
    }, text(t('状态带、看板、提醒的文字跟着换；流程自己的标题和说明保持作者写的语言。'), 'dim'))
    // What needs a model, or Claude Code's reviewers, only where the host has them.
    if ($.can.model) rows.push(label('judge', t('状态带')), check('judge.enabled', s.judge.enabled, t('可直接输入回答状态带上的问题'), t('用小模型把你输入的文字匹配到待你决定的问题；有把握直接选，否则先问。')))
    if ($.can.model) rows.push(label('learn', t('学习')), check('learn.enabled', s.learn.enabled, t('从你的纠正里提议做法和流程步骤'), t('每条提示词交给小模型归类，攒成纠正账本、提议流程步骤；关掉后不再读你的提示词。')))
    if ($.can.critique) rows.push(label('critique', t('后台评论')), check('critique.enabled', s.critique.enabled, t('工作项完成后，在后台请多个视角找问题'), t('每个项目每天最多花 100 万 token；关闭后，到达评论这一步的工作项记为未评论。')))
    if (terminal) {
      rows.push(label('notify', t('桌面提醒')),
        check('notify.inbox', s.notify.inbox, t('待你决定的问题')),
        check('notify.confirm', s.notify.confirm, t('工作项到了要你确认的一步')),
        check('notify.refusal', s.notify.refusal, t('被规定拦下'), t('同一原因 3 分钟内只提一次')))
      if (shell?.status !== null && shell?.status !== undefined) rows.push(label('strict', t('固化流程')), check('notify.stage', s.notify.stage, t('阶段变更时提醒')))
    }
    rows.push(label('trace', t('诊断')), check('trace.enabled', s.trace.enabled, t('记录看板的点击和画面'), t('写进对话和 .geml/trace.log，排查看板问题时打开；打开后对话里会多出很多行。')))
  } else if (dialog === 'upgrade') {
    // Gemworks asks no server for its newest version: the update command says whether there is one.
    rows.push({ kind: 'panel', key: 'version', lines: [{ text: t('当前 {0}', version), tone: 'normal', bold: true }] })
    // How to update is the host's to say (BoardHost.plugin.update): its own command, or none when it updates the plugin itself.
    const commands = $.plugin.update
    const keyed = (base: string, i: number): string => (i === 0 ? base : `${base}-${i}`)
    if (terminal && commands.length > 0) {
      rows.push({ kind: 'buttons', items: commands.map((command, i) => ({ key: keyed('copy-update', i), label: `${t('更新')}: ${command}`, primary: i === 0, action: { op: 'copy', text: command } })) })
    } else if (commands.length > 0) {
      rows.push(text(commands.length === 1 ? t('更新命令（在终端里运行）') : t('更新命令（在终端里依次运行）'), 'dim'))
      commands.forEach((command, i) => rows.push({ kind: 'prose', key: keyed('update-command', i), text: command }))
    }
    // What this version brings: its section of the CHANGELOG the plugin ships, as written; nothing when it has none.
    let notes: string[] = []
    try { notes = releaseNotesOf(String(await $.fs.read(`${$.plugin.root}/CHANGELOG.md`)), version) } catch { /* no CHANGELOG beside the plugin */ }
    if (notes.length > 0) {
      rows.push(label('notes', t('本版更新内容')))
      for (const line of notes) rows.push(text(`· ${line}`))
    }
    rows.push({ kind: 'linkrow', key: 'link-changelog', items: [{ href: LINKS.changelog, label: t('完整 CHANGELOG') }] }, { kind: 'rule', key: 'rule-upgrade' })
    const market = marketplaceOf($.plugin.root)
    if (market !== undefined) rows.push(text(t('装在 marketplace {0}', market), 'dim'))
    // A host that cannot reload the plugin loads the new version only when it starts again.
    rows.push(text($.can.fill ? t('更新后下一个会话生效；本会话不受影响') : t('更新后要重启，新版本才会加载'), 'dim'))
  } else if (dialog === 'about') {
    rows.push({ kind: 'image', key: 'lockup', svg: LOCKUP_SVG, alt: 'Gemworks', width: 180 })
    rows.push(text(t('把写下一条提示词前要看的信息放在一处：工作进度、待决定事项、产物。流程用 GEML 编写，可替换、调整、导入。')))
    const engine = await read($, engineSlot)
    rows.push({ kind: 'facts', key: 'facts', rows: [[t('插件'), `gemworks ${version}`], ...(engine !== null ? [['Claude Code', engine] as [string, string]] : []), [t('许可'), LICENSE]] }, { kind: 'rule', key: 'rule-about' })
    const zh = langOf(s.language, shell?.locale ?? locale ?? undefined) === 'zh'
    rows.push({ kind: 'linkrow', key: 'links', items: [
      { href: zh ? LINKS.docs.zh : LINKS.docs.other, label: t('说明文档') },
      { href: LINKS.repo, label: t('仓库') },
      { href: LINKS.feedback, label: t('反馈') },
    ] })
  } else {
    const here = shell?.status
    if (here?.item.kind === 'item') rows.push({ kind: 'heading', key: 'share-title', text: t('分享 {0}', here.title ?? here.item.id), sub: '' })
    // A flow is a light one with its practices and rules, or the strict workflow where one is open; a work item's
    // journal is a strict workflow's only: on the light flows alone there is none, and exporting it would only fail.
    const strict = here !== null && here !== undefined
    const [flows, practices, own] = await Promise.all([coachFlowsKept($), practicesKept($), $.session.id().then(async (id) => turnItem(await workItems($), id)?.flow).catch(() => undefined)])
    const flowChoices = [...flows.map((f) => ({ name: f.name, title: f.title })), ...(strict ? [{ name: STRICT_FLOW, title: t('{0}（固化流程）', here.workflow.title) }] : [])]
    const kept = (picked as unknown as { what: ShareWhat; how: ShareHow; strip: boolean; flow?: string } | null) ?? { what: 'status', how: 'copy', strip: true }
    const flowName = flowChoices.some((f) => f.name === kept.flow) ? kept.flow : (flowChoices.find((f) => f.name === own) ?? flowChoices[0])?.name
    const flowTitle = flowChoices.find((f) => f.name === flowName)?.title ?? ''
    const flowPractices = (practices?.list ?? []).filter((p) => p.flow === flowName && p.deleted !== true && p.layer !== 'personal').length
    const whats: [ShareWhat, string, string][] = [
      ['status', t('当前位置'), t('进度、待办、最近产物')],
      ...(flowName !== undefined ? [['flow', t('一条流程'), flowName === STRICT_FLOW ? t('{0} · 状态机和它用的工具，给别的项目用', flowTitle) : t('{0} · 含 {1} 条做法，给别的项目或同事用', flowTitle, flowPractices)] as [ShareWhat, string, string]] : []),
      ['session', t('本会话'), t('提示词和那一轮做了什么；工具调用的输出不带')],
      ...(strict ? [['journal', t('这个工作项的记录'), t('每次阶段变更、凭据、产物、被拦，带哈希链，对方能校验')] as [ShareWhat, string, string]] : []),
    ]
    const choice = whats.some(([w]) => w === kept.what) ? kept : { ...kept, what: 'status' as ShareWhat }
    rows.push(label('what', t('分享内容')))
    for (const [what, said, note] of whats) {
      rows.push({ kind: 'radio', key: `what-${what}`, label: said, note, on: choice.what === what, action: { op: 'share-pick', what } })
      if (what === 'flow' && choice.what === 'flow' && flowChoices.length > 1) rows.push({ kind: 'buttons', items: flowChoices.map((f): Pressable => ({ key: `flow-${f.name}`, label: f.title, ...(f.name === flowName ? { primary: true } : {}), action: { op: 'share-pick', flow: f.name } })) })
    }
    rows.push(label('how', t('分享方式')), { kind: 'buttons', items: ([['copy', terminal ? t('复制文字') : t('显示文字')], ['file', t('存成文件')], ['pr', t('PR 评论')]] as const).map(([how, said]): Pressable => ({ key: `how-${how}`, label: said, ...(choice.how === how ? { primary: true } : {}), action: { op: 'share-pick', how } })) })
    if (choice.what === 'status') rows.push({ kind: 'panel', key: 'preview', lines: status.split('\n').filter((line) => line !== '').map((line) => ({ text: line, tone: 'normal' as Tone })) })
    rows.push({ kind: 'check', key: 'strip', label: t('去掉命令行里的绝对路径'), on: choice.strip, action: { op: 'share-pick', strip: !choice.strip } })
    rows.push({ kind: 'buttons', end: true, items: [
      { key: 'share-cancel', label: t('取消'), action: { op: 'dialog', dialog: null } },
      { key: 'share-go', label: choice.how === 'copy' ? (terminal ? t('复制') : t('显示')) : choice.how === 'file' ? t('存成文件') : t('发 PR 评论'), primary: true, action: { op: 'share', what: choice.what, how: choice.how, strip: choice.strip, ...(choice.what === 'flow' && flowName !== undefined ? { flow: flowName } : {}) } },
    ] })
    if (shown !== null && shown !== '') rows.push(text(t('选中后复制'), 'dim'), { kind: 'prose', key: 'shared-text', text: shown })
  }
  return rows
}

/** Where the work stands, as the share dialog says it: the same pending list as the band's, and what the work made. */
export const BOARD_READ_MS = 4_000

/**
 * `work`, or undefined once `ms` passed. The wait is cancelled when the work
 * answers first; where the engine gives no timer here, the work alone.
 */
export async function within<V>($: BoardHost, ms: number, work: Promise<V>): Promise<V | undefined> {
  if (typeof AbortController === 'undefined') return work
  const ctl = new AbortController()
  let timer: Promise<typeof LATE>
  try {
    timer = $.clock.sleep(ms, { signal: ctl.signal }).then(() => LATE, () => new Promise<typeof LATE>(() => undefined))
  } catch {
    return work
  }
  try {
    const r = await Promise.race([work, timer])
    return r === LATE ? undefined : (r as V)
  } finally {
    ctl.abort()
  }
}

/** The rows of one tab of the board, read for that tab alone; the work items open on 此刻. */

// ─── the board pane
/** A tab of the board: its id and label, whether it is the one shown, and the press that shows it. */
export interface BoardTabView { readonly id: BoardTab; readonly label: string; readonly active: boolean; readonly action: BoardAction }

/** What a pane draws on: the surface, and the room its body has, in columns and rows. */
export interface PaneRoom { readonly surface: string; readonly props: { readonly bodyColumns: number; readonly scroll: { readonly bodyRows: number } } }

/** The board pane as every host draws it: its header, its tabs, and the shown tab's label and rows. */
export interface BoardView { readonly head: Header | undefined; readonly tabs: readonly BoardTabView[]; readonly tab: BoardTab; readonly label: string; readonly rows: BoardRow[] }

/**
 * The board pane: the header and the shown tab's rows, each read on its own within BOARD_READ_MS, so one that fails or
 * is slow leaves the other; a tab this version no longer has (one kept from before an update) opens the work items.
 */
export async function boardView($: BoardHost, e: PaneRoom, t: T): Promise<BoardView> {
  const kept = await read($, tabSlot).catch(() => null)
  const tab: BoardTab = (TAB_IDS as readonly string[]).includes(kept as string) ? kept as BoardTab : HOME_TAB
  const label = tabs(t).find((x) => x.id === tab)?.label ?? tab
  const failed = (why: string): BoardRow => ({ kind: 'text', text: truncate(t('gemworks：{0}画不出来（{1}）', label, why), e.props.bodyColumns), tone: 'error' })
  const [head, rows] = await Promise.all([
    within($, BOARD_READ_MS, headerRows($, t)).catch(() => undefined),
    within($, BOARD_READ_MS, tabRows($, e, t, tab)).then(
      (r) => r ?? [failed(t('读取超时'))],
      (err: unknown) => [failed(reasonOf(err))],
    ),
  ])
  return { head, tab, label, rows, tabs: tabs(t).map((x) => ({ id: x.id, label: x.label, active: x.id === tab, action: { op: 'tab', tab: x.id } })) }
}
export async function loadFacts($: BoardHost): Promise<void> {
  // This session's id marks it open, so the other sessions leave the steps of its branch to it.
  let session: string | undefined
  try { session = await $.session.id() } catch { /* headless */ }
  const res = await $.request({ op: 'attention', ...(session !== undefined && session !== '' ? { session } : {}) }, SLOW_TIMEOUT_MS)
  if (res === undefined || !res.ok) return
  // The machine comes back with no workflow too, where the repository's facts do not.
  const host = res.host
  if (host !== undefined && JSON.stringify(host) !== JSON.stringify(await read($, hostSlot))) {
    await update($, hostSlot, () => host as unknown as GemworksJson)
    $.ui.invalidate('ui.render')
  }
  if (res.attention === undefined) return
  const dir = res.sessions
  if (dir !== undefined && dir !== (await read($, sessionsDirSlot)) && (await read($, boundSlot)) === null) {
    await update($, sessionsDirSlot, () => dir)
    await loadProjectSessions($)
  }
  const facts = res.attention
  // A branch no longer ahead (pushed, or gone), or a pull request no longer open, lets its hold go: the next time it comes up, it is asked about again.
  const dismissed = await dismissedOf($)
  const kept = heldSteps(dismissed, facts).dismissed
  if (kept.length !== dismissed.length) {
    await update($, dismissedSlot, () => kept as unknown as GemworksJson)
    try { await $.store.set(`dismissed:${(await read($, rootSlot)) ?? ''}`, kept as unknown as GemworksJson) } catch { /* the session keeps its own */ }
  }
  if (JSON.stringify(facts) === JSON.stringify(await read($, factsSlot))) return
  await update($, factsSlot, () => facts as unknown as GemworksJson)
  $.ui.invalidate('ui.render')
}

/** The waits between a start that got no answer and the next try by itself: soon, then slower, then every minute. */
export const PROMPTS_KEPT = 300
export async function restoreFromLog($: BoardHost): Promise<void> {
  const dir = await read($, sessionsDirSlot)
  if (dir === null) return
  try {
    const log = summarize(parseLog(await ownLogText($, dir, await $.session.id())))
    const was = await readPrompts($)
    if (withLogged(was, log).length === was.length) return
    await update($, promptsSlot, (w) => withLogged(((w as unknown) as PromptRecord[] | null) ?? [], log).slice(-PROMPTS_KEPT) as unknown as GemworksJson)
    $.clock.after(0, () => { void storePrompts($) })
    traceLine($, `prompts: back from the record, ${(await readPrompts($)).length - was.length}`)
  } catch { /* the tab shows what it holds */ }
}

/** One call noted in this session's book; a failure to count never stands in the call's way. */
export async function critiqueBand($: BoardHost, t: T): Promise<Pressable | undefined> {
  const left = pendingTriage(((await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null) ?? [], await workItems($)).reduce((n, x) => n + x.left.length, 0)
  if (left > 0) return { key: 'band-critique', label: t('评论：{0} 条待处理', left), action: { op: 'open-board', tab: 'items' } }
  if (((await read($, critiqueHeldSlot)) ?? []).length > 0) return { key: 'band-critique', label: t('评论：今天评论额度用完了'), action: { op: 'open-board', tab: 'tools' } }
  return undefined
}

/** The findings of an item's critique still waiting on the person's word; undefined when none wait. */
export interface BandNow { view: BandView; workflow: boolean; question?: string; options: Pressable[]; tail: Pressable[]; critiqued?: Pressable; learned?: Pressable; proposed?: Pressable }

/**
 * The band's line, as every host shows it: what waits on the person, the work item, a fresh judgement, what needs them
 * now (attention.ts), and what grew; `gap` a line saying what the host lacks, `retrying` a start that got no answer yet.
 */
export async function bandNow($: BoardHost, t: T, o: { gap: string | null; retrying: boolean }): Promise<BandNow> {
  let view: BandView
  // The board is a press away whenever there is a workflow, not only when something waits in it.
  let workflow = false
  let waitingOnPerson = 0
  let notice: { text: string; tone: 'dim' | 'normal' } | null = null
  try {
    const shell = await readShell($)
    const board = await readBoard($)
    const item = shell?.status?.item
    // What waits on the person, the same list the board's 待处理 shows: the current work item's things, then the others'.
    const inbox = pendingList(await inboxOf($, t), [...othersWaiting(board, item?.kind === 'item' ? item.id : undefined, t), ...(board !== null ? [...toolSuggestions(board, await usageDrawn($), await dismissedOf($), t), ...ciSuggestions(board, shell?.units ?? [], await dismissedOf($), t)] : [])])
    workflow = shell?.status != null || (await coachFlowsKept($)).length > 0
    waitingOnPerson = inbox.length
    // The initialization's count while it runs; its outcome, once, until the next prompt.
    const init = (await read($, initSlot)) as unknown as InitState | null
    notice = init === null ? null : init.state === 'running'
      ? { text: t('正在了解这个项目以前的会话（{0}/{1}），只存在本机 .geml/ 目录', init.done, init.total), tone: 'dim' as const }
      : { text: `${t('初始化完毕。欢迎使用。')}${init.failed > 0 ? t('（{0} 个会话读不了）', init.failed) : ''}`, tone: 'normal' as const }
    view = bandView({
      shell, problem: o.gap ?? (await read($, problemSlot)), setup: await read($, setupSlot), notice, todo: (await read($, todoSlot)) as unknown as TodoCount | null,
      inbox, timeline: board?.timeline ?? [], now: await nowIso($), t,
    })
    // Nothing waits on the person: the band names the work item this session was on last (coach.ts), not the stage the workflow holds.
    if (view.verb === t('进行中')) {
      const session = await $.session.id().catch(() => '')
      const own = (((await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null) ?? []).find((x) => x.id === session)
      const line = coachBand(await workItems($), await coachFlowsKept($), session, t, own?.turns.at(-1)?.at, await goneOnKept($), await doingKept($))
      if (line !== undefined) view = { ...view, verb: line.verb, title: line.title, note: line.note, detail: line.detail, actions: line.actions, ...(line.more.count > 0 ? { more: line.more } : {}) }
      else if (view.title === '') view = { ...view, verb: '', title: t('空闲') }
    }
    // No shell yet and a start that got no answer: the band says it is trying again, not 启动中… for good.
    if (shell === null && o.retrying && view.tone !== 'error') view = { ...view, note: t('桥接未应答，重试中') }
  } catch (err) {
    view = { verb: '', title: `gemworks：状态带画不出来（${reasonOf(err)}）`, tone: 'error', note: '', detail: '', actions: [], more: { count: 0, detail: '' } }
  }
  // A fresh judgement of the last prompt stands in for the one thing: what it took (with an undo), or what it asks.
  const judged = (await read($, judgedSlot)) as unknown as Judgement | null
  if (judged !== null && Date.parse(await nowIso($)) - Date.parse(judged.at) < JUDGEMENT_MS) {
    const line = judgementLine(judged, t)
    view = { ...view, verb: t('判定'), title: line.title, tone: 'normal', note: line.note, detail: `${judged.said}${SEP}${line.title}${line.note !== '' ? `${SEP}${line.note}` : ''}`, actions: line.actions }
  }
  // What needs the person now (attention.ts): the reply's asks and the steps only they can take lead, after a broken
  // bridge and a fresh judgement; the workflow's own waiting items and a pause come next; a line of steps still owed
  // stands in for "进行中" only when nothing else does.
  let attentionPresses: Pressable[] | null = null
  let question: string | undefined
  const judgedFresh = judged !== null && Date.parse(await nowIso($)) - Date.parse(judged.at) < JUDGEMENT_MS
  if (view.tone !== 'error' && !judgedFresh) {
    try {
      const at = await attentionNow($, t)
      const workflowWaits = waitingOnPerson > 0 || view.verb === t('已暂停')
      if (at.line !== null && (at.line.lead !== null || !workflowWaits)) {
        view = { verb: '', title: at.line.text, tone: at.line.lead === 'broken' ? 'error' : at.line.lead === 'maybe' ? 'dim' : 'normal', note: '', detail: at.line.text, actions: [], more: { count: 0, detail: '' } }
        attentionPresses = [...pressablesFor(at.lead, at.line.options, t), ...stepPressables(at.line.steps, t)]
        question = at.line.full
        const pressed = pressedOf(attentionPresses, await readQueued($))
        if (pressed !== undefined) { view = { ...view, note: pendingNote(pressed, t) }; attentionPresses = [] }
      }
    } catch { /* the workflow's line stands */ }
  }
  // Something else leads: the initialization's count stays as the dim words after it.
  if (notice !== null && attentionPresses !== null && view.note === '') view = { ...view, note: notice.text }
  // What grew, in a few words at the right: the practices learned today, a press that lists them on the flow tab
  // (their flows unfolded), and the proposals waiting.
  let proposed: Pressable | undefined
  let learned: Pressable | undefined
  // The critiques' findings waiting on the person's word: a press that opens the work items tab, where they are triaged.
  let critiqued: Pressable | undefined
  try { critiqued = await critiqueBand($, t) } catch { /* nothing said of it */ }
  try {
    const nowAt = await nowIso($)
    const openProposals = (await proposalsKept($)).filter((p) => p.status === 'open')
    const skipped = skippedSteps(await workItems($), await coachFlowsKept($), await proposalsKept($))
    const fresh = ((await practicesKept($))?.list ?? []).filter((p) => p.deleted !== true && isNew(p, nowAt, 1))
    if (fresh.length > 0) learned = { key: 'band-learned', label: t('新学到 {0} 条', fresh.length), action: { op: 'open-board', tab: 'flow', expand: [...new Set(fresh.map((p) => p.flow))] } }
    // A press opens the flow tab: a new kind of work is the card on top; a step to add, remove or skip is under its flow, unfolded.
    if (openProposals.length + skipped.length > 0) proposed = { key: 'band-proposals', label: t('{0} 条提议', openProposals.length + skipped.length), action: { op: 'open-board', tab: 'flow', expand: [...new Set([...openProposals.filter((p) => p.kind !== 'new-flow').map((p) => p.flow), ...skipped.map((x) => x.flow)])] } }
  } catch { /* nothing said of it */ }
  const options: Pressable[] = attentionPresses ?? view.actions
  const tail: Pressable[] = [
    ...(view.more.count > 0 ? [{ key: 'more', label: t('还有 {0} 件', view.more.count), action: { op: 'open-board', tab: 'items' } as BoardAction }] : []),
    ...(workflow ? [{ key: 'board', label: t('看板'), action: { op: 'open-board', tab: 'items' } as BoardAction }] : []),
  ]
  return { view, workflow, options, tail, ...(question !== undefined ? { question } : {}), ...(critiqued !== undefined ? { critiqued } : {}), ...(learned !== undefined ? { learned } : {}), ...(proposed !== undefined ? { proposed } : {}) }
}


/**
 * The rule tool: the rule for the practice whose 改成规定 the person pressed on this board, and for no other; what it
 * says back to the model. Whether the rule starts on watch is the press's to say, never an argument of the tool.
 */
export async function writeRule($: BoardHost, args: Record<string, unknown>): Promise<string> {
  const mark = await read($, pendingRuleSlot)
  const pending = mark !== null ? pendingRuleOf(mark) : null
  const id = typeof args['practice'] === 'string' ? args['practice'] : ''
  if (pending === null || pending.id !== id) return 'Not recorded: a rule is written only for the practice whose 改成规定 the person pressed.'
  const practice = ((await practicesKept($))?.list ?? []).find((p) => p.id === id)
  const flow = (await coachFlows($)).find((f) => f.name === practice?.flow)
  const requires = typeof args['requires'] === 'string' ? args['requires'] : ''
  const key = typeof args['key'] === 'string' ? args['key'].trim() : ''
  if (practice === undefined || flow === undefined) return 'Not recorded: that practice is gone.'
  if (!flow.states.some((st) => st.id === requires && !st.final)) return `Not recorded: ${flow.name} has no step "${requires}" (${flow.states.map((st) => st.id).join(', ')}).`
  if (key === '' || !/^[A-Za-z_][\w.-]*(\(.*\))?$/s.test(key)) return 'Not recorded: key is a tool key, as Bash(npm run deploy*).'
  // The rules as their file has them now: the new one is written after them, over nothing this session has not read.
  const fresh = await rulesFresh($)
  if (!fresh.read) return "Not recorded: the project's rules file (.geml/rules.geml) does not read whole (it is empty, or its rules block is not closed by a === line), so nothing is written over it. Tell the person; it is theirs to mend or delete. Do not call the rule tool again until they have."
  const at = await nowIso($)
  const text = typeof args['text'] === 'string' && args['text'].trim() !== '' ? args['text'].trim() : practice.text
  const rule: Rule = { id: `r${Date.parse(at).toString(36).slice(-6)}`, flow: flow.name, requires, key, text, why: practice.why, at, layer: 'project', from: `practice:${practice.id}`, ...(pending.watch ? { watch: true } : {}) }
  await saveRules($, [...fresh.rules, rule])
  await update($, pendingRuleSlot, () => null)
  const step = flow.states.find((st) => st.id === requires)?.title ?? requires
  // On watch it holds nothing, and whether it ever does is the person's press: the model is told so, not asked to act on it.
  return pending.watch
    ? `Rule written, on watch: a call matching ${key} while «${step}» is unmet is counted, not held. It holds only once the person presses 开始拦 on the flow tab.`
    : `Rule written: ${key} is held while «${step}» is unmet.`
}
