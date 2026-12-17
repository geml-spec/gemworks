// The project's shared session record: every session working on a project —
// Claude Code, Codex, Gemini CLI, DeepSeek Harness, on whichever branch or
// worktree — keeps one log in the main working tree's `.geml/sessions/`, which
// no branch tracks. Each log is a GEML document whose `=== data {#events
// format=jsonl}` block holds one JSON event a line, written by its own session
// alone and read by all of them (an earlier log, plain JSON lines in a .jsonl
// file, still reads): what was asked, what was answered,
// the conclusions and decisions the model recorded, the files and commits the
// session made. Pure: the hosts read and write the files.

/** The directory under the project's shared `.geml/` that holds the logs, and the ignore file that keeps them out of git. */
export const SESSIONS_DIR = "sessions";
export const SESSIONS_GITIGNORE = "*\n";

export type SessionEvent =
  /** `backfilled`: read from the host's own transcript after the fact (transcript.ts), not recorded as it happened; `scheduled`: a scheduled task's session, by name. */
  | { t: "session"; id: string; host: string; at: string; branch?: string; checkout?: string; backfilled?: boolean; scheduled?: string }
  /** `uuid`: the prompt's row in the host's transcript, where known; `kind`: whose the prompt was when not the person's. */
  | { t: "prompt"; turn: number; at: string; text: string; uuid?: string; backfilled?: boolean; kind?: "scheduled" | "peer" }
  | { t: "answer"; turn: number; at: string; text: string }
  /**
   * A decision, and whose it is (`by`, DecidedBy): the person's words for it (`said`), or their press (`pressed`). An
   * event written before `by` was reads as the person's press when its text is one of the session's prompts — a press
   * says its words as the prompt and records them as the decision — and as the model's otherwise. `item`: the work
   * item it was made on, where the note said (core/brief.ts gathers an item's decisions by it).
   */
  | { t: "decision"; turn: number; at: string; text: string; by?: DecidedBy; said?: string; pressed?: boolean; item?: string }
  | { t: "file"; turn: number; at: string; path: string; branch?: string }
  | { t: "commit"; turn: number; at: string; sha: string; subject: string; branch?: string }
  /**
   * A work item the turn was about, as the model reported it (the work tool) or a press set it: which flow, the steps whose
   * leave requirement is met (`met`; an event written before steps were met names only `state`), the step it stands at,
   * what it still needs, what comes next and what it should be at the end. The newest event of an id, in any session, is
   * the item as it stands. `parent` and `finding`: an item made from a finding of another's critique, the person taking
   * it (core/critique.ts triageEvents) — the item and the finding's id in its critique. `unreviewed`: its critique came
   * due while the background critique was switched off, so it was not critiqued. `answered`: the items of its steps'
   * checklists answered so far (Answered); an event that names none leaves the earlier ones standing. `accepted`: its
   * acceptance lines with the evidence of each (Accepted), kept the same way.
   */
  | { t: "item"; turn: number; at: string; id: string; flow: string; title: string; state: string; needs: string; goal: string; status: ItemStatus; met?: MetStep[]; next?: string; parent?: string; finding?: string; unreviewed?: boolean; answered?: Answered[]; accepted?: Accepted[]; owes?: string[] }
  /**
   * A question the turn ends with, as the model registered it (the ask tool) on a host with no status band: what the
   * GEML board lists under 等你 until the session's next prompt, which answers it or leaves it for the model to ask again.
   */
  | { t: "ask"; turn: number; at: string; question: string; options: string[]; recommended?: string; item?: string }
  /**
   * A work item's critique handed back (the findings tool, core/critique.ts): the findings its lenses raised, merged and
   * checked. The newest of an item, in any session, is its critique as it stands. `size`: how big the model measured the
   * item's results, which set how many lenses ran.
   */
  | { t: "findings"; turn: number; at: string; item: string; findings: FindingRecord[]; size?: CritiqueSize }
  /**
   * The person's word on findings of a work item's critique (core/critique.ts): each taken (a work item made of it,
   * `child`), declined, or left for later (a work item put aside). `critique`: the findings event's time, so a later
   * critique of the item starts untriaged.
   */
  | { t: "triage"; turn: number; at: string; item: string; critique: string; picks: TriagePick[] }
  /**
   * What one of a work item's critique subagents cost when its run ended (core/critique.ts spendOf): its tokens weighed
   * by price, cache reads a tenth. A project's critiques stop for the day once its spend reaches the daily limit.
   */
  | { t: "spend"; turn: number; at: string; item: string; agent: string; tokens: number };

/** How big a critique's work item is, as the model measured it: small, medium, large (docs/critique.zh.md §3.4). */
export type CritiqueSize = "small" | "medium" | "large";

