// The coach: the light flows a work item goes through — 新设计, 新功能, bugfix,
// 优化, 线上事故, 代码审查, 调研选型, 重构, 文档, 数据分析 — each its own statechart whose steps say who judges their leave
// requirement and what they prevent; the work items the model reports with the
// work tool at a turn's end (the steps met) and the person sets with a press,
// merged from every session's log; where each stands, worked out from the steps
// met (progress.ts); and what the board and the band draw of them: a row per
// work item on the work items tab, a picture per flow with items on it on the
// flow tab, a line for the band. A flow file is a `geml-statechart/v1`
// document; its diagram block's JSON is read here as it stands (the bridge's
// loader checks it). The work-item model itself is core/work.ts. Pure.
import type { Cell, Judge, Progress } from "../core/progress.js";
import { askedElsewhere, shortSession } from "../core/bind.js";
import { ENVIRONMENT_WORDS, type MetStep, type SessionSummary, type SessionTurn, type TurnMove } from "../core/session-log.js";
import { processGaps } from "../core/audit.js";
import { recommended, type CritiqueSize, type Finding, type PendingTriage, type Verdict } from "../core/critique.js";
import { isNew, type Practice } from "../core/practices.js";
import type { LedgerCard, PracticeCount, Quote } from "../core/corrections.js";
import type { Asked } from "../core/ask-tool.js";
import type { Pressable } from "./actions.js";
import type { BoardRow, FindingLine, TriageGroup } from "./board.js";
import type { T } from "./text.js";
import { hhmm } from "./time.js";
import { cellWidth } from "./band.js";
import { madePress } from "./made.js";
import type { MadeAllEntry } from "./protocol.js";
import type { Proposal, Rule } from "./growth.js";
import { ownItems, partsOf, waysBack } from "../core/work.js";
import { COACH_FLOWS, readCoachFlow, metOf, itemProgress, acceptanceOf, checklistsOf, unanswered, workItemsOf, WORK_TOOL, WORK_REMINDER, workPrompt, workContext, workEvents, pressEvent, holdEvent, closeEvent, takeOutEvents, turnItem, ruleItem, type CoachState, type CoachEdge, type CoachFlow, type ItemEvent, type WorkItem, type CoachFocus } from "../core/work.js";
export { COACH_FLOWS, readCoachFlow, metOf, itemProgress, workItemsOf, WORK_TOOL, WORK_REMINDER, workPrompt, workContext, workEvents, pressEvent, holdEvent, closeEvent, takeOutEvents, turnItem, ruleItem };
export type { CoachState, CoachEdge, CoachFlow, ItemEvent, WorkItem, CoachFocus };

/**
 * The flows as the person reads them: each title, need, pitfall and answer
 * through the words of their language. Ids and the rest stay as they are, so
 * every press still names the step it meant; a flow the project grew has no
 * entry in the words and keeps its own wording.
 */
export function flowsIn(flows: readonly CoachFlow[], t: T): CoachFlow[] {
  const say = (s: string): string => (s === "" ? "" : t(s));
  return flows.map((f) => ({
    ...f,
    title: say(f.title),
    states: f.states.map((s) => ({ ...s, title: say(s.title), need: say(s.need), prevents: say(s.prevents), answers: s.answers === null ? null : [say(s.answers[0]), say(s.answers[1])] as const, ...(s.checklist !== undefined ? { checklist: s.checklist.map((c) => ({ id: c.id, title: say(c.title) })) } : {}) })),
    // A way back's words (你要改) are the person's too: the flow tab shows them before the step they go back to.
    edges: f.edges.map((e) => ({ ...e, label: say(e.label) })),
    // What the project changed from the shipped flow, in the same words as its steps.
    ...(f.diff !== undefined ? { diff: { added: f.diff.added.map(say), removed: f.diff.removed.map(say) } } : {}),
    ...(f.missing !== undefined ? { missing: f.missing.map((m) => ({ ...m, title: say(m.title), need: say(m.need), prevents: say(m.prevents) })) } : {}),
  }));
}

/**
 * A question the person has not answered, as a card: its answers its buttons, the recommended first; a press says
 * "question：answer", the band's own words for it, so the turn and the record take it as the band's press.
 */
function askCard(q: Asked, k: number, t: T): BoardRow {
  const actions = q.options.map((label, i): Pressable => ({ key: `ask-${k}-${i}`, label, ...(i === 0 ? { primary: true as const } : {}), action: { op: "say", text: `${q.question}：${label}`, decisions: [`${q.question}：${label}`] } }));
  return { kind: "card", key: `ask-${k}`, icon: "ask", verb: t("定"), title: q.question, detail: [], actions };
}

/** The work items tab's groups: whose turn it is, and the items the person put aside. */
export type WorkGroup = "you" | "me" | "wait" | "held";

/** How many items a group lists before the rest wait behind its heading's press. */
export const WORK_SHOWN = 12;

/** A step as one mark and its title, for a surface that draws no chips: ✓ met, ▸ stands here, · ahead, ⚠ skipped. */
export function stripText(cells: readonly { title: string; cell: Cell }[]): string {
  const mark: Record<Cell, string> = { met: "✓", here: "▸", ahead: "·", skipped: "⚠" };
  return cells.map((c) => `${mark[c.cell]}${c.title}`).join(" ");
}

export interface WorkRowsOptions {
  /** The questions the person has not answered. */
  asks?: readonly Asked[];
  /** This session's id: a step offered for another session's item only says where it is done. */
  own?: string;
  /** The fact steps a check is under way for, by item id. */
  running?: ReadonlyMap<string, ReadonlySet<string>>;
  /** The groups listed whole. */
  open?: readonly WorkGroup[];
  /** The item unfolded under its row, and the sessions its history is read from. */
  unfolded?: string | null;
  sessions?: readonly SessionSummary[];
  /** The 好，做吧 the person pressed, still on their way. */
  gone?: readonly GoneOn[];
  /** The item the person's own turn took up, while that turn runs. */
  doing?: Doing | null;
  /** Every artifact the project's work made: each row's press to its own on the 产物 tab says how many. */
  made?: readonly MadeAllEntry[];
  /** Now: another session's item whose session has been silent past QUIET_MS says so. */
  now?: string;
  /** The critiques with findings waiting on the person's word (core/critique.ts pendingTriage), each listed under its item. */
  triage?: readonly PendingTriage[];
  /** How the person's triage stands on the board: what is unfolded, what is chosen. */
  triageView?: TriageView;
  /** The items whose parts are listed under their row, and the parts left for later the person chose (拿出来做, 放弃勾中的). */
  partsOpen?: readonly string[];
  partsChosen?: readonly string[];
}

/**
 * How the person's triage stands on the board: listed whole unless folded — the items whose findings the person folded,
 * the severities folded under an item (`<item>:<severity>`) — and the word chosen on each finding so far
 * (`<item>:<finding>`); none chosen, the recommended.
 */
export interface TriageView { folded: readonly string[]; groupsFolded: readonly string[]; choices: Readonly<Record<string, Verdict>>; details?: readonly string[] }

const SEVERITY: Record<Finding["severity"], string> = { must: "必须改", should: "建议改", taste: "品味之争" };
const TONE: Record<Finding["severity"], "error" | "warning" | "dim"> = { must: "error", should: "warning", taste: "dim" };
const SEVERITIES = ["must", "should", "taste"] as const;
/** The words a finding can be given, in the order its cells stand: 收 / 不收 / 以后 / 已改. */
const VERDICTS = ["take", "decline", "later", "fixed"] as const;
const SIZE_WORDS: Record<CritiqueSize, string> = { small: "小档", medium: "中档", large: "大档" };
/** The widest the lenses' column gets, in cells; longer lenses are cut. */
const LENS_MAX = 14;

/** The word chosen on a finding: the person's, else the recommended one. */
export const choiceOf = (view: TriageView, item: string, f: Finding): Verdict => view.choices[`${item}:${f.id}`] ?? recommended(f);

/**
 * A critique waiting on the person, as sketch A has it, unfolded unless the person folded it: a line under its item, its
 * findings by severity, each with 收 / 不收 / 以后 / 已改 (the chosen one marked), and 确定 that gives every word at once;
 * folded, the line alone.
 */
