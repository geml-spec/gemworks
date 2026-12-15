// The sessions tab (spec §8.2, 会话): the prompts the person sent, each under
// the stage it was sent in, with what followed it; and their export. Pure and
// Node-free: the hooks module records a prompt at `prompt.submit` and counts
// what each turn did.
import { hostName, SAME_PROMPT_MS, type SessionSummary, type SessionTurn } from "../core/session-log.js";
import { promptShown } from "../core/transcript.js";
import type { T } from "./text.js";
import { cellWidth, truncate } from "./band.js";
import { hhmm } from "./time.js";

export interface PromptRecord {
  id: string;
  at: string;
  text: string;
  /** The row's id in the host's record, as `session.append` gave it: what locates the prompt in the transcript and names its turn to the bridge. */
  uuid?: string;
  item?: string;
  /** The work item's name and its flow's title, as the prompt was sent. */
  itemTitle?: string;
  flow?: string;
  state?: string;
  /** What the turn after it did: the first sentence of its answer, once it ended; tool calls, refusals, the states entered, the evidence written. */
  did?: string;
  tools: number;
  refusals: number;
  entered: string[];
  signals: string[];
  /** Read back from the host's transcript (a turn before gemworks loaded), not recorded as it happened. */
  backfilled?: boolean;
}

/** The first line of a prompt as the person typed it (the host's reminders taken out), at most `max` cells. */
export function promptLine(text: string, max = 72): string {
  const first = promptShown(text).replace(/\r\n?/g, "\n").split("\n").find((l) => l.trim() !== "") ?? "";
  return truncate(first.trim(), max);
}

/** The longest gist of an answer the record keeps. */
const GIST_CHARS = 120;

/**
 * The first sentence of a turn's answer, as plain words: its first line of
 * prose (code blocks, headings, tables and rules skipped; quotes' and lists'
 * marks, emphasis, inline code and link targets left out), up to the end of
 * its first sentence; undefined for an answer with none.
 */
