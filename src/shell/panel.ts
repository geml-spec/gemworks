// The GEML board as rows for a panel a host draws beside its conversation (Antigravity's side pane, an MCP App):
// the same four parts the board page holds, what waits on the person, the work items with their steps, their
// artifacts and the other sessions' latest decisions, as data the panel lays out, with the words it labels them with
// in the person's language. Pure: the caller reads the record (store/board.ts) and the panel draws.
import { artifactsOfItem, type ArtifactRow } from "../core/artifacts.js";
import { waitingOf, type BoardPageInput } from "../core/board-page.js";
import type { Whose } from "../core/progress.js";
import { itemProgress } from "../core/work.js";
import type { T } from "./text.js";

/** A step of an item's flow as the item stands on it. */
export interface PanelStep { title: string; cell: "met" | "here" | "ahead" | "skipped" }
/** A work item, open or put aside. */
export interface PanelItem { id: string; title: string; flow: string; held: boolean; whose: Whose; steps: PanelStep[]; needs: string; next: string; goal: string }
/**
 * What waits on the person, with the answers they can give; `send` what each says in the conversation, in the band's
 * own words for a press ("question：answer", "item · step：answer"), so the turn and the record know which it answers.
 */
export interface PanelWaiting { about: string; item?: string; ask: string; say: string[]; send: string[] }
/** An artifact's last version; `href` an http(s) address or a `file:` URL, when it has one. */
export interface PanelArtifact { item: string; name: string; version: string; at: string; href?: string }
/** Another session's decision. */
export interface PanelDecision { text: string; person: boolean; host: string; at: string }

/** The labels a panel draws with. */
export const PANEL_WORDS = ["等你", "工作项", "产物", "其他会话的决定", "没有要你定的事。", "没有进行中的工作项。", "还没有产物。", "还没有。", "暂缓", "进行中", "还要什么", "接下来", "目标", "暂缓 {0} 件", "已在对话里替你说：「{0}」", "没发出去：{0}", "打不开：{0}", "这个对话发出第一条消息后，这里显示它所在项目的工作。"] as const;

export interface PanelView {
  project: string;
  /** When it was read, as the person reads it (`16:50`). */
  updated: string;
  version: string;
  waiting: PanelWaiting[];
  items: PanelItem[];
  artifacts: PanelArtifact[];
  decisions: PanelDecision[];
  /** Each label in the person's language, by its Chinese key. */
  words: Record<string, string>;
}

/** The most rows of each part: a side pane is read at a glance. */
const SHOWN = { items: 12, artifacts: 5, decisions: 5 };

/** The board's rows for a panel; `version` the package's, `updated` the time it was read. */
export function panelView(i: BoardPageInput, version: string, t: T): PanelView {
  // Open and put-aside items, as the board page takes them: what waits on them and what they made shows either way.
  const on = i.items.filter((x) => x.status === "open" || x.status === "held").slice(0, SHOWN.items);
  const items = on.flatMap((item): PanelItem[] => {
    const flow = i.flows.find((f) => f.name === item.flow);
    if (flow === undefined) return [];
    const p = itemProgress(item, flow);
    const steps = flow.states.filter((s) => !s.final).map((s) => ({ title: s.title, cell: p.cells.find((c) => c.id === s.id)?.cell ?? "ahead" }));
    return [{ id: item.id, title: item.title, flow: flow.title, held: item.status === "held", whose: p.whose, steps, needs: item.needs, next: item.next, goal: item.goal }];
  });
  const waiting = waitingOf(i.flows, on, i.asks, i.proposals, t).map((w) => ({
    about: w.item !== undefined ? `#${w.item.id} ${w.item.title}` : w.label ?? "", ...(w.item !== undefined ? { item: w.item.id } : {}), ask: w.ask, say: [...w.say],
    send: w.say.map((a) => (w.kind === "step" && w.item !== undefined ? `${w.item.title} · ${w.step ?? ""}：${a}` : w.kind === "proposal" ? `${w.label ?? ""}：${a}` : `${w.ask}：${a}`)),
  }));
  // Each item's artifacts by their last version, the newest first: a file by its file's name.
  const artifacts = on.flatMap((item) => artifactsOfItem(i.artifacts, item.id).map((a) => {
    const last = a.versions.at(-1) as ArtifactRow;
    const bare = a.name.replace(/`/g, "");
    const href = i.linkOf(last);
    return { item: item.id, name: a.kind === "link" ? bare : bare.split(/[\\/]/).at(-1) ?? bare, version: last.version, at: last.at, ...(href !== undefined ? { href } : {}) };
  })).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, SHOWN.artifacts).map((a) => ({ ...a, at: i.clock(a.at) }));
  const decisions = i.decisions.slice(-SHOWN.decisions).reverse().map((d) => ({ text: d.text, person: d.by === "person", host: i.hostName(d.host), at: i.clock(d.at) }));
  return { project: i.project, updated: i.updated, version, waiting, items, artifacts, decisions, words: panelWords(t) };
}

/** Each label in the person's language, by its Chinese key. */
export function panelWords(t: T): Record<string, string> {
  const words: Record<string, string> = {};
  for (const k of PANEL_WORDS) words[k] = t(k);
  return words;
}

/**
 * The panel when no project is known: no hook of Antigravity's has said which one yet, which it does at the
 * conversation's first message. The page says so instead of drawing four empty parts.
 */
export function emptyPanelView(version: string, updated: string, t: T): PanelView {
  return { project: "", updated, version, waiting: [], items: [], artifacts: [], decisions: [], words: panelWords(t) };
}
