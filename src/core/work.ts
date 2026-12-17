// The work items and their light flows, for every host: the flows a work item
// goes through — the ten shipped ones (新设计, 新功能, bugfix, 优化, 线上事故,
// 代码审查, 调研选型, 重构, 文档, 数据分析) and the ones a project adds — each
// its own statechart whose steps say who judges their leave requirement and what
// they prevent; the work items the model reports with the work tool (the steps
// met), merged from every session's log; where each stands, worked out from the
// steps met (progress.ts); and what the model is told about them. A flow file is
// a `geml-statechart/v1` document; its diagram block's JSON is read here as it
// stands. Pure: the hosts draw them (the Claude Code board, the GEML board).
import { progressOf, type Judge, type Progress } from "./progress.js";
import { ENVIRONMENTS, mergeAccepted, mergeAnswered, saidByPerson, weaker, type Accepted, type Answered, type Environment, type ItemStatus, type MetStep, type SeenRun, type SessionEvent, type SessionSummary } from "./session-log.js";

/** The light flows, by file name: the bundled `coach/<name>.geml`, or the project's own `.geml/coach/<name>.geml`. */
export const COACH_FLOWS = ["design", "feature", "bugfix", "optimize", "incident", "review", "research", "refactor", "docs", "analysis"] as const;

/**
 * A state: its words, what it needs to be left (its `description`), who judges that, what the step prevents, and for a
 * step the person judges the two words of its buttons (null: 好了 / 没好). `checklist`: the things the step asks to be
 * answered one by one before it is left, each by its own id and title; a work item keeps the answer of each (Answered).
 */
export interface CoachState { id: string; title: string; need: string; final: boolean; judge: Judge; prevents: string; answers: readonly [string, string] | null; expires?: boolean; background?: boolean; since?: string; checklist?: readonly ChecklistItem[]; environment?: Environment }
/** One thing a step's checklist asks: its id (what an answer is kept under) and its words. */
export interface ChecklistItem { id: string; title: string }
/** A way between states; `back` when it does not go on to the next state in order (a way back, drawn dashed). */
export interface CoachEdge { from: string; to: string; label: string; back: boolean }
/** A step of the shipped flow that a project's own flow lacks: what it is, and the project's step it would come back after. */
export interface MissingStep { id: string; title: string; need: string; judge: Judge; prevents: string; after: string }

/**
 * A flow: its name (the file's), its title, its states and ways; `diff` how a project's own flow differs from the
 * shipped one, by step titles; `missing` the shipped flow's steps it lacks, each with where it would go back.
 */
export interface CoachFlow { name: string; title: string; states: CoachState[]; edges: CoachEdge[]; diff?: { added: string[]; removed: string[] }; missing?: MissingStep[] }

export type ItemEvent = Extract<SessionEvent, { t: "item" }>;

/** A work item as it stands: the newest event of its id, from whichever session reported it; `met` the steps met, `next` what the model will do next. */
export interface WorkItem { id: string; flow: string; title: string; state: string; needs: string; goal: string; status: ItemStatus; at: string; session: string; met: MetStep[]; next: string; parent?: string; finding?: string; unreviewed?: true; answered?: Answered[]; accepted?: Accepted[]; /** The steps the person sent it back to that it would not have owed (stepOwed): owed from then on. */ owes?: string[]; /** The step it stands at, at most, while it has parts still to fix (workItemsOf): its rework step. Worked out, never recorded. */ holds?: string }

/**
 * Whether the item owes a background step (the critique). A step the flow gained on a day (`since`, YYYY-MM-DD) is owed
 * only by an item that met the step before it on that day or later: one already past it is not critiqued, and its sheet
 * and the flow tab count no gap for it. An item not yet there owes it.
 */
export function backgroundOwed(item: Pick<WorkItem, "met">, flow: Pick<CoachFlow, "states">, step: CoachState): boolean {
  if (step.since === undefined) return true;
  const before = flow.states.slice(0, flow.states.indexOf(step)).filter((s) => !s.final && s.background !== true).at(-1);
  const m = before !== undefined ? item.met.find((x) => x.step === before.id) : undefined;
  return m === undefined || m.at >= step.since;
}

/**
 * Whether the item owes a step. A step the flow gained on a day (`since`) is not owed by an item that was past its
 * place before that day: a background step as backgroundOwed has it; any other step when the item met the step before
 * it, or a step after it, before that day. Not owed, it is never skipped, counts no gap and no skip toward taking the
 * step out. An item with neither met owes it (it is not yet there), and a step with no `since` is owed by every item.
 * So is a step the person sent the item back to or past (`owes`): going back is asking for it.
 */
export function stepOwed(item: Pick<WorkItem, "met" | "owes">, flow: Pick<CoachFlow, "states">, step: CoachState): boolean {
  if (step.background === true) return backgroundOwed(item, flow, step);
  const since = step.since;
  if (since === undefined || (item.owes ?? []).includes(step.id)) return true;
  const work = flow.states.filter((s) => !s.final && s.background !== true);
  const at = work.findIndex((s) => s.id === step.id);
  const past = work.filter((_, i) => i === at - 1 || i > at);
  return !past.some((s) => item.met.some((m) => m.step === s.id && m.at < since));
}

/** Where the board looks when a work item's arrow is pressed: its flow first, the item marked. */
export interface CoachFocus { flow: string; id: string }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

