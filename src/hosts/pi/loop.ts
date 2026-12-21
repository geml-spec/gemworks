// The work loop on Pi (loop.ts), with or without a workflow: the loop's tools
// and the note tool as `gemworks_<name>`; each prompt and answer into the
// project's shared record; the loop's standing instructions, the work items on
// the way, the step's practices and the other sessions' decisions in the system
// prompt of each run; a band of a few lines by the editor (a widget); the
// board as an overlay `/gemworks` opens (a notice where the host draws none); a registered question asked at the
// run's end with its answers to pick; and a run that changed things and
// reported no work item sent back once; each typed prompt labelled into the
// person's ledger by the session's own model (ledger-run.ts). The text of the band and the board is
// pure (bandLines, boardLines); the rest only wires it to Pi's events. Nothing
// here stops a run: whatever fails is missed this time.
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { waitingOf, type Waiting } from "../../core/board-page.js";
import type { Proposal } from "../../core/growth.js";
import { PI_TOOLS } from "../../core/host-tools.js";
import { practicesAt, type Practice } from "../../core/practices.js";
import { currentTurn, decisionsContext, NOTE_TOOL, noteReply, SESSIONS_PROMPT, type SharedDecision } from "../../core/session-log.js";
import { itemProgress, ownItems, turnItem, WORK_REMINDER, type CoachFlow, type WorkItem } from "../../core/work.js";
import { callLoopTool, coachFlowsAt, LOOP_TOOLS, loopContext, loopPrompt, proposalsAt, ruleHold, workItemsAt } from "../../loop.js";
import { readPractices } from "../../store/practices.js";
import { labelPrompt, type Complete } from "./ledger-run.js";
import { typedWords } from "../../core/corrections.js";
import { appendSession, decisionsFor, hostLabel, readSessions, recordAnswer, recordNote, recordPrompt } from "../../store/sessions.js";

export const PI_HOST = "pi";

/** What the band and the board are drawn from. */
export interface PiLoopData {
  flows: readonly CoachFlow[];
  items: readonly WorkItem[];
  waiting: readonly Waiting[];
  practices: readonly Practice[];
  decisions: readonly SharedDecision[];
  /** This session's own questions, the recommended answer first. */
  asks: readonly { question: string; options: readonly string[] }[];
}

/** A width in terminal cells: the wide East Asian characters take two. */
export function cells(text: string): number {
  let n = 0;
  for (const ch of text) n += /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]|[\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u.test(ch) ? 2 : 1;
  return n;
}

/** A line cut to `width` cells, an ellipsis where it was cut. */
export function fit(text: string, width: number): string {
  if (cells(text) <= width) return text;
  let out = "";
  for (const ch of text) { if (cells(`${out}${ch}…`) > width) break; out += ch; }
  return `${out}…`;
}

/** An item's flow and the step it stands at; on a flow that is gone, the step it was recorded at. */
const where = (item: WorkItem, flows: readonly CoachFlow[]): string => {
  const flow = flows.find((f) => f.name === item.flow);
  if (flow === undefined) return `${item.flow} · ${item.state}`;
  const here = itemProgress(item, flow).here;
  return `${flow.title} · ${here !== null ? flow.states.find((s) => s.id === here)?.title ?? here : "完成"}`;
};

/** The steps of an item's flow on one line: met ones ticked, the one it stands at marked. */
function stepsOf(item: WorkItem, flow: CoachFlow): string {
  const p = itemProgress(item, flow);
  return flow.states.filter((s) => !s.final).map((s) => {
    const cell = p.cells.find((c) => c.id === s.id)?.cell;
    return cell === "here" ? `[${s.title}]` : cell === "met" ? `${s.title} ✓` : s.title;
  }).join(" → ");
}

const sayOf = (w: Waiting): string => w.say.map((s) => `「${s}」`).join("或");

/**
 * The band above the editor, a line or three: this session's work item and where it stands (or that none is on the
 * way), the first thing that waits on the person and how many more, the step's first practice.
 */
export function bandLines(d: PiLoopData, session: string, width = 100): string[] {
  const own = turnItem(d.items, session) ?? ownItems(d.items).find((i) => i.status === "open");
  const head = own !== undefined ? `gemworks · #${own.id} ${own.title} · ${where(own, d.flows)}` : "gemworks · 没有进行中的工作项";
  const lines = [`${fit(head, Math.max(20, width - 30))}  看板：/gemworks 或 Ctrl+Shift+B`];
  const first = d.waiting[0];
  if (first !== undefined) lines.push(fit(`等你：${first.ask}　在对话里说${sayOf(first)}${d.waiting.length > 1 ? `（还有 ${d.waiting.length - 1} 件）` : ""}`, width));
  const flow = own !== undefined ? d.flows.find((f) => f.name === own.flow) : undefined;
  const here = own !== undefined && flow !== undefined ? itemProgress(own, flow).here : null;
  const practice = flow !== undefined && here !== null ? practicesAt(d.practices, flow.name, here, 1)[0] : undefined;
  if (practice !== undefined) lines.push(fit(`这一步：${practice.text}`, width));
  return lines;
}

