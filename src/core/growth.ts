// How the flows grow and shrink, and the rules that block. Proposals change a
// flow's steps only once the person nods: a step to add or a new kind of work
// (the model proposes, with the propose tool), a step to take out (gemworks
// sees it skipped in most of a flow's recent work items). A rule is a practice
// the person turned into one: a tool call matching its key is refused while
// the step it requires is unmet on this session's work item; only what the
// plugin can check, and checked at once. A rule on watch refuses nothing: the
// calls it would have refused are counted, for the person to read before they
// let it hold. A flow changed or added is written back as a
// geml-statechart/v1 document, the project's own. Pure.
import { stepOwed, type CoachFlow, type CoachState, type WorkItem } from "./work.js";
import { keyMatches } from "./dictionary.js";
import type { Judge } from "./progress.js";

// ---- the files: one record a line, in a GEML data block -------------------------------------------

function parseLines<V>(text: string, block: string, is: (v: unknown) => v is V): V[] {
  const lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => l.trim() === `=== data {#${block} format=jsonl}`);
  if (open < 0) return [];
  const close = lines.findIndex((l, i) => i > open && l.trim() === "===");
  const out: V[] = [];
  for (const line of lines.slice(open + 1, close < 0 ? undefined : close)) {
    if (line.trim() === "") continue;
    try { const v: unknown = JSON.parse(line); if (is(v)) out.push(v); } catch { /* not one */ }
  }
  return out;
}

const linesText = (title: string, block: string, records: readonly unknown[]): string =>
  `=== meta\ntitle = "${title}"\n===\n\n=== data {#${block} format=jsonl}\n${records.map((r) => `${JSON.stringify(r)}\n`).join("")}===\n`;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

// ---- proposals ----------------------------------------------------------------------------------

/** A step as a proposal names it. */
export interface ProposedStep { id: string; title: string; need: string; judge: Judge; prevents: string }

/** A step renamed, as a proposal names it: its id, the title and the requirement it would have, and what they were. */
export interface StepName { id: string; title: string; need: string; was: string; wasNeed: string }

/**
 * A change to the flows waiting on the person: a step to add after another, a step to take out, a new kind of work
 * with its steps, the steps of a flow renamed. `by` who saw it; `status` once answered (a declined one is not proposed again).
 */
export interface Proposal {
  id: string; kind: "add-step" | "remove-step" | "new-flow" | "rename"; flow: string; why: string; at: string; by: "model" | "gemworks" | "reference";
  status: "open" | "accepted" | "declined";
  after?: string; step?: ProposedStep; remove?: string; title?: string; steps?: ProposedStep[];
  /** rename: the steps renamed. */
  names?: StepName[];
  /** A proposal from an imported reference: its name. */
  ref?: string;
}

const JUDGES: readonly Judge[] = ["fact", "you", "model"];
const isStep = (v: unknown): v is ProposedStep => isObj(v) && ["id", "title", "need", "prevents"].every((k) => typeof v[k] === "string") && JUDGES.includes(v["judge"] as Judge);
const isName = (v: unknown): v is StepName => isObj(v) && ["id", "title", "need", "was", "wasNeed"].every((k) => typeof v[k] === "string");
const isProposal = (v: unknown): v is Proposal => isObj(v) && ["id", "flow", "why", "at"].every((k) => typeof v[k] === "string")
  && (v["names"] === undefined || (Array.isArray(v["names"]) && v["names"].every(isName)))
  && ["add-step", "remove-step", "new-flow", "rename"].includes(v["kind"] as string) && ["model", "gemworks", "reference"].includes(v["by"] as string) && ["open", "accepted", "declined"].includes(v["status"] as string)
  && (v["step"] === undefined || isStep(v["step"])) && (v["steps"] === undefined || (Array.isArray(v["steps"]) && v["steps"].every(isStep)));

export const parseProposals = (text: string): Proposal[] => parseLines(text, "proposals", isProposal);
export const proposalsText = (list: readonly Proposal[]): string => linesText("提议", "proposals", list);

