import {
  COACH_FLOWS,
  ENVIRONMENT_WORDS,
  acceptanceOf,
  backgroundOwed,
  checklistsOf,
  itemProgress,
  ownItems,
  partsOf,
  progressOf,
  sentBack,
  stepOwed,
  unanswered,
  waysBack
} from "./gemworks-chunk-RCM45EJO.mjs";
import {
  ZH
} from "./gemworks-chunk-NCBBG3DF.mjs";

// src/core/bind.ts
var briefMark = (item, project) => `[gemworks] item #${item} \xB7 project ${project}`;
function askedElsewhere(sessions, own) {
  return sessions.filter((s) => s.id !== own).flatMap((s) => (s.asks ?? []).filter((q) => q.item !== void 0 && q.item !== "").map((q) => ({ session: s.id, item: q.item, question: q.question })));
}
var shortSession = (id) => id.slice(0, 8);

// src/core/audit.ts
function metGap(m, judge) {
  if (judge === "fact") {
    if (m.evidence === void 0 || m.evidence === "") return "no-evidence";
    if (m.seen === void 0) return "unseen";
    return m.seen.exit !== 0 ? "failed" : void 0;
  }
  if (judge === "you" && m.pressed !== true && m.heard === false) return "unheard";
  return void 0;
}
function processGaps(item, flow) {
  const p = itemProgress(item, flow);
  const out = [];
  const acceptance = acceptanceOf(item, flow);
  for (const s of flow.states.filter((x) => !x.final)) {
    const m = item.met.find((x) => x.step === s.id);
    const cell = p.cells.find((c) => c.id === s.id)?.cell;
    const closed = item.status === "done" || p.whose === "done";
    const kind = m !== void 0 ? s.background === true ? void 0 : metGap(m, s.judge) : s.background === true ? closed && item.unreviewed !== true && backgroundOwed(item, flow, s) ? "pending" : void 0 : !stepOwed(item, flow, s) ? void 0 : cell === "skipped" ? "skipped" : closed ? "unfinished" : void 0;
    if (kind !== void 0) out.push({ step: s.id, kind });
    const open = m !== void 0 ? unanswered(item, s) : [];
    if (open.length > 0) out.push({ step: s.id, kind: "unanswered", items: open.map((c) => c.title) });
    if (m !== void 0 && acceptance.step?.id === s.id) {
      const of = (state) => acceptance.rows.filter((r) => r.state === state).map((r) => r.line);
      if (of("none").length > 0) out.push({ step: s.id, kind: "unproven", items: of("none") });
      if (of("weak").length > 0) out.push({ step: s.id, kind: "weak", items: of("weak") });
      if (acceptance.rows.length === 0 && acceptance.expected) out.push({ step: s.id, kind: "unreported" });
    }
  }
  return out;
}

// src/core/critique.ts
function critiqueStep(flow) {
  return flow.states.find((s) => s.background === true && !s.final);
}
function findingsOf(sessions, item) {
  let newest;
  for (const s of sessions) for (const e of s.findings ?? []) if (e.item === item && (newest === void 0 || e.at > newest.at)) newest = e;
  return newest;
}
var CRITIQUE_DAILY = 1e6;
function spendByDay(sessions, dayOf, days = 7) {
  const by = /* @__PURE__ */ new Map();
  for (const e of sessions.flatMap((s) => s.spends ?? [])) {
    const d = dayOf(e.at);
    const x = by.get(d) ?? { tokens: 0, items: /* @__PURE__ */ new Set() };
    x.tokens += e.tokens;
    x.items.add(e.item);
    by.set(d, x);
  }
  return [...by.entries()].sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, days).map(([day, x]) => ({ day, tokens: x.tokens, items: x.items.size }));
}
function recommended(f) {
  return f.severity === "taste" ? "later" : "take";
}
function picksOf(sessions, item, critique) {
  const events = sessions.flatMap((s) => s.triages ?? []).filter((e) => e.item === item && e.critique === critique).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  const out = /* @__PURE__ */ new Map();
  for (const e of events) for (const p of e.picks) out.set(p.finding, p);
  return out;
}
function untriaged(critique, picks) {
  return critique.findings.filter((f) => !picks.has(f.id));
}
function critiqueMet(item, flow, at, turn) {
  const step = critiqueStep(flow);
  if (step === void 0 || item.met.some((m) => m.step === step.id)) return void 0;
  const met = [...item.met, { step: step.id, at, turn }];
  const p = progressOf(flow.states, new Set(met.map((m) => m.step)));
  const end = (flow.states.find((s) => s.final) ?? flow.states.at(-1)).id;
  return {
    t: "item",
    turn,
    at,
    id: item.id,
    flow: item.flow,
    title: item.title,
    state: p.here ?? end,
    needs: item.needs,
    goal: item.goal,
    status: item.status,
    met,
    ...item.next !== "" ? { next: item.next } : {},
    ...item.parent !== void 0 ? { parent: item.parent } : {},
    ...item.finding !== void 0 ? { finding: item.finding } : {},
    ...item.unreviewed === true ? { unreviewed: true } : {}
  };
}
function triageEvents(item, flow, critique, picks, before, at, turn, newId) {
  const first = flow.states.find((s) => !s.final && s.background !== true);
  const made = [];
  const children = [];
  for (const p of picks) {
    const f = critique.findings.find((x) => x.id === p.finding);
    if (f === void 0 || before.has(f.id) || made.some((m) => m.finding === f.id)) continue;
    if (p.verdict === "decline" || p.verdict === "fixed" || first === void 0) {
      made.push({ finding: f.id, verdict: p.verdict });
      continue;
    }
    const child = newId(children.length);
    children.push({ t: "item", turn, at, id: child, flow: item.flow, title: f.title, state: first.id, needs: "", goal: f.fix ?? f.title, status: p.verdict === "later" ? "held" : "open", met: [], ...f.fix !== void 0 ? { next: f.fix } : {}, parent: item.id, finding: f.id });
    made.push({ finding: f.id, verdict: p.verdict, child });
  }
  if (made.length === 0) return [];
  const triage = { t: "triage", turn, at, item: item.id, critique: critique.at, picks: made };
  const all = new Map(before);
  for (const m of made) all.set(m.finding, m);
  const done = untriaged(critique, all).length === 0 ? critiqueMet(item, flow, at, turn) : void 0;
  const met = done !== void 0 && [...all.values()].some((p) => p.verdict === "take") ? backToWork(done, flow) : done;
  return [triage, ...children, ...met !== void 0 ? [met] : []];
}
function backToWork(e, flow) {
  const met = sentBack(e.met ?? [], flow);
  const p = itemProgress({ met, ...e.owes !== void 0 ? { owes: e.owes } : {} }, flow);
  return { ...e, met, state: p.here ?? e.state, status: e.status === "done" ? "open" : e.status };
}
function pendingTriage(sessions, items) {
  const out = [];
  for (const item of items) {
    if (item.status === "dropped") continue;
    const critique = findingsOf(sessions, item.id);
    if (critique === void 0) continue;
    const picks = picksOf(sessions, item.id, critique.at);
    const left = untriaged(critique, picks);
    if (left.length > 0) out.push({ item, critique, picks, left });
  }
  return out;
}

