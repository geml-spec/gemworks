#!/usr/bin/env node
// gemworks — offline verbs over workflows and journals, the project verbs a
// person uses beside an agent (init, use, status, mark, unmark, advance,
// rollback), and `run`, which is the one verb that reaches outside this
// package (it starts dsh).
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { exists, readText, realPath } from "./host-fs.js";
import { FLOW_FILE, GEML_DIR, WORKFLOWS_DIR } from "./core/layout.js";
import { run as runTask } from "./hosts/dsh/launch.js";
import { loadStatechart, hasErrors } from "./core/statechart.js";
import { TOOLS_FILE } from "./core/dictionary.js";
import { readDictionary } from "./core/dictionary-file.js";
import { dictionaryPathOf, homeOf, installedWorkflows, migrateLayout } from "./project-home.js";
import { NO_TOOLS } from "./core/host-tools.js";
import { readJournal, renderJournalMarkdown, verifyJournal } from "./core/journal.js";
import { canonical } from "./core/snapshot.js";
import { addWorkflow, useWorkflow } from "./project.js";
import { answerServed, handleRequest } from "./bridge.js";
import { runCodex } from "./hosts/codex/adapter.js";
import { installAntigravity, runAntigravity } from "./hosts/antigravity/adapter.js";
import { installCursor, runCursor } from "./hosts/cursor/adapter.js";
import { installQwen, runQwen } from "./hosts/qwen/adapter.js";
import { installOpencode, runOpencode } from "./hosts/opencode/adapter.js";
import { installDevin, runDevin } from "./hosts/devin/adapter.js";
import { installTrae, mcpEntry as traeMcpEntry, runTrae } from "./hosts/trae/adapter.js";
import { installKiro, runKiro } from "./hosts/kiro/adapter.js";
import { serveMcp } from "./mcp.js";
import { decodeRequest } from "./shell/protocol.js";
import { docReader, openWorkspace, resolvePromptRef, resolveWorkflow } from "./workspace.js";
import { defaultPeriods, LABEL_GUIDE, localDay, parsePeriod, report, reportText } from "./core/corrections.js";
import { addLabelled, labelledRows, readLedger, recordedUnlabelled, unlabelledPrompts } from "./store/corrections.js";
import { readSessions } from "./store/sessions.js";
import { cellWidth } from "./shell/band.js";
const USAGE = [
    "usage: gemworks <check|snapshot|verify|export|init|use|migrate|status|mark|unmark|advance|pause|resume|rollback|run|hook|mcp> ...",
    "  check <workflow.geml>                   static checks of the workflow and its tool dictionary (exit 1 on errors)",
    "  snapshot <journal.geml> [--json]        the last revision",
    "  verify <journal.geml> [--workflow f]    hash chain and consistency",
    "  export <journal.geml> --to md           revision table with per-step diffs",
    "  init [dir] [--template coding|dev|matter|video] [--no-activate]  write a bundled workflow into .geml/workflows/",
    "  use <workflow>                          make a workflow the default for new work items",
    "  migrate                                 move the earlier layout (a workflow directory in the checkout) into the project's home",
    "  status [--json]                         the work item, the stage, its variables and next steps",
    "  mark <variable> | unmark <variable>     a person ticks or clears a variable whose source is a person",
    "  advance <state>                         a person moves the workflow",
    "  pause | resume                          a person holds the work item (evidence is recorded, nothing moves) or lets it go",
    "  rollback [<rev>|checkpoint]             a person restores an earlier revision's state and variables",
    "  run [--profile name] <task>             add the bundle to a dsh profile and run the task there",
    "  hook                                    the Claude Code bridge: one JSON request on stdin, one answer on stdout",
    "  codex                                   the Codex hook: one event on stdin, its answer on stdout (exit 0 always)",
    "  antigravity <Event> | install           the Antigravity editor's hook (one event on stdin), or put its hooks and MCP server in place",
    "  cursor [install]                        Cursor's hook (one event on stdin, its answer on stdout, exit 0 always), or put its hooks and MCP server in place",
    "  qwen [install]                          Qwen Code's hook (one event on stdin, its answer on stdout, exit 0 always), or put its hooks and MCP server in place",
    "  opencode [install]                      what OpenCode's Gemworks plugin asks (one event on stdin, the answer on stdout, exit 0 always), or put the plugin in place",
    "  devin [install]                         Devin's hook, Devin Desktop (formerly Windsurf) and the CLI (one event on stdin, its answer on stdout), or put its hooks and MCP server in place",
    "  trae [install]                          TRAE's hook (one event on stdin, its answer on stdout, exit 0 always), or put its hooks in place and print its MCP server's entry",
    "  kiro [install [dir]]                    Kiro's hook, IDE and CLI V3 (one event on stdin, its answer on stdout), or put its hooks (and dir's) and MCP server in place",
    "  mcp [--host h] [--root dir]             the model's tools over stdio MCP (host default: mcp)",
    "  corrections [--baseline a..b] [--trial a..b] [--since day] [--by work] [--json]",
    "                                          how often you corrected the agent, per 100 prompts, by kind and by week",
    "  corrections guide | pending [--limit n] | label [file] [--import]",
    "                                          the labelling guide; your prompts not labelled yet (JSONL); labels written back",
].join("\n");
function flag(args, name) {
    const i = args.indexOf(name);
    if (i < 0)
        return undefined;
    const value = args[i + 1];
    if (value === undefined || value.startsWith("--"))
        fail(`${name} needs a value`, 2);
    return value;
}
const has = (args, name) => args.includes(name);
function printDiagnostics(ds) {
    for (const d of ds)
        console.error(`${d.severity}: ${d.code}: ${d.message} (line ${d.line})`);
    const errs = ds.filter((d) => d.severity === "error").length;
    const warns = ds.filter((d) => d.severity === "warning").length;
    const infos = ds.length - errs - warns;
    if (errs || warns)
        console.error(`${errs} error(s), ${warns} warning(s)${infos ? `, ${infos} info` : ""}`);
    else
        console.error(infos ? `ok: no errors or warnings (${infos} info)` : "ok: no diagnostics");
}
function fail(msg, code) {
    console.error(msg);
    process.exit(code);
}
/** Read a file the user named, or exit 1 with one clean line instead of a stack trace. */
function readOrFail(path) {
    try {
        return readText(path);
    }
    catch (e) {
        const err = e;
        return fail(`gemworks: cannot read ${path}${err.code ? ` (${err.code})` : ""}`, 1);
    }
}
/**
 * The arguments that are neither a flag nor a flag's value. A flag the verb
 * does not know is a usage error: a misspelt `--jsno` must not run as if it
 * had not been typed.
 */
