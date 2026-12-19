// What the board's logic (board-app.ts) asks of the host it runs under: the plugin engine's calls, named as Claude
// Code's engine names them, so the logic reads the same under every host, and the bridge to the Node side.
//
// Claude Code's hooks module makes one of its engine, each call a closure over `$` (hooks/register.tsx hostOf): the
// engine itself never leaves that file. A host whose board runs beside Node makes one of Node's (hosts/node-board.ts).
// A call a host cannot make rejects, or is missing where the type says so, and the logic, written for an engine whose
// calls may fail, carries on without it; what the board offers to press follows what the host can do (`can`).
import type { BridgeOp, BridgeResponse } from "./protocol.js";
import type { Slot } from "./board-state.js";

/** What the engine answers where its shape is its own (a prompt filled, a copy placed, a pane opened): read as the engine gives it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Engine = any;

/** A directory's entry, as the engine lists it. */
export interface FsEntry { readonly name: string; readonly kind: string; readonly size: number; readonly mtimeMs: number }

/** What a host can do that not every host can: the board leaves out what it cannot. */
export interface HostCan {
  /** Put words in the prompt box without sending them (else they are sent as the person's message). */
  readonly fill: boolean;
  /** Copy to the clipboard. */
  readonly copy: boolean;
  /** Ask a model for a short completion (the ledger's labels, a question's judge). */
  readonly model: boolean;
  /** Scroll the conversation to a prompt. */
  readonly scroll: boolean;
  /** Take a screenshot. */
  readonly capture: boolean;
  /** Send a work item's critique to reviewers in the background (Claude Code's subagents). */
  readonly critique: boolean;
  /** Split a conversation or take turns out of it (Claude Code's transcripts, through its split-session skill). */
  readonly edit: boolean;
  /**
   * The rules this board keeps are the ones its host's calls are held by (the Claude Code module, which judges a call
   * from what it keeps). Elsewhere a hook reads the rules files at every call and the board only draws them, so the
   * board shows what the files hold and never rules it kept from before.
   */
  readonly holds?: boolean;
}

export interface BoardHost {
  /** The host's name in the project's session record (session-log.ts logName): its sessions' logs are under it. */
  readonly host: string;
  readonly can: HostCan;
  readonly state: {
    read<T>(slot: Slot<T>): Promise<T>;
    update<T>(slot: Slot<T>, change: (value: T) => T): Promise<T>;
  };
  readonly fs: {
    read(path: string): Promise<unknown>;
    write(path: string, text: string): Promise<unknown>;
    exists(path: string): Promise<boolean>;
    list(dir: string): Promise<readonly FsEntry[]>;
    stat(path: string): Promise<{ readonly size: number; readonly mtimeMs: number }>;
  };
  readonly clock: {
    now(): Promise<number>;
    after(ms: number, fn: () => void): unknown;
    sleep(ms: number, o?: { signal?: AbortSignal }): Promise<unknown>;
  };
  /** The person's home, as the two systems name it: the only variables the board reads. */
  readonly env: { get(name: "HOME" | "USERPROFILE"): Promise<string | undefined> };
  /**
   * Where the plugin's own files are (its skills' scripts), and the commands that update it where it is installed, each run
   * in a terminal in turn: none when the host updates it itself.
   */
  readonly plugin: { readonly root: string; readonly update: readonly string[] };
  readonly session: { id(): Promise<string> };
  /** What the host keeps for the plugin across sessions: settings, usage, dismissed notices. */
  readonly store: {
    get(key: string): Promise<unknown>;
    set(key: string, value: Engine): Promise<unknown>;
    delete(key: string): Promise<unknown>;
  };
  /**
   * Words put in the prompt box for the person to send. A host with no box (`can.fill` false) says them in the
   * conversation as the person's message instead, or, `as: "draft"` (words the person goes on from), gives them to the
   * model with their next message; it fills no `replace` (a slash command is its host's own).
   */
  readonly prompt: {
    fill(o: { text: string; mode: "insert" | "replace"; as?: "say" | "draft" }): Promise<Engine>;
    /** Words sent at once as the person's own, for the press they made (`consent`); a host that cannot leaves it out. */
    submit?(o: { text: string; consent: string }): Promise<unknown>;
  };
  readonly process: { run(argv: readonly string[], o?: Engine): Promise<Engine> };
  readonly model: { complete(o: Engine): Promise<Engine> };
  readonly ui: {
    toast(text: string): unknown;
    ask(question: string, options: Engine): Promise<string>;
    open(o: Engine): Promise<Engine>;
    close(o: { id: string }): Promise<unknown>;
    copy(o: { text: string; surface?: never }): Promise<Engine>;
    notify(text: string, o?: { title?: string }): Promise<unknown>;
    invalidate(hook: "ui.render"): unknown;
    log(text: string): unknown;
    scroll(o: Engine): Promise<Engine>;
    panes(): Promise<readonly { readonly id: string }[]>;
  };
  /** One request to the Node side (src/bridge.ts); undefined when it could not be asked. `onFile`: the work item's file it acts on. */
  request(op: BridgeOp, timeoutMs?: number, onFile?: string): Promise<BridgeResponse | undefined>;
  /** The bridge started again after a failure. */
  restart(): Promise<void>;
}
