// src/core/progress.ts
function progressOf(steps, met, running = /* @__PURE__ */ new Set(), exempt = /* @__PURE__ */ new Set(), held) {
  const work = steps.filter((s) => !s.final);
  const hold = held !== void 0 ? work.findIndex((s) => s.id === held) : -1;
  const index = (id) => work.findIndex((s) => s.id === id);
  const past = hold >= 0 && [...met].some((id) => index(id) >= hold && work[index(id)]?.background !== true);
  if (hold >= 0) met = new Set([...met].filter((id) => index(id) < hold || work[index(id)]?.background === true));
  let furthest = -1;
  work.forEach((s, i) => {
    if (met.has(s.id) && s.background !== true) furthest = i;
  });
  const behind = past ? Math.max(furthest, hold) : furthest;
  const at = work.findIndex((s, i) => i > (past ? Math.max(furthest, hold - 1) : furthest) && !met.has(s.id) && s.background !== true && !exempt.has(s.id));
  const here = at < 0 ? null : work[at];
  const cells = steps.map((s) => {
    if (s.final) return { id: s.id, cell: here === null ? "met" : "ahead" };
    const i = work.indexOf(s);
    const cell = met.has(s.id) ? "met" : i === at ? "here" : i < behind && s.background !== true && !exempt.has(s.id) ? "skipped" : "ahead";
    return { id: s.id, cell };
  });
  if (here === null) return { cells, here: null, whose: "done" };
  const whose = here.judge === "you" ? "you" : here.judge === "fact" && running.has(here.id) ? "wait" : "me";
  return { cells, here: here.id, whose };
}