const JUDGES: readonly Judge[] = ["fact", "you", "model"];
const pair = (v: unknown): readonly [string, string] | null =>
  Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && typeof v[1] === "string" && v[0] !== "" && v[1] !== "" ? [v[0], v[1]] : null;
/** A step's checklist as the flow file writes it: an object of id → words, in its order; undefined when it writes none. */
const listed = (v: unknown): ChecklistItem[] | undefined => {
  if (!isObject(v)) return undefined;
  const items = Object.entries(v).flatMap(([id, title]) => (typeof title === "string" && title.trim() !== "" && id.trim() !== "" ? [{ id, title: title.trim() }] : []));
  return items.length > 0 ? items : undefined;
};

/**
 * A flow file read: its states in their order, its ways; undefined for a file with no statechart diagram in it. A state
 * that does not say who judges it, what it prevents, its buttons' words or its checklist takes them from `reference`'s state of the
 * same id (a project's own flow, from the one the plugin ships); a state with neither is the model's to judge.
 */
export function readCoachFlow(name: string, text: string, reference?: CoachFlow): CoachFlow | undefined {
  const lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => /^===\s*diagram\b/.test(l.trim()) && l.includes("format=geml-statechart"));
  if (open < 0) return undefined;
  const close = lines.findIndex((l, i) => i > open && l.trim() === "===");
  let v: unknown;
  try { v = JSON.parse(lines.slice(open + 1, close < 0 ? undefined : close).join("\n")); } catch { return undefined; }
  if (!isObject(v) || !isObject(v["states"])) return undefined;
  const states: CoachState[] = Object.entries(v["states"]).flatMap(([id, s]) => {
    if (!isObject(s)) return [];
    const ref = reference?.states.find((r) => r.id === id);
    const judge = JUDGES.find((j) => j === s["judge"]) ?? ref?.judge ?? "model";
    const expires = s["expires"] === true || (s["expires"] === undefined && ref?.expires === true);
    const background = s["background"] === true || (s["background"] === undefined && ref?.background === true);
    const since = /^\d{4}-\d{2}-\d{2}$/.test(str(s["since"])) ? str(s["since"]) : s["since"] === undefined ? ref?.since : undefined;
    // A checklist written empty ({}) is the project's own word that the step has none.
    const checklist = s["checklist"] === undefined ? ref?.checklist : listed(s["checklist"]);
    // The weakest environment an acceptance line may be proved in at this step; one the file misspells is none.
    const environment = s["environment"] === undefined ? ref?.environment : ENVIRONMENTS.find((e) => e === s["environment"]);
    return [{ id, title: str(s["title"]) || id, need: str(s["description"]), final: s["final"] === true, judge, prevents: str(s["prevents"]) || ref?.prevents || "", answers: pair(s["answers"]) ?? ref?.answers ?? null, ...(expires ? { expires: true } : {}), ...(background ? { background: true } : {}), ...(since !== undefined ? { since } : {}), ...(checklist !== undefined ? { checklist } : {}), ...(environment !== undefined ? { environment } : {}) }];
  });
  if (states.length === 0) return undefined;
  const at = (id: string): number => states.findIndex((s) => s.id === id);
  const edges: CoachEdge[] = (Array.isArray(v["transitions"]) ? v["transitions"] : []).flatMap((x) => {
    if (!isObject(x) || at(str(x["from"])) < 0 || at(str(x["to"])) < 0) return [];
    const from = str(x["from"]);
    const to = str(x["to"]);
    return [{ from, to, label: str(x["label"]) || str(x["guard"]), back: at(to) !== at(from) + 1 }];
  });
  const title = text.match(/^title\s*=\s*"([^"]*)"/m)?.[1] ?? lines[open]?.match(/caption="([^"]*)"/)?.[1] ?? name;
  const diff = reference !== undefined
    ? { added: states.filter((s) => !s.final && !reference.states.some((r) => r.id === s.id)).map((s) => s.title), removed: reference.states.filter((r) => !r.final && !states.some((s) => s.id === r.id)).map((r) => r.title) }
    : undefined;
  // Each shipped step it lacks comes back after the nearest step before it in the shipped flow that it has, else its first.
  const shipped = reference?.states.filter((r) => !r.final) ?? [];
  const has = (id: string): boolean => states.some((s) => s.id === id && !s.final);
  const missing: MissingStep[] = shipped.flatMap((r, i) => {
    if (states.some((s) => s.id === r.id)) return [];
    const after = shipped.slice(0, i).reverse().find((x) => has(x.id))?.id ?? states.find((s) => !s.final)?.id;
    return after === undefined ? [] : [{ id: r.id, title: r.title, need: r.need, judge: r.judge, prevents: r.prevents, after }];
  });
  return { name, title, states, edges, ...(diff !== undefined ? { diff } : {}), ...(missing.length > 0 ? { missing } : {}) };
}

/**
 * The steps an event has met: the ones it names, or for an event that names only the state it stood in (written before
 * steps were met), every step before that state — every step, when that state is final.
 */
export function metOf(e: Pick<ItemEvent, "state" | "met" | "at" | "turn">, flow: CoachFlow | undefined): MetStep[] {
  if (e.met !== undefined) return e.met;
  if (flow === undefined) return [];
  const at = flow.states.findIndex((s) => s.id === e.state);
  if (at < 0) return [];
  const done = (flow.states[at] as CoachState).final;
  return flow.states.filter((s, i) => !s.final && (done || i < at)).map((s) => ({ step: s.id, at: e.at, turn: e.turn }));
}