/** A step id from its title: ascii letters and digits kept, else a short hash of the title. */
export function stepId(title: string, taken: readonly string[]): string {
  const ascii = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  let base = ascii;
  if (base === "") { let h = 0; for (const ch of title) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0; base = `s${h.toString(36).slice(0, 5)}`; }
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/** Proposals the model gave (the propose tool), checked against the flows and the ones kept; `newId` names a new one. */
export function newProposals(given: readonly unknown[], flows: readonly CoachFlow[], kept: readonly Proposal[], at: string, newId: (n: number) => string): { added: Proposal[]; errors: string[] } {
  const added: Proposal[] = [];
  const errors: string[] = [];
  const stepOf = (x: Record<string, unknown>, taken: string[]): ProposedStep | undefined => {
    const title = str(x["title"]).trim();
    if (title === "") return undefined;
    const judge = JUDGES.includes(x["judge"] as Judge) ? (x["judge"] as Judge) : "model";
    const step = { id: stepId(title, taken), title, need: str(x["need"]).trim(), judge, prevents: str(x["prevents"]).trim() };
    taken.push(step.id);
    return step;
  };
  given.forEach((v, n) => {
    if (!isObj(v)) { errors.push(`proposal ${n + 1} is not an object`); return; }
    const why = str(v["why"]).trim();
    if (v["kind"] === "add-step") {
      const flow = flows.find((f) => f.name === str(v["flow"]));
      if (flow === undefined) { errors.push(`proposal ${n + 1}: no flow "${str(v["flow"])}"`); return; }
      const after = str(v["after"]);
      if (!flow.states.some((s) => s.id === after && !s.final)) { errors.push(`proposal ${n + 1}: ${flow.name} has no step "${after}" to add after`); return; }
      const step = stepOf(v, flow.states.map((s) => s.id));
      if (step === undefined) { errors.push(`proposal ${n + 1} names no step title`); return; }
      if ([...kept, ...added].some((p) => p.kind === "add-step" && p.flow === flow.name && p.step?.title === step.title)) { errors.push(`proposal ${n + 1}: already proposed`); return; }
      added.push({ id: newId(n), kind: "add-step", flow: flow.name, after, step, why, at, by: "model", status: "open" });
    } else if (v["kind"] === "new-flow") {
      const title = str(v["title"]).trim();
      const raw = Array.isArray(v["steps"]) ? v["steps"] : [];
      const taken: string[] = ["done"];
      const steps = raw.flatMap((x) => (isObj(x) ? [stepOf(x, taken)] : [])).filter((s): s is ProposedStep => s !== undefined);
      if (title === "" || steps.length === 0) { errors.push(`proposal ${n + 1}: a new kind of work needs its title and its steps`); return; }
      const name = stepId(str(v["name"]) || title, flows.map((f) => f.name));
      if ([...kept, ...added].some((p) => p.kind === "new-flow" && p.title === title)) { errors.push(`proposal ${n + 1}: already proposed`); return; }
      added.push({ id: newId(n), kind: "new-flow", flow: name, title, steps, why, at, by: "model", status: "open" });
    } else if (v["kind"] === "rename") {
      const flow = flows.find((f) => f.name === str(v["flow"]));
      if (flow === undefined) { errors.push(`proposal ${n + 1}: no flow "${str(v["flow"])}"`); return; }
      const raw = Array.isArray(v["steps"]) ? v["steps"] : [];
      const unknown = raw.filter((x) => isObj(x) && !flow.states.some((s) => s.id === str(x["id"]) && !s.final)).map((x) => str((x as Record<string, unknown>)["id"]));
      if (unknown.length > 0) { errors.push(`proposal ${n + 1}: ${flow.name} has no step ${unknown.map((x) => `"${x}"`).join(", ")} to rename`); return; }
      // Each step named by its id; a title or requirement left out keeps what it has, and a step whose words stay the same is no change.
      const names = flow.states.flatMap((s): StepName[] => {
        const x = raw.find((y): y is Record<string, unknown> => isObj(y) && str(y["id"]) === s.id);
        if (x === undefined) return [];
        const title = str(x["title"]).trim() || s.title;
        const need = str(x["need"]).trim() || s.need;
        return title !== s.title || need !== s.need ? [{ id: s.id, title, need, was: s.title, wasNeed: s.need }] : [];
      });
      if (names.length === 0) { errors.push(`proposal ${n + 1}: none of its steps would change`); return; }
      if ([...kept, ...added].some((p) => p.kind === "rename" && p.flow === flow.name && p.status === "open")) { errors.push(`proposal ${n + 1}: a renaming of ${flow.name} already waits on the person`); return; }
      added.push({ id: newId(n), kind: "rename", flow: flow.name, names, why, at, by: "model", status: "open" });
    } else errors.push(`proposal ${n + 1}: kind must be add-step, new-flow or rename`);
  });
  return { added, errors };
}

/**
 * The steps gemworks would take out: in a flow's last `window` finished work items, a step skipped (left unmet) in at
 * least `least` of them. One declined before is not proposed again. An item that was past a step's place before the
 * flow gained it (stepOwed) did not skip it.
 */
export function skippedSteps(items: readonly WorkItem[], flows: readonly CoachFlow[], kept: readonly Proposal[], window = 5, least = 4): { flow: string; step: string; skipped: number }[] {
  const out: { flow: string; step: string; skipped: number }[] = [];
  for (const f of flows) {
    const done = items.filter((i) => i.flow === f.name && i.status === "done").sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, window);
    if (done.length < window) continue;
    for (const s of f.states.filter((x) => !x.final)) {
      const skipped = done.filter((i) => !i.met.some((m) => m.step === s.id) && stepOwed(i, f, s)).length;
      if (skipped >= least && !kept.some((p) => p.kind === "remove-step" && p.flow === f.name && p.remove === s.id)) out.push({ flow: f.name, step: s.id, skipped });
    }
  }
  return out;
}