// src/core/practices.ts
var OPEN = "=== data {#practices format=jsonl}";
var BY = ["model", "memory", "person"];
function isPractice(v) {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const p = v;
  return ["id", "flow", "step", "text", "why", "at"].every((k) => typeof p[k] === "string") && p["text"] !== "" && BY.includes(p["by"]) && (p["ref"] === void 0 || typeof p["ref"] === "string") && (p["from"] === void 0 || typeof p["from"] === "string") && (p["deleted"] === void 0 || typeof p["deleted"] === "boolean") && (p["session"] === void 0 || typeof p["session"] === "string") && (p["turn"] === void 0 || typeof p["turn"] === "number") && (p["replaces"] === void 0 || typeof p["replaces"] === "string") && (p["replacedBy"] === void 0 || typeof p["replacedBy"] === "string");
}
function parsePractices(text, layer) {
  const lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => l.trim() === OPEN);
  const memoryMoved = /^memory\s*=\s*"moved"\s*$/m.test(text);
  if (open < 0) return { practices: [], memoryMoved };
  const close = lines.findIndex((l, i) => i > open && l.trim() === "===");
  const practices = [];
  for (const line of lines.slice(open + 1, close < 0 ? void 0 : close)) {
    if (line.trim() === "") continue;
    try {
      const v = JSON.parse(line);
      if (isPractice(v)) practices.push({ ...v, layer });
    } catch {
    }
  }
  return { practices, memoryMoved };
}
function practicesText(file) {
  const meta = `=== meta
title = "\u505A\u6CD5"
${file.memoryMoved ? 'memory = "moved"\n' : ""}===

`;
  const lines = file.practices.map(({ layer: _layer, ...p }) => `${JSON.stringify(p)}
`).join("");
  return `${meta}${OPEN}
${lines}===
`;
}
function practicesAt(list, flow, step, limit = 3) {
  const rank = (p) => p.flow === flow && p.step === step ? 0 : p.flow === flow ? 1 : 2;
  return list.filter((p) => p.deleted !== true && (p.flow === flow || p.flow === "*") && (p.step === step || p.step === "*")).sort((a, b) => rank(a) - rank(b) || (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, limit);
}
var same = (a, b) => a.replace(/\s+/g, "") === b.replace(/\s+/g, "");
function pairs(s) {
  const chars = [...s.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "")];
  const out = /* @__PURE__ */ new Map();
  for (let i = 0; i < chars.length - 1; i++) {
    const k = `${chars[i]}${chars[i + 1]}`;
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}
function likeness(a, b) {
  const x = pairs(a), y = pairs(b);
  let both = 0, all = 0;
  for (const [k, v] of x) {
    both += Math.min(v, y.get(k) ?? 0);
    all += v;
  }
  for (const v of y.values()) all += v;
  return all === 0 ? 0 : 2 * both / all;
}
function closestPractices(kept, text, n = 5) {
  return kept.filter((p) => p.replacedBy === void 0).map((p) => ({ p, s: likeness(text, p.text) })).sort((a, b) => b.s - a.s || (a.p.at < b.p.at ? 1 : a.p.at > b.p.at ? -1 : 0)).slice(0, n).map((x) => x.p);
}
function unreplaceable(old, id) {
  if (old === void 0) return `there is no practice ${id} to replace`;
  if (old.deleted === true) return `${id} is taken out already`;
  if (old.layer === "team" || old.by === "person") return `${id} is the ${old.layer === "team" ? "team's" : "person's"}, not replaced: give yours as new`;
  return void 0;
}
function newPractices(given, kept, at, by, newId, flows, where) {
  const added = [];
  const errors = [];
  const replaced = [];
  const unreviewed = [];
  given.forEach((v, n) => {
    if (typeof v !== "object" || v === null || Array.isArray(v)) {
      errors.push(`practice ${n + 1} is not an object`);
      return;
    }
    const x = v;
    const s = (k) => typeof x[k] === "string" ? x[k].trim() : "";
    const flow = s("flow") || "*";
    const step = s("step") || "*";
    const text = s("text");
    if (text === "") {
      errors.push(`practice ${n + 1} has no text`);
      return;
    }
    const f = flows.find((g) => g.name === flow);
    if (flow !== "*" && f === void 0) {
      errors.push(`practice ${n + 1}: flow must be * or one of ${flows.map((g) => g.name).join(", ")}`);
      return;
    }
    if (step !== "*" && f !== void 0 && !f.steps.includes(step)) {
      errors.push(`practice ${n + 1}: ${flow} has no step "${step}" (${f.steps.join(", ")})`);
      return;
    }
    if (step !== "*" && flow === "*") {
      errors.push(`practice ${n + 1}: a step needs its flow`);
      return;
    }
    const layer = x["layer"] === "personal" ? "personal" : "project";
    const was = [...kept, ...added].find((p) => p.flow === flow && p.step === step && same(p.text, text));
    if (was !== void 0) {
      errors.push(was.deleted === true ? `practice ${n + 1}: the person took it out; not again` : `practice ${n + 1}: already kept`);
      return;
    }
    const replaces = s("replaces").replace(/^\[|\]$/g, "");
    if (replaces !== "") {
      const why = unreplaceable(kept.find((p) => p.id === replaces), replaces) ?? (replaced.some((r) => r.id === replaces) ? `${replaces} is replaced by another of these already` : void 0);
      if (why !== void 0) {
        errors.push(`practice ${n + 1}: ${why}`);
        return;
      }
    } else if (x["new"] !== true && by === "model" && closestPractices(kept, text, 1).length > 0) {
      unreviewed.push({ n, text });
      return;
    }
    const id = newId(n);
    if (replaces !== "") replaced.push({ id: replaces, by: id });
    added.push({ id, flow, step, text, why: s("why"), at, by, layer, ...s("ref") !== "" ? { ref: s("ref") } : {}, ...s("from") !== "" ? { from: s("from") } : {}, ...where !== void 0 ? { session: where.session, turn: where.turn } : {}, ...replaces !== "" ? { replaces } : {} });
  });
  return { added, errors, replaced, unreviewed };
}
function isNew(p, now, days = 7) {
  return p.by === "model" && Date.parse(now) - Date.parse(p.at) < days * 864e5;
}

// src/shell/time.ts
var MINUTE = 6e4;
var HOUR = 36e5;
var DAY = 864e5;
function between(fromIso, toIso) {
  return Date.parse(toIso) - Date.parse(fromIso);
}
function durationText(ms, t) {
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  if (ms >= DAY) {
    const days = Math.floor(ms / DAY), hours = Math.floor(ms % DAY / HOUR);
    return hours > 0 ? t("{0} \u5929 {1} \u5C0F\u65F6", days, hours) : t("{0} \u5929", days);
  }
  if (ms >= HOUR) {
    const hours = Math.floor(ms / HOUR), minutes = Math.floor(ms % HOUR / MINUTE);
    return minutes > 0 ? t("{0} \u5C0F\u65F6 {1} \u5206", hours, minutes) : t("{0} \u5C0F\u65F6", hours);
  }
  if (ms >= MINUTE) return t("{0} \u5206\u949F", Math.floor(ms / MINUTE));
  return t("{0} \u79D2", Math.floor(ms / 1e3));
}
function agoText(atIso, nowIso, t) {
  const ms = between(atIso, nowIso);
  if (!Number.isFinite(ms)) return "";
  if (ms < MINUTE) return t("\u521A\u521A");
  if (ms < HOUR) return t("{0} \u5206\u949F\u524D", Math.floor(ms / MINUTE));
  if (ms < DAY) return t("{0} \u5C0F\u65F6\u524D", Math.floor(ms / HOUR));
  if (ms < 2 * DAY) return t("\u6628\u5929");
  return t("{0} \u5929\u524D", Math.floor(ms / DAY));
}
function waitedText(sinceIso, nowIso, t) {
  const ms = between(sinceIso, nowIso);
  return Number.isFinite(ms) ? t("\u5DF2\u7B49\u5F85 {0}", durationText(ms, t)) : "";
}
function dayText(atIso, nowIso, t) {
  const at = new Date(atIso), now = new Date(nowIso);
  if (Number.isNaN(at.getTime()) || Number.isNaN(now.getTime())) return "";
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const back = Math.round((day(now) - day(at)) / DAY);
  if (back === 0) return t("\u4ECA\u5929");
  if (back === 1) return t("\u6628\u5929");
  return t("{0} \u6708 {1} \u65E5", at.getMonth() + 1, at.getDate());
}
function hhmm(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// src/shell/protocol.ts
var PROTOCOL_VERSION = 1;
var BRIDGE_TIMEOUT_MS = 15e3;
var SLOW_TIMEOUT_MS = 45e3;
var TODO_CAP = 999;
function servedRequest(line) {
  try {
    const v = JSON.parse(line);
    if (v === null || typeof v !== "object" || Array.isArray(v) || !Number.isInteger(v["seq"])) return { text: line };
    const { seq, ...req } = v;
    return { text: JSON.stringify(req), seq };
  } catch {
    return { text: line };
  }
}
var OPS = /* @__PURE__ */ new Set(["status", "refresh", "before", "after", "verb", "learn", "mark", "advance", "pause", "resume", "rollback", "new-item", "bind", "use", "add", "import", "board", "made", "brief", "attention", "export", "artifacts", "artifact", "backfill-list", "backfill-one", "signoff", "turn-ids", "memory", "memory-set", "memory-delete", "practices", "lenses", "practice-add", "practice-set", "practice-share", "corrections", "corrections-add", "corrections-themes", "corrections-dismiss", "corrections-check", "outward"]);
var EXPORT_KINDS = /* @__PURE__ */ new Set(["journal", "workflow", "text"]);
var EXPORT_FORMATS = /* @__PURE__ */ new Set(["geml", "md", "json"]);
var VERBS = /* @__PURE__ */ new Set(["status", "move", "set"]);
function isLesson(v) {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const l = v;
  if (typeof l["key"] !== "string" || l["key"] === "") return false;
  switch (l["kind"]) {
    case "allow":
    case "deny":
      return typeof l["where"] === "string" && l["where"] !== "";
    case "use":
    case "default":
      return typeof l["use"] === "string" && l["use"] !== "";
    case "params":
      return typeof l["params"] === "object" && l["params"] !== null && !Array.isArray(l["params"]);
    case "forget":
      return true;
    default:
      return false;
  }
}
function decodeRequest(text) {
  let v;
  try {
    v = JSON.parse(text);
  } catch {
    return { error: "the request is not JSON" };
  }
  if (v === null || typeof v !== "object" || Array.isArray(v)) return { error: "the request is not an object" };
  if (v["v"] !== PROTOCOL_VERSION) return { error: `protocol version ${String(v["v"])}; this CLI speaks ${PROTOCOL_VERSION}` };
  if (typeof v["root"] !== "string" || v["root"] === "") return { error: "root is required" };
  const op = v["op"];
  if (typeof op !== "string" || !OPS.has(op)) return { error: `unknown op ${String(op)}` };
  const str = (k) => typeof v[k] === "string";
  const isRecord = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
  const obj = (k) => isRecord(v[k]);
  const cwd = () => v["cwd"] === void 0 || str("cwd") && v["cwd"] !== "";
  const fields = {
    before: () => str("tool") && str("callId") && obj("input") && cwd() && (v["waived"] === void 0 || Array.isArray(v["waived"]) && v["waived"].every((k) => typeof k === "string")),
    after: () => str("tool") && str("callId") && obj("input") && typeof v["isError"] === "boolean" && typeof v["gitOperation"] === "boolean" && cwd(),
    verb: () => str("name") && VERBS.has(v["name"]) && obj("args"),
    learn: () => Array.isArray(v["lessons"]) && v["lessons"].every(isLesson) && str("tool") && obj("input") && cwd(),
    mark: () => str("variable") && typeof v["checked"] === "boolean",
    advance: () => str("to"),
    rollback: () => Number.isInteger(v["rev"]) && v["rev"] >= 0,
    "new-item": () => str("path") && v["path"] !== "" && str("title") && str("text"),
    bind: () => str("id"),
    use: () => str("workflow"),
    import: () => str("path") && v["path"] !== "",
    export: () => EXPORT_KINDS.has(v["kind"]) && EXPORT_FORMATS.has(v["format"]) && (v["name"] === void 0 || str("name")) && (v["text"] === void 0 || str("text")) && (v["strip"] === void 0 || typeof v["strip"] === "boolean") && (v["to"] === void 0 || str("to") && v["to"] !== "") && (v["kind"] !== "text" || str("text")),
    artifact: () => (v["kind"] === "link" || v["kind"] === "image" || v["kind"] === "file") && str("where") && (v["name"] === void 0 || str("name")) && (v["version"] === void 0 || str("version")) && (v["page"] === void 0 || str("page")) && (v["data"] === void 0 || str("data")) && (v["mediaType"] === void 0 || str("mediaType")) && (v["online"] === void 0 || v["online"] === true && v["kind"] === "link"),
    artifacts: () => (v["elsewhere"] === void 0 || Array.isArray(v["elsewhere"]) && v["elsewhere"].every((p) => typeof p === "string")) && (v["notMade"] === void 0 || Array.isArray(v["notMade"]) && v["notMade"].every((p) => typeof p === "string")),
    attention: () => v["session"] === void 0 || str("session") && v["session"] !== "",
    "backfill-list": () => v["transcripts"] === void 0 || str("transcripts"),
    "backfill-one": () => str("file") && v["file"] !== "" && (v["own"] === void 0 || typeof v["own"] === "boolean") && (v["transcripts"] === void 0 || str("transcripts")),
    brief: () => str("id") && v["id"] !== "" && str("text") && (v["geml"] === void 0 || str("geml")),
    signoff: () => Array.isArray(v["ids"]) && v["ids"].every((x) => typeof x === "string") && (v["lang"] === void 0 || v["lang"] === "zh" || v["lang"] === "en" || v["lang"] === "ja"),
    "turn-ids": () => str("session") && v["session"] !== "" && (v["transcripts"] === void 0 || str("transcripts")),
    memory: () => v["transcripts"] === void 0 || str("transcripts"),
    "memory-set": () => str("file") && v["file"] !== "" && str("hook") && (v["transcripts"] === void 0 || str("transcripts")),
    "memory-delete": () => str("file") && v["file"] !== "" && (v["transcripts"] === void 0 || str("transcripts")),
    "practice-add": () => Array.isArray(v["practices"]) && v["practices"].every((x) => typeof x === "object" && x !== null && !Array.isArray(x)) && (v["memory"] === void 0 || typeof v["memory"] === "boolean"),
    "practice-share": () => Array.isArray(v["ids"]) && v["ids"].every((x) => typeof x === "string"),
    "practice-set": () => str("id") && v["id"] !== "" && (v["deleted"] === void 0 || typeof v["deleted"] === "boolean") && (v["layer"] === void 0 || v["layer"] === "personal" || v["layer"] === "project") && (v["everywhere"] === void 0 || typeof v["everywhere"] === "boolean"),
    corrections: () => (v["toTheme"] === void 0 || typeof v["toTheme"] === "boolean") && (v["session"] === void 0 || str("session")),
    "corrections-add": () => Array.isArray(v["prompts"]) && v["prompts"].every(isRecord),
    "corrections-themes": () => obj("answer") && Array.isArray(v["answer"]["assign"]) && Array.isArray(v["answer"]["links"]) && str("linked"),
    "corrections-dismiss": () => str("key") && v["key"] !== "" && Number.isInteger(v["n"]),
    "corrections-check": () => Array.isArray(v["verdicts"]) && v["verdicts"].every((x) => isRecord(x) && typeof x["id"] === "string" && typeof x["practice"] === "string" && typeof x["holds"] === "boolean"),
    // Keys a dictionary row can hold: a line of their own each.
    outward: () => ["allow", "forget"].every((k) => v[k] === void 0 || Array.isArray(v[k]) && v[k].every((x) => typeof x === "string" && x.trim() !== "" && !/[\r\n]/.test(x)))
  };
  const check = fields[op];
  if (check !== void 0 && !check()) return { error: `op ${op}: missing or mistyped fields` };
  if ((op === "before" || op === "after" || op === "learn") && v["cwd"] === void 0) return { ...v, cwd: v["root"] };
  return v;
}

// src/shell/band.ts
var SEP = " \xB7 ";
var SVG_XMLNS = 'xmlns="http://www.w3.org/2000/svg"';
var WIDE = [
  [4352, 4447],
  [11904, 12350],
  [12353, 13311],
  [13312, 19903],
  [19968, 40959],
  [40960, 42191],
  [44032, 55203],
  [63744, 64255],
  [65072, 65103],
  [65280, 65376],
  [65504, 65510],
  [127744, 128591],
  [129280, 129535],
  [131072, 262141]
];
function cellWidth(text) {
  let width = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if (c === 8205 || c >= 768 && c <= 879 || c >= 65024 && c <= 65039) continue;
    width += WIDE.some(([a, b]) => c >= a && c <= b) ? 2 : 1;
  }
  return width;
}
function truncate(text, max) {
  if (cellWidth(text) <= max) return text;
  if (max <= 0) return "";
  let out = "";
  let width = 0;
  for (const ch of text) {
    const w = cellWidth(ch);
    if (width + w > max - 1) break;
    out += ch;
    width += w;
  }
  return `${out}\u2026`;
}
function wrapCells(text, width, rows) {
  const out = [];
  let line = "";
  for (const c of text) {
    if (cellWidth(line + c) > width) {
      out.push(line);
      line = "";
    }
    line += c;
  }
  if (line !== "") out.push(line);
  if (out.length <= rows) return out;
  const kept = out.slice(0, rows);
  const last = kept[rows - 1];
  kept[rows - 1] = `${[...last].slice(0, Math.max(0, [...last].length - 1)).join("")}\u2026`;
  return kept;
}
var howText = (x, t = ZH) => x.approval ? t("\u9700\u6279\u51C6") : x.judge === "machine" ? t("\u81EA\u52A8") : t("\u624B\u52A8");
function wayOnText(x, t = ZH) {
  return `${t("\u4E0B\u4E00\u6B65\u300C{0}\u300D", x.label)}${x.note !== "" ? `\uFF1A${x.note}` : `${SEP}${howText(x, t)}`}`;
}
function todoSegment(count, t = ZH) {
  if (count <= 0) return { text: t("\u65E0\u5F85\u529E"), tone: "success" };
  return { text: t("\u5F85\u529E {0} \u9879", count > TODO_CAP ? `${TODO_CAP}+` : count), tone: "normal" };
}
var BAND_OPTIONS = 3;
function bandView(o) {
  const { t } = o;
  const none = { verb: "", note: "", detail: "", actions: [], more: { count: 0, detail: "" } };
  const [first, ...rest] = o.inbox;
  const more = { count: rest.length, detail: rest.map((x) => `${x.verb ? `${x.verb} ` : ""}${x.title}`).join(SEP) };
  if (first?.kind === "broken") return { ...none, title: first.title, tone: "error", detail: first.detail.join(SEP), actions: first.actions.slice(0, BAND_OPTIONS), more };
  if (o.problem !== null) return { ...none, title: o.problem, tone: "error", more };
  if (o.setup !== null) return { ...none, title: o.setup, tone: "error", more };
  if (o.notice != null) return { ...none, title: o.notice.text, tone: o.notice.tone, more };
  const shell = o.shell;
  if (shell === null) return { ...none, title: t("\u542F\u52A8\u4E2D\u2026"), tone: "dim" };
  const s = shell.status;
  if (s === null) {
    if (shell.problem !== void 0 && !shell.problem.quiet) return { ...none, title: `gemworks\uFF1A${shell.problem.text}`, tone: "error" };
    return { ...none, verb: t("\u8FDB\u884C\u4E2D"), title: "", tone: "dim" };
  }
  if (s.item.kind === "inactive") return { ...none, title: s.item.reason, tone: "dim" };
  const name = s.title ?? s.item.id;
  if (s.paused) return { ...none, verb: t("\u5DF2\u6682\u505C"), title: name, tone: "warning", note: t("\u9636\u6BB5\u4E0D\u53D8\uFF0C\u7167\u5E38\u8BB0\u5F55"), actions: [{ key: "resume", label: t("\u7EE7\u7EED"), primary: true, action: { op: "resume" } }], more };
  if (first !== void 0) {
    return { verb: first.verb, title: first.title, tone: "normal", note: "", detail: first.detail.join(SEP), actions: first.actions.slice(0, BAND_OPTIONS), more };
  }
  const todo = o.todo !== null && o.todo.item === s.item.id && o.todo.state === s.state?.id ? todoSegment(o.todo.count, t).text : "";
  if (s.state?.final === true) return { ...none, title: name, tone: "normal", note: [t("\u2713 \u5B8C\u6210"), todo].filter((x) => x !== "").join(SEP) };
  const waits = (s.depends ?? []).filter((d) => !d.done);
  const stage = [s.state?.title ?? "", waits.length > 0 ? t("\u7B49\u300C{0}\u300D\u5B8C\u6210", waits.map((d) => d.title ?? d.id).join("\u300D\u300C")) : ""].filter((x) => x !== "").join(SEP);
  const on = s.next.filter((x) => !x.toStart);
  const edge = on.find((x) => x.judge === "machine" && !x.approval) ?? on[0] ?? s.next[0];
  return {
    ...none,
    verb: t("\u8FDB\u884C\u4E2D"),
    title: name,
    tone: "normal",
    note: [stage, todo].filter((x) => x !== "").join(SEP),
    detail: [stage, edge !== void 0 ? wayOnText(edge, t) : ""].filter((x) => x !== "").join(SEP)
  };
}

// src/core/online-docs.ts
var LARK = /(^|\.)(larksuite\.com|feishu\.cn|larkoffice\.com)$/i;
var GOOGLE = /^docs\.google\.com$/i;
var ONLINE_DOC_SITES = [
  // A Lark token is some 27 letters and digits: a shorter one is an address cut short in what a tool printed.
  { host: LARK, path: /^\/(docx|docs|wiki|mindnotes)\/[A-Za-z0-9]{20,}(\/|$)/, word: "\u98DE\u4E66\u6587\u6863" },
  { host: LARK, path: /^\/sheets\/[A-Za-z0-9]{20,}(\/|$)/, word: "\u98DE\u4E66\u8868\u683C" },
  { host: LARK, path: /^\/base\/[A-Za-z0-9]{20,}(\/|$)/, word: "\u591A\u7EF4\u8868\u683C" },
  { host: LARK, path: /^\/slides\/[A-Za-z0-9]{20,}(\/|$)/, word: "\u98DE\u4E66\u5E7B\u706F\u7247" },
  { host: GOOGLE, path: /^\/document\/d\/[\w-]{10,}/, word: "Google \u6587\u6863" },
  { host: GOOGLE, path: /^\/spreadsheets\/d\/[\w-]{10,}/, word: "Google \u8868\u683C" },
  { host: GOOGLE, path: /^\/presentation\/d\/[\w-]{10,}/, word: "Google \u5E7B\u706F\u7247" },
  { host: /(^|\.)notion\.(so|site)$/i, path: /[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}/i, word: "Notion \u9875\u9762" },
  { host: /\.atlassian\.net$/i, path: /^\/wiki\/spaces\/[^/]+\/pages\/\d+/, word: "Confluence \u9875\u9762" },
  { host: /(\.sharepoint\.com|^onedrive\.live\.com|^1drv\.ms)$/i, path: /^\/./, word: "Office \u6587\u6863" },
  { host: /^docs\.qq\.com$/i, path: /^\/(doc|sheet|slide|form|smartsheet|mind|flowchart|pdf)\/./, word: "\u817E\u8BAF\u6587\u6863" },
  { host: /(^|\.)yuque\.com$/i, path: /^\/[^/]+\/[^/]+\/./, word: "\u8BED\u96C0\u6587\u6863" },
  { host: /^alidocs\.dingtalk\.com$/i, path: /^\/i\/nodes\/./, word: "\u9489\u9489\u6587\u6863" },
  { host: /(^|\.)kdocs\.cn$/i, path: /^\/l\/./, word: "\u91D1\u5C71\u6587\u6863" }
];
var googleDoc = (kind, id) => new URL(`/${kind}/d/${id}/edit`, "https://docs.google.com").href;
function onlineDocOf(address) {
  let u;
  try {
    u = new URL(address.trim());
  } catch {
    return void 0;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return void 0;
  const site = ONLINE_DOC_SITES.find((s) => s.host.test(u.hostname) && s.path.test(u.pathname));
  if (site === void 0) return void 0;
  if (GOOGLE.test(u.hostname)) {
    const m = /^\/(document|spreadsheets|presentation)\/d\/([\w-]+)/.exec(u.pathname);
    return { url: googleDoc(m[1], m[2]), word: site.word };
  }
  const office = /sharepoint\.com$|onedrive\.live\.com$|^1drv\.ms$/i.test(u.hostname);
  const key = new URL(u.href);
  key.protocol = "https:";
  key.username = "";
  key.password = "";
  key.port = "";
  key.hash = "";
  key.search = office ? u.search : "";
  key.pathname = u.pathname.replace(/\/+$/, "");
  return { url: key.href, word: site.word };
}
function onlineDocShort(url) {
  let last = url;
  try {
    last = new URL(url).pathname.split("/").filter((x) => x !== "" && x !== "edit").at(-1) ?? url;
  } catch {
  }
  return last.length > 12 ? `${last.slice(0, 4)}\u2026${last.slice(-4)}` : last;
}
var WRITES = /* @__PURE__ */ new Set(["create", "update", "import", "insert", "append", "write", "edit", "modify", "replace", "batch", "set", "patch", "copy", "move", "upload", "add", "overwrite", "upsert", "put", "save", "publish", "rename", "duplicate", "fill"]);
var READS = /* @__PURE__ */ new Set(["get", "list", "search", "query", "fetch", "read", "export", "download", "history", "info", "meta", "view", "help", "revision", "changeset", "preview", "delete", "remove", "trash", "count", "find", "describe", "status", "auth", "login", "schema"]);
var BESIDE = /* @__PURE__ */ new Set(["message", "messages", "chat", "im", "mail", "email", "comment", "comments", "reply", "send", "calendar", "event", "events", "task", "tasks", "permission", "permissions", "member", "members", "folder", "share"]);
var wordsOf = (name) => name.split(/[-_.+\s]+|(?<=[a-z0-9])(?=[A-Z])/).map((w) => w.toLowerCase()).filter((w) => w !== "");
var isWrite = (words) => words.some((w) => WRITES.has(w)) && !words.some((w) => READS.has(w) || BESIDE.has(w));
var DOC_CLIS = ["lark-cli", "gws", "gog"];
var CLI_AT = new RegExp(`(?:^|[\\s;&|(\`$])(${DOC_CLIS.map((c) => c.replace(/-/g, "\\-")).join("|")})((?:[ \\t]+[^\\s;&|)'"\`]+)*)`, "g");
function writesByCommand(command) {
  for (const m of command.matchAll(CLI_AT)) {
    const args = (m[2] ?? "").trim().split(/[ \t]+/);
    if (args.some((a) => /^(--help|-h|--dry-run|--print-schema)$/.test(a))) continue;
    const lead = args.slice(0, args.findIndex((a) => a.startsWith("-")) === -1 ? args.length : args.findIndex((a) => a.startsWith("-")));
    if (isWrite(lead.flatMap(wordsOf))) return true;
  }
  return false;
}
function writesByTool(tool) {
  const m = /^mcp__(.+?)__(.+)$/.exec(tool);
  if (m === null || /gemworks/i.test(m[1])) return false;
  return isWrite(wordsOf(m[2]));
}
var RUNS = /* @__PURE__ */ new Set(["Bash", "PowerShell"]);
function mayWriteOnlineDoc(tool, input) {
  const command = input["command"];
  if (RUNS.has(tool)) return typeof command === "string" && writesByCommand(command);
  return writesByTool(tool);
}
var ADDRESS = /https?:\/\/[^\s"'<>()\\`,;]+/g;
var GOOGLE_IDS = [
  [/"documentId"\s*:\s*"([\w-]{20,})"/g, "document"],
  [/"spreadsheetId"\s*:\s*"([\w-]{20,})"/g, "spreadsheets"],
  [/"presentationId"\s*:\s*"([\w-]{20,})"/g, "presentation"]
];
var MOST = 5;
var addressesIn = (text) => {
  const found = [...text.matchAll(ADDRESS)].map((m) => onlineDocOf(m[0].replace(/[.:]+$/, ""))).filter((d) => d !== void 0);
  for (const [re, kind] of GOOGLE_IDS) for (const m of text.matchAll(re)) found.push(onlineDocOf(googleDoc(kind, m[1])));
  return found.filter((d, i) => found.findIndex((x) => x.url === d.url) === i);
};
var NAME_IN = [/"title"\s*:\s*"([^"\n]{1,120})"/, /--title[ =]+(?:"([^"\n]{1,120})"|'([^'\n]{1,120})')/, /--name[ =]+(?:"([^"\n]{1,120})"|'([^'\n]{1,120})')/];
function nameIn(...texts) {
  for (const text of texts) {
    for (const re of NAME_IN) {
      const m = re.exec(text);
      const name = (m?.[1] ?? m?.[2])?.trim();
      if (name !== void 0 && name !== "") return name;
    }
  }
  return void 0;
}
function onlineDocWrites(tool, input, result) {
  if (!mayWriteOnlineDoc(tool, input)) return [];
  if (/"dry_run"\s*:\s*true/.test(result)) return [];
  if (/"ok"\s*:\s*false/.test(result) && !/"ok"\s*:\s*true/.test(result)) return [];
  const given = typeof input["command"] === "string" ? input["command"] : JSON.stringify(input);
  const answered = addressesIn(result);
  const docs = (answered.length > 0 ? answered : addressesIn(given)).slice(0, MOST + 1);
  if (docs.length > MOST) return [];
  const name = docs.length === 1 ? nameIn(given, result) : void 0;
  return docs.map((d) => name !== void 0 ? { ...d, name } : d);
}

// src/shell/made.ts
var onlineWord = (e) => e.kind === "link" ? onlineDocOf(e.open)?.word : void 0;
var isOf = (e, k) => k === "all" ? e.kind !== "doc" : k === "online" ? onlineWord(e) !== void 0 : k === "link" ? e.kind === "link" && onlineWord(e) === void 0 : e.kind === k;
var MADE_KINDS = ["all", "file", "online", "link", "image", "doc"];
var MADE_PAGE = 20;
var MADE_MOST = 60;
var MADE_VIEW = { kind: "all", shown: 0, item: null };
var kindWord = (k, t) => k === "link" ? t("\u94FE\u63A5") : k === "doc" ? t("\u6587\u6863") : k === "image" ? t("\u56FE\u7247") : t("\u6587\u4EF6");
var kindCount = (k, n, t) => k === "all" ? t("\u5168\u90E8 {0}", n) : k === "online" ? t("\u5728\u7EBF\u6587\u6863 {0}", n) : k === "link" ? t("\u94FE\u63A5 {0}", n) : k === "doc" ? t("\u6587\u6863 {0}", n) : k === "image" ? t("\u56FE\u7247 {0}", n) : t("\u6587\u4EF6 {0}", n);
var shownName = (e, t) => {
  if (e.kind !== "link") return e.name.split(/[\\/]/).filter((x) => x !== "").at(-1) ?? e.name;
  const word = onlineWord(e);
  return word !== void 0 && e.name === e.open ? `${t(word)} ${onlineDocShort(e.open)}` : e.name;
};
function madeEntry(e, t, o) {
  const versions = e.versions > 1 ? e.kind === "doc" ? t("{0} \u6B21\u63D0\u4EA4", e.versions) : t("{0} \u7248", e.versions) : "";
  const detail = [o.item ?? "", versions, o.when].filter((x) => x !== "").join(" \xB7 ");
  const key = `made-${e.item}-${e.kind}-${e.kind === "link" ? e.open : e.name}`;
  const under = detail !== "" ? { detail } : {};
  const word = onlineWord(e);
  return e.kind === "link" ? { kind: "entry", key, title: shownName(e, t), tag: "", tone: "normal", ...under, link: { href: e.open, label: word !== void 0 ? `${t(word)} \u2197` : t("\u94FE\u63A5 \u2197") } } : { kind: "entry", key, title: shownName(e, t), tag: kindWord(e.kind, t), tone: "normal", ...under, action: { op: "open-file", path: e.open } };
}
function madePress(all, id, t) {
  const own = (all ?? []).filter((e) => e.item === id);
  const n = own.filter((e) => isOf(e, "all")).length || own.length;
  return n > 0 ? { key: `work-made-${id}`, label: t("\u4EA7\u7269 {0} \u203A", n), action: { op: "made-item", id } } : void 0;
}
function madeTabRows(all, view, words, t, now) {
  if (all === null || all === void 0) return [{ kind: "text", text: t("\u6B63\u5728\u8BFB\u53D6\u4EA7\u7269\u2026"), tone: "dim" }];
  const rows = [];
  const mine = view.item === null ? all.entries : all.entries.filter((e) => e.item === view.item);
  if (view.item !== null) {
    rows.push({ kind: "entry", key: "made-only", title: t("\u53EA\u770B\uFF1A{0}", words(view.item) ?? t("\u5DE5\u4F5C\u9879\u4E4B\u524D")), tag: "", tone: "normal", extra: { key: "made-only-all", label: "\xD7", action: { op: "made-item", id: null } } });
  }
  if (mine.length === 0) return [...rows, { kind: "text", text: t("\u8FD8\u6CA1\u6709\u4EA7\u7269"), tone: "dim" }];
  const count = (k) => mine.filter((e) => isOf(e, k)).length;
  const kind = view.kind === "all" && count("all") === 0 ? "doc" : view.kind;
  rows.push({
    kind: "buttons",
    tight: true,
    items: MADE_KINDS.filter((k) => count(k) > 0).map((k) => ({
      key: `made-kind-${k}`,
      label: kindCount(k, count(k), t),
      ...kind === k ? { primary: true } : {},
      action: { op: "made-kind", kind: k }
    }))
  });
  const list = mine.filter((e) => isOf(e, kind));
  const end = Math.min(list.length, Math.max(MADE_PAGE, view.shown));
  const start = Math.max(0, end - MADE_MOST);
  const page = list.slice(start, end);
  if (start > 0) rows.push({ kind: "button", key: "made-newest", label: t("\u8F83\u65B0\u7684 {0} \u4EF6\u5DF2\u6536\u8D77 \xB7 \u56DE\u5230\u6700\u65B0", start), action: { op: "made-kind", kind } });
  let day = "";
  for (const e of page) {
    const d = now !== void 0 ? dayText(e.at, now, t) : e.at.slice(0, 10);
    if (d !== day) rows.push({ kind: "text", text: d, tone: "dim" });
    day = d;
    rows.push(madeEntry(e, t, { ...view.item === null ? { item: words(e.item) ?? t("\u5DE5\u4F5C\u9879\u4E4B\u524D") } : {}, when: hhmm(e.at) }));
  }
  if (end < list.length) {
    rows.push({ kind: "button", key: "made-more", label: t("\u518D\u770B {0} \u4EF6\uFF08\u5171 {1}\uFF09", Math.min(MADE_PAGE, list.length - end), list.length), action: { op: "made-more" } });
  }
  return rows;
}

// src/shell/coach.ts
function flowsIn(flows, t) {
  const say = (s) => s === "" ? "" : t(s);
  return flows.map((f) => ({
    ...f,
    title: say(f.title),
    states: f.states.map((s) => ({ ...s, title: say(s.title), need: say(s.need), prevents: say(s.prevents), answers: s.answers === null ? null : [say(s.answers[0]), say(s.answers[1])], ...s.checklist !== void 0 ? { checklist: s.checklist.map((c) => ({ id: c.id, title: say(c.title) })) } : {} })),
    // A way back's words (你要改) are the person's too: the flow tab shows them before the step they go back to.
    edges: f.edges.map((e) => ({ ...e, label: say(e.label) })),
    // What the project changed from the shipped flow, in the same words as its steps.
    ...f.diff !== void 0 ? { diff: { added: f.diff.added.map(say), removed: f.diff.removed.map(say) } } : {},
    ...f.missing !== void 0 ? { missing: f.missing.map((m) => ({ ...m, title: say(m.title), need: say(m.need), prevents: say(m.prevents) })) } : {}
  }));
}
function askCard(q, k, t) {
  const actions = q.options.map((label, i) => ({ key: `ask-${k}-${i}`, label, ...i === 0 ? { primary: true } : {}, action: { op: "say", text: `${q.question}\uFF1A${label}`, decisions: [`${q.question}\uFF1A${label}`] } }));
  return { kind: "card", key: `ask-${k}`, icon: "ask", verb: t("\u5B9A"), title: q.question, detail: [], actions };
}
var WORK_SHOWN = 12;
function stripText(cells) {
  const mark = { met: "\u2713", here: "\u25B8", ahead: "\xB7", skipped: "\u26A0" };
  return cells.map((c) => `${mark[c.cell]}${c.title}`).join(" ");
}
var SEVERITY = { must: "\u5FC5\u987B\u6539", should: "\u5EFA\u8BAE\u6539", taste: "\u54C1\u5473\u4E4B\u4E89" };
var TONE = { must: "error", should: "warning", taste: "dim" };
var SEVERITIES = ["must", "should", "taste"];
var VERDICTS = ["take", "decline", "later", "fixed"];
var SIZE_WORDS = { small: "\u5C0F\u6863", medium: "\u4E2D\u6863", large: "\u5927\u6863" };
var LENS_MAX = 14;
var choiceOf = (view, item, f) => view.choices[`${item}:${f.id}`] ?? recommended(f);
function triageRows(x, t, view = { folded: [], groupsFolded: [], choices: {} }) {
  const id = x.item.id;
  const counts = SEVERITIES.map((sev) => ({ word: t(SEVERITY[sev]), n: x.left.filter((f) => f.severity === sev).length, tone: TONE[sev] })).filter((c) => c.n > 0);
  const recommendAll = { key: `triage-${id}-all`, label: t("\u5168\u90E8\u91C7\u7528\u63A8\u8350"), primary: true, action: { op: "critique-pick", item: id, critique: x.critique.at, picks: x.left.map((f) => ({ finding: f.id, verdict: recommended(f) })) } };
  const open = !view.folded.includes(id);
  const fold = { key: `triage-${id}-open`, label: open ? t("\u6536\u8D77 \u25B4") : t("\u9010\u6761\u67E5\u770B \u25BE"), action: { op: "triage-open", item: id, open: !open } };
  const size = x.critique.size !== void 0 ? ` \xB7 ${t(SIZE_WORDS[x.critique.size])}` : "";
  const head = { kind: "critique", key: `triage-${id}`, text: `${t("\u8BC4\u8BBA\u63D0\u51FA {0} \u6761", x.left.length)}${size}`, counts };
  if (!open) return [{ ...head, actions: [fold, recommendAll], groups: [] }];
  const labels = [t("\u91C7\u7EB3"), t("\u4E0D\u91C7\u7EB3"), t("\u4EE5\u540E"), t("\u5DF2\u6539")];
  const width = Math.max(...labels.map(cellWidth)) + 2;
  const lensWidth = Math.min(LENS_MAX, Math.max(...x.left.map((f) => cellWidth(f.lenses.join(" \xB7 ")))));
  const groups = [];
  for (const sev of SEVERITIES) {
    const group = x.left.filter((f) => f.severity === sev);
    if (group.length === 0) continue;
    const shown = !view.groupsFolded.includes(`${id}:${sev}`);
    groups.push({
      key: `triage-${id}-${sev}`,
      text: `${t(SEVERITY[sev])} \xB7 ${group.length}`,
      tone: TONE[sev],
      open: shown,
      fold: { key: `triage-${id}-${sev}-fold`, label: shown ? "\u25BE" : "\u25B8", action: { op: "triage-group", group: `${id}:${sev}`, open: !shown } },
      findings: !shown ? [] : group.map((f) => {
        const on = choiceOf(view, id, f);
        const opened = (view.details ?? []).includes(`${id}:${f.id}`);
        const detail = opened ? [t("\u4E3A\u4EC0\u4E48\uFF1A{0}", f.why), ...f.where !== void 0 ? [t("\u5728\u54EA\uFF1A{0}", f.where)] : [], ...f.fix !== void 0 ? [t("\u600E\u4E48\u6539\uFF1A{0}", f.fix)] : []] : void 0;
        return {
          key: `triage-${id}-${f.id}`,
          title: f.title,
          lenses: f.lenses.join(" \xB7 "),
          lensWidth,
          toggle: { key: `triage-${id}-${f.id}-detail`, label: f.title, action: { op: "triage-detail", item: id, finding: f.id, open: !opened } },
          ...detail !== void 0 ? { detail } : {},
          options: VERDICTS.map((verdict, n) => ({ press: { key: `triage-${id}-${f.id}-${verdict}`, label: labels[n], action: { op: "triage-choose", item: id, finding: f.id, verdict } }, on: on === verdict, width }))
        };
      })
    });
  }
  const chosen = x.left.map((f) => ({ finding: f.id, verdict: choiceOf(view, id, f) }));
  const tally = VERDICTS.map((v, n) => ({ word: labels[n], n: chosen.filter((c) => c.verdict === v).length })).filter((c) => c.n > 0);
  const confirm = { key: `triage-${id}-confirm`, label: t("\u786E\u5B9A\uFF1A{0}", tally.map((c) => `${c.word} ${c.n}`).join(" \xB7 ")), primary: true, action: { op: "critique-pick", item: id, critique: x.critique.at, picks: chosen } };
  return [{ ...head, actions: [fold], groups, confirm }];
}
var QUIET_MS = 864e5;
function goneOnNote(i, gone, t) {
  const g = (gone ?? []).find((x) => x.id === i.id && x.next === i.next && x.at === i.at);
  if (g === void 0) return void 0;
  if (g.filled === true) return g.sent === true ? t("\u6392\u961F\u4E2D {0}", i.next) : t("\u56DE\u8F66\u53D1\u9001 {0}", i.next);
  if (g.ends > g.wait) return void 0;
  return g.ends < g.wait ? t("\u6392\u961F\u4E2D {0}", i.next) : t("\u8FDB\u884C\u4E2D {0}", i.next);
}
function goneOnSent(gone, said, behind) {
  return gone.flatMap((g) => g.filled !== true ? [g] : g.next.trim() === said.trim() ? [{ id: g.id, next: g.next, at: g.at, wait: behind ? 1 : 0, ends: 0 }] : g.sent === true ? [g] : []);
}
function goneOnAfterTurn(gone) {
  return gone.map((g) => g.filled === true ? g : { ...g, ends: g.ends + 1 }).filter((g) => g.filled === true || g.ends <= g.wait);
}
function doingNote(i, doing, t) {
  return doing != null && doing.id === i.id && doing.next === i.next && doing.at === i.at ? t("\u8FDB\u884C\u4E2D\uFF1A{0}", i.next) : void 0;
}
function workRows(items, flows, t, o = {}) {
  flows = flowsIn(flows, t);
  const asks = o.asks ?? [];
  const triaged = new Set((o.triage ?? []).map((x) => x.item.id));
  const later = (i) => partsOf(items, i.id).some((x) => x.status === "held");
  const shown = ownItems(items).filter((i) => i.status === "open" || i.status === "held" || i.status === "done" && (triaged.has(i.id) || later(i)));
  const loose = asks.filter((q) => q.item === void 0 || !shown.some((i) => i.id === q.item));
  const rows = loose.length > 0 ? [{ kind: "section", key: "asks", text: t("\u5F85\u4F60\u51B3\u5B9A"), count: loose.length }, ...loose.map((q) => askCard(q, asks.indexOf(q), t))] : [];
  const placed = shown.map((i) => place(i, flows, o, items));
  const heading = { you: t("\u5F85\u4F60\u5904\u7406"), me: t("\u6211\u6765"), wait: t("\u7B49\u7ED3\u679C"), held: t("\u5DF2\u6682\u7F13") };
  for (const group of ["you", "me", "wait", "held"]) {
    const all = placed.filter((x) => x.group === group);
    if (all.length === 0) continue;
    const whole = (o.open ?? []).includes(group);
    const listed = group === "held" && !whole ? [] : whole ? all : all.slice(0, WORK_SHOWN);
    const folds = group === "held" || all.length > WORK_SHOWN;
    rows.push({
      kind: "section",
      key: `work-${group}`,
      text: heading[group],
      count: all.length,
      ...folds ? { fold: { key: `work-fold-${group}`, label: whole ? t("\u6536\u8D77") : t("\u5C55\u5F00"), action: { op: "work-fold", group, open: !whole } } } : {}
    });
    for (const x of listed) rows.push(...itemRows(x, flows, asks, t, o));
  }
  return rows;
}
function place(i, flows, o, all = []) {
  const flow = flows.find((f) => f.name === i.flow);
  const p = flow !== void 0 ? itemProgress(i, flow, o.running?.get(i.id)) : void 0;
  const waits = (o.triage ?? []).some((x) => x.item.id === i.id);
  const parts = partsOf(all, i.id);
  const aside = i.status === "held" || i.status === "done" && !waits && parts.some((x) => x.status === "held");
  const group = aside ? "held" : waits ? "you" : p === void 0 || p.whose === "done" ? "me" : p.whose;
  return { i, flow, p, group, parts };
}
var PART_ORDER = ["open", "held", "done"];
var PART_COUNT = { open: "\u8981\u6539 {0}", held: "\u4EE5\u540E\u518D\u8BF4 {0}", done: "\u5DF2\u6539 {0}" };
var PART_LINE = { open: "\u25CB \u8981\u6539 \xB7 {0}", done: "\u2713 \u5DF2\u6539 \xB7 {0}" };
function partRows(i, parts, flow, t, o) {
  const critique = flow?.states.find((s) => s.background === true && !s.final);
  const raised = critique !== void 0 && i.met.some((m) => m.step === critique.id);
  const counts = PART_ORDER.map((s) => ({ s, n: parts.filter((x) => x.status === s).length })).filter((c) => c.n > 0).map((c) => t(PART_COUNT[c.s], c.n)).join(" \xB7 ");
  const lead = raised ? t("\u8BC4\u8BBA {0} \u6761\uFF1A{1}", parts.length, counts) : t("\u529F\u80FD\u70B9 {0}\uFF1A{1}", parts.length, counts);
  const unfolded = (o.partsOpen ?? []).includes(i.id);
  const rows = [{ kind: "presses", key: `parts-${i.id}`, lead, items: [{ key: `parts-fold-${i.id}`, label: unfolded ? t("\u6536\u8D77 \u25B4") : t("\u5C55\u5F00 \u25BE"), action: { op: "parts-open", id: i.id, open: !unfolded } }] }];
  if (!unfolded) return rows;
  const chosen = (o.partsChosen ?? []).filter((id) => parts.some((x) => x.id === id && x.status === "held"));
  for (const s of PART_ORDER) {
    for (const x of parts.filter((y) => y.status === s)) {
      if (s === "held") rows.push({ kind: "check", key: `part-${x.id}`, label: x.title, note: t("\u4EE5\u540E\u518D\u8BF4"), on: chosen.includes(x.id), action: { op: "part-choose", id: x.id, on: !chosen.includes(x.id) } });
      else rows.push({ kind: "text", text: t(PART_LINE[s], x.title), tone: s === "done" ? "dim" : "normal" });
    }
  }
  if (chosen.length > 0) {
    rows.push({ kind: "buttons", items: [
      { key: `parts-take-${i.id}`, label: t("\u62FF\u51FA\u6765\u505A\uFF08{0} \u6761\uFF09", chosen.length), primary: true, action: { op: "parts-take", parent: i.id, parts: chosen } },
      { key: `parts-drop-${i.id}`, label: t("\u653E\u5F03\u52FE\u4E2D\u7684"), action: { op: "parts-drop", parts: chosen } }
    ] });
  }
  return rows;
}
function itemRows({ i, flow, p, group, parts }, flows, asks, t, o, tag = true) {
  const rows = [];
  {
    {
      const here = flow?.states.find((s) => s.id === p?.here);
      const elsewhere = o.own !== void 0 && i.session !== o.own;
      const actions = [];
      let detail = i.needs !== "" ? t("\u8FD8\u9700\uFF1A{0}", i.needs) : here !== void 0 && here.need !== "" ? t("\u8FD8\u9700\uFF1A{0}", here.need) : "";
      const open = here !== void 0 && i.status !== "done" && group !== "held" ? unanswered(i, here) : [];
      if (open.length > 0 && here !== void 0) detail = t("{0} {1} \u9879\u6CA1\u7B54", here.title, open.length);
      const acc = flow !== void 0 ? acceptanceOf(i, flow) : void 0;
      if (open.length === 0 && acc !== void 0 && here !== void 0 && acc.step?.id === here.id && i.status !== "done") {
        const none = acc.rows.filter((r) => r.state === "none").length, weak = acc.rows.filter((r) => r.state === "weak").length;
        const parts2 = [...none > 0 ? [t("{0} \u6761\u6CA1\u8BC1\u636E", none)] : [], ...weak > 0 ? [t("{0} \u6761\u53EA\u5728\u5F31\u73AF\u5883\u8FC7", weak)] : []];
        if (parts2.length > 0) detail = t("\u8FD8\u9700\uFF1A\u9A8C\u6536 {0} \u6761\u91CC {1}", acc.rows.length, parts2.join(t("\uFF0C")));
      }
      const triage = (o.triage ?? []).find((x) => x.item.id === i.id);
      if (i.status === "done") detail = "";
      if (group === "held") {
        if (i.status === "held") actions.push({ key: `work-unhold-${i.id}`, label: t("\u53D6\u6D88\u6682\u7F13"), action: { op: "work-hold", id: i.id, held: false } });
      } else if (group === "you" && here !== void 0 && i.status !== "done" && open.length > 0) {
        const draft = t("\u8D77\u8349 #{0} \u7684{1}\uFF1A{2}", i.id, here.title, open.map((c) => c.title).join(t("\u3001")));
        actions.push({ key: `work-draft-${i.id}`, label: t("\u8D77\u8349{0}", here.title), primary: true, action: { op: "work-go-on", id: i.id, next: draft, at: i.at } });
      } else if (group === "you" && here !== void 0 && i.status !== "done") {
        const [yes, no] = here.answers ?? [t("\u597D\u4E86"), t("\u6CA1\u597D")];
        actions.push({ key: `work-yes-${i.id}`, label: yes, primary: true, action: { op: "work-meet", id: i.id, step: here.id, yes: true, label: yes } }, ...noButtons(`work-no-${i.id}`, i.id, flow, here.id, no));
      } else if (group === "me") {
        const quiet = elsewhere && o.now !== void 0 && (o.sessions ?? []).some((s) => s.id === i.session && Date.parse(o.now) - Date.parse(s.last) > QUIET_MS);
        const where = quiet ? t("\u5728\u5176\u4ED6\u4F1A\u8BDD\u4E2D\uFF08\u5DF2\u7ED3\u675F\uFF09") : t("\u5728\u5176\u4ED6\u4F1A\u8BDD\u4E2D");
        const fixing = i.status === "open" ? parts.filter((x) => x.status === "open").length : 0;
        const critique = flow !== void 0 ? flow.states.findIndex((s) => s.background === true && !s.final) : -1;
        const then = critique >= 0 ? flow?.states.slice(critique + 1).find((s) => s.background !== true) : void 0;
        const step = fixing > 0 ? { ...i, next: t("\u6539\u5B8C #{0} \u7684 {1} \u6761\u8981\u6539\u7684\uFF0C\u518D\u56DE\u5230{2}", i.id, fixing, then?.title ?? "") } : i;
        if (step.next !== "") {
          const pressed = goneOnNote(step, o.gone, t) ?? doingNote(step, o.doing, t);
          detail = pressed ?? (fixing > 0 ? t("\u4E0B\u4E00\u6B65\uFF1A\u6539\u5B8C {0} \u6761\u8981\u6539\u7684\uFF0C\u518D\u56DE\u5230{1}", fixing, then?.title ?? "") : t("\u4E0B\u4E00\u6B65\uFF1A{0}", step.next));
          if (elsewhere) detail = `${detail} \xB7 ${where}`;
          else if (pressed === void 0) actions.push({ key: `work-go-on-${i.id}`, label: t("\u5F00\u59CB\u6267\u884C"), primary: true, action: { op: "work-go-on", id: i.id, next: step.next, at: i.at } });
        } else if (elsewhere) detail = detail !== "" ? `${detail} \xB7 ${where}` : where;
        if (elsewhere) actions.push({ key: `work-take-${i.id}`, label: t("\u8F6C\u5230\u672C\u4F1A\u8BDD"), primary: true, action: { op: "work-take", id: i.id } });
        actions.push(
          { key: `work-done-${i.id}`, label: t("\u6807\u4E3A\u5B8C\u6210"), action: { op: "work-close", id: i.id, status: "done" } },
          { key: `work-hold-${i.id}`, label: t("\u6682\u7F13"), action: { op: "work-hold", id: i.id, held: true } }
        );
      }
      const cells = flow !== void 0 && p !== void 0 ? p.cells.map((c) => ({ title: flow.states.find((s) => s.id === c.id).title, cell: c.cell })) : [];
      const unfolded = o.unfolded === i.id;
      const go = { key: `work-go-${i.id}`, label: t("\u770B\u6D41\u7A0B"), action: { op: "coach-go", flow: i.flow, id: i.id } };
      const made = madePress(o.made, i.id, t);
      rows.push({
        kind: "work",
        key: `work-${i.id}`,
        flow: i.flow,
        tag: tag ? flow?.title ?? i.flow : "",
        title: i.title,
        cells,
        detail,
        actions,
        go,
        open: { key: `work-open-${i.id}`, label: i.title, action: { op: "work-unfold", id: unfolded ? null : i.id } },
        ...made !== void 0 ? { made } : {}
      }, ...asks.filter((q) => q.item === i.id).map((q) => askCard(q, asks.indexOf(q), t)), ...triage !== void 0 ? triageRows(triage, t, o.triageView) : [], ...parts.length > 0 ? partRows(i, parts, flow, t, o) : []);
      const theirs = askedElsewhere(o.sessions ?? [], o.own).filter((q) => q.item === i.id && !asks.some((a) => a.question === q.question));
      for (const q of theirs) rows.push({ kind: "text", text: t("\u4F1A\u8BDD {0} \u5728\u95EE\uFF1A{1}", shortSession(q.session), oneLine(q.question, ASK_SHOWN)), tone: "dim" });
      if (theirs.length > 0) rows.push({ kind: "text", text: t("\u53BB\u90A3\u4E2A\u4F1A\u8BDD\u91CC\u56DE\u7B54"), tone: "dim" });
      if (unfolded) {
        for (const l of flow !== void 0 ? checklistsOf(i, flow) : []) {
          rows.push({ kind: "text", text: l.step.title, tone: "dim" });
          for (const r of l.rows) rows.push({ kind: "text", text: `${r.title}  ${r.answered !== void 0 ? oneLine(r.answered.answer, ANSWER_SHOWN) : t("\u672A\u7B54")}`, tone: "dim" });
        }
        if (acc !== void 0 && acc.rows.length > 0) {
          rows.push({ kind: "text", text: t("\u9A8C\u6536\u6761\u76EE"), tone: "dim" });
          for (const r of acc.rows) {
            const where = r.state === "none" ? t("\u6CA1\u6709\u8BC1\u636E") : `${t(ENVIRONMENT_WORDS[r.environment ?? ""] ?? "")}${r.state === "weak" ? t(" \xB7 \u5F31") : ""}`;
            rows.push({ kind: "text", text: `${r.state === "none" ? "\u25CB" : "\u2713"} ${oneLine(r.line, ANSWER_SHOWN)}  ${where}`, tone: "dim" });
          }
        }
        const history = itemHistory(i.id, o.sessions ?? [], flows, t);
        const shownNow = history.slice(-HISTORY_SHOWN);
        if (history.length > shownNow.length) rows.push({ kind: "text", text: t("\u2026\u518D\u5F80\u524D {0} \u6761", history.length - shownNow.length), tone: "dim" });
        for (const h of shownNow) rows.push({ kind: "text", text: `${hhmm(h.at)}  ${h.text}`, tone: "dim" });
        if (history.length === 0) rows.push({ kind: "text", text: t("\u5C1A\u672A\u7ECF\u8FC7"), tone: "dim" });
        if (i.goal !== "") rows.push({ kind: "text", text: t("\u6700\u540E\uFF1A{0}", i.goal), tone: "dim" });
        rows.push({ kind: "buttons", items: [
          { key: `work-prompts-${i.id}`, label: t("\u67E5\u770B\u6B64\u9879\u63D0\u793A\u8BCD"), action: { op: "session-item", id: i.id } },
          go,
          { key: `work-brief-${i.id}`, label: t("\u751F\u6210\u7B80\u62A5"), action: { op: "work-brief", id: i.id } },
          ...group !== "held" ? [{ key: `work-drop-${i.id}`, label: t("\u653E\u5F03"), action: { op: "work-close", id: i.id, status: "dropped" } }] : []
        ] });
      }
    }
  }
  return rows;
}
var stepTitle = (flows, flow, id) => flows.find((f) => f.name === flow)?.states.find((s) => s.id === id)?.title ?? id;
function metWords(m, title, t) {
  return m.said !== void 0 ? t("\u2713{0} \xB7 \u4F60\u8BF4\u300C{1}\u300D", title, m.said) : m.pressed === true ? t("\u2713{0} \xB7 \u4F60\u6309\u7684", title) : `\u2713${title}`;
}
function moveWords(mv, flows, t) {
  if (mv.status === "held") return t("\u5DF2\u6682\u7F13");
  if (mv.status === "dropped") return t("\u653E\u5F03");
  if (mv.met.length > 0) return mv.met.map((m) => metWords(m, stepTitle(flows, mv.flow, m.step), t)).join(" ");
  return mv.status === "done" ? t("\u5B8C\u6210") : t("\u5230\u300C{0}\u300D", stepTitle(flows, mv.flow, mv.state));
}
function turnWords(turn, flows, learned, t) {
  flows = flowsIn(flows, t);
  return [
    ...(turn.moved ?? []).map((mv) => `\u2192 ${mv.title} ${moveWords(mv, flows, t)}`),
    ...turn.decisions.map((d) => decidedWords(turn, d, t)),
    ...learned.map((x) => t("\u65B0\u589E\uFF1A{0}", x.text))
  ];
}
var decidedWords = (turn, d, t) => t(turn.byPerson?.includes(d) === true ? "\u4F60\u5B9A\uFF1A{0}" : "\u6A21\u578B\u8BB0\uFF1A{0}", d);
function noButtons(key, id, flow, step, no) {
  const ways = flow !== void 0 ? waysBack(flow, step) : [];
  if (ways.length === 0) return [{ key, label: no, action: { op: "work-meet", id, step, yes: false, label: no } }];
  return ways.map((e) => ({ key: `${key}-${e.to}`, label: e.label, action: { op: "work-meet", id, step, yes: false, label: e.label, to: e.to } }));
}
var ASK_SHOWN = 80;
var ANSWER_SHOWN = 48;
var oneLine = (s, max) => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}\u2026` : flat;
};
function itemHistory(id, sessions, flows, t) {
  flows = flowsIn(flows, t);
  const out = [];
  for (const s of sessions) {
    for (const turn of s.turns) {
      const mv = (turn.moved ?? []).find((x) => x.id === id);
      if (mv === void 0) continue;
      out.push({ at: mv.at, text: moveWords(mv, flows, t) });
      for (const d of turn.decisions) out.push({ at: mv.at, text: decidedWords(turn, d, t) });
    }
  }
  return out.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
}
var HISTORY_SHOWN = 8;
var GROWTH_SHOWN = 8;
var localDay = (iso) => {
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return { key: `${d.getFullYear()}-${mm}-${dd}`, day: `${mm}-${dd}` };
};
function growthDays(f, practices, proposals, rules, t) {
  const stepWords = (id) => id === "*" ? t("\u672C\u6D41\u7A0B\u901A\u7528") : f.states.find((s) => s.id === id)?.title ?? f.missing?.find((m) => m.id === id)?.title ?? id;
  const byDay = /* @__PURE__ */ new Map();
  const at = (iso) => {
    const { key, day } = localDay(iso);
    const was = byDay.get(key) ?? { day, parts: [], why: [] };
    byDay.set(key, was);
    return was;
  };
  const kinds = [
    ["{0} \u65B0\u589E {1} \u6761\u505A\u6CD5", (p) => p.by !== "memory" && p.layer !== "team"],
    ["{0} \u4ECE\u8BB0\u5FC6\u5B66\u5230 {1} \u6761", (p) => p.by === "memory"],
    ["{0} \u56E2\u961F\u52A0\u4E86 {1} \u6761", (p) => p.by !== "memory" && p.layer === "team"]
  ];
  const mine = practices.filter((p) => p.flow === f.name && p.deleted !== true);
  const days = [...new Set(mine.map((p) => localDay(p.at).key))];
  for (const key of days) {
    const that = mine.filter((p) => localDay(p.at).key === key);
    const d = at(that[0].at);
    for (const [words, is] of kinds) {
      const some = that.filter(is);
      if (some.length > 0) d.parts.push(t(words, [...new Set(some.map((p) => stepWords(p.step)))].join("\u3001"), some.length));
    }
    if (that.length === 1 && that[0].why !== "") {
      const why = that[0].why.replace(/^\d{4}-\d{2}-\d{2}[\s:：,，]*/, "");
      d.why.push(why.length > 60 ? `${why.slice(0, 60)}\u2026` : why);
    }
  }
  for (const p of proposals.filter((x) => x.flow === f.name && x.status !== "open" && x.kind !== "new-flow")) {
    const title = p.kind === "remove-step" ? stepWords(p.remove ?? "") : p.step?.title ?? "";
    const words = p.kind === "remove-step" ? p.status === "accepted" ? t("\u53BB\u6389\u300C{0}\u300D", title) : t("\u63D0\u8BAE\u53BB\u6389\u300C{0}\u300D\uFF0C\u5DF2\u4FDD\u7559", title) : p.status === "accepted" ? p.by === "reference" ? t("\u52A0\u56DE\u300C{0}\u300D", title) : t("\u52A0\u4E86\u4E00\u6B65\u300C{0}\u300D", title) : t("\u63D0\u8BAE\u52A0\u4E00\u6B65\u300C{0}\u300D\uFF0C\u5DF2\u62D2\u7EDD", title);
    at(p.at).parts.push(words);
  }
  for (const r of rules.filter((x) => x.flow === f.name)) at(r.at).parts.push(t("{0} \u65B0\u589E\u89C4\u5B9A", stepWords(r.requires)));
  return [...byDay.entries()].sort(([a], [b]) => a < b ? 1 : -1).map(([key, d]) => ({ key, day: d.day, text: [d.parts.join("\uFF1B"), ...d.why].join(" \u2014 ") }));
}
var ANYWHERE_PAGE = 20;
var ANYWHERE_FOLDED = "*:folded";
function menuPress(key, open) {
  return { key: `manual-menu-${key}`, label: "\u22EF", action: { op: "manual-menu", key: open === key ? null : key } };
}
function menuRow(key, items, t) {
  return { kind: "menu", key: `manual-menu-row-${key}`, items: [...items, { key: `manual-menu-close-${key}`, label: t("\u53D6\u6D88"), tone: "quiet", action: { op: "manual-menu", key: null } }] };
}
function practiceRows(p, t, o, replaced) {
  const fresh = o.now !== void 0 && isNew(p, o.now);
  const was = replaced !== void 0 ? t("\u6539\u5199\u81EA\u300C{0}\u300D", [...replaced.text].length > 16 ? `${[...replaced.text].slice(0, 16).join("")}\u2026` : replaced.text) : "";
  const count = o.ledger?.counts[p.id];
  const tag = p.layer === "team" ? t("\u56E2\u961F") : fresh ? t("\u65B0\u589E") : p.by === "memory" ? t("\u4ECE\u8BB0\u5FC6\u5B66\u5230") : t("\u505A\u6CD5");
  const key = `practice:${p.id}`;
  const actions = p.layer === "team" ? [] : [
    // Only a practice on a step can hold calls until that step is met: those get 改成规定.
    ...p.flow !== "*" && p.step !== "*" ? [{ key: `practice-rule-${p.id}`, label: t("\u6539\u6210\u89C4\u5B9A"), action: { op: "practice-rule", id: p.id } }] : [],
    ...fresh || p.by === "memory" ? [{ key: `practice-delete-${p.id}`, label: "\xD7", action: { op: "practice-delete", id: p.id } }] : [],
    menuPress(key, o.menu)
  ];
  const row = {
    kind: "practice",
    key: `practice-${p.id}`,
    text: p.text,
    why: [p.why, p.ref ?? "", was].filter((x) => x !== "").join(" \xB7 "),
    tag,
    fresh,
    actions,
    ...count !== void 0 && count.before + count.after > 0 ? { count: { text: t("\u7EA0\u6B63 {0} \u2192 {1}", count.before, count.after), held: count.after === 0 } } : {}
  };
  if (p.layer === "team" || o.menu !== key) return [row];
  return [row, menuRow(key, [
    // Said as what a press does: a layer's name alone read as a fact about the practice, not as a press.
    { key: `practice-layer-${p.id}`, label: p.layer === "personal" ? t("\u6539\u6210\u9879\u76EE") : t("\u6539\u6210\u4E2A\u4EBA"), action: { op: "practice-layer", id: p.id, layer: p.layer === "personal" ? "project" : "personal" } },
    // Shared: a step's practice into the team's file in the repository; one for every time, into CLAUDE.md (read every turn), shown to the person first.
    p.flow !== "*" ? { key: `practice-share-${p.id}`, label: t("\u5206\u4EAB\u7ED9\u56E2\u961F"), action: { op: "practice-share", id: p.id } } : { key: `practice-claude-${p.id}`, label: t("\u5199\u8FDB CLAUDE.md"), action: { op: "practice-claude-md", id: p.id } }
  ], t)];
}
function quoteLines(quotes) {
  const days = /* @__PURE__ */ new Map();
  for (const q of quotes) {
    const day = q.day ?? q.at.slice(5, 10);
    days.set(day, [...days.get(day) ?? [], `\u300C${q.text.length > 40 ? `${q.text.slice(0, 40)}\u2026` : q.text}\u300D`]);
  }
  return [...days.entries()].map(([day, said]) => `${day}${said.join("")}`);
}
function ledgerCardRows(cards, flows, t) {
  flows = flowsIn(flows, t);
  const stepTitle2 = (flow, step) => flows.find((f) => f.name === flow)?.states.find((s) => s.id === step)?.title ?? step;
  return cards.map((c) => {
    const away = (label) => ({ key: `ledger-away-${c.key}`, label, action: { op: "ledger-dismiss", key: c.key, n: c.n } });
    if (c.kind === "failing") {
      const instead = c.instead;
      return {
        kind: "card",
        key: `ledger-${c.key}`,
        icon: "warn",
        verb: t("\u5931\u6548"),
        title: t("\u751F\u6548\u540E\u4ECD\u7EA0\u6B63 {0} \u6B21\uFF1A{1}", c.n, c.practice.text),
        detail: [...quoteLines(c.quotes), ...instead !== void 0 ? [t("\u5DF2\u6709\u66FF\u4EE3\u505A\u6CD5\uFF08{0}\uFF09\uFF1A{1}", c.insteadDay ?? instead.at.slice(5, 10), instead.text)] : []],
        actions: [{ key: `ledger-delete-${c.key}`, label: t("\u5220\u9664"), ...instead !== void 0 ? { primary: true } : {}, action: { op: "practice-delete", id: c.practice.id } }, away(t("\u4FDD\u7559"))]
      };
    }
    const narrow = c.narrow;
    return {
      kind: "card",
      key: `ledger-${c.key}`,
      icon: "ask",
      verb: t("\u63D0\u8BAE"),
      title: t("\u91CD\u590D\u7EA0\u6B63 {0} \u6B21\uFF1A{1}", c.n, c.rule),
      detail: [...quoteLines(c.quotes), ...narrow !== void 0 ? [t("\u73B0\u6709\u505A\u6CD5\u4EC5\u9650\u300C{0}\u300D", stepTitle2(narrow.flow, narrow.step))] : []],
      actions: [
        narrow !== void 0 ? { key: `ledger-everywhere-${c.key}`, label: t("\u8BBE\u4E3A\u901A\u7528\u5316\u505A\u6CD5"), primary: true, action: { op: "practice-everywhere", id: narrow.id } } : { key: `ledger-practice-${c.key}`, label: t("\u8BB0\u4E3A\u505A\u6CD5"), primary: true, action: { op: "practice-from-theme", theme: c.theme, rule: c.rule, flow: c.where?.flow ?? "*", step: c.where?.step ?? "*", why: t("\u91CD\u590D\u7EA0\u6B63 {0} \u6B21", c.n) } },
        away(t("\u5FFD\u7565"))
      ]
    };
  });
}
function manualRows(items, flows, practices, t, o) {
  flows = flowsIn(flows, t);
  const live = practices.filter((p) => p.deleted !== true);
  const replacedOf = (p) => p.replaces !== void 0 ? practices.find((x) => x.id === p.replaces && x.replacedBy === p.id) : void 0;
  const open = ownItems(items).filter((i) => i.status === "open");
  const latest = (f) => open.filter((i) => i.flow === f.name).reduce((m, i) => i.at > m ? i.at : m, "");
  const focused = o.focus !== null ? open.find((i) => i.id === o.focus?.id) : void 0;
  const busy = flows.filter((f) => latest(f) !== "").sort((a, b) => o.focus?.flow === a.name ? -1 : o.focus?.flow === b.name ? 1 : latest(a) < latest(b) ? 1 : -1);
  const expanded = o.expanded ?? [busy[0]?.name ?? ""];
  const shown = [...busy, ...flows.filter((f) => latest(f) === "" && expanded.includes(f.name))];
  const judgeWords = { fact: t("\u4E8B\u5B9E"), you: t("\u4F60"), model: t("\u6A21\u578B") };
  const rows = [
    { kind: "judges", lead: t("\u5224\u5B9A\uFF1A"), items: [{ judge: "fact", word: judgeWords.fact, means: t("\u8981\u6709\u51ED\u636E") }, { judge: "you", word: judgeWords.you, means: t("\u9700\u4F60\u786E\u8BA4") }, { judge: "model", word: judgeWords.model, means: t("\u6A21\u578B\u5224\u65AD") }] },
    // How the flows run, said once for the page: no one picks them, and they hold nothing up but a rule.
    { kind: "text", text: t("\u8FD9\u4E9B\u6D41\u7A0B\u81EA\u52A8\u5957\u7528\uFF0C\u4E0D\u7528\u4F60\u9009\uFF1A\u6BCF\u8F6E\u7ED3\u675F\uFF0C\u6A21\u578B\u628A\u624B\u4E0A\u7684\u4E8B\u5F52\u5230\u4E00\u6761\uFF0C\u62A5\u5B83\u8FC7\u4E86\u54EA\u51E0\u6B65\u3002\u53EA\u63D0\u9192\u3001\u4E0D\u62E6\uFF1B\u6539\u6210\u89C4\u5B9A\u7684\u505A\u6CD5\uFF08\u{1F512}\uFF09\u624D\u62E6\u3002"), tone: "dim" },
    ...ledgerCardRows(o.ledger?.cards ?? [], flows, t)
  ];
  const waiting = (o.proposals ?? []).filter((p) => p.status === "open");
  for (const p of waiting.filter((x) => x.kind === "new-flow")) {
    rows.push({
      kind: "card",
      key: `proposal-${p.id}`,
      icon: "ask",
      verb: t("\u63D0\u8BAE"),
      title: t("\u65B0\u6D41\u7A0B\u300C{0}\u300D\uFF1A{1}", p.title ?? p.flow, (p.steps ?? []).map((x) => x.title).join(" \u2192 ")),
      detail: p.why !== "" ? [p.why] : [],
      actions: [{ key: `proposal-yes-${p.id}`, label: t("\u52A0\u4E0A"), primary: true, action: { op: "proposal-answer", id: p.id, yes: true } }, { key: `proposal-no-${p.id}`, label: t("\u4E0D\u7528"), action: { op: "proposal-answer", id: p.id, yes: false } }]
    });
  }
  const focusFlow = flows.find((f) => f.name === focused?.flow);
  const focusHere = focused !== void 0 && focusFlow !== void 0 ? itemProgress(focused, focusFlow).here : null;
  if (focused !== void 0 && focusFlow !== void 0 && focusHere !== null) {
    rows.push({ kind: "text", text: t("\u6765\u81EA\u300C{0}\u300D\xB7 \u505C\u5728\u300C{1}\u300D", focused.title, focusFlow.states.find((s) => s.id === focusHere)?.title ?? focusHere), tone: "dim" });
  }
  for (const [at, f] of shown.entries()) {
    const mine = live.filter((p) => p.flow === f.name);
    const listed = expanded.includes(f.name);
    const onStep = (step) => mine.filter((p) => p.step === step);
    const newest = (step) => [...onStep(step)].sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 1);
    const more = (step) => {
      const k = listed ? 0 : onStep(step).length - 1;
      return k > 0 ? { more: { key: `manual-more-${f.name}-${step}`, label: `${t("\u8FD8\u6709 {0} \u6761", k)} \u25BE`, action: { op: "manual-open", flow: f.name, open: true } } } : {};
    };
    const own = (step) => (listed ? onStep(step) : newest(step)).flatMap((p) => practiceRows(p, t, o, replacedOf(p)));
    if (at > 0) rows.push({ kind: "rule", key: `manual-rule-${f.name}` });
    const key = `flow:${f.name}`;
    const fold = mine.length > 0 ? { fold: { key: `manual-fold-${f.name}`, label: listed ? t("\u6536\u8D77\u505A\u6CD5") : t("\u5C55\u5F00\u505A\u6CD5"), action: { op: "manual-open", flow: f.name, open: !listed } }, open: listed } : {};
    rows.push({ kind: "section", key: `manual-${f.name}`, text: f.title, note: "", ...fold, actions: [menuPress(key, o.menu)], tucked: true });
    if (o.menu === key) {
      rows.push(menuRow(key, [
        { key: `flow-share-${f.name}`, label: t("\u5206\u4EAB\u7ED9\u56E2\u961F"), action: { op: "flow-share", flow: f.name } },
        { key: `flow-export-${f.name}`, label: t("\u5BFC\u51FA"), action: { op: "flow-export", flow: f.name } }
      ], t));
    }
    const went = items.filter((i) => i.flow === f.name);
    if (went.length > 0) {
      const closed = went.filter((i) => i.status === "done");
      const short = closed.filter((i) => processGaps(i, f).length > 0).length;
      rows.push({ kind: "text", text: short > 0 ? t("\u5171 {0} \u9879 \xB7 \u5B8C\u6210 {1} \xB7 \u6709\u5DEE\u8DDD {2}", went.length, closed.length, short) : t("\u5171 {0} \u9879 \xB7 \u5B8C\u6210 {1}", went.length, closed.length), tone: "dim" });
    }
    const going = open.filter((i) => i.flow === f.name).sort((a, b) => a.at < b.at ? 1 : -1).map((i) => place(i, [f], o.work ?? {}, items));
    for (const x of going) rows.push(...itemRows(x, [f], [], t, o.work ?? {}, false));
    const aside = ownItems(items).filter((i) => i.flow === f.name && i.status === "held").length;
    if (aside > 0) rows.push({ kind: "text", text: t("\u6682\u7F13 {0} \u4EF6", aside), tone: "dim" });
    if (mine.some((p) => p.step === "*")) {
      rows.push({ kind: "step", key: `step-${f.name}-*`, title: t("\u672C\u6D41\u7A0B\u901A\u7528\uFF1A"), need: "", judge: "", judgeKind: "model", prevents: "", here: false, final: false, ...more("*") }, ...own("*"));
    }
    for (const s of f.states) {
      const held = (o.rules ?? []).filter((r) => (r.flow === f.name || r.flow === "*") && r.requires === s.id).map((r) => t("\u89C4\u5B9A\uFF1A{0}", r.text) + (r.held !== void 0 && r.held > 0 ? ` \xB7 ${t("\u5DF2\u62E6\u622A {0} \u6B21", r.held)}` : ""));
      const standing = going.filter((x) => x.p?.here === s.id);
      const on = standing.length === 1 ? t("\u2190 {0} \u5728\u6B64\u6B65", standing[0].i.title) : standing.length > 1 ? t("\u2190 {0} \u9879\u5728\u6B64\u6B65", standing.length) : void 0;
      const grown = !s.final && (f.diff?.added ?? []).includes(s.title) ? { grown: t("\u672C\u9879\u76EE\u65B0\u589E") } : {};
      rows.push({ kind: "step", key: `step-${f.name}-${s.id}`, title: s.title, need: s.need, judge: s.final ? "" : judgeWords[s.judge], judgeKind: s.judge, prevents: s.prevents !== "" ? t("\u9632\u6B62\uFF1A{0}", s.prevents) : "", here: standing.length > 0 || focused?.flow === f.name && focusHere === s.id, final: s.final, ...grown, ...on !== void 0 ? { on } : {}, ...held.length > 0 ? { rules: held } : {}, ...more(s.id) });
      rows.push(...own(s.id));
      for (const e of f.edges.filter((x) => x.back && x.from === s.id)) {
        const target = f.states.find((x) => x.id === e.to)?.title ?? e.to;
        rows.push({ kind: "text", text: e.label !== "" ? `\u21A9 ${t("{0}\uFF0C\u56DE\u5230{1}", e.label, target)}` : `\u21A9 ${t("\u56DE\u5230{0}", target)}`, tone: "dim" });
      }
      for (const m of (f.missing ?? []).filter((x) => x.after === s.id)) {
        rows.push({
          kind: "step",
          key: `step-${f.name}-missing-${m.id}`,
          title: m.title,
          need: m.need,
          judge: t("\u53C2\u8003\u91CC\u6709"),
          judgeKind: m.judge,
          prevents: "",
          here: false,
          final: false,
          missing: { key: `flow-step-back-${f.name}-${m.id}`, label: t("\u6062\u590D"), action: { op: "flow-step-back", flow: f.name, step: m.id, confirm: { question: t("\u628A\u300C{0}\u300D\u6062\u590D\u5230{1}\uFF1F\u4E4B\u540E\u6B64\u7C7B\u5DE5\u4F5C\u90FD\u8981\u7ECF\u8FC7\u8FD9\u4E00\u6B65\u3002", m.title, f.title), yes: t("\u6062\u590D") } } }
        });
      }
    }
    for (const p of waiting.filter((x) => x.kind === "add-step" && x.flow === f.name)) {
      const after = f.states.find((x) => x.id === p.after)?.title ?? p.after ?? "";
      rows.push({
        kind: "card",
        key: `proposal-${p.id}`,
        icon: "ask",
        verb: t("\u63D0\u8BAE"),
        title: t("\u5728\u300C{0}\u300D\u540E\u9762\u52A0\u4E00\u6B65\u300C{1}\u300D", after, p.step?.title ?? ""),
        detail: [p.step?.need ?? "", p.why].filter((x) => x !== ""),
        actions: [{ key: `proposal-yes-${p.id}`, label: t("\u52A0\u4E0A"), primary: true, action: { op: "proposal-answer", id: p.id, yes: true } }, { key: `proposal-no-${p.id}`, label: t("\u4E0D\u7528"), action: { op: "proposal-answer", id: p.id, yes: false } }]
      });
    }
    for (const p of waiting.filter((x) => x.kind === "rename" && x.flow === f.name)) {
      const names = p.names ?? [];
      const lines = names.map((n) => {
        const title = n.title !== n.was ? t("\u300C{0}\u300D\u2192\u300C{1}\u300D", n.was, n.title) : t("\u300C{0}\u300D", n.title);
        return n.need !== n.wasNeed ? t("{0}\uFF1A{1} \u2192 {2}", title, n.wasNeed === "" ? t("\uFF08\u65E0\u8BF4\u660E\uFF09") : n.wasNeed, n.need) : title;
      });
      rows.push({
        kind: "card",
        key: `proposal-${p.id}`,
        icon: "ask",
        verb: t("\u63D0\u8BAE"),
        title: t("{0} \u4E2A\u6B65\u9AA4\u6362\u65B0\u540D\u5B57", names.length),
        detail: [...lines, p.why].filter((x) => x !== ""),
        actions: [{ key: `proposal-yes-${p.id}`, label: t("\u91C7\u7EB3"), primary: true, action: { op: "proposal-answer", id: p.id, yes: true } }, { key: `proposal-no-${p.id}`, label: t("\u4E0D\u8981"), action: { op: "proposal-answer", id: p.id, yes: false } }]
      });
    }
    for (const k of (o.skipped ?? []).filter((x) => x.flow === f.name)) {
      const title = f.states.find((x) => x.id === k.step)?.title ?? k.step;
      rows.push({
        kind: "card",
        key: `skipped-${f.name}-${k.step}`,
        icon: "ask",
        verb: t("\u63D0\u8BAE"),
        title: t("\u300C{0}\u300D\u5728\u6700\u8FD1 5 \u9879\u4E2D\u88AB\u8DF3\u8FC7 {1} \u6B21\uFF0C\u5220\u9664\u8FD9\u4E00\u6B65\u5417\uFF1F", title, k.skipped),
        detail: [],
        actions: [{ key: `skipped-yes-${f.name}-${k.step}`, label: t("\u5220\u9664"), action: { op: "proposal-skip", flow: f.name, step: k.step, yes: true } }, { key: `skipped-no-${f.name}-${k.step}`, label: t("\u4FDD\u7559"), primary: true, action: { op: "proposal-skip", flow: f.name, step: k.step, yes: false } }]
      });
    }
    const grew = growthDays(f, live, o.proposals ?? [], o.rules ?? [], t);
    if (grew.length > 0 && listed) {
      rows.push({ kind: "text", text: t("\u8D8B\u52BF"), tone: "dim" });
      for (const d of grew.slice(0, GROWTH_SHOWN)) rows.push({ kind: "text", text: `${d.day}  ${d.text}`, tone: "dim" });
      if (grew.length > GROWTH_SHOWN) rows.push({ kind: "text", text: t("\u66F4\u65E9 {0} \u5929", grew.length - GROWTH_SHOWN), tone: "dim" });
    } else if (grew.length > 0) {
      const last = grew[0];
      rows.push({ kind: "presses", key: `manual-growth-${f.name}`, lead: t("\u8D8B\u52BF\uFF1A\u6700\u8FD1 {0} {1}", last.day, last.text), items: [{ key: `manual-growth-open-${f.name}`, label: t("\u5171 {0} \u5929 \u25B8", grew.length), action: { op: "manual-open", flow: f.name, open: true } }] });
    }
  }
  const isGrown = (f) => !COACH_FLOWS.includes(f.name);
  const grownFlows = flows.filter(isGrown);
  if (grownFlows.length > 0) {
    if (shown.length > 0) rows.push({ kind: "rule", key: "manual-rule-grown" });
    rows.push({ kind: "section", key: "manual-grown", text: t("\u672C\u9879\u76EE\u81EA\u751F\u6210\u6D41\u7A0B"), note: t("\u7531\u4F60\u7684\u7EA0\u6B63\u751F\u6210") });
    for (const f of grownFlows) {
      const born = (o.proposals ?? []).filter((p) => p.kind === "new-flow" && p.flow === f.name && p.status === "accepted").sort((a, b) => a.at < b.at ? 1 : -1)[0];
      const went = items.filter((i) => i.flow === f.name).length;
      const detail = [born?.why ?? "", went > 0 ? t("\u5171 {0} \u9879", went) : t("\u6682\u65E0\u5DE5\u4F5C\u9879")].filter((x) => x !== "").join(" \xB7 ");
      rows.push({
        kind: "entry",
        key: `manual-grown-${f.name}`,
        title: t("{0} \xB7 {1} \u6B65", f.title, f.states.filter((s) => !s.final).length),
        tag: born !== void 0 ? localDay(born.at).day : "",
        tone: "normal",
        detail,
        action: { op: "manual-open", flow: f.name, open: !expanded.includes(f.name) }
      });
    }
  }
  const idle = flows.filter((f) => latest(f) === "" && !expanded.includes(f.name) && !isGrown(f));
  const importing = o.menu === "import";
  const plus = { press: { key: "manual-import", label: t("\u5BFC\u5165\u53C2\u8003"), action: { op: "manual-menu", key: importing ? null : "import" } }, glyph: "plus", on: importing };
  if (shown.length > 0) rows.push({ kind: "rule", key: "manual-rule-idle" });
  rows.push({ kind: "presses", key: "manual-idle", lead: idle.length > 0 ? t("\u672A\u5728\u4F7F\u7528\uFF1A") : "", items: idle.map((f) => ({ key: `manual-idle-${f.name}`, label: `${f.title} \u25B8`, action: { op: "manual-open", flow: f.name, open: true } })), icon: plus });
  if (importing) rows.push({ kind: "input", key: "import-reference", placeholder: t("\u5BFC\u5165\u53C2\u8003\uFF1A\u5BFC\u51FA\u7684\u6D41\u7A0B\u6587\u4EF6\uFF0C\u6216\u53E6\u4E00\u4E2A\u9879\u76EE\u7684 .gemworks/"), field: "import-reference" });
  const anywhere = live.filter((p) => p.flow === "*");
  if (anywhere.length > 0) {
    const listed = !expanded.includes(ANYWHERE_FOLDED);
    rows.push({ kind: "section", key: "manual-anywhere", text: t("\u901A\u7528\u5316\u505A\u6CD5"), count: anywhere.length, fold: { key: "manual-fold-anywhere", label: listed ? t("\u6536\u8D77") : t("\u5C55\u5F00"), action: { op: "manual-open", flow: ANYWHERE_FOLDED, open: listed } } });
    if (listed) {
      const last = Math.floor((anywhere.length - 1) / ANYWHERE_PAGE) * ANYWHERE_PAGE;
      const from = Math.min(last, Math.max(0, Math.floor((o.anywhereFrom ?? 0) / ANYWHERE_PAGE) * ANYWHERE_PAGE));
      const page = anywhere.slice(from, from + ANYWHERE_PAGE);
      if (from > 0) rows.push({ kind: "button", key: "manual-anywhere-first", label: t("\u524D {0} \u6761\u5DF2\u6536\u8D77 \xB7 \u56DE\u5230\u5F00\u5934", from), action: { op: "manual-anywhere", from: 0 } });
      rows.push(...page.flatMap((p) => practiceRows(p, t, o, replacedOf(p))));
      const rest = anywhere.length - from - page.length;
      if (rest > 0) rows.push({ kind: "button", key: "manual-anywhere-more", label: t("\u518D\u770B {0} \u6761\uFF08\u5171 {1}\uFF09", Math.min(ANYWHERE_PAGE, rest), anywhere.length), action: { op: "manual-anywhere", from: from + ANYWHERE_PAGE } });
    }
  }
  return rows;
}
function coachBand(items, flows, session, t, since, gone, doing) {
  flows = flowsIn(flows, t);
  const at = (i2) => {
    const flow2 = flows.find((f) => f.name === i2.flow);
    return { i: i2, flow: flow2, p: flow2 !== void 0 ? itemProgress(i2, flow2) : void 0 };
  };
  const open = ownItems(items).filter((x) => x.status === "open").map(at);
  const mine = open.filter((x) => x.i.session === session);
  const touched = since !== void 0 ? mine.filter((x) => x.i.at >= since) : [];
  const yours = (list) => list.filter((x) => x.p?.whose === "you");
  const moreOf = (shown) => {
    const rest = yours(open).filter((x) => !shown.includes(x.i.id));
    return { count: rest.length, detail: rest.map((x) => x.i.title).join(SEP_WORDS) };
  };
  const several = yours(touched);
  if (several.length > 1) {
    return {
      verb: t("\u5F85\u4F60\u5904\u7406"),
      title: t("\u672C\u8F6E {0} \u9879\u5F85\u4F60\u5904\u7406\uFF1A{1}", several.length, several.map((x) => x.i.title).join(SEP_WORDS)),
      note: "",
      detail: several.map((x) => x.i.title).join(SEP_WORDS),
      actions: [{ key: "band-one-by-one", label: t("\u9010\u9879\u5904\u7406"), primary: true, action: { op: "open-board", tab: "items" } }],
      more: moreOf(several.map((x) => x.i.id))
    };
  }
  const one = several[0] ?? mine[0];
  if (one === void 0) return void 0;
  const { i, flow, p } = one;
  const here = flow?.states.find((s) => s.id === (p?.here ?? i.state));
  const tag = flow?.title ?? i.flow;
  const cells = flow !== void 0 && p !== void 0 ? stripText(p.cells.map((c) => ({ title: flow.states.find((s) => s.id === c.id).title, cell: c.cell }))) : "";
  const detail = [cells, i.goal !== "" ? t("\u6700\u540E\uFF1A{0}", i.goal) : ""].filter((x) => x !== "").join(SEP_WORDS);
  const hold = { key: "band-hold", label: t("\u6682\u7F13"), action: { op: "work-hold", id: i.id, held: true } };
  if (p?.whose === "you" && here !== void 0) {
    const [yes, no] = here.answers ?? [t("\u597D\u4E86"), t("\u6CA1\u597D")];
    return {
      verb: `${t("\u5F85\u4F60\u5904\u7406")} \xB7 ${tag}`,
      title: i.title,
      note: i.needs !== "" ? i.needs : here.need,
      detail,
      actions: [{ key: "band-yes", label: yes, primary: true, action: { op: "work-meet", id: i.id, step: here.id, yes: true, label: yes } }, ...noButtons("band-no", i.id, flow, here.id, no), hold],
      more: moreOf([i.id])
    };
  }
  const next = p?.whose === "me" && i.next !== "";
  const pressed = next ? goneOnNote(i, gone, t) ?? doingNote(i, doing, t) : void 0;
  return {
    verb: tag,
    title: i.title,
    note: pressed ?? (next ? t("\u4E0B\u4E00\u6B65\uFF1A{0}", i.next) : i.needs !== "" ? t("\u8FD8\u9700\uFF1A{0}", i.needs) : here?.title ?? i.state),
    detail,
    actions: next && pressed === void 0 ? [{ key: "band-go-on", label: t("\u5F00\u59CB\u6267\u884C"), primary: true, action: { op: "work-go-on", id: i.id, next: i.next, at: i.at } }, hold] : [],
    more: moreOf([i.id])
  };
}
var SEP_WORDS = " \xB7 ";

export {
  briefMark,
  parsePractices,
  practicesText,
  practicesAt,
  closestPractices,
  newPractices,
  isNew,
  onlineDocOf,
  onlineDocShort,
  mayWriteOnlineDoc,
  onlineDocWrites,
  BRIDGE_TIMEOUT_MS,
  SLOW_TIMEOUT_MS,
  TODO_CAP,
  servedRequest,
  decodeRequest,
  processGaps,
  CRITIQUE_DAILY,
  spendByDay,
  triageEvents,
  pendingTriage,
  between,
  durationText,
  agoText,
  waitedText,
  dayText,
  hhmm,
  SEP,
  SVG_XMLNS,
  cellWidth,
  truncate,
  wrapCells,
  howText,
  bandView,
  MADE_PAGE,
  MADE_VIEW,
  madeTabRows,
  flowsIn,
  WORK_SHOWN,
  stripText,
  choiceOf,
  triageRows,
  QUIET_MS,
  goneOnNote,
  goneOnSent,
  goneOnAfterTurn,
  doingNote,
  workRows,
  turnWords,
  ANSWER_SHOWN,
  itemHistory,
  HISTORY_SHOWN,
  GROWTH_SHOWN,
  growthDays,
  ANYWHERE_PAGE,
  ANYWHERE_FOLDED,
  ledgerCardRows,
  manualRows,
  coachBand
};