/** Where an item stands on its flow (progress.ts); `running` the fact steps a check is under way for. */
export function itemProgress(item: Pick<WorkItem, "met" | "owes" | "holds">, flow: CoachFlow, running?: ReadonlySet<string>): Progress {
  const met = new Set(item.met.map((m) => m.step));
  // A step the flow gained after the item was past its place is not the item's to skip.
  const exempt = new Set(flow.states.filter((s) => s.since !== undefined && s.background !== true && !s.final && !met.has(s.id) && !stepOwed(item, flow, s)).map((s) => s.id));
  return progressOf(flow.states, met, running, exempt, item.holds);
}

/**
 * An item's parts: the work items made of the findings of its critique the person took or left for later, or taken out
 * together into it (拿出来做) — each still a work item, listed under the item instead of on its own; none given up.
 */
export function partsOf<I extends Pick<WorkItem, "parent" | "status">>(items: readonly I[], id: string): I[] {
  return items.filter((i) => i.parent === id && i.status !== "dropped");
}

/** The items standing on their own: every one but the parts of an item on the list, which are listed under it. */
export function ownItems<I extends Pick<WorkItem, "id" | "parent">>(items: readonly I[]): I[] {
  const ids = new Set(items.map((i) => i.id));
  return items.filter((i) => i.parent === undefined || !ids.has(i.parent));
}

/**
 * The step an item with parts still to fix stands at, at most: where the step after its critique goes back to (改完再回到
 * 验收: the work step, then its check again). None for a flow with no critique, or no way back from the step after it.
 */
export function reworkStep(flow: Pick<CoachFlow, "states" | "edges">): CoachState | undefined {
  const critique = flow.states.findIndex((s) => s.background === true && !s.final);
  const after = critique >= 0 ? flow.states.slice(critique + 1).find((s) => s.background !== true) : undefined;
  const back = after !== undefined ? flow.edges.find((e) => e.from === after.id && e.back) : undefined;
  return back !== undefined ? flow.states.find((s) => s.id === back.to) : undefined;
}

/** The steps still met by an item sent back to its rework step: those before it, and its critique, which is not run again. */
export function sentBack(met: readonly MetStep[], flow: Pick<CoachFlow, "states" | "edges">): MetStep[] {
  const to = reworkStep(flow);
  if (to === undefined) return [...met];
  const order = flow.states.map((s) => s.id);
  const from = order.indexOf(to.id);
  return met.filter((m) => order.indexOf(m.step) < from || flow.states.find((s) => s.id === m.step)?.background === true);
}

/** A step's checklist on an item: each thing it asks, with the item's answer where it gave one. */
export interface ChecklistRow { id: string; title: string; answered?: Answered }

/** The item's checklists, by step in the flow's order: each step that has one, every thing it asks, answered or not. */
export function checklistsOf(item: Pick<WorkItem, "answered">, flow: Pick<CoachFlow, "states">): { step: CoachState; rows: ChecklistRow[] }[] {
  return flow.states.flatMap((s) => (s.final || s.checklist === undefined ? [] : [{
    step: s,
    rows: s.checklist.map((c) => {
      const a = (item.answered ?? []).find((x) => x.step === s.id && x.item === c.id);
      return { id: c.id, title: c.title, ...(a !== undefined ? { answered: a } : {}) };
    }),
  }]));
}

/** The environment an acceptance line is to be proved in when its step names none: the real thing, locally. */
export const DEFAULT_ENVIRONMENT: Environment = "local";
/** The checklist item whose answer says how the item is accepted: an item that answered it is expected to report lines. */
export const ACCEPTANCE_ITEM = "acceptance";

/** The step an item's acceptance lines are proved at: the flow's first step that a fact meets. */
export const acceptanceStep = (flow: Pick<CoachFlow, "states">): CoachState | undefined => flow.states.find((s) => !s.final && s.judge === "fact" && s.background !== true);

/** An acceptance line as it stands: `none` with no evidence, `weak` proved in an environment below the step's, else `ok`. */
export interface AcceptanceRow extends Accepted { state: "none" | "weak" | "ok" }

/**
 * The item's acceptance: the step it is proved at, the weakest environment that step takes, each line with how it
 * stands, and whether lines are expected of it (it answered how it is accepted).
 */
export function acceptanceOf(item: Pick<WorkItem, "accepted" | "answered">, flow: Pick<CoachFlow, "states">): { step: CoachState | undefined; threshold: Environment; rows: AcceptanceRow[]; expected: boolean } {
  const step = acceptanceStep(flow);
  const threshold = step?.environment ?? DEFAULT_ENVIRONMENT;
  const rows = (item.accepted ?? []).map((a): AcceptanceRow => ({ ...a, state: a.evidence === "" ? "none" : a.environment === undefined || weaker(a.environment, threshold) ? "weak" : "ok" }));
  return { step, threshold, rows, expected: (item.answered ?? []).some((a) => a.item === ACCEPTANCE_ITEM) };
}

/** The things a step's checklist asks that the item has not answered. */
export function unanswered(item: Pick<WorkItem, "answered">, step: CoachState): ChecklistItem[] {
  return (step.checklist ?? []).filter((c) => !(item.answered ?? []).some((x) => x.step === step.id && x.item === c.id));
}