function positionals(verb, args, flags, valued) {
    const out = [];
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (valued.includes(a)) {
            i++;
            continue;
        }
        if (flags.includes(a))
            continue;
        if (a.startsWith("--"))
            fail(`gemworks ${verb}: unknown option ${a}`, 2);
        out.push(a);
    }
    return out;
}
const slashed = (p) => p.split(sep).join("/");
/** How a path under the working directory is shown: relative to it, `/`-separated. */
const shown = (p) => slashed(relative(process.cwd(), p) || ".");
/**
 * The project a workflow file belongs to: the home whose
 * `.geml/workflows/<name>.geml` it is — the checkout the shell stands in when
 * that is one of the home's — or where `.geml/workflows/<name>/` (the earlier
 * layout) says it is; a workflow file anywhere else is checked against the
 * working directory.
 */
function projectOf(flowPath) {
    const workflowDir = dirname(flowPath);
    if (basename(flowPath).toLowerCase() !== FLOW_FILE && basename(workflowDir) === "workflows" && basename(dirname(workflowDir)) === GEML_DIR) {
        const home = dirname(dirname(workflowDir));
        return realPath(homeOf(process.cwd())) === realPath(home) ? process.cwd() : home;
    }
    const above = resolve(workflowDir, "..", "..", "..");
    return resolve(above, WORKFLOWS_DIR, basename(workflowDir)) === workflowDir ? above : process.cwd();
}
/**
 * Whether a state's `prompt` names a section or document that exists,
 * resolved as the workspace resolves it for Stagehand (`resolvePromptRef`); a
 * reference outside the project is an error, not a miss.
 */