const toState = (s: ProposedStep): CoachState => ({ id: s.id, title: s.title, need: s.need, final: false, judge: s.judge, prevents: s.prevents, answers: null });

/**
 * A flow with a step added after another (the ways on rewired through it), one taken out (its ways joined around it),
 * or its steps renamed (their ids kept, so the work items on them stay where they stand).
 */
export function applyToFlow(flow: CoachFlow, p: Pick<Proposal, "kind" | "after" | "step" | "remove" | "names">): CoachFlow {
  if (p.kind === "rename" && p.names !== undefined) {
    const names = p.names;
    return { ...flow, states: flow.states.map((s) => { const n = names.find((x) => x.id === s.id); return n !== undefined ? { ...s, title: n.title, need: n.need } : s; }) };
  }
  if (p.kind === "add-step" && p.after !== undefined && p.step !== undefined) {
    const at = flow.states.findIndex((s) => s.id === p.after);
    const step = toState(p.step);
    const states = [...flow.states.slice(0, at + 1), step, ...flow.states.slice(at + 1)];
    const next = flow.states[at + 1]?.id;
    const edges = flow.edges.flatMap((e) => (e.from === p.after && e.to === next && !e.back ? [{ ...e, to: step.id }, { from: step.id, to: next, label: "", back: false }] : [e]));
    return { ...flow, states, edges };
  }
  if (p.kind === "remove-step" && p.remove !== undefined) {
    const gone = p.remove;
    const into = flow.edges.filter((e) => e.to === gone && !e.back).map((e) => e.from);
    const out = flow.edges.filter((e) => e.from === gone && !e.back).map((e) => e.to);
    const kept = flow.edges.filter((e) => e.from !== gone && e.to !== gone);
    const joined = into.flatMap((a) => out.map((b) => ({ from: a, to: b, label: "", back: false })));
    const backs = flow.edges.filter((e) => e.back && e.to === gone).map((e) => ({ ...e, to: out[0] ?? e.to })).filter((e) => e.to !== gone);
    return { ...flow, states: flow.states.filter((s) => s.id !== gone), edges: [...kept, ...joined, ...backs] };
  }
  return flow;
}

/** A new kind of work as a flow: its steps in order, then 完成. */
export function newFlow(p: Pick<Proposal, "flow" | "title" | "steps">): CoachFlow {
  const steps = (p.steps ?? []).map(toState);
  const states: CoachState[] = [...steps, { id: "done", title: "完成", need: "", final: true, judge: "model", prevents: "", answers: null }];
  const edges = states.slice(1).map((s, i) => ({ from: (states[i] as CoachState).id, to: s.id, label: "", back: false }));
  return { name: p.flow, title: p.title ?? p.flow, states, edges };
}

