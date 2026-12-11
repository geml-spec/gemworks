// src/core/corrections.ts
var KINDS = ["task", "decide", "correct", "status", "nudge", "inform", "interrupt"];
var SUBS = ["verify", "show", "scope", "irreversible", "process", "visual", "domain", "judgment", "misread", "other"];
var WORKS = ["ui", "spec", "writing", "business", "other"];
var FIXED_SUBS = ["verify", "process", "scope", "visual", "show", "irreversible"];
var PERSON_SUBS = ["judgment", "domain", "misread"];
var EMPTY_LEDGER = { prompts: [], themes: [], dismissed: [], linked: "", claim: "" };
var CLAIM_MS = 5 * 6e4;
function claimThemes(l, session, now) {
  const at = l.claim.lastIndexOf("@");
  const holder = at > 0 ? l.claim.slice(0, at) : "";
  const when = at > 0 ? Date.parse(l.claim.slice(at + 1)) : NaN;
  if (holder !== "" && holder !== session && Date.parse(now) - when < CLAIM_MS) return { ledger: l, mine: false };
  return { ledger: { ...l, claim: `${session}@${now}` }, mine: true };
}
var TEXT_KEPT = 300;
var BARE_INTERRUPT = /^\[Request interrupted by user[^\]]*\]$/;
var NOT_TYPED = /^(<scheduled-task|<local-command|<command-name|<command-message|<command-args|<bash-|<task-notification|<agent-message|<cross-session-message|<side-sessions-event|<user-prompt-submit-hook|<artifact-content|Caveat: |This session is being continued|The summarized conversation|\[SYSTEM NOTIFICATION)/;
function typedWords(text) {
  const words = text.replace(/<system-reminder>[\s\S]*?(?:<\/system-reminder>|$)/g, "").trim();
  return words === "" || NOT_TYPED.test(words) ? void 0 : words;
}
var isTyped = (p) => p.kind !== "interrupt" && !BARE_INTERRUPT.test(p.text.trim());
var isCorrection = (p) => p.kind === "correct" && isTyped(p);
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var BY = ["model", "agent", "import"];
function isPrompt(v) {
  if (!isObj(v)) return false;
  const opt = (k) => v[k] === void 0 || typeof v[k] === "string";
  return ["id", "at", "session", "text"].every((k) => typeof v[k] === "string") && KINDS.includes(v["kind"]) && (v["sub"] === void 0 || SUBS.includes(v["sub"])) && (v["work"] === void 0 || WORKS.includes(v["work"])) && ["project", "flow", "step", "theme"].every(opt) && (v["checked"] === void 0 || typeof v["checked"] === "boolean") && (v["checks"] === void 0 || typeof v["checks"] === "object" && v["checks"] !== null && !Array.isArray(v["checks"]) && Object.values(v["checks"]).every((x) => typeof x === "boolean")) && BY.includes(v["by"]);
}
var isTheme = (v) => isObj(v) && ["id", "rule", "at"].every((k) => typeof v[k] === "string") && Array.isArray(v["practices"]) && v["practices"].every((x) => typeof x === "string");
var isDismissed = (v) => isObj(v) && typeof v["key"] === "string" && typeof v["n"] === "number" && typeof v["at"] === "string";
function block(lines, name, is) {
  const open = lines.findIndex((l) => l.trim() === `=== data {#${name} format=jsonl}`);
  if (open < 0) return [];
  const close = lines.findIndex((l, i) => i > open && l.trim() === "===");
  const out = [];
  for (const line of lines.slice(open + 1, close < 0 ? void 0 : close)) {
    if (line.trim() === "") continue;
    try {
      const v = JSON.parse(line);
      if (is(v)) out.push(v);
    } catch {
    }
  }
  return out;
}
function parseLedger(text) {
  const lines = text.split(/\r?\n/);
  const meta = (key) => new RegExp(`^${key}\\s*=\\s*"([^"]*)"\\s*$`, "m").exec(text)?.[1] ?? "";
  return { prompts: block(lines, "prompts", isPrompt), themes: block(lines, "themes", isTheme), dismissed: block(lines, "dismissed", isDismissed), linked: meta("linked"), claim: meta("claim") };
}
function ledgerText(l) {
  const data = (name, rows) => `=== data {#${name} format=jsonl}
${rows.map((r) => `${JSON.stringify(r)}
`).join("")}===
`;
  const quoted = (s) => s.replace(/["\r\n]/g, "");
  return `=== meta
title = "\u7EA0\u6B63"
linked = "${quoted(l.linked)}"
claim = "${quoted(l.claim)}"
===

${data("prompts", l.prompts)}
${data("themes", l.themes)}
${data("dismissed", l.dismissed)}`;
}
function promptId(session, at, taken) {
  const base = `${session.slice(0, 8)}@${at.slice(0, 19)}`;
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}#${n}`;
  return id;
}
var norm = (s) => s.replace(/\s+/g, " ").trim().slice(0, 200);
var SAME_PROMPT_MS = 6e5;
var FORKED_MS = 2e3;
function hasPrompt(l, p) {
  const words = norm(p.text);
  const at = Date.parse(p.at);
  return l.prompts.some((x) => {
    if (x.id === p.id) return true;
    if (norm(x.text) !== words) return false;
    const apart = Math.abs(Date.parse(x.at) - at);
    return x.session.slice(0, 8) === p.session.slice(0, 8) ? apart < SAME_PROMPT_MS : apart < FORKED_MS;
  });
}
function addPrompts(l, given) {
  const prompts = [...l.prompts];
  let added = 0;
  for (const g of given) {
    const clash = prompts.find((x) => x.id === g.id);
    const p = clash !== void 0 && clash.at !== g.at && norm(clash.text) !== norm(g.text) ? { ...g, id: promptId(g.session, g.at, new Set(prompts.map((x) => x.id))) } : g;
    if (hasPrompt({ prompts }, p)) continue;
    prompts.push({ ...p, text: p.text.slice(0, TEXT_KEPT) });
    added++;
  }
  prompts.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  return { ledger: { ...l, prompts }, added };
}
var LABEL_GUIDE = [
  "You label messages a person typed to their coding agent (often in Chinese). For each message you get its words and the end of the agent's reply before it.",
  "",
  "kind \u2014 one of:",
  "- correct: the person says the agent's work, answer, claim or behaviour is wrong, falls short, missed something, overstepped, or must be done differently (\u8FD8\u662F\u4E0D\u884C / \u8FD8\u662F\u6CA1\u770B\u5230 / \u4E0D\u5BF9 / \u4E0D\u662F\u8FD9\u6837 / \u4F60\u53C8\u2026 / \u522B\u2026 / \u4E0D\u8981\u2026 / \u4E3A\u4EC0\u4E48\u8FD8\u2026, aimed at what the agent did or proposed). A new requirement that implies the last output fell short counts. A brand-new request with no fault implied does not (that is task). A plain question (\u4E3A\u4EC0\u4E48\u2026) is correct only when it challenges something the agent did.",
  "- status: asks where things stand, or whether something is done.",
  "- decide: answers a question the agent asked, or approves or picks among its proposals.",
  "- nudge: tells it to go on or do the next step, unasked.",
  "- inform: shares a fact or update without asking for anything.",
  '- interrupt: the text is "[Request interrupted by user\u2026]" alone.',
  "- task: anything else: new work, questions, discussion, pasted material.",
  "",
  "sub \u2014 only when kind is correct, else null; the single best fit:",
  "- verify: the agent said or implied something was done, fixed, working or visible and it was not, or it never checked the real result (the real device, the running version, real data) before saying so.",
  "- show: the agent explained, described or listed instead of showing the actual thing (real UI, real output, a mockup with real data), or its mockup or demo was not real.",
  "- scope: the agent did more than asked (turned a hint into a section, touched or deleted things not named) or less than asked (skipped part of the request).",
  "- irreversible: a risky, destructive or hard-to-undo action, or one others can see (delete, overwrite, push, publish, break something working), done or proposed without asking.",
  "- process: how the agent works: wasted or repeated runs, too slow, not watching CI, not saying a long run is coming, wrong reply language, forgetting a standing step (version bump, sync, refresh, tests), needless questions, poor reporting.",
  "- visual: visible layout or style defects: alignment, spacing, overflow, icons, colours not as designed.",
  "- domain: the person supplies facts or knowledge the agent lacked or got wrong (the project, its history, the domain, a tool).",
  "- judgment: product, design, writing or strategy judgment and taste: what matters, priorities, naming, wording, what the user should experience, aesthetics.",
  "- misread: the agent misunderstood what the person meant (wrong referent, wrong goal).",
  "- other.",
  "When unsure between judgment and something more specific, prefer the specific one only if the text clearly names that failure.",
  "",
  "work \u2014 what kind of work the message is about, for every message:",
  "- ui: an interface people look at and press: panes, tabs, buttons, dialogs, pages, layout, mockups, icons, colours.",
  "- spec: a format, its spec, parsers and libraries; commands, logic, tests, CI, builds, packaging \u2014 code and format work that is not about how an interface looks.",
  "- writing: prose for people: articles, posts, READMEs and docs as writing, release notes, translations, naming and wording of a text.",
  "- business: the person's own business work outside software tools: data pipelines and warehouses, reports, estimates and plans for that business.",
  "- other: none of these."
].join("\n");
var clip = (s, n) => s.length > n ? `${s.slice(0, n)}\u2026` : s;
var tail = (s, n) => s.length > n ? `\u2026${s.slice(-n)}` : s;
function labelRequest(items) {
  return {
    system: `${LABEL_GUIDE}

Reply with one JSON array and nothing else: one object per message, in order, {"n": <its number>, "kind": "...", "sub": "..." or null, "work": "..."}.`,
    prompt: items.map((x, i) => `${i + 1}. ${JSON.stringify({ before: tail(x.before.replace(/\s+/g, " "), 400), text: clip(x.text, 1200) })}`).join("\n")
  };
}
function readLabels(reply, count) {
  const out = Array.from({ length: count }, () => void 0);
  const json = reply.match(/\[[\s\S]*\]/)?.[0];
  if (json === void 0) return out;
  let list;
  try {
    list = JSON.parse(json);
  } catch {
    return out;
  }
  if (!Array.isArray(list)) return out;
  list.forEach((v, i) => {
    if (!isObj(v)) return;
    const n = typeof v["n"] === "number" ? v["n"] - 1 : i;
    if (n < 0 || n >= count) return;
    const kind = v["kind"];
    if (!KINDS.includes(kind)) return;
    const sub = SUBS.includes(v["sub"]) ? v["sub"] : void 0;
    const work = WORKS.includes(v["work"]) ? v["work"] : void 0;
    out[n] = { kind, ...kind === "correct" ? { sub: sub ?? "other" } : {}, ...work !== void 0 ? { work } : {} };
  });
  return out;
}
var THEMES_ASKED = 60;
function themeRequest(corrections, themes, practices) {
  const system = [
    "You keep a ledger of the corrections a person made to their coding agent. A theme is one short rule that several corrections ask for, written as the person would want it on a checklist (in the corrections' own language, at most 24 characters for Chinese or 12 words otherwise), e.g. \u4EA4\u4ED8\u7269\u843D\u76D8\u5E76\u9644\u94FE\u63A5.",
    "1. Put each new correction into the theme that asks for the same thing, or a new theme when none does. Two corrections share a theme only when one rule would have prevented both. A correction that asks for nothing a rule could hold (taste in one text, a fact about one task) gets theme null.",
    "2. For every theme, old and new, list the practices that state its rule (the same thing, maybe in other words). Leave a theme with none when no practice states it.",
    'Reply with one JSON object and nothing else: {"assign": [{"c": "c1", "theme": "t2" or {"new": "<rule>"} or null}], "links": [{"theme": "t2" or "<the new rule>", "practices": ["p1"]}]}. Every new correction appears once in assign; every theme with practices appears in links.'
  ].join("\n");
  const handles = { c: corrections.map((c) => c.id), t: themes.map((t) => t.id), p: practices.map((p) => p.id) };
  const prompt = [
    "Practices:",
    ...practices.map((p, i) => `p${i + 1}. ${p.text}`),
    "",
    "Themes so far:",
    ...themes.length > 0 ? themes.map((t, i) => `t${i + 1}. ${t.rule}`) : ["(none)"],
    "",
    "New corrections:",
    ...corrections.length > 0 ? corrections.map((c, i) => `c${i + 1}. [${c.sub ?? "other"}] ${clip(c.text.replace(/\s+/g, " "), 240)}`) : ["(none: only link the themes to the practices)"]
  ].join("\n");
  return { system, prompt, handles };
}
function readThemes(reply, handles) {
  const out = { assign: [], links: [] };
  const json = reply.match(/\{[\s\S]*\}/)?.[0];
  if (json === void 0) return out;
  let v;
  try {
    v = JSON.parse(json);
  } catch {
    return out;
  }
  if (!isObj(v)) return out;
  const at = (list, h, letter) => {
    const m = typeof h === "string" ? new RegExp(`^${letter}(\\d+)$`).exec(h.trim()) : null;
    return m !== null ? list[Number(m[1]) - 1] : void 0;
  };
  const rule = (x) => {
    const r = isObj(x) && typeof x["new"] === "string" ? x["new"] : typeof x === "string" && !/^t\d+$/.test(x.trim()) ? x : void 0;
    return r !== void 0 && r.trim() !== "" ? r.trim().slice(0, 60) : void 0;
  };
  const themeOf = (x) => {
    if (x === null) return null;
    const id = at(handles.t, x, "t");
    if (id !== void 0) return id;
    const r = rule(x);
    return r !== void 0 ? { rule: r } : void 0;
  };
  for (const a of Array.isArray(v["assign"]) ? v["assign"] : []) {
    if (!isObj(a)) continue;
    const id = at(handles.c, a["c"], "c");
    const theme = themeOf(a["theme"]);
    if (id !== void 0 && theme !== void 0 && !out.assign.some((x) => x.id === id)) out.assign.push({ id, theme });
  }
  for (const k of Array.isArray(v["links"]) ? v["links"] : []) {
    if (!isObj(k)) continue;
    const theme = themeOf(k["theme"]);
    const practices = (Array.isArray(k["practices"]) ? k["practices"] : []).map((p) => at(handles.p, p, "p")).filter((p) => p !== void 0);
    if (theme !== void 0 && theme !== null) out.links.push({ theme, practices: [...new Set(practices)] });
  }
  return out;
}
var sameRule = (a, b) => a.replace(/\s+/g, "") === b.replace(/\s+/g, "");
function applyThemes(l, answer, at, linked, newId) {
  const themes = l.themes.map((t) => ({ ...t, practices: [...t.practices] }));
  let made = 0;
  const idOf = (x) => {
    if (typeof x === "string") return x;
    const kept = themes.find((t) => sameRule(t.rule, x.rule));
    if (kept !== void 0) return kept.id;
    const id = newId(made++);
    themes.push({ id, rule: x.rule, at, practices: [] });
    return id;
  };
  const assigned = new Map(answer.assign.map((a) => [a.id, a.theme === null ? "" : idOf(a.theme)]));
  for (const k of answer.links) {
    const t = themes.find((x) => x.id === idOf(k.theme));
    if (t !== void 0) t.practices = k.practices;
  }
  return { ...l, themes, linked, prompts: l.prompts.map((p) => assigned.has(p.id) ? { ...p, theme: assigned.get(p.id) } : p) };
}
function unthemed(l, limit = THEMES_ASKED) {
  const waiting = l.prompts.filter((p) => isCorrection(p) && p.theme === void 0);
  return limit >= waiting.length ? waiting : waiting.slice(waiting.length - limit);
}
var linkKey = (practices) => practices.filter((p) => p.deleted !== true).map((p) => p.id).sort().join(",");
var FAILING_AFTER = 2;
var themesOf = (l, practice) => new Set(l.themes.filter((t) => t.practices.includes(practice)).map((t) => t.id));
var covers = (p, x) => (p.flow === "*" || p.flow === x.flow) && (p.step === "*" || p.step === x.step);
function practiceCounts(l, practices) {
  const out = {};
  for (const p of practices) {
    if (p.deleted === true) continue;
    const mine = themesOf(l, p.id);
    if (mine.size === 0) continue;
    const said = l.prompts.filter((x) => isCorrection(x) && x.theme !== void 0 && mine.has(x.theme));
    out[p.id] = { before: said.filter((x) => x.at < p.at).length, after: said.filter((x) => x.at > p.at && covers(p, x) && x.checks?.[p.id] === true).length };
  }
  return out;
}
var CHECKS_ASKED = 30;
function unchecked(l, practices, limit = CHECKS_ASKED) {
  const corrections = l.prompts.filter((x) => isCorrection(x) && x.theme !== void 0 && x.theme !== "");
  const waiting = [];
  for (const p of practices) {
    if (p.deleted === true) continue;
    const mine = themesOf(l, p.id);
    const after = corrections.filter((x) => mine.has(x.theme) && x.at > p.at && covers(p, x));
    if (after.length < FAILING_AFTER) continue;
    for (const x of after) if (x.checks?.[p.id] === void 0) waiting.push({ x, p });
  }
  const sorted = waiting.sort((a, b) => a.x.at < b.x.at ? -1 : a.x.at > b.x.at ? 1 : 0);
  return sorted.slice(Math.max(0, sorted.length - limit)).map(({ x, p }) => ({ id: x.id, practice: p.id, text: x.text, rule: p.text }));
}
function checkRequest(items) {
  const system = [
    "A person's messages to their coding agent, each paired with a practice from their checklist. For each, say whether the message's own words show the agent did not do what that practice says, about the very thing the practice names, or tell the agent to do it.",
    'Answer no when the message only gives a verdict or a result ("not fixed", "\u6CA1\u597D", "still there"), reports what the person sees, is a link or a path, asks for content to be changed or removed, asks a question, gives new information, or is about something the practice does not name. When unsure, answer no.',
    "Reply with one line per message and nothing else: q1 yes, or q1 no."
  ].join("\n");
  const prompt = items.map((x, i) => `q${i + 1}. practice: ${x.rule}
    message: ${clip(x.text.replace(/\s+/g, " "), 240)}`).join("\n");
  return { system, prompt, handles: items.map((x) => ({ id: x.id, practice: x.practice })) };
}
function readChecks(reply, handles) {
  const out = /* @__PURE__ */ new Map();
  for (const m of reply.matchAll(/^\W*q(\d+)\W{0,3}(yes|no)\b/gim)) {
    const n = Number(m[1]) - 1;
    const h = handles[n];
    if (h !== void 0 && !out.has(n)) out.set(n, { ...h, holds: m[2].toLowerCase() === "yes" });
  }
  return [...out.values()];
}
function applyChecks(l, verdicts) {
  const given = /* @__PURE__ */ new Map();
  for (const v of verdicts) given.set(v.id, { ...given.get(v.id) ?? {}, [v.practice]: v.holds });
  return { ...l, prompts: l.prompts.map((p) => {
    const g = given.get(p.id);
    return g === void 0 ? p : { ...p, checks: { ...p.checks ?? {}, ...g } };
  }) };
}
var quotesOf = (xs) => xs.slice(-3).map((x) => ({ at: x.at, text: x.text.replace(/<!--[^>]*-->/g, "").replace(/\s+/g, " ").trim() }));
function ledgerCards(l, practices, now, o = {}) {
  const days = o.days ?? 30, least = o.least ?? 3, shown = o.shown ?? 3;
  const since = new Date(Date.parse(now) - days * 864e5).toISOString();
  const live = practices.filter((p) => p.deleted !== true);
  const corrections = l.prompts.filter((x) => isCorrection(x) && x.theme !== void 0 && x.theme !== "");
  const away = (key, n) => l.dismissed.some((d) => d.key === key && n < d.n + 2);
  const cards = [];
  for (const p of live) {
    const mine = themesOf(l, p.id);
    const after = corrections.filter((x) => mine.has(x.theme) && x.at > p.at && covers(p, x) && x.checks?.[p.id] === true);
    if (after.length < FAILING_AFTER || away(`failing:${p.id}`, after.length)) continue;
    const instead = live.filter((q) => q.id !== p.id && q.at > p.at && [...themesOf(l, q.id)].some((t) => mine.has(t))).sort((a, b) => a.at < b.at ? 1 : -1)[0];
    cards.push({ kind: "failing", key: `failing:${p.id}`, practice: p, n: after.length, quotes: quotesOf(after), ...instead !== void 0 ? { instead } : {} });
  }
  for (const t of l.themes) {
    const said = corrections.filter((x) => x.theme === t.id && x.at >= since);
    if (said.length < least || away(`repeat:${t.id}`, said.length)) continue;
    const stating = live.filter((p) => t.practices.includes(p.id));
    const outside = said.filter((x) => !stating.some((p) => covers(p, x)));
    if (outside.length < Math.min(2, least)) continue;
    const steps = /* @__PURE__ */ new Map();
    for (const x of said) if (x.flow !== void 0 && x.step !== void 0) steps.set(`${x.flow}	${x.step}`, (steps.get(`${x.flow}	${x.step}`) ?? 0) + 1);
    const top = [...steps.entries()].sort((a, b) => b[1] - a[1])[0];
    const where = top !== void 0 && top[1] === said.length ? { flow: top[0].split("	")[0], step: top[0].split("	")[1] } : void 0;
    cards.push({ kind: "repeat", key: `repeat:${t.id}`, theme: t.id, rule: t.rule, n: said.length, quotes: quotesOf(said), ...stating[0] !== void 0 ? { narrow: stating[0] } : {}, ...where !== void 0 ? { where } : {} });
  }
  return cards.sort((a, b) => a.kind === b.kind ? b.n - a.n : a.kind === "failing" ? -1 : 1).slice(0, shown);
}
function dismiss(l, key, n, at) {
  return { ...l, dismissed: [...l.dismissed.filter((d) => d.key !== key), { key, n, at }] };
}
function flowless(l, now, days = 7, least = 10) {
  const since = new Date(Date.parse(now) - days * 864e5).toISOString();
  const said = l.prompts.filter((x) => isCorrection(x) && x.by === "model" && x.at >= since && x.flow === void 0 && x.work !== void 0 && x.work !== "other");
  return WORKS.filter((w) => w !== "other").map((work) => {
    const mine = said.filter((x) => x.work === work);
    return { work, n: mine.length, judgment: mine.filter((x) => x.sub === "judgment").length };
  }).filter((x) => x.n >= least).sort((a, b) => b.n - a.n);
}
function flowRequest(work, quotes) {
  return {
    system: [
      "A person keeps correcting their coding agent on one kind of work that follows no flow of steps. Propose a short flow for that kind of work, so that what they keep correcting is checked or asked at the step where it belongs.",
      "Write in the corrections' own language. Each step: an id (ascii, short), a title of at most 4 Chinese characters (or 2 words), what must be true to leave it (need), who judges that (judge: fact \u2014 a tool can check it; you \u2014 the person says so; model \u2014 the agent judges), and the pitfall it prevents.",
      'Reply with one JSON object and nothing else: {"title": "<the kind of work, 2-4 characters>", "steps": [{"id": "...", "title": "...", "need": "...", "judge": "fact|you|model", "prevents": "..."}]}'
    ].join("\n"),
    prompt: [`Kind of work: ${work}`, "Recent corrections:", ...quotes.map((q, i) => `${i + 1}. ${clip(q.text, 200)}`)].join("\n")
  };
}
function readFlowDraft(reply) {
  const json = reply.match(/\{[\s\S]*\}/)?.[0];
  if (json === void 0) return void 0;
  try {
    const v = JSON.parse(json);
    return isObj(v) && typeof v["title"] === "string" && v["title"].trim() !== "" && Array.isArray(v["steps"]) && v["steps"].length > 0 ? { title: v["title"].trim(), steps: v["steps"] } : void 0;
  } catch {
    return void 0;
  }
}
function tally(xs) {
  const typed = xs.filter(isTyped);
  const c = typed.filter((x) => x.kind === "correct");
  const by = Object.fromEntries(SUBS.map((s) => [s, c.filter((x) => (x.sub ?? "other") === s).length]));
  return {
    prompts: typed.length,
    corrections: c.length,
    by,
    sessions: new Set(typed.map((x) => x.session)).size,
    fixed: FIXED_SUBS.reduce((a, s) => a + by[s], 0),
    person: PERSON_SUBS.reduce((a, s) => a + by[s], 0)
  };
}
var per100 = (n, of) => of > 0 ? (Math.round(1e3 * n / of) / 10).toFixed(1) : "\u2013";
var localDay = (at, offset) => new Date(Date.parse(at) + offset * 6e4).toISOString().slice(0, 10);
function mondayOf(day) {
  const d = /* @__PURE__ */ new Date(`${day}T00:00:00Z`);
  return new Date(d.getTime() - (d.getUTCDay() + 6) % 7 * 864e5).toISOString().slice(0, 10);
}
var addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
function parsePeriod(s) {
  const m = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/.exec(s.trim());
  return m !== null && m[1] <= m[2] ? { from: m[1], to: m[2] } : void 0;
}
function defaultPeriods(today) {
  const monday = mondayOf(today);
  return { trial: { from: monday, to: today }, baseline: { from: addDays(monday, -56), to: addDays(monday, -1) } };
}
function report(l, o) {
  const xs = l.prompts.filter(isTyped).filter((x) => o.since === void 0 || localDay(x.at, o.offset) >= o.since);
  const within = (p) => xs.filter((x) => {
    const d = localDay(x.at, o.offset);
    return d >= p.from && d <= p.to;
  });
  const first = xs[0] !== void 0 ? localDay(xs[0].at, o.offset) : "";
  const last = xs[xs.length - 1] !== void 0 ? localDay(xs[xs.length - 1].at, o.offset) : "";
  const weeks = [];
  if (first !== "") {
    for (let w = mondayOf(first); w <= last; w = addDays(w, 7)) weeks.push({ week: w, ...tally(xs.filter((x) => mondayOf(localDay(x.at, o.offset)) === w)) });
  }
  const b = within(o.baseline), t = within(o.trial);
  return {
    first,
    last,
    all: tally(xs),
    weeks,
    baseline: { ...o.baseline, ...tally(b) },
    trial: { ...o.trial, ...tally(t) },
    ...o.byWork === true ? { byWork: WORKS.map((work) => ({ work, baseline: tally(b.filter((x) => x.work === work)), trial: tally(t.filter((x) => x.work === work)) })) } : {}
  };
}
var SUB_NAMES = {
  verify: "\u8BF4\u597D\u4E86\u4F46\u6CA1\u597D",
  process: "\u505A\u4E8B\u65B9\u5F0F",
  scope: "\u8D8A\u754C\u6216\u6F0F\u505A",
  visual: "\u89C6\u89C9",
  show: "\u8BB2\u89E3\u4EE3\u66FF\u5C55\u793A",
  irreversible: "\u4E0D\u53EF\u9006",
  judgment: "\u5224\u65AD",
  domain: "\u9886\u57DF\u77E5\u8BC6",
  misread: "\u7406\u89E3\u504F\u5DEE",
  other: "\u5176\u4ED6"
};
var WORK_NAMES = { ui: "\u754C\u9762", spec: "\u89E3\u6790\u5668\u4E0E\u89C4\u8303", writing: "\u6587\u6863\u4E0E\u5199\u4F5C", business: "\u4E1A\u52A1", other: "\u5176\u4ED6" };
function reportText(r, cells, unlabelled = 0) {
  const pad = (s, w) => s + " ".repeat(Math.max(0, w - cells(s)));
  const num = (s, w = 8) => " ".repeat(Math.max(0, w - s.length)) + s;
  const NAME = 18;
  const pair = (name, nb, nt) => `${pad(name, NAME)}${num(per100(nb, r.baseline.prompts))}${num(per100(nt, r.trial.prompts))}`;
  const lines = [
    `\u7EA0\u6B63 \xB7 ${r.first} \u81F3 ${r.last} \xB7 ${r.all.sessions} \u4E2A\u4F1A\u8BDD \xB7 ${r.all.prompts} \u53E5 \xB7 \u7EA0\u6B63 ${r.all.corrections} \u53E5${unlabelled > 0 ? ` \xB7 ${unlabelled} \u53E5\u672A\u6807\u6CE8` : ""}`,
    "",
    `${pad("\u6BCF\u767E\u53E5", NAME)}${num("\u57FA\u7EBF")}${num("\u8BD5\u9A8C\u671F")}`,
    `${pad("", NAME)}${num(r.baseline.from.slice(5))}${num(r.trial.from.slice(5))}`,
    `${pad("", NAME)}${num(r.baseline.to.slice(5))}${num(r.trial.to.slice(5))}`,
    `${pad("\u53E5\u6570", NAME)}${num(String(r.baseline.prompts))}${num(String(r.trial.prompts))}`,
    pair("\u7EA0\u6B63", r.baseline.corrections, r.trial.corrections),
    pair("\u56FA\u5B9A\u68C0\u67E5", r.baseline.fixed, r.trial.fixed),
    ...FIXED_SUBS.map((s) => pair(`  ${SUB_NAMES[s]}`, r.baseline.by[s], r.trial.by[s])),
    pair("\u9760\u4EBA\u5224\u65AD\uFF08\u5BF9\u7167\uFF09", r.baseline.person, r.trial.person),
    ...PERSON_SUBS.map((s) => pair(`  ${SUB_NAMES[s]}`, r.baseline.by[s], r.trial.by[s]))
  ];
  if (r.byWork !== void 0) {
    lines.push("", `${pad("\u6309\u5DE5\u4F5C\u7C7B\u578B\uFF1A\u56FA\u5B9A\u68C0\u67E5", NAME)}${num("\u57FA\u7EBF")}${num("\u8BD5\u9A8C\u671F")}${num("\u53E5\u6570")}`);
    for (const w of r.byWork) {
      if (w.baseline.prompts === 0 && w.trial.prompts === 0) continue;
      lines.push(`${pad(`  ${WORK_NAMES[w.work]}`, NAME)}${num(per100(w.baseline.fixed, w.baseline.prompts))}${num(per100(w.trial.fixed, w.trial.prompts))}${num(`${w.baseline.prompts}/${w.trial.prompts}`, 10)}`);
      lines.push(`${pad("    \u9760\u4EBA\u5224\u65AD", NAME)}${num(per100(w.baseline.person, w.baseline.prompts))}${num(per100(w.trial.person, w.trial.prompts))}`);
    }
  }
  lines.push("", `${pad("\u6BCF\u5468", 10)}${num("\u53E5\u6570", 6)}${num("\u7EA0\u6B63")}${num("\u56FA\u5B9A\u68C0\u67E5")}${num("\u9760\u4EBA\u5224\u65AD")}`);
  for (const w of r.weeks) {
    lines.push(w.prompts === 0 ? `${pad(w.week.slice(5), 10)}${num("\u2014", 6)}${num("\u2014")}${num("\u2014")}${num("\u2014")}` : `${pad(w.week.slice(5), 10)}${num(String(w.prompts), 6)}${num(per100(w.corrections, w.prompts))}${num(per100(w.fixed, w.prompts))}${num(per100(w.person, w.prompts))}`);
  }
  return lines.join("\n");
}

export {
  KINDS,
  SUBS,
  WORKS,
  FIXED_SUBS,
  PERSON_SUBS,
  EMPTY_LEDGER,
  CLAIM_MS,
  claimThemes,
  TEXT_KEPT,
  typedWords,
  isTyped,
  isCorrection,
  parseLedger,
  ledgerText,
  promptId,
  hasPrompt,
  addPrompts,
  LABEL_GUIDE,
  labelRequest,
  readLabels,
  THEMES_ASKED,
  themeRequest,
  readThemes,
  applyThemes,
  unthemed,
  linkKey,
  FAILING_AFTER,
  practiceCounts,
  CHECKS_ASKED,
  unchecked,
  checkRequest,
  readChecks,
  applyChecks,
  ledgerCards,
  dismiss,
  flowless,
  flowRequest,
  readFlowDraft,
  tally,
  per100,
  localDay,
  mondayOf,
  parsePeriod,
  defaultPeriods,
  report,
  SUB_NAMES,
  WORK_NAMES,
  reportText
};
