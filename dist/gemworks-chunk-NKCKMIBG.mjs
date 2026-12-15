import {
  promptShown,
  waitsOnPerson
} from "./gemworks-chunk-CBFWQHYA.mjs";
import {
  CRITIQUE_DAILY,
  MADE_VIEW,
  SVG_XMLNS,
  agoText,
  between,
  cellWidth,
  dayText,
  durationText,
  hhmm,
  howText,
  madeTabRows,
  manualRows,
  onlineDocOf,
  onlineDocShort,
  pendingTriage,
  spendByDay,
  truncate,
  waitedText,
  workRows,
  wrapCells
} from "./gemworks-chunk-DXRO6CAG.mjs";
import {
  SAME_PROMPT_MS
} from "./gemworks-chunk-BGZTEZ6C.mjs";
import {
  ZH
} from "./gemworks-chunk-SBAX4MHV.mjs";
import {
  bindingOf,
  keyMatches
} from "./gemworks-chunk-7V6DATRB.mjs";
import {
  commandsRun
} from "./gemworks-chunk-YDF5DTZJ.mjs";

// src/core/outward.ts
var LAUNCHERS = /* @__PURE__ */ new Set([
  "rtk",
  "sudo",
  "doas",
  "env",
  "nohup",
  "nice",
  "ionice",
  "time",
  "timeout",
  "gtimeout",
  "command",
  "builtin",
  "exec",
  "stdbuf",
  "setsid",
  "caffeinate",
  "chronic",
  "npx",
  "bunx",
  "pnpx",
  "uvx",
  "xargs"
]);
var PROGRAMS = /* @__PURE__ */ new Set([
  "git",
  "gh",
  "npm",
  "pnpm",
  "yarn",
  "docker",
  "podman",
  "curl",
  "wget",
  "vercel",
  "netlify",
  "wrangler",
  "firebase",
  "fly",
  "flyctl",
  "terraform",
  "kubectl",
  "helm",
  "ssh",
  "scp",
  "rsync",
  "sftp"
]);
var programName = (word) => word.slice(Math.max(word.lastIndexOf("/"), word.lastIndexOf("\\")) + 1).replace(/\.(?:exe|cmd)$/i, "").toLowerCase();
function launched(argv) {
  const first = argv[0];
  if (first === void 0) return [];
  if (!LAUNCHERS.has(programName(first))) return [...argv];
  const at = argv.findIndex((w, i) => i > 0 && PROGRAMS.has(programName(w)));
  return at < 0 ? [] : argv.slice(at);
}
function gitSub(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-C" || a === "-c" || a === "--git-dir" || a === "--work-tree" || a === "--namespace" || a === "--exec-path") {
      i++;
      continue;
    }
    if (!a.startsWith("-")) return a;
  }
  return void 0;
}
var GH_WRITES = {
  pr: ["create", "merge", "close", "comment", "review", "edit", "ready", "reopen"],
  issue: ["create", "close", "comment", "edit", "reopen", "delete", "transfer", "lock", "unlock", "pin", "unpin"],
  release: ["create", "upload", "delete", "edit"],
  repo: ["create", "delete", "edit", "rename", "archive", "fork", "sync"],
  workflow: ["run", "enable", "disable"],
  run: ["rerun", "cancel", "delete"],
  secret: ["set", "delete", "remove"],
  variable: ["set", "delete", "remove"],
  gist: ["create", "edit", "delete"],
  label: ["create", "edit", "delete", "clone"]
};
var WRITE_METHOD = /^(?:POST|PUT|PATCH|DELETE)$/i;
var REMOTE = /^[^-\s/\\:][^\s/\\:]*:/;
var DRIVE = /^[A-Za-z]:/;
function outwardCommand(argv) {
  const words = launched(argv);
  const program = words[0] === void 0 ? "" : programName(words[0]);
  const args = words.slice(1);
  const [a, b] = args;
  const any = (re) => args.some((x) => re.test(x));
  const valued = (flags, value) => args.some((x, i) => flags.includes(x) && value.test(args[i + 1] ?? "") || flags.some((f) => f.startsWith("--") && x.startsWith(`${f}=`) && value.test(x.slice(f.length + 1))));
  switch (program) {
    case "git":
      return gitSub(args) === "push" ? { pattern: "git push", what: "\u63A8\u5230\u8FDC\u7AEF" } : void 0;
    case "gh":
      if (a === "api") return valued(["-X", "--method"], WRITE_METHOD) || any(/^(?:-[fF]|--field|--raw-field|--input)(?:=|$)/) ? { pattern: "gh api", what: "GitHub \u5199\u64CD\u4F5C" } : void 0;
      return a !== void 0 && b !== void 0 && GH_WRITES[a]?.includes(b) === true ? { pattern: `gh ${a} ${b}`, what: "GitHub \u5199\u64CD\u4F5C" } : void 0;
    case "npm":
    case "pnpm":
    case "yarn": {
      const berry = program === "yarn" && a === "npm";
      const sub = berry ? b : a;
      if (sub === "publish" || sub === "unpublish" || sub === "deprecate") return { pattern: `${program}${berry ? " npm" : ""} ${sub}`, what: "\u53D1\u5305" };
      if (program === "npm" && a === "dist-tag" && (b === "add" || b === "rm")) return { pattern: `npm dist-tag ${b}`, what: "\u53D1\u5305" };
      return void 0;
    }
    case "docker":
    case "podman":
      return a === "push" ? { pattern: `${program} push`, what: "\u63A8\u955C\u50CF" } : a === "image" && b === "push" ? { pattern: `${program} image push`, what: "\u63A8\u955C\u50CF" } : void 0;
    case "curl":
      return valued(["-X", "--request"], WRITE_METHOD) || any(/^(?:-[dFT]|--data\S*|--form\S*|--upload-file|--json)(?:=|$)/) || any(/^-[dFT]\S/) ? { pattern: "curl", what: "\u5411\u5916\u53D1\u9001\u6570\u636E" } : void 0;
    case "wget":
      return any(/^--(?:post|body)-(?:data|file)(?:=|$)/) || valued(["--method"], WRITE_METHOD) ? { pattern: "wget", what: "\u5411\u5916\u53D1\u9001\u6570\u636E" } : void 0;
    case "vercel":
      return args.length === 0 || a === "deploy" || a === "promote" || any(/^--prod$/) ? { pattern: "vercel", what: "\u90E8\u7F72" } : void 0;
    case "netlify":
    case "wrangler":
    case "firebase":
    case "fly":
    case "flyctl": {
      const sub = args.find((x) => x === "deploy" || x === "publish");
      return sub !== void 0 ? { pattern: `${program} ${sub}`, what: "\u90E8\u7F72" } : void 0;
    }
    case "terraform":
      return a === "apply" || a === "destroy" ? { pattern: `terraform ${a}`, what: "\u90E8\u7F72" } : void 0;
    case "kubectl":
      return a !== void 0 && ["apply", "delete", "create", "replace", "patch", "edit", "scale", "rollout", "set", "label", "annotate"].includes(a) ? { pattern: `kubectl ${a}`, what: "\u90E8\u7F72" } : void 0;
    case "helm":
      return a !== void 0 && ["install", "upgrade", "uninstall", "rollback", "delete"].includes(a) ? { pattern: `helm ${a}`, what: "\u90E8\u7F72" } : void 0;
    case "ssh":
      return args.some((x) => !x.startsWith("-")) ? { pattern: "ssh", what: "\u8FDC\u7A0B\u767B\u5F55" } : void 0;
    case "scp":
    case "sftp":
    case "rsync":
      return args.some((x) => REMOTE.test(x) && !DRIVE.test(x)) ? { pattern: program, what: "\u4F20\u5230\u8FDC\u7AEF" } : void 0;
    default:
      return void 0;
  }
}
var LOCAL_SERVERS = /^mcp__(?:gemworks|ccd_[^_]+|Claude_Browser|claude-in-chrome|visualize|terminal|code-review-graph|plugin_geml_geml|pdf-viewer|plugin_pdf-viewer_pdf|plugin_desktop-commander_desktop-commander|photocraft|scheduled-tasks|plugin_dak_dak-notebook|PowerPoint)__/;
var MCP_WRITES = /* @__PURE__ */ new Set([
  "send",
  "post",
  "publish",
  "create",
  "add",
  "update",
  "edit",
  "set",
  "delete",
  "remove",
  "drop",
  "merge",
  "comment",
  "reply",
  "share",
  "upload",
  "deploy",
  "transfer",
  "pay",
  "put",
  "write",
  "submit",
  "approve",
  "grant",
  "revoke",
  "start",
  "stop",
  "abolish",
  "rerun",
  "trigger",
  "execute",
  "invite",
  "move",
  "rename",
  "overwrite",
  "insert",
  "archive",
  "cancel",
  "say",
  "import",
  "copy",
  "transition"
]);
var nameWords = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().split(/[_\-]+/).filter((w) => w !== "");
function mcpOutward(tool) {
  if (!tool.startsWith("mcp__") || LOCAL_SERVERS.test(tool)) return false;
  const name = tool.split("__").slice(2).join("_");
  return nameWords(name).some((w) => MCP_WRITES.has(w));
}
function outwardOf(tool, input, shells) {
  if (mcpOutward(tool)) return [{ key: tool, keys: [tool], what: "MCP \u5199\u64CD\u4F5C" }];
  const command = typeof input?.["command"] === "string" ? input["command"] : void 0;
  if (command === void 0 || !shells.includes(tool)) return [];
  const out = [];
  for (const argv of commandsRun(command)) {
    const o = outwardCommand(argv);
    if (o === void 0) continue;
    const key = `Bash(${o.pattern}*)`;
    if (!out.some((x) => x.key === key)) out.push({ key, keys: [`Bash(${o.pattern})`, `Bash(${launched(argv).join(" ")})`], what: o.what });
  }
  return out;
}
function allowedOutward(allowed, o) {
  return allowed.some((pattern) => o.keys.some((k) => keyMatches(pattern, k)));
}
function isOutwardKey(key) {
  if (mcpOutward(key)) return true;
  const run = /^Bash\((.*)\)$/s.exec(key);
  if (run === null) return false;
  const words = run[1].replace(/\*+$/, "").trim().split(/\s+/);
  return outwardCommand(words) !== void 0;
}
var ALLOW_ONCE = "\u672C\u6B21\u653E\u884C";
var ALLOW_ALWAYS = "\u59CB\u7EC8\u653E\u884C";
var HOLD = "\u62D2\u7EDD";
function outwardQuestion(found, shown, t) {
  const kinds = [...new Set(found.map((o) => o.what))].map((k) => t(k)).join(t("\u3001"));
  const call = shown.replace(/\s+/g, " ").trim();
  return { question: t("gemworks\uFF1A{0}\uFF1A{1}\uFF0C\u653E\u884C\u5417\uFF1F", kinds, [...call].length > 80 ? `${[...call].slice(0, 80).join("")}\u2026` : call), options: [t(ALLOW_ONCE), t(ALLOW_ALWAYS), t(HOLD)], header: t("\u5BF9\u5916\u52A8\u4F5C") };
}

