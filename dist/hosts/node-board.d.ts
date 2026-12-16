import type { BoardAction } from "../shell/actions.js";
import type { BoardRow } from "../shell/board.js";
import type { BandNow, BoardView } from "../shell/board-app.js";
import type { BoardHost, HostCan } from "../shell/board-host.js";
/** What a web view can do where its host is an MCP Apps host: no prompt box to fill, no clipboard, no model, no scroll, no screenshot. */
export declare const WEB_CAN: HostCan;
/**
 * How a plugin installed as a clone of the plugin branch is updated, in a terminal: the branch's newest commit fetched alone,
 * and the folder moved to it. Only for the shallow clone `agy plugin install` makes: a development checkout is a full clone,
 * which a fetch with --depth would make shallow, even when it sits on the plugin branch. The move is `reset --keep`, so a
 * file the person changed stops it instead of being overwritten. None for a folder that is no such clone, such as one a
 * marketplace installed and its host updates, or a path that would not survive being quoted.
 */
export declare function gitUpdate(root: string): string[];
/** The surface the board's rows are built for: one that draws pictures, as the desktop does. */
export declare const WEB_SURFACE = "web";
/** Words a press handed on: said in the conversation as the person's (`say`), or given to the model with their next message (`draft`). */
export interface Told {
    readonly as: "say" | "draft";
    readonly text: string;
}
/** A question put to the person, waiting for their answer from the web view. */
export interface Asking {
    readonly id: number;
    readonly question: string;
    readonly options: readonly string[];
    readonly header?: string;
}
/** The board as the web view draws it, with what waits for it to show, say or ask. */
export interface WebBoard extends BoardView {
    readonly version: string;
    /** The band's line, as Claude Code shows it above the prompt: here at the top of the board. */
    readonly band?: BandNow;
    readonly dialog?: {
        readonly title: string;
        readonly rows: BoardRow[];
    };
    readonly toasts: readonly string[];
    readonly told: readonly Told[];
    readonly asking?: Asking;
}
export interface NodeBoardOptions {
    /** The host's name in the record (session-log.ts) and the store's folder. */
    readonly host: string;
    /** The conversation the board sits beside, and its project's checkout. */
    readonly session: string;
    readonly root: string;
    /** The package's folder: its skills' scripts. */
    readonly pluginRoot: string;
    readonly version: string;
    readonly can?: HostCan;
    /** Where the store file goes; ~/.gemworks by default. */
    readonly home?: string;
}
/** One conversation's board: the host the board's logic runs on, and what waits for the web view. */
export declare class NodeBoard {
    private readonly o;
    readonly host: BoardHost;
    private readonly values;
    private readonly panes;
    private toasts;
    private told;
    private asking;
    private asks;
    /** Each is called once when a question is put: a press waiting on its act stops waiting and shows it. */
    private onAsk;
    /** The press under way, while it waits for an answer. */
    private pressing;
    private started;
    private readAt;
    private reading;
    constructor(o: NodeBoardOptions);
    /** One request to the bridge, in this process; what it says of the workflow kept as the plugin keeps it. */
    private request;
    /** The board's start, once: the project, the language, the settings, the version; then what the record holds. */
    start(locale?: string): Promise<void>;
    /** The record read again: the board, the project's sessions, the practices and the rules, which other processes write. */
    private reread;
    /**
     * The questions this conversation's last turn registered (the ask tool, which this host's model calls through the
     * server and the record keeps until the person's next prompt) as the band's attention, as Claude Code keeps the ones
     * its turn registered; none left, the attention is spent.
     */
    private asksFromRecord;
    /** The rule tool, for the practice whose 改成规定 was pressed on this board. */
    rule(args: Record<string, unknown>): Promise<string>;
    /** The board as the web view draws it `columns` wide and `rows` high; what waited for it to show is taken with it. */
    view(columns: number, rows: number, locale?: string): Promise<WebBoard>;
    /** Until the press under way ends or puts a question: what the web view shows next either way. */
    private settle;
    /** A press on the web view: its act runs until it ends or puts a question to the person. */
    press(action: BoardAction): Promise<void>;
    /** The person's answer to the question put (undefined: they closed it); the press it held goes on until it ends or asks again. */
    answer(id: number, answer: string | undefined): Promise<void>;
    /** The dialog pane closed from the web view. */
    closeDialog(): Promise<void>;
}
/** The board beside a conversation, made the first time it is asked for; a conversation that moved to another checkout starts afresh. */
export declare function boardFor(o: NodeBoardOptions): NodeBoard;