/** The id a finished item stands at: its flow's final state. */
const finalOf = (flow: CoachFlow): string => (flow.states.find((s) => s.final) ?? (flow.states.at(-1) as CoachState)).id;

/** The work items the sessions reported, the newest event of each id, newest first; the steps an older event met read from its state. */
export function workItemsOf(sessions: readonly SessionSummary[], flows: readonly CoachFlow[] = []): WorkItem[] {
  const by = new Map<string, WorkItem>();
  for (const s of sessions) {
    for (const e of s.items ?? []) {
      const was = by.get(e.id);
      if (was !== undefined && was.at >= e.at) {
        // An older event read after: what it says the item was made from still holds.
        if (was.parent === undefined && e.parent !== undefined) by.set(e.id, { ...(by.get(e.id) as WorkItem), parent: e.parent, ...(e.finding !== undefined ? { finding: e.finding } : {}) });
        // So does its critique having come due while the critique was off.
        if (was.unreviewed === undefined && e.unreviewed === true) by.set(e.id, { ...(by.get(e.id) as WorkItem), unreviewed: true });
        // And what it answered of the steps' checklists, where the newest event answers none of it anew.
        if (e.answered !== undefined) by.set(e.id, { ...(by.get(e.id) as WorkItem), answered: mergeAnswered(e.answered, (by.get(e.id) as WorkItem).answered) });
        // And its acceptance lines, the same way.
        if (e.accepted !== undefined) by.set(e.id, { ...(by.get(e.id) as WorkItem), accepted: mergeAccepted(e.accepted, (by.get(e.id) as WorkItem).accepted) });
        // And the steps it was sent back to, where the newest event names none.
        if (was.owes === undefined && e.owes !== undefined) by.set(e.id, { ...(by.get(e.id) as WorkItem), owes: e.owes });
        continue;
      }
      const met = metOf(e, flows.find((f) => f.name === e.flow));
      // Made from a finding: an older event of the id says so when the newest does not (the work tool's report).
      const parent = e.parent ?? was?.parent, finding = e.finding ?? was?.finding, unreviewed = e.unreviewed === true || was?.unreviewed === true;
      const answered = mergeAnswered(was?.answered, e.answered), accepted = mergeAccepted(was?.accepted, e.accepted), owes = e.owes ?? was?.owes;
      by.set(e.id, { id: e.id, flow: e.flow, title: e.title, state: e.state, needs: e.needs, goal: e.goal, status: e.status, at: e.at, session: s.id, met, next: e.next ?? "", ...(parent !== undefined ? { parent } : {}), ...(finding !== undefined ? { finding } : {}), ...(unreviewed ? { unreviewed: true as const } : {}), ...(answered.length > 0 ? { answered } : {}), ...(accepted.length > 0 ? { accepted } : {}), ...(owes !== undefined ? { owes } : {}) });
    }
  }
  // An item with parts still to fix stands no further than its rework step: it is not accepted before they are fixed.
  const fixing = new Set([...by.values()].filter((i) => i.status === "open" && i.parent !== undefined).map((i) => i.parent as string));
  for (const i of by.values()) {
    const rework = flows.find((f) => f.name === i.flow);
    const to = rework !== undefined ? reworkStep(rework) : undefined;
    if (!fixing.has(i.id) || (i.status !== "open" && i.status !== "held") || rework === undefined || to === undefined) continue;
    const held = { ...i, holds: to.id };
    by.set(i.id, { ...held, state: itemProgress(held, rework).here ?? i.state });
  }
  return [...by.values()].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** The tool the model reports a turn's work items with. */
export const WORK_TOOL = {
  name: "work",
  description: "Report, before the turn ends, the work items this turn was about, so the board shows the person where each stands: each a thing the person wants done (a new design, a new feature, a bugfix, an optimization), the flow that fits it, every step whose leave requirement is met now (where it stands follows from them, so steps may be skipped), what it still needs, what you will do next, and what it should be at the end. Update an item on the way by its id (listed beside the person's prompt); report a new one without an id. One turn may be about several items; a turn about none reports nothing.",
  inputSchema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "An item already on the way, by its id; leave it out for a new one." },
            title: { type: "string", description: "What the item is, in a few words of the person's language." },
            flow: { type: "string", description: "The flow it belongs to, by its name: design 新设计, feature 新功能, bugfix, optimize 优化, incident 线上事故, review 代码审查, research 调研选型, refactor 重构, docs 文档, analysis 数据分析, or one the project added (the flows are listed once)." },
            met: { type: "array", items: { type: "string" }, description: "Every step whose leave requirement is met now, by the id or title the flow lists; a way back is the same list with the later steps left out. Leave it out on an update to keep what was met." },
            said: { type: "string", description: "The person's own words, this turn, that meet a step they judge (marked you), e.g. 「好了」. Needed when met newly names such a step; without their words leave the step for their press." },
            answered: {
              type: "array",
              description: "The things of a step's checklist (listed with the flows as [id title, …]) answered this turn, one entry each: record an answer as soon as the person gives it, whether or not the step is met yet. An item answered again takes the new answer; one left out keeps what it had.",
              items: {
                type: "object",
                properties: {
                  step: { type: "string", description: "The step whose checklist it is, by id or title; may be left out when only one step of the flow asks this item." },
                  item: { type: "string", description: "The checklist item, by the id or title the flow lists." },
                  answer: { type: "string", description: "The answer, one or two sentences in the person's language, standing on its own." },
                  said: { type: "string", description: "The person's own words for it, as they gave them in a prompt of this session; leave it out when the answer is your own conclusion." },
                },
                required: ["item", "answer"],
                additionalProperties: false,
              },
            },
            accepted: {
              type: "array",
              description: "The item's acceptance lines, one entry each: what has to hold for the work to be accepted, as settled with the person. Report a line as soon as it is known, with empty evidence until it is checked; a line reported again (the same words) takes the new evidence and environment.",
              items: {
                type: "object",
                properties: {
                  line: { type: "string", description: "The acceptance line, one short sentence in the person's language; the same words each time it is reported." },
                  evidence: { type: "string", description: "What proves this line: the check as it ran — the command in backticks and its result — or what was looked at. Empty while it is not checked." },
                  environment: { type: "string", enum: ["unit", "stub", "local", "production"], description: "Where the check really ran, the weakest that applies: unit (unit tests), stub (against stubs, mocks or fixtures, or read from code without running it), local (the real thing run locally), production (the live system). Needed with evidence." },
                },
                required: ["line"],
                additionalProperties: false,
              },
            },
            evidence: { type: "string", description: "What proves a step marked (fact) that met newly names: the check as it ran — the command in backticks and its result (`npm test` exit 0), the CI run, the numbers measured. It goes on the item's sign-off sheet beside the run gemworks saw." },
            next: { type: "string", description: "What you will do next for it: one short sentence in the person's language, as it would follow 「下一步：」 on the board." },
            needs: { type: "string", description: "What it still needs to leave the step it stands at: one short phrase, in the person's language." },
            goal: { type: "string", description: "What it should be at the end: one short sentence, in the person's language." },
            status: { type: "string", enum: ["open", "done", "dropped"], description: "done once the person said it is, or for a part to fix (listed under its item), once it is fixed; dropped when given up; open to take up again one that was closed. Left out: a new item is open, one on record keeps how it stands." },
          },
          required: ["title", "flow"],
          additionalProperties: false,
        },
      },
    },
    required: ["items"],
    additionalProperties: false,
  },
} as const;

