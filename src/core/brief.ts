// A work item's brief: what a session that takes the work up is told — where
// the item should end, what its steps' checklists were answered, what was
// decided on it and by whom, and where it stands — under one fixed line: check
// the background first, and stop to ask when it does not hold. Put together
// from the record, never retold by hand: a person's choice is quoted in their
// own words, a model's is marked as one the person did not say. Pure: the
// caller reads the record and hands the text on (the brief tool, the board's
// button).
import { briefMark } from "./bind.js";
import type { DecidedBy, SessionSummary } from "./session-log.js";
import { checklistsOf, itemProgress, type CoachFlow, type WorkItem } from "./work.js";

/** The words of a brief in the person's language: a key in Chinese, its holes filled (shell/text.ts gives one). */
export type BriefSay = (key: string, ...args: readonly (string | number)[]) => string;
const SAY_ZH: BriefSay = (key, ...args) => key.replace(/\{(\d+)\}/g, (hole, n: string) => (args[Number(n)] !== undefined ? String(args[Number(n)]) : hole));

/** A decision as a brief tells it. */
export interface BriefDecision { text: string; by: DecidedBy; at: string; said?: string; pressed?: boolean }

/** The directory under the project's `.geml/` the board's button writes briefs to, one a work item. */
export const BRIEF_DIR = "briefs";

/** A brief's file name: the item's id, unable to leave the directory. */
export const briefName = (id: string): string => `${id.replace(/[^A-Za-z0-9._-]+/g, "-")}.geml`;

/**
 * The decisions on a work item, oldest first, from every session: the ones recorded for it (the note tool's `item`),
 * and of the ones recorded for no item, those of a turn that moved it — how a decision was tied to an item before a
 * note could name one. The same words once.
 */
export function decisionsOfItem(id: string, sessions: readonly SessionSummary[]): BriefDecision[] {
  const out: BriefDecision[] = [];
  for (const s of sessions) {
    const moved = new Set(s.turns.filter((t) => (t.moved ?? []).some((m) => m.id === id)).map((t) => t.turn));
    for (const d of s.decisions) {
      if (d.item !== undefined ? d.item !== id : !moved.has(d.turn)) continue;
      out.push({ text: d.text, by: d.by, at: d.at, ...(d.said !== undefined ? { said: d.said } : {}), ...(d.pressed === true ? { pressed: true } : {}) });
    }
  }
  out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return out.filter((d, i) => out.findIndex((x) => x.text === d.text) === i);
}

/** One line of a brief: a record's words with no line break in them. */
const flat = (s: string): string => s.replace(/\s+/g, " ").trim();

/** The brief of an item on its flow (the flow in the person's words), with the decisions on it. */
export function briefText(item: WorkItem, flow: CoachFlow, decisions: readonly BriefDecision[], t: BriefSay = SAY_ZH, project?: string): string {
  const out: string[] = [
    `# ${t("简报：{0}（#{1}）", flat(item.title), item.id)}`,
    "",
    t("先核对下面的背景和已定的事：和代码或实际情况对不上，就停下来问，不要照着做。"),
  ];
  if (item.goal !== "") out.push("", `## ${t("目标")}`, "", flat(item.goal));
  for (const l of checklistsOf(item, flow)) {
    out.push("", `## ${flat(l.step.title)}`, "");
    for (const r of l.rows) out.push(`- ${t("{0}：{1}", flat(r.title), r.answered !== undefined ? flat(r.answered.answer) : t("（未答）"))}`);
  }
  const theirs = decisions.filter((d) => d.by === "person");
  const models = decisions.filter((d) => d.by !== "person");
  if (decisions.length > 0) out.push("", `## ${t("已定的事")}`);
  if (theirs.length > 0) {
    out.push("", t("用户定的（引号里是原话）："), "");
    for (const d of theirs) out.push(`- ${flat(d.text)}${d.said !== undefined && d.said !== "" ? t("「{0}」", flat(d.said)) : d.pressed === true ? t("（按钮）") : ""}`);
  }
  if (models.length > 0) {
    out.push("", t("模型记下的，用户没说过，只作参考："), "");
    for (const d of models) out.push(`- ${flat(d.text)}`);
  }
  const p = itemProgress(item, flow);
  const steps = flow.states.filter((s) => !s.final);
  const here = steps.find((s) => s.id === p.here);
  const met = steps.filter((s) => item.met.some((m) => m.step === s.id)).map((s) => s.title);
  out.push("", `## ${t("现在在哪")}`, "", t("{0} · {1}（已过：{2}）", flat(flow.title), flat(here?.title ?? t("完成")), met.length > 0 ? met.map(flat).join(t("、")) : t("无")));
  if (item.needs !== "") out.push(t("还需：{0}", flat(item.needs)));
  if (item.next !== "") out.push(t("下一步：{0}", flat(item.next)));
  // The line a session handed this brief is tied to the item by (core/bind.ts): the project's main checkout.
  if (project !== undefined && project !== "") out.push("", briefMark(item.id, project));
  return `${out.join("\n")}\n`;
}

/** The tool a model asks an item's brief with, before it hands the work to another session. */
export const BRIEF_TOOL = {
  name: "brief",
  description: "The brief of a work item, put together from the record: where it should end, what its steps' checklists were answered, the decisions on it (the person's in their own words, a model's marked as such) and where it stands, under the line that tells the reader to check the background first. Call it before you start or instruct another session, a subagent or a teammate on a work item, and hand that text on whole instead of writing a brief yourself; add what only this conversation knows after it, never in place of it.",
  inputSchema: {
    type: "object",
    properties: {
      item: { type: "string", description: "The work item, by its id." },
    },
    required: ["item"],
    additionalProperties: false,
  },
} as const;

/** What the brief tool answers for an item that is not on record. */
export const NO_BRIEF = "No brief: no work item of that id is on record. Report it with the work tool first.";
