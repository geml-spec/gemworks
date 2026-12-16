// The board's host where the board runs beside Node rather than in Claude Code's plugin engine: a server a host's web
// view asks (Antigravity's side pane, an MCP App), one board per conversation. The board's logic (shell/board-app.ts)
// is the same as Claude Code's; what differs is only what the host can do (`can`) and how each of the engine's calls is
// done here:
//
// - what the board keeps lives in this process, by slot, for as long as the server runs; what outlives it (settings,
//   usage, dismissed notices) in a store file under ~/.gemworks/<host>/;
// - a request goes to the bridge in this process (bridge.ts handleRequest), not to a child;
// - the toasts, the words a press says in the conversation or gives to the model, and a question put to the person wait
//   here until the web view asks for the board again (view): it shows the toasts, says the words through its host, and
//   asks the question in its own dialog, whose answer comes back with `answer`;
// - a pane opened is only remembered: the web view is the board, and shows the dialog pane over it while it is open.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { handleRequest } from "../bridge.js";
import { settingsFrom } from "./claude-code/settings.js";
import type { BoardAction, Dialog } from "../shell/actions.js";
import { BOARD_ID, DIALOG_ID } from "../shell/board.js";
import type { BoardRow } from "../shell/board.js";
import { act, bandNow, writeRule, boardView, coachFlows, dialogRows, loadBoard, loadFacts, loadGrowth, loadProjectSessions, loadStored, readShell, reasonOf, restoreFromLog, STORE_SETTINGS, wordsNow } from "../shell/board-app.js";
import type { BandNow, BoardView, PaneRoom } from "../shell/board-app.js";
import type { BoardHost, FsEntry, HostCan } from "../shell/board-host.js";
import { attentionSlot, dialogSlot, lastFileSlot, projectSessionsSlot, localeSlot, practicesSlot, problemSlot, read, rootSlot, sessionsDirSlot, settingsSlot, shellSlot, todoSlot, update, versionSlot } from "../shell/board-state.js";
import type { Slot } from "../shell/board-state.js";
import type { BridgeOp, BridgeRequest, BridgeResponse } from "../shell/protocol.js";
import { NO_MEMORY } from "../shell/attention.js";
import type { Attention } from "../shell/board-app.js";
import type { SessionSummary } from "../core/session-log.js";
import { BRIDGE_TIMEOUT_MS } from "../shell/protocol.js";

/** What a web view can do where its host is an MCP Apps host: no prompt box to fill, no clipboard, no model, no scroll, no screenshot. */
export const WEB_CAN: HostCan = Object.freeze({ fill: false, copy: false, model: false, scroll: false, capture: false, critique: false, edit: false });

/**
 * How a plugin installed as a clone of the plugin branch is updated, in a terminal: the branch's newest commit fetched alone,
 * and the folder moved to it. Only for the shallow clone `agy plugin install` makes: a development checkout is a full clone,
 * which a fetch with --depth would make shallow, even when it sits on the plugin branch. The move is `reset --keep`, so a
 * file the person changed stops it instead of being overwritten. None for a folder that is no such clone, such as one a
 * marketplace installed and its host updates, or a path that would not survive being quoted.
 */