/** What the model is told when a turn that changed things ends with no work item reported: once, then the turn ends. */
export const WORK_REMINDER = "Gemworks: this turn changed things but reported no work item. Before ending, call the gemworks `work` tool with the work items this turn was about (update one on the way by its id, report a new one without), then end the turn.";

/** What the model is told once about the work tool, with the flows' states. */
export function workPrompt(flows: readonly CoachFlow[]): string {
  // A step with a checklist lists it after its judge: the ids an answer is recorded under.
  const asks = (s: CoachState): string => (s.checklist !== undefined ? ` [${s.checklist.map((c) => `${c.id} ${c.title}`).join(", ")}]` : "");
  const listed = flows.map((f) => `${f.name} ${f.title}: ${f.states.filter((s) => !s.final).map((s) => `${s.id} ${s.title} (${s.judge})${asks(s)}`).join(" → ")}`).join("; ");
  return `Gemworks: before a turn ends, report the work items it was about with the gemworks \`work\` tool: the flow each belongs to, every step whose leave requirement is met now (\`met\`), what it still needs, what you will do next, what it should be at the end; update one on the way by its id. A step marked (you) is the person's to judge: name it in \`met\` only with their own words in \`said\`, else leave it for their press. A step marked (fact) is met with what proves it in \`evidence\`: the command as it ran and its result. A step that lists a checklist in [brackets] asks each of those things to be answered before it is left: ask the person about them one at a time, and record each answer in \`answered\` when it is given, with their words in \`said\`. What has to hold for an item to be accepted is reported line by line in \`accepted\`, each line with its own evidence and the environment the check really ran in (unit, stub, local, production): say the weaker one when in doubt. The flows: ${listed}.`;
}