export function triageRows(x: PendingTriage, t: T, view: TriageView = { folded: [], groupsFolded: [], choices: {} }): BoardRow[] {
  const id = x.item.id;
  const counts = SEVERITIES.map((sev) => ({ word: t(SEVERITY[sev]), n: x.left.filter((f) => f.severity === sev).length, tone: TONE[sev] })).filter((c) => c.n > 0);
  const recommendAll: Pressable = { key: `triage-${id}-all`, label: t("全部采用推荐"), primary: true, action: { op: "critique-pick", item: id, critique: x.critique.at, picks: x.left.map((f) => ({ finding: f.id, verdict: recommended(f) })) } };
  const open = !view.folded.includes(id);
  const fold: Pressable = { key: `triage-${id}-open`, label: open ? t("收起 ▴") : t("逐条查看 ▾"), action: { op: "triage-open", item: id, open: !open } };
  // How big the model measured the item: it set how many lenses ran.
  const size = x.critique.size !== undefined ? ` · ${t(SIZE_WORDS[x.critique.size])}` : "";
  const head = { kind: "critique" as const, key: `triage-${id}`, text: `${t("评论提出 {0} 条", x.left.length)}${size}`, counts };
  if (!open) return [{ ...head, actions: [fold, recommendAll], groups: [] }];
  const labels = [t("采纳"), t("不采纳"), t("以后"), t("已改")];
  const width = Math.max(...labels.map(cellWidth)) + 2;
  const lensWidth = Math.min(LENS_MAX, Math.max(...x.left.map((f) => cellWidth(f.lenses.join(" · ")))));
  const groups: TriageGroup[] = [];
  for (const sev of SEVERITIES) {
    const group = x.left.filter((f) => f.severity === sev);
    if (group.length === 0) continue;
    const shown = !view.groupsFolded.includes(`${id}:${sev}`);
    groups.push({
      key: `triage-${id}-${sev}`, text: `${t(SEVERITY[sev])} · ${group.length}`, tone: TONE[sev], open: shown,
      fold: { key: `triage-${id}-${sev}-fold`, label: shown ? "▾" : "▸", action: { op: "triage-group", group: `${id}:${sev}`, open: !shown } },
      findings: !shown ? [] : group.map((f): FindingLine => {
        const on = choiceOf(view, id, f);
        // Its why, where and fix under it while the person has it open: what they judge it by.
        const opened = (view.details ?? []).includes(`${id}:${f.id}`);
        const detail = opened ? [t("为什么：{0}", f.why), ...(f.where !== undefined ? [t("在哪：{0}", f.where)] : []), ...(f.fix !== undefined ? [t("怎么改：{0}", f.fix)] : [])] : undefined;
        return {
          key: `triage-${id}-${f.id}`, title: f.title, lenses: f.lenses.join(" · "), lensWidth,
          toggle: { key: `triage-${id}-${f.id}-detail`, label: f.title, action: { op: "triage-detail", item: id, finding: f.id, open: !opened } }, ...(detail !== undefined ? { detail } : {}),
          options: VERDICTS.map((verdict, n) => ({ press: { key: `triage-${id}-${f.id}-${verdict}`, label: labels[n] as string, action: { op: "triage-choose", item: id, finding: f.id, verdict } }, on: on === verdict, width })),
        };
      }),
    });
  }
  const chosen = x.left.map((f) => ({ finding: f.id, verdict: choiceOf(view, id, f) }));
  const tally = VERDICTS.map((v, n) => ({ word: labels[n] as string, n: chosen.filter((c) => c.verdict === v).length })).filter((c) => c.n > 0);
  const confirm: Pressable = { key: `triage-${id}-confirm`, label: t("确定：{0}", tally.map((c) => `${c.word} ${c.n}`).join(" · ")), primary: true, action: { op: "critique-pick", item: id, critique: x.critique.at, picks: chosen } };
  return [{ ...head, actions: [fold], groups, confirm }];
}

/** How long a session's record stays silent before its items are drawn as left by it (在别的会话里（已结束）). */
export const QUIET_MS = 86_400_000;

/**
 * A 好，做吧 the person pressed: the item, the next step it said (`sent` by the press, else `filled` into the prompt box) and the item's record it was pressed on.
 * `filled` while the step waits in the box for the person's Enter; once sent, the turn ends to wait for before its own
 * turn starts (1 when a turn was running, 0 when the session was idle), and the ends since.
 */
export interface GoneOn { id: string; next: string; at: string; wait: number; ends: number; filled?: boolean; sent?: boolean }

/**
 * What a pressed 好，做吧 shows in place of its button while the item stands as it was pressed: 排队中 while the step it
 * sent is on its way or waits behind the turn that was running, 回车发送 while it waits in the prompt box, 进行中 until its
 * own turn ends. Nothing once that turn has ended, or once the item was reported again (its record changed): the button
 * is offered again if a next step still is.
 */
export function goneOnNote(i: WorkItem, gone: readonly GoneOn[] | undefined, t: T): string | undefined {
  const g = (gone ?? []).find((x) => x.id === i.id && x.next === i.next && x.at === i.at);
  if (g === undefined) return undefined;
  if (g.filled === true) return g.sent === true ? t("排队中 {0}", i.next) : t("回车发送 {0}", i.next);
  if (g.ends > g.wait) return undefined;
  return g.ends < g.wait ? t("排队中 {0}", i.next) : t("进行中 {0}", i.next);
}

/**
 * The pressed 好，做吧 once the person sent a prompt: the step they sent as it stood in the box starts its count, behind
 * the turn that was running (`behind`) or as the turn it opens; one still in the box when they sent something else was
 * left there, and the button comes back; one the press sent itself is still on its way.
 */
export function goneOnSent(gone: readonly GoneOn[], said: string, behind: boolean): GoneOn[] {
  return gone.flatMap((g) => (g.filled !== true ? [g] : g.next.trim() === said.trim() ? [{ id: g.id, next: g.next, at: g.at, wait: behind ? 1 : 0, ends: 0 }] : g.sent === true ? [g] : []));
}

/** The presses still on their way after a turn ended: each sent counts the end, and leaves once its own turn has ended; one still in the box waits. */
export function goneOnAfterTurn(gone: readonly GoneOn[]): GoneOn[] {
  return gone.map((g) => (g.filled === true ? g : { ...g, ends: g.ends + 1 })).filter((g) => g.filled === true || g.ends <= g.wait);
}


/** The item the person's own turn took up, as its record stood when the turn started. */
export interface Doing { id: string; next: string; at: string }

/**
 * What the item the person's own turn took up shows in place of 好，做吧 while that turn runs: 我在做. Nothing once the
 * item was reported again (its record changed): what it says next is for after this turn.
 */
export function doingNote(i: WorkItem, doing: Doing | null | undefined, t: T): string | undefined {
  return doing != null && doing.id === i.id && doing.next === i.next && doing.at === i.at ? t("进行中：{0}", i.next) : undefined;
}

/**
 * The work items tab's rows: the questions waiting on the person that belong to no item on the way (等你定), then the
 * items by whose turn it is — 等你, 我来, 等结果 — and those put aside (已暂缓, folded). Each item's row: its flow, its
 * steps as cells (met, here, ahead, skipped), what it needs or what comes next, the presses that are the person's (a
 * step they judge: its two words; the model's next step: 好，做吧 and 暂缓处理), and the arrow to its flow; the
 * questions about it under it. A group lists its first WORK_SHOWN items until its heading's press lists it whole.
 */
export function workRows(items: readonly WorkItem[], flows: readonly CoachFlow[], t: T, o: WorkRowsOptions = {}): BoardRow[] {
  flows = flowsIn(flows, t);
  const asks = o.asks ?? [];
  const triaged = new Set((o.triage ?? []).map((x) => x.item.id));
  // A part is listed under its item; a closed item stays, among the work put aside, while it has parts left for later.
  const later = (i: WorkItem): boolean => partsOf(items, i.id).some((x) => x.status === "held");
  const shown = ownItems(items).filter((i) => i.status === "open" || i.status === "held" || (i.status === "done" && (triaged.has(i.id) || later(i))));
  const loose = asks.filter((q) => q.item === undefined || !shown.some((i) => i.id === q.item));
  const rows: BoardRow[] = loose.length > 0 ? [{ kind: "section", key: "asks", text: t("待你决定"), count: loose.length }, ...loose.map((q) => askCard(q, asks.indexOf(q), t))] : [];
  const placed = shown.map((i) => place(i, flows, o, items));
  const heading: Record<WorkGroup, string> = { you: t("待你处理"), me: t("我来"), wait: t("等结果"), held: t("已暂缓") };
  for (const group of ["you", "me", "wait", "held"] as const) {
    const all = placed.filter((x) => x.group === group);
    if (all.length === 0) continue;
    const whole = (o.open ?? []).includes(group);
    const listed = group === "held" && !whole ? [] : whole ? all : all.slice(0, WORK_SHOWN);
    const folds = group === "held" || all.length > WORK_SHOWN;
    rows.push({
      kind: "section", key: `work-${group}`, text: heading[group], count: all.length,
      ...(folds ? { fold: { key: `work-fold-${group}`, label: whole ? t("收起") : t("展开"), action: { op: "work-fold", group, open: !whole } } } : {}),
    });
    for (const x of listed) rows.push(...itemRows(x, flows, asks, t, o));
  }
  return rows;
}

