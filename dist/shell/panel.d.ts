import { type BoardPageInput } from "../core/board-page.js";
import type { Whose } from "../core/progress.js";
import type { T } from "./text.js";
/** A step of an item's flow as the item stands on it. */
export interface PanelStep {
    title: string;
    cell: "met" | "here" | "ahead" | "skipped";
}
/** A work item, open or put aside. */
export interface PanelItem {
    id: string;
    title: string;
    flow: string;
    held: boolean;
    whose: Whose;
    steps: PanelStep[];
    needs: string;
    next: string;
    goal: string;
}
/**
 * What waits on the person, with the answers they can give; `send` what each says in the conversation, in the band's
 * own words for a press ("question：answer", "item · step：answer"), so the turn and the record know which it answers.
 */
export interface PanelWaiting {
    about: string;
    item?: string;
    ask: string;
    say: string[];
    send: string[];
}
/** An artifact's last version; `href` an http(s) address or a `file:` URL, when it has one. */
export interface PanelArtifact {
    item: string;
    name: string;
    version: string;
    at: string;
    href?: string;
}
/** Another session's decision. */
export interface PanelDecision {
    text: string;
    person: boolean;
    host: string;
    at: string;
}
/** The labels a panel draws with. */
export declare const PANEL_WORDS: readonly ["等你", "工作项", "产物", "其他会话的决定", "没有要你定的事。", "没有进行中的工作项。", "还没有产物。", "还没有。", "暂缓", "进行中", "还要什么", "接下来", "目标", "暂缓 {0} 件", "已在对话里替你说：「{0}」", "没发出去：{0}", "打不开：{0}", "这个对话发出第一条消息后，这里显示它所在项目的工作。"];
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
/** The board's rows for a panel; `version` the package's, `updated` the time it was read. */
export declare function panelView(i: BoardPageInput, version: string, t: T): PanelView;
/** Each label in the person's language, by its Chinese key. */
export declare function panelWords(t: T): Record<string, string>;
/**
 * The panel when no project is known: no hook of Antigravity's has said which one yet, which it does at the
 * conversation's first message. The page says so instead of drawing four empty parts.
 */
export declare function emptyPanelView(version: string, updated: string, t: T): PanelView;
