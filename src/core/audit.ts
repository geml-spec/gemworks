// The process audit: where a work item's flow acceptance falls short of what each step's judge asks for. A fact step
// met with no evidence, with evidence for a command this session never saw, or for a run that failed; a step the person
// judges met with words not found in their prompts; a step left behind a later one met; a closed item's steps after the
// furthest met; a step's checklist with things left unanswered. It is the expert critique's one lens that needs no model (docs/critique.zh.md §3.3): it reports, and
// never refuses a report — the light flows remind, they do not hold. Pure.
import type { MetStep } from "./session-log.js";
import { acceptanceOf, backgroundOwed, itemProgress, stepOwed, unanswered, type CoachFlow, type WorkItem } from "./work.js";

/**
 * How a step falls short: `no-evidence`, `unseen` (the evidence names no run this session saw), `failed` (the run it
 * names ended non-zero), `unheard` (the person's words not found), `skipped` (behind a later step met), `unfinished`
 * (after the furthest step met, on an item closed as done), `pending` (a background step — the critique — not met
 * when the item closed: its findings not back, or not all triaged), `unanswered` (the step's checklist has things
 * with no answer, and the step is met).
 */
export type GapKind = "no-evidence" | "unseen" | "failed" | "unheard" | "skipped" | "unfinished" | "pending" | "unanswered" | "unproven" | "weak" | "unreported";

/**
 * A step that falls short, and how; `items`: for `unanswered`, the things of its checklist with no answer, by their
 * words; for `unproven` the acceptance lines with no evidence, for `weak` the ones proved only in an environment below
 * the step's (`unreported`: the item settled how it is accepted and reported no line).
 */
export interface ProcessGap { step: string; kind: GapKind; items?: string[] }

/** How a met step falls short of what its judge asks for; undefined when it does not. */
function metGap(m: MetStep, judge: string): GapKind | undefined {
  if (judge === "fact") {
    if (m.evidence === undefined || m.evidence === "") return "no-evidence";
    if (m.seen === undefined) return "unseen";
    return m.seen.exit !== 0 ? "failed" : undefined;
  }
  // A press is the person's own act; words never checked (a record from before the check) claim nothing either way.
  if (judge === "you" && m.pressed !== true && m.heard === false) return "unheard";
  return undefined;
}

/** The item's gaps, in the flow's order of steps. A step met that the flow no longer has is left out. */
export function processGaps(item: Pick<WorkItem, "met" | "status" | "unreviewed" | "answered" | "accepted">, flow: CoachFlow): ProcessGap[] {
  const p = itemProgress(item, flow);
  const out: ProcessGap[] = [];
  const acceptance = acceptanceOf(item, flow);
  for (const s of flow.states.filter((x) => !x.final)) {
    const m = item.met.find((x) => x.step === s.id);
    const cell = p.cells.find((c) => c.id === s.id)?.cell;
    const closed = item.status === "done" || p.whose === "done";
    // A background step is met by gemworks itself (every finding back and triaged): nothing to doubt about it. One the
    // person switched off (the background critique) owes nothing: the sheet says it was not critiqued. Nor does a step
    // the flow gained after the item was past its place (stepOwed).
    const kind = m !== undefined ? (s.background === true ? undefined : metGap(m, s.judge)) : s.background === true ? (closed && item.unreviewed !== true && backgroundOwed(item, flow, s) ? "pending" : undefined) : !stepOwed(item, flow, s) ? undefined : cell === "skipped" ? "skipped" : closed ? "unfinished" : undefined;
    if (kind !== undefined) out.push({ step: s.id, kind });
    // Its checklist: a gap once the step is met with things left unanswered. A step not met says so itself (skipped,
    // unfinished), or is still ahead.
    const open = m !== undefined ? unanswered(item, s) : [];
    if (open.length > 0) out.push({ step: s.id, kind: "unanswered", items: open.map((c) => c.title) });
    // The acceptance lines, once the step they are proved at is met: the ones with no evidence, the ones proved only
    // below the step's environment, and none reported at all by an item that settled how it is accepted.
    if (m !== undefined && acceptance.step?.id === s.id) {
      const of = (state: "none" | "weak"): string[] => acceptance.rows.filter((r) => r.state === state).map((r) => r.line);
      if (of("none").length > 0) out.push({ step: s.id, kind: "unproven", items: of("none") });
      if (of("weak").length > 0) out.push({ step: s.id, kind: "weak", items: of("weak") });
      if (acceptance.rows.length === 0 && acceptance.expected) out.push({ step: s.id, kind: "unreported" });
    }
  }
  return out;
}