function promptResolver(flowPath, root) {
    return (ref) => {
        const found = resolvePromptRef(ref, flowPath, root);
        if (found.kind === "outside")
            throw new Error("the path lies outside the project");
        return found.kind === "found";
    };
}
/**
 * Open the project's workspace and run `fn` on it. Opening can fail with a
 * reason, and opening or acting can throw (a journal that fails verification,
 * a verb that kept conflicting with another process): both are one line and
 * exit 1, never a stack trace.
 */
function withWorkspace(fn) {
    try {
        const opened = openWorkspace({ root: process.cwd(), tools: NO_TOOLS });
        if (!opened.ok)
            return fail(`gemworks: ${opened.reason}`, 1);
        return fn(opened.ws);
    }
    catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        return fail(message.startsWith("gemworks:") ? message : `gemworks: ${message}`, 1);
    }
}
const chain = (states) => states.map((s) => `#${s}`).join(" → ");
/** `gemworks hook`: one request in, one answer line out. The exit code is 0 whatever the answer says; handleRequest never throws. */
async function runHook() {
    process.stdin.setEncoding("utf8");
    let text = "";
    for await (const chunk of process.stdin)
        text += chunk;
    const req = decodeRequest(text);
    const res = "error" in req ? { v: 1, ok: false, error: req.error } : await handleRequest(req);
    process.stdout.write(`${JSON.stringify(res)}\n`);
    return 0;
}
/**
 * `gemworks hook --serve`: the same requests, one a line, answered in the
 * order they came, each answer a line carrying the request's `seq`. The plugin
 * holds it open for its session, so a request does not wait on Node starting;
 * it ends when its input is closed.
 */