/** A flow written as the project's own geml-statechart/v1 document. */
export function flowText(flow: CoachFlow): string {
  const states = Object.fromEntries(flow.states.map((s) => [s.id, s.final
    ? { title: s.title, final: true }
    : { title: s.title, description: s.need, judge: s.judge, ...(s.prevents !== "" ? { prevents: s.prevents } : {}), ...(s.answers !== null ? { answers: s.answers } : {}), ...(s.expires === true ? { expires: true } : {}), ...(s.checklist !== undefined ? { checklist: Object.fromEntries(s.checklist.map((c) => [c.id, c.title])) } : {}), ...(s.environment !== undefined ? { environment: s.environment } : {}), ...(s.background === true ? { background: true } : {}), ...(s.since !== undefined ? { since: s.since } : {}) }]));
  const transitions = flow.edges.map((e) => ({ from: e.from, to: e.to, ...(e.label !== "" ? { guard: e.label } : {}) }));
  const initial = flow.states.find((s) => !s.final)?.id ?? flow.states[0]?.id ?? "done";
  const json = JSON.stringify({ initial, states, transitions }, null, 2);
  return `=== meta\ntitle   = "${flow.title}"\nprofile = "geml-statechart/v1"\n===\n\n=== diagram {#flow format=geml-statechart caption="${flow.title}"}\n${json}\n===\n`;
}

// ---- rules --------------------------------------------------------------------------------------

/** A call a rule on watch would have held: when, and the work item the session was on. The call itself is not kept: a command line can carry a secret. */
export interface Seen { at: string; item: string }

/**
 * A rule: a tool key it holds (`Bash(npm run deploy*)`), the step of a flow that must be met first, its words, whose it
 * is, how often it held. `watch`: it is on watch and holds nothing; `would` counts the calls it would have held, and
 * `seen` says when the last of them came and during which work (SEEN_KEPT, newest first), so the person can tell a
 * right hold from a wrong one before the rule holds anything.
 */
export interface Rule { id: string; flow: string; requires: string; key: string; text: string; why: string; at: string; layer: "project" | "team"; from?: string; held?: number; watch?: boolean; would?: number; seen?: Seen[] }

const isRule = (v: unknown): v is Omit<Rule, "layer"> => isObj(v) && ["id", "flow", "requires", "key", "text", "why", "at"].every((k) => typeof v[k] === "string") && v["key"] !== ""
  && (v["held"] === undefined || typeof v["held"] === "number") && (v["from"] === undefined || typeof v["from"] === "string");

/**
 * A rule as its file's line has it, with the watch fields read safely. Only `"watch": true` puts a rule on watch:
 * anything else written there (a string, a slip of the hand) leaves a rule that holds, never a line that is dropped.
 * The count is a whole number above nothing, and what is kept of the calls is as few and as short as this module writes
 * it. The team's file is the repository's, so a rule read from it always holds: one word added there must not take a
 * hold off every teammate's machine, and what a rule counted or met on someone's machine has no place in it.
 */
function readRule(r: Omit<Rule, "layer">, layer: Rule["layer"]): Rule {
  const { watch, would, seen, ...kept } = r as Omit<Rule, "layer"> & { watch?: unknown; would?: unknown; seen?: unknown };
  if (layer === "team" || watch !== true) return { ...kept, layer };
  const count = typeof would === "number" && Number.isInteger(would) && would > 0 ? would : undefined;
  const calls = Array.isArray(seen) ? seen.filter((x): x is Seen => isObj(x) && typeof x["at"] === "string" && typeof x["item"] === "string").slice(0, SEEN_KEPT).map((x) => ({ at: clipped(x.at), item: clipped(x.item) })) : [];
  return { ...kept, layer, watch: true, ...(count !== undefined ? { would: count } : {}), ...(calls.length > 0 ? { seen: calls } : {}) };
}

export const parseRules = (text: string, layer: Rule["layer"]): Rule[] => parseLines(text, "rules", isRule).map((r) => readRule(r, layer));
export const rulesText = (list: readonly Rule[]): string => linesText("规定", "rules", list.map(({ layer: _layer, ...r }) => r));

/**
 * Whether a file's text holds the rules block whole: its opening line and, after it, the line that closes it. This
 * says whether the rules may be WRITTEN BACK: a text that is not whole (empty, cut short while another process writes
 * it, its closing line lost in a hand edit) may hold more than was read, so nothing is written over it. What a call
 * is held by is whatever parseRules reads from the text, whole or not, as it always was.
 */
export function hasRulesBlock(text: string): boolean {
  const lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => l.trim() === "=== data {#rules format=jsonl}");
  return open >= 0 && lines.some((l, i) => i > open && l.trim() === "===");
}