/** How the person took a finding: taken, declined, later, or already fixed; the work item made of it when one was. */
export type Verdict = "take" | "decline" | "later" | "fixed";
export interface TriagePick { finding: string; verdict: Verdict; child?: string }

const isPick = (v: unknown): v is TriagePick => {
  if (typeof v !== "object" || v === null) return false;
  const p = v as Record<string, unknown>;
  return typeof p["finding"] === "string" && (p["verdict"] === "take" || p["verdict"] === "decline" || p["verdict"] === "later" || p["verdict"] === "fixed") && (p["child"] === undefined || typeof p["child"] === "string");
};

/** A finding as the record keeps it (core/critique.ts Finding). */
export interface FindingRecord { id: string; severity: "must" | "should" | "taste"; title: string; why: string; where?: string; fix?: string; lenses: string[] }

const isFinding = (v: unknown): v is FindingRecord => {
  if (typeof v !== "object" || v === null) return false;
  const f = v as Record<string, unknown>;
  return typeof f["id"] === "string" && (f["severity"] === "must" || f["severity"] === "should" || f["severity"] === "taste") && typeof f["title"] === "string" && typeof f["why"] === "string"
    && (f["where"] === undefined || typeof f["where"] === "string") && (f["fix"] === undefined || typeof f["fix"] === "string") && Array.isArray(f["lenses"]) && f["lenses"].every((l) => typeof l === "string");
};

/**
 * Whose a decision is: `person` — their press, or their own words (`said`) found in a prompt they typed in the session
 * that recorded it; `model` — a model's note with no such words. Only the person's are passed on as theirs.
 */
export type DecidedBy = "person" | "model";

/** Where a work item stands: on its way, put aside by the person, finished, or given up. */
export type ItemStatus = "open" | "held" | "done" | "dropped";

/**
 * A step whose leave requirement is met: when, in which turn, and how — a step the person judges by their words or
 * their press (`said` then holds the button's words); a fact step by what proves it as the model gave it
 * (`evidence`), and the run this session saw that matches it (`seen`). `heard`: whether the words the model gave for a
 * step the person judges were found in the person's prompts (left out where they were never checked).
 */
export interface MetStep { step: string; at: string; turn: number; said?: string; pressed?: boolean; heard?: boolean; evidence?: string; seen?: SeenRun }

/**
 * One item of a step's checklist answered on a work item (core/work.ts CoachState.checklist): which step's, which item
 * of it, the answer, and the person's own words for it (`said`) with whether they were found in their prompts
 * (`heard`; left out where they were never checked). Kept on the item itself, not on the step met: a way back takes
 * the step met away and leaves what was answered.
 */
export interface Answered { step: string; item: string; answer: string; at: string; turn: number; said?: string; heard?: boolean }

const isAnswered = (v: unknown): v is Answered => {
  if (typeof v !== "object" || v === null) return false;
  const a = v as Record<string, unknown>;
  return ["step", "item", "answer", "at"].every((k) => typeof a[k] === "string") && typeof a["turn"] === "number"
    && (a["said"] === undefined || typeof a["said"] === "string") && (a["heard"] === undefined || typeof a["heard"] === "boolean");
};

/** Where a check ran, from the weakest to the strongest: unit tests, against stubs, the real thing locally, production. */
export const ENVIRONMENTS = ["unit", "stub", "local", "production"] as const;
export type Environment = (typeof ENVIRONMENTS)[number];
/** The four in the person's words, as keys of the text table. */
export const ENVIRONMENT_WORDS: Readonly<Record<string, string>> = { unit: "单元测试", stub: "桩", local: "本地真实", production: "线上" };
/** Whether `a` is weaker than `b`. */
export const weaker = (a: Environment, b: Environment): boolean => ENVIRONMENTS.indexOf(a) < ENVIRONMENTS.indexOf(b);

/**
 * One acceptance line of a work item and what proves it: the line in the model's words (what it is kept under), the
 * evidence as the model gave it ("" while there is none), the environment the model says the check ran in (never
 * checked: gemworks cannot tell a stub from the real thing), and the run this session saw that the evidence names.
 */
export interface Accepted { line: string; evidence: string; at: string; turn: number; environment?: Environment; seen?: SeenRun }

const isAccepted = (v: unknown): v is Accepted => {
  if (typeof v !== "object" || v === null) return false;
  const a = v as Record<string, unknown>;
  return ["line", "evidence", "at"].every((k) => typeof a[k] === "string") && typeof a["turn"] === "number"
    && (a["environment"] === undefined || ENVIRONMENTS.some((e) => e === a["environment"])) && (a["seen"] === undefined || isSeenRun(a["seen"]));
};

/** Two lists of acceptance lines as one, in the order first reported: the newest report of each line. */
export function mergeAccepted(a: readonly Accepted[] | undefined, b: readonly Accepted[] | undefined): Accepted[] {
  const by = new Map<string, Accepted>();
  for (const x of [...(a ?? []), ...(b ?? [])]) {
    const was = by.get(x.line);
    if (was === undefined || was.at <= x.at) by.set(x.line, x);
  }
  return [...by.values()];
}