/** Where a work item stands: its flow, its progress on it, whose turn it is (the group it is listed under), and its parts. */
interface Placed { i: WorkItem; flow: CoachFlow | undefined; p: Progress | undefined; group: WorkGroup; parts: WorkItem[] }

function place(i: WorkItem, flows: readonly CoachFlow[], o: WorkRowsOptions, all: readonly WorkItem[] = []): Placed {
  const flow = flows.find((f) => f.name === i.flow);
  const p = flow !== undefined ? itemProgress(i, flow, o.running?.get(i.id)) : undefined;
  // Findings of its critique waiting on the person: theirs to triage, closed or not.
  const waits = (o.triage ?? []).some((x) => x.item.id === i.id);
  const parts = partsOf(all, i.id);
  // Closed with parts left for later: it stands with them among the work put aside.
  const aside = i.status === "held" || (i.status === "done" && !waits && parts.some((x) => x.status === "held"));
  const group: WorkGroup = aside ? "held" : waits ? "you" : p === undefined || p.whose === "done" ? "me" : p.whose;
  return { i, flow, p, group, parts };
}

/** The order an item's parts are listed in, and their words — counted, and before a part's title: to fix, left for later, fixed. */
const PART_ORDER = ["open", "held", "done"] as const;
const PART_COUNT: Record<(typeof PART_ORDER)[number], string> = { open: "要改 {0}", held: "以后再说 {0}", done: "已改 {0}" };
const PART_LINE: Record<"open" | "done", string> = { open: "○ 要改 · {0}", done: "✓ 已改 · {0}" };

/**
 * An item's parts under its row: a line with how many of each (评论 n 条 when its critique raised them, 功能点 n when
 * they were taken out together into it) and the press that lists them; listed, each with its word — the ones left for
 * later each a box to choose, and the chosen 拿出来做 into a new item of their own, or 放弃.
 */
function partRows(i: WorkItem, parts: readonly WorkItem[], flow: CoachFlow | undefined, t: T, o: WorkRowsOptions): BoardRow[] {
  const critique = flow?.states.find((s) => s.background === true && !s.final);
  const raised = critique !== undefined && i.met.some((m) => m.step === critique.id);
  const counts = PART_ORDER.map((s) => ({ s, n: parts.filter((x) => x.status === s).length })).filter((c) => c.n > 0).map((c) => t(PART_COUNT[c.s], c.n)).join(" · ");
  const lead = raised ? t("评论 {0} 条：{1}", parts.length, counts) : t("功能点 {0}：{1}", parts.length, counts);
  const unfolded = (o.partsOpen ?? []).includes(i.id);
  const rows: BoardRow[] = [{ kind: "presses", key: `parts-${i.id}`, lead, items: [{ key: `parts-fold-${i.id}`, label: unfolded ? t("收起 ▴") : t("展开 ▾"), action: { op: "parts-open", id: i.id, open: !unfolded } }] }];
  if (!unfolded) return rows;
  const chosen = (o.partsChosen ?? []).filter((id) => parts.some((x) => x.id === id && x.status === "held"));
  for (const s of PART_ORDER) {
    for (const x of parts.filter((y) => y.status === s)) {
      if (s === "held") rows.push({ kind: "check", key: `part-${x.id}`, label: x.title, note: t("以后再说"), on: chosen.includes(x.id), action: { op: "part-choose", id: x.id, on: !chosen.includes(x.id) } });
      else rows.push({ kind: "text", text: t(PART_LINE[s], x.title), tone: s === "done" ? "dim" : "normal" });
    }
  }
  if (chosen.length > 0) {
    rows.push({ kind: "buttons", items: [
      { key: `parts-take-${i.id}`, label: t("拿出来做（{0} 条）", chosen.length), primary: true, action: { op: "parts-take", parent: i.id, parts: chosen } },
      { key: `parts-drop-${i.id}`, label: t("放弃勾中的"), action: { op: "parts-drop", parts: chosen } },
    ] });
  }
  return rows;
}

/**
 * One work item's rows, as the work items tab and the flow tab list it: its steps as cells, what it needs or what
 * comes next, the presses that are the person's, the questions about it; unfolded, how it came here. `tag`: the flow
 * named on the row (none on the flow tab, under the flow's own heading).
 */
