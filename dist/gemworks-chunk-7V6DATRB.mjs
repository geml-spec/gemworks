import {
  signalHeads,
  simpleCommands,
  withoutDataHereDocs,
  withoutQuoting
} from "./gemworks-chunk-YDF5DTZJ.mjs";
import {
  globToRegExp
} from "./gemworks-chunk-RDSPUWPP.mjs";

// src/core/dictionary.ts
var TOOLS_FILE = "tools.geml";
var TOOLS_TABLE = "tools";
var COLUMNS = ["tool", "for", "allow", "deny", "default", "params"];
var NAME = /^[\p{L}\p{N}_-]+$/u;
var EMPTY_DICTIONARY = { rows: [], diagnostics: [] };
var RUN_KEY = /^Bash\((.*)\)$/s;
var normalizedCommand = (command) => withoutQuoting(command).replace(/[ \t]+/g, " ").trim();
var PATH_KEY = /^([^()\s]+)\((.*)\)$/s;
var PATH_FIELDS = ["file_path", "notebook_path", "path"];
function keysOf(tool, input, runTools, writeTools = []) {
  if (writeTools.includes(tool)) {
    const path = PATH_FIELDS.map((f) => input?.[f]).find((v) => typeof v === "string" && v !== "");
    return [path === void 0 ? tool : `${tool}(${path.replace(/\\/g, "/")})`];
  }
  const command = typeof input?.["command"] === "string" ? input["command"] : void 0;
  if (command === void 0 || !runTools.includes(tool)) return [tool];
  const parts = simpleCommands(command);
  return (parts === null || parts.length === 0 ? [command] : parts).map((c) => `Bash(${normalizedCommand(c)})`);
}
function evidenceKeys(command, commands) {
  const all = signalHeads(command);
  if (all === null) return null;
  const heads = commands === void 0 ? all : all.filter((_, i) => commands.includes(i));
  return heads.map((h) => `Bash(${normalizedCommand(h)})`);
}
var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function patternRe(pattern, anchoredStart) {
  const m = RUN_KEY.exec(pattern);
  if (m) {
    const inner = normalizedCommand(m[1]);
    if (inner === "") return new RegExp(anchoredStart ? "^Bash\\(" : "");
    const body = inner.split("*").map(escapeRe).join("[\\s\\S]*");
    return new RegExp(anchoredStart ? `^Bash\\(${body}(?=[\\s)]|$)` : `(?<![^\\s(])${body}(?=[\\s)]|$)`);
  }
  return new RegExp(`^${pattern.split("*").map(escapeRe).join("[\\s\\S]*")}$`);
}
var pathTailRe = (glob) => new RegExp(`(?:^|/)${globToRegExp(glob).source.replace(/^\^/, "")}`);
function keyMatches(pattern, key) {
  if (RUN_KEY.test(pattern) || RUN_KEY.test(key)) return RUN_KEY.test(pattern) === RUN_KEY.test(key) && patternRe(pattern, true).test(key);
  const k = PATH_KEY.exec(key);
  const p = PATH_KEY.exec(pattern);
  if (p) return k !== null && patternRe(p[1], true).test(k[1]) && pathTailRe(p[2]).test(k[2]);
  return patternRe(pattern, true).test(k ? k[1] : key);
}
function literalLength(pattern) {
  const m = RUN_KEY.exec(pattern);
  const s = m ? normalizedCommand(m[1]) : pattern;
  return s.replace(/\*/g, "").length;
}
function bindingOf(dict, key) {
  let best;
  for (const r of dict.rows) {
    if (!keyMatches(r.tool, key)) continue;
    if (best === void 0 || literalLength(r.tool) > literalLength(best.tool)) best = r;
  }
  return best;
}
function preferred(dict, use) {
  return dict.rows.find((r) => r.for === use && r.default) ?? dict.rows.find((r) => r.for === use);
}
function judgeKey(dict, scope, key) {
  const row = bindingOf(dict, key);
  const stateId = scope.state;
  const named = row !== void 0 && PATH_KEY.test(key) && !RUN_KEY.test(key) ? row.tool : key;
  if (row?.for !== void 0) {
    if (scope.uses.includes(row.for)) return { key, kind: "allow", use: row.for };
    if (!scope.fenced(row.for)) return { key, kind: "allow" };
    const where = scope.declaring(row.for);
    return { key, kind: "refuse", reason: `${named} is ${row.for}, which is used only in ${where.length ? where.map((s) => `#${s}`).join(", ") : "no state"}; the workflow is in #${stateId}` };
  }
  if (row !== void 0) {
    if (row.deny.includes(stateId) || row.deny.includes("*")) return { key, kind: "refuse", reason: `you denied ${named} in ${row.deny.includes("*") ? "every state" : `#${stateId}`}` };
    if (row.allow.includes(stateId) || row.allow.includes("*")) return { key, kind: "allow" };
  }
  return { key, kind: "unknown" };
}
function decide(dict, scope, keys) {
  const verdicts = keys.map((k) => judgeKey(dict, scope, k));
  const refused = verdicts.filter((v) => v.kind === "refuse");
  if (refused.length) return { kind: "refuse", reasons: refused.map((v) => v.reason), keys: refused.map((v) => v.key) };
  const unknown = verdicts.filter((v) => v.kind === "unknown").map((v) => v.key);
  return { kind: "allow", uses: [...new Set(verdicts.flatMap((v) => v.kind === "allow" && v.use !== void 0 ? [v.use] : []))], unknown };
}
function fencedRefusal(dict, scope, command) {
  const best = fencedRow(dict, scope, command);
  if (best?.for === void 0) return void 0;
  const where = scope.declaring(best.for);
  return `"${excerpt(command)}" is ${best.for}, which is used only in ${where.length ? where.map((s) => `#${s}`).join(", ") : "no state"}; the workflow is in #${scope.state}`;
}
function fencedRow(dict, scope, whole) {
  const command = withoutDataHereDocs(whole) ?? whole;
  const plain = normalizedCommand(command);
  let best;
  for (const r of dict.rows) {
    if (!RUN_KEY.test(r.tool)) continue;
    const re = patternRe(r.tool, false);
    if (!re.test(command) && !re.test(plain)) continue;
    if (best === void 0 || literalLength(r.tool) > literalLength(best.tool)) best = r;
  }
  return best?.for === void 0 || scope.uses.includes(best.for) || !scope.fenced(best.for) ? void 0 : best;
}
var EXCERPT = 200;
function excerpt(command) {
  if (command.length <= EXCERPT) return command;
  let end = EXCERPT;
  const last = command.charCodeAt(end - 1);
  if (last >= 55296 && last <= 56319) end--;
  return command.slice(0, end) + "\u2026";
}
function usesOf(dict, scope, keys) {
  const out = /* @__PURE__ */ new Set();
  for (const k of keys) {
    const row = bindingOf(dict, k);
    if (row?.for !== void 0 && scope.uses.includes(row.for)) out.add(row.for);
  }
  return [...out];
}
function learn(dict, lesson) {
  if (/[\r\n]/.test(lesson.key)) return dict;
  if (lesson.kind === "forget") {
    const kept = dict.rows.filter((r) => r.tool !== lesson.key).map((r, i) => ({ ...r, allow: [...r.allow], deny: [...r.deny], row: i + 1 }));
    return { rows: kept, diagnostics: dict.diagnostics };
  }
  const rows = dict.rows.map((r) => ({ ...r, allow: [...r.allow], deny: [...r.deny] }));
  let row = rows.find((r) => r.tool === lesson.key);
  if (row === void 0) {
    row = { tool: lesson.key, allow: [], deny: [], default: false, row: rows.length + 1 };
    rows.push(row);
  }
  switch (lesson.kind) {
    case "allow":
      if (!row.allow.includes(lesson.where)) row.allow.push(lesson.where);
      row.deny = row.deny.filter((s) => s !== lesson.where);
      break;
    case "deny":
      if (!row.deny.includes(lesson.where)) row.deny.push(lesson.where);
      row.allow = row.allow.filter((s) => s !== lesson.where);
      break;
    case "use":
      row.for = lesson.use;
      if (!rows.some((r) => r !== row && r.for === lesson.use)) row.default = true;
      break;
    case "default":
      row.for = lesson.use;
      for (const r of rows) if (r.for === lesson.use) r.default = r === row;
      break;
    case "params":
      row.params = lesson.params;
      break;
  }
  return { rows, diagnostics: dict.diagnostics };
}

export {
  TOOLS_FILE,
  TOOLS_TABLE,
  COLUMNS,
  NAME,
  EMPTY_DICTIONARY,
  normalizedCommand,
  keysOf,
  evidenceKeys,
  keyMatches,
  bindingOf,
  preferred,
  decide,
  fencedRefusal,
  fencedRow,
  usesOf,
  learn
};