/**
 * Two lists of answers as one: the newest answer of each item of each step. An event that names none (a press, a hold,
 * one an earlier version wrote) takes nothing back: what was answered before it still holds.
 */
export function mergeAnswered(a: readonly Answered[] | undefined, b: readonly Answered[] | undefined): Answered[] {
  const by = new Map<string, Answered>();
  for (const x of [...(a ?? []), ...(b ?? [])]) {
    const key = `${x.step}\n${x.item}`;
    const was = by.get(key);
    if (was === undefined || was.at <= x.at) by.set(key, x);
  }
  return [...by.values()];
}

/** A command this session ran and how it ended: what a fact step's evidence is checked against. */
export interface SeenRun { command: string; exit: number; at: string }

const isSeenRun = (v: unknown): v is SeenRun => {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  return typeof r["command"] === "string" && typeof r["exit"] === "number" && typeof r["at"] === "string";
};

const isMetStep = (v: unknown): v is MetStep => {
  if (typeof v !== "object" || v === null) return false;
  const m = v as Record<string, unknown>;
  const text = (k: string): boolean => m[k] === undefined || typeof m[k] === "string";
  return typeof m["step"] === "string" && typeof m["at"] === "string" && typeof m["turn"] === "number"
    && text("said") && (m["pressed"] === undefined || typeof m["pressed"] === "boolean") && (m["heard"] === undefined || typeof m["heard"] === "boolean") && text("evidence") && (m["seen"] === undefined || isSeenRun(m["seen"]));
};

const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, "-");

/** The hosts' names for people, by the host a log records; one table for every host and every page. */
const HOST_NAMES: Readonly<Record<string, string>> = {
  "claude-code": "Claude", codex: "Codex", antigravity: "Antigravity", cursor: "Cursor", qwen: "Qwen", opencode: "OpenCode",
  devin: "Devin", trae: "TRAE", kiro: "Kiro", gemini: "Gemini", dsh: "DeepSeek", pi: "pi",
};

/** A host's name for people: the session tab, the decisions beside a prompt, the board page, an export; a host it does not know, as recorded. */
export function hostName(host: string): string {
  return Object.prototype.hasOwnProperty.call(HOST_NAMES, host) ? (HOST_NAMES[host] as string) : host;
}

/** A log's file name: the host and the session's id, neither able to leave the directory. */
export function logName(host: string, id: string): string {
  return `${safe(host)}-${safe(id)}.geml`;
}

/** The name an earlier log had (plain JSON lines): read, and carried into the GEML one when the session writes next. */
export function legacyLogName(host: string, id: string): string {
  return `${safe(host)}-${safe(id)}.jsonl`;
}

/** Whether a directory entry is a log: a GEML one, or an earlier .jsonl one with no GEML one beside it. */
export function isLogName(name: string, names: readonly string[]): boolean {
  if (name.endsWith(".geml")) return true;
  return name.endsWith(".jsonl") && !names.includes(`${name.slice(0, -".jsonl".length)}.geml`);
}

/** The fence that opens a log's events. */
const EVENTS_OPEN = "=== data {#events format=jsonl}";

function isEvent(v: unknown): v is SessionEvent {
  if (typeof v !== "object" || v === null) return false;
  const e = v as Record<string, unknown>;
  if (typeof e["at"] !== "string") return false;
  switch (e["t"]) {
    case "session": return typeof e["id"] === "string" && typeof e["host"] === "string";
    case "prompt": case "answer": return typeof e["turn"] === "number" && typeof e["text"] === "string";
    case "decision": return typeof e["turn"] === "number" && typeof e["text"] === "string"
      && (e["by"] === undefined || e["by"] === "person" || e["by"] === "model") && (e["said"] === undefined || typeof e["said"] === "string")
      && (e["pressed"] === undefined || typeof e["pressed"] === "boolean") && (e["item"] === undefined || typeof e["item"] === "string");
    case "file": return typeof e["turn"] === "number" && typeof e["path"] === "string";
    case "commit": return typeof e["turn"] === "number" && typeof e["sha"] === "string" && typeof e["subject"] === "string";
    case "ask": return typeof e["turn"] === "number" && typeof e["question"] === "string" && Array.isArray(e["options"]) && e["options"].every((o) => typeof o === "string")
      && (e["recommended"] === undefined || typeof e["recommended"] === "string") && (e["item"] === undefined || typeof e["item"] === "string");
    case "item": return typeof e["turn"] === "number" && ["id", "flow", "title", "state", "needs", "goal"].every((k) => typeof e[k] === "string")
      && (e["status"] === "open" || e["status"] === "held" || e["status"] === "done" || e["status"] === "dropped")
      && (e["met"] === undefined || (Array.isArray(e["met"]) && e["met"].every(isMetStep))) && (e["next"] === undefined || typeof e["next"] === "string")
      && (e["parent"] === undefined || typeof e["parent"] === "string") && (e["finding"] === undefined || typeof e["finding"] === "string")
      && (e["unreviewed"] === undefined || typeof e["unreviewed"] === "boolean")
      && (e["answered"] === undefined || (Array.isArray(e["answered"]) && e["answered"].every(isAnswered)))
      && (e["accepted"] === undefined || (Array.isArray(e["accepted"]) && e["accepted"].every(isAccepted)))
      && (e["owes"] === undefined || (Array.isArray(e["owes"]) && e["owes"].every((x) => typeof x === "string")));
    case "findings": return typeof e["turn"] === "number" && typeof e["item"] === "string" && Array.isArray(e["findings"]) && e["findings"].every(isFinding)
      && (e["size"] === undefined || e["size"] === "small" || e["size"] === "medium" || e["size"] === "large");
    case "triage": return typeof e["turn"] === "number" && typeof e["item"] === "string" && typeof e["critique"] === "string" && Array.isArray(e["picks"]) && e["picks"].every(isPick);
    case "spend": return typeof e["turn"] === "number" && typeof e["item"] === "string" && typeof e["agent"] === "string" && typeof e["tokens"] === "number" && Number.isFinite(e["tokens"]);
    default: return false;
  }
}