function itemRows({ i, flow, p, group, parts }: Placed, flows: readonly CoachFlow[], asks: readonly Asked[], t: T, o: WorkRowsOptions, tag = true): BoardRow[] {
  const rows: BoardRow[] = [];
  {
    {
      const here = flow?.states.find((s) => s.id === p?.here);
      const elsewhere = o.own !== undefined && i.session !== o.own;
      const actions: Pressable[] = [];
      let detail = i.needs !== "" ? t("还需：{0}", i.needs) : here !== undefined && here.need !== "" ? t("还需：{0}", here.need) : "";
      // The step it stands at asks things one by one: how many are still unanswered comes before any other word on it
      // (which, unfolded). Put aside, it says nothing of them: they are for when it is taken up again.
      const open = here !== undefined && i.status !== "done" && group !== "held" ? unanswered(i, here) : [];
      if (open.length > 0 && here !== undefined) detail = t("{0} {1} 项没答", here.title, open.length);
      // At the step its acceptance is proved at: how many lines have no evidence, or only a weak environment's.
      const acc = flow !== undefined ? acceptanceOf(i, flow) : undefined;
      if (open.length === 0 && acc !== undefined && here !== undefined && acc.step?.id === here.id && i.status !== "done") {
        const none = acc.rows.filter((r) => r.state === "none").length, weak = acc.rows.filter((r) => r.state === "weak").length;
        const parts = [...(none > 0 ? [t("{0} 条没证据", none)] : []), ...(weak > 0 ? [t("{0} 条只在弱环境过", weak)] : [])];
        if (parts.length > 0) detail = t("还需：验收 {0} 条里 {1}", acc.rows.length, parts.join(t("，")));
      }
      const triage = (o.triage ?? []).find((x) => x.item.id === i.id);
      // Closed, with findings waiting or parts left for later: what it needed is behind it; the lines under it say what waits.
      if (i.status === "done") detail = "";
      if (group === "held") {
        // Closed, standing here for the parts it left for later: nothing to take up again but those.
        if (i.status === "held") actions.push({ key: `work-unhold-${i.id}`, label: t("取消暂缓"), action: { op: "work-hold", id: i.id, held: false } });
      } else if (group === "you" && here !== undefined && i.status !== "done" && open.length > 0) {
        // The step still asks things: the model drafts the answers for the person to go over, before it is theirs to judge.
        const draft = t("起草 #{0} 的{1}：{2}", i.id, here.title, open.map((c) => c.title).join(t("、")));
        actions.push({ key: `work-draft-${i.id}`, label: t("起草{0}", here.title), primary: true, action: { op: "work-go-on", id: i.id, next: draft, at: i.at } });
      } else if (group === "you" && here !== undefined && i.status !== "done") {
        const [yes, no] = here.answers ?? [t("好了"), t("没好")];
        actions.push({ key: `work-yes-${i.id}`, label: yes, primary: true, action: { op: "work-meet", id: i.id, step: here.id, yes: true, label: yes } }, ...noButtons(`work-no-${i.id}`, i.id, flow, here.id, no));
      } else if (group === "me") {
        // Another session's item, that session silent for a day: it will not move by itself, which the row says.
        const quiet = elsewhere && o.now !== undefined && (o.sessions ?? []).some((s) => s.id === i.session && Date.parse(o.now as string) - Date.parse(s.last) > QUIET_MS);
        const where = quiet ? t("在其他会话中（已结束）") : t("在其他会话中");
        // Parts still to fix come first: the item goes back to its acceptance once they are (改完再回到验收).
        const fixing = i.status === "open" ? parts.filter((x) => x.status === "open").length : 0;
        const critique = flow !== undefined ? flow.states.findIndex((s) => s.background === true && !s.final) : -1;
        const then = critique >= 0 ? flow?.states.slice(critique + 1).find((s) => s.background !== true) : undefined;
        const step = fixing > 0 ? { ...i, next: t("改完 #{0} 的 {1} 条要改的，再回到{2}", i.id, fixing, then?.title ?? "") } : i;
        if (step.next !== "") {
          // Pressed already, or the turn running is on it: what became of it, not the button again.
          const pressed = goneOnNote(step, o.gone, t) ?? doingNote(step, o.doing, t);
          detail = pressed ?? (fixing > 0 ? t("下一步：改完 {0} 条要改的，再回到{1}", fixing, then?.title ?? "") : t("下一步：{0}", step.next));
          if (elsewhere) detail = `${detail} · ${where}`;
          else if (pressed === undefined) actions.push({ key: `work-go-on-${i.id}`, label: t("开始执行"), primary: true, action: { op: "work-go-on", id: i.id, next: step.next, at: i.at } });
        } else if (elsewhere) detail = detail !== "" ? `${detail} · ${where}` : where;
        // Another session's item is taken over here, and 好，做吧 offered on it then; any is closed by the person's word.
        if (elsewhere) actions.push({ key: `work-take-${i.id}`, label: t("转到本会话"), primary: true, action: { op: "work-take", id: i.id } });
        actions.push(
          { key: `work-done-${i.id}`, label: t("标为完成"), action: { op: "work-close", id: i.id, status: "done" } },
          { key: `work-hold-${i.id}`, label: t("暂缓"), action: { op: "work-hold", id: i.id, held: true } },
        );
      }
      const cells = flow !== undefined && p !== undefined ? p.cells.map((c) => ({ title: (flow.states.find((s) => s.id === c.id) as CoachState).title, cell: c.cell })) : [];
      const unfolded = o.unfolded === i.id;
      const go: Pressable = { key: `work-go-${i.id}`, label: t("看流程"), action: { op: "coach-go", flow: i.flow, id: i.id } };
      const made = madePress(o.made, i.id, t);
      rows.push({
        kind: "work", key: `work-${i.id}`, flow: i.flow, tag: tag ? flow?.title ?? i.flow : "", title: i.title, cells, detail, actions, go,
        open: { key: `work-open-${i.id}`, label: i.title, action: { op: "work-unfold", id: unfolded ? null : i.id } },
        ...(made !== undefined ? { made } : {}),
      }, ...asks.filter((q) => q.item === i.id).map((q) => askCard(q, asks.indexOf(q), t)), ...(triage !== undefined ? triageRows(triage, t, o.triageView) : []), ...(parts.length > 0 ? partRows(i, parts, flow, t, o) : []));
      // A question another session asked about it: said here, answered there (a press here could not reach that session).
      const theirs = askedElsewhere(o.sessions ?? [], o.own).filter((q) => q.item === i.id && !asks.some((a) => a.question === q.question));
      for (const q of theirs) rows.push({ kind: "text", text: t("会话 {0} 在问：{1}", shortSession(q.session), oneLine(q.question, ASK_SHOWN)), tone: "dim" });
      if (theirs.length > 0) rows.push({ kind: "text", text: t("去那个会话里回答"), tone: "dim" });
      // Unfolded: how it came here — each turn that moved it, what it decided — then its prompts and its flow.
      if (unfolded) {
        // Its steps' checklists first: each thing asked and the item's answer, or that it has none.
        for (const l of flow !== undefined ? checklistsOf(i, flow) : []) {
          rows.push({ kind: "text", text: l.step.title, tone: "dim" });
          for (const r of l.rows) rows.push({ kind: "text", text: `${r.title}  ${r.answered !== undefined ? oneLine(r.answered.answer, ANSWER_SHOWN) : t("未答")}`, tone: "dim" });
        }
        // Then its acceptance lines: each with the environment it was proved in, marked when that is below the step's.
        if (acc !== undefined && acc.rows.length > 0) {
          rows.push({ kind: "text", text: t("验收条目"), tone: "dim" });
          for (const r of acc.rows) {
            const where = r.state === "none" ? t("没有证据") : `${t(ENVIRONMENT_WORDS[r.environment ?? ""] ?? "")}${r.state === "weak" ? t(" · 弱") : ""}`;
            rows.push({ kind: "text", text: `${r.state === "none" ? "○" : "✓"} ${oneLine(r.line, ANSWER_SHOWN)}  ${where}`, tone: "dim" });
          }
        }
        const history = itemHistory(i.id, o.sessions ?? [], flows, t);
        const shownNow = history.slice(-HISTORY_SHOWN);
        if (history.length > shownNow.length) rows.push({ kind: "text", text: t("…再往前 {0} 条", history.length - shownNow.length), tone: "dim" });
        for (const h of shownNow) rows.push({ kind: "text", text: `${hhmm(h.at)}  ${h.text}`, tone: "dim" });
        if (history.length === 0) rows.push({ kind: "text", text: t("尚未经过"), tone: "dim" });
        if (i.goal !== "") rows.push({ kind: "text", text: t("最后：{0}", i.goal), tone: "dim" });
        // 放下 under the unfolded row, not on the folded one: given up, it is counted under 放下.
        rows.push({ kind: "buttons", items: [
          { key: `work-prompts-${i.id}`, label: t("查看此项提示词"), action: { op: "session-item", id: i.id } }, go,
          { key: `work-brief-${i.id}`, label: t("生成简报"), action: { op: "work-brief", id: i.id } },
          ...(group !== "held" ? [{ key: `work-drop-${i.id}`, label: t("放弃"), action: { op: "work-close" as const, id: i.id, status: "dropped" as const } }] : []),
        ] });
      }
    }
  }
  return rows;
}

const stepTitle = (flows: readonly CoachFlow[], flow: string, id: string): string => flows.find((f) => f.name === flow)?.states.find((s) => s.id === id)?.title ?? id;

/** How a step was met in words: by the person's words, by their press, or as is. */
function metWords(m: MetStep, title: string, t: T): string {
  return m.said !== undefined ? t("✓{0} · 你说「{1}」", title, m.said) : m.pressed === true ? t("✓{0} · 你按的", title) : `✓${title}`;
}

/** A move of a work item in words: the steps met, else where it went (a way back), else how it ended or was put aside. */
function moveWords(mv: TurnMove, flows: readonly CoachFlow[], t: T): string {
  if (mv.status === "held") return t("已暂缓");
  if (mv.status === "dropped") return t("放弃");
  if (mv.met.length > 0) return mv.met.map((m) => metWords(m, stepTitle(flows, mv.flow, m.step), t)).join(" ");
  return mv.status === "done" ? t("完成") : t("到「{0}」", stepTitle(flows, mv.flow, mv.state));
}

/** What a turn did, in words for the sessions tab: each work item it moved and how, each decision, each practice it learned. */
export function turnWords(turn: SessionTurn, flows: readonly CoachFlow[], learned: readonly Practice[], t: T): string[] {
  flows = flowsIn(flows, t);
  return [
    ...(turn.moved ?? []).map((mv) => `→ ${mv.title} ${moveWords(mv, flows, t)}`),
    ...turn.decisions.map((d) => decidedWords(turn, d, t)),
    ...learned.map((x) => t("新增：{0}", x.text)),
  ];
}

/** A turn's decision in words, saying whose it is: the person's own, or one only the model recorded. */
const decidedWords = (turn: SessionTurn, d: string, t: T): string => t(turn.byPerson?.includes(d) === true ? "你定：{0}" : "模型记：{0}", d);

/**
 * The buttons that say a step is not met: one, taking the item back the step's way; or one for each way back where the
 * step has several, named as the flow names that way, so the person says how far back it goes.
 */
function noButtons(key: string, id: string, flow: CoachFlow | undefined, step: string, no: string): Pressable[] {
  const ways = flow !== undefined ? waysBack(flow, step) : [];
  if (ways.length === 0) return [{ key, label: no, action: { op: "work-meet", id, step, yes: false, label: no } }];
  return ways.map((e) => ({ key: `${key}-${e.to}`, label: e.label, action: { op: "work-meet", id, step, yes: false, label: e.label, to: e.to } }));
}

/** How much of another session's question a row shows. */
const ASK_SHOWN = 80;
/** How much of a checklist answer an unfolded row shows; the whole of it is on the item's sign-off sheet. */
export const ANSWER_SHOWN = 48;
const oneLine = (s: string, max: number): string => { const flat = s.replace(/\s+/g, " ").trim(); return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat; };