// src/core/session-log.ts
var SESSIONS_DIR = "sessions";
var SESSIONS_GITIGNORE = "*\n";
var isPick = (v) => {
  if (typeof v !== "object" || v === null) return false;
  const p = v;
  return typeof p["finding"] === "string" && (p["verdict"] === "take" || p["verdict"] === "decline" || p["verdict"] === "later" || p["verdict"] === "fixed") && (p["child"] === void 0 || typeof p["child"] === "string");
};
var isFinding = (v) => {
  if (typeof v !== "object" || v === null) return false;
  const f = v;
  return typeof f["id"] === "string" && (f["severity"] === "must" || f["severity"] === "should" || f["severity"] === "taste") && typeof f["title"] === "string" && typeof f["why"] === "string" && (f["where"] === void 0 || typeof f["where"] === "string") && (f["fix"] === void 0 || typeof f["fix"] === "string") && Array.isArray(f["lenses"]) && f["lenses"].every((l) => typeof l === "string");
};
var isAnswered = (v) => {
  if (typeof v !== "object" || v === null) return false;
  const a = v;
  return ["step", "item", "answer", "at"].every((k) => typeof a[k] === "string") && typeof a["turn"] === "number" && (a["said"] === void 0 || typeof a["said"] === "string") && (a["heard"] === void 0 || typeof a["heard"] === "boolean");
};
var ENVIRONMENTS = ["unit", "stub", "local", "production"];
var ENVIRONMENT_WORDS = { unit: "\u5355\u5143\u6D4B\u8BD5", stub: "\u6869", local: "\u672C\u5730\u771F\u5B9E", production: "\u7EBF\u4E0A" };
var weaker = (a, b) => ENVIRONMENTS.indexOf(a) < ENVIRONMENTS.indexOf(b);
var isAccepted = (v) => {
  if (typeof v !== "object" || v === null) return false;
  const a = v;
  return ["line", "evidence", "at"].every((k) => typeof a[k] === "string") && typeof a["turn"] === "number" && (a["environment"] === void 0 || ENVIRONMENTS.some((e) => e === a["environment"])) && (a["seen"] === void 0 || isSeenRun(a["seen"]));
};
function mergeAccepted(a, b) {
  const by = /* @__PURE__ */ new Map();
  for (const x of [...a ?? [], ...b ?? []]) {
    const was = by.get(x.line);
    if (was === void 0 || was.at <= x.at) by.set(x.line, x);
  }
  return [...by.values()];
}
function mergeAnswered(a, b) {
  const by = /* @__PURE__ */ new Map();
  for (const x of [...a ?? [], ...b ?? []]) {
    const key = `${x.step}
${x.item}`;
    const was = by.get(key);
    if (was === void 0 || was.at <= x.at) by.set(key, x);
  }
  return [...by.values()];
}
var isSeenRun = (v) => {
  if (typeof v !== "object" || v === null) return false;
  const r = v;
  return typeof r["command"] === "string" && typeof r["exit"] === "number" && typeof r["at"] === "string";
};
var isMetStep = (v) => {
  if (typeof v !== "object" || v === null) return false;
  const m = v;
  const text = (k) => m[k] === void 0 || typeof m[k] === "string";
  return typeof m["step"] === "string" && typeof m["at"] === "string" && typeof m["turn"] === "number" && text("said") && (m["pressed"] === void 0 || typeof m["pressed"] === "boolean") && (m["heard"] === void 0 || typeof m["heard"] === "boolean") && text("evidence") && (m["seen"] === void 0 || isSeenRun(m["seen"]));
};
var safe = (s) => s.replace(/[^A-Za-z0-9._-]+/g, "-");
var HOST_NAMES = {
  "claude-code": "Claude",
  codex: "Codex",
  antigravity: "Antigravity",
  cursor: "Cursor",
  qwen: "Qwen",
  opencode: "OpenCode",
  devin: "Devin",
  trae: "TRAE",
  kiro: "Kiro",
  gemini: "Gemini",
  dsh: "DeepSeek",
  pi: "pi"
};
function hostName(host) {
  return Object.prototype.hasOwnProperty.call(HOST_NAMES, host) ? HOST_NAMES[host] : host;
}
function logName(host, id) {
  return `${safe(host)}-${safe(id)}.geml`;
}
function legacyLogName(host, id) {
  return `${safe(host)}-${safe(id)}.jsonl`;
}
function isLogName(name, names) {
  if (name.endsWith(".geml")) return true;
  return name.endsWith(".jsonl") && !names.includes(`${name.slice(0, -".jsonl".length)}.geml`);
}
var EVENTS_OPEN = "=== data {#events format=jsonl}";
function isEvent(v) {
  if (typeof v !== "object" || v === null) return false;
  const e = v;
  if (typeof e["at"] !== "string") return false;
  switch (e["t"]) {
    case "session":
      return typeof e["id"] === "string" && typeof e["host"] === "string";
    case "prompt":
    case "answer":
      return typeof e["turn"] === "number" && typeof e["text"] === "string";
    case "decision":
      return typeof e["turn"] === "number" && typeof e["text"] === "string" && (e["by"] === void 0 || e["by"] === "person" || e["by"] === "model") && (e["said"] === void 0 || typeof e["said"] === "string") && (e["pressed"] === void 0 || typeof e["pressed"] === "boolean") && (e["item"] === void 0 || typeof e["item"] === "string");
    case "file":
      return typeof e["turn"] === "number" && typeof e["path"] === "string";
    case "commit":
      return typeof e["turn"] === "number" && typeof e["sha"] === "string" && typeof e["subject"] === "string";
    case "ask":
      return typeof e["turn"] === "number" && typeof e["question"] === "string" && Array.isArray(e["options"]) && e["options"].every((o) => typeof o === "string") && (e["recommended"] === void 0 || typeof e["recommended"] === "string") && (e["item"] === void 0 || typeof e["item"] === "string");
    case "item":
      return typeof e["turn"] === "number" && ["id", "flow", "title", "state", "needs", "goal"].every((k) => typeof e[k] === "string") && (e["status"] === "open" || e["status"] === "held" || e["status"] === "done" || e["status"] === "dropped") && (e["met"] === void 0 || Array.isArray(e["met"]) && e["met"].every(isMetStep)) && (e["next"] === void 0 || typeof e["next"] === "string") && (e["parent"] === void 0 || typeof e["parent"] === "string") && (e["finding"] === void 0 || typeof e["finding"] === "string") && (e["unreviewed"] === void 0 || typeof e["unreviewed"] === "boolean") && (e["answered"] === void 0 || Array.isArray(e["answered"]) && e["answered"].every(isAnswered)) && (e["accepted"] === void 0 || Array.isArray(e["accepted"]) && e["accepted"].every(isAccepted)) && (e["owes"] === void 0 || Array.isArray(e["owes"]) && e["owes"].every((x) => typeof x === "string"));
    case "findings":
      return typeof e["turn"] === "number" && typeof e["item"] === "string" && Array.isArray(e["findings"]) && e["findings"].every(isFinding) && (e["size"] === void 0 || e["size"] === "small" || e["size"] === "medium" || e["size"] === "large");
    case "triage":
      return typeof e["turn"] === "number" && typeof e["item"] === "string" && typeof e["critique"] === "string" && Array.isArray(e["picks"]) && e["picks"].every(isPick);
    case "spend":
      return typeof e["turn"] === "number" && typeof e["item"] === "string" && typeof e["agent"] === "string" && typeof e["tokens"] === "number" && Number.isFinite(e["tokens"]);
    default:
      return false;
  }
}
function parseLog(text) {
  const out = [];
  let lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => l.trim() === EVENTS_OPEN);
  if (open >= 0) {
    const close = lines.findIndex((l, i) => i > open && l.trim() === "===");
    lines = lines.slice(open + 1, close < 0 ? void 0 : close);
  }
  for (const line of lines) {
    if (line.trim() === "") continue;
    try {
      const v = JSON.parse(line);
      if (isEvent(v)) out.push(v);
    } catch {
    }
  }
  return out;
}
function formatLog(events) {
  return `${EVENTS_OPEN}
${events.map((e) => `${JSON.stringify(e)}
`).join("")}===
`;
}
function appendEvents(text, events) {
  return formatLog([...parseLog(text), ...events]);
}
function nextTurn(events) {
  return events.reduce((n, e) => "turn" in e && e.turn >= n ? e.turn + 1 : n, 1);
}
function currentTurn(events) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.t === "prompt") return e.turn;
  }
  return 0;
}
function summarize(events) {
  const head = events.find((e) => e.t === "session");
  if (head === void 0) return void 0;
  const s = {
    id: head.id,
    host: head.host,
    ...head.branch !== void 0 ? { branch: head.branch } : {},
    ...head.checkout !== void 0 ? { checkout: head.checkout } : {},
    ...head.backfilled === true ? { backfilled: true } : {},
    ...head.scheduled !== void 0 ? { scheduled: head.scheduled } : {},
    started: head.at,
    last: head.at,
    turns: [],
    decisions: [],
    files: [],
    commits: []
  };
  const turn = (n, at) => {
    let found = s.turns.find((x) => x.turn === n);
    if (found === void 0) {
      found = { turn: n, at, prompt: "", decisions: [] };
      s.turns.push(found);
    }
    return found;
  };
  const unsaid = /* @__PURE__ */ new Set();
  for (const e of events) {
    if (e.at > s.last) s.last = e.at;
    switch (e.t) {
      case "session":
        break;
      case "prompt": {
        delete s.asks;
        const tn = turn(e.turn, e.at);
        tn.prompt = e.text;
        if (e.uuid !== void 0) tn.uuid = e.uuid;
        if (e.backfilled === true) tn.backfilled = true;
        if (e.kind !== void 0) tn.kind = e.kind;
        break;
      }
      case "answer":
        turn(e.turn, e.at).answer = e.text;
        break;
      case "decision": {
        turn(e.turn, e.at).decisions.push(e.text);
        s.decisions.push({ turn: e.turn, at: e.at, text: e.text, by: e.by ?? "model", ...e.said !== void 0 ? { said: e.said } : {}, ...e.pressed === true ? { pressed: true } : {}, ...e.item !== void 0 ? { item: e.item } : {} });
        if (e.by === void 0) unsaid.add(s.decisions.length - 1);
        break;
      }
      case "file":
        if (!s.files.some((f) => f.path === e.path)) s.files.push({ path: e.path, at: e.at, ...e.branch !== void 0 ? { branch: e.branch } : {} });
        break;
      case "commit":
        if (!s.commits.some((c) => c.sha === e.sha)) s.commits.push({ sha: e.sha, subject: e.subject, at: e.at, ...e.branch !== void 0 ? { branch: e.branch } : {} });
        break;
      case "ask":
        s.asks = [...(s.asks ?? []).filter((q) => q.question !== e.question), e];
        break;
      case "item": {
        const before = (s.items ?? []).find((x) => x.id === e.id);
        const answered = mergeAnswered(before?.answered, e.answered), accepted = mergeAccepted(before?.accepted, e.accepted);
        const owes = e.owes ?? before?.owes;
        const parent = e.parent ?? before?.parent, finding = e.parent !== void 0 ? e.finding : e.finding ?? before?.finding;
        s.items = [...(s.items ?? []).filter((x) => x.id !== e.id), { ...e, ...answered.length > 0 ? { answered } : {}, ...accepted.length > 0 ? { accepted } : {}, ...owes !== void 0 ? { owes } : {}, ...parent !== void 0 ? { parent } : {}, ...finding !== void 0 ? { finding } : {} }];
        const tn = turn(e.turn, e.at);
        const move = { id: e.id, title: e.title, flow: e.flow, state: e.state, met: (e.met ?? []).filter((m) => m.turn === e.turn), status: e.status, at: e.at };
        tn.moved = [...(tn.moved ?? []).filter((x) => x.id !== e.id), move];
        break;
      }
      case "findings":
        s.findings = [...(s.findings ?? []).filter((x) => x.item !== e.item), e];
        break;
      case "triage":
        s.triages = [...s.triages ?? [], e];
        break;
      case "spend":
        s.spends = [...s.spends ?? [], e];
        break;
    }
  }
  if (unsaid.size > 0) {
    const prompts = new Set(personPrompts(events).map((p) => p.trim()));
    for (const n of unsaid) {
      const d = s.decisions[n];
      if (prompts.has(d.text.trim())) {
        d.by = "person";
        d.pressed = true;
      }
    }
  }
  for (const d of s.decisions) {
    if (d.by !== "person") continue;
    const tn = turn(d.turn, d.at);
    tn.byPerson = [...tn.byPerson ?? [], d.text];
  }
  s.turns.sort((a, b) => a.turn - b.turn);
  return s;
}
function personPrompts(events) {
  return events.flatMap((e) => e.t === "prompt" && e.kind === void 0 ? [e.text] : []);
}
var loose = (s) => s.normalize("NFKC").replace(/[「」『』“”‘’"'`]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
function saidByPerson(said, prompts) {
  const words = loose(said);
  return words !== "" && prompts.some((p) => loose(p).includes(words));
}
function noteEvents(note, turn, at) {
  return note.decided.map((d) => ({ t: "decision", turn, at, text: d.text, by: d.by, ...d.said !== void 0 ? { said: d.said } : {}, ...note.item !== void 0 ? { item: note.item } : {} }));
}
function readNote(args, prompts) {
  const a = typeof args === "object" && args !== null && !Array.isArray(args) ? args : {};
  const item = typeof a["item"] === "string" ? a["item"].trim().replace(/^#/, "") : "";
  const out = { decided: [], status: [], unfound: [], ...item !== "" ? { item } : {} };
  const take = (text, by, said) => {
    if (isStatusLine(text)) {
      out.status.push(text);
      return;
    }
    out.decided.push({ text, by, ...said !== void 0 ? { said } : {} });
  };
  for (const x of Array.isArray(a["decisions"]) ? a["decisions"] : []) {
    if (typeof x === "string" && x.trim() !== "") take(x.trim(), "model");
  }
  for (const x of Array.isArray(a["theirs"]) ? a["theirs"] : []) {
    if (typeof x !== "object" || x === null) continue;
    const r = x;
    const text = typeof r["text"] === "string" ? r["text"].trim() : "";
    const said = typeof r["said"] === "string" ? r["said"].trim() : "";
    if (text === "") continue;
    if (said !== "" && saidByPerson(said, prompts)) take(text, "person", said);
    else {
      const before = out.decided.length;
      take(text, "model");
      if (out.decided.length > before) out.unfound.push(text);
    }
  }
  return out;
}
function noteReply(r) {
  const leftOut = r.status.length === 0 ? "" : ` ${r.status.length} left out as status, which git, the board and the journal hold: ${r.status.map((x) => `"${x.slice(0, 60)}"`).join(", ")}.`;
  const n = r.decided.length;
  if (n === 0) return `Nothing recorded:${leftOut} \`decisions\` is a list of short sentences, \`theirs\` the person's choices, each with their own words in \`said\`.`;
  const unfound = r.unfound.length === 0 ? "" : ` ${r.unfound.length} recorded as yours, not the person's: their words were not found in a prompt they gave in this session (${r.unfound.map((x) => `"${x.slice(0, 60)}"`).join(", ")}).`;
  return `Recorded ${n} decision${n === 1 ? "" : "s"}; the project's other sessions will see ${n === 1 ? "it" : "them"}.${unfound}${leftOut}`;
}
var SAME_PROMPT_MS = 3e4;
function withEarlierTurns(events, earlier) {
  const prompts = events.filter((e) => e.t === "prompt");
  const there = (p) => prompts.some((x) => x.text === p.text && Math.abs(Date.parse(x.at) - Date.parse(p.at)) < SAME_PROMPT_MS);
  const renumbered = /* @__PURE__ */ new Map();
  for (const e of earlier) if (e.t === "prompt" && !there(e)) renumbered.set(e.turn, renumbered.size + 1);
  const k = renumbered.size;
  if (k === 0) return [...events];
  const kept = earlier.flatMap((e) => "turn" in e && renumbered.has(e.turn) ? [{ ...e, turn: renumbered.get(e.turn) }] : []);
  const shifted = events.map((e) => "turn" in e ? { ...e, turn: e.turn + k } : e);
  const head = shifted.findIndex((e) => e.t === "session");
  return head < 0 ? [...kept, ...shifted] : [...shifted.slice(0, head + 1), ...kept, ...shifted.slice(head + 1)];
}
function decisionsSince(sessions, ownId, since, limit = 12) {
  const out = [];
  for (const s of sessions) {
    if (s.id === ownId) continue;
    for (const d of s.decisions) {
      if (since !== null && d.at <= since) continue;
      out.push({
        text: d.text,
        at: d.at,
        session: s.id,
        host: s.host,
        ...s.branch !== void 0 ? { branch: s.branch } : {},
        by: d.by === "person" ? "person" : "model",
        ...d.said !== void 0 ? { said: d.said } : {},
        ...d.pressed === true ? { pressed: true } : {}
      });
    }
  }
  out.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  return out.slice(-limit);
}
var NOTE_TOOL = {
  name: "note",
  description: "Record this turn's decisions in the project's shared session record, so the project's other sessions (on other branches, worktrees and tools) know them. A decision is a choice that changes what comes next, or a finding the other sessions would otherwise discover again. A choice the person made goes in `theirs`, with their own words for it in `said` as they gave them in a prompt of this session: it is recorded as the person's only when those words are found there, and as yours otherwise. Your own conclusions, findings and the choices you made for them go in `decisions`. Never status (what was pushed, synced, committed, merged, built, or what a version does), progress or plans: git, the board and the journal hold those. Call it once before the turn ends, each decision a short sentence that stands on its own.",
  inputSchema: {
    type: "object",
    properties: {
      decisions: { type: "array", items: { type: "string" }, description: "Your own conclusions, findings and the choices you made for the person, one short sentence each." },
      theirs: {
        type: "array",
        items: {
          type: "object",
          properties: {
            text: { type: "string", description: "The choice, one short sentence." },
            said: { type: "string", description: "The person's own words for it, as they gave them in a prompt of this session." }
          },
          required: ["text", "said"],
          additionalProperties: false
        },
        description: "The choices the person made, each with their own words."
      },
      item: { type: "string", description: "The work item these decisions were made on, by its id (listed beside the person's prompt); leave it out when they are about none. An item's brief is put together from the decisions that name it." }
    },
    additionalProperties: false
  }
};
var SESSIONS_PROMPT = "Gemworks: this project is worked on in several sessions at once, on other branches, worktrees and tools. When a turn reaches a decision the other sessions should know \u2014 a choice the person made that changes what comes next, or a finding they would otherwise discover again \u2014 record it with the gemworks `note` tool before the turn ends, one short sentence each: the person's choices with their own words, yours and your findings apart; never status (pushed, synced, committed, what a version does) or plans. Decisions the other sessions recorded arrive beside the person's prompts, marked [gemworks]: the person's own apart from the ones only a model recorded, which are for reference and not the person's word.";
function isStatusLine(text) {
  const s = text.trim();
  return /^(gemworks\s+)?v?\d+\.\d+\.\d+\b/i.test(s) || /^(pushed|synced|committed|merged|released|deployed|rebuilt|fast-forwarded|reinstalled)\b/i.test(s) || /\b(is|are|was|were|been|now)\s+(pushed|synced|committed|merged|released|deployed|rebuilt|on origin|verified running)\b/i.test(s) || /已(推送|同步|提交|合并|发布|部署)(到|至|了|，|。|；|$)/.test(s) || /\b\d+\s*(tests?|pass(ed)?)\b.*\b(pass(ed)?|fail(ed)?)\b|\b(suite|tests?)\b[^.]*\b\d+\s*pass\b/i.test(s) || /\b(from|since|with)\s+(gemworks\s+)?v?\d+\.\d+\.\d+\b|\bv?\d+\.\d+\.\d+'s\b|\b(has run|have run|loads?|runs?|ran)\s+(gemworks\s+)?v?\d+\.\d+\.\d+\b/i.test(s) || /^(plan\b|计划[:：])/i.test(s);
}
function isDeferral(label) {
  return /^(暂不|先不|稍后|以后|回头|不急|改天|later|not now|skip|defer)/i.test(label.trim());
}
function decisionsContext(decisions, label) {
  const theirs = decisions.filter((d) => d.by === "person");
  const models = decisions.filter((d) => d.by !== "person");
  const how = (d) => d.pressed === true ? "\u7528\u6237\u6309\u7684 \xB7 " : d.said !== void 0 ? `\u7528\u6237\u8BF4\u300C${[...d.said].length > 24 ? `${[...d.said].slice(0, 24).join("")}\u2026` : d.said}\u300D\xB7 ` : "";
  return [
    ...theirs.length > 0 ? ["[gemworks] \u672C\u9879\u76EE\u5176\u4ED6\u4F1A\u8BDD\u91CC\u7528\u6237\u5B9A\u7684\uFF1A", ...theirs.map((d) => `- ${d.text}\uFF08${how(d)}${label(d)}\uFF09`)] : [],
    ...models.length > 0 ? ["[gemworks] \u672C\u9879\u76EE\u5176\u4ED6\u4F1A\u8BDD\u7684\u6A21\u578B\u8BB0\u4E0B\u7684\uFF0C\u7528\u6237\u6CA1\u8BF4\u8FC7\uFF0C\u53EA\u4F5C\u53C2\u8003\uFF1A", ...models.map((d) => `- ${d.text}\uFF08${label(d)}\uFF09`)] : []
  ].join("\n");
}

// src/core/work.ts
var COACH_FLOWS = ["design", "feature", "bugfix", "optimize", "incident", "review", "research", "refactor", "docs", "analysis"];
function backgroundOwed(item, flow, step) {
  if (step.since === void 0) return true;
  const before = flow.states.slice(0, flow.states.indexOf(step)).filter((s) => !s.final && s.background !== true).at(-1);
  const m = before !== void 0 ? item.met.find((x) => x.step === before.id) : void 0;
  return m === void 0 || m.at >= step.since;
}
function stepOwed(item, flow, step) {
  if (step.background === true) return backgroundOwed(item, flow, step);
  const since = step.since;
  if (since === void 0 || (item.owes ?? []).includes(step.id)) return true;
  const work = flow.states.filter((s) => !s.final && s.background !== true);
  const at = work.findIndex((s) => s.id === step.id);
  const past = work.filter((_, i) => i === at - 1 || i > at);
  return !past.some((s) => item.met.some((m) => m.step === s.id && m.at < since));
}
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var str = (v) => typeof v === "string" ? v : "";
var JUDGES = ["fact", "you", "model"];
var pair = (v) => Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && typeof v[1] === "string" && v[0] !== "" && v[1] !== "" ? [v[0], v[1]] : null;
var listed = (v) => {
  if (!isObject(v)) return void 0;
  const items = Object.entries(v).flatMap(([id, title]) => typeof title === "string" && title.trim() !== "" && id.trim() !== "" ? [{ id, title: title.trim() }] : []);
  return items.length > 0 ? items : void 0;
};
function readCoachFlow(name, text, reference) {
  const lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => /^===\s*diagram\b/.test(l.trim()) && l.includes("format=geml-statechart"));
  if (open < 0) return void 0;
  const close = lines.findIndex((l, i) => i > open && l.trim() === "===");
  let v;
  try {
    v = JSON.parse(lines.slice(open + 1, close < 0 ? void 0 : close).join("\n"));
  } catch {
    return void 0;
  }
  if (!isObject(v) || !isObject(v["states"])) return void 0;
  const states = Object.entries(v["states"]).flatMap(([id, s]) => {
    if (!isObject(s)) return [];
    const ref = reference?.states.find((r) => r.id === id);
    const judge = JUDGES.find((j) => j === s["judge"]) ?? ref?.judge ?? "model";
    const expires = s["expires"] === true || s["expires"] === void 0 && ref?.expires === true;
    const background = s["background"] === true || s["background"] === void 0 && ref?.background === true;
    const since = /^\d{4}-\d{2}-\d{2}$/.test(str(s["since"])) ? str(s["since"]) : s["since"] === void 0 ? ref?.since : void 0;
    const checklist = s["checklist"] === void 0 ? ref?.checklist : listed(s["checklist"]);
    const environment = s["environment"] === void 0 ? ref?.environment : ENVIRONMENTS.find((e) => e === s["environment"]);
    return [{ id, title: str(s["title"]) || id, need: str(s["description"]), final: s["final"] === true, judge, prevents: str(s["prevents"]) || ref?.prevents || "", answers: pair(s["answers"]) ?? ref?.answers ?? null, ...expires ? { expires: true } : {}, ...background ? { background: true } : {}, ...since !== void 0 ? { since } : {}, ...checklist !== void 0 ? { checklist } : {}, ...environment !== void 0 ? { environment } : {} }];
  });
  if (states.length === 0) return void 0;
  const at = (id) => states.findIndex((s) => s.id === id);
  const edges = (Array.isArray(v["transitions"]) ? v["transitions"] : []).flatMap((x) => {
    if (!isObject(x) || at(str(x["from"])) < 0 || at(str(x["to"])) < 0) return [];
    const from = str(x["from"]);
    const to = str(x["to"]);
    return [{ from, to, label: str(x["label"]) || str(x["guard"]), back: at(to) !== at(from) + 1 }];
  });
  const title = text.match(/^title\s*=\s*"([^"]*)"/m)?.[1] ?? lines[open]?.match(/caption="([^"]*)"/)?.[1] ?? name;
  const diff = reference !== void 0 ? { added: states.filter((s) => !s.final && !reference.states.some((r) => r.id === s.id)).map((s) => s.title), removed: reference.states.filter((r) => !r.final && !states.some((s) => s.id === r.id)).map((r) => r.title) } : void 0;
  const shipped = reference?.states.filter((r) => !r.final) ?? [];
  const has = (id) => states.some((s) => s.id === id && !s.final);
  const missing = shipped.flatMap((r, i) => {
    if (states.some((s) => s.id === r.id)) return [];
    const after = shipped.slice(0, i).reverse().find((x) => has(x.id))?.id ?? states.find((s) => !s.final)?.id;
    return after === void 0 ? [] : [{ id: r.id, title: r.title, need: r.need, judge: r.judge, prevents: r.prevents, after }];
  });
  return { name, title, states, edges, ...diff !== void 0 ? { diff } : {}, ...missing.length > 0 ? { missing } : {} };
}
function metOf(e, flow) {
  if (e.met !== void 0) return e.met;
  if (flow === void 0) return [];
  const at = flow.states.findIndex((s) => s.id === e.state);
  if (at < 0) return [];
  const done = flow.states[at].final;
  return flow.states.filter((s, i) => !s.final && (done || i < at)).map((s) => ({ step: s.id, at: e.at, turn: e.turn }));
}
function itemProgress(item, flow, running) {
  const met = new Set(item.met.map((m) => m.step));
  const exempt = new Set(flow.states.filter((s) => s.since !== void 0 && s.background !== true && !s.final && !met.has(s.id) && !stepOwed(item, flow, s)).map((s) => s.id));
  return progressOf(flow.states, met, running, exempt, item.holds);
}
function partsOf(items, id) {
  return items.filter((i) => i.parent === id && i.status !== "dropped");
}
function ownItems(items) {
  const ids = new Set(items.map((i) => i.id));
  return items.filter((i) => i.parent === void 0 || !ids.has(i.parent));
}
function reworkStep(flow) {
  const critique = flow.states.findIndex((s) => s.background === true && !s.final);
  const after = critique >= 0 ? flow.states.slice(critique + 1).find((s) => s.background !== true) : void 0;
  const back = after !== void 0 ? flow.edges.find((e) => e.from === after.id && e.back) : void 0;
  return back !== void 0 ? flow.states.find((s) => s.id === back.to) : void 0;
}
function sentBack(met, flow) {
  const to = reworkStep(flow);
  if (to === void 0) return [...met];
  const order = flow.states.map((s) => s.id);
  const from = order.indexOf(to.id);
  return met.filter((m) => order.indexOf(m.step) < from || flow.states.find((s) => s.id === m.step)?.background === true);
}
function checklistsOf(item, flow) {
  return flow.states.flatMap((s) => s.final || s.checklist === void 0 ? [] : [{
    step: s,
    rows: s.checklist.map((c) => {
      const a = (item.answered ?? []).find((x) => x.step === s.id && x.item === c.id);
      return { id: c.id, title: c.title, ...a !== void 0 ? { answered: a } : {} };
    })
  }]);
}
var DEFAULT_ENVIRONMENT = "local";
var ACCEPTANCE_ITEM = "acceptance";
var acceptanceStep = (flow) => flow.states.find((s) => !s.final && s.judge === "fact" && s.background !== true);
function acceptanceOf(item, flow) {
  const step = acceptanceStep(flow);
  const threshold = step?.environment ?? DEFAULT_ENVIRONMENT;
  const rows = (item.accepted ?? []).map((a) => ({ ...a, state: a.evidence === "" ? "none" : a.environment === void 0 || weaker(a.environment, threshold) ? "weak" : "ok" }));
  return { step, threshold, rows, expected: (item.answered ?? []).some((a) => a.item === ACCEPTANCE_ITEM) };
}
function unanswered(item, step) {
  return (step.checklist ?? []).filter((c) => !(item.answered ?? []).some((x) => x.step === step.id && x.item === c.id));
}
var finalOf = (flow) => (flow.states.find((s) => s.final) ?? flow.states.at(-1)).id;
function workItemsOf(sessions, flows = []) {
  const by = /* @__PURE__ */ new Map();
  for (const s of sessions) {
    for (const e of s.items ?? []) {
      const was = by.get(e.id);
      if (was !== void 0 && was.at >= e.at) {
        if (was.parent === void 0 && e.parent !== void 0) by.set(e.id, { ...by.get(e.id), parent: e.parent, ...e.finding !== void 0 ? { finding: e.finding } : {} });
        if (was.unreviewed === void 0 && e.unreviewed === true) by.set(e.id, { ...by.get(e.id), unreviewed: true });
        if (e.answered !== void 0) by.set(e.id, { ...by.get(e.id), answered: mergeAnswered(e.answered, by.get(e.id).answered) });
        if (e.accepted !== void 0) by.set(e.id, { ...by.get(e.id), accepted: mergeAccepted(e.accepted, by.get(e.id).accepted) });
        if (was.owes === void 0 && e.owes !== void 0) by.set(e.id, { ...by.get(e.id), owes: e.owes });
        continue;
      }
      const met = metOf(e, flows.find((f) => f.name === e.flow));
      const parent = e.parent ?? was?.parent, finding = e.finding ?? was?.finding, unreviewed = e.unreviewed === true || was?.unreviewed === true;
      const answered = mergeAnswered(was?.answered, e.answered), accepted = mergeAccepted(was?.accepted, e.accepted), owes = e.owes ?? was?.owes;
      by.set(e.id, { id: e.id, flow: e.flow, title: e.title, state: e.state, needs: e.needs, goal: e.goal, status: e.status, at: e.at, session: s.id, met, next: e.next ?? "", ...parent !== void 0 ? { parent } : {}, ...finding !== void 0 ? { finding } : {}, ...unreviewed ? { unreviewed: true } : {}, ...answered.length > 0 ? { answered } : {}, ...accepted.length > 0 ? { accepted } : {}, ...owes !== void 0 ? { owes } : {} });
    }
  }
  const fixing = new Set([...by.values()].filter((i) => i.status === "open" && i.parent !== void 0).map((i) => i.parent));
  for (const i of by.values()) {
    const rework = flows.find((f) => f.name === i.flow);
    const to = rework !== void 0 ? reworkStep(rework) : void 0;
    if (!fixing.has(i.id) || i.status !== "open" && i.status !== "held" || rework === void 0 || to === void 0) continue;
    const held = { ...i, holds: to.id };
    by.set(i.id, { ...held, state: itemProgress(held, rework).here ?? i.state });
  }
  return [...by.values()].sort((a, b) => a.at < b.at ? 1 : a.at > b.at ? -1 : 0);
}
var WORK_TOOL = {
  name: "work",
  description: "Report, before the turn ends, the work items this turn was about, so the board shows the person where each stands: each a thing the person wants done (a new design, a new feature, a bugfix, an optimization), the flow that fits it, every step whose leave requirement is met now (where it stands follows from them, so steps may be skipped), what it still needs, what you will do next, and what it should be at the end. Update an item on the way by its id (listed beside the person's prompt); report a new one without an id. One turn may be about several items; a turn about none reports nothing.",
  inputSchema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "An item already on the way, by its id; leave it out for a new one." },
            title: { type: "string", description: "What the item is, in a few words of the person's language." },
            flow: { type: "string", description: "The flow it belongs to, by its name: design \u65B0\u8BBE\u8BA1, feature \u65B0\u529F\u80FD, bugfix, optimize \u4F18\u5316, incident \u7EBF\u4E0A\u4E8B\u6545, review \u4EE3\u7801\u5BA1\u67E5, research \u8C03\u7814\u9009\u578B, refactor \u91CD\u6784, docs \u6587\u6863, analysis \u6570\u636E\u5206\u6790, or one the project added (the flows are listed once)." },
            met: { type: "array", items: { type: "string" }, description: "Every step whose leave requirement is met now, by the id or title the flow lists; a way back is the same list with the later steps left out. Leave it out on an update to keep what was met." },
            said: { type: "string", description: "The person's own words, this turn, that meet a step they judge (marked you), e.g. \u300C\u597D\u4E86\u300D. Needed when met newly names such a step; without their words leave the step for their press." },
            answered: {
              type: "array",
              description: "The things of a step's checklist (listed with the flows as [id title, \u2026]) answered this turn, one entry each: record an answer as soon as the person gives it, whether or not the step is met yet. An item answered again takes the new answer; one left out keeps what it had.",
              items: {
                type: "object",
                properties: {
                  step: { type: "string", description: "The step whose checklist it is, by id or title; may be left out when only one step of the flow asks this item." },
                  item: { type: "string", description: "The checklist item, by the id or title the flow lists." },
                  answer: { type: "string", description: "The answer, one or two sentences in the person's language, standing on its own." },
                  said: { type: "string", description: "The person's own words for it, as they gave them in a prompt of this session; leave it out when the answer is your own conclusion." }
                },
                required: ["item", "answer"],
                additionalProperties: false
              }
            },
            accepted: {
              type: "array",
              description: "The item's acceptance lines, one entry each: what has to hold for the work to be accepted, as settled with the person. Report a line as soon as it is known, with empty evidence until it is checked; a line reported again (the same words) takes the new evidence and environment.",
              items: {
                type: "object",
                properties: {
                  line: { type: "string", description: "The acceptance line, one short sentence in the person's language; the same words each time it is reported." },
                  evidence: { type: "string", description: "What proves this line: the check as it ran \u2014 the command in backticks and its result \u2014 or what was looked at. Empty while it is not checked." },
                  environment: { type: "string", enum: ["unit", "stub", "local", "production"], description: "Where the check really ran, the weakest that applies: unit (unit tests), stub (against stubs, mocks or fixtures, or read from code without running it), local (the real thing run locally), production (the live system). Needed with evidence." }
                },
                required: ["line"],
                additionalProperties: false
              }
            },
            evidence: { type: "string", description: "What proves a step marked (fact) that met newly names: the check as it ran \u2014 the command in backticks and its result (`npm test` exit 0), the CI run, the numbers measured. It goes on the item's sign-off sheet beside the run gemworks saw." },
            next: { type: "string", description: "What you will do next for it: one short sentence in the person's language, as it would follow \u300C\u4E0B\u4E00\u6B65\uFF1A\u300D on the board." },
            needs: { type: "string", description: "What it still needs to leave the step it stands at: one short phrase, in the person's language." },
            goal: { type: "string", description: "What it should be at the end: one short sentence, in the person's language." },
            status: { type: "string", enum: ["open", "done", "dropped"], description: "done once the person said it is, or for a part to fix (listed under its item), once it is fixed; dropped when given up; open to take up again one that was closed. Left out: a new item is open, one on record keeps how it stands." }
          },
          required: ["title", "flow"],
          additionalProperties: false
        }
      }
    },
    required: ["items"],
    additionalProperties: false
  }
};
var WORK_REMINDER = "Gemworks: this turn changed things but reported no work item. Before ending, call the gemworks `work` tool with the work items this turn was about (update one on the way by its id, report a new one without), then end the turn.";
function workPrompt(flows) {
  const asks = (s) => s.checklist !== void 0 ? ` [${s.checklist.map((c) => `${c.id} ${c.title}`).join(", ")}]` : "";
  const listed2 = flows.map((f) => `${f.name} ${f.title}: ${f.states.filter((s) => !s.final).map((s) => `${s.id} ${s.title} (${s.judge})${asks(s)}`).join(" \u2192 ")}`).join("; ");
  return `Gemworks: before a turn ends, report the work items it was about with the gemworks \`work\` tool: the flow each belongs to, every step whose leave requirement is met now (\`met\`), what it still needs, what you will do next, what it should be at the end; update one on the way by its id. A step marked (you) is the person's to judge: name it in \`met\` only with their own words in \`said\`, else leave it for their press. A step marked (fact) is met with what proves it in \`evidence\`: the command as it ran and its result. A step that lists a checklist in [brackets] asks each of those things to be answered before it is left: ask the person about them one at a time, and record each answer in \`answered\` when it is given, with their words in \`said\`. What has to hold for an item to be accepted is reported line by line in \`accepted\`, each line with its own evidence and the environment the check really ran in (unit, stub, local, production): say the weaker one when in doubt. The flows: ${listed2}.`;
}
function workContext(items, flows, limit = 8) {
  const going = new Set(items.filter((i) => i.status === "open").map((i) => i.id));
  const open = items.filter((i) => i.status === "open" && (i.parent === void 0 || !going.has(i.parent))).slice(0, limit);
  if (open.length === 0) return [];
  const where = (i) => {
    const flow = flows.find((f) => f.name === i.flow);
    const here = flow !== void 0 ? itemProgress(i, flow).here ?? i.state : i.state;
    const done = flow !== void 0 && i.holds !== void 0 ? sentBack(i.met, flow) : i.met;
    const met = done.length > 0 ? `met ${done.map((m) => m.step).join(", ")}; ` : "";
    const step = flow?.states.find((s) => s.id === here);
    const open2 = step !== void 0 ? unanswered(i, step) : [];
    const asks = open2.length > 0 ? `, checklist unanswered: ${open2.map((c) => `${c.id} ${c.title}`).join(", ")}` : "";
    const acc = flow !== void 0 ? acceptanceOf(i, flow) : void 0;
    const lines = (state) => acc !== void 0 && acc.step?.id === here ? acc.rows.filter((r) => r.state === state).map((r) => r.line) : [];
    const owed = [
      ...lines("none").length > 0 ? [`${lines("none").length} without evidence (${lines("none").join("; ")})`] : [],
      ...lines("weak").length > 0 ? [`${lines("weak").length} below ${acc?.threshold} (${lines("weak").join("; ")})`] : [],
      ...acc !== void 0 && acc.step?.id === here && acc.rows.length === 0 && acc.expected ? ["no lines reported"] : []
    ];
    const parts = items.filter((p) => p.parent === i.id && p.status === "open");
    const fix = parts.length > 0 ? `, parts to fix (report each with status done once fixed): ${parts.map((p) => `#${p.id} \xAB${p.title}\xBB`).join(", ")}` : "";
    return `${met}at ${here} ${step?.title ?? ""}`.trimEnd() + asks + (owed.length > 0 ? `, acceptance: ${owed.join(", ")}` : "") + fix;
  };
  return [`[gemworks] work items on the way: ${open.map((i) => `#${i.id} \xAB${i.title}\xBB (${i.flow}: ${where(i)}${i.needs !== "" ? `, needs ${i.needs}` : ""})`).join("; ")}`];
}
function workEvents(args, flows, items, at, turn, newId, runs = [], prompts) {
  const given = Array.isArray(args["items"]) ? args["items"] : [];
  const events = [];
  const errors = [];
  const closing = new Set(given.flatMap((x) => isObject(x) && (x["status"] === "done" || x["status"] === "dropped") ? [str(x["id"]).replace(/^#/, "")] : []));
  given.forEach((x, n) => {
    if (!isObject(x)) {
      errors.push(`item ${n + 1} is not an object`);
      return;
    }
    const flow = flows.find((f) => f.name === str(x["flow"]));
    if (flow === void 0) {
      errors.push(`item ${n + 1}: flow must be one of ${flows.map((f) => f.name).join(", ")}`);
      return;
    }
    const stepNamed = (name) => flow.states.find((s) => s.id === name) ?? flow.states.find((s) => s.title === name);
    const ids = flow.states.map((s) => s.id).join(", ");
    const id = str(x["id"]).replace(/^#/, "");
    const was = id !== "" ? items.find((i) => i.id === id) : void 0;
    if (id !== "" && was === void 0) {
      errors.push(`item ${n + 1}: no work item #${id} is on the way`);
      return;
    }
    let named;
    if (Array.isArray(x["met"])) {
      const unknown = x["met"].find((m) => stepNamed(str(m)) === void 0);
      if (unknown !== void 0) {
        errors.push(`item ${n + 1}: ${flow.name} has no step "${str(unknown)}" (${ids})`);
        return;
      }
      const steps = x["met"].map((m) => stepNamed(str(m)));
      named = steps.some((s) => s.final) ? flow.states.filter((s) => !s.final) : steps;
      named = named.filter((s) => s.background !== true);
    } else if (str(x["state"]) !== "") {
      const state = stepNamed(str(x["state"]));
      if (state === void 0) {
        errors.push(`item ${n + 1}: ${flow.name} has no state "${str(x["state"])}" (${ids})`);
        return;
      }
      const upTo = flow.states.indexOf(state);
      named = flow.states.filter((s, i) => !s.final && (state.final || i < upTo));
    }
    const title = str(x["title"]).trim() || was?.title || "";
    if (title === "") {
      errors.push(`item ${n + 1} has no title`);
      return;
    }
    const before = was?.met ?? [];
    const kept = before.filter((m) => stepNamed(m.step)?.background === true).map((m) => m.step);
    const metIds = [...new Set(named !== void 0 ? [...named.map((s) => s.id), ...kept] : before.map((m) => m.step))];
    const said = str(x["said"]).trim();
    const theirs = metIds.map(stepNamed).filter((s) => s !== void 0 && s.judge === "you" && !before.some((m) => m.step === s.id));
    if (theirs.length > 0 && said === "") {
      errors.push(`item ${n + 1}: ${theirs.map((s) => s.title).join("\u3001")} is the person's to meet: put what they said in \`said\`, or leave it for their press`);
      return;
    }
    const evidence = str(x["evidence"]).trim();
    const facts = metIds.filter((s) => stepNamed(s)?.judge === "fact" && !before.some((m) => m.step === s));
    const seen = evidence !== "" ? seenIn(evidence, runs) : void 0;
    const met = metIds.map((s) => before.find((m) => m.step === s) ?? {
      step: s,
      at,
      turn,
      ...theirs.some((t) => t.id === s) ? { said, ...prompts !== void 0 ? { heard: saidByPerson(said, prompts) } : {} } : {},
      ...facts.includes(s) && evidence !== "" ? { evidence, ...seen !== void 0 ? { seen } : {} } : {}
    });
    const rework = was !== void 0 ? reworkStep(flow) : void 0;
    if (was !== void 0 && rework !== void 0) {
      const order = flow.states.map((s) => s.id);
      const left = items.filter((p2) => p2.parent === was.id && p2.status === "open" && !closing.has(p2.id));
      const past = met.filter((m) => !before.some((b) => b.step === m.step) && order.indexOf(m.step) >= order.indexOf(rework.id) && stepNamed(m.step)?.background !== true);
      if (left.length > 0 && past.length > 0) {
        errors.push(`item ${n + 1}: #${was.id} has ${left.length} part(s) still to fix (${left.map((p2) => `#${p2.id} \xAB${p2.title}\xBB`).join(", ")}): report each with status done once it is fixed, then meet ${past.map((m) => stepNamed(m.step)?.title ?? m.step).join("\u3001")}`);
        return;
      }
    }
    const now = [];
    let wrong = "";
    for (const a of Array.isArray(x["answered"]) ? x["answered"] : []) {
      if (!isObject(a)) continue;
      const answer = str(a["answer"]).trim();
      const name = str(a["item"]).trim();
      if (answer === "" || name === "") continue;
      const asked = (s) => (s.checklist ?? []).find((c) => c.id === name) ?? (s.checklist ?? []).find((c) => c.title === name);
      const given2 = str(a["step"]).trim();
      const step = given2 !== "" ? stepNamed(given2) : flow.states.find((s) => asked(s) !== void 0);
      const item = step !== void 0 ? asked(step) : void 0;
      if (step === void 0 || item === void 0) {
        wrong = `item ${n + 1}: ${flow.name} has no checklist item "${name}"${given2 !== "" ? ` on step "${given2}"` : ""}`;
        break;
      }
      const theirWords = str(a["said"]).trim();
      now.push({ step: step.id, item: item.id, answer, at, turn, ...theirWords !== "" ? { said: theirWords, ...prompts !== void 0 ? { heard: saidByPerson(theirWords, prompts) } : {} } : {} });
    }
    if (wrong !== "") {
      errors.push(wrong);
      return;
    }
    const answered = mergeAnswered(was?.answered, now);
    const lines = [];
    for (const a of Array.isArray(x["accepted"]) ? x["accepted"] : []) {
      if (!isObject(a)) continue;
      const line = str(a["line"]).trim().replace(/\s+/g, " ");
      if (line === "") continue;
      const proof = str(a["evidence"]).trim();
      const environment = ENVIRONMENTS.find((e) => e === a["environment"]);
      if (proof !== "" && environment === void 0) {
        wrong = `item ${n + 1}: the evidence of "${line}" needs its environment: ${ENVIRONMENTS.join(", ")}`;
        break;
      }
      const ran = proof !== "" ? seenIn(proof, runs) : void 0;
      lines.push({ line, evidence: proof, at, turn, ...proof !== "" && environment !== void 0 ? { environment } : {}, ...ran !== void 0 ? { seen: ran } : {} });
    }
    if (wrong !== "") {
      errors.push(wrong);
      return;
    }
    const accepted = mergeAccepted(was?.accepted, lines);
    const owes = was?.flow === flow.name ? was.owes : void 0;
    const p = itemProgress({ met, ...owes !== void 0 ? { owes } : {} }, flow);
    const status = p.whose === "done" ? "done" : x["status"] === "done" || x["status"] === "dropped" ? x["status"] : was?.status === "held" ? "held" : x["status"] !== "open" && (was?.status === "done" || was?.status === "dropped") ? was.status : "open";
    const next = typeof x["next"] === "string" ? x["next"].trim() : was?.next ?? "";
    events.push({
      t: "item",
      turn,
      at,
      id: was?.id ?? newId(n),
      flow: flow.name,
      title,
      state: p.here ?? finalOf(flow),
      needs: typeof x["needs"] === "string" ? x["needs"].trim() : was?.needs ?? "",
      goal: typeof x["goal"] === "string" ? x["goal"].trim() : was?.goal ?? "",
      status,
      met,
      ...next !== "" ? { next } : {},
      ...was?.unreviewed === true && was.flow === flow.name ? { unreviewed: true } : {},
      ...answered.length > 0 ? { answered } : {},
      ...accepted.length > 0 ? { accepted } : {},
      ...owes !== void 0 ? { owes } : {}
    });
  });
  return { events, errors };
}
function seenIn(evidence, runs) {
  const quoted = [...evidence.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter((q) => q !== "");
  const named = (r) => {
    const command = r.command.trim();
    return command !== "" && (evidence.includes(command) || quoted.some((q) => command.includes(q)));
  };
  return [...runs].reverse().find(named);
}
function waysBack(flow, step) {
  const order = flow.states.map((s) => s.id);
  const at = order.indexOf(step);
  const ways = flow.edges.filter((e, k, all) => e.from === step && e.back && order.indexOf(e.to) >= 0 && order.indexOf(e.to) < at && all.findIndex((x) => x.from === step && x.to === e.to) === k);
  return ways.length >= 2 && ways.every((e) => e.label !== "") ? ways : [];
}
function pressEvent(item, flow, step, yes, at, turn, label, to) {
  const order = flow.states.map((s) => s.id);
  const back = (to !== void 0 ? flow.edges.find((e) => e.from === step && e.back && e.to === to) : void 0) ?? flow.edges.find((e) => e.from === step && e.back);
  const from = order.indexOf(back?.to ?? step);
  const met = yes ? [...item.met.filter((m) => m.step !== step), { step, at, turn, pressed: true, ...label !== void 0 && label !== "" ? { said: label } : {} }] : item.met.filter((m) => order.indexOf(m.step) < from);
  const sent = yes || back === void 0 ? [] : flow.states.filter((s, i) => i >= from && s.since !== void 0 && s.background !== true && !s.final && !stepOwed({ met, ...item.owes !== void 0 ? { owes: item.owes } : {} }, flow, s)).map((s) => s.id);
  const owes = sent.length > 0 ? [...item.owes ?? [], ...sent] : item.owes;
  const p = itemProgress({ met, ...owes !== void 0 ? { owes } : {} }, flow);
  return {
    t: "item",
    turn,
    at,
    id: item.id,
    flow: item.flow,
    title: item.title,
    state: p.here ?? finalOf(flow),
    needs: item.needs,
    goal: item.goal,
    status: p.whose === "done" ? "done" : item.status === "held" ? "held" : "open",
    met,
    ...item.next !== "" ? { next: item.next } : {},
    ...owes !== void 0 ? { owes } : {}
  };
}
function holdEvent(item, held, at, turn) {
  return { t: "item", turn, at, id: item.id, flow: item.flow, title: item.title, state: item.state, needs: item.needs, goal: item.goal, status: held ? "held" : "open", met: item.met, ...item.next !== "" ? { next: item.next } : {}, ...item.owes !== void 0 ? { owes: item.owes } : {} };
}
function closeEvent(item, status, at, turn) {
  return { ...holdEvent(item, false, at, turn), status, ...status !== "open" ? { next: "" } : {} };
}
function takeOutEvents(parts, flow, made, at, turn) {
  const first = flow.states.find((s) => !s.final && s.background !== true);
  if (first === void 0 || parts.length === 0) return [];
  return [
    { t: "item", turn, at, id: made.id, flow: flow.name, title: made.title, state: first.id, needs: "", goal: made.goal, status: "open", met: [] },
    ...parts.map((p) => ({ ...holdEvent(p, false, at, turn), parent: made.id, ...p.finding !== void 0 ? { finding: p.finding } : {} }))
  ];
}
function turnItem(items, session) {
  return ownItems(items).find((x) => x.status === "open" && x.session === session);
}
function ruleItem(items, session) {
  const last = ownItems(items).find((x) => x.session === session);
  return last?.status === "open" ? last : void 0;
}

export {
  progressOf,
  SESSIONS_DIR,
  SESSIONS_GITIGNORE,
  ENVIRONMENT_WORDS,
  hostName,
  logName,
  legacyLogName,
  isLogName,
  parseLog,
  formatLog,
  appendEvents,
  nextTurn,
  currentTurn,
  summarize,
  personPrompts,
  noteEvents,
  readNote,
  noteReply,
  SAME_PROMPT_MS,
  withEarlierTurns,
  decisionsSince,
  NOTE_TOOL,
  SESSIONS_PROMPT,
  isDeferral,
  decisionsContext,
  COACH_FLOWS,
  backgroundOwed,
  stepOwed,
  readCoachFlow,
  metOf,
  itemProgress,
  partsOf,
  ownItems,
  reworkStep,
  sentBack,
  checklistsOf,
  DEFAULT_ENVIRONMENT,
  ACCEPTANCE_ITEM,
  acceptanceStep,
  acceptanceOf,
  unanswered,
  workItemsOf,
  WORK_TOOL,
  WORK_REMINDER,
  workPrompt,
  workContext,
  workEvents,
  seenIn,
  waysBack,
  pressEvent,
  holdEvent,
  closeEvent,
  takeOutEvents,
  turnItem,
  ruleItem
};