/** A project rule as the team's file takes it: it holds there, and what it counted on this machine stays on it. */
export function sharedRule(rule: Rule): Rule {
  const { held: _held, watch: _watch, would: _would, seen: _seen, ...kept } = rule;
  return { ...kept, layer: "team" };
}

/**
 * Whether a path is one of the files that keep rules: rules are the person's to change, not the model's. The path is
 * read as a file system would take it: either separator, doubled ones, `.` and `..` segments, letters in either case
 * (a file system that folds case opens the same file), and on Windows a drive letter before a relative path, dots and
 * blanks after a name, a `:stream` after it. A name with no folder before it (`rules.geml` from inside `.geml`) and a
 * short 8.3 name cannot be told here, and a shell command that writes the file is not read by this at all.
 */
export function isRulesFile(path: string): boolean {
  const parts: string[] = [];
  for (const raw of path.replace(/^[A-Za-z]:(?![\\/])/, "").split(/[\\/]+/)) {
    const seg = raw === "." || raw === ".." ? raw : raw.replace(/:.*$/, "").replace(/[. ]+$/, "");
    if (seg === "" || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg.toLowerCase());
  }
  const dir = parts[parts.length - 2];
  return parts[parts.length - 1] === "rules.geml" && (dir === ".geml" || dir === ".gemworks");
}

/** What a write to a file that keeps rules is refused with: rules are the person's to change. */
export const RULES_FILE_HELD = "规定只有定它的人能改：rules.geml 请你自己改。";

/** The rules a call meets: of the flow this session's work item is on (or of every flow), one of the call's keys matching, the step each requires unmet on that item. */
function rulesMet(rules: readonly Rule[], item: WorkItem | undefined, flows: readonly CoachFlow[], keys: readonly string[]): { rule: Rule; key: string; flow: CoachFlow; item: WorkItem }[] {
  if (item === undefined || item.status !== "open") return [];
  const flow = flows.find((f) => f.name === item.flow);
  if (flow === undefined) return [];
  return rules.flatMap((rule) => {
    if (rule.flow !== item.flow && rule.flow !== "*") return [];
    const key = keys.find((k) => keyMatches(rule.key, k));
    if (key === undefined || item.met.some((m) => m.step === rule.requires)) return [];
    return [{ rule, key, flow, item }];
  });
}

/**
 * Why a tool call is refused, if a rule holds it: one of its keys matches a rule of the flow this session's work item
 * is on (or of every flow), and the step the rule requires is unmet on that item. A rule on watch holds nothing.
 */
export function ruleRefusal(rules: readonly Rule[], item: WorkItem | undefined, flows: readonly CoachFlow[], keys: readonly string[]): { rule: Rule; reason: string } | undefined {
  const met = rulesMet(rules, item, flows, keys).find((x) => x.rule.watch !== true);
  if (met === undefined) return undefined;
  const step = met.flow.states.find((s) => s.id === met.rule.requires)?.title ?? met.rule.requires;
  return { rule: met.rule, reason: `规定：${met.rule.text}（「${met.item.title}」的「${step}」还没满足）` };
}

/** How many of the calls a rule on watch would have held are kept, and how much of the work item's name each carries. */
export const SEEN_KEPT = 3;
export const SEEN_WIDTH = 40;

/** Characters that draw nothing or turn the line around: control characters, the marks that change a line's direction, the ones of no width. */
const UNDRAWN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
/** A line no longer than what is kept of a call may be, by characters, with nothing undrawn in it. */
function clipped(line: string): string {
  const chars = [...line.replace(UNDRAWN, " ").replace(/\s+/g, " ").trim()];
  return chars.length > SEEN_WIDTH ? `${chars.slice(0, SEEN_WIDTH - 1).join("")}…` : chars.join("");
}

/**
 * The rules on watch a call would have been held by, each counted once more, with when it came (`at`) and the work item
 * it came during; none while a rule that holds refuses the call, since it did not run. The list is the rules as they
 * are to be written back. The call's own words are not kept.
 */