/** The events of a log (its events block, or every line of an earlier log); a line that is no event (one cut short while its session wrote it) is left out. */
export function parseLog(text: string): SessionEvent[] {
  const out: SessionEvent[] = [];
  let lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => l.trim() === EVENTS_OPEN);
  if (open >= 0) {
    const close = lines.findIndex((l, i) => i > open && l.trim() === "===");
    lines = lines.slice(open + 1, close < 0 ? undefined : close);
  }
  for (const line of lines) {
    if (line.trim() === "") continue;
    try {
      const v: unknown = JSON.parse(line);
      if (isEvent(v)) out.push(v);
    } catch { /* not an event */ }
  }
  return out;
}

/** A log document holding `events`, one JSON event a line in its events block. */
export function formatLog(events: readonly SessionEvent[]): string {
  return `${EVENTS_OPEN}\n${events.map((e) => `${JSON.stringify(e)}\n`).join("")}===\n`;
}

/** The log with `events` added at the end of its events (an earlier log comes out as a GEML one). */
export function appendEvents(text: string, events: readonly SessionEvent[]): string {
  return formatLog([...parseLog(text), ...events]);
}

/** The turn the next prompt opens: one past the last one the log holds. */
export function nextTurn(events: readonly SessionEvent[]): number {
  return events.reduce((n, e) => ("turn" in e && e.turn >= n ? e.turn + 1 : n), 1);
}

/** The turn now under way: the last prompt's. */
export function currentTurn(events: readonly SessionEvent[]): number {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i] as SessionEvent;
    if (e.t === "prompt") return e.turn;
  }
  return 0;
}

/**
 * A prompt the person pressed (an option the plugin said into the conversation as theirs), as it entered: the next turn,
 * and the decisions the press made, theirs, under it. Words already the last prompt, seconds before (the same prompt
 * recorded by its hook as well), add only the decisions.
 */
export function pressedPrompt(events: readonly SessionEvent[], text: string, at: string, decisions: readonly string[] = [], uuid?: string): SessionEvent[] {
  let last: Extract<SessionEvent, { t: "prompt" }> | undefined;
  for (let i = events.length - 1; i >= 0 && last === undefined; i--) {
    const e = events[i] as SessionEvent;
    if (e.t === "prompt") last = e;
  }
  const again = last !== undefined && last.text === text && Math.abs(Date.parse(last.at) - Date.parse(at)) < SAME_PROMPT_MS;
  const turn = again && last !== undefined ? last.turn : nextTurn(events);
  const prompt: SessionEvent[] = again ? [] : [{ t: "prompt", turn, at, text, ...(uuid !== undefined ? { uuid } : {}) }];
  return [...prompt, ...decisions.map((d): SessionEvent => ({ t: "decision", turn, at, text: d, by: "person", pressed: true }))];
}

/** `gist`: the answer's first sentence, kept by a reader that lets the answer itself go. */
/** A work item a turn moved: the steps it met in that turn (with their words or press), where the item then stood, and when. */
export interface TurnMove { id: string; title: string; flow: string; state: string; met: MetStep[]; status: ItemStatus; at: string }

/** `byPerson`: of `decisions`, the ones that are the person's own (DecidedBy); the rest a model recorded. */
export interface SessionTurn { turn: number; at: string; prompt: string; answer?: string; gist?: string; decisions: string[]; byPerson?: string[]; uuid?: string; backfilled?: boolean; kind?: "scheduled" | "peer"; moved?: TurnMove[] }