async function runServe() {
    process.stdin.setEncoding("utf8");
    let pending = "";
    for await (const chunk of process.stdin) {
        pending += chunk;
        for (let nl = pending.indexOf("\n"); nl >= 0; nl = pending.indexOf("\n")) {
            const line = pending.slice(0, nl).trim();
            pending = pending.slice(nl + 1);
            if (line !== "")
                process.stdout.write(await answerServed(line));
        }
    }
    if (pending.trim() !== "")
        process.stdout.write(await answerServed(pending.trim()));
    return 0;
}
/** `gemworks codex`: one Codex hook event in, its answer out. Exit 0 whatever happened: a hook that fails must not take the session with it; the reason goes to stderr. */
async function runCodexHook() {
    process.stdin.setEncoding("utf8");
    let text = "";
    for await (const chunk of process.stdin)
        text += chunk;
    try {
        const r = await runCodex(text, process.env);
        process.stdout.write(r.stdout);
        return r.code;
    }
    catch (e) {
        process.stderr.write(`gemworks codex: ${e instanceof Error ? e.message : String(e)}\n`);
        return 0;
    }
}
/** An install: the files written, one a line; a settings file it could not read, said on stderr, and nothing written. */
function installed(host, install) {
    try {
        for (const f of install())
            process.stdout.write(`${f}\n`);
        return 0;
    }
    catch (e) {
        process.stderr.write(`gemworks ${host} install: ${e instanceof Error ? e.message : String(e)}\n`);
        return 1;
    }
}
/** `gemworks qwen`: one Qwen Code hook event in, its answer out (nothing when there is nothing to say); exit 0 whatever failed. `install` puts the hooks and the MCP server in place. */
async function runQwenHook(arg) {
    if (arg === "install")
        return installed("qwen", () => installQwen(resolve(process.argv[1] ?? "gemworks.mjs")));
    try {
        process.stdin.setEncoding("utf8");
        let text = "";
        for await (const chunk of process.stdin)
            text += chunk;
        process.stdout.write((await runQwen(text, process.env)).stdout);
    }
    catch (e) {
        process.stderr.write(`gemworks qwen: ${e instanceof Error ? e.message : String(e)}\n`);
    }
    return 0;
}
/** `gemworks opencode`: one request of OpenCode's Gemworks plugin in, its answer out (nothing when there is nothing to say); exit 0 whatever failed. `install` puts the plugin in place. */
async function runOpencodeHook(arg) {
    if (arg === "install")
        return installed("opencode", () => installOpencode(resolve(process.argv[1] ?? "gemworks.mjs")));
    try {
        process.stdin.setEncoding("utf8");
        let text = "";
        for await (const chunk of process.stdin)
            text += chunk;
        process.stdout.write((await runOpencode(text)).stdout);
    }
    catch (e) {
        process.stderr.write(`gemworks opencode: ${e instanceof Error ? e.message : String(e)}\n`);
    }
    return 0;
}
/** `gemworks kiro`: one Kiro hook event in, what the agent should read out; exit 2 with the reason on stderr for a refusal, else 0 whatever failed. `install [dir]` puts the hooks (and dir's) and the MCP server in place. */
async function runKiroHook(arg, dir) {
    if (arg === "install")
        return installed("kiro", () => installKiro(resolve(process.argv[1] ?? "gemworks.mjs"), dir));
    try {
        process.stdin.setEncoding("utf8");
        let text = "";
        for await (const chunk of process.stdin)
            text += chunk;
        const run = await runKiro(text, process.env);
        process.stdout.write(run.stdout);
        process.stderr.write(run.stderr);
        return run.code;
    }
    catch (e) {
        process.stderr.write(`gemworks kiro: ${e instanceof Error ? e.message : String(e)}\n`);
        return 0;
    }
}
/** `gemworks trae`: one TRAE hook event in, its answer out (nothing when there is nothing to say); exit 0 whatever failed. `install` puts the hooks in place and prints the MCP server's entry to add in TRAE's settings. */
async function runTraeHook(arg) {
    if (arg === "install") {
        const bundle = resolve(process.argv[1] ?? "gemworks.mjs");
        const code = installed("trae", () => installTrae(bundle));
        if (code === 0)
            process.stdout.write(`\nTRAE keeps its MCP servers in its own settings: add this under Settings → MCP → Add manually:\n${JSON.stringify(traeMcpEntry(bundle), null, 2)}\n`);
        return code;
    }
    try {
        process.stdin.setEncoding("utf8");
        let text = "";
        for await (const chunk of process.stdin)
            text += chunk;
        process.stdout.write((await runTrae(text, process.env)).stdout);
    }
    catch (e) {
        process.stderr.write(`gemworks trae: ${e instanceof Error ? e.message : String(e)}\n`);
    }
    return 0;
}
/** `gemworks devin`: one Devin hook event in, its answer out; exit 2 with the reason on stderr for a refusal, else 0 whatever failed. `install` puts the hooks and the MCP server in place. */
async function runDevinHook(arg) {
    if (arg === "install")
        return installed("devin", () => installDevin(resolve(process.argv[1] ?? "gemworks.mjs")));
    try {
        process.stdin.setEncoding("utf8");
        let text = "";
        for await (const chunk of process.stdin)
            text += chunk;
        const run = await runDevin(text, process.env);
        process.stdout.write(run.stdout);
        process.stderr.write(run.stderr);
        return run.code;
    }
    catch (e) {
        process.stderr.write(`gemworks devin: ${e instanceof Error ? e.message : String(e)}\n`);
        return 0;
    }
}
/** `gemworks cursor`: one Cursor hook event in, its answer out; exit 0 and `{}` whatever failed, since Cursor blocks a permission hook whose output is no JSON. `install` puts the hooks and the MCP server in place. */
async function runCursorHook(arg) {
    if (arg === "install")
        return installed("cursor", () => installCursor(resolve(process.argv[1] ?? "gemworks.mjs")));
    try {
        process.stdin.setEncoding("utf8");
        let text = "";
        for await (const chunk of process.stdin)
            text += chunk;
        process.stdout.write((await runCursor(text, process.env)).stdout);
    }
    catch (e) {
        process.stderr.write(`gemworks cursor: ${e instanceof Error ? e.message : String(e)}\n`);
        process.stdout.write("{}\n");
    }
    return 0;
}
/** `gemworks antigravity <Event>`: one Antigravity hook event in, its answer out; exit 0 whatever happened. `install` puts the hooks and the MCP server in place. */
async function runAntigravityHook(event) {
    if (event === "install") {
        for (const f of installAntigravity(resolve(process.argv[1] ?? "gemworks.mjs")))
            process.stdout.write(`${f}\n`);
        return 0;
    }
    process.stdin.setEncoding("utf8");
    let text = "";
    for await (const chunk of process.stdin)
        text += chunk;
    try {
        process.stdout.write((await runAntigravity(event ?? "", text)).stdout);
    }
    catch (e) {
        process.stderr.write(`gemworks antigravity: ${e instanceof Error ? e.message : String(e)}\n`);
    }
    return 0;
}
/**
 * `gemworks corrections`: the person's ledger of corrections (core/corrections.ts). With no subcommand, the tables:
 * per 100 prompts, a baseline period against a trial one (default the eight weeks before this one, and this one), by
 * kind of correction, by week, and with --by work by kind of work. `guide` prints what every label follows; `pending`
 * the prompts in the host's transcripts with no label yet, one JSON line each; `label` takes those lines back with
 * kind, sub and work filled in (an agent's labels; `--import` marks ones labelled elsewhere).
 */