export function rulesWatched(rules: readonly Rule[], item: WorkItem | undefined, flows: readonly CoachFlow[], keys: readonly string[], at: string): { counted: Rule[]; rules: Rule[] } {
  const met = rulesMet(rules, item, flows, keys);
  if (met.length === 0 || met.some((x) => x.rule.watch !== true)) return { counted: [], rules: [...rules] };
  const counted: Rule[] = [];
  const next = rules.map((r) => {
    const hit = met.find((x) => x.rule === r);
    if (hit === undefined) return r;
    const one: Rule = { ...r, would: (r.would ?? 0) + 1, seen: [{ at: clipped(at), item: clipped(hit.item.title) }, ...(r.seen ?? [])].slice(0, SEEN_KEPT) };
    counted.push(one);
    return one;
  });
  return { counted, rules: next };
}

/** A rule on watch made to hold: what it counted while it watched goes, and it holds from the next call. */
export function holding(rule: Rule): Rule {
  const { watch: _watch, would: _would, seen: _seen, ...kept } = rule;
  return kept;
}

/**
 * What the pending-rule mark holds once a press asked for a rule: the practice's id and whether the rule is to start on
 * watch (改成规定，先观察), as one JSON text, so no id can read as another id with a mode; and that mark read back. A
 * mark that is no such text is a practice's id alone, as a build before watch wrote it.
 */
export const pendingRule = (id: string, watch: boolean): string => JSON.stringify({ id, watch });
export function pendingRuleOf(mark: string): { id: string; watch: boolean } {
  try {
    const v: unknown = JSON.parse(mark);
    if (isObj(v) && typeof v["id"] === "string" && typeof v["watch"] === "boolean") return { id: v["id"], watch: v["watch"] };
  } catch { /* an id alone */ }
  return { id: mark, watch: false };
}

/** Whether a work item stands past a step (it is met): what a rule reads. */
export const metOn = (item: WorkItem, step: string): boolean => item.met.some((m) => m.step === step);

/** The step a fact expires at once the work changes after it: met steps of the item's flow marked `expires`. */
export function expiring(item: WorkItem, flow: CoachFlow): string[] {
  return flow.states.filter((s) => s.expires === true && item.met.some((m) => m.step === s.id)).map((s) => s.id);
}

// ---- what the model is given ----------------------------------------------------------------------

/** The tool the model proposes a change to the flows with; nothing changes until the person nods on the flow tab. */
export const PROPOSE_TOOL = {
  name: "propose",
  description: "Propose a change to how the project's work goes, for the person to accept or decline on the flow tab: a step to add to a flow, when the same thing keeps being done at the same place in that kind of work and it prevents a pitfall; or a new kind of work, when several work items in a row fit none of the flows; or new words for a flow's steps, when its titles or requirements are hard to make sense of or are names gemworks has since changed. Nothing changes until the person accepts.",
  inputSchema: {
    type: "object",
    properties: {
      proposals: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["add-step", "new-flow", "rename"] },
            flow: { type: "string", description: "add-step, rename: the flow, by its name." },
            after: { type: "string", description: "add-step: the step it comes after, by id." },
            title: { type: "string", description: "add-step: the new step's title; new-flow: the kind of work's title." },
            need: { type: "string", description: "add-step: what it needs to be left, a few words." },
            judge: { type: "string", enum: ["fact", "you", "model"], description: "add-step: who judges that requirement." },
            prevents: { type: "string", description: "add-step: the pitfall it prevents." },
            name: { type: "string", description: "new-flow: a short ascii name for it." },
            steps: { type: "array", items: { type: "object", properties: { id: { type: "string", description: "rename: the step's id, which stays." }, title: { type: "string" }, need: { type: "string" }, judge: { type: "string", enum: ["fact", "you", "model"] }, prevents: { type: "string" } }, required: ["title"], additionalProperties: false }, description: "new-flow: its steps in order, as the work items that fit none actually went; rename: the steps to rename, each by its id with its new title and requirement (need), in the person's language." },
            why: { type: "string", description: "What you saw: the work items or the incidents behind it." },
          },
          required: ["kind", "why"],
          additionalProperties: false,
        },
      },
    },
    required: ["proposals"],
    additionalProperties: false,
  },
} as const;

/**
 * The step names gemworks's own flows had before it changed them, by step id, with the name each has now: a project's
 * copy of a flow made before still shows the old one, and only the person changes the project's own flow.
 */
export const RENAMED_STEPS: Readonly<Record<string, readonly { was: string; now: string }[]>> = {
  confirm: [{ was: "你确认", now: "验收" }],
  settle: [{ was: "定稿", now: "需求" }],
  mockup: [{ was: "样稿", now: "方案" }],
  critique: [{ was: "会审", now: "评论" }],
};

