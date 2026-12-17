// A work item's sign-off sheet (验收单): one GEML page that says, for each step
// of its flow, who judged it, on what grounds and when — the person's own words
// or the button they pressed, the model's report, the evidence a fact step was
// met with and the run this session saw for it — then what the work made and
// the way it went. Written whenever a step is met; the version a finished item
// ends with goes among its artifacts. Pure: the caller reads the record and
// writes the file.
import type { ArtifactRow } from "./artifacts.js";
import { artifactsOfItem } from "./artifacts.js";
import { literal, SAY_ZH, type Say } from "./board-page.js";
import type { Judge } from "./progress.js";
import { processGaps, type ProcessGap } from "./audit.js";
import { ENVIRONMENT_WORDS, type CritiqueSize, type FindingRecord, type MetStep, type TriagePick } from "./session-log.js";
import { acceptanceOf, checklistsOf, itemProgress, stepOwed, type CoachFlow, type CoachState, type WorkItem } from "./work.js";

/** A commit made in the turns that worked on the item. */
export interface SignoffCommit { sha: string; subject: string; at: string }

export interface SignoffInput {
  /** The item as it stands now. */
  item: WorkItem;
  /** Its flow, in the person's words. */
  flow: CoachFlow;
  /** When it was first reported. */
  opened: string;
  commits: readonly SignoffCommit[];
  artifacts: readonly ArtifactRow[];
  /** A time as the person reads it (`11-09 19:03`). */
  clock: (iso: string) => string;
  /** A day and time for the page's head (`2026-11-09 19:03`). */
  day: (iso: string) => string;
  t?: Say;
  /** The artifact name the sheet itself is kept under: left out of its own list. */
  self?: string;
  /** The item's critique handed back (core/critique.ts), when it has been. */
  findings?: readonly FindingRecord[];
  /** The person's word on those findings, by finding id: taken, declined, later, fixed (core/critique.ts picksOf). */
  picks?: ReadonlyMap<string, TriagePick>;
  /** How big the critique measured the item, which set how many lenses ran. */
  size?: CritiqueSize;
  /** Where the parts made of those findings stand now (core/work.ts partsOf), by id: their status, and the item they are under. */
  parts?: ReadonlyMap<string, Pick<WorkItem, "status" | "parent">>;
}

const SIZE_WORDS: Record<CritiqueSize, string> = { small: "小档", medium: "中档", large: "大档" };

const SEVERITY_WORDS: Record<FindingRecord["severity"], string> = { must: "必须改", should: "建议改", taste: "品味之争" };

/** The words a part's status is said in. */
const PART_WORDS: Record<WorkItem["status"], string> = { open: "未改", held: "以后再说", done: "已改", dropped: "放弃" };

/**
 * The person's word on a finding, as the sheet says it: taken or left for later with the part made of it — where that
 * stands now, and the item it was taken out into — declined as theirs.
 */
function pickWords(p: TriagePick | undefined, t: Say, item: string, parts?: SignoffInput["parts"]): string {
  if (p === undefined) return t("待处理");
  const part = p.child !== undefined ? parts?.get(p.child) : undefined;
  const now = part !== undefined ? ` · ${t(PART_WORDS[part.status])}${part.parent !== undefined && part.parent !== item ? ` ${t("在 #{0}", part.parent)}` : ""}` : "";
  const child = p.child !== undefined ? ` → #${p.child}${now}` : "";
  return p.verdict === "take" ? `${t("采纳")}${child}` : p.verdict === "later" ? `${t("以后")}${child}` : p.verdict === "fixed" ? t("已改") : t("不采纳（你的决定）");
}

const JUDGE_WORDS: Record<Judge, string> = { fact: "事实", you: "你判", model: "模型判" };