/** A work item's history, oldest first, across every session: each turn that moved it — how, and what that turn decided. */
export function itemHistory(id: string, sessions: readonly SessionSummary[], flows: readonly CoachFlow[], t: T): { at: string; text: string }[] {
  flows = flowsIn(flows, t);
  const out: { at: string; text: string }[] = [];
  for (const s of sessions) {
    for (const turn of s.turns) {
      const mv = (turn.moved ?? []).find((x) => x.id === id);
      if (mv === undefined) continue;
      out.push({ at: mv.at, text: moveWords(mv, flows, t) });
      for (const d of turn.decisions) out.push({ at: mv.at, text: decidedWords(turn, d, t) });
    }
  }
  return out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

/** How many entries of a work item's history its row lists when unfolded, the newest. */
export const HISTORY_SHOWN = 8;

/** The flow tab's options: the work item whose arrow was pressed, the flows whose practices are listed (null: the first flow's), now. */
/** How many days of a flow's growth the flow tab lists, newest first. */
export const GROWTH_SHOWN = 8;

/** A local day as month-day (11-09), and as the key it sorts by (2026-11-09). */
const localDay = (iso: string): { key: string; day: string } => {
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return { key: `${d.getFullYear()}-${mm}-${dd}`, day: `${mm}-${dd}` };
};

/**
 * How a flow grew, a day at a time, newest first: the practices learned on its steps, moved in from memory or added
 * by the team; the steps added, put back from the shipped flow or taken out, and the ones proposed and not wanted;
 * the rules hung on its steps. A day with one practice says why it was learned.
 */
export function growthDays(f: CoachFlow, practices: readonly Practice[], proposals: readonly Proposal[], rules: readonly Rule[], t: T): { key: string; day: string; text: string }[] {
  const stepWords = (id: string): string => (id === "*" ? t("本流程通用") : f.states.find((s) => s.id === id)?.title ?? f.missing?.find((m) => m.id === id)?.title ?? id);
  const byDay = new Map<string, { day: string; parts: string[]; why: string[] }>();
  const at = (iso: string): { day: string; parts: string[]; why: string[] } => {
    const { key, day } = localDay(iso);
    const was = byDay.get(key) ?? { day, parts: [], why: [] };
    byDay.set(key, was);
    return was;
  };
  // Practices: a day's, by how they came, each kind once with the steps they came to.
  const kinds: [string, (p: Practice) => boolean][] = [
    ["{0} 新增 {1} 条做法", (p) => p.by !== "memory" && p.layer !== "team"],
    ["{0} 从记忆学到 {1} 条", (p) => p.by === "memory"],
    ["{0} 团队加了 {1} 条", (p) => p.by !== "memory" && p.layer === "team"],
  ];
  const mine = practices.filter((p) => p.flow === f.name && p.deleted !== true);
  const days = [...new Set(mine.map((p) => localDay(p.at).key))];
  for (const key of days) {
    const that = mine.filter((p) => localDay(p.at).key === key);
    const d = at((that[0] as Practice).at);
    for (const [words, is] of kinds) {
      const some = that.filter(is);
      if (some.length > 0) d.parts.push(t(words, [...new Set(some.map((p) => stepWords(p.step)))].join("、"), some.length));
    }
    if (that.length === 1 && (that[0] as Practice).why !== "") {
      // Why, without the date it starts with (the line has it), and short: the practice itself says the rest.
      const why = (that[0] as Practice).why.replace(/^\d{4}-\d{2}-\d{2}[\s:：,，]*/, "");
      d.why.push(why.length > 60 ? `${why.slice(0, 60)}…` : why);
    }
  }
  // Proposals answered: a step added, put back or taken out; one not wanted, kept as such.
  for (const p of proposals.filter((x) => x.flow === f.name && x.status !== "open" && x.kind !== "new-flow")) {
    const title = p.kind === "remove-step" ? stepWords(p.remove ?? "") : p.step?.title ?? "";
    const words = p.kind === "remove-step"
      ? (p.status === "accepted" ? t("去掉「{0}」", title) : t("提议去掉「{0}」，已保留", title))
      : p.status === "accepted" ? (p.by === "reference" ? t("加回「{0}」", title) : t("加了一步「{0}」", title)) : t("提议加一步「{0}」，已拒绝", title);
    at(p.at).parts.push(words);
  }
  for (const r of rules.filter((x) => x.flow === f.name)) at(r.at).parts.push(t(r.watch === true ? "{0} 新增规定（观察中）" : "{0} 新增规定", stepWords(r.requires)));
  return [...byDay.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).map(([key, d]) => ({ key, day: d.day, text: [d.parts.join("；"), ...d.why].join(" — ") }));
}

/** How many practices for every time one page lists: 75 at once ran the desktop pane past what it can draw. */
export const ANYWHERE_PAGE = 20;

/** Among the flows opened on the flow tab, the mark that the practices for every flow (通用化做法) are folded. */
export const ANYWHERE_FOLDED = "*:folded";

export interface ManualOptions { focus: CoachFocus | null; expanded: readonly string[] | null; now?: string; anywhereFrom?: number; work?: WorkRowsOptions; menu?: string | null; proposals?: readonly Proposal[]; rules?: readonly Rule[]; skipped?: readonly { flow: string; step: string; skipped: number }[]; ledger?: { cards: readonly LedgerCard[]; counts: Readonly<Record<string, PracticeCount>> } }

/** A ⋯ press that opens the menu `key` names, or closes it when it is the one open. */
function menuPress(key: string, open: string | null | undefined): Pressable {
  return { key: `manual-menu-${key}`, label: "⋯", action: { op: "manual-menu", key: open === key ? null : key } };
}

/** A menu under a row of the flow tab: its presses, then 取消. */
function menuRow(key: string, items: Pressable[], t: T): BoardRow {
  return { kind: "menu", key: `manual-menu-row-${key}`, items: [...items, { key: `manual-menu-close-${key}`, label: t("取消"), tone: "quiet", action: { op: "manual-menu", key: null } }] };
}

/**
 * A practice as a row, as the flow tab's design has it: its tag (做法, 新学到, 从记忆搬来, 团队), what to do, where it came
 * from, and beside them 改成规定 (a practice on a step), × (one learned or moved in, the person's to take out) and ⋯;
 * ⋯ opens the rest under it (its layer, sharing), so the row carries only what the design shows.
 */
function practiceRows(p: Practice, t: T, o: ManualOptions, replaced?: Practice): BoardRow[] {
  const fresh = o.now !== undefined && isNew(p, o.now);
  // A rewrite by the model says which practice it took the place of, by that one's first words: × gives it back.
  const was = replaced !== undefined ? t("改写自「{0}」", [...replaced.text].length > 16 ? `${[...replaced.text].slice(0, 16).join("")}…` : replaced.text) : "";
  const count = o.ledger?.counts[p.id];
  const tag = p.layer === "team" ? t("团队") : fresh ? t("新增") : p.by === "memory" ? t("从记忆学到") : t("做法");
  const key = `practice:${p.id}`;
  const actions: Pressable[] = p.layer === "team" ? [] : [
    // Only a practice on a step can hold calls until that step is met: those get 改成规定.
    ...(p.flow !== "*" && p.step !== "*" ? [{ key: `practice-rule-${p.id}`, label: t("改成规定"), action: { op: "practice-rule" as const, id: p.id } }] : []),
    ...(fresh || p.by === "memory" ? [{ key: `practice-delete-${p.id}`, label: "×", action: { op: "practice-delete" as const, id: p.id } }] : []),
    menuPress(key, o.menu),
  ];
  const row: BoardRow = {
    kind: "practice", key: `practice-${p.id}`, text: p.text, why: [p.why, p.ref ?? "", was].filter((x) => x !== "").join(" · "), tag, fresh, actions,
    ...(count !== undefined && count.before + count.after > 0 ? { count: { text: t("纠正 {0} → {1}", count.before, count.after), held: count.after === 0 } } : {}),
  };
  if (p.layer === "team" || o.menu !== key) return [row];
  return [row, menuRow(key, [
    // Said as what a press does: a layer's name alone read as a fact about the practice, not as a press.
    { key: `practice-layer-${p.id}`, label: p.layer === "personal" ? t("改成项目") : t("改成个人"), action: { op: "practice-layer", id: p.id, layer: p.layer === "personal" ? "project" : "personal" } },
    // A rule that starts on watch: it counts the calls it would hold and holds none until the person lets it.
    ...(p.flow !== "*" && p.step !== "*" ? [{ key: `practice-watch-${p.id}`, label: t("改成规定，先观察"), action: { op: "practice-rule" as const, id: p.id, watch: true as const } }] : []),
    // Shared: a step's practice into the team's file in the repository; one for every time, into CLAUDE.md (read every turn), shown to the person first.
    p.flow !== "*" ? { key: `practice-share-${p.id}`, label: t("分享给团队"), action: { op: "practice-share" as const, id: p.id } } : { key: `practice-claude-${p.id}`, label: t("写进 CLAUDE.md"), action: { op: "practice-claude-md" as const, id: p.id } },
  ], t)];
}

/**
 * The rules on watch, each a card on top of the flow tab, whatever flow it is of and whether that flow is shown: where
 * it would hold (its flow, the step it waits on), how often it would have held a call, the last calls it met, and the
 * person's presses (开始拦, 删除). Only a project rule watches; the team's always hold (growth.ts readRule).
 */
export function watchRows(rules: readonly Rule[], flows: readonly CoachFlow[], t: T): BoardRow[] {
  const watching = rules.filter((r) => r.watch === true && r.layer === "project");
  return watching.map((r, n): BoardRow => {
    const flow = flows.find((f) => f.name === r.flow);
    const where = r.flow === "*" ? t("每条流程") : flow?.title ?? r.flow;
    const step = (flow ?? flows.find((f) => f.states.some((s) => s.id === r.requires)))?.states.find((s) => s.id === r.requires)?.title ?? r.requires;
    const would = r.would ?? 0;
    // A file written by hand can repeat an id: the rows' keys stay apart, and a press reaches every rule on watch that has it.
    const key = watching.findIndex((x) => x.id === r.id) === n ? r.id : `${r.id}-${n}`;
    return {
      kind: "card", key: `rule-watch-${key}`, icon: "ask", verb: t("观察中"),
      title: would > 0 ? t("规定「{0}」本来会拦的调用：{1} 次", r.text, would) : t("规定「{0}」还没遇到会拦的调用", r.text),
      detail: [t("{0} ·「{1}」没满足时拦 {2}；观察中只记不拦", where, step, r.key), ...(r.seen ?? []).map((x) => t("本来会拦：{0}，在做「{1}」", Number.isNaN(Date.parse(x.at)) ? x.at : `${localDay(x.at).day} ${hhmm(x.at)}`, x.item))],
      actions: [
        { key: `rule-hold-${key}`, label: t("开始拦"), ...(would > 0 ? { primary: true } : {}), action: { op: "rule-hold", id: r.id } },
        { key: `rule-delete-${key}`, label: t("删除"), action: { op: "rule-delete", id: r.id, confirm: { question: t("删除规定「{0}」？", r.text), yes: t("删除") } } },
      ],
    };
  });
}

/** The corrections a card quotes, one line a day: `10-28「…」「…」`. */
function quoteLines(quotes: readonly Quote[]): string[] {
  const days = new Map<string, string[]>();
  for (const q of quotes) {
    const day = q.day ?? q.at.slice(5, 10);
    days.set(day, [...(days.get(day) ?? []), `「${q.text.length > 40 ? `${q.text.slice(0, 40)}…` : q.text}」`]);
  }
  return [...days.entries()].map(([day, said]) => `${day}${said.join("")}`);
}

/**
 * The ledger's cards on top of the flow tab (core/corrections.ts), each with what the person can do about it: a
 * correction said again and again with no practice where it was said (记为做法, or 设为通用化做法 for one hung on another
 * step), a practice whose rule was said again since it was written (删除, 保留). 忽略 and 保留 put a card away.
 */
export function ledgerCardRows(cards: readonly LedgerCard[], flows: readonly CoachFlow[], t: T): BoardRow[] {
  flows = flowsIn(flows, t);
  const stepTitle = (flow: string, step: string): string => flows.find((f) => f.name === flow)?.states.find((s) => s.id === step)?.title ?? step;
  return cards.map((c): BoardRow => {
    const away = (label: string): Pressable => ({ key: `ledger-away-${c.key}`, label, action: { op: "ledger-dismiss", key: c.key, n: c.n } });
    if (c.kind === "failing") {
      const instead = c.instead;
      return {
        kind: "card", key: `ledger-${c.key}`, icon: "warn", verb: t("失效"), title: t("生效后仍纠正 {0} 次：{1}", c.n, c.practice.text),
        detail: [...quoteLines(c.quotes), ...(instead !== undefined ? [t("已有替代做法（{0}）：{1}", c.insteadDay ?? instead.at.slice(5, 10), instead.text)] : [])],
        actions: [{ key: `ledger-delete-${c.key}`, label: t("删除"), ...(instead !== undefined ? { primary: true } : {}), action: { op: "practice-delete", id: c.practice.id } }, away(t("保留"))],
      };
    }
    const narrow = c.narrow;
    return {
      kind: "card", key: `ledger-${c.key}`, icon: "ask", verb: t("提议"), title: t("重复纠正 {0} 次：{1}", c.n, c.rule),
      detail: [...quoteLines(c.quotes), ...(narrow !== undefined ? [t("现有做法仅限「{0}」", stepTitle(narrow.flow, narrow.step))] : [])],
      actions: [
        narrow !== undefined
          ? { key: `ledger-everywhere-${c.key}`, label: t("设为通用化做法"), primary: true, action: { op: "practice-everywhere", id: narrow.id } }
          : { key: `ledger-practice-${c.key}`, label: t("记为做法"), primary: true, action: { op: "practice-from-theme", theme: c.theme, rule: c.rule, flow: c.where?.flow ?? "*", step: c.where?.step ?? "*", why: t("重复纠正 {0} 次", c.n) } },
        away(t("忽略")),
      ],
    };
  });
}

/**
 * The flow tab's manual: how each kind of work goes in this project. Each flow with items on the way, the focused one
 * first, else the one moved last, then the ones opened: its heading (how many on the way, how it differs from the one
 * the plugin ships, a press that lists its practices or folds them), then its steps in order — the requirement to leave
 * each, who judges it, what it prevents, the step the focused item stands at marked — the practices on each step (on
 * the flow listed), the ways back. The flows with none on the way in one group, each a press that opens it; then the
 * practices for every flow and every step.
 */
export function manualRows(items: readonly WorkItem[], flows: readonly CoachFlow[], practices: readonly Practice[], t: T, o: ManualOptions): BoardRow[] {
  flows = flowsIn(flows, t);
  const live = practices.filter((p) => p.deleted !== true);
  // The one a rewrite took the place of, still kept (taken out, naming the rewrite).
  const replacedOf = (p: Practice): Practice | undefined => (p.replaces !== undefined ? practices.find((x) => x.id === p.replaces && x.replacedBy === p.id) : undefined);
  const open = ownItems(items).filter((i) => i.status === "open");
  const latest = (f: CoachFlow): string => open.filter((i) => i.flow === f.name).reduce((m, i) => (i.at > m ? i.at : m), "");
  const focused = o.focus !== null ? open.find((i) => i.id === o.focus?.id) : undefined;
  const busy = flows.filter((f) => latest(f) !== "").sort((a, b) => (o.focus?.flow === a.name ? -1 : o.focus?.flow === b.name ? 1 : latest(a) < latest(b) ? 1 : -1));
  const expanded = o.expanded ?? [busy[0]?.name ?? ""];
  const shown = [...busy, ...flows.filter((f) => latest(f) === "" && expanded.includes(f.name))];
  const judgeWords: Record<Judge, string> = { fact: t("事实"), you: t("你"), model: t("模型") };
  const rows: BoardRow[] = [
    { kind: "judges", lead: t("判定："), items: [{ judge: "fact", word: judgeWords.fact, means: t("要有凭据") }, { judge: "you", word: judgeWords.you, means: t("需你确认") }, { judge: "model", word: judgeWords.model, means: t("模型判断") }] },
    // How the flows run, said once for the page: no one picks them, and they hold nothing up but a rule.
    { kind: "text", text: t("这些流程自动套用，不用你选：每轮结束，模型把手上的事归到一条，报它过了哪几步。只提醒、不拦；改成规定的做法（🔒）才拦。"), tone: "dim" },
    ...ledgerCardRows(o.ledger?.cards ?? [], flows, t),
    // The rules on watch: how often each would have held a call and the last calls it met, for the person to let it hold or take it out.
    ...watchRows(o.rules ?? [], flows, t),
  ];
  const waiting = (o.proposals ?? []).filter((p) => p.status === "open");
  // A new kind of work proposed: on top, before the flows.
  for (const p of waiting.filter((x) => x.kind === "new-flow")) {
    rows.push({ kind: "card", key: `proposal-${p.id}`, icon: "ask", verb: t("提议"), title: t("新流程「{0}」：{1}", p.title ?? p.flow, (p.steps ?? []).map((x) => x.title).join(" → ")), detail: p.why !== "" ? [p.why] : [],
      actions: [{ key: `proposal-yes-${p.id}`, label: t("加上"), primary: true, action: { op: "proposal-answer", id: p.id, yes: true } }, { key: `proposal-no-${p.id}`, label: t("不用"), action: { op: "proposal-answer", id: p.id, yes: false } }] });
  }
  const focusFlow = flows.find((f) => f.name === focused?.flow);
  const focusHere = focused !== undefined && focusFlow !== undefined ? itemProgress(focused, focusFlow).here : null;
  if (focused !== undefined && focusFlow !== undefined && focusHere !== null) {
    rows.push({ kind: "text", text: t("来自「{0}」· 停在「{1}」", focused.title, focusFlow.states.find((s) => s.id === focusHere)?.title ?? focusHere), tone: "dim" });
  }
  for (const [at, f] of shown.entries()) {
    const mine = live.filter((p) => p.flow === f.name);
    const listed = expanded.includes(f.name);
    // A flow's practices listed on their steps; on a flow folded, each step's newest alone, with a press under it that
    // lists them all (还有 2 条 ▾).
    const onStep = (step: string): Practice[] => mine.filter((p) => p.step === step);
    const newest = (step: string): Practice[] => [...onStep(step)].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 1);
    const more = (step: string): Pick<Extract<BoardRow, { kind: "step" }>, "more"> => {
      const k = listed ? 0 : onStep(step).length - 1;
      return k > 0 ? { more: { key: `manual-more-${f.name}-${step}`, label: `${t("还有 {0} 条", k)} ▾`, action: { op: "manual-open", flow: f.name, open: true } } } : {};
    };
    const own = (step: string): BoardRow[] => (listed ? onStep(step) : newest(step)).flatMap((p) => practiceRows(p, t, o, replacedOf(p)));
    if (at > 0) rows.push({ kind: "rule", key: `manual-rule-${f.name}` });
    // Its heading: its name; where it has practices, the press that lists them all or folds them back, an icon whose
    // name shows under the pointer; and a ⋯ whose menu holds sharing and exporting. What the project changed from the
    // shipped flow is marked on the steps themselves.
    const key = `flow:${f.name}`;
    const fold = mine.length > 0 ? { fold: { key: `manual-fold-${f.name}`, label: listed ? t("收起做法") : t("展开做法"), action: { op: "manual-open" as const, flow: f.name, open: !listed } }, open: listed } : {};
    rows.push({ kind: "section", key: `manual-${f.name}`, text: f.title, note: "", ...fold, actions: [menuPress(key, o.menu)], tucked: true });
    if (o.menu === key) {
      rows.push(menuRow(key, [
        { key: `flow-share-${f.name}`, label: t("分享给团队"), action: { op: "flow-share", flow: f.name } }, { key: `flow-export-${f.name}`, label: t("导出"), action: { op: "flow-export", flow: f.name } },
      ], t));
    }
    const went = items.filter((i) => i.flow === f.name);
    if (went.length > 0) {
      // The process audit's count: the items closed short of what their steps' judges ask for (their sheets list how).
      const closed = went.filter((i) => i.status === "done");
      const short = closed.filter((i) => processGaps(i, f).length > 0).length;
      rows.push({ kind: "text", text: short > 0 ? t("共 {0} 项 · 完成 {1} · 有差距 {2}", went.length, closed.length, short) : t("共 {0} 项 · 完成 {1}", went.length, closed.length), tone: "dim" });
    }
    // The work on its way through this flow, each where it stands and with the person's presses, as the work items tab
    // lists it; the work put aside, counted.
    const going = open.filter((i) => i.flow === f.name).sort((a, b) => (a.at < b.at ? 1 : -1)).map((i) => place(i, [f], o.work ?? {}, items));
    for (const x of going) rows.push(...itemRows(x, [f], [], t, o.work ?? {}, false));
    const aside = ownItems(items).filter((i) => i.flow === f.name && i.status === "held").length;
    if (aside > 0) rows.push({ kind: "text", text: t("暂缓 {0} 件", aside), tone: "dim" });
    // The flow's own practices, for every step: a block of their own before the steps, as a step's are under it.
    if (mine.some((p) => p.step === "*")) {
      rows.push({ kind: "step", key: `step-${f.name}-*`, title: t("本流程通用："), need: "", judge: "", judgeKind: "model", prevents: "", here: false, final: false, ...more("*") }, ...own("*"));
    }
    for (const s of f.states) {
      const held = (o.rules ?? []).filter((r) => (r.flow === f.name || r.flow === "*") && r.requires === s.id && r.watch !== true).map((r) => t("规定：{0}", r.text) + (r.held !== undefined && r.held > 0 ? ` · ${t("已拦截 {0} 次", r.held)}` : ""));
      // The work standing at this step: shaded, and said under it (the one by its title, several by how many).
      const standing = going.filter((x) => x.p?.here === s.id);
      const on = standing.length === 1 ? t("← {0} 在此步", (standing[0] as Placed).i.title) : standing.length > 1 ? t("← {0} 项在此步", standing.length) : undefined;
      // A step the project added to the shipped flow says so.
      const grown = !s.final && (f.diff?.added ?? []).includes(s.title) ? { grown: t("本项目新增") } : {};
      rows.push({ kind: "step", key: `step-${f.name}-${s.id}`, title: s.title, need: s.need, judge: s.final ? "" : judgeWords[s.judge], judgeKind: s.judge, prevents: s.prevents !== "" ? t("防止：{0}", s.prevents) : "", here: standing.length > 0 || (focused?.flow === f.name && focusHere === s.id), final: s.final, ...grown, ...(on !== undefined ? { on } : {}), ...(held.length > 0 ? { rules: held } : {}), ...more(s.id) });
      rows.push(...own(s.id));
      for (const e of f.edges.filter((x) => x.back && x.from === s.id)) {
        const target = f.states.find((x) => x.id === e.to)?.title ?? e.to;
        rows.push({ kind: "text", text: e.label !== "" ? `↩ ${t("{0}，回到{1}", e.label, target)}` : `↩ ${t("回到{0}", target)}`, tone: "dim" });
      }
      // The shipped flow's steps the project took out, where they stood: crossed out, with a press that brings one back.
      for (const m of (f.missing ?? []).filter((x) => x.after === s.id)) {
        rows.push({
          kind: "step", key: `step-${f.name}-missing-${m.id}`, title: m.title, need: m.need, judge: t("参考里有"), judgeKind: m.judge, prevents: "", here: false, final: false,
          missing: { key: `flow-step-back-${f.name}-${m.id}`, label: t("恢复"), action: { op: "flow-step-back", flow: f.name, step: m.id, confirm: { question: t("把「{0}」恢复到{1}？之后此类工作都要经过这一步。", m.title, f.title), yes: t("恢复") } } },
        });
      }
    }
    // Changes to this flow waiting on the person: a step to add (the model saw it), a step to take out (gemworks saw it skipped).
    for (const p of waiting.filter((x) => x.kind === "add-step" && x.flow === f.name)) {
      const after = f.states.find((x) => x.id === p.after)?.title ?? p.after ?? "";
      rows.push({ kind: "card", key: `proposal-${p.id}`, icon: "ask", verb: t("提议"), title: t("在「{0}」后面加一步「{1}」", after, p.step?.title ?? ""), detail: [p.step?.need ?? "", p.why].filter((x) => x !== ""),
        actions: [{ key: `proposal-yes-${p.id}`, label: t("加上"), primary: true, action: { op: "proposal-answer", id: p.id, yes: true } }, { key: `proposal-no-${p.id}`, label: t("不用"), action: { op: "proposal-answer", id: p.id, yes: false } }] });
    }
    // New words for this flow's steps (the model drafted them): each step's old title and requirement beside the new.
    for (const p of waiting.filter((x) => x.kind === "rename" && x.flow === f.name)) {
      const names = p.names ?? [];
      const lines = names.map((n) => {
        const title = n.title !== n.was ? t("「{0}」→「{1}」", n.was, n.title) : t("「{0}」", n.title);
        return n.need !== n.wasNeed ? t("{0}：{1} → {2}", title, n.wasNeed === "" ? t("（无说明）") : n.wasNeed, n.need) : title;
      });
      rows.push({ kind: "card", key: `proposal-${p.id}`, icon: "ask", verb: t("提议"), title: t("{0} 个步骤换新名字", names.length), detail: [...lines, p.why].filter((x) => x !== ""),
        actions: [{ key: `proposal-yes-${p.id}`, label: t("采纳"), primary: true, action: { op: "proposal-answer", id: p.id, yes: true } }, { key: `proposal-no-${p.id}`, label: t("不要"), action: { op: "proposal-answer", id: p.id, yes: false } }] });
    }
    for (const k of (o.skipped ?? []).filter((x) => x.flow === f.name)) {
      const title = f.states.find((x) => x.id === k.step)?.title ?? k.step;
      rows.push({ kind: "card", key: `skipped-${f.name}-${k.step}`, icon: "ask", verb: t("提议"), title: t("「{0}」在最近 5 项中被跳过 {1} 次，删除这一步吗？", title, k.skipped), detail: [],
        actions: [{ key: `skipped-yes-${f.name}-${k.step}`, label: t("删除"), action: { op: "proposal-skip", flow: f.name, step: k.step, yes: true } }, { key: `skipped-no-${f.name}-${k.step}`, label: t("保留"), primary: true, action: { op: "proposal-skip", flow: f.name, step: k.step, yes: false } }] });
    }
    // How it grew: on the flow opened, a line a day, newest first; folded, its latest day and a press for the rest.
    const grew = growthDays(f, live, o.proposals ?? [], o.rules ?? [], t);
    if (grew.length > 0 && listed) {
      rows.push({ kind: "text", text: t("趋势"), tone: "dim" });
      for (const d of grew.slice(0, GROWTH_SHOWN)) rows.push({ kind: "text", text: `${d.day}  ${d.text}`, tone: "dim" });
      if (grew.length > GROWTH_SHOWN) rows.push({ kind: "text", text: t("更早 {0} 天", grew.length - GROWTH_SHOWN), tone: "dim" });
    } else if (grew.length > 0) {
      const last = grew[0] as { day: string; text: string };
      rows.push({ kind: "presses", key: `manual-growth-${f.name}`, lead: t("趋势：最近 {0} {1}", last.day, last.text), items: [{ key: `manual-growth-open-${f.name}`, label: t("共 {0} 天 ▸", grew.length), action: { op: "manual-open", flow: f.name, open: true } }] });
    }
  }
  // The kinds of work this project grew a flow for (from the person's corrections, or a reference): on their own, each
  // with the day it grew, why, and whether any work went through it yet; a press opens it above.
  const isGrown = (f: CoachFlow): boolean => !(COACH_FLOWS as readonly string[]).includes(f.name);
  const grownFlows = flows.filter(isGrown);
  if (grownFlows.length > 0) {
    if (shown.length > 0) rows.push({ kind: "rule", key: "manual-rule-grown" });
    rows.push({ kind: "section", key: "manual-grown", text: t("本项目自生成流程"), note: t("由你的纠正生成") });
    for (const f of grownFlows) {
      const born = (o.proposals ?? []).filter((p) => p.kind === "new-flow" && p.flow === f.name && p.status === "accepted").sort((a, b) => (a.at < b.at ? 1 : -1))[0];
      const went = items.filter((i) => i.flow === f.name).length;
      const detail = [born?.why ?? "", went > 0 ? t("共 {0} 项", went) : t("暂无工作项")].filter((x) => x !== "").join(" · ");
      rows.push({
        kind: "entry", key: `manual-grown-${f.name}`, title: t("{0} · {1} 步", f.title, f.states.filter((s) => !s.final).length), tag: born !== undefined ? localDay(born.at).day : "", tone: "normal", detail,
        action: { op: "manual-open", flow: f.name, open: !expanded.includes(f.name) },
      });
    }
  }
  const idle = flows.filter((f) => latest(f) === "" && !expanded.includes(f.name) && !isGrown(f));
  // The flows with none on the way: one line of their names, each a press that opens it; last on it a + that opens the
  // field to import a reference (an exported flow's file, or another project's .gemworks/) under it, and closes it. With
  // every flow on the way, the + on a line of its own.
  const importing = o.menu === "import";
  const plus = { press: { key: "manual-import", label: t("导入参考"), action: { op: "manual-menu" as const, key: importing ? null : "import" } }, glyph: "plus" as const, on: importing };
  if (shown.length > 0) rows.push({ kind: "rule", key: "manual-rule-idle" });
  rows.push({ kind: "presses", key: "manual-idle", lead: idle.length > 0 ? t("未在使用：") : "", items: idle.map((f) => ({ key: `manual-idle-${f.name}`, label: `${f.title} ▸`, action: { op: "manual-open", flow: f.name, open: true } })), icon: plus });
  if (importing) rows.push({ kind: "input", key: "import-reference", placeholder: t("导入参考：导出的流程文件，或另一个项目的 .gemworks/"), field: "import-reference" });
  const anywhere = live.filter((p) => p.flow === "*");
  if (anywhere.length > 0) {
    // Open unless the person folded them: the fold is kept as a marker among the flows opened.
    const listed = !expanded.includes(ANYWHERE_FOLDED);
    rows.push({ kind: "section", key: "manual-anywhere", text: t("通用化做法"), count: anywhere.length, fold: { key: "manual-fold-anywhere", label: listed ? t("收起") : t("展开"), action: { op: "manual-open", flow: ANYWHERE_FOLDED, open: listed } } });
    if (listed) {
      // A page at a time, the ones before it folded away with a press back: never more than ANYWHERE_PAGE at once.
      const last = Math.floor((anywhere.length - 1) / ANYWHERE_PAGE) * ANYWHERE_PAGE;
      const from = Math.min(last, Math.max(0, Math.floor((o.anywhereFrom ?? 0) / ANYWHERE_PAGE) * ANYWHERE_PAGE));
      const page = anywhere.slice(from, from + ANYWHERE_PAGE);
      if (from > 0) rows.push({ kind: "button", key: "manual-anywhere-first", label: t("前 {0} 条已收起 · 回到开头", from), action: { op: "manual-anywhere", from: 0 } });
      rows.push(...page.flatMap((p) => practiceRows(p, t, o, replacedOf(p))));
      const rest = anywhere.length - from - page.length;
      if (rest > 0) rows.push({ kind: "button", key: "manual-anywhere-more", label: t("再看 {0} 条（共 {1}）", Math.min(ANYWHERE_PAGE, rest), anywhere.length), action: { op: "manual-anywhere", from: from + ANYWHERE_PAGE } });
    }
  }
  return rows;
}