/** A flow's steps that still show a name gemworks has since changed, each with the name it has now. */
export function staleNames(flow: Pick<CoachFlow, "states">): { id: string; was: string; now: string }[] {
  return flow.states.flatMap((s) => (RENAMED_STEPS[s.id] ?? []).filter((r) => r.was === s.title).map((r) => ({ id: s.id, was: r.was, now: r.now })));
}

/**
 * The line beside a prompt that asks the model to draft new words for a flow still showing names gemworks has since
 * changed: the old ones with what they are now, and every step as it reads, so names a reader could not make sense of
 * are drafted too. None once a renaming of that flow was proposed, whatever the person answered, or for a flow `told`.
 */
export function renameContext(flows: readonly CoachFlow[], kept: readonly Proposal[], told: readonly string[] = []): { lines: string[]; flows: string[] } {
  const due = flows.filter((f) => !told.includes(f.name) && staleNames(f).length > 0 && !kept.some((p) => p.kind === "rename" && p.flow === f.name));
  const lines = due.map((f) => `[gemworks] The project's own flow «${f.title}» (${f.name}) still shows step names gemworks has since changed: ${staleNames(f).map((x) => `${x.id} «${x.was}» (now «${x.now}»)`).join(", ")}. Its steps: ${f.states.filter((s) => !s.final).map((s) => `${s.id} «${s.title}»${s.need !== "" ? ` (${s.need})` : ""}`).join("; ")}. Draft new words for them, these and any title or requirement a reader could not make sense of, and give them to the person with the gemworks propose tool (kind rename, each step by its id); nothing changes until they accept it on the flow tab.`);
  return { lines, flows: due.map((f) => f.name) };
}

/** The tool the model writes a rule with, only once the person pressed 改成规定 on a practice. */
export const RULE_TOOL = {
  name: "rule",
  description: "Write down the rule the person asked for when they pressed 改成规定 on a practice: the tool key it holds (as the tool dictionary writes keys, e.g. Bash(node scripts/sync-dev.mjs*)) and the step that must be met first. Only after that press; a rule then refuses matching calls while the step is unmet.",
  inputSchema: {
    type: "object",
    properties: {
      practice: { type: "string", description: "The practice's id, as the request named it." },
      key: { type: "string", description: "The tool key the rule holds, a pattern with * as the dictionary writes it." },
      requires: { type: "string", description: "The step of the practice's flow that must be met first, by id." },
      text: { type: "string", description: "The rule in a few words, in the person's language." },
    },
    required: ["practice", "key", "requires", "text"],
    additionalProperties: false,
  },
} as const;

/** What the model is told once about proposals. */
export const GROWTH_PROMPT = "Gemworks: the flows grow from what happens here. When the same thing keeps being done at the same place in a kind of work, or several work items in a row fit none of the flows, propose it with the gemworks `propose` tool; the person accepts or declines on the flow tab.";

/** What is said for the person when they press 改成规定: the model writes the rule with the rule tool. `watch`: the rule starts on watch. */
export function ruleAsk(practice: { id: string; flow: string; step: string; text: string }, flowTitle: string, stepTitle: string, watch = false): string {
  return `把做法「${practice.text}」改成规定${watch ? "，先观察不拦" : ""}（${flowTitle} · ${stepTitle}，id ${practice.id}）：用 gemworks 的 rule 工具写下它要拦的命令（工具键）和必须先满足的那一步。`;
}

/** A work item with the facts that expire taken back: the work changed after them, so they are to be met again. */
export function expireEvent(item: WorkItem, steps: readonly string[], needs: string, at: string, turn: number): Extract<import("./session-log.js").SessionEvent, { t: "item" }> {
  const met = item.met.filter((m) => !steps.includes(m.step));
  return { t: "item", turn, at, id: item.id, flow: item.flow, title: item.title, state: item.state, needs, goal: item.goal, status: item.status, met, ...(item.next !== "" ? { next: item.next } : {}) };
}

// ---- sharing, references ------------------------------------------------------------------------

/**
 * A flow exported as one GEML document: its route (the flow), its practices with where each came from, its rules —
 * the flow tab's manual for it. The person's own layer stays home, and so does what a rule counted here.
 */