/** A decision as a session's record holds it: when, in which turn, and whose (DecidedBy). */
export interface Decision { turn: number; at: string; text: string; by: DecidedBy; said?: string; pressed?: boolean; item?: string }

/** One session as the record holds it: who, where, when, and what it asked, decided and made. */
export interface SessionSummary {
  id: string;
  host: string;
  branch?: string;
  checkout?: string;
  /** Read from the host's transcript after the fact; `scheduled` names the task whose session it was. */
  backfilled?: boolean;
  scheduled?: string;
  started: string;
  last: string;
  turns: SessionTurn[];
  decisions: Decision[];
  files: { path: string; at: string; branch?: string }[];
  commits: { sha: string; subject: string; at: string; branch?: string }[];
  /** The work items it reported, the newest event of each. */
  items?: Extract<SessionEvent, { t: "item" }>[];
  /** The questions its last turn ended with (the ask tool, on a host with no status band); gone at its next prompt. */
  asks?: Extract<SessionEvent, { t: "ask" }>[];
  /** The critiques it handed back, the newest of each item. */
  findings?: Extract<SessionEvent, { t: "findings" }>[];
  /** The person's word on critiques' findings, every one in order. */
  triages?: Extract<SessionEvent, { t: "triage" }>[];
  /** What its critique subagents cost, one event a subagent's run. */
  spends?: Extract<SessionEvent, { t: "spend" }>[];
}

/** A log read as one session; undefined for a log with no session line. */
export function summarize(events: readonly SessionEvent[]): SessionSummary | undefined {
  const head = events.find((e): e is Extract<SessionEvent, { t: "session" }> => e.t === "session");
  if (head === undefined) return undefined;
  const s: SessionSummary = {
    id: head.id, host: head.host, ...(head.branch !== undefined ? { branch: head.branch } : {}), ...(head.checkout !== undefined ? { checkout: head.checkout } : {}),
    ...(head.backfilled === true ? { backfilled: true } : {}), ...(head.scheduled !== undefined ? { scheduled: head.scheduled } : {}),
    started: head.at, last: head.at, turns: [], decisions: [], files: [], commits: [],
  };
  const turn = (n: number, at: string): SessionTurn => {
    let found = s.turns.find((x) => x.turn === n);
    if (found === undefined) { found = { turn: n, at, prompt: "", decisions: [] }; s.turns.push(found); }
    return found;
  };
  /** The decisions whose events do not say whose they are: written before `by` was. */
  const unsaid = new Set<number>();
  for (const e of events) {
    if (e.at > s.last) s.last = e.at;
    switch (e.t) {
      case "session": break;
      case "prompt": {
        // A new prompt answers the questions the last turn ended with, or leaves them for the model to ask again.
        delete s.asks;
        const tn = turn(e.turn, e.at);
        tn.prompt = e.text;
        if (e.uuid !== undefined) tn.uuid = e.uuid;
        if (e.backfilled === true) tn.backfilled = true;
        if (e.kind !== undefined) tn.kind = e.kind;
        break;
      }
      case "answer": turn(e.turn, e.at).answer = e.text; break;
      case "decision": {
        turn(e.turn, e.at).decisions.push(e.text);
        // Whose it is when the event does not say: settled below, once every prompt of the session is read.
        s.decisions.push({ turn: e.turn, at: e.at, text: e.text, by: e.by ?? "model", ...(e.said !== undefined ? { said: e.said } : {}), ...(e.pressed === true ? { pressed: true } : {}), ...(e.item !== undefined ? { item: e.item } : {}) });
        if (e.by === undefined) unsaid.add(s.decisions.length - 1);
        break;
      }
      case "file": if (!s.files.some((f) => f.path === e.path)) s.files.push({ path: e.path, at: e.at, ...(e.branch !== undefined ? { branch: e.branch } : {}) }); break;
      case "commit": if (!s.commits.some((c) => c.sha === e.sha)) s.commits.push({ sha: e.sha, subject: e.subject, at: e.at, ...(e.branch !== undefined ? { branch: e.branch } : {}) }); break;
      case "ask": s.asks = [...(s.asks ?? []).filter((q) => q.question !== e.question), e]; break;
      case "item": {
        const before = (s.items ?? []).find((x) => x.id === e.id);
        const answered = mergeAnswered(before?.answered, e.answered), accepted = mergeAccepted(before?.accepted, e.accepted);
        // The steps the person sent it back to (owes): an event that names none leaves them standing. So does the item it
        // is a part of, and the finding it was made of: a later report or press names neither.
        const owes = e.owes ?? before?.owes;
        const parent = e.parent ?? before?.parent, finding = e.parent !== undefined ? e.finding : e.finding ?? before?.finding;
        s.items = [...(s.items ?? []).filter((x) => x.id !== e.id), { ...e, ...(answered.length > 0 ? { answered } : {}), ...(accepted.length > 0 ? { accepted } : {}), ...(owes !== undefined ? { owes } : {}), ...(parent !== undefined ? { parent } : {}), ...(finding !== undefined ? { finding } : {}) }];
        // The turn that moved it: the steps met in that turn, its latest event of the turn standing for it.
        const tn = turn(e.turn, e.at);
        const move: TurnMove = { id: e.id, title: e.title, flow: e.flow, state: e.state, met: (e.met ?? []).filter((m) => m.turn === e.turn), status: e.status, at: e.at };
        tn.moved = [...(tn.moved ?? []).filter((x) => x.id !== e.id), move];
        break;
      }
      case "findings": s.findings = [...(s.findings ?? []).filter((x) => x.item !== e.item), e]; break;
      case "triage": s.triages = [...(s.triages ?? []), e]; break;
      case "spend": s.spends = [...(s.spends ?? []), e]; break;
    }
  }
  // An earlier decision is the person's press when its words are one of their prompts; a model's note otherwise.
  if (unsaid.size > 0) {
    const prompts = new Set(personPrompts(events).map((p) => p.trim()));
    for (const n of unsaid) {
      const d = s.decisions[n] as Decision;
      if (prompts.has(d.text.trim())) { d.by = "person"; d.pressed = true; }
    }
  }
  for (const d of s.decisions) {
    if (d.by !== "person") continue;
    const tn = turn(d.turn, d.at);
    tn.byPerson = [...(tn.byPerson ?? []), d.text];
  }
  s.turns.sort((a, b) => a.turn - b.turn);
  return s;
}

