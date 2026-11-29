// The expert critique (docs/critique.zh.md): when a work item reaches its flow's critique step — a background step,
// which holds nothing — the model is told to look at the item's results from each of the flow's lenses, one read-only
// background subagent a lens, merge what they raise and check it against the sources, then hand the findings back with
// the findings tool. They go into the session's record, and on the item's sign-off sheet, for the person to triage.
// Pure: the hooks module calls the tool and records the event.
import type { Lens } from "./lenses.js";
import { progressOf } from "./progress.js";
import type { SessionEvent, SessionSummary, TriagePick, Verdict } from "./session-log.js";
import type { CoachFlow, CoachState, ItemEvent, WorkItem } from "./work.js";

export type { TriagePick, Verdict };

/** How much a finding matters: must change, should change, a matter of taste. */
export type Severity = "must" | "should" | "taste";
export const SEVERITIES: readonly Severity[] = ["must", "should", "taste"];

/**
 * A finding: its id within its critique, how much it matters, what is wrong in a few words, where (a file and line, a
 * passage, a screen), why it is wrong and what it costs, how to fix it, and the lenses that raised it (by name; several
 * once duplicates were merged).
 */
export interface Finding { id: string; severity: Severity; title: string; why: string; where?: string; fix?: string; lenses: string[] }

export type FindingsEvent = Extract<SessionEvent, { t: "findings" }>;
export type TriageEvent = Extract<SessionEvent, { t: "triage" }>;

/** The step of a flow the critique is: its background step, if it has one. */
export function critiqueStep(flow: CoachFlow): CoachState | undefined {
  return flow.states.find((s) => s.background === true && !s.final);
}

/** The newest findings handed back for an item, from whichever session handed them back; undefined for none yet. */
export function findingsOf(sessions: readonly SessionSummary[], item: string): FindingsEvent | undefined {
  let newest: FindingsEvent | undefined;
  for (const s of sessions) for (const e of s.findings ?? []) if (e.item === item && (newest === undefined || e.at > newest.at)) newest = e;
  return newest;
}

/**
 * Whether the item stands where its critique runs: its flow has a critique step not met, and the step just before it
 * is met (照着做一遍: the work is done and tried), on an item on its way or just closed. Its findings handed back, it no
 * longer does.
 */
export function critiqueDue(item: WorkItem, flow: CoachFlow, handedBack: boolean): boolean {
  const step = critiqueStep(flow);
  if (step === undefined || handedBack || item.status === "dropped" || item.status === "held") return false;
  if (item.met.some((m) => m.step === step.id)) return false;
  const before = flow.states.slice(0, flow.states.indexOf(step)).filter((s) => !s.final && s.background !== true).at(-1);
  return before !== undefined && item.met.some((m) => m.step === before.id);
}

const SEES: Record<Lens["sees"], string> = { work: "sees only the finished work, as its reader would", source: "may also read the sources, to check the work against them" };

/**
 * What the model is told once a work item's critique is due: the lenses, how to run them, how to hand the findings back.
 * `fixes`: for an item made from a finding of another's critique, that finding — its lenses look first at whether it is
 * gone (the re-check before it closes).
 */
export function critiqueBrief(item: WorkItem, lenses: readonly Lens[], fixes?: { parent: string; finding: Finding }): string {
  const recheck = fixes !== undefined
    ? ` It was made from a finding of #${fixes.parent}'s critique: «${fixes.finding.title}» (${fixes.finding.why}${fixes.finding.where !== undefined ? `; at ${fixes.finding.where}` : ""}). Each lens first checks whether that finding is gone; if it is not, that is a finding again.`
    : "";
  const listed = lenses.map((l, n) => `${n + 1}. ${l.name} (${SEES[l.sees]}${l.skill !== undefined ? `; use the ${l.skill} skill` : ""}${l.model !== undefined ? `; model ${l.model}` : ""}): ${l.checks}${l.severity !== undefined ? ` Severity: ${l.severity}` : ""}`).join(" ");
  return `[gemworks] work item #${item.id} «${item.title}» has reached its critique step.${recheck} Without stopping the conversation or asking the person, dispatch one read-only background subagent per lens below. Give each only the item's results (the files, documents and pages it made) and its intent (its goal${item.goal !== "" ? `: «${item.goal}»` : ""}, and what the person asked for); none may edit a file, run the app or install anything. Each returns its findings, each with a severity (must, should or taste), a short title, where, why it is wrong, and how to fix it. When they are back, merge the duplicates across lenses, check each finding against the sources and drop the ones that do not hold, then call the gemworks \`findings\` tool once with item "${item.id}" and the merged findings, each naming the lenses that raised it. The lenses: ${listed}`;
}