export function exportText(flow: CoachFlow, practices: readonly import("./practices.js").Practice[], rules: readonly Rule[]): string {
  const mine = practices.filter((p) => p.flow === flow.name && p.deleted !== true && p.layer !== "personal").map(({ layer: _layer, session: _session, turn: _turn, ...p }) => p);
  const held = rules.filter((r) => r.flow === flow.name).map(({ layer: _layer, held: _held, would: _would, seen: _seen, ...r }) => r);
  return `${flowText(flow)}\n=== data {#practices format=jsonl}\n${mine.map((p) => `${JSON.stringify(p)}\n`).join("")}===\n\n=== data {#rules format=jsonl}\n${held.map((r) => `${JSON.stringify(r)}\n`).join("")}===\n`;
}

/** The name an exported flow goes by: its file's name without .geml, ascii; else the flow's own. */
export function referenceName(file: string, fallback: string): string {
  const base = file.replace(/^.*[\\/]/, "").replace(/\.geml$/i, "").replace(/^flow-/, "");
  return /^[A-Za-z0-9._-]+$/.test(base) ? base : fallback;
}

/**
 * What a reference offers the project's flow: each step it has that the flow lacks, as a proposal to take it back
 * (after the step before it in the reference, when the flow has that one); a reference of a kind of work the project
 * does not have, as a new kind of work. One proposed or answered before is not offered again.
 */
export function referenceProposals(ref: CoachFlow, refName: string, flows: readonly CoachFlow[], kept: readonly Proposal[], at: string, newId: (n: number) => string): Proposal[] {
  const out: Proposal[] = [];
  const mine = flows.find((f) => f.name === ref.name);
  const steps = ref.states.filter((s) => !s.final);
  const asStep = (s: CoachState): ProposedStep => ({ id: s.id, title: s.title, need: s.need, judge: s.judge, prevents: s.prevents });
  if (mine === undefined) {
    if (!kept.some((p) => p.kind === "new-flow" && p.flow === ref.name)) out.push({ id: newId(0), kind: "new-flow", flow: ref.name, title: ref.title, steps: steps.map(asStep), why: `参考「${refName}」`, at, by: "reference", status: "open", ref: refName });
    return out;
  }
  steps.forEach((s, i) => {
    if (mine.states.some((x) => x.id === s.id)) return;
    const before = [...steps.slice(0, i)].reverse().find((x) => mine.states.some((y) => y.id === x.id && !y.final));
    const after = before?.id ?? mine.states.find((x) => !x.final)?.id;
    if (after === undefined) return;
    if (kept.some((p) => p.kind === "add-step" && p.flow === mine.name && p.step?.id === s.id)) return;
    out.push({ id: newId(out.length), kind: "add-step", flow: mine.name, after, step: asStep(s), why: `参考「${refName}」里有`, at, by: "reference", status: "open", ref: refName });
  });
  return out;
}

/** The propose tool on a host with no board buttons: the person answers a proposal in the conversation. */
export const PROPOSE_TOOL_ON_BOARD = {
  ...PROPOSE_TOOL,
  description: PROPOSE_TOOL.description.replace("for the person to accept or decline on the flow tab", "for the person to accept or decline in the conversation (the Gemworks board lists it)"),
} as const;

/** The tool the model carries out the person's answer to a proposal with, on a host with no board buttons. */
export const ANSWER_TOOL = {
  name: "answer",
  description: "Carry out the person's answer to a proposal the Gemworks board lists (a step to add or take out, a new kind of work): yes adds it to the project's flows, no declines it so it is not proposed again. Only with the person's own words, this turn, in said; never on your own judgement.",
  inputSchema: {
    type: "object",
    properties: {
      proposal: { type: "string", description: "The proposal, by its id as the board lists it." },
      yes: { type: "boolean", description: "true to accept it, false to decline it." },
      said: { type: "string", description: "The person's own words, this turn, that answer it, e.g. 「加上写规范」." },
    },
    required: ["proposal", "yes", "said"],
    additionalProperties: false,
  },
} as const;

/** What the model is told once about the flows growing, on a host with no board buttons. */
export const GROWTH_PROMPT_ON_BOARD = "Gemworks: the flows grow from what happens here. When the same thing keeps being done at the same place in a kind of work, or several work items in a row fit none of the flows, propose it with the gemworks `propose` tool. The person answers a proposal in the conversation: when they say to add it or not, carry it out with the gemworks `answer` tool, their words in `said`.";