function corrections(args) {
    const [sub, ...rest] = args;
    const transcripts = process.env["CLAUDE_CONFIG_DIR"] !== undefined ? join(process.env["CLAUDE_CONFIG_DIR"], "projects") : join(homedir(), ".claude", "projects");
    if (sub === "guide") {
        console.log(LABEL_GUIDE);
        console.log('\nFor each line of `gemworks corrections pending`, keep its fields and add "kind", "sub" (null unless kind is correct) and "work"; give the lines to `gemworks corrections label`.');
        return 0;
    }
    if (sub === "pending") {
        if (positionals("corrections pending", rest, [], ["--limit", "--since"]).length > 0)
            fail(USAGE, 2);
        const limit = Number(flag(rest, "--limit") ?? "200");
        if (!Number.isInteger(limit) || limit <= 0)
            fail("--limit needs a whole number", 2);
        const since = flag(rest, "--since");
        // Claude Code's transcripts, and what the project's other hosts recorded in its shared record.
        const ledger = readLedger();
        const window = { limit, ...(since !== undefined ? { since } : {}) };
        const all = [...unlabelledPrompts(ledger, transcripts, window), ...recordedUnlabelled(ledger, readSessions(process.cwd()), window)].sort((a, b) => (a.at < b.at ? -1 : 1)).slice(0, limit);
        for (const p of all)
            console.log(JSON.stringify(p));
        return 0;
    }
    if (sub === "label") {
        const files = positionals("corrections label", rest, ["--import"], []);
        if (files.length > 1)
            fail(USAGE, 2);
        const text = files[0] !== undefined ? readOrFail(files[0]) : readFileSync(0, "utf8");
        const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
        const parsed = [];
        for (const [n, l] of lines.entries()) {
            try {
                parsed.push(JSON.parse(l));
            }
            catch {
                fail(`line ${n + 1} is not JSON`, 1);
            }
        }
        const r = labelledRows(parsed, has(rest, "--import") ? "import" : "agent");
        for (const e of r.errors)
            console.error(e);
        const added = addLabelled(r.rows);
        console.log(`${added} labelled, ${r.rows.length - added} already in the ledger${r.errors.length > 0 ? `, ${r.errors.length} not taken` : ""}`);
        return r.errors.length > 0 ? 1 : 0;
    }
    const all = sub === undefined || sub.startsWith("--") ? args : fail(USAGE, 2);
    if (positionals("corrections", all, ["--json"], ["--baseline", "--trial", "--since", "--by"]).length > 0)
        fail(USAGE, 2);
    const by = flag(all, "--by");
    if (by !== undefined && by !== "work")
        fail("--by takes work", 2);
    const offset = -new Date().getTimezoneOffset();
    const periods = defaultPeriods(localDay(new Date().toISOString(), offset));
    const period = (name) => {
        const s = flag(all, name);
        if (s === undefined)
            return undefined;
        return parsePeriod(s) ?? fail(`${name} takes two dates, first..last: 2026-08-30..2026-10-25`, 2);
    };
    const since = flag(all, "--since");
    const ledger = readLedger();
    const r = report(ledger, { baseline: period("--baseline") ?? periods.baseline, trial: period("--trial") ?? periods.trial, offset, byWork: by === "work", ...(since !== undefined ? { since } : {}) });
    const waiting = unlabelledPrompts(ledger, transcripts).length;
    if (has(all, "--json"))
        console.log(JSON.stringify({ ...r, unlabelled: waiting }, null, 2));
    else if (r.all.prompts === 0)
        console.log(`no labelled prompts yet${waiting > 0 ? ` · ${waiting} waiting: gemworks corrections pending` : ""}`);
    else
        console.log(reportText(r, cellWidth, waiting));
    return 0;
}
function main(argv) {
    const [verb, ...rest] = argv;
    if (!verb)
        fail(USAGE, 2);
    switch (verb) {
        case "check": {
            const pos = positionals("check", rest, [], []);
            const file = pos[0];
            if (file === undefined || pos.length !== 1)
                fail(USAGE, 2);
            const path = resolve(file);
            const root = projectOf(path);
            const r = loadStatechart(readOrFail(path), file, { resolveRef: promptResolver(path, root), readDoc: docReader(dirname(path), root) });
            const ds = [...r.diagnostics];
            // The workflow's dictionary is checked against it — the project's one against all its workflows: its states must be theirs, its uses declared.
            const dict = dictionaryPathOf(path);
            if (r.statechart !== undefined && exists(dict)) {
                const own = dict === join(dirname(path), TOOLS_FILE);
                const others = own ? [] : installedWorkflows(root).filter((w) => realPath(w.path) !== realPath(path))
                    .flatMap((w) => { try {
                    return [loadStatechart(readText(w.path), w.path).statechart].filter((c) => c !== undefined);
                }
                catch {
                    return [];
                } });
                for (const d of readDictionary(readOrFail(dict), [r.statechart, ...others]).diagnostics)
                    ds.push({ ...d, message: `${TOOLS_FILE}: ${d.message}` });
            }
            printDiagnostics(ds);
            return hasErrors(ds) ? 1 : 0;
        }
        case "snapshot": {
            const file = rest[0];
            if (!file || file.startsWith("--"))
                fail(USAGE, 2);
            const journal = readJournal(readOrFail(resolve(file)));
            const last = journal.snapshots[journal.snapshots.length - 1];
            if (!last)
                fail(`${file}: no revision`, 1);
            if (has(rest, "--json")) {
                console.log(JSON.stringify(last));
                return 0;
            }
            const from = last.from !== undefined ? ` · from #${last.from}` : "";
            const restores = last.restores !== undefined ? ` · restores ${last.restores}` : "";
            console.log(`rev ${last.rev} · state #${last.state} · cause ${last.cause}${from}${restores}\nvars: ${canonical(last.vars)}\nhash: ${last.hash}\nat: ${last.at}`);
            return 0;
        }
        case "verify": {
            const file = rest[0];
            if (!file || file.startsWith("--"))
                fail(USAGE, 2);
            const scPath = flag(rest, "--workflow");
            let sc;
            if (scPath) {
                const path = resolve(scPath);
                const r = loadStatechart(readOrFail(path), scPath, { readDoc: docReader(dirname(path), projectOf(path)) });
                if (!r.statechart) {
                    printDiagnostics(r.diagnostics);
                    return 1;
                }
                sc = r.statechart;
            }
            const errors = verifyJournal(readJournal(readOrFail(resolve(file))), sc);
            for (const e of errors)
                console.error(e);
            console.error(errors.length ? `${errors.length} error(s)` : "ok: chain verified");
            return errors.length ? 1 : 0;
        }
        case "export": {
            const file = rest[0];
            if (!file || file.startsWith("--"))
                fail(USAGE, 2);
            if (flag(rest, "--to") !== "md")
                fail("export: only --to md is supported", 2);
            console.log(renderJournalMarkdown(readJournal(readOrFail(resolve(file)))));
            return 0;
        }
        case "init": {
            // `coding` is the default because that is what a repository is for: the
            // states are explore / plan / implement / verify / review, and the point
            // of them is that a file cannot be edited before a plan is recorded and
            // nothing reaches "done" without a recorded test result.
            const template = flag(rest, "--template") ?? "coding";
            const pos = positionals("init", rest, ["--no-activate"], ["--template"]);
            if (pos.length > 1)
                fail(USAGE, 2);
            let r;
            try {
                r = addWorkflow(resolve(pos[0] ?? "."), template, { activate: !has(rest, "--no-activate") });
            }
            catch (e) {
                return fail(String(e), 1);
            }
            if (!r.ok)
                return fail(r.code === 1 ? `${shown(r.target)} already exists; not overwriting` : r.reason, r.code);
            console.log(`wrote ${shown(r.target)}${r.activated ? " (active)" : ""}`);
            return 0;
        }
        case "use": {
            const pos = positionals("use", rest, [], []);
            if (pos.length !== 1)
                fail(USAGE, 2);
            const name = pos[0];
            const r = useWorkflow(process.cwd(), name);
            if (!r.ok)
                return fail(`gemworks: ${r.reason}`, 1);
            console.log(`default workflow: ${name} (a work item with a journal keeps its own)`);
            return 0;
        }
        case "status": {
            if (positionals("status", rest, ["--json"], []).length > 0)
                fail(USAGE, 2);
            return withWorkspace((ws) => {
                const s = ws.status();
                if (has(rest, "--json")) {
                    console.log(JSON.stringify(s));
                    return 0;
                }
                if (s.item.kind !== "item") {
                    console.log(s.item.reason);
                    return 0;
                }
                const under = s.workflow.default !== undefined ? ` · workflow ${s.workflow.name} (default ${s.workflow.default})` : "";
                console.log(`${s.item.id} · ${s.state ? `#${s.state.id}` : "(no stage)"}${under}${s.paused ? " · paused" : ""}`);
                for (const [name, value] of Object.entries(s.vars)) {
                    const source = s.sources[name];
                    console.log(`  ${name} = ${JSON.stringify(value)}${source !== undefined ? `  (${source})` : ""}`);
                }
                for (const n of s.next) {
                    const how = n.approval ? "a person approves" : n.judge === "machine" ? "on its own" : "by move";
                    const guard = n.guard !== undefined ? `  when ${n.guard}${n.judge === "machine" ? (n.holds ? " (holds)" : ` (missing ${n.missing.join(", ")})`) : ""}` : "";
                    console.log(`  → #${n.to}  ${how}${guard}`);
                }
                if (s.gh !== undefined && !s.gh.available)
                    console.log(`  git evidence unavailable: ${s.gh.reason}`);
                return 0;
            });
        }
        case "mark":
        case "unmark": {
            const pos = positionals(verb, rest, [], []);
            if (pos.length !== 1)
                fail(USAGE, 2);
            const name = pos[0];
            return withWorkspace((ws) => {
                const r = ws.mark(name, verb === "mark");
                if (!r.ok)
                    return fail(`gemworks: ${r.reason}`, 1);
                console.log(`${verb}ed ${name}${r.entered.length ? ` · entered ${chain(r.entered)}` : ""}`);
                return 0;
            });
        }
        case "advance": {
            const pos = positionals("advance", rest, [], []);
            if (pos.length !== 1)
                fail(USAGE, 2);
            const to = pos[0];
            return withWorkspace((ws) => {
                const r = ws.advance(to);
                if (!r.ok)
                    return fail(`gemworks: ${r.reason}`, 1);
                console.log(`entered ${chain(r.entered)}`);
                return 0;
            });
        }
        case "pause":
        case "resume": {
            if (positionals(verb, rest, [], []).length !== 0)
                fail(USAGE, 2);
            return withWorkspace((ws) => {
                if (verb === "pause") {
                    const r = ws.pause();
                    if (!r.ok)
                        return fail(`gemworks: ${r.reason}`, 1);
                    console.log("paused");
                    return 0;
                }
                const r = ws.resume();
                if (!r.ok)
                    return fail(`gemworks: ${r.reason}`, 1);
                console.log(`resumed${r.entered.length ? ` · entered ${chain(r.entered)}` : ""}`);
                return 0;
            });
        }
        case "rollback": {
            const pos = positionals("rollback", rest, [], []);
            if (pos.length > 1)
                fail(USAGE, 2);
            const arg = pos[0] ?? "checkpoint";
            const target = arg === "checkpoint" ? "checkpoint" : Number(arg);
            if (target !== "checkpoint" && (!Number.isInteger(target) || target < 0))
                fail("gemworks rollback: expected a revision number or checkpoint", 2);
            return withWorkspace((ws) => {
                const r = ws.rollback(target);
                if (!r.ok)
                    return fail(`gemworks: ${r.reason}`, 1);
                console.log(`rev ${r.rev} restores rev ${r.restores} · state #${r.state}${r.entered.length ? ` · entered ${chain(r.entered)}` : ""}`);
                return 0;
            });
        }
        case "migrate": {
            if (positionals("migrate", rest, [], []).length > 0)
                fail(USAGE, 2);
            const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "");
            const moved = migrateLayout(process.cwd(), join(homedir(), ".gemworks", "trash", `${stamp}-layout`));
            if (moved.length === 0) {
                console.log("nothing to move: no workflow directory here");
                return 0;
            }
            for (const m of moved)
                console.log(`${shown(m.from)} → ${shown(m.to)}${m.kept ? " (git tracks it: left where it is; remove it with git rm)" : ` (moved to ${m.trashed})`}`);
            return 0;
        }
        case "corrections":
            return corrections(rest);
        case "run": {
            const profile = has(rest, "--profile") ? flag(rest, "--profile") : "headless";
            // Everything that is not the flag or its value is the task. Joined rather
            // than taking one argument, so an unquoted task still reads sensibly.
            const skip = new Set();
            const at = rest.indexOf("--profile");
            if (at >= 0) {
                skip.add(at);
                skip.add(at + 1);
            }
            const task = rest.filter((_, i) => !skip.has(i)).join(" ").trim();
            if (task.length === 0)
                fail(USAGE, 2);
            let workflow;
            try {
                workflow = resolveWorkflow(process.cwd());
            }
            catch (e) {
                workflow = { error: e instanceof Error ? e.message : String(e), kind: "invalid" };
            }
            if ("error" in workflow)
                console.error(`gemworks: ${workflow.error} — the agent will run unsupervised`);
            return runTask({ profile, task });
        }
        default:
            fail(USAGE, 2);
    }
}
const argv = process.argv.slice(2);
// The async verbs end by letting the process drain: process.exit right after a
// write to a pipe can cut the answer short on macOS.
if (argv[0] === "hook")
    void (argv[1] === "--serve" ? runServe() : runHook()).then((code) => { process.exitCode = code; });