export function answerGist(answer: string): string | undefined {
  let fenced = false;
  for (const raw of answer.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (line.startsWith("```")) { fenced = !fenced; continue; }
    if (fenced || line === "" || /^(\||---|===|#{1,6}\s)/.test(line)) continue;
    const plain = line
      .replace(/^(>\s*|[-*+]\s+|\d+[.)]\s+)/, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\*\*|__|`/g, "")
      .trim();
    if (plain === "") continue;
    const end = plain.search(/[。！？](?=.)|[.!?](?=\s)/);
    const sentence = end < 0 ? plain : plain.slice(0, end + 1);
    return sentence.length > GIST_CHARS ? `${sentence.slice(0, GIST_CHARS - 1)}…` : sentence;
  }
  return undefined;
}

/** The first words that say a held prompt and a logged one are the same: the store keeps a prompt's first 2,000 characters only. */
const opening = (text: string): string => text.slice(0, 80).trim();

/** A held prompt and a logged turn are one prompt: by its row id, or by the same words within SAME_PROMPT_MS. */
const samePrompt = (p: PromptRecord, turn: SessionTurn): boolean =>
  (p.uuid !== undefined && p.uuid === turn.uuid) || (Math.abs(Date.parse(p.at) - Date.parse(turn.at)) < SAME_PROMPT_MS && opening(p.text) === opening(turn.prompt));

/**
 * This session's record with the row ids the sessions tab learnt put in: the host stores a prompt's row after the
 * prompt is logged, so the tab knows a row id the log may not. Its export (logExport) then carries every row id known.
 */
export function withRowIds(log: SessionSummary, held: readonly PromptRecord[]): SessionSummary {
  return { ...log, turns: log.turns.map((turn) => {
    if (turn.uuid !== undefined) return turn;
    const uuid = held.find((p) => p.uuid !== undefined && samePrompt(p, turn))?.uuid;
    return uuid !== undefined ? { ...turn, uuid } : turn;
  }) };
}

/**
 * The sessions tab's prompts with the ones the session's record holds put
 * back: the store keeps the last few sessions' prompts only, so a session
 * resumed after many others ran comes back with none. Every prompt of the
 * person's in the log that no held prompt matches (by its row id, or by the
 * same words within SAME_PROMPT_MS) goes in at its time, with its answer's
 * first sentence; another session's report and a scheduled task's prompt are
 * not the person's and stay out. The held ones stay as they are.
 */
export function withLogged(held: readonly PromptRecord[], log: SessionSummary | undefined): PromptRecord[] {
  if (log === undefined) return [...held];
  const lost = log.turns.filter((turn) => turn.prompt.trim() !== "" && turn.kind === undefined && !held.some((p) => samePrompt(p, turn)));
  if (lost.length === 0) return [...held];
  const back = lost.map((turn): PromptRecord => {
    const did = turn.answer !== undefined ? answerGist(turn.answer) : undefined;
    return {
      id: `l${turn.turn}-${Date.parse(turn.at).toString(36)}`, at: turn.at, text: turn.prompt, ...(turn.uuid !== undefined ? { uuid: turn.uuid } : {}),
      ...(did !== undefined ? { did } : {}), tools: 0, refusals: 0, entered: [], signals: [], ...(turn.backfilled === true ? { backfilled: true } : {}),
    };
  });
  return [...back, ...held].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** What followed a prompt, in a few words: `7 次工具调用 · tests-pass ✓ · 自动进 #review`. */
export function promptTail(p: PromptRecord, t: T): string {
  const parts: string[] = [];
  if (p.tools > 0) parts.push(t("{0} 次工具调用", p.tools));
  if (p.refusals > 0) parts.push(t("{0} 次拒绝", p.refusals));
  for (const s of p.signals) parts.push(`${s} ✓`);
  for (const s of p.entered) parts.push(t("进 #{0}", s));
  return parts.join(" · ");
}

/** The fence that holds `text`: wider than any run of `=` the text begins a line with. */
function fenceFor(text: string): string {
  let run = 3;
  for (const m of text.matchAll(/^(=+)/gm)) run = Math.max(run, m[1]!.length + 1);
  return "=".repeat(run);
}

/**
 * A session's export, the one format there is: its record (session-log.ts),
 * every turn's prompt and answer and the decisions it recorded, oldest first.
 * GEML — a `data {#session}` index, then a text block for each prompt and each
 * answer — for a file, which another session imports (sessionExportOf); or
 * Markdown, turn by turn, for the share dialog's copy. This session's and
 * another's alike. `project`, the project's name, goes in the index: an export
 * kept with every project's says where it came from.
 */
export function logExport(s: SessionSummary, t: T, format: "geml" | "md" = "geml", project?: string): string {
  const title = t("会话 {0}", s.id);
  const turns = [...s.turns].sort((a, b) => a.turn - b.turn);
  if (format === "md") {
    const lines = [`# ${title} · ${hostName(s.host)}`, ""];
    for (const turn of turns) {
      lines.push(`## ${t("第 {0} 轮 · {1}", turn.turn, hhmm(turn.at))}`, "", `**${t("提问")}**`, "", promptShown(turn.prompt).replace(/\r\n?/g, "\n"), "");
      if (turn.answer !== undefined) lines.push(`**${t("回答")}**`, "", turn.answer.replace(/\r\n?/g, "\n"), "");
      if (turn.decisions.length > 0) lines.push(`**${t("决定")}**`, "", ...turn.decisions.map((d) => `- ${d}`), "");
    }
    return lines.join("\n");
  }
  const index = { session: s.id, host: s.host, ...(project !== undefined && project !== "" ? { project } : {}), ...(s.branch !== undefined ? { branch: s.branch } : {}), started: s.started, last: s.last, turns: turns.map((turn) => ({ turn: turn.turn, at: turn.at, ...(turn.uuid !== undefined ? { uuid: turn.uuid } : {}), decisions: turn.decisions })) };
  const blocks = turns.flatMap((turn) => {
    const prompt = turn.prompt.replace(/\r\n?/g, "\n");
    const out = [`${fenceFor(prompt)} text {#prompt-${turn.turn}}\n${prompt}\n${fenceFor(prompt)}\n`];
    if (turn.answer !== undefined) {
      const answer = turn.answer.replace(/\r\n?/g, "\n");
      out.push(`${fenceFor(answer)} text {#answer-${turn.turn}}\n${answer}\n${fenceFor(answer)}\n`);
    }
    return out;
  });
  return [`=== meta\ntitle = ${JSON.stringify(title)}\n===\n`, `=== data {#session format=json}\n${JSON.stringify(index, null, 2)}\n===\n`, ...blocks].join("\n");
}

/** A prompt's line that is a notice of gemworks' own, pasted back by the person: it says nothing of what the session was about. */
const isNotice = (line: string): boolean => /^gemworks\s*[:：]/i.test(line);

/**
 * What a file holds when it is a session's export (logExport's GEML): the
 * session, how many turns, its first prompt's line (a pasted gemworks notice
 * passed over) and the project it came from when the export says; undefined for
 * any other file. The exports 0.4.20 and earlier wrote of a session's own
 * prompts (a `prompts` index, no answers) read too: they are gemworks' files.
 */
export function sessionExportOf(text: string): { session: string; turns: number; first?: string; project?: string } | undefined {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const open = lines.findIndex((l) => /^===\s*data\s*\{#session(\s[^}]*)?\}\s*$/.test(l));
  const close = open < 0 ? -1 : lines.findIndex((l, i) => i > open && l.trim() === "===");
  if (close < 0) return undefined;
  let index: unknown;
  try { index = JSON.parse(lines.slice(open + 1, close).join("\n")); } catch { return undefined; }
  if (typeof index !== "object" || index === null) return undefined;
  const { session, turns, prompts, project } = index as { session?: unknown; turns?: unknown; prompts?: unknown; project?: unknown };
  const list = Array.isArray(turns) ? turns : Array.isArray(prompts) ? prompts : undefined;
  if (typeof session !== "string" || session === "" || list === undefined) return undefined;
  // Each prompt's block in turn, its fence as wide as it was written closing it, until one says something of the person's.
  let first = "";
  for (let from = close; first === "";) {
    const head = lines.findIndex((l, i) => i > from && /^={3,}\s*text\s*\{#prompt-\d+\}\s*$/.test(l));
    if (head < 0) break;
    const fence = /^=+/.exec(lines[head]!)![0];
    const end = lines.findIndex((l, i) => i > head && l.trim() === fence);
    if (end < 0) break;
    const line = promptLine(lines.slice(head + 1, end).join("\n"), 40);
    if (!isNotice(line)) first = line;
    from = end;
  }
  return { session, turns: list.length, ...(first !== "" ? { first } : {}), ...(typeof project === "string" && project !== "" ? { project } : {}) };
}

/**
 * A place typed under a dialog's Other, as a path: the spaces, a leading `@`
 * (the prompt box's mention) and the quotes a copied path comes in taken off;
 * undefined when it is none. The desktop answers a skip, a dismissal or a
 * message sent instead with sentences of its own, which are never matched: a
 * path is one line that is the home (`~`), holds a separator, or ends in `.geml`.
 */
export function pathTyped(answer: string): string | undefined {
  let s = answer.trim();
  if (s === "" || /[\r\n]/.test(s)) return undefined;
  s = s.replace(/^@/, "").trim();
  const quoted = /^["'“‘`](.*)["'”’`]$/s.exec(s);
  if (quoted !== null) s = quoted[1]!.trim();
  return s === "~" || /[\\/]/.test(s) || /\.geml$/i.test(s) ? s : undefined;
}

/** Whether a line fits the pane: a guard for the tests, so the export's width rules live here. */
export const fits = (text: string, columns: number): boolean => cellWidth(text) <= columns;