/** The findings tool: the critique's findings handed back for a work item. */
export const FINDINGS_TOOL = {
  name: "findings",
  description: "Hand back a work item's critique: the findings its lenses raised, after merging the duplicates across lenses and checking each against the sources (drop the ones that do not hold). Call it once per critique, when gemworks has said the item reached its critique step; the findings go on the item's sign-off sheet for the person to triage.",
  inputSchema: {
    type: "object",
    properties: {
      item: { type: "string", description: "The work item, by its id." },
      findings: {
        type: "array",
        description: "The merged findings; an empty list when the lenses found nothing that holds.",
        items: {
          type: "object",
          properties: {
            severity: { type: "string", enum: ["must", "should", "taste"], description: "must: has to change; should: worth changing; taste: a matter of taste." },
            title: { type: "string", description: "What is wrong, in a few words, in the person's language." },
            where: { type: "string", description: "Where: a file and line, a passage, a screen." },
            why: { type: "string", description: "Why it is wrong and what it costs, with what the check found." },
            fix: { type: "string", description: "How to fix it." },
            lenses: { type: "array", items: { type: "string" }, description: "The lenses that raised it, by name." },
          },
          required: ["severity", "title", "why", "lenses"],
          additionalProperties: false,
        },
      },
    },
    required: ["item", "findings"],
    additionalProperties: false,
  },
} as const;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * The tool's arguments checked: the item must be one on record whose flow has a critique step; each finding needs a
 * severity, a title, why and the lenses that raised it. A finding that lacks one is left out and said; the rest go.
 */