else if (argv[0] === "codex")
    void runCodexHook().then((code) => { process.exitCode = code; });
else if (argv[0] === "antigravity")
    void runAntigravityHook(argv[1]).then((code) => { process.exitCode = code; });
else if (argv[0] === "cursor")
    void runCursorHook(argv[1]).then((code) => { process.exitCode = code; });
else if (argv[0] === "qwen")
    void runQwenHook(argv[1]).then((code) => { process.exitCode = code; });
else if (argv[0] === "kiro")
    void runKiroHook(argv[1], argv[2]).then((code) => { process.exitCode = code; });
else if (argv[0] === "trae")
    void runTraeHook(argv[1]).then((code) => { process.exitCode = code; });
else if (argv[0] === "devin")
    void runDevinHook(argv[1]).then((code) => { process.exitCode = code; });
else if (argv[0] === "opencode")
    void runOpencodeHook(argv[1]).then((code) => { process.exitCode = code; });
else if (argv[0] === "mcp") {
    const rest = argv.slice(1);
    if (positionals("mcp", rest, [], ["--host", "--root"]).length > 0)
        fail(USAGE, 2);
    void serveMcp({ root: resolve(flag(rest, "--root") ?? "."), host: flag(rest, "--host") ?? "mcp" });
}
else
    process.exit(main(argv));