export function gitUpdate(root: string): string[] {
  if (/["$`]/.test(root)) return [];
  let head: string;
  try { head = readFileSync(join(root, ".git", "HEAD"), "utf8"); } catch { return []; }
  if (head.trim() !== "ref: refs/heads/plugin") return [];
  if (!existsSync(join(root, ".git", "shallow"))) return [];
  const at = `git -C "${root}"`;
  return [`${at} fetch --depth 1 origin plugin`, `${at} reset --keep FETCH_HEAD`];
}

/** The surface the board's rows are built for: one that draws pictures, as the desktop does. */
export const WEB_SURFACE = "web";

/** How often a view reads the record again: the hooks and the model's tools write it from other processes. */
const FRESH_MS = 3_000;

/** Words a press handed on: said in the conversation as the person's (`say`), or given to the model with their next message (`draft`). */
export interface Told { readonly as: "say" | "draft"; readonly text: string }

/** A question put to the person, waiting for their answer from the web view. */
export interface Asking { readonly id: number; readonly question: string; readonly options: readonly string[]; readonly header?: string }

/** The board as the web view draws it, with what waits for it to show, say or ask. */
export interface WebBoard extends BoardView {
  readonly version: string;
  /** The band's line, as Claude Code shows it above the prompt: here at the top of the board. */
  readonly band?: BandNow;
  readonly dialog?: { readonly title: string; readonly rows: BoardRow[] };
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

/** A store kept as one JSON file, written whole through a temporary file, read on every get (another window's server writes it too). */
function fileStore(path: string): BoardHost["store"] {
  const readAll = (): Record<string, unknown> => {
    try {
      const v = JSON.parse(readFileSync(path, "utf8")) as unknown;
      return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };
  const writeAll = (all: Record<string, unknown>): void => {
    mkdirSync(dirname(path), { recursive: true });
    const tmp = `${path}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(all), "utf8");
    renameSync(tmp, path);
  };
  return {
    get: async (key) => (Object.hasOwn(readAll(), key) ? readAll()[key] : undefined),
    set: async (key, value) => { const all = readAll(); all[key] = value; writeAll(all); },
    delete: async (key) => { const all = readAll(); delete all[key]; writeAll(all); },
  };
}

/** A command by its words, never through a shell: its exit code and what it printed, killed past its time. */
function run(argv: readonly string[], o: { cwd?: string; stdin?: string; timeoutMs?: number } = {}): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const [cmd, ...args] = argv;
    if (cmd === undefined) { reject(new Error("no command")); return; }
    const child = spawn(cmd, args, { cwd: o.cwd, shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = o.timeoutMs !== undefined ? setTimeout(() => { child.kill(); reject(new Error(`timed out after ${o.timeoutMs} ms`)); }, o.timeoutMs) : undefined;
    timer?.unref();
    child.stdout.on("data", (b: Buffer) => { stdout += b.toString("utf8"); });
    child.stderr.on("data", (b: Buffer) => { stderr += b.toString("utf8"); });
    child.on("error", (e) => { if (timer !== undefined) clearTimeout(timer); reject(e); });
    child.on("close", (code) => { if (timer !== undefined) clearTimeout(timer); resolve({ exitCode: code ?? -1, stdout, stderr }); });
    child.stdin.end(o.stdin ?? "");
  });
}

/** A promise that settles as `work` does, or with undefined once `ms` passed. */
function within<V>(ms: number, work: Promise<V>): Promise<V | undefined> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(undefined), ms);
    timer.unref();
    work.then((v) => { clearTimeout(timer); resolve(v); }, (e: unknown) => { clearTimeout(timer); reject(e); });
  });
}

/** One conversation's board: the host the board's logic runs on, and what waits for the web view. */
export class NodeBoard {
  readonly host: BoardHost;
  private readonly values = new Map<string, unknown>();
  private readonly panes = new Map<string, string>();
  private toasts: string[] = [];
  private told: Told[] = [];
  private asking: (Asking & { settle: (answer: string | undefined) => void }) | undefined;
  private asks = 0;
  /** Each is called once when a question is put: a press waiting on its act stops waiting and shows it. */
  private onAsk: (() => void)[] = [];
  /** The press under way, while it waits for an answer. */
  private pressing: Promise<void> | undefined;
  private started: Promise<void> | undefined;
  private readAt = 0;
  private reading: Promise<void> | undefined;

  constructor(private readonly o: NodeBoardOptions) {
    const self = this;
    const state: BoardHost["state"] = {
      read: async <T>(slot: Slot<T>): Promise<T> => (self.values.has(slot.ref.key) ? (self.values.get(slot.ref.key) as T) : slot.initial),
      update: async <T>(slot: Slot<T>, change: (value: T) => T): Promise<T> => {
        const was = self.values.has(slot.ref.key) ? (self.values.get(slot.ref.key) as T) : slot.initial;
        const now = change(was);
        self.values.set(slot.ref.key, now);
        return now;
      },
    };
    const fs: BoardHost["fs"] = {
      read: async (path) => readFileSync(path, "utf8"),
      write: async (path, text) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text, "utf8"); },
      exists: async (path) => existsSync(path),
      list: async (dir) => readdirSync(dir, { withFileTypes: true }).map((d): FsEntry => {
        let size = 0, mtimeMs = 0;
        try { const s = statSync(join(dir, d.name)); size = s.size; mtimeMs = s.mtimeMs; } catch { /* gone */ }
        return { name: d.name, kind: d.isDirectory() ? "directory" : d.isFile() ? "file" : "other", size, mtimeMs };
      }),
      stat: async (path) => { const s = statSync(path); return { size: s.size, mtimeMs: s.mtimeMs }; },
    };
    const ui: BoardHost["ui"] = {
      toast: (text) => { self.toasts.push(text); },
      ask: (question, options) => new Promise<string>((resolve, reject) => {
        const given = options as { options?: unknown; header?: unknown } | readonly unknown[];
        const list = (Array.isArray(given) ? given : Array.isArray((given as { options?: unknown }).options) ? (given as { options: unknown[] }).options : []).map(String);
        const header = !Array.isArray(given) && typeof (given as { header?: unknown }).header === "string" ? (given as { header: string }).header : undefined;
        // One question at a time: a second put while the first waits ends the first unanswered.
        self.asking?.settle(undefined);
        const id = ++self.asks;
        self.asking = {
          id, question, options: list, ...(header !== undefined ? { header } : {}),
          settle: (answer) => { self.asking = undefined; if (answer === undefined) reject(new Error("not answered")); else resolve(answer); },
        };
        const waiting = self.onAsk;
        self.onAsk = [];
        for (const f of waiting) f();
      }),
      open: async (p: { id: string; title?: string }) => { self.panes.set(p.id, p.title ?? ""); return { isPlaced: true }; },
      close: async (p) => { self.panes.delete(p.id); },
      copy: async () => ({ isCopied: false, reason: "clipboard" }),
      notify: async () => undefined,
      invalidate: () => undefined,
      log: () => undefined,
      scroll: async () => { throw new Error("this host does not scroll its conversation"); },
      panes: async () => [{ id: BOARD_ID }, ...[...self.panes.keys()].filter((id) => id !== BOARD_ID).map((id) => ({ id }))],
    };
    this.host = {
      host: o.host,
      can: o.can ?? WEB_CAN,
      state,
      fs,
      clock: {
        now: async () => Date.now(),
        after: (ms, fn) => { const t = setTimeout(fn, ms); t.unref(); return t; },
        sleep: (ms, so) => new Promise((resolve, reject) => {
          const t = setTimeout(resolve, ms);
          so?.signal?.addEventListener("abort", () => { clearTimeout(t); reject(new Error("aborted")); }, { once: true });
        }),
      },
      env: { get: async (name) => process.env[name] },
      plugin: { root: o.pluginRoot, update: gitUpdate(o.pluginRoot) },
      session: { id: async () => o.session },
      store: fileStore(join(o.home ?? join(homedir(), ".gemworks"), o.host, "store.json")),
      prompt: {
        fill: async (f) => {
          // A slash command over the draft is Claude Code's own: here it would be sent as words.
          if (f.mode === "replace") return { isFilled: false };
          self.told.push({ as: f.as ?? "say", text: f.text.replace(/\n+$/, "") });
          return { isFilled: true };
        },
      },
      process: { run: (argv, ro?: { cwd?: string; stdin?: string; timeoutMs?: number }) => run(argv, ro) },
      model: { complete: async () => { throw new Error("this host offers no model to the board"); } },
      ui,
      request: (op, timeoutMs, onFile) => self.request(op, timeoutMs, onFile),
      restart: async () => undefined,
    };
  }

  /** One request to the bridge, in this process; what it says of the workflow kept as the plugin keeps it. */
  private async request(op: BridgeOp, timeoutMs: number = BRIDGE_TIMEOUT_MS, onFile?: string): Promise<BridgeResponse | undefined> {
    const $ = this.host;
    const root = await read($, rootSlot);
    if (root === null) return undefined;
    const lastFile = onFile ?? (await read($, lastFileSlot));
    const gh = (await readShell($))?.status?.gh;
    const req = { v: 1, root, ...(lastFile !== null ? { lastFile } : {}), ...(gh ? { gh } : {}), ...op } as BridgeRequest;
    let res: BridgeResponse | undefined;
    try {
      res = await within(timeoutMs, handleRequest(req));
    } catch (e) {
      await update($, problemSlot, () => `gemworks：${reasonOf(e)}`);
      return undefined;
    }
    if (res === undefined) return undefined;
    // An answer without a shell is a request that failed: the last shell stays, and the board says what went wrong.
    const failed = !res.ok && res.shell === undefined ? res.error.replace(/^gemworks: /, "") : null;
    await update($, problemSlot, () => (failed !== null ? `gemworks：${failed}` : null));
    const shell = res.shell;
    if (shell !== undefined) await update($, shellSlot, () => shell as never);
    if (res.ok && res.todo !== undefined) { const todo = res.todo; await update($, todoSlot, () => todo as never); }
    // The stage moved, or a verb ran: the board is read again at the next view.
    if (op.op === "verb" || op.op === "advance" || op.op === "learn") this.readAt = 0;
    return res;
  }

  /** The board's start, once: the project, the language, the settings, the version; then what the record holds. */
  start(locale?: string): Promise<void> {
    this.started ??= (async () => {
      const $ = this.host;
      await update($, rootSlot, () => this.o.root);
      if (locale !== undefined && locale !== "") await update($, localeSlot, () => locale);
      await update($, versionSlot, () => this.o.version);
      try { const stored = await $.store.get(STORE_SETTINGS); await update($, settingsSlot, () => settingsFrom(stored) as never); } catch { /* the defaults */ }
      await loadStored($).catch(() => undefined);
      const res = await $.request({ op: "status", migrate: true }).catch(() => undefined);
      if (res?.ok === true) {
        const dir = res.sessions;
        if (dir !== undefined) await update($, sessionsDirSlot, () => dir);
        if (res.practices !== undefined) { const p = res.practices; await update($, practicesSlot, () => p as never); }
      }
      await Promise.all([coachFlows($), loadGrowth($), loadFacts($)].map((p) => Promise.resolve(p).catch(() => undefined)));
      await this.reread();
    })();
    return this.started;
  }

  /** The record read again: the board, the project's sessions, the practices and the rules, which other processes write. */
  private reread(): Promise<void> {
    this.reading ??= (async () => {
      const $ = this.host;
      try {
        // The practices, rules and proposals the model records through this server while the board is open: read again too.
        const res = await $.request({ op: "status" }).catch(() => undefined);
        if (res?.ok === true && res.practices !== undefined) { const p = res.practices; await update($, practicesSlot, () => p as never); }
        // This conversation's turns are the ones its hooks wrote in the record: read back with the rest.
        await Promise.all([loadBoard($), loadProjectSessions($), restoreFromLog($), loadGrowth($)].map((p) => Promise.resolve(p).catch(() => undefined)));
        await this.asksFromRecord().catch(() => undefined);
      } finally {
        this.readAt = Date.now();
        this.reading = undefined;
      }
    })();
    return this.reading;
  }

  /**
   * The questions this conversation's last turn registered (the ask tool, which this host's model calls through the
   * server and the record keeps until the person's next prompt) as the band's attention, as Claude Code keeps the ones
   * its turn registered; none left, the attention is spent.
   */
  private async asksFromRecord(): Promise<void> {
    const $ = this.host;
    const own = ((await read($, projectSessionsSlot)) as unknown as SessionSummary[] | null)?.find((x) => x.id === this.o.session);
    const asks = (own?.asks ?? []).map((q) => ({ question: q.question, options: [...q.options], ...(q.recommended !== undefined ? { recommended: q.recommended } : {}), ...(q.item !== undefined ? { item: q.item } : {}), at: q.at }));
    const was = (await read($, attentionSlot)) as unknown as Attention | null;
    if (asks.length === 0) {
      if (was !== null && !was.consumed && (was.asks?.length ?? 0) > 0) await update($, attentionSlot, () => ({ ...was, consumed: true }) as never);
      return;
    }
    if (was !== null && JSON.stringify(was.asks ?? []) === JSON.stringify(asks)) return;
    const at = Date.parse(asks[asks.length - 1]?.at ?? "") || Date.now();
    const next: Attention = { reply: "", replyAt: at, memory: was?.memory ?? NO_MEMORY, consumed: false, asks };
    await update($, attentionSlot, () => next as never);
  }

  /** The rule tool, for the practice whose 改成规定 was pressed on this board. */
  async rule(args: Record<string, unknown>): Promise<string> {
    await this.start();
    return writeRule(this.host, args);
  }

  /** The board as the web view draws it `columns` wide and `rows` high; what waited for it to show is taken with it. */
  async view(columns: number, rows: number, locale?: string): Promise<WebBoard> {
    await this.start(locale);
    const $ = this.host;
    if (locale !== undefined && locale !== "" && (await read($, localeSlot)) !== locale) await update($, localeSlot, () => locale);
    if (this.pressing === undefined && Date.now() - this.readAt >= FRESH_MS) await this.reread();
    const t = await wordsNow($);
    const room: PaneRoom = { surface: WEB_SURFACE, props: { bodyColumns: columns, scroll: { bodyRows: rows } } };
    const [board, band] = await Promise.all([boardView($, room, t), bandNow($, t, { gap: null, retrying: false }).catch(() => undefined)]);
    let dialog: WebBoard["dialog"];
    const dialogOf = (await read($, dialogSlot)) as Dialog | null;
    if (dialogOf !== null && this.panes.has(DIALOG_ID)) {
      try { dialog = { title: this.panes.get(DIALOG_ID) ?? "", rows: await dialogRows($, t, dialogOf, columns, WEB_SURFACE) }; } catch (e) { dialog = { title: this.panes.get(DIALOG_ID) ?? "", rows: [{ kind: "text", text: `gemworks：${reasonOf(e)}`, tone: "error" }] }; }
    }
    const toasts = this.toasts;
    const told = this.told;
    this.toasts = [];
    this.told = [];
    const asking = this.asking !== undefined ? { id: this.asking.id, question: this.asking.question, options: this.asking.options, ...(this.asking.header !== undefined ? { header: this.asking.header } : {}) } : undefined;
    return { ...board, version: this.o.version, ...(band !== undefined ? { band } : {}), ...(dialog !== undefined ? { dialog } : {}), toasts, told, ...(asking !== undefined ? { asking } : {}) };
  }

  /** Until the press under way ends or puts a question: what the web view shows next either way. */
  private async settle(): Promise<void> {
    const pressing = this.pressing;
    if (pressing === undefined) return;
    const asked = new Promise<void>((resolve) => { this.onAsk.push(resolve); });
    await Promise.race([pressing, asked]);
  }

  /** A press on the web view: its act runs until it ends or puts a question to the person. */
  async press(action: BoardAction): Promise<void> {
    await this.start();
    if (this.pressing !== undefined) { this.toasts.push((await wordsNow(this.host))("上一个操作还在等你回答")); return; }
    this.pressing = act(this.host, action, WEB_SURFACE)
      .catch((e: unknown) => { this.toasts.push(`gemworks：${reasonOf(e)}`); })
      .finally(() => { this.pressing = undefined; this.readAt = 0; });
    await this.settle();
  }

  /** The person's answer to the question put (undefined: they closed it); the press it held goes on until it ends or asks again. */
  async answer(id: number, answer: string | undefined): Promise<void> {
    if (this.asking === undefined || this.asking.id !== id) return;
    this.asking.settle(answer);
    await this.settle();
  }

  /** The dialog pane closed from the web view. */
  async closeDialog(): Promise<void> {
    await this.press({ op: "dialog", dialog: null });
  }
}

/** The boards this process keeps, one per conversation. */
const boards = new Map<string, NodeBoard>();

/** The board beside a conversation, made the first time it is asked for; a conversation that moved to another checkout starts afresh. */
export function boardFor(o: NodeBoardOptions): NodeBoard {
  const key = `${o.host}\u0000${o.session}`;
  const was = boards.get(key);
  if (was !== undefined && (was as unknown as { o: NodeBoardOptions }).o.root === o.root) return was;
  const made = new NodeBoard(o);
  boards.set(key, made);
  return made;
}