/** The prompts the person gave in a session: the ones they typed or pressed, not a scheduled task's or another session's. */
export function personPrompts(events: readonly SessionEvent[]): string[] {
  return events.flatMap((e) => (e.t === "prompt" && e.kind === undefined ? [e.text] : []));
}

/** Words as they are compared with a prompt: full-width forms folded, quotes left out, spaces collapsed, ASCII case ignored. */
const loose = (s: string): string => s.normalize("NFKC").replace(/[「」『』“”‘’"'`]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Whether `said` is the person's own words: found in one of the prompts they gave. */
export function saidByPerson(said: string, prompts: readonly string[]): boolean {
  const words = loose(said);
  return words !== "" && prompts.some((p) => loose(p).includes(words));
}

/** A note read: the decisions to record and whose each is, the lines left out as status, and the choices recorded as the model's because the person's words were not found. */
export interface NoteRead { decided: { text: string; by: DecidedBy; said?: string }[]; status: string[]; unfound: string[]; item?: string }

/** A note's decisions as this session's events, under the turn under way; each on the work item the note named, if it named one. */
export function noteEvents(note: NoteRead, turn: number, at: string): SessionEvent[] {
  return note.decided.map((d): SessionEvent => ({ t: "decision", turn, at, text: d.text, by: d.by, ...(d.said !== undefined ? { said: d.said } : {}), ...(note.item !== undefined ? { item: note.item } : {}) }));
}

/**
 * The note tool's arguments read against the person's prompts in this session: `decisions` are the model's, `theirs`
 * the person's when their words (`said`) are found in one of those prompts, the model's otherwise. A line that records
 * status rather than a decision is left out.
 */
export function readNote(args: unknown, prompts: readonly string[]): NoteRead {
  const a = typeof args === "object" && args !== null && !Array.isArray(args) ? (args as Record<string, unknown>) : {};
  const item = typeof a["item"] === "string" ? a["item"].trim().replace(/^#/, "") : "";
  const out: NoteRead = { decided: [], status: [], unfound: [], ...(item !== "" ? { item } : {}) };
  const take = (text: string, by: DecidedBy, said?: string): void => {
    if (isStatusLine(text)) { out.status.push(text); return; }
    out.decided.push({ text, by, ...(said !== undefined ? { said } : {}) });
  };
  for (const x of Array.isArray(a["decisions"]) ? a["decisions"] : []) {
    if (typeof x === "string" && x.trim() !== "") take(x.trim(), "model");
  }
  for (const x of Array.isArray(a["theirs"]) ? a["theirs"] : []) {
    if (typeof x !== "object" || x === null) continue;
    const r = x as Record<string, unknown>;
    const text = typeof r["text"] === "string" ? r["text"].trim() : "";
    const said = typeof r["said"] === "string" ? r["said"].trim() : "";
    if (text === "") continue;
    if (said !== "" && saidByPerson(said, prompts)) take(text, "person", said);
    else {
      const before = out.decided.length;
      take(text, "model");
      if (out.decided.length > before) out.unfound.push(text);
    }
  }
  return out;
}

/** What the note tool answers, on every host alike. */
export function noteReply(r: NoteRead): string {
  const leftOut = r.status.length === 0 ? "" : ` ${r.status.length} left out as status, which git, the board and the journal hold: ${r.status.map((x) => `"${x.slice(0, 60)}"`).join(", ")}.`;
  const n = r.decided.length;
  if (n === 0) return `Nothing recorded:${leftOut} \`decisions\` is a list of short sentences, \`theirs\` the person's choices, each with their own words in \`said\`.`;
  const unfound = r.unfound.length === 0 ? "" : ` ${r.unfound.length} recorded as yours, not the person's: their words were not found in a prompt they gave in this session (${r.unfound.map((x) => `"${x.slice(0, 60)}"`).join(", ")}).`;
  return `Recorded ${n} decision${n === 1 ? "" : "s"}; the project's other sessions will see ${n === 1 ? "it" : "them"}.${unfound}${leftOut}`;
}

/** How close in time two prompts with the same words are one prompt recorded twice (live, and read back from the transcript): the same moment, seconds apart; a person repeats a sentence minutes apart. */
export const SAME_PROMPT_MS = 30_000;

/**
 * A session's events with turns read from its transcript put before the ones
 * it recorded live: the earlier turns, numbered from 1, go after the session
 * line, and every turn recorded live moves up by as many. An earlier turn
 * whose prompt is already there (the same words within five minutes) is left
 * out, so reading the transcript again adds nothing.
 */
export function withEarlierTurns(events: readonly SessionEvent[], earlier: readonly SessionEvent[]): SessionEvent[] {
  const prompts = events.filter((e): e is Extract<SessionEvent, { t: "prompt" }> => e.t === "prompt");
  const there = (p: Extract<SessionEvent, { t: "prompt" }>): boolean =>
    prompts.some((x) => x.text === p.text && Math.abs(Date.parse(x.at) - Date.parse(p.at)) < SAME_PROMPT_MS);
  const renumbered = new Map<number, number>();
  for (const e of earlier) if (e.t === "prompt" && !there(e)) renumbered.set(e.turn, renumbered.size + 1);
  const k = renumbered.size;
  if (k === 0) return [...events];
  const kept = earlier.flatMap((e): SessionEvent[] => ("turn" in e && renumbered.has(e.turn) ? [{ ...e, turn: renumbered.get(e.turn) as number }] : []));
  const shifted = events.map((e): SessionEvent => ("turn" in e ? { ...e, turn: e.turn + k } : e));
  const head = shifted.findIndex((e) => e.t === "session");
  return head < 0 ? [...kept, ...shifted] : [...shifted.slice(0, head + 1), ...kept, ...shifted.slice(head + 1)];
}

/** Another session's decision, whose it is (DecidedBy) and how the person gave it: their words (`said`) or their press. */
export interface SharedDecision { text: string; at: string; session: string; host: string; branch?: string; by: DecidedBy; said?: string; pressed?: boolean }

/** The other sessions' decisions recorded after `since` (all of them when null), oldest first, at most `limit` (the newest kept). */
export function decisionsSince(sessions: readonly SessionSummary[], ownId: string, since: string | null, limit = 12): SharedDecision[] {
  const out: SharedDecision[] = [];
  for (const s of sessions) {
    if (s.id === ownId) continue;
    for (const d of s.decisions) {
      if (since !== null && d.at <= since) continue;
      out.push({
        text: d.text, at: d.at, session: s.id, host: s.host, ...(s.branch !== undefined ? { branch: s.branch } : {}),
        by: d.by === "person" ? "person" : "model", ...(d.said !== undefined ? { said: d.said } : {}), ...(d.pressed === true ? { pressed: true } : {}),
      });
    }
  }
  out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return out.slice(-limit);
}

/** The files the sessions changed, each with the sessions that changed it; more than one is a clash to settle before merging. Newest first. */
export function filesBySession(sessions: readonly SessionSummary[]): { path: string; at: string; sessions: string[] }[] {
  const by = new Map<string, { path: string; at: string; sessions: string[] }>();
  for (const s of sessions) {
    for (const f of s.files) {
      const was = by.get(f.path);
      if (was === undefined) by.set(f.path, { path: f.path, at: f.at, sessions: [s.id] });
      else {
        if (!was.sessions.includes(s.id)) was.sessions.push(s.id);
        if (f.at > was.at) was.at = f.at;
      }
    }
  }
  return [...by.values()].sort((a, b) => (a.sessions.length !== b.sessions.length ? b.sessions.length - a.sessions.length : a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** The tool every host lists for the model to record a turn's conclusions and decisions in its session's log. */
export const NOTE_TOOL = {
  name: "note",
  description: "Record this turn's decisions in the project's shared session record, so the project's other sessions (on other branches, worktrees and tools) know them. A decision is a choice that changes what comes next, or a finding the other sessions would otherwise discover again. A choice the person made goes in `theirs`, with their own words for it in `said` as they gave them in a prompt of this session: it is recorded as the person's only when those words are found there, and as yours otherwise. Your own conclusions, findings and the choices you made for them go in `decisions`. Never status (what was pushed, synced, committed, merged, built, or what a version does), progress or plans: git, the board and the journal hold those. Call it once before the turn ends, each decision a short sentence that stands on its own.",
  inputSchema: {
    type: "object",
    properties: {
      decisions: { type: "array", items: { type: "string" }, description: "Your own conclusions, findings and the choices you made for the person, one short sentence each." },
      theirs: {
        type: "array",
        items: {
          type: "object",
          properties: {
            text: { type: "string", description: "The choice, one short sentence." },
            said: { type: "string", description: "The person's own words for it, as they gave them in a prompt of this session." },
          },
          required: ["text", "said"],
          additionalProperties: false,
        },
        description: "The choices the person made, each with their own words.",
      },
      item: { type: "string", description: "The work item these decisions were made on, by its id (listed beside the person's prompt); leave it out when they are about none. An item's brief is put together from the decisions that name it." },
    },
    additionalProperties: false,
  },
} as const;

/** What the model is told once, in the system prompt, about the project's other sessions. */
export const SESSIONS_PROMPT = "Gemworks: this project is worked on in several sessions at once, on other branches, worktrees and tools. When a turn reaches a decision the other sessions should know — a choice the person made that changes what comes next, or a finding they would otherwise discover again — record it with the gemworks `note` tool before the turn ends, one short sentence each: the person's choices with their own words, yours and your findings apart; never status (pushed, synced, committed, what a version does) or plans. Decisions the other sessions recorded arrive beside the person's prompts, marked [gemworks]: the person's own apart from the ones only a model recorded, which are for reference and not the person's word.";

/**
 * Whether a line records status rather than a decision: a version and what
 * it does, something pushed, synced, committed, merged, released or built, a
 * test count. Git, the board and the journal hold those; the record does not.
 */
export function isStatusLine(text: string): boolean {
  const s = text.trim();
  return /^(gemworks\s+)?v?\d+\.\d+\.\d+\b/i.test(s)
    || /^(pushed|synced|committed|merged|released|deployed|rebuilt|fast-forwarded|reinstalled)\b/i.test(s)
    || /\b(is|are|was|were|been|now)\s+(pushed|synced|committed|merged|released|deployed|rebuilt|on origin|verified running)\b/i.test(s)
    || /已(推送|同步|提交|合并|发布|部署)(到|至|了|，|。|；|$)/.test(s)
    || /\b\d+\s*(tests?|pass(ed)?)\b.*\b(pass(ed)?|fail(ed)?)\b|\b(suite|tests?)\b[^.]*\b\d+\s*pass\b/i.test(s)
    // A version named with what it does, draws, loads or runs: what a version is, not what was decided.
    || /\b(from|since|with)\s+(gemworks\s+)?v?\d+\.\d+\.\d+\b|\bv?\d+\.\d+\.\d+'s\b|\b(has run|have run|loads?|runs?|ran)\s+(gemworks\s+)?v?\d+\.\d+\.\d+\b/i.test(s)
    // A plan is not a decision either.
    || /^(plan\b|计划[:：])/i.test(s);
}

/** Whether an answer puts a question off rather than answering it (暂不, later): no decision to record. */
export function isDeferral(label: string): boolean {
  return /^(暂不|先不|稍后|以后|回头|不急|改天|later|not now|skip|defer)/i.test(label.trim());
}

/**
 * The other sessions' decisions as the line beside a prompt says them: the person's first, with how they gave each; then
 * the ones only a model recorded, marked as reference — a model's note is never passed on as the person's word.
 */
export function decisionsContext(decisions: readonly SharedDecision[], label: (d: SharedDecision) => string): string {
  const theirs = decisions.filter((d) => d.by === "person");
  const models = decisions.filter((d) => d.by !== "person");
  // How the person gave it: their press, or their words, cut short.
  const how = (d: SharedDecision): string => (d.pressed === true ? "用户按的 · " : d.said !== undefined ? `用户说「${[...d.said].length > 24 ? `${[...d.said].slice(0, 24).join("")}…` : d.said}」· ` : "");
  return [
    ...(theirs.length > 0 ? ["[gemworks] 本项目其他会话里用户定的：", ...theirs.map((d) => `- ${d.text}（${how(d)}${label(d)}）`)] : []),
    ...(models.length > 0 ? ["[gemworks] 本项目其他会话的模型记下的，用户没说过，只作参考：", ...models.map((d) => `- ${d.text}（${label(d)}）`)] : []),
  ].join("\n");
}