/** A Mermaid-free GEML label: no double quote can close it. */
const quoted = (text: string): string => text.replace(/"/g, "'").replace(/[\r\n]+/g, " ");

/** What a met step stands on, in the person's words. */
function grounds(m: MetStep, judge: Judge, t: Say, clock: (iso: string) => string): string {
  if (judge === "you") {
    if (m.pressed === true) return m.said !== undefined && m.said !== "" ? t("你按了「{0}」", literal(m.said)) : t("你按了确认");
    if (m.said !== undefined && m.said !== "") return m.heard === false ? t("模型说你说过「{0}」，在你的提示里没找到", literal(m.said)) : t("你的原话：「{0}」", literal(m.said));
    return t("记为已过");
  }
  if (judge === "fact") {
    if (m.evidence === undefined || m.evidence === "") return t("只有模型的报告（第 {0} 轮）", m.turn);
    const seen = m.seen !== undefined
      ? t("本会话看到 {0} 退出码 {1}（{2}）", `\`${m.seen.command.replace(/`/g, "'")}\``, m.seen.exit, clock(m.seen.at))
      : t("本会话没看到这条命令");
    return `${t("模型给的凭据：{0}", literal(m.evidence))}${t("；")}${seen}`;
  }
  return t("模型在第 {0} 轮报告做完", m.turn);
}

/** How a step falls short, in the person's words (audit.ts). */
function gapWords(g: ProcessGap, m: MetStep | undefined, t: Say): string {
  switch (g.kind) {
    case "unproven": return t("验收 {0} 条没有证据（{1}）", (g.items ?? []).length, (g.items ?? []).map(literal).join(t("、")));
    case "weak": return t("验收 {0} 条只在弱环境里过（{1}）", (g.items ?? []).length, (g.items ?? []).map(literal).join(t("、")));
    case "unreported": return t("没有报验收条目");
    case "unanswered": return t("清单有 {0} 项没答（{1}）", (g.items ?? []).length, (g.items ?? []).map(literal).join(t("、")));
    case "no-evidence": return t("事实步没有凭据，只有模型的报告");
    case "unseen": return t("凭据中的命令未在本会话运行");
    case "failed": return t("凭据里的命令退出码是 {0}", m?.seen?.exit ?? "");
    case "unheard": return t("模型说是你的原话，在你的提示里没找到");
    case "skipped": return t("跳过了：后面的步骤过了，这一步没过");
    case "unfinished": return t("未到此步即报完成");
    case "pending": return t("评论尚未处理完");
  }
}