// src/shell/inbox.ts
var KIND_ORDER = ["broken", "approve", "resume", "suggest", "tick", "stuck"];
var noteOf = (label, note, t) => note.startsWith(label) ? note : t("{0}\uFF1A{1}", label, note);
function stageEntryOf(timeline) {
  let prevState;
  let entry = 0;
  for (const e of timeline) {
    if (e.kind !== "snapshot") continue;
    if (e.cause === "enter" || e.cause === "transition" || e.cause === "rollback" && prevState !== e.state) entry = e.rev;
    prevState = e.state;
  }
  return entry;
}
var shortReason = (reason) => reason.replace(/;\s*switching the work item is always allowed:.*$/s, "");
function inboxItems(o) {
  const { t } = o;
  const items = [];
  if (o.problem !== null) {
    items.push({ kind: "broken", key: "broken", verb: "", title: o.problem, detail: [t("\u8C03\u7528\u7167\u5E38\u6267\u884C\uFF0C\u4E0D\u505A\u8BB0\u5F55")], actions: [{ key: "retry", label: t("\u91CD\u8BD5"), primary: true, action: { op: "retry" } }] });
  }
  const s = o.shell?.status ?? null;
  const policy = o.shell?.policy ?? null;
  const lastAt = [...o.timeline].reverse().find((e) => e.kind === "snapshot")?.at;
  if (s !== null && s.item.kind === "item" && s.state !== void 0 && !s.paused) {
    const state = s.state.id;
    const title = s.title ?? s.item.id;
    const turn = waitsOnPerson(s.next, s.sources) && !(s.depends ?? []).some((d) => !d.done);
    const waiting = turn ? s.next.filter((x) => x.approval && x.holds) : [];
    if (waiting.length > 0) {
      const others = s.next.filter((x) => !x.approval && x.holds && x.judge === "model");
      const actions = [...waiting, ...others].map((edge, i) => ({
        key: `approve-${edge.to}`,
        label: edge.label,
        ...i === 0 ? { primary: true } : {},
        action: { op: "advance", to: edge.to, say: t("{0}\uFF1A{1}", edge.label, title) }
      }));
      const closes = waiting.some((edge) => edge.toFinal);
      const notes = waiting.filter((edge) => edge.note !== "").map((edge) => noteOf(edge.label, edge.note, t));
      items.push({
        kind: "approve",
        key: `approve-${state}`,
        verb: closes ? t("\u9A8C\u6536") : t("\u51B3\u5B9A"),
        ...closes ? { closes: true } : {},
        title,
        detail: [s.state.title, ...notes],
        ...lastAt !== void 0 ? { since: lastAt } : {},
        actions
      });
    }
    for (const name of turn ? policy?.relevant ?? [] : []) {
      if (s.sources[name] !== "human" || s.vars[name] === true) continue;
      const ways = s.next.filter((x) => x.reads.includes(name)).map((x) => x.label);
      if (ways.length === 0) continue;
      items.push({
        kind: "tick",
        key: `tick-${name}`,
        verb: t("\u52FE"),
        title,
        detail: [t("\u52FE\u4E0A {0}\uFF0C\u624D\u8D70\u300C{1}\u300D", name, ways.join("\u300D\u300C"))],
        ...s.state.since !== void 0 ? { since: s.state.since } : {},
        actions: [{ key: `mark-${name}`, label: t("\u52FE\u9009"), primary: true, action: { op: "mark", variable: name, checked: true } }]
      });
    }
    const since = stageEntryOf(o.timeline);
    const window = o.stuckWindowMs ?? 30 * 6e4;
    const least = o.stuckCount ?? 2;
    const groups = /* @__PURE__ */ new Map();
    for (const e of o.timeline) {
      if (e.kind !== "refused" || e.rev < since) continue;
      const id = e.key ?? shortReason(e.reason);
      const g = groups.get(id) ?? { ...e.key !== void 0 ? { key: e.key } : {}, reason: shortReason(e.reason), tool: e.tool, at: [] };
      g.at.push(e.at);
      groups.set(id, g);
    }
    for (const g of groups.values()) {
      const recent = g.at.filter((at) => {
        const ms = between(at, o.now);
        return Number.isFinite(ms) && ms <= window;
      });
      if (recent.length < least) continue;
      const first = recent[0];
      const span = between(first, o.now);
      const what = g.key ?? g.tool;
      const actions = [];
      if (g.key !== void 0) actions.push({ key: `pass-${g.key}`, label: t("\u653E\u884C\u4E00\u6B21"), primary: true, action: { op: "pass-once", keys: [g.key] } });
      const row = g.key !== void 0 ? policy?.rows.find((r) => r.tool === g.key) : void 0;
      if (g.key !== void 0 && row !== void 0 && row.for === void 0) {
        const lessons = [{ kind: "allow", key: g.key, where: state }];
        actions.push({ key: `allow-${g.key}`, label: t("\u5728 #{0} \u4E5F\u5141\u8BB8", state), action: { op: "learn", lessons } });
      }
      actions.push({ key: `journal-${what}`, label: t("\u770B\u4F1A\u8BDD"), action: { op: "tab", tab: "sessions" } });
      items.push({
        kind: "stuck",
        key: `stuck-${what}`,
        verb: t("\u5DF2\u62E6\u622A"),
        title: what,
        // Within a minute there is no span worth naming: they came one after another.
        detail: [g.reason, Number.isFinite(span) && span < 6e4 ? t("\u8FDE\u7EED {0} \u6B21", recent.length) : t("{0}\u5185 {1} \u6B21", Number.isFinite(span) ? waitedText(first, o.now, t).replace(/^.*?(\d)/, "$1") : "", recent.length)],
        since: first,
        actions
      });
    }
  }
  return items.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || (a.since ?? "~").localeCompare(b.since ?? "~"));
}
function othersWaiting(board, current, t) {
  if (board === null) return [];
  const states = new Map(board.states.map((s) => [s.id, s.title]));
  return [...comebacks(board, current, t), ...board.items.filter((i) => i.id !== current && (i.asks?.length ?? 0) > 0).map((i) => {
    const asks = i.asks ?? [];
    const title = i.title ?? i.id;
    const closes = asks.some((a) => a.final);
    return {
      kind: "approve",
      key: `asks-${i.id}`,
      verb: closes ? t("\u9A8C\u6536") : t("\u51B3\u5B9A"),
      ...closes ? { closes: true } : {},
      title,
      // Its stage in its own flow's words: the board's states are the current flow's, and a matter beside a branch is in another.
      tag: i.about !== void 0 ? t("\u5EFA\u8BAE \xB7 {0}", aboutWords(i.about, t)) : i.flow !== void 0 && i.workflow !== void 0 ? `${i.flow} \xB7 ${i.stateTitle ?? states.get(i.state) ?? i.state}` : i.stateTitle ?? states.get(i.state) ?? i.state,
      // What the work item says of itself; without it, what its options mean.
      detail: i.gist !== void 0 ? [i.gist] : asks.filter((a) => a.note !== "").map((a) => noteOf(a.label, a.note, t)),
      actions: i.file === void 0 ? [] : asks.map((a, n) => ({
        key: `asks-${i.id}-${a.to}`,
        label: a.label,
        ...n === 0 ? { primary: true } : {},
        action: { op: "advance", to: a.to, file: i.file, say: t("{0}\uFF1A{1}", a.label, title) }
      }))
    };
  })];
}
function comebacks(board, current, t) {
  return board.items.flatMap((i) => {
    const deps = i.depends ?? [];
    if (i.id === current || i.file === void 0 || i.final === true || deps.length === 0 || deps.some((d) => !d.done)) return [];
    const doneAt = Math.max(...deps.map((d) => d.at !== void 0 ? Date.parse(d.at) : 0));
    if (!(doneAt > Date.parse(i.at))) return [];
    const title = i.title ?? i.id;
    return [{
      kind: "resume",
      key: `resume-${i.id}`,
      verb: t("\u56DE\u5230"),
      title,
      ...i.flow !== void 0 ? { tag: i.flow } : {},
      detail: [t("\u300C{0}\u300D\u5DF2\u5B8C\u6210", deps.map((d) => d.title ?? d.id).join("\u300D\u300C"))],
      actions: [{ key: `resume-${i.id}`, label: t("\u7EE7\u7EED"), primary: true, action: { op: "switch-file", file: i.file, say: t("\u7EE7\u7EED\uFF1A{0}", title) } }]
    }];
  });
}
var aboutWords = (about, t) => about === "flow" ? t("\u6D41\u7A0B") : about === "tools" ? t("\u5DE5\u5177") : about;
function pendingList(inbox, others) {
  return [...inbox, ...others].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

// src/shell/sessions.ts
function promptLine(text2, max = 72) {
  const first = promptShown(text2).replace(/\r\n?/g, "\n").split("\n").find((l) => l.trim() !== "") ?? "";
  return truncate(first.trim(), max);
}
var GIST_CHARS = 120;
function answerGist(answer) {
  let fenced = false;
  for (const raw of answer.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    if (fenced || line === "" || /^(\||---|===|#{1,6}\s)/.test(line)) continue;
    const plain = line.replace(/^(>\s*|[-*+]\s+|\d+[.)]\s+)/, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\*\*|__|`/g, "").trim();
    if (plain === "") continue;
    const end = plain.search(/[。！？](?=.)|[.!?](?=\s)/);
    const sentence = end < 0 ? plain : plain.slice(0, end + 1);
    return sentence.length > GIST_CHARS ? `${sentence.slice(0, GIST_CHARS - 1)}\u2026` : sentence;
  }
  return void 0;
}
var opening = (text2) => text2.slice(0, 80).trim();
var samePrompt = (p, turn) => p.uuid !== void 0 && p.uuid === turn.uuid || Math.abs(Date.parse(p.at) - Date.parse(turn.at)) < SAME_PROMPT_MS && opening(p.text) === opening(turn.prompt);
function withRowIds(log, held) {
  return { ...log, turns: log.turns.map((turn) => {
    if (turn.uuid !== void 0) return turn;
    const uuid = held.find((p) => p.uuid !== void 0 && samePrompt(p, turn))?.uuid;
    return uuid !== void 0 ? { ...turn, uuid } : turn;
  }) };
}
function withLogged(held, log) {
  if (log === void 0) return [...held];
  const lost = log.turns.filter((turn) => turn.prompt.trim() !== "" && turn.kind === void 0 && !held.some((p) => samePrompt(p, turn)));
  if (lost.length === 0) return [...held];
  const back = lost.map((turn) => {
    const did = turn.answer !== void 0 ? answerGist(turn.answer) : void 0;
    return {
      id: `l${turn.turn}-${Date.parse(turn.at).toString(36)}`,
      at: turn.at,
      text: turn.prompt,
      ...turn.uuid !== void 0 ? { uuid: turn.uuid } : {},
      ...did !== void 0 ? { did } : {},
      tools: 0,
      refusals: 0,
      entered: [],
      signals: [],
      ...turn.backfilled === true ? { backfilled: true } : {}
    };
  });
  return [...back, ...held].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
function promptTail(p, t) {
  const parts = [];
  if (p.tools > 0) parts.push(t("{0} \u6B21\u5DE5\u5177\u8C03\u7528", p.tools));
  if (p.refusals > 0) parts.push(t("{0} \u6B21\u62D2\u7EDD", p.refusals));
  for (const s of p.signals) parts.push(`${s} \u2713`);
  for (const s of p.entered) parts.push(t("\u8FDB #{0}", s));
  return parts.join(" \xB7 ");
}
function fenceFor(text2) {
  let run = 3;
  for (const m of text2.matchAll(/^(=+)/gm)) run = Math.max(run, m[1].length + 1);
  return "=".repeat(run);
}
function logExport(s, t, format = "geml", project) {
  const title = t("\u4F1A\u8BDD {0}", s.id);
  const turns = [...s.turns].sort((a, b) => a.turn - b.turn);
  if (format === "md") {
    const lines = [`# ${title}`, ""];
    for (const turn of turns) {
      lines.push(`## ${t("\u7B2C {0} \u8F6E \xB7 {1}", turn.turn, hhmm(turn.at))}`, "", `**${t("\u63D0\u95EE")}**`, "", promptShown(turn.prompt).replace(/\r\n?/g, "\n"), "");
      if (turn.answer !== void 0) lines.push(`**${t("\u56DE\u7B54")}**`, "", turn.answer.replace(/\r\n?/g, "\n"), "");
      if (turn.decisions.length > 0) lines.push(`**${t("\u51B3\u5B9A")}**`, "", ...turn.decisions.map((d) => `- ${d}`), "");
    }
    return lines.join("\n");
  }
  const index = { session: s.id, host: s.host, ...project !== void 0 && project !== "" ? { project } : {}, ...s.branch !== void 0 ? { branch: s.branch } : {}, started: s.started, last: s.last, turns: turns.map((turn) => ({ turn: turn.turn, at: turn.at, ...turn.uuid !== void 0 ? { uuid: turn.uuid } : {}, decisions: turn.decisions })) };
  const blocks = turns.flatMap((turn) => {
    const prompt = turn.prompt.replace(/\r\n?/g, "\n");
    const out = [`${fenceFor(prompt)} text {#prompt-${turn.turn}}
${prompt}
${fenceFor(prompt)}
`];
    if (turn.answer !== void 0) {
      const answer = turn.answer.replace(/\r\n?/g, "\n");
      out.push(`${fenceFor(answer)} text {#answer-${turn.turn}}
${answer}
${fenceFor(answer)}
`);
    }
    return out;
  });
  return [`=== meta
title = ${JSON.stringify(title)}
===
`, `=== data {#session format=json}
${JSON.stringify(index, null, 2)}
===
`, ...blocks].join("\n");
}
var isNotice = (line) => /^gemworks\s*[:：]/i.test(line);
function sessionExportOf(text2) {
  const lines = text2.replace(/\r\n?/g, "\n").split("\n");
  const open = lines.findIndex((l) => /^===\s*data\s*\{#session(\s[^}]*)?\}\s*$/.test(l));
  const close = open < 0 ? -1 : lines.findIndex((l, i) => i > open && l.trim() === "===");
  if (close < 0) return void 0;
  let index;
  try {
    index = JSON.parse(lines.slice(open + 1, close).join("\n"));
  } catch {
    return void 0;
  }
  if (typeof index !== "object" || index === null) return void 0;
  const { session, turns, prompts, project } = index;
  const list = Array.isArray(turns) ? turns : Array.isArray(prompts) ? prompts : void 0;
  if (typeof session !== "string" || session === "" || list === void 0) return void 0;
  let first = "";
  for (let from = close; first === ""; ) {
    const head = lines.findIndex((l, i) => i > from && /^={3,}\s*text\s*\{#prompt-\d+\}\s*$/.test(l));
    if (head < 0) break;
    const fence = /^=+/.exec(lines[head])[0];
    const end = lines.findIndex((l, i) => i > head && l.trim() === fence);
    if (end < 0) break;
    const line = promptLine(lines.slice(head + 1, end).join("\n"), 40);
    if (!isNotice(line)) first = line;
    from = end;
  }
  return { session, turns: list.length, ...first !== "" ? { first } : {}, ...typeof project === "string" && project !== "" ? { project } : {} };
}
function pathTyped(answer) {
  let s = answer.trim();
  if (s === "" || /[\r\n]/.test(s)) return void 0;
  s = s.replace(/^@/, "").trim();
  const quoted = /^["'“‘`](.*)["'”’`]$/s.exec(s);
  if (quoted !== null) s = quoted[1].trim();
  return s === "~" || /[\\/]/.test(s) || /\.geml$/i.test(s) ? s : void 0;
}

// src/shell/usage.ts
var FILE_TOOLS = /* @__PURE__ */ new Set(["Read", "Write", "Edit", "NotebookEdit", "Glob", "Grep", "apply_patch", "MultiEdit"]);
var WEB_TOOLS = /* @__PURE__ */ new Set(["WebFetch", "WebSearch"]);
var MODEL_TOOLS = /* @__PURE__ */ new Set(["Agent", "Task"]);
var SHELLS = /* @__PURE__ */ new Set(["Bash", "PowerShell"]);
function groupOf(key) {
  const tool = key.replace(/\(.*$/s, "");
  if (SHELLS.has(tool)) return "cli";
  if (key.startsWith("mcp__")) return "mcp";
  if (tool === "Skill") return "skill";
  if (FILE_TOOLS.has(tool)) return "file";
  if (WEB_TOOLS.has(tool)) return "web";
  if (MODEL_TOOLS.has(tool)) return "model";
  return "other";
}
function keyWords(key) {
  const call = key.match(/^([A-Za-z]+)\((.*)\)$/s);
  if (call !== null) return call[1] === "PowerShell" ? `${call[2]} \xB7 PowerShell` : call[2];
  const mcp = key.match(/^mcp__(.+?)__/);
  if (mcp !== null) return mcp[1];
  return key;
}
function dayKey(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function mergeBooks(a, b) {
  const out = { ...a };
  for (const [day, counts] of Object.entries(b)) {
    const merged = { ...out[day] ?? {} };
    for (const [k, n] of Object.entries(counts)) merged[k] = (merged[k] ?? 0) + n;
    out[day] = merged;
  }
  return out;
}
function pruneBook(book, days) {
  const keep = Object.keys(book).sort().slice(-days);
  return Object.fromEntries(keep.map((d) => [d, book[d]]));
}
function usesSince(book, nowIso, days) {
  const now = new Date(nowIso);
  const wanted = new Set(Array.from({ length: days }, (_, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i).toISOString())));
  const out = {};
  for (const [day, counts] of Object.entries(book)) {
    if (!wanted.has(day)) continue;
    for (const [k, n] of Object.entries(counts)) out[k] = (out[k] ?? 0) + n;
  }
  return out;
}
var TEST_LIKE = /^(Bash|PowerShell)\((node --test|npx (vitest|jest|mocha|playwright test)|vitest|jest|mocha|pytest|python -m pytest|go test|cargo test|deno test|bun test|dotnet test|mvn test|gradle test|(npm|pnpm|yarn|bun) run test(:[\w-]+)?)\)$/;
function guessUse(key, uses) {
  if (!TEST_LIKE.test(key)) return void 0;
  return uses.includes("test") ? "test" : uses.includes("check") ? "check" : void 0;
}

// src/shell/board.ts
var BOARD_ID = "gemworks-board";
var DIALOG_ID = "gemworks-dialog";
var TAB_IDS = ["sessions", "items", "made", "flow", "tools"];
var HOME_TAB = "items";
function tabs(t = ZH, ids = TAB_IDS) {
  const label = (id) => {
    switch (id) {
      case "sessions":
        return t("\u4F1A\u8BDD");
      case "flow":
        return t("\u6D41\u7A0B");
      case "items":
        return t("\u5DE5\u4F5C\u9879");
      case "made":
        return t("\u4EA7\u7269");
      case "journal":
        return t("\u8BB0\u5F55");
      case "tools":
        return t("\u5DE5\u5177");
    }
  };
  return ids.map((id) => ({ id, label: label(id) }));
}
var ICON_TONE = { ask: "warning", done: "success", warn: "error" };
var ICON_CHAR = { ask: "?", done: "\u2713", warn: "!" };
var ICON_COLOR = { ask: "#c98a1b", done: "#2e9e5b", warn: "#d6453d" };
var ICON_MARK = { ask: "M9.6 9.3a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5V14M12 17h.01", done: "M8.5 12.2l2.4 2.4 4.6-5", warn: "M12 7.5v5.5M12 16.5h.01" };
var iconSvg = (k) => `<svg ${SVG_XMLNS} viewBox="0 0 24 24" fill="none" stroke="${ICON_COLOR[k]}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="${ICON_MARK[k]}"/></svg>`;
var ICON_SVG = { ask: iconSvg("ask"), done: iconSvg("done"), warn: iconSvg("warn") };
var GLYPH_PATH = {
  sessions: '<path d="M4 5h16v11H9l-5 4z"/>',
  flow: '<rect x="3" y="3" width="7" height="5" rx="1"/><rect x="14" y="16" width="7" height="5" rx="1"/><path d="M6.5 8v5h11v3"/>',
  items: '<path d="M10 6h10M10 12h10M10 18h10M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>',
  made: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  journal: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  tools: '<path d="M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 15V3M8 7l4-4 4 4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  upgrade: '<circle cx="12" cy="12" r="9"/><path d="M12 16V8M8.5 11.5 12 8l3.5 3.5"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  artifact: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  evidence: '<path d="M6 3h8l4 4v14H6z"/><path d="M9.5 14l2 2 3.5-4"/>',
  move: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  refused: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
  start: '<circle cx="12" cy="12" r="8.5"/><path d="M10.5 9l4 3-4 3z"/>',
  waits: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6M14 9v6"/>',
  done: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>',
  board: '<rect x="4" y="3" width="16" height="5" rx="1"/><rect x="4" y="10" width="11" height="5" rx="1"/><rect x="4" y="17" width="7" height="4" rx="1"/>',
  // A region being captured: four corners round a dot.
  capture: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="2.5"/>',
  split: '<path d="M13 5h7v14h-7"/><path d="M3 12h10M10 9l3 3-3 3"/>',
  box: '<rect x="4" y="4" width="16" height="16" rx="4"/>',
  boxon: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>',
  radio: '<circle cx="12" cy="12" r="8"/>',
  radioon: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2" stroke-width="4"/>',
  go: '<path d="M9.5 6l6 6-6 6"/>',
  delete: '<path d="M5 7h14M9.5 7V4.5h5V7M7.5 7l.8 13h7.4l.8-13"/>',
  locate: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
  unfold: '<path d="M7 10l5 5 5-5"/>',
  fold: '<path d="M10 7l5 5-5 5"/>',
  // A list to open in full: two chevrons pointing apart; to fold back to its first lines: pointing together.
  spread: '<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>',
  gather: '<path d="M8 5l4 4 4-4M8 19l4-4 4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>'
};
var GLYPH_COLOR = {
  normal: "#8a8986",
  dim: "#8a8986",
  active: "#0077be",
  success: "#2e9e5b",
  warning: "#c98a1b",
  error: "#d6453d",
  brand: "#ef3b3f",
  mark: "#8b5cf6"
};
function glyphSvg(g, tone = "dim") {
  return `<svg ${SVG_XMLNS} viewBox="0 0 24 24" fill="none" stroke="${GLYPH_COLOR[tone]}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${GLYPH_PATH[g]}</svg>`;
}
function entryGlyph(e) {
  if (e.kind === "refused") return "refused";
  switch (e.cause) {
    case "enter":
      return "start";
    case "patch":
    case "expire":
      return "evidence";
    case "pause":
      return "waits";
    default:
      return "move";
  }
}
var text = (s, columns, tone = "normal") => ({ kind: "text", text: truncate(s, columns), tone });
var button = (key, label, columns, action, primary) => ({ kind: "button", key, label: truncate(label, columns), action, ...primary ? { primary } : {} });
var buttons = (items) => ({ kind: "buttons", items });
function inputAction(field, typed, target) {
  if (field === "tool-search") return { op: "tool-search", query: typed };
  const s = typed.trim();
  if (s === "") return void 0;
  if (field === "import-workflow") return { op: "import", path: s };
  if (field === "import-reference") return { op: "import-file", path: s };
  if (field === "new-use") return target === void 0 ? void 0 : { op: "learn", lessons: [{ kind: "use", key: target, use: s }] };
  if (field === "memory-hook") return target === void 0 ? void 0 : { op: "memory-set", file: target, hook: s };
  const [tool, use] = s.split("|").map((x) => x.trim());
  if (tool === void 0 || tool === "") return void 0;
  return { op: "learn", lessons: use !== void 0 && use !== "" ? [{ kind: "use", key: tool, use }] : [{ kind: "allow", key: tool, where: "*" }] };
}
function outwardRows(keys, t = ZH, columns) {
  const shown = keys.filter(isOutwardKey);
  const rows = [{ kind: "section", key: "outward", text: t("\u5BF9\u5916\u52A8\u4F5C") }];
  if (shown.length === 0) return [...rows, text(t("\u63A8\u9001\u3001\u53D1\u5E03\u3001\u90E8\u7F72\u3001\u53D1\u6D88\u606F\u4E4B\u524D\u90FD\u5148\u95EE\u4F60\uFF1B\u8FD8\u6CA1\u6709\u653E\u884C\u8FC7\u7684\u3002"), columns, "dim")];
  for (const k of shown) {
    rows.push({
      kind: "entry",
      key: `outward-${k}`,
      title: keyWords(k),
      tag: t("\u5DF2\u653E\u884C"),
      tone: "normal",
      extra: { key: `outward-forget-${k}`, label: t("\u5220\u9664"), tone: "danger", action: { op: "outward-forget", key: k, confirm: { question: t("\u5220\u9664 {0}\uFF1F\u4E4B\u540E\u5B83\u518D\u8981\u8FD0\u884C\u65F6\u4F1A\u5148\u95EE\u4F60\u3002", keyWords(k)), yes: t("\u5220\u9664") } } }
    });
  }
  return rows;
}
function localDay(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function spendRows(sessions, t = ZH, columns, now) {
  const days = spendByDay(sessions, localDay);
  if (days.length === 0) return [];
  const wan = (n) => (n / 1e4).toFixed(n < 1e5 ? 1 : 0);
  const today = now !== void 0 ? localDay(now) : "";
  const spent = days.find((d) => d.day === today)?.tokens ?? 0;
  return [
    { kind: "section", key: "critique-spend", text: t("\u8BC4\u8BBA\u82B1\u8D39"), note: t("\u7F13\u5B58\u8BFB\u53D6\u6309 1/10 \u8BA1") },
    text(t("\u4ECA\u5929 {0} / {1} \u4E07 token", wan(spent), wan(CRITIQUE_DAILY)), columns, spent >= CRITIQUE_DAILY ? "warning" : "normal"),
    ...spent >= CRITIQUE_DAILY ? [text(t("\u4ECA\u5929\u7684\u8BC4\u8BBA\u989D\u5EA6\u7528\u5B8C\u4E86\uFF0C\u660E\u5929\u7EE7\u7EED"), columns, "warning")] : [],
    ...days.filter((d) => d.day !== today).map((d) => text(t("{0}\uFF1A{1} \u4E07 token \xB7 {2} \u9879", d.day, wan(d.tokens), d.items), columns, "dim"))
  ];
}
function whereOwn(env, tidy, t, columns) {
  if (env.length === 0) return {};
  const room = columns - cellWidth(t("\u672C\u4F1A\u8BDD")) - (tidy ? cellWidth(t("\u6574\u7406")) + 1 : 0) - cellWidth(t("\u5BFC\u5165")) - 1 - cellWidth(t("\u5BFC\u51FA")) - 4;
  return { note: truncate(env.join(" \xB7 "), Math.max(10, room)) };
}
function paneRows(o) {
  const { t, columns } = o;
  const head = o.problem !== null ? [text(o.problem, columns, "error")] : [];
  const status = o.shell?.status ?? null;
  const own = o.shell !== null && o.shell.status === null && o.shell.problem?.quiet === true;
  const wait = o.board === null && head.length === 0 && !own ? [text(t("\u6B63\u5728\u8BFB\u53D6\u770B\u677F\u2026"), columns, "dim")] : [];
  if (o.tab === "sessions") {
    const own2 = sessionRows(o.prompts, o.board?.artifacts?.commits ?? [], t, columns, o.now, { item: o.sessionItem, runs: o.sessionRuns, ...o.moved !== void 0 ? { moved: o.moved } : {}, ...o.scrolls !== void 0 ? { scrolls: o.scrolls } : {}, ...o.unfolded !== void 0 ? { expanded: o.unfolded } : {}, ...o.sessionLimit !== void 0 ? { limit: o.sessionLimit } : {}, ...o.picked !== void 0 ? { picked: o.picked } : {}, tidying: o.tidying === true, edits: o.edits !== false });
    const exports = {
      button: (s) => ({ key: `export-${s}`, label: t("\u5BFC\u51FA"), action: { op: "export", session: s } }),
      under: (s) => (o.exportedFor ?? "own") === s ? exportedRows(o.exported, o.root, t) : []
    };
    const picked = (o.picked ?? []).filter((id) => o.prompts.some((p) => p.id === id));
    const heading = o.tidying === true ? { kind: "section", key: "own", text: t("\u672C\u4F1A\u8BDD"), note: picked.length > 0 ? t("\u5DF2\u9009 {0} \u8F6E", picked.length) : t("\u9009\u8981\u6574\u7406\u7684\u8F6E\u6B21"), actions: [
      ...picked.length > 0 ? [
        { key: "split-picked", label: t("\u62C6\u6210\u65B0\u4F1A\u8BDD"), action: { op: "split-picked", remove: false } },
        { key: "remove-picked", label: t("\u5220\u9664"), action: { op: "split-picked", remove: true } },
        { key: "pick-after", label: t("\u8FDE\u540C\u4E4B\u540E\u7684"), action: { op: "pick-after" } }
      ] : [],
      { key: "tidy-off", label: t("\u5B8C\u6210").trim(), action: { op: "tidy", on: false } }
    ] } : { kind: "section", key: "own", text: t("\u672C\u4F1A\u8BDD"), ...whereOwn(o.env ?? [], o.prompts.length > 0, t, columns), actions: [
      ...o.prompts.length > 0 && o.edits !== false ? [{ key: "tidy-on", label: t("\u6574\u7406"), action: { op: "tidy", on: true } }] : [],
      { key: "import-session", label: t("\u5BFC\u5165"), action: { op: "import-file" } }
    ], fold: exports.button("own") };
    return [
      ...head,
      heading,
      ...exports.under("own"),
      ...own2,
      ...othersRows(o.project, t, columns, o.now, exports),
      // What used to be 记录's: the project's memory and what every session decided.
      ...memoryRows(o.memory, t, columns, o.now),
      ...decisionRows(o.project, t, columns, o.now)
    ];
  }
  const suggestions = o.board !== null ? [...toolSuggestions(o.board, o.usage, o.dismissed, t), ...ciSuggestions(o.board, o.shell?.units ?? [], o.dismissed, t)] : [];
  const work = o.coach !== void 0 && o.tab === "items" ? workRows(o.coach.items, o.coach.flows, t, { asks: o.coach.asks ?? [], ...o.coach.own !== void 0 ? { own: o.coach.own } : {}, ...o.coach.open !== void 0 ? { open: o.coach.open } : {}, ...o.coach.unfolded !== void 0 ? { unfolded: o.coach.unfolded } : {}, ...o.coach.sessions !== void 0 ? { sessions: o.coach.sessions, triage: pendingTriage(o.coach.sessions, o.coach.items) } : {}, ...o.coach.triageView !== void 0 ? { triageView: o.coach.triageView } : {}, ...o.coach.gone !== void 0 ? { gone: o.coach.gone } : {}, ...o.coach.doing !== void 0 ? { doing: o.coach.doing } : {}, ...o.madeAll != null ? { made: o.madeAll.entries } : {}, ...o.now !== void 0 ? { now: o.now } : {} }) : [];
  const coached = o.coach !== void 0 && o.tab === "flow" ? manualRows(o.coach.items, o.coach.flows, o.coach.practices ?? [], t, {
    focus: o.coach.focus,
    expanded: o.coach.expanded ?? null,
    menu: o.coach.menu ?? null,
    ...o.coach.anywhereFrom !== void 0 ? { anywhereFrom: o.coach.anywhereFrom } : {},
    // The work on its way through each flow is listed as the work items tab lists it: whose turn, which presses.
    work: { ...o.coach.own !== void 0 ? { own: o.coach.own } : {}, ...o.coach.unfolded !== void 0 ? { unfolded: o.coach.unfolded } : {}, ...o.coach.sessions !== void 0 ? { sessions: o.coach.sessions } : {}, ...o.coach.gone !== void 0 ? { gone: o.coach.gone } : {}, ...o.coach.doing !== void 0 ? { doing: o.coach.doing } : {}, ...o.now !== void 0 ? { now: o.now } : {} },
    ...o.now !== void 0 ? { now: o.now } : {},
    ...o.coach.proposals !== void 0 ? { proposals: o.coach.proposals } : {},
    ...o.coach.rules !== void 0 ? { rules: o.coach.rules } : {},
    ...o.coach.skipped !== void 0 ? { skipped: o.coach.skipped } : {},
    ...o.coach.ledger !== void 0 ? { ledger: o.coach.ledger } : {}
  }) : [];
  if (o.tab === "items") return [...head, ...work, ...itemRows({ board: o.board, status, inbox: o.inbox, columns, t, now: o.now, doneOpen: o.doneOpen, droppedOpen: o.droppedOpen === true, dismissed: o.dismissed, suggestions, artifactMenu: o.artifactMenu ?? null, docsOpen: o.docsOpen === true }), ...wait];
  if (o.tab === "made") {
    const reported = o.coach?.items ?? [];
    const flowItems = o.board?.items ?? [];
    const words = (id) => {
      const r = reported.find((i) => i.id === id);
      if (r !== void 0) return r.status === "done" ? `\u2713 ${r.title}` : r.title;
      const f = flowItems.find((i) => i.id === id);
      return f !== void 0 ? f.title ?? f.id : void 0;
    };
    return [...head, ...madeTabRows(o.madeAll, o.madeView ?? MADE_VIEW, words, t, o.now)];
  }
  if (o.tab === "tools") return [...head, ...toolRows({ board: o.board, columns, t, usage: o.usage, suggestions, query: o.toolQuery, menu: o.toolMenu, naming: o.toolNaming, open: o.toolsOpen }), ...outwardRows(o.outward ?? [], t, columns), ...spendRows(o.spends ?? [], t, columns, o.now)];
  if (o.board === null) return head.length > 0 ? [...head, ...coached] : [...coached, ...wait];
  if (o.tab === "flow") return [...head, ...coached, ...status !== null && o.coach !== void 0 ? [{ kind: "section", key: "strict", text: t("\u56FA\u5316\u6D41\u7A0B"), note: t("\u53EA\u80FD\u4F60\u628A\u4E8B\u653E\u8FDB\u53BB\uFF0C\u6302\u7740\u7684\u89C4\u5B9A\u4F1A\u771F\u62E6") }] : [], ...flowRows({ board: o.board, status, columns, t, ...o.now !== void 0 ? { now: o.now } : {}, selected: o.flowState, switching: o.switching, workflows: o.workflows })];
  return [
    ...head,
    ...journalRows({ board: o.board, status, filter: o.filter, menu: o.expanded, evidence: o.evidence, prompts: o.prompts, columns, maxRows: Math.max(1, o.maxRows - head.length), t, now: o.now }),
    ...memoryRows(o.memory, t, columns, o.now),
    ...decisionRows(o.project, t, columns, o.now)
  ];
}
function exportedRows(path, root, t) {
  return path === null || path === void 0 || path === "" ? [] : [buttons([{ key: "exported", label: t("\u5DF2\u5BFC\u51FA {0}", path), action: { op: "open-file", path: projectPath(root, path) } }])];
}
var USE_WORDS = {
  edit: "\u6539\u6587\u4EF6",
  test: "\u8DD1\u6D4B\u8BD5",
  pr: "\u5F00 PR",
  check: "\u68C0\u67E5",
  note: "\u5199\u4E8B\u9879",
  "deploy-staging": "\u90E8\u7F72\u5230 staging",
  "deploy-prod": "\u90E8\u7F72\u5230 production",
  image: "\u51FA\u56FE",
  video: "\u51FA\u89C6\u9891",
  voice: "\u914D\u97F3",
  render: "\u6E32\u67D3",
  "todo-check": "\u67E5\u5F85\u529E",
  "stale-check": "\u67E5\u8FC7\u671F\u7247\u6BB5"
};
var useWords = (use, t = ZH) => USE_WORDS[use] !== void 0 ? t(USE_WORDS[use]) : use;
var toolWords = (key) => key.replace(/^Bash\((.*)\)$/s, "$1");
function flowRows(o) {
  const { board, status, columns, t } = o;
  const current = status?.state?.id;
  const acting = status?.item.kind === "item" && status.paused !== true;
  const next = new Map((status?.next ?? []).map((x) => [x.name, x]));
  const rows = [];
  const name = status?.workflow.default ?? status?.workflow.name;
  if (status !== null) {
    rows.push({ kind: "heading", key: "flow-title", text: status.workflow.title, sub: status.workflow.name, action: { key: "flow-switch", label: o.switching ? t("\u6536\u8D77") : t("\u6DFB\u52A0\u4E00\u7C7B\u6D3B \u25BE"), action: { op: "flow-switch", open: !o.switching } } });
  }
  if (o.switching) {
    if (o.workflows === null) rows.push(text(t("\u6B63\u5728\u8BFB\u53D6\u2026"), columns, "dim"));
    else {
      rows.push(buttons([
        ...o.workflows.installed.map((w) => ({ key: `use-${w}`, label: w, ...w === name ? { primary: true } : {}, action: { op: "use", workflow: w } })),
        ...o.workflows.bundled.filter((w) => !o.workflows?.installed.includes(w)).map((w) => ({ key: `add-${w}`, label: t("\u6DFB\u52A0 {0}", w), action: { op: "add", workflow: w } }))
      ]));
      rows.push(text(t("\u6DFB\u52A0\u4EE5\u540E\uFF0C\u65B0\u7684\u5DE5\u4F5C\u9879\u8D70\u5B83\uFF1B\u5DF2\u7ECF\u5F00\u59CB\u7684\u7167\u65E7\u3002"), columns, "dim"));
    }
    rows.push({ kind: "input", key: "import-workflow", placeholder: t("\u5BFC\u5165\uFF1A\u6D41\u7A0B\u6587\u4EF6\u6216\u76EE\u5F55\u7684\u8DEF\u5F84"), field: "import-workflow" });
  }
  const me = status?.item.kind === "item" ? status.item.id : void 0;
  for (const w of board.items.filter((i) => (i.depends ?? []).some((d) => d.id === me && !d.done))) {
    rows.push(text(`${w.flow ?? ""} \xB7 ${w.stateTitle ?? w.state} \xB7 ${t("\u7B49\u300C{0}\u300D", status?.title ?? me ?? "")}`, columns, "dim"));
    rows.push(text(t("\u7531\u300C{0}\u300D\u8F6C\u5165\uFF0C\u5B8C\u6210\u540E\u8FD4\u56DE\u300C{0}\u300D\u3002", w.title ?? w.id), columns, "dim"));
  }
  for (const i of othersWaiting(board, status?.item.kind === "item" ? status.item.id : void 0, t).filter((x) => board.items.find((b) => `asks-${b.id}` === x.key)?.about === "flow")) {
    rows.push({ kind: "card", key: `flow-${i.key}`, icon: "ask", verb: i.verb, title: i.title, ...i.tag !== void 0 ? { tag: i.tag } : {}, detail: i.detail, actions: i.actions });
  }
  rows.push(flowRow(board, current, acting, next, t));
  const order = board.picture.flow.ranks.flat().filter((id) => board.states.some((s) => s.id === id));
  const pick = o.selected !== null && board.states.some((s) => s.id === o.selected) ? o.selected : current ?? order[0];
  rows.push(buttons(order.map((id) => {
    const s = board.states.find((x) => x.id === id);
    return { key: `state-${id}`, label: s?.title ?? id, ...id === pick ? { primary: true } : {}, action: { op: "flow-state", id } };
  })));
  const state = board.states.find((s) => s.id === pick);
  if (state === void 0) return rows;
  rows.push({ kind: "heading", key: "state-title", text: state.title, sub: state.id === current ? t("\u6B64\u523B\u5728\u8FD9\u91CC") : "" });
  if (state.description !== "") rows.push(text(state.description, columns, "dim"));
  const bound = (use) => board.tools.filter((r) => r.for === use).map((r) => toolWords(r.tool)).join(" \xB7 ");
  const everywhere = board.tools.filter((r) => r.for === void 0 && r.allow.includes("*")).map((r) => toolWords(r.tool));
  const denied = board.tools.filter((r) => r.for === void 0 && (r.deny.includes(state.id) || r.deny.includes("*"))).map((r) => toolWords(r.tool));
  rows.push({ kind: "section", key: "uses-here", text: t("\u6B64\u6B65\u53EF\u7528") });
  for (const use of state.uses) rows.push({ kind: "entry", key: `use-${use}`, title: useWords(use, t), tag: bound(use) || t("\u6CA1\u6709\u7ED1\u5DE5\u5177"), tone: "normal" });
  if (everywhere.length > 0) rows.push({ kind: "entry", key: "use-everywhere", title: t("\u6240\u6709\u6B65\u9AA4\u53EF\u7528"), tag: everywhere.join(" \xB7 "), tone: "normal" });
  if (state.uses.length === 0 && everywhere.length === 0) rows.push(text(`  ${t("\u6CA1\u6709")}`, columns, "dim"));
  const elsewhere = board.fences.filter((f) => !f.states.includes(state.id));
  if (elsewhere.length > 0 || denied.length > 0) {
    rows.push({ kind: "section", key: "uses-not-here", text: t("\u6B64\u6B65\u4E0D\u53EF\u7528") });
    for (const f of elsewhere) rows.push({ kind: "entry", key: `fence-${f.use}`, title: useWords(f.use, t), tag: f.states.length > 0 ? t("\u53EA\u5728{0}", f.states.map((id) => board.states.find((s) => s.id === id)?.title ?? id).join("\u3001")) : t("\u54EA\u4E00\u683C\u90FD\u6CA1\u6709"), tone: "dim" });
    for (const d of denied) rows.push({ kind: "entry", key: `deny-${d}`, title: d, tag: t("\u8BCD\u5178\u91CC\u62D2\u7EDD"), tone: "dim" });
  }
  rows.push(text(t("\u672A\u5206\u7C7B\u7684\u5DE5\u5177\u5728\u6240\u6709\u6B65\u9AA4\u7167\u5E38\u53EF\u7528\u3002"), columns, "dim"));
  if (state.id === current && status !== null) {
    const ticks = [...new Set(status.next.flatMap((x) => x.reads))].filter((v) => status.sources[v] === "human");
    if (ticks.length > 0 && acting) {
      rows.push({ kind: "section", key: "ticks", text: t("\u5F85\u4F60\u52FE\u9009") });
      rows.push(buttons(ticks.map((v) => {
        const on = status.vars[v] === true;
        return { key: `mark-${v}`, label: `${on ? "[x]" : "[ ]"} ${v}`, action: { op: "mark", variable: v, checked: !on } };
      })));
    }
    if (board.clocks.length > 0 && o.now !== void 0) {
      const since = status.state?.since;
      for (const c of board.clocks) {
        const held = since !== void 0 ? between(since, o.now) : NaN;
        const left = Number.isFinite(held) ? c.ms - held > 0 ? t("\u8FD8\u6709 {0}", durationText(c.ms - held, t)) : t("\u5DF2\u5230") : "";
        rows.push(text(`${t("{0}\uFF1A\u505C\u7559\u6EE1 {1}", c.name, c.iso)}${left ? `  ${left}` : ""}`, columns, "dim"));
      }
    }
  }
  return rows;
}
function flowRow(board, current, acting, next, t) {
  const { flow, overlay } = board.picture;
  const states = new Map(board.states.map((s) => [s.id, s]));
  const trans = new Map(board.transitions.map((x) => [x.name, x]));
  const rankOf = /* @__PURE__ */ new Map();
  flow.ranks.forEach((ids, r) => {
    for (const id of ids) rankOf.set(id, r);
  });
  const ranks = flow.ranks.map((ids) => ids.flatMap((id) => {
    const s = states.get(id);
    if (s === void 0) return [];
    const here = id === current;
    const n2 = overlay.counts?.[id] ?? 0;
    return [{ id, title: s.title, initial: s.initial, final: s.final, current: here, count: here && n2 === 1 ? 0 : n2, uses: s.uses }];
  }));
  const taken = new Set(overlay.taken ?? []);
  let n = 0;
  const edges = flow.edges.flatMap((e) => {
    const x = trans.get(e.name);
    if (x === void 0) return [];
    const here = e.from === current;
    const step = here ? next.get(e.name) : void 0;
    const blocked = step !== void 0 && !step.holds;
    const guard = x.guard !== void 0 ? `  ${x.judge === "model" ? t("\u5F53") : t("\u8981\u6C42")} ${x.guard}${blocked ? t("\uFF08\u672A\u6EE1\u8DB3\uFF09") : ""}` : "";
    const row = {
      name: e.name,
      from: e.from,
      to: e.to,
      kind: e.kind,
      back: e.kind === "lane" && (rankOf.get(e.to) ?? 0) < (rankOf.get(e.from) ?? 0),
      text: `${howText(x, t)}${guard}`,
      approval: x.approval,
      taken: taken.has(e.name)
    };
    const holds = overlay.holds?.[e.name];
    if (holds !== void 0) row.holds = holds;
    if (here && acting && !blocked) row.press = { n: ++n, action: { op: "advance", to: e.to } };
    return [row];
  });
  return { kind: "flow", key: "flow-picture", ranks, edges, svg: board.picture.svg };
}
function projectPath(root, rel) {
  const slashed = rel.split("\\").join("/");
  return /^(\/|[A-Za-z]:\/)/.test(slashed) ? slashed : `${root.split("\\").join("/").replace(/\/+$/, "")}/${slashed}`;
}
function stepsOf(board, current) {
  const entered = new Set(board.timeline.flatMap((e) => e.kind === "snapshot" ? [e.state] : []));
  return board.picture.flow.ranks.flat().flatMap((id) => {
    const s = board.states.find((x) => x.id === id);
    return s === void 0 ? [] : [{ title: s.title, passed: entered.has(id) && id !== current, current: id === current }];
  });
}
function artifactsTag(p, t = ZH) {
  if (p === void 0) return void 0;
  const ours = p.commits.filter((c) => c.ours);
  if (ours.length === 1) return ours[0].sha.slice(0, 8);
  if (ours.length > 1) return t("{0} \u4E2A\u63D0\u4EA4", ours.length);
  return p.written.length > 0 ? t("{0} \u4E2A\u6587\u4EF6", p.written.length) : void 0;
}
function heldRows(held, open, t = ZH, now) {
  const count = held.prs.length + held.branches.length;
  if (count === 0) return [];
  const rows = [{ kind: "section", key: "held", text: t("\u5DF2\u6682\u7F13"), count, fold: { key: "fold-held", label: open ? t("\u6536\u8D77") : t("\u5C55\u5F00"), action: { op: "fold", what: "held", open: !open } } }];
  if (!open) return rows;
  const bringBack = (key, dismissed) => ({ key, label: t("\u53D6\u6D88\u6682\u7F13"), action: { op: "undismiss", key: dismissed } });
  for (const p of held.prs) {
    const checks = p.green ? t("\u68C0\u67E5\u5168\u90E8\u901A\u8FC7") : p.failing.length > 0 ? t("{0} \u5931\u8D25", p.failing.join("\u3001")) : t("\u68C0\u67E5\u4E2D");
    rows.push({ kind: "entry", key: `held-pr-${p.number}`, title: `#${p.number}`, tag: `${p.branch} \xB7 ${checks}`, tone: "normal", extra: bringBack(`restore-pr-${p.number}`, `green:${p.number}`) });
  }
  for (const h of held.branches) {
    const ago = h.newestAt !== void 0 && now !== void 0 ? agoText(h.newestAt, now, t) : "";
    rows.push({ kind: "entry", key: `held-${h.branch}`, title: h.branch, tag: [t("{0} \u4E2A\u63D0\u4EA4", h.ahead), ago].filter((x) => x !== "").join(" \xB7 "), tone: "normal", extra: bringBack(`restore-${h.branch}`, `unpushed:${h.branch}`) });
  }
  return rows;
}
function itemRows(o) {
  const { board, status, t, columns } = o;
  const current = status?.item.kind === "item" ? status.item.id : void 0;
  const states = new Map((board?.states ?? []).map((s) => [s.id, s]));
  const nameOf = (i) => i.title ?? i.id;
  const stateTitle = (id) => states.get(id)?.title ?? id;
  const made = board?.artifacts !== void 0 && board.artifacts.item === current ? artifactsTag(board.artifacts, t) : void 0;
  const rows = [{ kind: "section", key: "waiting", text: t("\u5F85\u5904\u7406") }];
  const others = othersWaiting(board, current, t);
  const gist = board?.items.find((i) => i.id === current)?.gist;
  for (const i of pendingList(o.inbox, [...others, ...o.suggestions ?? []])) {
    const mine = i.kind === "approve" && i.tag === void 0;
    const tag = i.tag ?? (mine ? made : void 0);
    rows.push({
      kind: "card",
      key: i.key,
      icon: i.kind === "stuck" || i.kind === "broken" ? "warn" : i.closes || i.kind === "resume" ? "done" : "ask",
      verb: i.verb,
      title: i.title,
      ...tag !== void 0 ? { tag } : {},
      detail: mine && gist !== void 0 ? [gist] : i.detail,
      actions: i.actions
    });
  }
  const items = board?.items ?? [];
  for (const i of items.filter((x) => x.end === "merged" && x.id !== current && !(o.dismissed ?? []).includes(`close-${x.id}`)).sort((a, b) => b.at.localeCompare(a.at))) {
    rows.push({
      kind: "card",
      key: `close-${i.id}`,
      icon: "done",
      verb: "",
      title: t("{0} \u5DF2\u5408\u5E76", nameOf(i)),
      detail: [
        i.pr?.state === "merged" ? t("\u5DF2\u5408\u5165 main\uFF08PR #{0}\uFF09", i.pr.number) : t("\u5DF2\u5408\u5165 main"),
        i.worktree !== void 0 ? t("\u6536\u5C3E\u5C06\u5220\u9664 worktree {0} \u53CA\u672C\u5730\u5206\u652F\uFF08\u4EC5\u5F53\u63D0\u4EA4\u5DF2\u5168\u90E8\u5408\u5165 main\uFF09\u3002", lastSegment(i.worktree)) : t("\u6536\u5C3E\u5C06\u5220\u9664\u672C\u5730\u5206\u652F\uFF08\u4EC5\u5F53\u63D0\u4EA4\u5DF2\u5168\u90E8\u5408\u5165 main\uFF09\u3002")
      ],
      actions: [
        { key: `close-go-${i.id}`, label: t("\u6536\u5C3E"), primary: true, action: { op: "close-item", id: i.id, ...i.worktree !== void 0 ? { worktree: i.worktree } : {} } },
        { key: `close-keep-${i.id}`, label: t("\u4FDD\u7559"), action: { op: "dismiss", key: `close-${i.id}` } }
      ]
    });
  }
  if (rows.length === 1) rows.push(text(t("\u6682\u65E0"), columns, "dim"));
  if (board === null) return rows;
  rows.push(...artifactRows(board.artifacts, current, { t, columns, ...o.now !== void 0 ? { now: o.now } : {}, menu: o.artifactMenu ?? null, docsOpen: o.docsOpen === true }));
  const waiting = /* @__PURE__ */ new Set([...items.filter((i) => i.id !== current && (i.asks?.length ?? 0) > 0).map((i) => i.id), ...current !== void 0 && o.inbox.some((i) => i.kind === "approve") ? [current] : []]);
  const recent = (a, b) => b.at.localeCompare(a.at);
  const isDone = (i) => i.final === true || i.since === void 0 && states.get(i.state)?.final === true;
  const endOf = (i) => i.end ?? (isDone(i) ? "closed" : "doing");
  const stageOf = (i) => i.stateTitle ?? stateTitle(i.state);
  const queued = items.filter((i) => endOf(i) === "doing" && !waiting.has(i.id)).sort((a, b) => Number(b.id === current) - Number(a.id === current) || recent(a, b));
  const merged = items.filter((i) => endOf(i) === "merged").sort(recent);
  const done = items.filter((i) => endOf(i) === "closed").sort(recent);
  const dropped = items.filter((i) => endOf(i) === "dropped").sort(recent);
  const detailOf = (i) => {
    const end = endOf(i);
    const commits = i.commits === void 0 ? "" : i.commits === 0 ? end === "dropped" ? t("\u65E0\u63D0\u4EA4") : t("\u6682\u65E0\u63D0\u4EA4") : t("{0} \u4E2A\u63D0\u4EA4", i.commits);
    const pr = i.pr === void 0 ? "" : i.pr.state === "open" ? t("PR #{0} \u5F00\u7740", i.pr.number) : i.pr.state === "merged" ? t("PR #{0} \u5DF2\u5408\u5E76", i.pr.number) : t("PR #{0} \u5DF2\u5173\u95ED", i.pr.number);
    const where = end === "dropped" && i.file === void 0 ? t("\u5206\u652F\u5DF2\u5220\u9664") : i.worktree !== void 0 ? lastSegment(i.worktree) : "";
    return [where, commits, pr, o.now !== void 0 ? agoText(i.at, o.now, t) : ""].filter((x) => x !== "").join(" \xB7 ");
  };
  const me = items.find((i) => i.id === current);
  const waitingOnMe = items.filter((i) => (i.depends ?? []).some((d) => d.id === current && !d.done));
  if (me !== void 0 && waitingOnMe.length > 0) {
    rows.push({ kind: "section", key: "jumped", text: `${me.flow ?? ""} \xB7 ${nameOf(me)}` });
    rows.push({ kind: "steps", key: "steps", steps: stepsOf(board, me.state) });
    for (const w of waitingOnMe) rows.push(text(t("{0} \u7531{1}\u300C{2}\u300D\u8F6C\u5165\uFF0C\u5B8C\u6210\u540E\u8FD4\u56DE\u3002", me.since !== void 0 ? hhmm(me.since) : "", w.flow ?? "", nameOf(w)).trim(), columns, "dim"));
  }
  const flowsInPlay = [...new Set(queued.map((i) => i.flow ?? ""))];
  const byFlow = flowsInPlay.length > 1 ? [me?.flow ?? "", ...flowsInPlay.filter((f) => f !== (me?.flow ?? ""))].filter((f, n, all) => all.indexOf(f) === n && queued.some((i) => (i.flow ?? "") === f)) : [""];
  for (const f of byFlow) {
    const group = flowsInPlay.length > 1 ? queued.filter((i) => (i.flow ?? "") === f) : queued;
    rows.push({ kind: "section", key: `queued-${f}`, text: flowsInPlay.length > 1 && f !== "" ? t("\u5728\u505A \xB7 {0}", f) : t("\u5728\u505A"), count: group.length });
    if (group.length === 0) rows.push(text(`  ${t("\u6CA1\u6709")}`, columns, "dim"));
    for (const i of group) {
      const here = i.id === current;
      const waits = (i.depends ?? []).filter((d) => !d.done).map((d) => d.title ?? d.id);
      const tag = [i.by === "model" ? t("\u6A21\u578B\u63D0\u51FA") : i.by === "gemworks" ? t("gemworks \u8BB0\u7684") : "", here ? t("\u5F53\u524D") : "", stageOf(i), i.paused ? t("\u5DF2\u6682\u505C") : "", waits.length > 0 ? t("\u23F3 \u7B49\u300C{0}\u300D\u5B8C\u6210", waits.join("\u300D\u300C")) : "", here ? made ?? "" : ""].filter((x) => x !== "").join(" \xB7 ");
      const detail = detailOf(i);
      rows.push({ kind: "entry", key: `item-${i.id}`, title: nameOf(i), tag, tone: i.paused ? "warning" : "normal", ...detail !== "" ? { detail } : {}, ...here ? { current: true } : {}, ...!here && i.file !== void 0 ? { action: { op: "switch-file", file: i.file } } : {} });
    }
  }
  rows.push({ kind: "section", key: "merged", text: t("\u5DF2\u5408\u5E76"), count: merged.length });
  for (const i of merged) {
    const detail = detailOf(i);
    rows.push({ kind: "entry", key: `item-${i.id}`, title: nameOf(i), tag: i.id === current ? t("\u5F53\u524D") : "", tone: "normal", ...detail !== "" ? { detail } : {}, ...i.id === current ? { current: true } : {} });
  }
  const folded = (key, label, list, open) => {
    rows.push({ kind: "section", key, text: label, count: list.length, ...list.length > 0 ? { fold: { key: `fold-${key}`, label: open ? t("\u6536\u8D77") : t("\u5C55\u5F00"), action: { op: "fold", what: key, open: !open } } } : {} });
    if (open) for (const i of list) {
      const detail = detailOf(i);
      rows.push({ kind: "entry", key: `item-${i.id}`, title: nameOf(i), tag: stageOf(i), tone: "dim", ...detail !== "" ? { detail } : {} });
    }
  };
  folded("done", t("\u5DF2\u6536\u5C3E"), done, o.doneOpen);
  folded("dropped", t("\u653E\u5F03"), dropped, o.droppedOpen === true);
  const backlog = board.backlog;
  if (backlog !== null) {
    const loose = backlog.items.filter((i) => i.target === "");
    const stateOf = new Map(items.map((i) => [i.id, `#${i.state}`]));
    rows.push({ kind: "section", key: "backlog", text: t("\u5F85\u529E\u4E0E\u8FDB\u884C\u4E2D") });
    const boundHere = current !== void 0 && backlog.items.some((i) => i.target === current);
    for (const i of backlog.items) {
      if (i.target !== "") {
        const state = stateOf.get(i.target);
        rows.push(text(`  ${i.id}  ${i.title} \u2192 ${i.target}${state !== void 0 ? ` \xB7 ${state}` : ""}`, columns, i.target === current ? "success" : "normal"));
      }
    }
    if (loose.length > 0) {
      rows.push(text(t("backlog \u4E2D {0} \u9879\u672A\u5173\u8054\u5DE5\u4F5C\u9879", loose.length), columns, "dim"));
      for (const i of loose) {
        rows.push(current !== void 0 && !boundHere ? button(`bind-${i.id}`, t("\u7ED1\u5B9A {0}\uFF08{1}\uFF09\u5230 {2}", i.id, i.title, current), columns, { op: "bind", id: i.id }) : text(`  ${i.id}  ${i.title}${t("\uFF08\u5F85\u529E\uFF09")}`, columns, "dim"));
      }
    }
  }
  return rows;
}
function sizeText(bytes) {
  if (bytes === null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function folderLabel(name) {
  const parts = name.split("/").filter((x) => x !== "");
  if (parts.length <= 1) return "";
  return /^(\/|[A-Za-z]:\/)/.test(name) ? `\u2026/${parts.at(-2)}` : parts.slice(0, -1).join("/");
}
var DOCS_SHOWN = 2;
var COPIES_SHOWN = 3;
function artifactRows(p, current, o) {
  const { t, columns } = o;
  const m = p?.made;
  if (m === void 0 || current === void 0 || p?.item !== current) return [];
  if (m.links.length + m.files.length + m.images.length + m.docs.length + m.code.commits === 0) return [];
  const when = (at) => o.now !== void 0 ? dayText(at, o.now, t) : "";
  const line = (...parts) => parts.filter((x) => x !== "").join(" \xB7 ");
  const rows = [{ kind: "section", key: "artifacts", text: t("\u4EA7\u7269 \xB7 {0}", current) }];
  const label = (s) => {
    rows.push(text(s, columns, "dim"));
  };
  const online = m.links.filter((l) => onlineDocOf(l.open) !== void 0);
  const plain = m.links.filter((l) => onlineDocOf(l.open) === void 0);
  for (const [list, heading] of [[online, t("\u5728\u7EBF\u6587\u6863 \xB7 {0}", online.length)], [plain, t("\u94FE\u63A5 \xB7 {0}", plain.length)]]) {
    if (list.length === 0) continue;
    label(heading);
    for (const l of list) {
      const v = l.versions[0];
      const word = onlineDocOf(l.open)?.word;
      const title = word !== void 0 && l.name === l.open ? `${t(word)} ${onlineDocShort(l.open)}` : l.name;
      rows.push({ kind: "entry", key: `artifact-link:${l.open}`, title, tag: "", tone: "normal", detail: line(v !== void 0 && v.version !== "" ? t("\u7B2C {0} \u7248", v.version) : "", v !== void 0 ? when(v.at) : ""), link: { href: l.open, label: word !== void 0 ? `${t(word)} \u2197` : t("\u6253\u5F00 \u2197") } });
    }
  }
  if (m.docs.length > 0) {
    label(t("\u6587\u6863 \xB7 {0} \xB7 \u5728 git \u91CC", m.docs.length));
    for (const d of o.docsOpen ? m.docs : m.docs.slice(0, DOCS_SHOWN)) {
      const key = `doc:${d.path}`;
      rows.push({ kind: "entry", key: `artifact-${key}`, title: d.path, tag: "", tone: "normal", detail: line(t("{0} \u6B21\u63D0\u4EA4", d.commits), when(d.at)), action: { op: "artifact-menu", key: o.menu === key ? null : key } });
      if (o.menu === key) rows.push({ kind: "links", key: `menu-${key}`, items: [{ key: `open-${key}`, label: t("\u6253\u5F00"), action: { op: "open-file", path: d.open } }] });
    }
    if (m.docs.length > DOCS_SHOWN) rows.push(button("fold-docs", o.docsOpen ? t("\u6536\u8D77") : t("\u5176\u4F59 {0} \u4EFD", m.docs.length - DOCS_SHOWN), columns, { op: "fold", what: "docs", open: !o.docsOpen }));
  }
  const kept = (list, kind, heading) => {
    if (list.length === 0) return;
    label(heading);
    for (const f of list) {
      const key = `${kind}:${f.name}`;
      const v = f.versions[0];
      rows.push({ kind: "entry", key: `artifact-${key}`, title: lastSegment(f.name), tag: "", tone: "normal", detail: line(folderLabel(f.name), f.given === true ? t("\u7528\u6237\u63D0\u4F9B") : "", sizeText(v?.size ?? null), t("{0} \u7248", f.versions.length), v !== void 0 ? when(v.at) : ""), action: { op: "artifact-menu", key: o.menu === key ? null : key } });
      if (o.menu !== key) continue;
      const copies = f.versions.filter((x) => x.copy !== void 0).slice(0, COPIES_SHOWN);
      rows.push({ kind: "links", key: `menu-${key}`, items: [
        { key: `open-${key}`, label: t("\u6253\u5F00"), action: { op: "open-file", path: f.open } },
        ...copies.map((c) => ({ key: `copy-${key}-${c.version}`, label: t("\u6253\u5F00\u7B2C {0} \u7248\u526F\u672C", c.version), action: { op: "open-file", path: c.copy } })),
        ...f.history !== void 0 ? [{ key: `history-${key}`, label: t("\u67E5\u770B\u5386\u53F2"), action: { op: "open-file", path: f.history } }] : [],
        { key: `folder-${key}`, label: t("\u5728\u6587\u4EF6\u5939\u91CC\u663E\u793A"), action: { op: "open-file", path: f.open, reveal: true } }
      ] });
    }
  };
  kept(m.files, "file", t("\u6587\u4EF6 \xB7 {0} \xB7 \u4E0D\u5728 git \u91CC\uFF0C\u5B58\u4E86\u526F\u672C", m.files.length));
  kept(m.images, "image", t("\u56FE\u7247 \xB7 {0}", m.images.length));
  if (m.code.commits > 0) rows.push({ kind: "entry", key: "artifact-code", title: t("\u4EE3\u7801"), tag: t("{0} \u4E2A\u63D0\u4EA4 \xB7 \u6539\u4E86 {1} \u4E2A\u6587\u4EF6", m.code.commits, m.code.files), tone: "normal" });
  return rows;
}
var lastSegment = (path) => path.split("/").filter((x) => x !== "" && x !== ".").at(-1) ?? path;
function rowFor(key, rows) {
  return bindingOf({ rows: [...rows], diagnostics: [] }, key);
}
function knownUses(board) {
  return [.../* @__PURE__ */ new Set([...board.fences.map((f) => f.use), ...board.tools.flatMap((r) => r.for !== void 0 ? [r.for] : [])])];
}
function ciSuggestions(board, units, dismissed, t = ZH) {
  const ci = board.ci;
  const dir = units.map((g) => g.match(/^(.+)\/\*\.geml$/)?.[1]).find((d) => d !== void 0);
  if (ci === void 0 || dir === void 0) return [];
  const short = ci.head.slice(0, 8);
  const key = `ci-${short}`;
  const path = `${dir}/${key}.geml`;
  if (dismissed.includes(key) || board.items.some((i) => i.file === path)) return [];
  const title = t("CI \u6302\u4E86\uFF1A{0}", ci.failed.join("\u3001"));
  return [{
    kind: "suggest",
    key: `suggest-${key}`,
    verb: t("\u51B3\u5B9A"),
    title,
    tag: t("\u5EFA\u8BAE \xB7 {0}", t("\u4E8B\u9879")),
    detail: [t("\u5728 {0} \u4E0A\uFF1B\u8BB0\u6210\u4E00\u4EF6\u4E8B\u9879\uFF0C\u4FEE\u597D\u518D\u9A8C\u6536\u3002", short)],
    actions: [
      { key: `note-${key}`, label: t("\u8BB0\u6210\u4E8B\u9879"), primary: true, action: { op: "new-item", path, title, text: `# \u73B0\u8C61 {#symptom}

${ci.failed.join("\u3001")} ${t("\u5728 {0} \u4E0A\u5931\u8D25\u3002", short)}`, dismiss: key } },
      { key: `dismiss-${key}`, label: t("\u4E0D\u7528"), action: { op: "dismiss", key } }
    ]
  }];
}
var SUGGEST_AFTER = 3;
function toolSuggestions(board, usage, dismissed, t = ZH) {
  const uses = knownUses(board);
  return Object.entries(usage).flatMap(([key, n]) => {
    if (n < SUGGEST_AFTER || dismissed.includes(key) || rowFor(key, board.tools) !== void 0) return [];
    const use = guessUse(key, uses);
    if (use === void 0) return [];
    const name = keyWords(key);
    return [{
      kind: "suggest",
      key: `suggest-${key}`,
      verb: t("\u51B3\u5B9A"),
      title: t("{0} \u7B97\u4F5C{1}", name, useWords(use, t)),
      tag: t("\u5EFA\u8BAE \xB7 {0}", t("\u5DE5\u5177")),
      detail: [t("\u8FD9\u4E24\u5929\u8DD1\u4E86 {0} \u6B21\uFF0C\u4E00\u6B21\u90FD\u6CA1\u8BB0\u6210{1}\u3002", n, useWords(use, t))],
      actions: [
        { key: `count-${key}`, label: t("\u7B97"), primary: true, action: { op: "learn", lessons: [{ kind: "use", key, use }] } },
        { key: `dismiss-${key}`, label: t("\u4E0D\u7B97"), action: { op: "dismiss", key } }
      ]
    }];
  }).sort((a, b) => a.key.localeCompare(b.key));
}
var GROUPS = [
  { id: "cli", label: "\u547D\u4EE4\u884C" },
  { id: "file", label: "\u6587\u4EF6" },
  { id: "mcp", label: "MCP" },
  { id: "skill", label: "Skill" },
  { id: "web", label: "\u7F51\u9875\u8BF7\u6C42" },
  { id: "model", label: "\u6A21\u578B\u670D\u52A1" },
  { id: "other", label: "\u5176\u4ED6" }
];
function toolRows(o) {
  const { board, t, columns } = o;
  const classify = board !== null;
  const dict = board?.tools ?? [];
  const rows = [{ kind: "input", key: "tool-search", placeholder: t("\u627E\u5DE5\u5177"), field: "tool-search", value: o.query }];
  for (const i of o.suggestions) rows.push({ kind: "card", key: `tools-${i.key}`, icon: "ask", verb: i.verb, title: i.title, ...i.tag !== void 0 ? { tag: i.tag } : {}, detail: i.detail, actions: i.actions });
  const uses = board !== null ? knownUses(board) : [];
  const counts = new Map(dict.map((r) => [r.tool, 0]));
  for (const [key, n] of Object.entries(o.usage)) {
    const row = rowFor(key, dict);
    const at = row?.tool ?? key;
    counts.set(at, (counts.get(at) ?? 0) + n);
  }
  const query = o.query.trim().toLowerCase();
  const quiet = [];
  for (const g of GROUPS) {
    const keys = [...counts.keys()].filter((k) => groupOf(k) === g.id).filter((k) => {
      if (query === "") return true;
      const row2 = dict.find((r) => r.tool === k);
      return [k, keyWords(k), row2?.for !== void 0 ? useWords(row2.for, t) : ""].some((s) => s.toLowerCase().includes(query));
    });
    if (keys.length === 0) {
      if (query === "" && (g.id === "skill" || g.id === "web" || g.id === "model")) quiet.push(t(g.label));
      continue;
    }
    const row = (k) => dict.find((r) => r.tool === k);
    const byRuns = keys.filter((k) => (counts.get(k) ?? 0) > 0).sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b));
    const preferred = keys.filter((k) => (counts.get(k) ?? 0) === 0 && row(k)?.default === true);
    const idle = keys.filter((k) => (counts.get(k) ?? 0) === 0 && row(k)?.default !== true);
    rows.push({ kind: "section", key: `group-${g.id}`, text: t(g.label) });
    for (const k of [...byRuns, ...preferred, ...idle]) {
      const r = row(k);
      const own = k.startsWith("mcp__gemworks__");
      const n = counts.get(k) ?? 0;
      const guess = r === void 0 ? guessUse(k, uses) : void 0;
      const menuOpen = classify && o.menu === k;
      rows.push({
        kind: "tool",
        key: `tool-${k}`,
        name: keyWords(k),
        use: own ? t("gemworks \u81EA\u5DF1\u7684") : !classify ? "" : r?.for !== void 0 ? `${useWords(r.for, t)}${r.default ? t("\uFF08\u9996\u9009\uFF09") : ""}` : r !== void 0 && r.allow.includes("*") ? t("\u6240\u6709\u6B65\u9AA4\u53EF\u7528") : t("\u672A\u5206\u7C7B"),
        guess: guess !== void 0 ? t("\u50CF{0}\uFF1F", useWords(guess, t)) : "",
        count: n > 0 ? t("{0} \u6B21", n) : "0",
        tone: n > 0 ? "normal" : "dim",
        ...own || !classify ? {} : { action: { op: "tool-menu", key: menuOpen ? null : k } }
      });
      if (menuOpen) {
        rows.push(text(`  ${t("\u5F52\u7C7B\u4E3A")}`, columns, "dim"));
        rows.push(buttons([
          ...uses.map((u) => ({ key: `classify-${k}-${u}`, label: useWords(u, t), ...r?.for === u ? { primary: true } : {}, action: { op: "learn", lessons: [{ kind: "use", key: k, use: u }] } })),
          { key: `name-${k}`, label: t("\u65B0\u7528\u9014\u2026"), action: { op: "tool-name", key: o.naming === k ? null : k } }
        ]));
        if (o.naming === k) rows.push({ kind: "input", key: `new-use-${k}`, placeholder: t("{0} \u7684\u65B0\u7528\u9014", keyWords(k)), field: "new-use", target: k });
        rows.push(buttons([
          ...r?.for !== void 0 && !r.default ? [{ key: `prefer-${k}`, label: t("\u8BBE\u4E3A\u540C\u7C7B\u9996\u9009"), action: { op: "learn", lessons: [{ kind: "default", key: k, use: r.for }] } }] : [],
          ...r !== void 0 ? [{ key: `forget-${k}`, label: t("\u5220\u6389\u8FD9\u4E00\u884C"), tone: "danger", action: { op: "learn", lessons: [{ kind: "forget", key: k }], confirm: { question: t("\u5220\u9664 {0} \u8FD9\u4E00\u884C\uFF1F\u4E4B\u540E\u6309\u672A\u5206\u7C7B\u7684\u5DE5\u5177\u5904\u7406\u3002", k), yes: t("\u5220\u9664") } } }] : [],
          { key: `close-${k}`, label: t("\u53D6\u6D88"), action: { op: "tool-menu", key: null } }
        ]));
      }
    }
  }
  if (quiet.length > 0) rows.push({ kind: "section", key: "group-quiet", text: quiet.join(" \xB7 ") }, text(t("\u8FD1\u4E24\u5929\u672A\u4F7F\u7528"), columns, "dim"));
  if (query !== "" && rows.length === 1 + o.suggestions.length) rows.push(text(t("\u6CA1\u6709\u5BF9\u5F97\u4E0A\u7684\u5DE5\u5177"), columns, "dim"));
  rows.push(text(classify ? t("\u6B21\u6570\u4E3A\u8FD1\u4E24\u5929\u7684\u5B9E\u9645\u8C03\u7528\u3002\u672A\u5206\u7C7B\u7684\u5DE5\u5177\u5728\u6BCF\u4E2A\u9636\u6BB5\u90FD\u7167\u5E38\u53EF\u7528\uFF1B\u70B9\u4E00\u884C\u53EF\u4EE5\u7ED9\u5B83\u5206\u7C7B\u3002") : t("\u6B21\u6570\u4E3A\u8FD1\u4E24\u5929\u7684\u5B9E\u9645\u8C03\u7528\u3002"), columns, "dim"));
  return rows;
}
function entryDetail(e, board, t = ZH) {
  if (e.kind === "refused") return [e.reason, ...e.call !== void 0 ? [t("\u54EA\u6B21\u8C03\u7528\uFF1A{0}", e.call)] : []];
  const out = [];
  const changed = e.changed ?? {};
  if (Object.keys(changed).length > 0) out.push(t("\u4F9D\u636E\uFF1A{0}", Object.entries(changed).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(" ")));
  if (e.call !== void 0) out.push(t("\u54EA\u6B21\u8C03\u7528\uFF1A{0}", e.call));
  if (e.tree !== void 0) out.push(t("\u5728\u54EA\u4EFD\u5185\u5BB9\u4E0A\uFF1A{0}", e.tree.length > 24 ? `${e.tree.slice(0, 24)}\u2026` : e.tree), board.tree === void 0 ? "" : board.tree === e.tree ? t("\u4E4B\u540E\u6CA1\u6539\u8FC7\uFF0C\u8FD8\u7B97\u6570") : t("\u5185\u5BB9\u53D8\u4E86\uFF0C\u8FC7\u671F"));
  return out.filter((x) => x !== "");
}
function sourceWords(source, t = ZH) {
  if (source === void 0) return t("\u6A21\u578B\u5199\u7684");
  if (source === "human") return t("\u4F60\u52FE\u7684");
  const [kind, what = ""] = source.split(/:(.*)/s);
  switch (kind) {
    case "tool":
      return t("\u8DD1 {0} \u5F97\u6765", what);
    case "git":
      return what === "committed" || what === "pushed" ? t("git \u67E5\u5230\u7684") : t("gh \u67E5\u5230\u7684");
    case "file":
      return t("\u6587\u4EF6 {0} \u5DF2\u751F\u6210", what);
    case "elapsed":
      return t("\u5DF2\u5230\u671F");
    default:
      return source;
  }
}
function valueWords(name, value, sources, t) {
  if (sources[name] === "human" && typeof value === "boolean") return value ? t("{0} \u88AB\u52FE\u4E0A", name) : t("{0} \u88AB\u53D6\u6D88", name);
  if (typeof value === "boolean") return `${name} ${value ? "\u2713" : "\u2717"}`;
  return `${name}=${JSON.stringify(value ?? null)}`;
}
function entryWords(e, board, sources, t = ZH) {
  const title = (id) => id === void 0 ? "" : board.states.find((s) => s.id === id)?.title ?? id;
  if (e.kind === "refused") return { label: t("\u5DF2\u62E6\u622A"), text: e.key ?? e.tool, why: shortReason(e.reason), tone: "error" };
  const changed = e.changed ?? {};
  const names = Object.keys(changed);
  switch (e.cause) {
    case "enter":
      return { label: t("\u5F00\u59CB"), text: t("\u8FDB\u5165{0}", title(e.state)), why: "", tone: "normal" };
    case "transition": {
      const x = board.transitions.find((tr) => tr.from === e.from && tr.to === e.state);
      const who = e.by === "signal" ? t("\u81EA\u52A8") : e.by === "human" ? t("\u4F60") : x?.judge === "model" && x.guard !== void 0 ? t("\u6A21\u578B\u5224\u300C{0}\u300D", x.guard) : t("\u6A21\u578B");
      const why = e.signal !== void 0 ? t("\u51ED\uFF1A{0}", valueWords(e.signal, changed[e.signal] ?? true, sources, t)) : "";
      return { label: t("\u9636\u6BB5\u53D8\u66F4"), text: `${title(e.from)} \u2192 ${title(e.state)} \xB7 ${who}`, why, tone: "normal" };
    }
    case "rollback":
      return { label: t("\u9636\u6BB5\u53D8\u66F4"), text: `${t("\u56DE\u5230{0}", title(e.state))} \xB7 ${t("\u4F60")}`, why: e.restores !== void 0 ? t("\u6062\u590D\u7B2C {0} \u6761\u4FEE\u8BA2", e.restores) : "", tone: "normal" };
    case "pause":
      return { label: t("\u9636\u6BB5\u53D8\u66F4"), text: t("\u5DF2\u6682\u505C"), why: "", tone: "warning" };
    case "resume":
      return { label: t("\u9636\u6BB5\u53D8\u66F4"), text: t("\u5DF2\u7EE7\u7EED"), why: "", tone: "normal" };
    case "patch": {
      const what = names.map((n) => valueWords(n, changed[n], sources, t)).join("\u3001");
      if (e.by === "signal" && e.signal !== void 0) return { label: t("\u51ED\u636E"), text: valueWords(e.signal, changed[e.signal], sources, t), why: sourceWords(sources[e.signal], t), tone: "normal" };
      return { label: t("\u51ED\u636E"), text: what, why: e.by === "human" ? t("\u4F60\u52FE\u7684") : t("\u6A21\u578B\u5199\u7684"), tone: "normal" };
    }
    case "expire":
      return { label: t("\u51ED\u636E"), text: t("{0} \u5DF2\u5931\u6548", names.join("\u3001")), why: t("\u5185\u5BB9\u5DF2\u53D8\u66F4"), tone: "dim" };
    default:
      return { label: e.cause, text: title(e.state), why: "", tone: "normal" };
  }
}
function journalRows(o) {
  const { board, t, columns } = o;
  const rows = [];
  const filters = [
    { id: "all", label: t("\u5168\u90E8") },
    // Dependencies appear once the work item has any.
    ...(o.status?.depends ?? []).length > 0 ? [{ id: "depends", label: t("\u4F9D\u8D56") }] : []
  ];
  const filter = filters.some((f) => f.id === o.filter) ? o.filter : "all";
  if (filters.length > 1) rows.push(buttons(filters.map((f) => ({ key: `filter-${f.id}`, label: f.label, ...f.id === filter ? { primary: true } : {}, action: { op: "filter", filter: f.id } }))));
  const s = o.status;
  if (s !== null && s.item.kind === "item") rows.push(text(`${s.title ?? s.item.id} \xB7 ${s.workflow.title}`, columns, "dim"));
  const turnOf = (at) => [...o.prompts].reverse().find((p) => Date.parse(p.at) <= Date.parse(at));
  const turnWords = (p) => p === void 0 ? "" : t("\u63D0\u793A\u8BCD {0}\u300C{1}\u300D", hhmm(p.at), promptLine(p.text, 14));
  const lines = [];
  const wanted = (kind) => filter === "all" || filter === kind;
  if (wanted("depends") && s !== null && s.item.kind === "item") {
    const name = s.title ?? s.item.id;
    for (const d of s.depends ?? []) {
      const other = d.title ?? d.id;
      if (d.since !== void 0) {
        const turn = turnOf(d.since);
        lines.push({ at: d.since, ...turn !== void 0 ? { turn } : {}, row: { kind: "event", key: `waits-${d.id}`, glyph: "waits", label: t("\u6302\u8D77"), text: t("{0}\uFF0C\u7B49\u300C{1}\u300D", name, other), why: d.flow !== void 0 ? t("\u53E6\u5F00{0}\uFF0C\u5DE5\u4F5C\u9879 {1}", d.flow, other) : "", turn: turnWords(turn), tone: "normal" }, detail: [] });
      }
      if (d.done && d.at !== void 0) {
        const names = d.wrote.slice(0, 6).map((p) => p.replace(/^.*\//, ""));
        lines.push({ at: d.at, row: { kind: "event", key: `done-${d.id}`, glyph: "done", label: t("\u4F9D\u8D56\u5B8C\u6210"), text: `${d.flow !== void 0 ? `${d.flow}` : ""}\u300C${other}\u300D${t("\u5B8C\u6210")}`, why: names.length > 0 ? t("\u4EA7\u7269\uFF1A{0}", names.join(" \xB7 ")) : "", turn: "", tone: "success" }, detail: d.wrote });
        const back = board.timeline.find((e) => e.kind === "snapshot" && Date.parse(e.at) > Date.parse(d.at));
        if (back !== void 0) {
          const turn = turnOf(back.at);
          lines.push({ at: back.at, ...turn !== void 0 ? { turn } : {}, row: { kind: "event", key: `back-${d.id}`, glyph: "move", label: t("\u6062\u590D"), text: name, why: "", turn: turnWords(turn), tone: "normal" }, detail: [] });
        }
      }
    }
  }
  if (lines.length === 0) return [...rows, text(filter === "all" ? t("\u6682\u65E0") : t("\u6682\u65E0"), columns, "dim")];
  lines.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  let day = "";
  let room = Math.max(1, o.maxRows - rows.length);
  for (const l of lines) {
    const heading = o.now !== void 0 ? dayText(l.at, o.now, t) : "";
    if (room < (heading !== day ? 2 : 1)) break;
    if (heading !== day) {
      rows.push({ kind: "section", key: `day-${l.row.key}`, text: heading });
      day = heading;
      room--;
    }
    const open = o.menu === l.row.key;
    const shown = o.evidence === l.row.key;
    rows.push({ ...l.row, at: hhmm(l.at), detail: l.detail, open: shown, action: { op: "expand", entry: open ? null : l.row.key } });
    room--;
    if (open) {
      const menu = [];
      if (l.turn !== void 0) menu.push({ key: `turn-${l.row.key}`, label: t("\u8DF3\u5230\u5BF9\u8BDD"), action: { op: "locate", id: l.turn.id, ...l.turn.uuid !== void 0 ? { uuid: l.turn.uuid } : {} } });
      if (l.detail.length > 0) menu.push({ key: `evidence-${l.row.key}`, label: shown ? t("\u6536\u8D77") : t("\u8BE6\u60C5"), action: { op: "evidence", entry: shown ? null : l.row.key } });
      menu.push({ key: `close-${l.row.key}`, label: t("\u53D6\u6D88"), action: { op: "expand", entry: null } });
      rows.push(buttons(menu));
      room--;
    }
  }
  return rows;
}
var RUN_FOLDS = 3;
function sessionRows(prompts, commits, t = ZH, columns, now, by = { runs: [] }) {
  const unfold = { scrolls: by.scrolls !== false, expanded: by.expanded ?? null, picked: by.picked ?? [], tidying: by.tidying === true, edits: by.edits !== false, ...by.moved !== void 0 ? { moved: by.moved } : {} };
  if (prompts.length === 0) return [text(t("\u8FD8\u6CA1\u6709 prompt"), columns, "dim")];
  const rows = [];
  const itemOf = (p) => by.moved?.(p).item?.id;
  const only = by.item ?? null;
  if (only !== null) rows.push(buttons([{ key: "session-item-all", label: t("\u770B\u5168\u90E8\u63D0\u793A\u8BCD"), action: { op: "session-item", id: null } }]));
  const shown = only === null ? prompts : prompts.filter((p) => (by.moved?.(p).words ?? []).length > 0 && itemOf(p) === only);
  const listed = by.limit !== void 0 && shown.length > by.limit ? shown.slice(-by.limit) : shown;
  let day = "";
  for (let i = listed.length - 1; i >= 0; i--) {
    const p = listed[i];
    const heading = now !== void 0 ? dayText(p.at, now, t) : "";
    if (heading !== day) {
      rows.push({ kind: "section", key: `day-${p.id}`, text: heading });
      day = heading;
    }
    const current = itemOf(listed[listed.length - 1]);
    const mine = itemOf(p);
    if (only === null && mine !== void 0 && mine !== current) {
      let j = i;
      while (j > 0 && itemOf(listed[j - 1]) === mine) j--;
      const run = listed.slice(j, i + 1);
      const key = run[0].id;
      if (run.length >= RUN_FOLDS) {
        const open = by.runs.includes(key);
        const first = run[0];
        const action = { op: "session-run", id: key, open: !open };
        rows.push({
          kind: "turn",
          key: `run-${key}`,
          at: `${hhmm(first.at)}\u2013${hhmm(p.at)}`,
          text: t("{0} \xB7 {1} \u6761\u63D0\u793A\u8BCD", by.moved?.(p).item?.title ?? "", run.length),
          did: "",
          open,
          fold: true,
          action
        });
        if (open) for (let k = run.length - 1; k >= 0; k--) rows.push(...turnRows(run[k], listed[j + k + 1]?.at, commits, t, columns, unfold));
        i = j;
        continue;
      }
    }
    rows.push(...turnRows(p, listed[i + 1]?.at ?? prompts[prompts.indexOf(p) + 1]?.at, commits, t, columns, unfold));
  }
  if (listed.length < shown.length) rows.push(buttons([{ key: "turns-more", label: t("\u8FD8\u6709 {0} \u8F6E", shown.length - listed.length), action: { op: "turns-more" } }]));
  return rows;
}
function turnRows(p, until, commits, t, columns, unfold = { scrolls: true, expanded: null }) {
  const tidying = unfold.tidying === true;
  const open = !tidying && unfold.expanded?.id === p.id;
  const made = commits.filter((c) => Date.parse(c.at) >= Date.parse(p.at) && (until === void 0 || Date.parse(c.at) < Date.parse(until))).map((c) => c.sha.slice(0, 8)).reverse();
  const moved = unfold.moved?.(p).words ?? [];
  const words = [...made, ...moved.length > 0 ? [moved.join(" \xB7 ")] : [p.did ?? (promptTail(p, t) || (until === void 0 && p.backfilled !== true ? t("\u8FDB\u884C\u4E2D\u2026") : ""))]].filter((x) => x !== "").join(" ");
  const did = p.backfilled === true ? [t("\u8865\u5F55"), words].filter((x) => x !== "").join(" \xB7 ") : words;
  const icons = unfold.scrolls && !tidying ? [{ glyph: "locate", button: { key: `locate-${p.id}`, label: t("\u8DF3\u8F6C"), action: { op: "locate", id: p.id, ...p.uuid !== void 0 ? { uuid: p.uuid } : {} } } }] : [];
  const live = until === void 0 && p.did === void 0 && p.backfilled !== true;
  const on = (unfold.picked ?? []).includes(p.id);
  const action = tidying ? { op: "pick-turn", id: p.id, on: live ? false : !on } : { op: "expand-turn", id: open ? null : p.id };
  const rows = [{ kind: "turn", key: `prompt-${p.id}`, at: hhmm(p.at), text: promptLine(p.text, Math.max(12, columns - 8)), did: tidying && live ? t("\u8FDB\u884C\u4E2D\uFF0C\u4E0D\u80FD\u9009") : truncate(did, Math.max(12, columns - 14)), open, fold: true, icons, action, ...tidying ? { check: live ? null : on, checkLabel: on ? t("\u53D6\u6D88\u9009\u62E9") : t("\u9009\u62E9") } : {} }];
  if (open) {
    if (unfold.edits !== false) rows.push({ kind: "menu", key: `turn-menu-${p.id}`, items: [
      { key: `split-${p.id}`, label: t("\u62C6\u6210\u65B0\u4F1A\u8BDD"), action: { op: "split", id: p.id } },
      { key: `remove-${p.id}`, label: t("\u5220\u9664\u8FD9\u4E00\u8F6E"), action: { op: "remove", id: p.id }, tone: "danger" }
    ] });
    rows.push({ kind: "prose", key: `full-${p.id}`, text: promptShown(p.text) }, { kind: "prose", key: `answer-${p.id}`, text: unfold.expanded?.answer === null ? t("\u6B63\u5728\u8BFB\u53D6\u2026") : unfold.expanded?.answer === "" ? t("\u6CA1\u6709\u8BB0\u4E0B\u56DE\u7B54") : unfold.expanded?.answer ?? "", markdown: true });
  }
  return rows;
}
function hostName(host) {
  switch (host) {
    case "claude-code":
      return "Claude";
    case "codex":
      return "Codex";
    case "gemini":
      return "Gemini";
    case "dsh":
      return "DeepSeek";
    case "pi":
      return "pi";
    default:
      return host;
  }
}
function sessionLabel(s, own, t = ZH) {
  if (s.id === own) return t("\u672C\u4F1A\u8BDD");
  const where = s.branch ?? (s.checkout !== void 0 ? s.checkout.split(/[\\/]/).filter((x) => x !== "").pop() : void 0);
  return where !== void 0 ? `${hostName(s.host)} \xB7 ${where}` : hostName(s.host);
}
function whenTag(at, now, t) {
  if (now === void 0) return hhmm(at);
  const day = dayText(at, now, t);
  return day === t("\u4ECA\u5929") ? hhmm(at) : day;
}
var DECISIONS_SHOWN = 20;
var DECISION_ROWS = 12;
var SESSIONS_SHOWN = 8;
function labelIn(p, t) {
  return (id) => {
    const s = p.sessions.find((x) => x.id === id);
    return s === void 0 ? id : sessionLabel(s, p.own, t);
  };
}
function decisionRows(p, t = ZH, columns, now) {
  if (p === void 0) return [];
  const label = labelIn(p, t);
  const decisions = p.sessions.flatMap((s) => s.decisions.map((d) => ({ ...d, session: s.id }))).sort((a, b) => a.at < b.at ? 1 : a.at > b.at ? -1 : 0);
  if (decisions.length === 0) return [];
  const shown = Math.max(DECISIONS_SHOWN, p.decisionsShown ?? DECISIONS_SHOWN);
  const rows = [{ kind: "section", key: "decisions", text: t("\u51B3\u5B9A"), ...decisions.length > DECISIONS_SHOWN ? { count: decisions.length } : {} }];
  for (const d of decisions.slice(0, shown)) {
    rows.push({ kind: "note", key: `decision-${d.session}-${d.at}`, lines: wrapCells(t(d.by === "person" ? "\u4F60\u5B9A\uFF1A{0}" : "\u6A21\u578B\u8BB0\uFF1A{0}", d.text), Math.max(12, columns - 4), DECISION_ROWS), tag: `${label(d.session)} ${whenTag(d.at, now, t)}`, action: { op: "use-decision", text: d.text, from: label(d.session) } });
  }
  const rest = decisions.length - Math.min(shown, decisions.length);
  const pages = [
    ...rest > 0 ? [{ key: "decisions-more", label: t("\u8FD8\u6709 {0} \u6761\u51B3\u5B9A", rest), action: { op: "decisions-more", shown: shown + DECISIONS_SHOWN } }] : [],
    ...shown > DECISIONS_SHOWN ? [{ key: "decisions-fold", label: t("\u6536\u8D77"), action: { op: "decisions-more", shown: DECISIONS_SHOWN } }] : []
  ];
  if (pages.length > 0) rows.push(buttons(pages));
  return rows;
}
var MEMORY_SHOWN = 10;
var MEMORY_GROUPS = [["feedback", "\u53CD\u9988"], ["project", "\u9879\u76EE"], ["reference", "\u53C2\u8003"], ["user", "\u7528\u6237"], ["", "\u5176\u4ED6"]];
function memoryRows(m, t = ZH, columns, now) {
  const list = m?.list;
  if (m === void 0 || list === null || list === void 0 || list.entries.length === 0) return [];
  const known = new Set(MEMORY_GROUPS.map(([type]) => type));
  const rows = [{ kind: "section", key: "memory", text: t("\u8BB0\u5FC6"), count: list.entries.length, note: t("\u8FD9\u4E2A\u9879\u76EE\u7684 Claude Code \u6BCF\u4E2A\u4F1A\u8BDD\u5F00\u5934\u90FD\u4F1A\u8BFB") }];
  const typeOf = (e) => known.has(e.type) ? e.type : "";
  const present = MEMORY_GROUPS.filter(([type]) => list.entries.some((e) => typeOf(e) === type));
  const picked = m.group !== null && present.some(([type]) => type === m.group) ? m.group : null;
  rows.push(buttons([
    { key: "memory-filter-all", label: `${t("\u5168\u90E8")} ${list.entries.length}`, ...picked === null ? { primary: true } : {}, action: { op: "memory-group", group: null } },
    ...present.map(([type, name]) => ({ key: `memory-filter-${type || "other"}`, label: `${t(name)} ${list.entries.filter((e) => typeOf(e) === type).length}`, ...picked === type ? { primary: true } : {}, action: { op: "memory-group", group: type } }))
  ]));
  const items = picked === null ? list.entries : list.entries.filter((e) => typeOf(e) === picked);
  const shown = Math.max(MEMORY_SHOWN, m.shown);
  for (const e of items.slice(0, shown)) {
    const on = m.menu === e.file;
    rows.push({ kind: "entry", key: `memory-${e.file}`, title: e.title, tag: e.at !== "" ? whenTag(e.at, now, t) : "", tone: "normal", detail: e.hook, open: on, action: { op: "memory-menu", file: on ? null : e.file } });
    if (!on) continue;
    if (m.edit === e.file) rows.push({ kind: "input", key: `memory-edit-${e.file}`, field: "memory-hook", placeholder: t("\u6458\u8981"), value: e.hook, target: e.file });
    rows.push({ kind: "menu", key: `memory-card-${e.file}`, items: [
      { key: `memory-open-${e.file}`, label: t("\u6253\u5F00"), action: { op: "open-file", path: `${list.dir}/${e.file}` } },
      { key: `memory-hook-${e.file}`, label: t("\u6539\u6458\u8981"), action: { op: "memory-edit", file: m.edit === e.file ? null : e.file } },
      { key: `memory-delete-${e.file}`, label: t("\u5220\u9664"), action: { op: "memory-delete", file: e.file }, tone: "danger" }
    ] });
  }
  const rest = items.length - Math.min(shown, items.length);
  const pages = [
    ...rest > 0 ? [{ key: "memory-more", label: t("\u8FD8\u6709 {0} \u6761", rest), action: { op: "memory-more", shown: shown + MEMORY_SHOWN } }] : [],
    ...shown > MEMORY_SHOWN ? [{ key: "memory-fold", label: t("\u6536\u8D77"), action: { op: "memory-more", shown: MEMORY_SHOWN } }] : []
  ];
  if (pages.length > 0) rows.push(buttons(pages));
  return rows;
}
function othersRows(p, t = ZH, columns, now, exports) {
  if (p === void 0) return [];
  const others = p.sessions.filter((s) => s.id !== p.own).sort((a, b) => a.last < b.last ? 1 : a.last > b.last ? -1 : 0);
  if (others.length === 0) return [];
  const rows = [];
  const folded = p.all !== true && others.length > SESSIONS_SHOWN;
  rows.push({ kind: "section", key: "others", text: t("\u5176\u4ED6\u4F1A\u8BDD"), ...others.length > SESSIONS_SHOWN ? { count: others.length } : {} });
  for (const s of folded ? others.slice(0, SESSIONS_SHOWN) : others) {
    const open = p.open === s.id;
    const title = s.scheduled !== void 0 ? `${sessionLabel(s, p.own, t)} \xB7 ${t("\u5B9A\u65F6\u4EFB\u52A1 {0}", s.scheduled)}` : sessionLabel(s, p.own, t);
    const tag = s.backfilled === true ? `${t("\u8865\u5F55")} \xB7 ${whenTag(s.last, now, t)}` : whenTag(s.last, now, t);
    rows.push({ kind: "entry", key: `session-${s.id}`, title, tag, tone: "normal", open, action: { op: "session-open", id: open ? null : s.id }, ...exports !== void 0 ? { extra: exports.button(s.id) } : {} });
    if (exports !== void 0) rows.push(...exports.under(s.id));
    if (open) {
      for (const turn of [...s.turns].reverse()) {
        const did = turn.decisions.length > 0 ? turn.decisions.join("\uFF1B") : turn.gist ?? "";
        rows.push({ kind: "turn", key: `other-${s.id}-${turn.turn}`, at: hhmm(turn.at), text: promptLine(turn.prompt, Math.max(12, columns - 8)), did, open: false, action: { op: "session-open", id: null } });
      }
    }
  }
  if (others.length > SESSIONS_SHOWN) {
    rows.push(buttons([folded ? { key: "sessions-more", label: t("\u8FD8\u6709 {0} \u4E2A\u4F1A\u8BDD", others.length - SESSIONS_SHOWN), action: { op: "sessions-more", all: true } } : { key: "sessions-more", label: t("\u6536\u8D77"), action: { op: "sessions-more", all: false } }]));
  }
  return rows;
}

export {
  outwardOf,
  allowedOutward,
  outwardQuestion,
  inboxItems,
  othersWaiting,
  pendingList,
  promptLine,
  answerGist,
  withRowIds,
  withLogged,
  logExport,
  sessionExportOf,
  pathTyped,
  mergeBooks,
  pruneBook,
  usesSince,
  BOARD_ID,
  DIALOG_ID,
  TAB_IDS,
  HOME_TAB,
  tabs,
  ICON_TONE,
  ICON_CHAR,
  ICON_SVG,
  glyphSvg,
  entryGlyph,
  inputAction,
  outwardRows,
  localDay,
  spendRows,
  paneRows,
  useWords,
  flowRows,
  projectPath,
  stepsOf,
  artifactsTag,
  heldRows,
  itemRows,
  sizeText,
  folderLabel,
  artifactRows,
  lastSegment,
  rowFor,
  ciSuggestions,
  toolSuggestions,
  toolRows,
  entryDetail,
  sourceWords,
  entryWords,
  journalRows,
  sessionRows,
  hostName,
  sessionLabel,
  decisionRows,
  memoryRows,
  othersRows
};