export function readFindings(args: unknown, items: readonly WorkItem[], flows: readonly CoachFlow[], at: string, turn: number): { event?: FindingsEvent; errors: string[] } {
  const a = isObject(args) ? args : {};
  const id = str(a["item"]).replace(/^#/, "");
  const item = items.find((i) => i.id === id);
  if (item === undefined) return { errors: [`no work item ${id === "" ? "named" : id}`] };
  const flow = flows.find((f) => f.name === item.flow);
  if (flow === undefined || critiqueStep(flow) === undefined) return { errors: [`#${id}'s flow (${item.flow}) has no critique step`] };
  if (!Array.isArray(a["findings"])) return { errors: ["findings is a list"] };
  const errors: string[] = [];
  const findings: Finding[] = [];
  a["findings"].forEach((x, n) => {
    const f = isObject(x) ? x : {};
    const severity = SEVERITIES.find((s) => s === f["severity"]);
    const lenses = Array.isArray(f["lenses"]) ? f["lenses"].map(str).filter((l) => l !== "") : [];
    if (severity === undefined || str(f["title"]) === "" || str(f["why"]) === "" || lenses.length === 0) { errors.push(`finding ${n + 1} needs a severity, a title, why and its lenses`); return; }
    findings.push({ id: `f${findings.length + 1}`, severity, title: str(f["title"]), why: str(f["why"]), ...(str(f["where"]) !== "" ? { where: str(f["where"]) } : {}), ...(str(f["fix"]) !== "" ? { fix: str(f["fix"]) } : {}), lenses });
  });
  return { event: { t: "findings", turn, at, item: id, findings }, errors };
}

/** What gemworks recommends for a finding: must and should are taken, a matter of taste left for later. */
export function recommended(f: Pick<Finding, "severity">): Verdict {
  return f.severity === "taste" ? "later" : "take";
}

/** The person's word on each finding of a critique (an item's findings event, by its time), from every session: the newest of each. */
export function picksOf(sessions: readonly SessionSummary[], item: string, critique: string): Map<string, TriagePick> {
  const events = sessions.flatMap((s) => s.triages ?? []).filter((e) => e.item === item && e.critique === critique).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const out = new Map<string, TriagePick>();
  for (const e of events) for (const p of e.picks) out.set(p.finding, p);
  return out;
}

/** The findings of a critique the person has not had their word on yet, in its order. */
export function untriaged(critique: FindingsEvent, picks: ReadonlyMap<string, TriagePick>): Finding[] {
  return critique.findings.filter((f) => !picks.has(f.id));
}

/** The item with its critique step met — by gemworks: every finding triaged, or none to triage — where it then stands. */
export function critiqueMet(item: WorkItem, flow: CoachFlow, at: string, turn: number): ItemEvent | undefined {
  const step = critiqueStep(flow);
  if (step === undefined || item.met.some((m) => m.step === step.id)) return undefined;
  const met = [...item.met, { step: step.id, at, turn }];
  const p = progressOf(flow.states, new Set(met.map((m) => m.step)));
  const end = (flow.states.find((s) => s.final) ?? (flow.states.at(-1) as CoachState)).id;
  return {
    t: "item", turn, at, id: item.id, flow: item.flow, title: item.title, state: p.here ?? end, needs: item.needs, goal: item.goal, status: item.status, met,
    ...(item.next !== "" ? { next: item.next } : {}), ...(item.parent !== undefined ? { parent: item.parent } : {}), ...(item.finding !== undefined ? { finding: item.finding } : {}),
  };
}

/**
 * The person's word on findings of an item's critique, as events: one triage event; for each finding taken a work item
 * made of it on the item's own flow (its title the finding's, its goal the fix), for each left for later one put
 * aside; and, once every finding has the person's word, the item with its critique step met. A finding not in the
 * critique, or already triaged, is left as it was.
 */
export function triageEvents(item: WorkItem, flow: CoachFlow, critique: FindingsEvent, picks: readonly { finding: string; verdict: Verdict }[], before: ReadonlyMap<string, TriagePick>, at: string, turn: number, newId: (n: number) => string): SessionEvent[] {
  const first = flow.states.find((s) => !s.final && s.background !== true);
  const made: TriagePick[] = [];
  const children: ItemEvent[] = [];
  for (const p of picks) {
    const f = critique.findings.find((x) => x.id === p.finding);
    if (f === undefined || before.has(f.id) || made.some((m) => m.finding === f.id)) continue;
    if (p.verdict === "decline" || first === undefined) { made.push({ finding: f.id, verdict: p.verdict }); continue; }
    const child = newId(children.length);
    children.push({ t: "item", turn, at, id: child, flow: item.flow, title: f.title, state: first.id, needs: "", goal: f.fix ?? f.title, status: p.verdict === "later" ? "held" : "open", met: [], ...(f.fix !== undefined ? { next: f.fix } : {}), parent: item.id, finding: f.id });
    made.push({ finding: f.id, verdict: p.verdict, child });
  }
  if (made.length === 0) return [];
  const triage: TriageEvent = { t: "triage", turn, at, item: item.id, critique: critique.at, picks: made };
  const all = new Map(before);
  for (const m of made) all.set(m.finding, m);
  const met = untriaged(critique, all).length === 0 ? critiqueMet(item, flow, at, turn) : undefined;
  return [triage, ...children, ...(met !== undefined ? [met] : [])];
}

/** A work item's critique with findings still waiting on the person's word. */
export interface PendingTriage { item: WorkItem; critique: FindingsEvent; picks: Map<string, TriagePick>; left: Finding[] }

/** The items, on their way or closed (not dropped), whose newest critique has findings the person has not had their word on. */
export function pendingTriage(sessions: readonly SessionSummary[], items: readonly WorkItem[]): PendingTriage[] {
  const out: PendingTriage[] = [];
  for (const item of items) {
    if (item.status === "dropped") continue;
    const critique = findingsOf(sessions, item.id);
    if (critique === undefined) continue;
    const picks = picksOf(sessions, item.id, critique.at);
    const left = untriaged(critique, picks);
    if (left.length > 0) out.push({ item, critique, picks, left });
  }
  return out;
}