/** The board the overlay shows: what waits on the person, the work items, their step's practices, the other sessions' decisions. */
export function boardLines(d: PiLoopData, width = 100): string[] {
  const out: string[] = ["Gemworks 看板　　Esc 关", ""];
  out.push("待你处理");
  if (d.waiting.length === 0) out.push("  没有要你定的事。");
  for (const w of d.waiting) out.push(fit(`  ${w.item !== undefined ? `#${w.item.id} ${w.item.title}` : w.label ?? ""}：${w.ask}　在对话里说${sayOf(w)}`, width));
  out.push("", "工作项");
  const open = ownItems(d.items).filter((i) => i.status === "open" || i.status === "held").slice(0, 12);
  if (open.length === 0) out.push("  没有进行中的工作项。");
  for (const item of open) {
    const flow = d.flows.find((f) => f.name === item.flow);
    out.push(fit(`  #${item.id} ${item.title}${item.status === "held" ? "（暂缓）" : ""}`, width));
    if (flow !== undefined) out.push(fit(`    ${flow.title}：${stepsOf(item, flow)}`, width));
    if (item.needs !== "") out.push(fit(`    还要：${item.needs}`, width));
    if (item.next !== "") out.push(fit(`    接下来：${item.next}`, width));
    const here = flow !== undefined && item.status === "open" ? itemProgress(item, flow).here : null;
    for (const [n, p] of (flow !== undefined && here !== null ? practicesAt(d.practices, flow.name, here) : []).entries()) out.push(fit(`    做法 ${n + 1}：${p.text}`, width));
  }
  const decided = d.decisions.slice(-5).reverse();
  if (decided.length > 0) {
    out.push("", "其他会话的决定");
    for (const x of decided) out.push(fit(`  ${x.by === "person" ? "你定" : "模型记"}：${x.text}（${hostLabel(x.host)}，${new Date(x.at).toTimeString().slice(0, 5)}）`, width));
  }
  return out;
}

/** The band's and the board's data, read from the project's record now. */
export function piLoopData(cwd: string, session: string): PiLoopData {
  const flows = coachFlowsAt(cwd);
  const items = workItemsAt(cwd, flows);
  const sessions = readSessions(cwd);
  const own = sessions.find((s) => s.id === session);
  const asks = (own?.asks ?? []).map((q) => ({ question: q.question, options: q.options }));
  let practices: Practice[] = [];
  try { practices = readPractices(cwd).practices; } catch { /* drawn without them */ }
  let proposals: Proposal[] = [];
  try { proposals = proposalsAt(cwd); } catch { /* drawn without them */ }
  return { flows, items, waiting: waitingOf(flows, items, asks, proposals), practices, decisions: decisionsFor(cwd, session, null), asks };
}

/** Pi's words for the tools: the gemworks `work` tool is `gemworks_work` here. */
const piWords = (text: string): string => text.replace(/the gemworks `(\w+)` tool/g, "the `gemworks_$1` tool").replace(/gemworks `(\w+)` tool/g, "`gemworks_$1` tool");

/** The text of an agent's last message with words in it. */
function lastWords(messages: readonly unknown[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i] as { role?: unknown; content?: unknown };
    if (m?.role !== "assistant") continue;
    const text = typeof m.content === "string" ? m.content : Array.isArray(m.content) ? m.content.map((b: { type?: string; text?: string }) => (b?.type === "text" && typeof b.text === "string" ? b.text : "")).join("") : "";
    if (text.trim() !== "") return text.trim();
  }
  return "";
}

/**
 * The session's own model, borrowed: Pi's registry completes with the model the person chose and its own credentials.
 * Undefined when the session has none.
 */
export function piComplete(ctx: Pick<ExtensionContext, "model" | "modelRegistry">): Complete | undefined {
  const model = ctx.model;
  const registry = ctx.modelRegistry;
  if (model === undefined || registry === undefined) return undefined;
  return async (system, prompt, maxTokens) => {
    const reply = await registry.complete(model, { systemPrompt: system, messages: [{ role: "user", content: prompt, timestamp: Date.now() }] }, { maxTokens } as never);
    const text = reply.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
    return text === "" ? undefined : text;
  };
}

/** A typed prompt into the person's ledger, labelled behind the run with the step this session's work item stands at. */
function learnFrom(cwd: string, session: string, prompt: string, before: string, ctx: ExtensionContext): void {
  if (process.env["GEMWORKS_LEARN"] === "0") return;
  const words = typedWords(prompt);
  const complete = piComplete(ctx);
  if (words === undefined || complete === undefined) return;
  const flows = coachFlowsAt(cwd);
  const item = turnItem(workItemsAt(cwd, flows), session);
  const flow = item !== undefined ? flows.find((f) => f.name === item.flow) : undefined;
  const step = item !== undefined && flow !== undefined ? itemProgress(item, flow).here ?? undefined : undefined;
  let locale: string | undefined;
  try { locale = Intl.DateTimeFormat().resolvedOptions().locale; } catch { /* the default words */ }
  void labelPrompt(cwd, { text: words, before, at: new Date().toISOString(), session, ...(flow !== undefined && step !== undefined ? { flow: flow.name, step } : {}) }, complete, locale).catch(() => false);
}

/** The overlay `/gemworks` opens: the board's lines, Esc or q closes it. */
function boardOverlay(lines: () => string[], done: (v: undefined) => void): { render(width: number): string[]; handleInput(data: string): void; invalidate(): void } {
  return {
    render: (width) => lines().map((l) => fit(l, Math.max(10, width - 2))),
    handleInput: (data) => { if (data === "\u001b" || data === "q" || data === "\r") done(undefined); },
    invalidate: () => { /* drawn afresh each render */ },
  };
}

/**
 * The work loop on Pi: registered once, at load. Each event reads the project from its session's own folder (ctx.cwd):
 * Pi Desktop runs every session in one process that never leaves its install folder, so the folder the process started
 * in is not the project. `fallback` is for a host that hands no folder.
 */
export function attachLoop(pi: ExtensionAPI, fallback: string): void {
  const rootOf = (ctx: Pick<ExtensionContext, "cwd"> | undefined): string => (typeof ctx?.cwd === "string" && ctx.cwd !== "" ? ctx.cwd : fallback);
  let session: string | undefined;
  let acted = false;
  let reminded = false;
  /** The last run's answer: the reply the person's next prompt answers, for its label. */
  let lastAnswer = "";
  const safe = (f: () => void): void => { try { f(); } catch { /* missed this time */ } };
  const band = (ctx: ExtensionContext): void => {
    if (!ctx.hasUI || session === undefined) return;
    const id = session;
    // Pi Desktop draws a widget placed above the editor at the top of the conversation, where it scrolls away; one
    // below the editor sits in the input dock, in view. The terminal keeps it above the editor.
    const placement = ctx.mode === "tui" ? undefined : { placement: "belowEditor" as const };
    safe(() => ctx.ui.setWidget("gemworks", bandLines(piLoopData(rootOf(ctx), id), id), placement));
  };

  pi.on("session_start", (_event, ctx) => {
    session = ctx.sessionManager.getSessionId();
    const id = session;
    const cwd = rootOf(ctx);
    safe(() => { appendSession(cwd, PI_HOST, id, () => []); });
    band(ctx);
  });

  // A rule of the light flows holds a call, workflow or none (loop.ts ruleHold); a workflow's gate is the extension's.
  pi.on("tool_call", (event, ctx) => {
    if (session === undefined) return undefined;
    const held = ruleHold(rootOf(ctx), session, event.toolName, event.input as Record<string, unknown>, PI_TOOLS);
    return held !== undefined ? { block: true, reason: held } : undefined;
  });

  // Each run: the person's prompt into the record, and the loop in the system prompt.
  pi.on("before_agent_start", (event, ctx) => {
    if (session === undefined) return undefined;
    const id = session;
    const cwd = rootOf(ctx);
    if (event.messageType === "user") {
      acted = false;
      reminded = false;
      safe(() => recordPrompt(cwd, PI_HOST, id, event.prompt));
      // The person's ledger: the prompt labelled by the session's own model, behind the run (GEMWORKS_LEARN=0 turns it off).
      safe(() => learnFrom(cwd, id, event.prompt, lastAnswer, ctx));
    }
    const said: string[] = [];
    safe(() => said.push(piWords([SESSIONS_PROMPT, ...loopPrompt(coachFlowsAt(cwd))].join("\n\n"))));
    safe(() => {
      const fresh = decisionsFor(cwd, id, null);
      if (fresh.length > 0) said.push(decisionsContext(fresh, (d) => `${hostLabel(d.host)}${d.branch !== undefined ? ` · ${d.branch}` : ""}，${new Date(d.at).toTimeString().slice(0, 5)}`));
    });
    safe(() => said.push(...loopContext(cwd, id)));
    band(ctx);
    return said.length === 0 ? undefined : { systemPrompt: `${event.systemPrompt}\n\n# gemworks: work items\n\n${said.join("\n\n")}` };
  });

  pi.on("tool_result", (event, ctx) => {
    if (PI_TOOLS.write.includes(event.toolName) || PI_TOOLS.run.includes(event.toolName)) acted = true;
    if (event.toolName.startsWith("gemworks_")) band(ctx);
  });

  // A run's end: its answer into the record; a run that changed things and reported no work item sent back once; else the
  // first question it registered, asked with its answers to pick (the pick goes in as the person's message).
  pi.on("agent_end", (event, ctx) => {
    if (session === undefined) return;
    const id = session;
    const cwd = rootOf(ctx);
    const answer = lastWords(event.messages);
    if (answer !== "") lastAnswer = answer;
    safe(() => recordAnswer(cwd, PI_HOST, id, answer, false));
    band(ctx);
    if (acted && !reminded) {
      reminded = true;
      let reported = true;
      safe(() => {
        const events = appendSession(cwd, PI_HOST, id, () => []);
        const turn = currentTurn(events);
        reported = events.some((e) => e.t === "item" && e.turn === turn) || coachFlowsAt(cwd).length === 0;
      });
      if (!reported) { safe(() => { void pi.sendMessage({ customType: "gemworks", content: WORK_REMINDER, display: false }, { triggerTurn: true }); }); return; }
    }
    if (!ctx.hasUI) return;
    let ask: PiLoopData["asks"][number] | undefined;
    safe(() => { ask = piLoopData(cwd, id).asks[0]; });
    if (ask === undefined) return;
    const q = ask;
    void ctx.ui.select(q.question, [...q.options]).then((pick) => {
      if (pick !== undefined) void pi.sendUserMessage(`${q.question}：${pick}`);
    }).catch(() => undefined);
  });

  for (const tool of [...LOOP_TOOLS, NOTE_TOOL]) {
    pi.registerTool({
      name: `gemworks_${tool.name}`,
      label: `gemworks_${tool.name}`,
      description: piWords(tool.description),
      parameters: tool.inputSchema as never,
      execute: async (_toolCallId: string, params: unknown, _signal: AbortSignal | undefined, _onUpdate: unknown, ctx: ExtensionContext) => {
        const id = session ?? ctx.sessionManager.getSessionId();
        const cwd = rootOf(ctx);
        const args = (params ?? {}) as Record<string, unknown>;
        let text: string;
        if (tool.name === NOTE_TOOL.name) {
          const note = recordNote(cwd, PI_HOST, id, args);
          if (note.decided.length === 0) throw new Error(noteReply(note));
          text = noteReply(note);
        } else {
          const r = await callLoopTool(cwd, PI_HOST, id, tool.name, args);
          if (r === undefined || !r.ok) throw new Error(r?.text ?? "gemworks: no such tool");
          text = r.text;
        }
        band(ctx);
        return { content: [{ type: "text" as const, text }], details: { text } };
      },
    } as never);
  }

  const openBoard = async (ctx: Parameters<Parameters<ExtensionAPI["registerCommand"]>[1]["handler"]>[1]): Promise<void> => {
      const id = session ?? ctx.sessionManager.getSessionId();
      const cwd = rootOf(ctx);
      const lines = (): string[] => { try { return boardLines(piLoopData(cwd, id)); } catch { return ["gemworks: 看板读不出来"]; } };
      // An overlay wherever the host draws one (the terminal, Pi Desktop); where it does not (Pi's plain RPC answers
      // without calling the factory), the board as a notice.
      let drawn = false;
      if (ctx.hasUI) await ctx.ui.custom<undefined>((_tui, _theme, _keys, done) => { drawn = true; return boardOverlay(lines, done); }, { overlay: true });
      if (!drawn) ctx.ui.notify(lines().join("\n"), "info");
  };
  pi.registerCommand("gemworks", {
    description: "Gemworks 看板：等你定的事、工作项、这一步的做法",
    handler: async (_args, ctx) => openBoard(ctx),
  });
  // Pi gives an extension no button; a shortcut is the nearest thing. Ctrl+Shift+G is Pi's own (search previous).
  if (typeof pi.registerShortcut === "function") {
    safe(() => pi.registerShortcut("ctrl+shift+b", { description: "打开 Gemworks 看板", handler: async (ctx) => openBoard(ctx as never) }));
  }
}