/** The line beside a prompt: the work items on the way, by id, so the model updates them rather than reporting them anew. */
export function workContext(items: readonly WorkItem[], flows: readonly CoachFlow[], limit = 8): string[] {
  // A part of an item on the way is listed under it, as one of its parts to fix; any other on its own.
  const going = new Set(items.filter((i) => i.status === "open").map((i) => i.id));
  const open = items.filter((i) => i.status === "open" && (i.parent === undefined || !going.has(i.parent))).slice(0, limit);
  if (open.length === 0) return [];
  const where = (i: WorkItem): string => {
    const flow = flows.find((f) => f.name === i.flow);
    const here = flow !== undefined ? itemProgress(i, flow).here ?? i.state : i.state;
    // Held at its rework step (parts still to fix): what it met from there on is to be met again.
    const done = flow !== undefined && i.holds !== undefined ? sentBack(i.met, flow) : i.met;
    const met = done.length > 0 ? `met ${done.map((m) => m.step).join(", ")}; ` : "";
    // The step it stands at still asks things: which, by id, so the model asks them next.
    const step = flow?.states.find((s) => s.id === here);
    const open = step !== undefined ? unanswered(i, step) : [];
    const asks = open.length > 0 ? `, checklist unanswered: ${open.map((c) => `${c.id} ${c.title}`).join(", ")}` : "";
    // At the step its acceptance is proved at: the lines with no evidence yet, and the ones proved below the step's environment.
    const acc = flow !== undefined ? acceptanceOf(i, flow) : undefined;
    const lines = (state: "none" | "weak"): string[] => (acc !== undefined && acc.step?.id === here ? acc.rows.filter((r) => r.state === state).map((r) => r.line) : []);
    const owed = [
      ...(lines("none").length > 0 ? [`${lines("none").length} without evidence (${lines("none").join("; ")})`] : []),
      ...(lines("weak").length > 0 ? [`${lines("weak").length} below ${acc?.threshold} (${lines("weak").join("; ")})`] : []),
      ...(acc !== undefined && acc.step?.id === here && acc.rows.length === 0 && acc.expected ? ["no lines reported"] : []),
    ];
    // Its parts still to fix, by id: each reported done once fixed, before the item goes past its rework step.
    const parts = items.filter((p) => p.parent === i.id && p.status === "open");
    const fix = parts.length > 0 ? `, parts to fix (report each with status done once fixed): ${parts.map((p) => `#${p.id} «${p.title}»`).join(", ")}` : "";
    return `${met}at ${here} ${step?.title ?? ""}`.trimEnd() + asks + (owed.length > 0 ? `, acceptance: ${owed.join(", ")}` : "") + fix;
  };
  return [`[gemworks] work items on the way: ${open.map((i) => `#${i.id} «${i.title}» (${i.flow}: ${where(i)}${i.needs !== "" ? `, needs ${i.needs}` : ""})`).join("; ")}`];
}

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
export function workEvents(args: Record<string, unknown>, flows: readonly CoachFlow[], items: readonly WorkItem[], at: string, turn: number, newId: (n: number) => string, runs: readonly SeenRun[] = [], prompts?: readonly string[]): { events: ItemEvent[]; errors: string[] } {
  const given = Array.isArray(args["items"]) ? args["items"] : [];
  const events: ItemEvent[] = [];
  const errors: string[] = [];
  // The items closed in this same call: a part reported done here no longer holds its item back.
  const closing = new Set(given.flatMap((x) => (isObject(x) && (x["status"] === "done" || x["status"] === "dropped") ? [str(x["id"]).replace(/^#/, "")] : [])));
  given.forEach((x, n) => {
    if (!isObject(x)) { errors.push(`item ${n + 1} is not an object`); return; }
    const flow = flows.find((f) => f.name === str(x["flow"]));
    if (flow === undefined) { errors.push(`item ${n + 1}: flow must be one of ${flows.map((f) => f.name).join(", ")}`); return; }
    const stepNamed = (name: string): CoachState | undefined => flow.states.find((s) => s.id === name) ?? flow.states.find((s) => s.title === name);
    const ids = flow.states.map((s) => s.id).join(", ");
    const id = str(x["id"]).replace(/^#/, "");
    const was = id !== "" ? items.find((i) => i.id === id) : undefined;
    if (id !== "" && was === undefined) { errors.push(`item ${n + 1}: no work item #${id} is on the way`); return; }
    let named: CoachState[] | undefined;
    if (Array.isArray(x["met"])) {
      const unknown = x["met"].find((m) => stepNamed(str(m)) === undefined);
      if (unknown !== undefined) { errors.push(`item ${n + 1}: ${flow.name} has no step "${str(unknown)}" (${ids})`); return; }
      const steps = x["met"].map((m) => stepNamed(str(m)) as CoachState);
      named = steps.some((s) => s.final) ? flow.states.filter((s) => !s.final) : steps;
      // A background step (the critique) is gemworks's to meet, never the model's: named, it is passed over.
      named = named.filter((s) => s.background !== true);
    } else if (str(x["state"]) !== "") {
      const state = stepNamed(str(x["state"]));
      if (state === undefined) { errors.push(`item ${n + 1}: ${flow.name} has no state "${str(x["state"])}" (${ids})`); return; }
      const upTo = flow.states.indexOf(state);
      named = flow.states.filter((s, i) => !s.final && (state.final || i < upTo));
    }
    const title = str(x["title"]).trim() || was?.title || "";
    if (title === "") { errors.push(`item ${n + 1} has no title`); return; }
    const before = was?.met ?? [];
    // A background step met before stays met whatever the model lists: its report never takes it back.
    const kept = before.filter((m) => stepNamed(m.step)?.background === true).map((m) => m.step);
    const metIds = [...new Set(named !== undefined ? [...named.map((s) => s.id), ...kept] : before.map((m) => m.step))];
    const said = str(x["said"]).trim();
    // A step met before that the flow no longer has (the flow changed since): kept as it was, never judged again.
    const theirs = metIds.map(stepNamed).filter((s): s is CoachState => s !== undefined && s.judge === "you" && !before.some((m) => m.step === s.id));
    if (theirs.length > 0 && said === "") { errors.push(`item ${n + 1}: ${theirs.map((s) => s.title).join("、")} is the person's to meet: put what they said in \`said\`, or leave it for their press`); return; }
    const evidence = str(x["evidence"]).trim();
    const facts = metIds.filter((s) => stepNamed(s)?.judge === "fact" && !before.some((m) => m.step === s));
    const seen = evidence !== "" ? seenIn(evidence, runs) : undefined;
    const met = metIds.map((s) => before.find((m) => m.step === s) ?? {
      step: s, at, turn,
      ...(theirs.some((t) => t.id === s) ? { said, ...(prompts !== undefined ? { heard: saidByPerson(said, prompts) } : {}) } : {}),
      ...(facts.includes(s) && evidence !== "" ? { evidence, ...(seen !== undefined ? { seen } : {}) } : {}),
    });
    // With parts still to fix, the item does not go past its rework step: each part is reported done first, here or before.
    const rework = was !== undefined ? reworkStep(flow) : undefined;
    if (was !== undefined && rework !== undefined) {
      const order = flow.states.map((s) => s.id);
      const left = items.filter((p) => p.parent === was.id && p.status === "open" && !closing.has(p.id));
      const past = met.filter((m) => !before.some((b) => b.step === m.step) && order.indexOf(m.step) >= order.indexOf(rework.id) && stepNamed(m.step)?.background !== true);
      if (left.length > 0 && past.length > 0) { errors.push(`item ${n + 1}: #${was.id} has ${left.length} part(s) still to fix (${left.map((p) => `#${p.id} «${p.title}»`).join(", ")}): report each with status done once it is fixed, then meet ${past.map((m) => stepNamed(m.step)?.title ?? m.step).join("、")}`); return; }
    }
    // The checklist answers given now, each under its step's and its item's id; one that names no such item is refused.
    const now: Answered[] = [];
    let wrong = "";
    for (const a of Array.isArray(x["answered"]) ? x["answered"] : []) {
      if (!isObject(a)) continue;
      const answer = str(a["answer"]).trim();
      const name = str(a["item"]).trim();
      if (answer === "" || name === "") continue;
      const asked = (s: CoachState): ChecklistItem | undefined => (s.checklist ?? []).find((c) => c.id === name) ?? (s.checklist ?? []).find((c) => c.title === name);
      const given = str(a["step"]).trim();
      const step = given !== "" ? stepNamed(given) : flow.states.find((s) => asked(s) !== undefined);
      const item = step !== undefined ? asked(step) : undefined;
      if (step === undefined || item === undefined) { wrong = `item ${n + 1}: ${flow.name} has no checklist item "${name}"${given !== "" ? ` on step "${given}"` : ""}`; break; }
      const theirWords = str(a["said"]).trim();
      now.push({ step: step.id, item: item.id, answer, at, turn, ...(theirWords !== "" ? { said: theirWords, ...(prompts !== undefined ? { heard: saidByPerson(theirWords, prompts) } : {}) } : {}) });
    }
    if (wrong !== "") { errors.push(wrong); return; }
    const answered = mergeAnswered(was?.answered, now);
    // The acceptance lines reported now: evidence needs the environment it ran in, one of the four.
    const lines: Accepted[] = [];
    for (const a of Array.isArray(x["accepted"]) ? x["accepted"] : []) {
      if (!isObject(a)) continue;
      const line = str(a["line"]).trim().replace(/\s+/g, " ");
      if (line === "") continue;
      const proof = str(a["evidence"]).trim();
      const environment = ENVIRONMENTS.find((e) => e === a["environment"]);
      if (proof !== "" && environment === undefined) { wrong = `item ${n + 1}: the evidence of "${line}" needs its environment: ${ENVIRONMENTS.join(", ")}`; break; }
      const ran = proof !== "" ? seenIn(proof, runs) : undefined;
      lines.push({ line, evidence: proof, at, turn, ...(proof !== "" && environment !== undefined ? { environment } : {}), ...(ran !== undefined ? { seen: ran } : {}) });
    }
    if (wrong !== "") { errors.push(wrong); return; }
    const accepted = mergeAccepted(was?.accepted, lines);
    const owes = was?.flow === flow.name ? was.owes : undefined;
    const p = itemProgress({ met, ...(owes !== undefined ? { owes } : {}) }, flow);
    // A status left out keeps how it stands: a report that names none never takes up again what the person closed or put
    // aside (only they take an item up from 已暂缓; a closed one is taken up again by an open said outright).
    const status = p.whose === "done" ? "done" : x["status"] === "done" || x["status"] === "dropped" ? x["status"] : was?.status === "held" ? "held" : x["status"] !== "open" && (was?.status === "done" || was?.status === "dropped") ? was.status : "open";
    const next = typeof x["next"] === "string" ? x["next"].trim() : was?.next ?? "";
    events.push({
      t: "item", turn, at, id: was?.id ?? newId(n), flow: flow.name, title, state: p.here ?? finalOf(flow),
      needs: typeof x["needs"] === "string" ? x["needs"].trim() : was?.needs ?? "", goal: typeof x["goal"] === "string" ? x["goal"].trim() : was?.goal ?? "", status,
      met, ...(next !== "" ? { next } : {}), ...(was?.unreviewed === true && was.flow === flow.name ? { unreviewed: true } : {}), ...(answered.length > 0 ? { answered } : {}), ...(accepted.length > 0 ? { accepted } : {}), ...(owes !== undefined ? { owes } : {}),
    });
  });
  return { events, errors };
}

/**
 * The run evidence names: the newest of `runs` whose command the evidence
 * holds, or that holds a backticked command of the evidence; undefined for none.
 */
export function seenIn(evidence: string, runs: readonly SeenRun[]): SeenRun | undefined {
  const quoted = [...evidence.matchAll(/`([^`]+)`/g)].map((m) => (m[1] as string).trim()).filter((q) => q !== "");
  const named = (r: SeenRun): boolean => {
    const command = r.command.trim();
    return command !== "" && (evidence.includes(command) || quoted.some((q) => command.includes(q)));
  };
  return [...runs].reverse().find(named);
}

/**
 * The ways back a step offers the person to choose between: its edges to an earlier step, each named and each to a step
 * of its own. Fewer than two, or one with no name to put on a button, is no choice: none are offered.
 */
export function waysBack(flow: Pick<CoachFlow, "states" | "edges">, step: string): CoachEdge[] {
  const order = flow.states.map((s) => s.id);
  const at = order.indexOf(step);
  const ways = flow.edges.filter((e, k, all) => e.from === step && e.back && order.indexOf(e.to) >= 0 && order.indexOf(e.to) < at && all.findIndex((x) => x.from === step && x.to === e.to) === k);
  return ways.length >= 2 && ways.every((e) => e.label !== "") ? ways : [];
}

/**
 * A press on a step the person judges: `yes` meets it, with the button's words
 * when given; no takes the item back the way the step's first way back goes
 * (every step from there on unmet), or the way back to `to` where the person chose one of several (a `to` that is
 * none of the step's ways back is not followed), or unmeets the step itself where it has none.
 */
export function pressEvent(item: WorkItem, flow: CoachFlow, step: string, yes: boolean, at: string, turn: number, label?: string, to?: string): ItemEvent {
  const order = flow.states.map((s) => s.id);
  const back = (to !== undefined ? flow.edges.find((e) => e.from === step && e.back && e.to === to) : undefined) ?? flow.edges.find((e) => e.from === step && e.back);
  const from = order.indexOf(back?.to ?? step);
  const met = yes ? [...item.met.filter((m) => m.step !== step), { step, at, turn, pressed: true, ...(label !== undefined && label !== "" ? { said: label } : {}) }] : item.met.filter((m) => order.indexOf(m.step) < from);
  // Sent back: a step from there on that the flow gained after the item was past it is owed now, or the item would
  // stand past the very step it was sent back to.
  const sent = yes || back === undefined ? [] : flow.states.filter((s, i) => i >= from && s.since !== undefined && s.background !== true && !s.final && !stepOwed({ met, ...(item.owes !== undefined ? { owes: item.owes } : {}) }, flow, s)).map((s) => s.id);
  const owes = sent.length > 0 ? [...(item.owes ?? []), ...sent] : item.owes;
  const p = itemProgress({ met, ...(owes !== undefined ? { owes } : {}) }, flow);
  return {
    t: "item", turn, at, id: item.id, flow: item.flow, title: item.title, state: p.here ?? finalOf(flow), needs: item.needs, goal: item.goal,
    status: p.whose === "done" ? "done" : item.status === "held" ? "held" : "open", met, ...(item.next !== "" ? { next: item.next } : {}), ...(owes !== undefined ? { owes } : {}),
  };
}

/** The person putting an item aside, or taking it up again: the item as it stands, with that status. */
export function holdEvent(item: WorkItem, held: boolean, at: string, turn: number): ItemEvent {
  return { t: "item", turn, at, id: item.id, flow: item.flow, title: item.title, state: item.state, needs: item.needs, goal: item.goal, status: held ? "held" : "open", met: item.met, ...(item.next !== "" ? { next: item.next } : {}), ...(item.owes !== undefined ? { owes: item.owes } : {}) };
}

/**
 * The person's word on an item, as this session's event: taken over (`open`: the newest event names the session an
 * item is on, so it is this one's from now), closed as done, or dropped — another session's too, and one whose session
 * has ended, which would never close it itself.
 */
export function closeEvent(item: WorkItem, status: "open" | "done" | "dropped", at: string, turn: number): ItemEvent {
  return { ...holdEvent(item, false, at, turn), status, ...(status !== "open" ? { next: "" } : {}) };
}

/**
 * 拿出来做: parts left for later made the parts of a new work item (`id`, titled and aimed by the caller) on their
 * flow, at its first step, so what it asks is answered once for all of them; each part to fix now, under the new item.
 */
export function takeOutEvents(parts: readonly WorkItem[], flow: CoachFlow, made: { id: string; title: string; goal: string }, at: string, turn: number): ItemEvent[] {
  const first = flow.states.find((s) => !s.final && s.background !== true);
  if (first === undefined || parts.length === 0) return [];
  return [
    { t: "item", turn, at, id: made.id, flow: flow.name, title: made.title, state: first.id, needs: "", goal: made.goal, status: "open", met: [] },
    ...parts.map((p): ItemEvent => ({ ...holdEvent(p, false, at, turn), parent: made.id, ...(p.finding !== undefined ? { finding: p.finding } : {}) })),
  ];
}

/** The work item a turn of this session is about: its last on the way (the one whose step's practices go beside the prompt). */
export function turnItem(items: readonly WorkItem[], session: string): WorkItem | undefined {
  return ownItems(items).find((x) => x.status === "open" && x.session === session);
}

/**
 * The work item a rule reads for a call of this session: the one it was last about, open or not, and only while that
 * one is open. Not the last one on the way (turnItem): with the item just finished, an older one about something
 * else would hold the call.
 */
export function ruleItem(items: readonly WorkItem[], session: string): WorkItem | undefined {
  const last = ownItems(items).find((x) => x.session === session);
  return last?.status === "open" ? last : undefined;
}