/** The page. */
export function signoffPage(i: SignoffInput): string {
  const t = i.t ?? SAY_ZH;
  const { item, flow } = i;
  const p = itemProgress(item, flow);
  const steps = flow.states.filter((s) => !s.final);
  const done = item.status === "done" || p.whose === "done";
  const last = [...item.met].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).at(-1);
  const here = steps.find((s) => s.id === p.here);
  const status = done ? t("已完成") : item.status === "dropped" ? t("已放弃") : item.status === "held" ? t("暂缓") : t("进行中");
  const out: string[] = [
    "=== meta",
    `title  = "${quoted(t("验收单 · #{0} {1}", item.id, item.title))}"`,
    `item   = "${quoted(item.id)}"`,
    `flow   = "${quoted(flow.title)}"`,
    `status = "${quoted(status)}"`,
    `opened = "${quoted(i.day(i.opened))}"`,
    ...(done && last !== undefined ? [`closed = "${quoted(i.day(last.at))}"`] : []),
    "===",
    "",
    `# ${t("结论")} {#verdict}`,
    "",
  ];
  const gaps = processGaps(item, flow);
  const passed = steps.filter((s) => item.met.some((m) => m.step === s.id)).length;
  // A critique switched off is not a step owed: the sheet says it was not run, and counts the rest.
  // Nor is a step the flow gained after the item was past its place: its row says so.
  const unmet = (s: CoachState): boolean => !item.met.some((m) => m.step === s.id);
  const closedOff = (s: CoachState): boolean => s.background === true && item.unreviewed === true;
  const off = (s: CoachState): boolean => unmet(s) && (closedOff(s) || !stepOwed(item, flow, s));
  const counted = steps.filter((s) => !off(s)).length;
  const verdict = done
    ? gaps.length === 0 && passed === counted ? t("已完成：{0} 步都过了。", passed) : t("已完成：{0} 步里过了 {1} 步，有 {2} 处差距，见下。", counted, passed, gaps.length)
    : item.status === "dropped" ? t("已放弃。")
      : t("{0}：停在「{1}」。", status, literal(here?.title ?? item.state));
  out.push(`${verdict}${item.needs !== "" ? t("备注：{0}", literal(item.needs)) : ""}`);
  if (item.goal !== "") out.push("", t("目标：{0}", literal(item.goal)));
  // The process audit: what each step's judge asks for and did not get. It reports; nothing was refused for it.
  if (gaps.length > 0) {
    out.push("", `# ${t("差距")} {#gaps}`, "");
    for (const g of gaps) {
      const s = steps.find((x) => x.id === g.step);
      out.push(`- ${t("「{0}」：{1}", literal(s?.title ?? g.step), gapWords(g, item.met.find((m) => m.step === g.step), t))}`);
    }
  }
  // The critique handed back: each finding, and the person's word on it — 待你挑 until they gave it.
  if (i.findings === undefined && item.unreviewed === true) out.push("", `# ${t("评论")} {#critique}`, "", t("后台评论已关闭，此项未评论。"));
  if (i.findings !== undefined) {
    out.push("", `# ${t("评论")} {#critique}`, "");
    if (i.size !== undefined) out.push(t("大小：{0}。", t(SIZE_WORDS[i.size])), "");
    if (i.findings.length === 0) out.push(t("各视角未发现成立的问题。"));
    else {
      out.push("=== table {#critique-table}", `| ${t("严重程度")} | ${t("问题")} | ${t("为什么")} | ${t("视角")} | ${t("处理")} |`, "|---|---|---|---|---|");
      for (const f of i.findings) {
        const what = f.where !== undefined ? `${literal(f.title)}（${literal(f.where)}）` : literal(f.title);
        const why = f.fix !== undefined ? `${literal(f.why.replace(/[。；;.]+$/u, ""))}${t("；")}${t("怎么改：{0}", literal(f.fix))}` : literal(f.why);
        out.push(`| ${t(SEVERITY_WORDS[f.severity])} | ${what} | ${why} | ${f.lenses.map(literal).join(" · ")} | ${pickWords(i.picks?.get(f.id), t, i.item.id, i.parts)} |`);
      }
      out.push("===");
    }
  }
  out.push("", `# ${t("各步骤通过情况")} {#steps}`, "", "=== table {#steps-table}",
    `| ${t("步骤")} | ${t("判定方")} | ${t("依据")} | ${t("时间")} |`, "|---|---|---|---|");
  for (const s of steps) {
    const m = item.met.find((x) => x.step === s.id);
    const cell = p.cells.find((c) => c.id === s.id)?.cell;
    const why = m !== undefined ? grounds(m, s.judge, t, i.clock) : off(s) ? (closedOff(s) ? t("评论已关闭，未评论") : t("此步加入流程前已通过")) : cell === "skipped" ? t("已跳过") : t("未通过");
    out.push(`| ${literal(s.title)} | ${t(JUDGE_WORDS[s.judge])} | ${why} | ${m !== undefined ? i.clock(m.at) : ""} |`);
  }
  out.push("===");
  // Each step's checklist: what the item answered of it, on whose words, and what it left unanswered.
  const lists = checklistsOf(item, flow);
  if (lists.length > 0) {
    out.push("", `# ${t("清单")} {#checklist}`);
    lists.forEach((l, n) => {
      out.push("", `## ${literal(l.step.title)}`, "", `=== table {#checklist-${n + 1}}`, `| ${t("项")} | ${t("答案")} | ${t("依据")} | ${t("时间")} |`, "|---|---|---|---|");
      for (const r of l.rows) {
        const a = r.answered;
        const on = a === undefined ? "" : a.said === undefined || a.said === "" ? t("模型记的，没有你的原话")
          : a.heard === false ? t("模型说你说过「{0}」，在你的提示里没找到", literal(a.said))
            : a.heard === true ? t("你的原话：「{0}」", literal(a.said)) : t("模型说是你的原话：「{0}」，未核对", literal(a.said));
        out.push(`| ${literal(r.title)} | ${a !== undefined ? literal(a.answer) : t("未答")} | ${on} | ${a !== undefined ? i.clock(a.at) : ""} |`);
      }
      out.push("===");
    });
  }
  // The acceptance lines: the evidence of each, the environment the model says it ran in, and what this session saw.
  const acceptance = acceptanceOf(item, flow);
  if (acceptance.rows.length > 0) {
    const env = (e: string): string => t(ENVIRONMENT_WORDS[e] ?? e);
    out.push("", `# ${t("验收条目")} {#acceptance}`, "", t("门槛：{0}", env(acceptance.threshold)), "", "=== table {#acceptance-lines}",
      `| ${t("验收条目")} | ${t("证据")} | ${t("模型说的环境")} | ${t("插件看到的")} | ${t("时间")} |`, "|---|---|---|---|---|");
    for (const r of acceptance.rows) {
      if (r.state === "none") { out.push(`| ${literal(r.line)} | ${t("没有证据")} |  |  |  |`); continue; }
      const where = r.environment === undefined ? "" : r.state === "weak" ? t("{0}（低于门槛）", env(r.environment)) : env(r.environment);
      const seen = r.seen !== undefined ? t("看到 {0} 退出码 {1}", `\`${r.seen.command.replace(/`/g, "'")}\``, r.seen.exit) : t("没看到命令");
      out.push(`| ${literal(r.line)} | ${literal(r.evidence)} | ${where} | ${seen} | ${i.clock(r.at)} |`);
    }
    out.push("===");
  }
  out.push("", `# ${t("产物")} {#made}`, "");
  const made = [
    ...i.commits.map((c) => ({ at: c.at, row: `| ${literal(`${c.sha.slice(0, 7)} ${c.subject}`)} | ${t("提交")} | ${i.clock(c.at)} |` })),
    ...artifactsOfItem(i.artifacts, item.id).filter((a) => a.name !== i.self).map((a) => {
      const v = a.versions.at(-1) as ArtifactRow;
      const kind = { link: "链接", doc: "文档", file: "文件", image: "图片" }[a.kind];
      const name = a.kind === "link" ? a.name : a.name.replace(/`/g, "").split(/[\\/]/).at(-1) ?? a.name;
      return { at: v.at, row: `| ${literal(name)}${v.version !== "" ? ` (${literal(v.version)})` : ""} | ${t(kind)} | ${i.clock(v.at)} |` };
    }),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  out.push(...(made.length > 0
    ? ["=== table {#made-table}", `| ${t("产物")} | ${t("种类")} | ${t("时间")} |`, "|---|---|---|", ...made.map((x) => x.row), "==="]
    : [t("还没有产物。")]));
  out.push("", `# ${t("过程记录")} {#history}`, "", `- ${i.clock(i.opened)} ${t("开始，采用「{0}」流程", literal(flow.title))}`);
  for (const m of [...item.met].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))) {
    const s = steps.find((x) => x.id === m.step);
    if (s !== undefined) out.push(`- ${i.clock(m.at)} ${t("通过「{0}」", literal(s.title))}`);
  }
  if (done && last !== undefined) out.push(`- ${i.clock(last.at)} ${t("已完成")}`);
  return `${out.join("\n")}\n`;
}
