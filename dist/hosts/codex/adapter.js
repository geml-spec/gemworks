// `gemworks codex`: Gemworks's Codex adapter (spec §8.9). Codex runs one command
// hook per event — a fresh process each time — so there is no module keeping
// a policy between calls: each event opens the workspace through the bridge's
// own `handleRequest`, in this process, and decides with the same functions
// the Claude Code module decides with. SessionStart and UserPromptSubmit hand
// the model the stage text (`.geml/context.geml` `#current`) when it is not
// what it last read; PreToolUse refuses what the gate refuses, fills a tool's
// default parameters, and wraps a shell command whose exit status is evidence
// so the status comes back in its output; PostToolUse reads it back and asks
// `after`, whose new stage text reaches the model as developer context. What
// the model last read is kept per session under `PLUGIN_DATA` (Codex's data
// directory for the plugin), else the temp directory. A person cannot be
// asked from a hook, so a call the dictionary has no decision on goes
// through with a note saying so. The work loop (loop.ts) rides on the same
// events: the session's start tells the model the loop's tools and the flows'
// steps, and opens the GEML board when it has work on it; each prompt carries
// the work items on the way and the step's practices; a turn that changed
// things and reported no work item goes back once at its end; the board is
// written again at each prompt and each turn's end. Nothing here ends the
// session: an event the adapter cannot read, a project with no workflow, an
// error — exit 0, no output, the reason on stderr.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { handleRequest } from "../../bridge.js";
import { commandOf } from "../../core/command-line.js";
import { bindingOf, evidenceKeys, TOOLS_FILE } from "../../core/dictionary.js";
import { dictionaryPathOf } from "../../project-home.js";
import { CODEX_TOOLS } from "../../core/host-tools.js";
import { CONTEXT_DOC } from "../../core/layout.js";
import { isOwnTool } from "../../core/verb-specs.js";
import { exists, readText } from "../../host-fs.js";
import { afterNeeded, beforeDecision, paramsToFill } from "../../shell/fastpath.js";
import { contextOf, normalised } from "../../shell/readers.js";
import { allowCall, callOf, contextFor, denyCall, exitCodeIn, isWrapped, patchPaths, readEvent, unwrapCommand, wrapCommand } from "./hook.js";
import { currentTurn, decisionsContext, SESSIONS_PROMPT } from "../../core/session-log.js";
import { WORK_REMINDER } from "../../core/work.js";
import { boardHasWork, openBoardOnce, writeBoard } from "../../store/board.js";
import { coachFlowsAt, loopContext, loopPrompt, ruleHold } from "../../loop.js";
import { appendSession, commits, decisionsFor, hostLabel, recordAnswer, recordFile, recordPrompt } from "../../store/sessions.js";
import { noteSessionRoot } from "../hooked.js";
const NOTHING = { stdout: "", code: 0 };
function stateFileFor(env, session) {
    const dir = env["PLUGIN_DATA"] !== undefined && env["PLUGIN_DATA"] !== "" ? env["PLUGIN_DATA"] : join(tmpdir(), "gemworks-codex");
    return join(dir, `${session.replace(/[^A-Za-z0-9._-]/g, "_")}.json`);
}
function readState(file) {
    try {
        const v = JSON.parse(readFileSync(file, "utf8"));
        return { delivered: typeof v.delivered === "string" ? v.delivered : null, decisionsSeen: typeof v.decisionsSeen === "string" ? v.decisionsSeen : null, committed: v.committed === true, ...(v.acted === true ? { acted: true } : {}) };
    }
    catch {
        return { delivered: null, decisionsSeen: null, committed: false };
    }
}
function writeState(file, state) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(state), "utf8");
}
/** Whether a shell command's exit status is `tool` evidence: a key of it is bound to a use some `tool` variable reads. */
function speaksEvidence(policy, command) {
    const keys = evidenceKeys(command);
    if (keys === null)
        return false;
    const dict = { rows: policy.rows, diagnostics: [] };
    const evidence = new Set(policy.evidence);
    return keys.some((k) => { const row = bindingOf(dict, k); return row?.for !== undefined && evidence.has(row.for); });
}
/** A patch's path as the bridge wants it: project-relative, `/`-separated; undefined outside the project. */
function projectPath(root, path) {
    if (path === undefined)
        return undefined;
    const p = normalised(path);
    const base = normalised(root)?.replace(/\/+$/, "");
    if (p === undefined || base === undefined)
        return undefined;
    if (p.startsWith(`${base}/`))
        return p.slice(base.length + 1);
    if (p.startsWith("/") || /^[A-Z]:/.test(p))
        return undefined;
    return p === "" ? undefined : p;
}
const out = (o) => (o === undefined ? NOTHING : { stdout: `${JSON.stringify(o)}\n`, code: 0 });
export async function runCodex(text, env, platform = process.platform) {
    const ev = readEvent(text);
    if (ev === undefined)
        return NOTHING;
    const root = resolve(ev.cwd ?? process.cwd());
    const file = stateFileFor(env, ev.session_id ?? "codex");
    const state = readState(file);
    const ask = (op) => handleRequest({ v: 1, root, ...op });
    // The project's shared session record (store/sessions.ts): what fails to be written there is missed, never a broken hook.
    const sid = ev.session_id ?? "codex";
    const record = (f) => { try {
        f();
    }
    catch { /* the record misses this one */ } };
    // The session's project, where the MCP server finds it by the conversation a call names: Codex's board page names only
    // the thread (the same id as the hooks' session), and its turns name no workspace.
    if (ev.session_id !== undefined)
        noteSessionRoot("codex", ev.session_id, root);
    /** The stage text, when the model has not read this `item@rev` yet and the item is the session's current one. */
    const deliver = (event, status, always = false) => {
        const doc = join(root, CONTEXT_DOC);
        if (!exists(doc))
            return undefined;
        const seen = contextOf(readText(doc));
        if (seen === undefined || (!always && seen.key === state.delivered))
            return undefined;
        const item = status?.item;
        if (item === undefined || item.kind !== "item" || item.id !== seen.item)
            return undefined;
        state.delivered = seen.key;
        writeState(file, state);
        return contextFor(event, seen.text);
    };
    switch (ev.hook_event_name) {
        case "SessionStart": {
            record(() => { appendSession(root, "codex", sid, () => []); });
            // The work loop's standing instructions, with the flows' steps: every start, a compaction's and a /clear's too.
            let told = "";
            try {
                told = [SESSIONS_PROMPT, ...loopPrompt(coachFlowsAt(root))].join("\n\n");
            }
            catch { /* the tools' own descriptions say it */ }
            // The GEML board, beside the conversation, when a new session starts on a project with work on the way.
            if (ev.source === undefined || ev.source === "startup") {
                try {
                    if (boardHasWork(root))
                        openBoardOnce(root, sid);
                }
                catch { /* not opened this time */ }
            }
            const res = await ask({ op: "status" });
            let stage;
            if (res.ok && res.shell.status !== null) {
                // The git facts first: a PR merged or CI finished since the last session may move the stage now.
                const fresh = await ask({ op: "refresh" });
                stage = deliver("SessionStart", (fresh.ok ? fresh.shell.status : null) ?? res.shell.status, true)?.hookSpecificOutput.additionalContext;
            }
            const said = [stage, told].filter((x) => x !== undefined && x !== "").join("\n\n");
            return said === "" ? NOTHING : out(contextFor("SessionStart", said));
        }
        case "UserPromptSubmit": {
            // The prompt into the record; the other sessions' decisions not yet read beside it.
            let shared;
            record(() => {
                const now = new Date().toISOString();
                if (ev.prompt !== undefined && ev.prompt.trim() !== "")
                    recordPrompt(root, "codex", sid, ev.prompt, now);
                const fresh = decisionsFor(root, sid, state.decisionsSeen, now);
                state.decisionsSeen = now;
                writeState(file, state);
                if (fresh.length > 0)
                    shared = decisionsContext(fresh, (d) => `${hostLabel(d.host)}${d.branch !== undefined ? ` · ${d.branch}` : ""}，${new Date(d.at).toTimeString().slice(0, 5)}`);
            });
            // A new turn: nothing changed in it yet. The board says the last turn's questions are answered.
            if (state.acted === true) {
                state.acted = false;
                record(() => writeState(file, state));
            }
            record(() => { writeBoard(root); });
            // The work items on the way and the practices of the step this session's item stands at.
            let loop = [];
            try {
                loop = loopContext(root, sid);
            }
            catch { /* the model reports them anew */ }
            const res = await ask({ op: "status" });
            const stage = res.ok && res.shell.status !== null ? deliver("UserPromptSubmit", res.shell.status) : undefined;
            const said = [stage?.hookSpecificOutput.additionalContext, shared, ...loop].filter((x) => x !== undefined && x !== "");
            return said.length === 0 ? NOTHING : out(contextFor("UserPromptSubmit", said.join("\n\n")));
        }
        case "PreToolUse": {
            const tool = ev.tool_name;
            if (tool === undefined || isOwnTool(tool))
                return NOTHING;
            const input = ev.tool_input ?? {};
            const call = callOf(tool, input);
            // A rule of the light flows holds the call, workflow or none (loop.ts ruleHold); apply_patch is read as Edit.
            const held = ruleHold(root, sid, call.tool, call.input, CODEX_TOOLS);
            if (held !== undefined)
                return out(denyCall(held));
            const res = await ask({ op: "status" });
            if (!res.ok || res.shell.policy === null)
                return NOTHING;
            const { policy, status } = res.shell;
            const dictionary = status !== null ? dictionaryPathOf(status.workflow.path).split("\\").join("/") : TOOLS_FILE;
            let context;
            const decision = beforeDecision(policy, call);
            // The file-writing tools are no preference over one another (beforeDecision): apply_patch is taken as Edit is.
            if (decision.kind === "prefer")
                context = `[gemworks] ${decision.use}'s preferred tool is ${decision.preferred}; this call uses ${decision.key}.`;
            else if (decision.kind === "consult") {
                const before = await ask({ op: "before", tool, callId: ev.tool_use_id ?? "codex", input: call.input, cwd: root, ...(decision.waived !== undefined ? { waived: decision.waived } : {}) });
                if (before.ok && before.refusal !== undefined)
                    return out(denyCall(before.refusal));
            }
            let updated;
            const fill = paramsToFill(policy, call);
            if (fill !== undefined)
                updated = { ...input, ...fill };
            // A shell command whose exit status is evidence prints it last, since Codex's result does not carry it. Not on Windows: the wrapper is POSIX shell.
            const command = CODEX_TOOLS.run.includes(tool) ? commandOf(input) : undefined;
            if (command !== undefined && policy.active && platform !== "win32" && !isWrapped(command) && speaksEvidence(policy, command))
                updated = { ...(updated ?? input), command: wrapCommand(command) };
            return out(allowCall(updated, context));
        }
        case "PostToolUse": {
            const tool = ev.tool_name;
            if (tool === undefined || isOwnTool(tool))
                return NOTHING;
            // Codex reports the command as it ran it — wrapped, when PreToolUse wrapped it; the journal records the command itself.
            const given = ev.tool_input ?? {};
            const raw = CODEX_TOOLS.run.includes(tool) ? commandOf(given) : undefined;
            const input = raw !== undefined && isWrapped(raw) ? { ...given, command: unwrapCommand(raw) } : given;
            const call = callOf(tool, input);
            // What the call made, into the record: the files a patch wrote; a commit, read at the turn's end.
            record(() => {
                if (CODEX_TOOLS.write.includes(tool))
                    for (const p of patchPaths(typeof input["command"] === "string" ? input["command"] : "")) {
                        const path = projectPath(root, p);
                        if (path !== undefined)
                            recordFile(root, "codex", sid, path);
                    }
                const command = CODEX_TOOLS.run.includes(tool) ? commandOf(input) : undefined;
                if (command !== undefined && commits(command) && !state.committed) {
                    state.committed = true;
                    writeState(file, state);
                }
                if ((CODEX_TOOLS.write.includes(tool) || CODEX_TOOLS.run.includes(tool)) && state.acted !== true) {
                    state.acted = true;
                    writeState(file, state);
                }
            });
            const res = await ask({ op: "status" });
            if (!res.ok || res.shell.policy === null)
                return NOTHING;
            const exitCode = CODEX_TOOLS.run.includes(tool) ? exitCodeIn(ev.tool_response) : undefined;
            const wrotePath = CODEX_TOOLS.write.includes(tool) ? projectPath(root, patchPaths(typeof input["command"] === "string" ? input["command"] : "")[0]) : undefined;
            const isError = typeof exitCode === "number" && exitCode !== 0;
            if (!afterNeeded(res.shell.policy, call, { isError, gitOperation: false, consulted: false, ...(exitCode !== undefined ? { exitCode } : {}), ...(wrotePath !== undefined ? { wrotePath } : {}) }))
                return NOTHING;
            const after = await ask({
                op: "after", tool, callId: ev.tool_use_id ?? "codex", input: call.input, isError, gitOperation: false, cwd: root,
                ...(exitCode !== undefined ? { exitCode } : {}), ...(wrotePath !== undefined ? { wrotePath } : {}), ...(state.delivered !== null ? { delivered: state.delivered } : {}),
            });
            if (!after.ok || after.context === undefined)
                return NOTHING;
            if (after.shell.contextKey !== null) {
                state.delivered = after.shell.contextKey;
                writeState(file, state);
            }
            return out(contextFor("PostToolUse", after.handoff !== undefined ? `${after.handoff}\n${after.context}` : after.context));
        }
        // The turn's end. One that changed things and reported no work item goes back once to report it (the record
        // unread counts as reported: the reminder never comes from Gemworks' own failure). Else its answer and the commits
        // a command in it made go into the record, and the board is written again; nothing is said back.
        case "Stop": {
            if (state.acted === true && ev.stop_hook_active !== true) {
                state.acted = false;
                let reported = true;
                record(() => {
                    writeState(file, state);
                    const events = appendSession(root, "codex", sid, () => []);
                    const turn = currentTurn(events);
                    reported = events.some((e) => e.t === "item" && e.turn === turn) || coachFlowsAt(root).length === 0;
                });
                if (!reported)
                    return { stdout: `${JSON.stringify({ decision: "block", reason: WORK_REMINDER })}\n`, code: 0 };
            }
            record(() => { writeBoard(root); });
            record(() => {
                recordAnswer(root, "codex", sid, ev.last_assistant_message ?? "", state.committed);
                if (state.committed) {
                    state.committed = false;
                    writeState(file, state);
                }
            });
            return NOTHING;
        }
        default:
            return NOTHING;
    }
}