/** The band's line for a work item: its words, what hovering it shows (its cells, what it ends as), its presses, and how many more wait on the person. */
export interface CoachBandLine { verb: string; title: string; note: string; detail: string; actions: Pressable[]; more: { count: number; detail: string } }

/**
 * The band's one thing among this session's work items: when the last turn (since `since`) moved several that wait
 * on the person, those together with 逐个定; else the one it moved that waits on the person (等你, the step's two
 * words and 暂缓处理), else this session's last item on the way — what it needs, or what comes next with 好，做吧 and
 * 暂缓处理 (once pressed, 排队中 or 进行中 and no buttons: `gone`; while the person's own turn is on it, 我在做 and
 * no buttons: `doing`). The other items waiting on the person, in any session, are the ones more.
 */
export function coachBand(items: readonly WorkItem[], flows: readonly CoachFlow[], session: string, t: T, since?: string, gone?: readonly GoneOn[], doing?: Doing | null): CoachBandLine | undefined {
  flows = flowsIn(flows, t);
  const at = (i: WorkItem) => {
    const flow = flows.find((f) => f.name === i.flow);
    return { i, flow, p: flow !== undefined ? itemProgress(i, flow) : undefined };
  };
  const open = ownItems(items).filter((x) => x.status === "open").map(at);
  const mine = open.filter((x) => x.i.session === session);
  const touched = since !== undefined ? mine.filter((x) => x.i.at >= since) : [];
  const yours = (list: typeof open) => list.filter((x) => x.p?.whose === "you");
  const moreOf = (shown: readonly string[]) => {
    const rest = yours(open).filter((x) => !shown.includes(x.i.id));
    return { count: rest.length, detail: rest.map((x) => x.i.title).join(SEP_WORDS) };
  };
  const several = yours(touched);
  if (several.length > 1) {
    return {
      verb: t("待你处理"), title: t("本轮 {0} 项待你处理：{1}", several.length, several.map((x) => x.i.title).join(SEP_WORDS)), note: "", detail: several.map((x) => x.i.title).join(SEP_WORDS),
      actions: [{ key: "band-one-by-one", label: t("逐项处理"), primary: true, action: { op: "open-board", tab: "items" } }], more: moreOf(several.map((x) => x.i.id)),
    };
  }
  const one = several[0] ?? mine[0];
  if (one === undefined) return undefined;
  const { i, flow, p } = one;
  const here = flow?.states.find((s) => s.id === (p?.here ?? i.state));
  const tag = flow?.title ?? i.flow;
  const cells = flow !== undefined && p !== undefined ? stripText(p.cells.map((c) => ({ title: (flow.states.find((s) => s.id === c.id) as CoachState).title, cell: c.cell }))) : "";
  const detail = [cells, i.goal !== "" ? t("最后：{0}", i.goal) : ""].filter((x) => x !== "").join(SEP_WORDS);
  const hold: Pressable = { key: "band-hold", label: t("暂缓"), action: { op: "work-hold", id: i.id, held: true } };
  if (p?.whose === "you" && here !== undefined) {
    const [yes, no] = here.answers ?? [t("好了"), t("没好")];
    return {
      verb: `${t("待你处理")} · ${tag}`, title: i.title, note: i.needs !== "" ? i.needs : here.need, detail,
      actions: [{ key: "band-yes", label: yes, primary: true, action: { op: "work-meet", id: i.id, step: here.id, yes: true, label: yes } }, ...noButtons("band-no", i.id, flow, here.id, no), hold],
      more: moreOf([i.id]),
    };
  }
  const next = p?.whose === "me" && i.next !== "";
  const pressed = next ? (goneOnNote(i, gone, t) ?? doingNote(i, doing, t)) : undefined;
  return {
    verb: tag, title: i.title, note: pressed ?? (next ? t("下一步：{0}", i.next) : i.needs !== "" ? t("还需：{0}", i.needs) : here?.title ?? i.state), detail,
    actions: next && pressed === undefined ? [{ key: "band-go-on", label: t("开始执行"), primary: true, action: { op: "work-go-on", id: i.id, next: i.next, at: i.at } }, hold] : [],
    more: moreOf([i.id]),
  };
}

const SEP_WORDS = " · ";
