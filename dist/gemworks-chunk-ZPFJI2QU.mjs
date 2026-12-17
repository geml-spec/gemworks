import {
  BOARD_ID,
  DIALOG_ID,
  HOME_TAB,
  TAB_IDS,
  answerGist,
  ciSuggestions,
  heldRows,
  inboxItems,
  logExport,
  mergeBooks,
  othersWaiting,
  paneRows,
  pathTyped,
  pendingList,
  projectPath,
  promptLine,
  pruneBook,
  sessionExportOf,
  sessionLabel,
  tabs,
  toolSuggestions,
  usesSince,
  withLogged,
  withRowIds
} from "./gemworks-chunk-IBQAYQVS.mjs";
import {
  BROWSER_PROGID_ARGV,
  applyToFlow,
  baseName,
  briefText,
  browserCommandArgv,
  browserExeOf,
  decisionsOfItem,
  exportText,
  flowText,
  newFlow,
  newProposals,
  openersFor,
  opensInBrowser,
  parseProposals,
  parseRules,
  progIdOf,
  proposalsText,
  referenceName,
  referenceProposals,
  ruleAsk,
  rulesText,
  skippedSteps
} from "./gemworks-chunk-A3RVICW5.mjs";
import {
  checkRequest,
  flowRequest,
  linkKey,
  readChecks,
  readFlowDraft,
  readThemes,
  themeRequest
} from "./gemworks-chunk-MGXW2C6H.mjs";
import {
  ANYWHERE_FOLDED,
  BRIDGE_TIMEOUT_MS,
  MADE_PAGE,
  MADE_VIEW,
  SEP,
  SLOW_TIMEOUT_MS,
  SVG_XMLNS,
  bandView,
  coachBand,
  flowsIn,
  goneOnSent,
  hhmm,
  isNew,
  newPractices,
  pendingTriage,
  triageEvents,
  truncate,
  turnWords
} from "./gemworks-chunk-Q4BSIWTH.mjs";
import {
  COACH_FLOWS,
  SESSIONS_GITIGNORE,
  appendEvents,
  closeEvent,
  currentTurn,
  holdEvent,
  isDeferral,
  isLogName,
  legacyLogName,
  logName,
  parseLog,
  pressEvent,
  readCoachFlow,
  summarize,
  takeOutEvents,
  turnItem,
  workItemsOf
} from "./gemworks-chunk-RCM45EJO.mjs";
import {
  ZH,
  langOf,
  wordsFor
} from "./gemworks-chunk-NCBBG3DF.mjs";

// src/hosts/claude-code/command.ts
function usageText(t = ZH) {
  return [
    `/gemworks                 ${t("\u5F53\u524D\u5DE5\u4F5C\u9879\u3001\u9636\u6BB5\u3001\u53D8\u91CF\u4E0E\u4E0B\u4E00\u6B65")}`,
    `/gemworks board [\u6807\u7B7E]    ${t("\u6253\u5F00\u770B\u677F\uFF08sessions | items | made | flow | tools\uFF09")}`,
    `/gemworks pause           ${t("\u6682\u505C\u5F53\u524D\u5DE5\u4F5C\u9879\uFF1A\u7167\u5E38\u8BB0\u5F55\uFF0C\u4E0D\u63A8\u8FDB\u9636\u6BB5")}`,
    `/gemworks resume          ${t("\u7EE7\u7EED")}`,
    `/gemworks use <\u6D41\u7A0B>      ${t("\u8BBE\u5B9A\u65B0\u5DE5\u4F5C\u9879\u7684\u9ED8\u8BA4\u6D41\u7A0B\uFF08\u5DF2\u5F00\u59CB\u7684\u5DE5\u4F5C\u9879\u6CBF\u7528\u81EA\u5DF1\u7684\uFF09")}`,
    `/gemworks add [\u6D41\u7A0B]      ${t("\u5217\u51FA\u5185\u7F6E\u6D41\u7A0B\uFF1B\u5E26\u540D\u5B57\u65F6\u5199\u5165 .geml/workflows/")}`,
    `/gemworks trace on|off    ${t("\u8BCA\u65AD\uFF1A\u628A\u70B9\u51FB\u548C\u753B\u9762\u8BB0\u5230 .geml/trace.log\uFF0C\u6392\u67E5\u770B\u677F\u95EE\u9898\u65F6\u7528")}`
  ].join("\n");
}
var COMMAND_USAGE = usageText(ZH);
function noStatusText(shell, t = ZH) {
  if (shell.problem?.quiet === true) {
    const s = shell.suggest;
    return s !== void 0 ? t("\u8FD9\u4E2A\u9879\u76EE\u7528\u8D77\u6B65\u6D41\u7A0B\uFF0C\u5341\u6761\u90FD\u5728\u770B\u677F\u7684\u6D41\u7A0B\u9875\u3002\u8981\u6309\u987A\u5E8F\u8D70\u7684\u56FA\u5316\u6D41\u7A0B\uFF0C\u5EFA\u8BAE\u6DFB\u52A0 {0}\uFF08{1}\uFF09\uFF1A/gemworks add {0}\uFF1B/gemworks add \u5217\u51FA\u5168\u90E8\u3002", s.workflow, s.file ?? t("\u9ED8\u8BA4")) : t("\u8FD9\u4E2A\u9879\u76EE\u7528\u8D77\u6B65\u6D41\u7A0B\uFF0C\u5341\u6761\u90FD\u5728\u770B\u677F\u7684\u6D41\u7A0B\u9875\u3002\u8981\u6309\u987A\u5E8F\u8D70\u7684\u56FA\u5316\u6D41\u7A0B\uFF0C\u7528 /gemworks add \u6DFB\u52A0\u4E00\u7C7B\u6D3B\u3002");
  }
  return `gemworks\uFF1A${shell.problem?.text ?? t("\u6CA1\u6709\u72B6\u6001")}`;
}
function boardText(waitReason, failure, t = ZH) {
  if (failure !== void 0) return t("\u770B\u677F\u6253\u4E0D\u5F00\uFF1A{0}", failure.replace(/^gemworks：/, ""));
  return waitReason === void 0 ? t("\u5DF2\u6253\u5F00 Gemworks \u770B\u677F\u3002") : t("\u770B\u677F\u5DF2\u6253\u5F00\uFF0C\u7EC8\u7AEF\u591F\u5BBD\u65F6\u663E\u793A\uFF08{0}\uFF09\u3002", waitReason);
}
function boardFailure(res, problem, t = ZH) {
  if (res === void 0) return problem ?? `gemworks\uFF1A${t("\u6865\u63A5\u4E0D\u53EF\u7528")}`;
  if (!res.ok) return `gemworks\uFF1A${res.error.replace(/^gemworks: /, "")}`;
  if (res.board !== void 0) return void 0;
  if (res.shell.status === null && res.shell.problem?.quiet === true) return void 0;
  return noStatusText(res.shell, t);
}

// src/hosts/claude-code/judge.ts
var PROMPT_CHARS = 800;
var SAID_ASKED = 12;
var SAID_CHARS = 300;
function asksJudgeRequest(asks, said) {
  const cut2 = (s, n) => s.length > n ? `${s.slice(0, n)}\u2026` : s;
  const kept = said.slice(-SAID_ASKED);
  return {
    system: "You read the messages a person sent to a coding assistant, and decide which of the questions the assistant had asked them are settled. Reply with one JSON object and nothing else.",
    prompt: [
      "The questions still open, oldest first:",
      ...asks.map((q, i) => `${i + 1}. ${JSON.stringify(q.question)} (asked ${q.at ?? "before these messages"}; suggested answers: ${q.options.map((o) => JSON.stringify(o)).join(", ")})`),
      "What the person wrote, oldest first, the last just now:",
      ...kept.map((m, i) => `- ${m.at}: ${JSON.stringify(cut2(m.text, i === kept.length - 1 ? PROMPT_CHARS : SAID_CHARS))}`),
      "A question is settled when a message written after it was asked answers it, by choosing one of its suggested answers or by giving an answer of its own, or leaves it behind: decides the matter otherwise, moves the work past it, or says it no longer matters. A question no message touches still stands, even when the talk is about something else now: it may belong to other work that is waiting.",
      'Reply {"settled": [the numbers of the settled questions]}, [] when none is.'
    ].join("\n")
  };
}
function readAsksJudgement(reply, count) {
  const json = reply.match(/\{[\s\S]*\}/)?.[0];
  if (json === void 0) return void 0;
  try {
    const v = JSON.parse(json);
    const settled = typeof v === "object" && v !== null ? v["settled"] : void 0;
    if (!Array.isArray(settled)) return void 0;
    const places = settled.filter((n) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= count).map((n) => n - 1);
    return [...new Set(places)].sort((a, b) => a - b);
  } catch {
    return void 0;
  }
}
var JUDGEMENT_MS = 10 * 6e4;
function judgementLine(j, t) {
  if (j.taken) {
    return {
      title: t("\u4F60\u9009\u4E86 {0}\uFF1A{1}", j.option.label, j.option.title),
      note: j.why,
      actions: j.undo !== void 0 ? [{ key: "judge-undo", label: t("\u64A4\u9500"), action: { op: "judge-undo" } }] : [{ key: "judge-ok", label: t("\u77E5\u9053\u4E86"), action: { op: "judge-no" } }]
    };
  }
  const alts = j.alternatives ?? [];
  if (alts.length === 0) {
    return {
      title: t("{0}\uFF1A{1}\uFF1F", j.option.label, j.option.title),
      note: j.why,
      actions: [{ key: "judge-yes", label: t("\u5BF9"), primary: true, action: { op: "judge-yes" } }, { key: "judge-no", label: t("\u4E0D\u662F"), action: { op: "judge-no" } }]
    };
  }
  const name = (o) => o.title === j.option.title ? o.label : `${o.label}\uFF1A${o.title}`;
  return {
    title: t("\u662F\u54EA\u4E00\u4E2A\uFF1F"),
    note: j.why,
    actions: [
      { key: "judge-yes", label: name(j.option), primary: true, action: { op: "judge-yes" } },
      ...alts.map((o, n) => ({ key: `judge-pick-${n + 1}`, label: name(o), action: { op: "judge-pick", n: n + 1 } })),
      { key: "judge-no", label: t("\u90FD\u4E0D\u662F"), action: { op: "judge-no" } }
    ]
  };
}

// src/hosts/claude-code/screenshot.ts
function capturesFor(platform) {
  if (platform === "win32") return [{ argv: ["explorer.exe", "ms-screenclip:"] }];
  if (platform === "darwin") return [{ argv: ["screencapture", "-i", "-c"] }];
  if (platform === "linux") return [
    { argv: ["flameshot", "gui", "--clipboard"] },
    { argv: ["gnome-screenshot", "--area", "--clipboard"] },
    // Short flags: `-c` is --clipboard in the older Spectacle and --copy-image in the newer.
    { argv: ["spectacle", "-r", "-b", "-c"] }
  ];
  return [];
}
function captureFailed(platform, reason, t = ZH) {
  return platform === "linux" ? t("\u6CA1\u627E\u5230\u622A\u56FE\u5DE5\u5177\uFF1A\u88C5 flameshot \u6216 gnome-screenshot \u540E\u518D\u70B9") : t("\u622A\u56FE\u6CA1\u6709\u542F\u52A8\uFF1A{0}", reason);
}

// src/hosts/claude-code/settings.ts
var DEFAULT_SETTINGS = Object.freeze({
  language: "system",
  notify: Object.freeze({ inbox: true, confirm: true, refusal: true, stage: false }),
  judge: Object.freeze({ enabled: true }),
  learn: Object.freeze({ enabled: true }),
  critique: Object.freeze({ enabled: true }),
  trace: Object.freeze({ enabled: false })
});
var LANGUAGES = /* @__PURE__ */ new Set(["system", "zh", "en", "ja"]);
function settingsFrom(stored) {
  const v = typeof stored === "object" && stored !== null ? stored : {};
  const group = (name) => typeof v[name] === "object" && v[name] !== null ? v[name] : {};
  const bool = (g, k, d) => typeof g[k] === "boolean" ? g[k] : d;
  const n = group("notify");
  return {
    language: typeof v["language"] === "string" && LANGUAGES.has(v["language"]) ? v["language"] : DEFAULT_SETTINGS.language,
    notify: { inbox: bool(n, "inbox", true), confirm: bool(n, "confirm", true), refusal: bool(n, "refusal", true), stage: bool(n, "stage", false) },
    judge: { enabled: bool(group("judge"), "enabled", true) },
    learn: { enabled: bool(group("learn"), "enabled", true) },
    critique: { enabled: bool(group("critique"), "enabled", true) },
    trace: { enabled: bool(group("trace"), "enabled", false) }
  };
}
function withSetting(s, key, value) {
  if (key === "language") return typeof value === "string" && LANGUAGES.has(value) ? { ...s, language: value } : s;
  const [group, field] = key.split(".");
  if (typeof value !== "boolean" || field === void 0) return s;
  if (group === "notify" && field in s.notify) return { ...s, notify: { ...s.notify, [field]: value } };
  if (group === "judge" && field in s.judge) return { ...s, judge: { ...s.judge, [field]: value } };
  if (group === "learn" && field in s.learn) return { ...s, learn: { ...s.learn, [field]: value } };
  if (group === "critique" && field in s.critique) return { ...s, critique: { ...s.critique, [field]: value } };
  if (group === "trace" && field in s.trace) return { ...s, trace: { ...s.trace, [field]: value } };
  return s;
}

// src/hosts/claude-code/share.ts
var ARTIFACTS_NAMED = 3;
function statusShareText(shell, pending, artifacts, t) {
  const s = shell?.status;
  if (!s || s.item.kind !== "item" || s.state === void 0) return "";
  const lines = [`${s.title ?? s.item.id} \xB7 ${s.workflow.title} \xB7 ${s.state.title}${s.paused ? ` \xB7 ${t("\u5DF2\u6682\u505C")}` : ""}`];
  const deciding = pending.filter((i) => i.kind !== "approve" || i.closes !== true);
  const accepting = pending.filter((i) => i.kind === "approve" && i.closes === true);
  if (deciding[0] !== void 0) lines.push(`${t("\u9700\u51B3\u5B9A\uFF1A{0}", deciding[0].title)}${deciding.length > 1 ? t("\uFF08\u8FD8\u6709 {0} \u4EF6\uFF09", deciding.length - 1) : ""}`);
  if (accepting[0] !== void 0) lines.push(`${t("\u9700\u9A8C\u6536\uFF1A{0}", accepting[0].title)}${accepting.length > 1 ? t("\uFF08\u8FD8\u6709 {0} \u4EF6\uFF09", accepting.length - 1) : ""}`);
  const made = (artifacts?.commits ?? []).filter((c) => c.ours).slice(0, ARTIFACTS_NAMED).map((c) => c.sha.slice(0, 8));
  if (made.length > 0) lines.push(t("\u6700\u8FD1\u4EA7\u7269\uFF1A{0}", made.join(" \xB7 ")));
  return lines.join("\n");
}

// src/shell/attention.ts
var NO_FACTS = { ahead: [], prs: [] };
var NO_MEMORY = { shown: [], age: {}, lastLead: "" };
var FADE = 3;
var WIDTH = 90;
var AWAY_MS = 15 * 6e4;
var WHOLE = 4e3;
var YOUNG_MS = 10 * 6e4;
var clip = (s, n) => {
  const t = s.replace(/\*\*|`/g, "").replace(/^\s*(?:#{1,6}\s+|>\s*)/, "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}\u2026` : t;
};
var sentences = (text) => text.split(/\n+/).flatMap((line) => line.replace(/\s+/g, " ").split(/(?<=[。？?！!؟﹖‽⁇⁈⁉፧\u037E])\s*/)).map((s) => s.trim()).filter((s) => s !== "");
var prose = (s) => !/\||```|^\s*[-*]\s*$/.test(s);
var bare = (s) => s.replace(/^\s*(?:[-*]\s+|\d+[.、)]\s*)/, "").replace(/\*\*/g, "").trim();
var isItem = (s) => /^\s*(?:[-*]|\d+[.、)])\s*/.test(s);
var isQuestion = (s) => {
  const end = s.replace(/[)）」』"'”’*`\s]+$/, "");
  return /[？?﹖؟\u037E‽⁇⁈⁉፧]$/.test(end) || /か[。．.]?$/.test(end);
};
var HEADS_ASKS = /(要|等)你(定|决定|回复|点头)[^。]*[：:]$/;
var REMINDER = /(还|仍|都)(在)?等你|还没定|上一条里|上一个问题/;
function asksOf(reply) {
  const raw = sentences(reply.slice(-1500));
  const ss = raw.map(bare);
  const out = [];
  const taken = /* @__PURE__ */ new Set();
  ss.forEach((s, i) => {
    if (taken.has(i)) return;
    const head = HEADS_ASKS.test(s);
    if (!isQuestion(s) && !head) return;
    if (REMINDER.test(s) || !prose(s) || s === "") return;
    if (/[：:]$/.test(s)) {
      const items = [];
      for (let j = i + 1; j < raw.length && isItem(raw[j]); j++) {
        taken.add(j);
        if (prose(ss[j]) && isQuestion(ss[j])) items.push(ss[j]);
      }
      if (items.length > 0) {
        out.push(...items);
        return;
      }
      if (!isQuestion(s)) return;
    }
    out.push(s.length < 8 && i > 0 ? `${clip(ss[i - 1], 40)} ${s}` : s);
  });
  return [...new Set(out)];
}
function withItems(reply, pick) {
  const raw = sentences(reply.slice(-800));
  const i = raw.findIndex((s2) => pick(bare(s2)));
  if (i < 0) return void 0;
  const s = bare(raw[i]);
  if (!/[：:]$/.test(s)) return s;
  const items = raw.slice(i + 1).filter(isItem).slice(0, 2).map(bare);
  return items.length > 0 ? items.join("\uFF1B") : void 0;
}
function heldSteps(dismissed, facts) {
  const ahead = facts.ahead.filter((a) => a.ahead > 0);
  const unread = facts.unread ?? [];
  const stays = (k) => k.startsWith("unpushed:") ? unread.includes("ahead") || ahead.some((a) => `unpushed:${a.branch}` === k) : k.startsWith("green:") ? unread.includes("prs") || facts.prs.some((p) => `green:${p.number}` === k) : true;
  return {
    branches: ahead.filter((a) => dismissed.includes(`unpushed:${a.branch}`)),
    prs: facts.prs.filter((p) => dismissed.includes(`green:${p.number}`)).sort((a, b) => a.number - b.number),
    dismissed: dismissed.filter(stays)
  };
}
function standingOf(reply, facts, now, t = ZH, o = {}) {
  const out = [];
  const there = (branch, s) => {
    const where = facts.elsewhere?.find((e) => e.branch === branch)?.where;
    return where === void 0 ? s : { ...s, quiet: true, options: [], short: t("{0}\uFF08\u5728\u53E6\u4E00\u4E2A\u4F1A\u8BDD\uFF09", s.short), text: t("{0} \xB7 \u5728\u53E6\u4E00\u4E2A\u4F1A\u8BDD\uFF08{1}\uFF09", s.text, where) };
  };
  for (const p of facts.prs) {
    if (p.failing.length > 0) {
      const checks = p.failing.join("\u3001");
      out.push(there(p.branch, { key: `fail:${p.number}:${p.failing.join(",")}`, kind: "broken", short: t("#{0} {1}\u5931\u8D25", p.number, checks), text: t("\u2717 #{0} \u7684 {1} \u5931\u8D25", p.number, checks), options: [t("\u67E5\u770B\u65E5\u5FD7"), t("\u4FEE\u590D")] }));
    }
  }
  if (facts.reload === true) {
    const v = facts.versions;
    if (o.restart === true) out.push({ key: "reload", kind: "you", short: t("\u91CD\u542F\u540E\u751F\u6548"), text: v !== void 0 ? t("\u5F85\u91CD\u542F\uFF1A{0}\uFF08\u8FD0\u884C {1}\uFF09", v.synced, v.running) : t("\u63D2\u4EF6\u5DF2\u66F4\u65B0\uFF0C\u91CD\u542F\u540E\u751F\u6548"), options: [] });
    else out.push(o.reloadHere === false ? { key: "reload", kind: "you", short: t("\u672C\u673A\u91CD\u8F7D\u63D2\u4EF6"), text: v !== void 0 ? t("\u5F85\u91CD\u8F7D\uFF1A{0}\uFF08\u8FD0\u884C {1}\uFF09\xB7 \u9700\u5728\u672C\u673A", v.synced, v.running) : t("\u63D2\u4EF6\u5DF2\u66F4\u65B0\uFF0C\u9700\u5728\u672C\u673A\u91CD\u8F7D"), options: [] } : { key: "reload", kind: "you", short: t("\u91CD\u8F7D\u63D2\u4EF6"), text: v !== void 0 ? t("\u5F85\u91CD\u8F7D\uFF1A{0}\uFF08\u8FD0\u884C {1}\uFF09", v.synced, v.running) : t("\u63D2\u4EF6\u5DF2\u66F4\u65B0\uFF0C\u91CD\u8F7D\u540E\u751F\u6548"), options: [t("\u91CD\u8F7D\u63D2\u4EF6")] });
  }
  for (const p of facts.prs) {
    if (p.green) out.push(there(p.branch, { key: `green:${p.number}`, kind: "you", short: t("\u5408\u5E76 #{0}", p.number), text: t("\u53EF\u5408\u5E76\uFF1A#{0}\uFF08\u68C0\u67E5\u5168\u90E8\u901A\u8FC7\uFF09", p.number), options: [t("\u5408\u5E76"), t("\u6682\u4E0D")] }));
  }
  for (const a of facts.ahead) {
    if (a.ahead <= 0) continue;
    const young = a.newestAt !== void 0 && now - Date.parse(a.newestAt) < YOUNG_MS;
    out.push(there(a.branch, { key: `unpushed:${a.branch}`, kind: "you", ...young ? { quiet: true } : {}, short: t("\u63A8\u9001 {0}", a.branch), text: t("\u5F85\u63A8\u9001\uFF1A{0} \xB7 {1} \u4E2A\u63D0\u4EA4", a.branch, a.ahead), options: [t("\u63A8\u9001"), t("\u6682\u4E0D")] }));
  }
  const step = withItems(reply, (s) => prose(s) && /你(手动|自己)(做|点|发|触发|去)|要你(在|去|点|手动)|还剩你|留给你(来)?做|你在 Actions/.test(s));
  if (step !== void 0) {
    const what = step.replace(/^(还剩|还有)?你手动做的几件[：:]?/, "");
    out.push({ key: `step:${clip(step, 30)}`, kind: "you", short: clip(what, 16), text: t("\u5F85\u5904\u7406\uFF1A{0}", clip(what, 56)), options: [t("\u77E5\u9053\u4E86")] });
  }
  if (facts.bump !== void 0) out.push({ key: `uncommitted:v:${facts.bump.version}`, kind: "you", quiet: true, short: t("\u63D0\u4EA4\u6539\u52A8"), text: t("\u5F85\u63D0\u4EA4\uFF1A{0}", facts.bump.version), options: [t("\u63D0\u4EA4"), t("\u6682\u4E0D")] });
  const uncommitted = facts.bump !== void 0 ? void 0 : sentences(reply.slice(-800)).map(bare).find((s) => prose(s) && /(还没|没有|尚未|未)提交|等你(看过|确认|点头)(后|再)?(再)?提交/.test(s));
  if (uncommitted !== void 0) out.push({ key: `uncommitted:${clip(uncommitted, 30)}`, kind: "you", short: t("\u63D0\u4EA4\u6539\u52A8"), text: t("\u5F85\u63D0\u4EA4\uFF1A\u6539\u52A8"), options: [t("\u63D0\u4EA4"), t("\u6682\u4E0D")] });
  return out;
}
function leadOf(o) {
  const t = o.t ?? ZH;
  if (o.asked !== void 0 && o.asked.length > 0) {
    const asked = o.asked;
    const i = asked.length >= 2 ? asked.findIndex((_, n) => (o.picks?.[n] ?? null) === null) : 0;
    if (i >= 0) {
      const q = asked[i];
      const step = asked.length >= 2 ? { index: i, of: asked.length } : void 0;
      const label = (cutTo) => step !== void 0 ? t("\u51B3\u5B9A {0}/{1}\uFF1A{2}", i + 1, asked.length, clip(q.question, cutTo)) : t("\u5F85\u51B3\u5B9A\uFF1A{0}", clip(q.question, cutTo));
      return { key: `ask:${asked.map((x) => x.question).join("|")}#${i}`, kind: "ask", text: label(60), full: label(WHOLE), options: [...q.options], question: q.question, ...step !== void 0 ? { step } : {} };
    }
  }
  const asks = asksOf(o.reply);
  let ask = asks;
  if (ask.length === 0) {
    const line = sentences(o.reply.slice(-300)).map(bare).filter((s) => REMINDER.test(s) && prose(s)).at(-1);
    const again = line === void 0 ? void 0 : withItems(o.reply, (x) => x === line) ?? line;
    if (again !== void 0 && isQuestion(again)) ask = [again.replace(/^(上一个问题|上一条里的事)?(还|仍|都)?(在)?等你(定|批)?[：:，,]?/, "")];
  }
  let lead = null;
  if (ask.length > 0 && (o.asked === void 0 || o.asked.length === 0)) lead = { key: `maybe:${ask[0]}`, kind: "maybe", text: t("\u53EF\u80FD\u5F85\u51B3\u5B9A\uFF1A{0}", clip(ask[0], 120)), options: [] };
  if (lead === null) {
    const fresh = o.standing.filter((s2) => !o.memory.shown.includes(s2.key) && s2.quiet !== true);
    const s = fresh.find((x) => x.kind === "broken") ?? fresh.find((x) => x.kind === "you");
    if (s !== void 0) lead = { key: s.key, kind: s.kind, text: s.text, options: s.options };
  }
  return lead !== null && lead.text === o.memory.lastLead ? null : lead;
}
function remember(memory, o) {
  const keys = new Set(o.standing.map((s) => s.key));
  const shown = memory.shown.filter((k) => keys.has(k));
  if (o.lead !== null && o.lead.kind !== "ask" && o.lead.kind !== "maybe" && !shown.includes(o.lead.key)) shown.push(o.lead.key);
  const age = {};
  for (const k of keys) age[k] = (memory.age[k] ?? 0) + 1;
  return { shown, age, lastLead: o.lead?.text ?? "" };
}
var cells = (s) => [...s].reduce((w, c) => w + (/[ᄀ-￿]/.test(c) ? 2 : 1), 0);
var cut = (s, w) => {
  let out = "";
  for (const c of s) {
    if (cells(out + c) > w - 1) return `${out}\u2026`;
    out += c;
  }
  return out;
};
function bandLine(o) {
  const t = o.t ?? ZH;
  const width = o.width ?? WIDTH;
  const lead = o.lead;
  const back = o.awayMs !== null && o.awayMs >= AWAY_MS;
  const workItself = (s) => s.kind === "broken" || /^(unpushed|uncommitted):/.test(s.key);
  const riding = o.standing.filter((s) => s.key !== lead?.key && ((o.memory.age[s.key] ?? 0) <= FADE || /^uncommitted:v:/.test(s.key) || back && workItself(s)));
  const steps = riding.filter(isStepButton).slice(0, 3);
  const owed = riding.filter((s) => !steps.includes(s)).map((s) => s.short);
  const options = lead !== null && lead.options.length > 0 ? lead.options : steps.length === 0 && owed.length > 0 ? [t("\u8BE6\u60C5")] : [];
  const tail = (named) => [owed.length === 0 ? "" : named ? t("\u5F85\u5904\u7406\uFF1A{0}", owed.join("\u3001")) : t("\u5F85\u5904\u7406 {0} \u9879", owed.length)];
  const build = (named, l) => {
    const parts = [l, ...tail(named)].filter((x) => x !== "");
    return parts.length === 0 && steps.length > 0 ? steps.length === 1 ? steps[0].text : t("\u5F85\u5904\u7406") : parts.join(" \xB7 ");
  };
  const room = width - cells([...options, ...steps.map((x) => x.short)].map((x) => `[${x}]`).join(" ")) - 1;
  const kind = lead?.kind ?? null;
  for (const named of [true, false]) {
    const line2 = build(named, lead?.text ?? "");
    if (cells(line2) <= room) return line2 === "" && steps.length === 0 ? null : { text: line2, options, lead: kind, steps, ...lead?.full !== void 0 ? { full: lead.full } : {} };
  }
  const leadRoom = Math.max(12, room - cells(build(false, "")) - 3);
  const line = build(false, cut(lead?.text ?? "", leadRoom));
  return line === "" && steps.length === 0 ? null : { text: cells(line) <= room ? line : cut(line, room), options, lead: kind, steps, ...lead?.full !== void 0 ? { full: lead.full } : {} };
}
function newsOf(before, now, t = ZH) {
  const out = [];
  const was = new Map((before?.prs ?? []).map((p) => [p.number, p]));
  for (const p of now.prs) {
    const w = was.get(p.number);
    if (p.failing.length > 0 && (w === void 0 || w.failing.join() !== p.failing.join())) out.push(t("#{0} \u7684 {1} \u5931\u8D25", p.number, p.failing.join("\u3001")));
    if (p.green && w !== void 0 && !w.green) out.push(t("#{0} \u5168\u7EFF", p.number));
  }
  for (const w of before?.prs ?? []) if (!now.prs.some((p) => p.number === w.number)) out.push(t("#{0} \u5DF2\u4E0D\u518D\u5F00\u7740\uFF08\u5408\u5E76\u6216\u5173\u95ED\uFF09", w.number));
  return out;
}
function pressablesFor(lead, options, t = ZH) {
  const key = lead?.key ?? "";
  const said = (label) => {
    let m;
    if ((m = /^green:(\d+)$/.exec(key)) && label === t("\u5408\u5E76")) return t("\u5408\u5E76 #{0}", m[1]);
    if ((m = /^unpushed:(.+)$/.exec(key)) && label === t("\u63A8\u9001")) return t("\u63A8\u9001 {0}", m[1]);
    if ((m = /^unpushed:(.+)$/.exec(key)) && label === t("\u6682\u4E0D")) return t("\u5148\u4E0D\u63A8\u9001 {0}\uFF0C\u7B49\u6211\u8BF4\u518D\u63A8\u3002", m[1]);
    if ((m = /^green:(\d+)$/.exec(key)) && label === t("\u6682\u4E0D")) return t("\u5148\u4E0D\u5408\u5E76 #{0}\uFF0C\u7B49\u6211\u8BF4\u518D\u5408\u3002", m[1]);
    if (key.startsWith("uncommitted:") && label === t("\u6682\u4E0D")) return t("\u5148\u4E0D\u63D0\u4EA4\uFF0C\u6539\u52A8\u5148\u7559\u7740\u3002");
    if (m = /^fail:(\d+):(.*)$/.exec(key)) {
      if (label === t("\u67E5\u770B\u65E5\u5FD7")) return t("\u770B\u4E0B #{0} \u5931\u8D25\u7684 {1} \u65E5\u5FD7", m[1], m[2].split(",").join("\u3001"));
      if (label === t("\u4FEE\u590D")) return t("\u4FEE #{0} \u5931\u8D25\u7684 {1}", m[1], m[2].split(",").join("\u3001"));
    }
    if (key.startsWith("uncommitted:") && label === t("\u63D0\u4EA4")) return t("\u63D0\u4EA4\u6539\u52A8");
    if (lead?.question !== void 0) return `${lead.question}\uFF1A${label}`;
    return label;
  };
  const confirmOf = (text) => {
    let m;
    if ((m = /^合并 #(\d+)$/.exec(text)) || (m = /^Merge #(\d+)$/.exec(text))) return { question: t("\u5408\u5E76 #{0}\uFF1F\u6B64\u64CD\u4F5C\u4E0D\u53EF\u64A4\u9500\u3002", m[1]), yes: t("\u5408\u5E76") };
    if ((m = /^推送 (.+)$/.exec(text)) || (m = /^Push (.+)$/.exec(text))) return { question: t("\u63A8\u9001 {0}\uFF1F\u63D0\u4EA4\u5C06\u5BF9\u4ED3\u5E93\u7684\u5176\u4ED6\u4EBA\u53EF\u89C1\u3002", m[1]), yes: t("\u63A8\u9001") };
    return void 0;
  };
  const step = lead?.step;
  if (step !== void 0) return options.map((label, i) => ({ key: `attention-${step.index}-${i}-${label}`, label, ...i === 0 ? { primary: true } : {}, action: { op: "pick", index: step.index, answer: label } }));
  return options.map((label, i) => {
    const text = said(label);
    const confirm = confirmOf(text);
    const pr = /^green:(\d+)$/.exec(key)?.[1];
    const held = label !== t("\u6682\u4E0D") ? void 0 : pr !== void 0 ? `#${pr}` : /^unpushed:(.+)$/.exec(key)?.[1];
    const action = label === t("\u8BE6\u60C5") ? { op: "open-board", tab: "items" } : label === t("\u91CD\u8F7D\u63D2\u4EF6") ? { op: "command", command: "reload-plugins" } : {
      op: "say",
      text,
      ...confirm !== void 0 ? { confirm } : {},
      ...held !== void 0 ? { dismiss: key, toast: t("\u5DF2\u6682\u7F13 {0}\uFF0C\u53EF\u5728\u770B\u677F\u300C\u5DF2\u6682\u7F13\u300D\u91CC\u6062\u590D", held) } : {},
      // An answer to a registered question is a decision the person made: recorded as such when pressed (a deferral is none).
      ...lead?.question !== void 0 && !isDeferral(label) ? { decisions: [text] } : {}
    };
    return { key: `attention-${i}-${label}`, label, ...i === 0 && label !== t("\u6682\u4E0D") && label !== t("\u8BE6\u60C5") ? { primary: true } : {}, action };
  });
}
function openAfter(asks, picks, said) {
  const lines = said.split(/\r?\n/).map((l) => l.trim());
  return asks.filter((q, i) => (picks[i] ?? null) === null && !lines.some((l) => l.startsWith(`${q.question}\uFF1A`) || l.startsWith(`${q.question}:`)));
}
function isStepButton(s) {
  return s.options.length > 0 && /^(green|unpushed|uncommitted):|^reload$/.test(s.key);
}
function stepPressables(steps, t = ZH) {
  return steps.map((s) => {
    if (s.key === "reload") return { key: "step-reload", label: s.short, action: { op: "command", command: "reload-plugins" } };
    const m = /^green:(\d+)$/.exec(s.key);
    const confirm = m !== null ? { question: t("\u5408\u5E76 #{0}\uFF1F\u6B64\u64CD\u4F5C\u4E0D\u53EF\u64A4\u9500\u3002", m[1]), yes: t("\u5408\u5E76") } : s.key.startsWith("unpushed:") ? { question: t("\u63A8\u9001 {0}\uFF1F\u63D0\u4EA4\u5C06\u5BF9\u4ED3\u5E93\u7684\u5176\u4ED6\u4EBA\u53EF\u89C1\u3002", s.key.slice("unpushed:".length)), yes: t("\u63A8\u9001") } : void 0;
    return { key: `step-${s.key}`, label: s.short, action: { op: "say", text: s.short, ...confirm !== void 0 ? { confirm } : {} } };
  });
}
function picksText(asks, picks) {
  return asks.map((a, i) => `${a}\uFF1A${picks[i] ?? ""}`).join("\n");
}
function queuedSent(queued, said) {
  return queued.flatMap((q) => q.entered ? [q] : q.text.trim() === said.trim() ? [{ ...q, entered: true }] : q.sent === true ? [q] : []);
}
function spokenOf(action) {
  return action.op === "say" ? action.text : action.op === "command" ? `/${action.command}` : void 0;
}
function pressedOf(actions, queued) {
  for (const a of actions) {
    const said = spokenOf(a.action);
    const q = said === void 0 ? void 0 : queued.find((x) => x.text === said);
    if (q !== void 0) return q;
  }
  return void 0;
}
function pendingNote(q, t = ZH) {
  return q.entered ? t("\u8FDB\u884C\u4E2D {0}", q.text) : q.sent === true ? t("\u6392\u961F\u4E2D {0}", q.text) : t("\u56DE\u8F66\u53D1\u9001 {0}", q.text);
}
function nowRows(o) {
  const t = o.t ?? ZH;
  const rows = [];
  const settle = (actions) => {
    const q = pressedOf(actions, o.queued ?? []);
    return q === void 0 ? { actions, detail: [] } : { actions: [], detail: [pendingNote(q, t)] };
  };
  const asked = o.asked ?? [];
  asked.forEach((a, i) => {
    const step = asked.length >= 2 ? { index: i, of: asked.length } : void 0;
    const lead = { key: `ask:${a.question}`, kind: "ask", text: a.question, options: [...a.options], question: a.question, ...step !== void 0 ? { step } : {} };
    const picked = step !== void 0 ? o.picks?.[i] ?? null : null;
    rows.push({ kind: "card", key: `now-ask-${i}`, icon: "ask", verb: t("\u51B3\u5B9A"), title: clip(a.question, WHOLE), ...picked !== null ? { actions: [], detail: [t("\u5DF2\u9009\uFF1A{0}", picked)] } : settle(pressablesFor(lead, lead.options, t)) });
  });
  for (const s of o.standing) {
    const lead = { key: s.key, kind: s.kind, text: s.text, options: s.options };
    rows.push({ kind: "card", key: `now-${s.key}`, icon: s.kind === "broken" ? "warn" : s.key.startsWith("green:") ? "done" : "ask", verb: s.kind === "broken" ? t("\u51FA\u9519") : "", title: s.text.replace(/^✗\s*/, ""), ...settle(pressablesFor(lead, s.options, t)) });
  }
  return rows.length === 0 ? [] : [{ kind: "section", key: "now", text: t("\u6B64\u523B") }, ...rows];
}

// src/shell/board-state.ts
var TURNS_SHOWN = 30;
function slot(key, initial) {
  return Object.freeze({ ref: Object.freeze({ plugin: "gemworks", key }), initial });
}
function read($, slot2) {
  return $.state.read(slot2);
}
function update($, slot2, change) {
  return $.state.update(slot2, change);
}
var lensesSlot = slot("lenses", null);
var critiqueToldSlot = slot("critiqueTold", []);
var renameToldSlot = slot("renameTold", []);
var critiqueAgentsSlot = slot("critiqueAgents", null);
var critiqueRunsSlot = slot("critiqueRuns", null);
var critiqueHeldSlot = slot("critiqueHeld", []);
var outwardSlot = slot("outward", null);
var madeOnlineSlot = slot("madeOnline", []);
var shellSlot = slot("shell", null);
var problemSlot = slot("problem", null);
var nodeSlot = slot("node", null);
var rootSlot = slot("root", null);
var runsSlot = slot("runs", []);
var deliveredSlot = slot("delivered", null);
var toldSlot = slot("told", false);
var composedSlot = slot("composed", false);
var composeCutSlot = slot("composeCut", null);
var lastFileSlot = slot("lastFile", null);
var boardSlot = slot("board", null);
var tabSlot = slot("tab", HOME_TAB);
var doneOpenSlot = slot("doneOpen", false);
var droppedOpenSlot = slot("droppedOpen", false);
var heldOpenSlot = slot("heldOpen", false);
var artifactMenuSlot = slot("artifactMenu", null);
var docsOpenSlot = slot("docsOpen", false);
var madeAllSlot = slot("madeAll", null);
var madeViewSlot = slot("madeView", MADE_VIEW);
var madeElsewhereSlot = slot("madeElsewhere", []);
var madeHereSlot = slot("madeHere", []);
var notMadeSlot = slot("notMade", []);
var askedSlot = slot("asked", []);
var leftAsksSlot = slot("leftAsks", []);
var answeredSlot = slot("answered", []);
var flowStateSlot = slot("flowState", null);
var flowSwitchSlot = slot("flowSwitch", false);
var toolQuerySlot = slot("toolQuery", "");
var toolMenuSlot = slot("toolMenu", null);
var toolNamingSlot = slot("toolNaming", null);
var toolsOpenSlot = slot("toolsOpen", []);
var usageBookSlot = slot("usageBook", null);
var usagePendingSlot = slot("usagePending", {});
var dismissedSlot = slot("dismissed", null);
var judgedSlot = slot("judged", null);
var todoSlot = slot("todo", null);
var boardProblemSlot = slot("boardProblem", null);
var setupSlot = slot("setup", null);
var startedAtSlot = slot("startedAt", null);
var passesSlot = slot("passes", []);
var preferPassedSlot = slot("preferPassed", []);
var promptsSlot = slot("prompts", []);
var sessionLineSlot = slot("sessionLine", []);
var sessionFlowSlot = slot("sessionFlow", null);
var sessionRunsSlot = slot("sessionRuns", []);
var filterSlot = slot("filter", "all");
var expandedSlot = slot("expanded", null);
var evidenceSlot = slot("evidence", null);
var dialogSlot = slot("dialog", null);
var settingsSlot = slot("settings", null);
var notifiedSlot = slot("notified", {});
var seenInboxSlot = slot("seenInbox", null);
var notifiedWaitingSlot = slot("notifiedWaiting", []);
var localeSlot = slot("locale", null);
var workflowsSlot = slot("workflows", null);
var shareSlot = slot("share", { what: "status", how: "copy", strip: true });
var versionSlot = slot("version", null);
var engineSlot = slot("engine", null);
var engineGapSlot = slot("engineGap", []);
var attentionSlot = slot("attention", null);
var factsSlot = slot("facts", null);
var factsAtReplySlot = slot("factsAtReply", null);
var reloadSlot = slot("reload", false);
var hostSlot = slot("host", null);
var browserSlot = slot("browser", null);
var clientsSlot = slot("clients", []);
var originSlot = slot("origin", null);
var queuedSlot = slot("queued", []);
var sessionsDirSlot = slot("sessionsDir", null);
var boundSlot = slot("bound", null);
var projectSessionsSlot = slot("projectSessions", []);
var openSessionSlot = slot("openSession", null);
var initSlot = slot("init", null);
var sessionsAllSlot = slot("sessionsAll", false);
var decisionsShownSlot = slot("decisionsShown", 20);
var turnsShownSlot = slot("turnsShown", TURNS_SHOWN);
var pickedSlot = slot("picked", []);
var tidyingSlot = slot("tidying", false);
var memorySlot = slot("memory", null);
var memoryGroupSlot = slot("memoryGroup", null);
var memoryMenuSlot = slot("memoryMenu", null);
var memoryEditSlot = slot("memoryEdit", null);
var memoryShownSlot = slot("memoryShown", 10);
var decisionsSeenSlot = slot("decisionsSeen", null);
var committedSlot = slot("committed", false);
var expandedTurnSlot = slot("expandedTurn", null);
var exportedSlot = slot("exported", null);
var exportedForSlot = slot("exportedFor", null);
var coachFlowsSlot = slot("coachFlows", null);
var coachFocusSlot = slot("coachFocus", null);
var workOpenSlot = slot("workOpen", []);
var practicesSlot = slot("practices", null);
var pressedSlot = slot("pressed", []);
var correctionsSlot = slot("corrections", null);
var memoryAskedSlot = slot("memoryAsked", false);
var manualExpandedSlot = slot("manualExpanded", null);
var manualMenuSlot = slot("manualMenu", null);
var manualAnywhereSlot = slot("manualAnywhere", 0);
var workUnfoldedSlot = slot("workUnfolded", null);
var triageFoldedSlot = slot("triageFolded", []);
var triageGroupsFoldedSlot = slot("triageGroupsFolded", []);
var triageChoicesSlot = slot("triageChoices", null);
var triageDetailsSlot = slot("triageDetails", []);
var partsOpenSlot = slot("partsOpen", []);
var partsChosenSlot = slot("partsChosen", []);
var goneOnSlot = slot("goneOn", []);
var doingSlot = slot("doing", null);
var proposalsSlot = slot("proposals", null);
var rulesSlot = slot("rules", null);
var pendingRuleSlot = slot("pendingRule", null);
var sharedTextSlot = slot("sharedText", null);

// src/shell/env.ts
function envParts(o) {
  const t = o.t ?? ZH;
  const parts = [];
  if (o.host !== null) parts.push(t("\u8FD0\u884C\u4E8E {0}", o.host.name));
  const folder = (o.root ?? "").split(/[\\/]/).filter((s) => s !== "").pop();
  if (folder !== void 0) parts.push(folder);
  if (o.host?.branch !== void 0 && o.host.branch !== "") parts.push(o.host.branch);
  if (o.remote) parts.push(t("\u8FDC\u7A0B\u63A7\u5236"));
  return parts;
}
function remoteInPlay(o) {
  return o.surface === "mobile" || o.clients.some((c) => c.surface === "mobile") || o.origin === "bridge";
}

// src/hosts/claude-code/release-notes.ts
var MOST = 8;
function releaseNotesOf(changelog, version) {
  const lines = changelog.replace(/\r\n?/g, "\n").split("\n");
  const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (start < 0) return [];
  const entries = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    if (/^[-*] /.test(line)) entries.push(line.slice(2).trim());
    else if (/^\s+\S/.test(line) && entries.length > 0) entries[entries.length - 1] += ` ${line.trim()}`;
  }
  return entries.slice(0, MOST).map((e) => {
    const plain = e.replace(/^\*\*[^*]+\*\*:\s*/, "").replace(/\*\*|`/g, "");
    const end = plain.search(/[.。](\s|$)/);
    return end < 0 ? plain : plain.slice(0, end + 1);
  });
}

// src/hosts/claude-code/brand.ts
var LOCKUP_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 694.43 111.96" width="694" height="112"><title>',
  'Gemworks</title><path fill="#06b6d4" fill-rule="nonzero" d="M19.33 12.00L60.38 12.00L95.56 ',
  '55.98L77.97 55.98L50.12 26.66L31.06 26.66L54.51 55.98L36.92 55.98L12.00 26.66L12.00 19.33Z"/><path ',
  'fill="#8b5cf6" fill-rule="nonzero" d="M19.33 99.96L60.38 99.96L95.56 55.98L77.97 55.98L50.12 ',
  '85.30L31.06 85.30L54.51 55.98L36.92 55.98L12.00 85.30L12.00 92.63Z"/><path fill="#67e8f9" ',
  'fill-rule="nonzero" d="M36.92 55.98L45.72 44.25L54.51 55.98L45.72 67.71Z"/><path fill="#0ea5e9" ',
  'fill-rule="nonzero" d="M31.06 48.65L45.72 44.25L36.92 55.98Z"/><path fill="#6366f1" ',
  'fill-rule="nonzero" d="M31.06 63.31L45.72 67.71L36.92 55.98Z"/><path fill="#67e8f9" ',
  'fill-rule="nonzero" d="M77.97 55.98L86.76 44.25L95.56 55.98L86.76 67.71Z"/><path fill="#0ea5e9" ',
  'fill-rule="nonzero" d="M72.10 48.65L86.76 44.25L77.97 55.98Z"/><path fill="#6366f1" ',
  'fill-rule="nonzero" d="M72.10 63.31L86.76 67.71L77.97 55.98Z"/><path fill="#06b6d4" ',
  'fill-rule="nonzero" d="M156.59 99.96Q147.59 99.96 139.61 96.60Q131.63 93.24 125.75 87.30Q119.87 ',
  "81.36 116.51 73.44Q113.15 65.52 113.15 56.40Q113.15 47.28 116.57 39.42Q119.99 31.56 125.99 ",
  "25.62Q131.99 19.68 140.09 16.38Q148.19 13.08 157.55 13.08Q168.23 13.08 176.99 17.04Q185.75 21.00 ",
  "191.51 27.96L180.35 39.12Q176.27 33.72 170.45 30.96Q164.63 28.20 157.43 28.20Q149.39 28.20 143.15 ",
  "31.74Q136.91 35.28 133.43 41.64Q129.95 48.00 129.95 56.40Q129.95 64.80 133.43 71.22Q136.91 77.64 ",
  "142.91 81.24Q148.91 84.84 156.59 84.84Q164.51 84.84 170.15 81.84Q175.79 78.84 178.79 73.08Q181.79 ",
  "67.32 181.79 59.04L192.47 66.36L155.27 65.88L155.27 51.84L198.47 51.84L198.47 54.24Q198.47 69.24 ",
  '193.13 79.44Q187.79 89.64 178.37 94.80Q168.95 99.96 156.59 99.96Z"/><path fill="#06b6d4" ',
  'fill-rule="nonzero" d="M234.71 99.84Q225.59 99.84 218.51 95.94Q211.43 92.04 207.29 85.20Q203.15 ',
  "78.36 203.15 69.60Q203.15 60.96 207.17 54.18Q211.19 47.40 218.15 43.38Q225.11 39.36 233.63 ",
  "39.36Q242.03 39.36 248.45 43.14Q254.87 46.92 258.53 53.46Q262.19 60.00 262.19 68.28Q262.19 69.84 ",
  "262.01 71.46Q261.83 73.08 261.35 75.12L212.63 75.24L212.63 63.48L254.03 63.36L247.67 68.28Q247.43 ",
  "63.12 245.81 59.64Q244.19 56.16 241.13 54.30Q238.07 52.44 233.63 52.44Q228.95 52.44 225.47 ",
  "54.54Q221.99 56.64 220.13 60.42Q218.27 64.20 218.27 69.36Q218.27 74.64 220.25 78.54Q222.23 82.44 ",
  "225.95 84.54Q229.67 86.64 234.59 86.64Q239.03 86.64 242.63 85.14Q246.23 83.64 248.87 80.64L258.11 ",
  '89.88Q253.91 94.80 247.85 97.32Q241.79 99.84 234.71 99.84Z"/><path fill="#06b6d4" ',
  'fill-rule="nonzero" d="M269.51 98.64L269.51 40.68L285.23 40.68L285.23 98.64L269.51 98.64ZM307.31 ',
  "98.64L307.31 64.44Q307.31 59.40 304.13 56.58Q300.95 53.76 296.27 53.76Q293.15 53.76 290.63 ",
  "55.02Q288.11 56.28 286.67 58.68Q285.23 61.08 285.23 64.44L279.11 61.44Q279.11 54.72 282.05 ",
  "49.80Q284.99 44.88 290.03 42.18Q295.07 39.48 301.43 39.48Q307.43 39.48 312.35 42.18Q317.27 44.88 ",
  "320.15 49.74Q323.03 54.60 323.03 61.44L323.03 98.64L307.31 98.64ZM345.11 98.64L345.11 64.44Q345.11 ",
  "59.40 341.93 56.58Q338.75 53.76 334.07 53.76Q331.07 53.76 328.49 55.02Q325.91 56.28 324.47 ",
  "58.68Q323.03 61.08 323.03 64.44L314.03 62.28Q314.51 55.32 317.75 50.22Q320.99 45.12 326.27 ",
  "42.30Q331.55 39.48 338.03 39.48Q344.51 39.48 349.67 42.18Q354.83 44.88 357.83 49.92Q360.83 54.96 ",
  '360.83 61.92L360.83 98.64L345.11 98.64Z"/><path fill="#8b5cf6" fill-rule="nonzero" d="M386.87 ',
  "98.64L365.15 40.68L380.99 40.68L395.15 82.80L390.35 82.92L404.87 40.68L416.27 40.68L430.79 ",
  "82.92L425.99 82.80L440.15 40.68L455.99 40.68L434.39 98.64L422.99 98.64L408.35 58.56L412.79 ",
  '58.56L398.15 98.64L386.87 98.64Z"/><path fill="#8b5cf6" fill-rule="nonzero" d="M488.75 99.84Q479.99 ',
  "99.84 472.97 95.82Q465.95 91.80 461.81 84.90Q457.67 78.00 457.67 69.48Q457.67 60.96 461.75 ",
  "54.18Q465.83 47.40 472.91 43.38Q479.99 39.36 488.63 39.36Q497.51 39.36 504.53 43.38Q511.55 47.40 ",
  "515.63 54.18Q519.71 60.96 519.71 69.48Q519.71 78.00 515.63 84.90Q511.55 91.80 504.53 95.82Q497.51 ",
  "99.84 488.75 99.84ZM488.63 85.20Q493.07 85.20 496.49 83.22Q499.91 81.24 501.77 77.70Q503.63 74.16 ",
  "503.63 69.60Q503.63 65.04 501.71 61.56Q499.79 58.08 496.43 56.10Q493.07 54.12 488.63 54.12Q484.31 ",
  "54.12 480.95 56.10Q477.59 58.08 475.67 61.56Q473.75 65.04 473.75 69.60Q473.75 74.16 475.67 ",
  '77.70Q477.59 81.24 480.95 83.22Q484.31 85.20 488.63 85.20Z"/><path fill="#8b5cf6" ',
  'fill-rule="nonzero" d="M527.51 98.64L527.51 40.80L543.35 40.80L543.35 98.64L527.51 98.64ZM543.35 ',
  "66.48L536.87 61.80Q538.43 51.36 543.71 45.48Q548.99 39.60 558.47 39.60Q562.79 39.60 566.03 ",
  "40.92Q569.27 42.24 571.91 45.12L562.31 56.76Q560.87 55.32 558.95 54.54Q557.03 53.76 554.51 ",
  '53.76Q549.47 53.76 546.41 56.94Q543.35 60.12 543.35 66.48Z"/><path fill="#8b5cf6" ',
  'fill-rule="nonzero" d="M614.51 98.64L591.95 68.76L614.27 40.80L632.39 40.80L606.23 72.00L606.83 ',
  "64.92L633.47 98.64L614.51 98.64ZM577.43 98.64L577.43 12.00L593.27 12.00L593.27 98.64L577.43 ",
  '98.64Z"/><path fill="#8b5cf6" fill-rule="nonzero" d="M658.79 99.96Q653.75 99.96 649.01 98.70Q644.27 ',
  "97.44 640.25 94.98Q636.23 92.52 633.35 89.28L642.59 79.92Q645.59 83.28 649.61 85.08Q653.63 86.88 ",
  "658.43 86.88Q662.27 86.88 664.31 85.68Q666.35 84.48 666.35 82.32Q666.35 79.80 664.25 78.48Q662.15 ",
  "77.16 658.79 76.14Q655.43 75.12 651.77 74.04Q648.11 72.96 644.75 71.10Q641.39 69.24 639.29 ",
  "65.88Q637.19 62.52 637.19 57.36Q637.19 51.84 639.95 47.82Q642.71 43.80 647.75 41.52Q652.79 39.24 ",
  "659.63 39.24Q666.83 39.24 672.77 41.76Q678.71 44.28 682.43 49.20L673.19 58.56Q670.55 55.32 667.07 ",
  "53.88Q663.59 52.44 659.99 52.44Q656.39 52.44 654.53 53.58Q652.67 54.72 652.67 56.76Q652.67 58.92 ",
  "654.71 60.18Q656.75 61.44 660.11 62.34Q663.47 63.24 667.13 64.44Q670.79 65.64 674.15 67.62Q677.51 ",
  '69.60 679.61 72.96Q681.71 76.32 681.71 81.84Q681.71 90.12 675.53 95.04Q669.35 99.96 658.79 99.96Z"/>',
  "</svg>"
].join("");
var HEADER_LOCKUP = { width: Math.round(18 * 694.43 / 111.96), height: 18 };

// src/shell/board-app.ts
var nativePath = (path) => path.includes("\\") ? path.replace(/\//g, "\\") : path;
function fullPath(typed, home, root) {
  const s = typed.trim();
  return nativePath(/^~(?:$|[\\/])/.test(s) && home !== void 0 ? `${home}${s.slice(1)}` : !/^(?:[\\/]|[A-Za-z]:[\\/])/.test(s) && root !== null ? `${root}/${s}` : s);
}
async function pickSessionExport($, t, home, root) {
  let own = "";
  try {
    own = await $.session.id();
  } catch {
  }
  const geml = await gemlDir($);
  const dirs = [
    ...home !== void 0 ? [[`${home}/.gemworks/exports`, "~/.gemworks/exports"]] : [],
    ...geml !== null ? [[`${geml}/exports`, ".geml/exports"]] : [],
    ...home !== void 0 ? [[`${home}/Downloads`, "~/Downloads"], [`${home}/Desktop`, "~/Desktop"]] : []
  ];
  const files = (await Promise.all(dirs.map(async ([dir, where]) => {
    try {
      return [...await $.fs.list(dir)].filter((en) => en.kind === "file" && /^session-.+\.geml$/.test(en.name)).map((en) => ({ path: nativePath(`${dir}/${en.name}`), where, mtimeMs: en.mtimeMs }));
    } catch {
      return [];
    }
  }))).flat().sort((a, b) => b.mtimeMs - a.mtimeMs);
  const offered = [];
  const seen = /* @__PURE__ */ new Set();
  for (const f of files) {
    if (offered.length === 4) break;
    const of = sessionExportOf(await $.fs.read(f.path).then(String, () => ""));
    if (of === void 0 || of.session === own || seen.has(of.session)) continue;
    seen.add(of.session);
    const said = t("{0} \xB7 {1} \u8F6E \xB7 {2}", of.first !== void 0 ? `\u300C${of.first}\u300D` : of.session.slice(0, 8), of.turns, of.project ?? f.where);
    const label = offered.some((o) => o.label === said) ? `${said} \xB7 ${of.session.slice(0, 8)}` : said;
    offered.push({ path: f.path, label });
  }
  if (offered.length === 0) {
    $.ui.toast(t("\u6CA1\u627E\u5230\u5BFC\u51FA\u7684\u4F1A\u8BDD\uFF08\u627E\u8FC7 ~/.gemworks/exports/\u3001.geml/exports/\u3001\u4E0B\u8F7D\u3001\u684C\u9762\uFF09"));
    return void 0;
  }
  const options = [...offered.map((o) => o.label), ...offered.length < 2 ? [t("\u53D6\u6D88")] : []];
  let answer;
  try {
    answer = (await $.ui.ask(t("\u628A\u54EA\u4E2A\u5BFC\u51FA\u7684\u4F1A\u8BDD\u63A5\u5230\u672C\u4F1A\u8BDD\uFF1F"), { options, header: t("\u5BFC\u5165") })).trim();
  } catch {
    return void 0;
  }
  const picked = offered.find((o) => o.label === answer);
  if (picked !== void 0) return picked.path;
  const typed = pathTyped(answer);
  return typed !== void 0 ? fullPath(typed, home, root) : void 0;
}
async function carryOn($, t, path, of) {
  let own = "";
  try {
    own = await $.session.id();
  } catch {
  }
  if (of.session === own) {
    $.ui.toast(t("\u8FD9\u662F\u672C\u4F1A\u8BDD\u81EA\u5DF1\u7684\u5BFC\u51FA"));
    return;
  }
  const text = `${t('\u63A5\u7740\u4F1A\u8BDD {0} \u5F80\u4E0B\u505A\uFF0C\u5B83\u5BFC\u51FA\u7684\u63D0\u95EE\u3001\u56DE\u7B54\u548C\u51B3\u5B9A\uFF1A@"{1}"', of.session.slice(0, 8), path)}
`;
  const filled = await $.prompt.fill({ text, mode: "insert", as: "draft" }).catch(() => void 0);
  $.ui.toast(filled?.isFilled === true ? told($, t, "\u5DF2\u653E\u8FDB\u8F93\u5165\u6846\uFF0C\u8865\u4E0A\u63A5\u4E0B\u6765\u8981\u505A\u7684\u518D\u53D1\u51FA", text, true) : t("\u653E\u4E0D\u8FDB\u8F93\u5165\u6846"));
}
async function fillPrompt($, text, mode = "insert") {
  const filled = await $.prompt.fill({ text, mode }).catch(() => void 0);
  return filled?.isFilled === true;
}
function told($, t, inBox, text, draft = false) {
  if ($.can.fill) return t(inBox);
  return draft ? t("\u5DF2\u4EA4\u7ED9\u6A21\u578B\uFF0C\u4F60\u53D1\u4E0B\u4E00\u6761\u6D88\u606F\u65F6\u5B83\u4F1A\u770B\u5230") : t("\u5DF2\u5728\u5BF9\u8BDD\u91CC\u66FF\u4F60\u8BF4\uFF1A\u300C{0}\u300D", promptLine(text, 30));
}
var PRESS_CONSENT = "Pressed an option on the gemworks board";
async function handOn($, t, text, before) {
  if (!$.can.fill) {
    if (!await readFirst($, t, text)) return false;
    if (!await fillPrompt($, text)) {
      $.ui.toast(t("\u653E\u4E0D\u8FDB\u8F93\u5165\u6846"));
      return false;
    }
    await before?.("said");
    return "said";
  }
  const submit = $.prompt.submit;
  if (submit !== void 0) {
    await before?.("sent");
    try {
      await submit({ text, consent: PRESS_CONSENT });
      return "sent";
    } catch {
      if (await fillPrompt($, text)) {
        await before?.("filled");
        $.ui.toast(t("\u6CA1\u80FD\u76F4\u63A5\u53D1\u51FA\uFF0C\u5DF2\u653E\u8FDB\u8F93\u5165\u6846\uFF0C\u56DE\u8F66\u53D1\u51FA"));
        return "filled";
      }
      await before?.("none");
      $.ui.toast(t("\u653E\u4E0D\u8FDB\u8F93\u5165\u6846"));
      return false;
    }
  }
  if (!await fillPrompt($, text)) {
    $.ui.toast(t("\u653E\u4E0D\u8FDB\u8F93\u5165\u6846"));
    return false;
  }
  await before?.("filled");
  return "filled";
}
function handedToast($, t, how, text) {
  return how === "sent" ? t("\u5DF2\u4EA4\u7ED9\u6A21\u578B\uFF0C\u7ED3\u679C\u770B\u5BF9\u8BDD") : told($, t, "\u5DF2\u653E\u8FDB\u8F93\u5165\u6846\uFF0C\u56DE\u8F66\u4EA4\u7ED9\u6A21\u578B", text);
}
async function readFirst($, t, text) {
  const say = t("\u8BF4\u51FA\u53BB");
  try {
    return (await $.ui.ask(t("\u66FF\u4F60\u5728\u5BF9\u8BDD\u91CC\u8BF4\u4E0B\u9762\u8FD9\u6BB5\u8BDD\uFF1A\n\n{0}", text), { options: [say, t("\u4E0D\u8BF4")], header: t("\u66FF\u4F60\u8BF4") })).trim() === say;
  } catch {
    return false;
  }
}
async function pressSay($, t, text, decided = [], before) {
  const how = await handOn($, t, text, async (h) => {
    await update($, pressedSlot, (was) => [...(was ?? []).filter((p) => p.text !== text), ...h === "sent" || h === "filled" ? [{ text, decisions: [...decided], ...h === "sent" ? { sent: true } : {} }] : []]);
    await before?.(h);
  });
  if (how === "said") $.ui.toast(told($, t, "", text));
  return how;
}
var CAPTURE_MS = 10 * 60 * 1e3;
async function capture($, platform) {
  let why = "";
  for (const c of capturesFor(platform)) {
    try {
      await $.process.run(c.argv, { timeoutMs: CAPTURE_MS });
      return;
    } catch (err) {
      why = reasonOf(err);
      if (/still running|timed out/i.test(why)) return;
    }
  }
  $.ui.toast(captureFailed(platform, why, await wordsNow($)));
}
async function act($, action, surface) {
  if (["practice-layer", "practice-share", "practice-claude-md", "flow-share", "flow-export", "manual-open", "manual-anywhere"].includes(action.op)) await update($, manualMenuSlot, () => null);
  switch (action.op) {
    case "manual-menu":
      await update($, manualMenuSlot, () => action.key);
      return;
    case "coach-go": {
      await update($, coachFocusSlot, () => ({ flow: action.flow, id: action.id }));
      await update($, tabSlot, () => "flow");
      return;
    }
    // A step the person judges, pressed on its row: into this session's record at once; said too when the item is this session's, so the turn hears it.
    case "work-meet":
    case "work-hold":
    case "work-take":
    case "work-close": {
      const items = await freshWorkItems($);
      const item = items.find((i) => i.id === action.id);
      const flow = (await coachFlowsKept($)).find((f) => f.name === item?.flow);
      if (item === void 0 || flow === void 0 && action.op === "work-meet") return;
      const at = await nowIso($);
      const fixing = action.op === "work-close" && action.status === "done" && flow !== void 0 ? items.filter((i) => i.parent === item.id && i.status === "open") : [];
      const made = fixing.length > 0 ? takenOut(items, fixing, at, await wordsNow($)) : void 0;
      await appendOwn($, (so) => [
        action.op === "work-meet" && flow !== void 0 ? pressEvent(item, flow, action.step, action.yes, at, currentTurn(so), action.label, action.to) : action.op === "work-take" ? closeEvent(item, "open", at, currentTurn(so)) : action.op === "work-close" ? closeEvent(item, action.status, at, currentTurn(so)) : holdEvent(item, action.op === "work-hold" ? action.held : false, at, currentTurn(so)),
        ...made !== void 0 && flow !== void 0 ? takeOutEvents(fixing, flow, made, at, currentTurn(so)) : []
      ]);
      await loadProjectSessions($);
      signoffAfter($, made !== void 0 ? [item.id, made.id] : [item.id]);
      if (action.op === "work-meet" && item.session === await $.session.id().catch(() => "")) {
        const step = flow?.states.find((s) => s.id === action.step)?.title ?? action.step;
        await act($, { op: "say", text: `${item.title} \xB7 ${step}\uFF1A${action.label}` }, surface);
      }
      return;
    }
    // The person's word on findings of a critique: the items made of those taken or left for later, the critique step
    // met once every finding has it (core/critique.ts triageEvents); the sheet says each word.
    case "critique-pick": {
      await loadProjectSessions($);
      const waiting = await triageOf($, action.item);
      const flow = (await coachFlowsKept($)).find((f) => f.name === waiting?.item.flow);
      if (waiting === void 0 || flow === void 0 || waiting.critique.at !== action.critique) return;
      const at = await nowIso($);
      const stamp = Date.parse(at).toString(36).slice(-6);
      await appendOwn($, (so) => triageEvents(waiting.item, flow, waiting.critique, action.picks, waiting.picks, at, currentTurn(so), (n) => `${stamp}${n}`));
      await update($, triageChoicesSlot, (was) => Object.fromEntries(Object.entries(was ?? {}).filter(([k]) => !k.startsWith(`${action.item}:`))));
      await loadProjectSessions($);
      signoffAfter($, [action.item]);
      return;
    }
    // 好，做吧: the step is sent (or, where the host sends nothing, put in the prompt box), and the button gives way to
    // 排队中 (回车发送), so a second press does not send it twice; arrived, it counts its turn (pressSent).
    case "work-go-on": {
      await pressSay($, await wordsNow($), action.next, [], async (how) => {
        const kept = how === "none" ? [] : [{ id: action.id, next: action.next, at: action.at, wait: 0, ends: 0, filled: how !== "said", ...how === "sent" ? { sent: true } : {} }];
        await update($, goneOnSlot, (was) => [...(was ?? []).filter((g) => g.id !== action.id), ...kept]);
      });
      return;
    }
    case "manual-open": {
      const now = await read($, manualExpandedSlot);
      const first = (await workItems($)).filter((i) => i.status === "open").sort((a, b) => a.at < b.at ? 1 : -1)[0]?.flow;
      const was = now ?? (first !== void 0 ? [first] : []);
      await update($, manualExpandedSlot, () => [...was.filter((f) => f !== action.flow), ...action.open ? [action.flow] : []]);
      if (action.flow === ANYWHERE_FOLDED && !action.open) await update($, manualAnywhereSlot, () => 0);
      return;
    }
    case "manual-anywhere":
      await update($, manualAnywhereSlot, () => Math.max(0, action.from));
      return;
    case "practice-delete":
    case "practice-layer":
    case "practice-everywhere": {
      const change = action.op === "practice-delete" ? { deleted: true } : action.op === "practice-everywhere" ? { everywhere: true } : { layer: action.layer };
      const res = await $.request({ op: "practice-set", id: action.id, ...change }).catch(() => void 0);
      if (res !== void 0 && res.ok && res.practices !== void 0) await update($, practicesSlot, () => res.practices);
      await loadCorrections($);
      return;
    }
    // A theme of corrections written as a practice, and linked to it at once: its card gives way to the practice's count.
    case "practice-from-theme": {
      const flows = await coachFlows($);
      await loadPractices($);
      const kept = (await practicesKept($))?.list ?? [];
      const at = await nowIso($);
      const r = newPractices([{ flow: action.flow, step: action.step, text: action.rule, why: action.why, layer: "personal" }], kept, at, "person", (n) => `p${Date.parse(at).toString(36).slice(-6)}${n}`, flows.map((f) => ({ name: f.name, steps: f.states.map((s) => s.id) })));
      const added = r.added[0];
      if (added === void 0) {
        $.ui.toast(`gemworks\uFF1A${r.errors.join("\uFF1B") || "\u6CA1\u6709\u8BB0\u4E0B"}`);
        return;
      }
      const res = await $.request({ op: "practice-add", practices: [added] }).catch(() => void 0);
      if (res === void 0 || !res.ok) {
        $.ui.toast("gemworks\uFF1A\u505A\u6CD5\u6CA1\u6709\u5199\u8FDB\u53BB");
        return;
      }
      if (res.practices !== void 0) await update($, practicesSlot, () => res.practices);
      const current = (await correctionsKept($))?.stale === false;
      const linked = current ? linkKey((res.practices?.list ?? []).filter((p) => p.deleted !== true)) : "";
      const done = await $.request({ op: "corrections-themes", answer: { assign: [], links: [{ theme: action.theme, practices: [added.id] }] }, linked }).catch(() => void 0);
      if (done !== void 0 && done.ok && done.corrections !== void 0) await update($, correctionsSlot, () => done.corrections);
      if (!current) $.clock.after(0, () => {
        void themeLedger($).catch(() => void 0);
      });
      return;
    }
    case "ledger-dismiss": {
      const res = await $.request({ op: "corrections-dismiss", key: action.key, n: action.n }).catch(() => void 0);
      if (res !== void 0 && res.ok && res.corrections !== void 0) await update($, correctionsSlot, () => res.corrections);
      return;
    }
    case "work-unfold":
      await update($, workUnfoldedSlot, () => action.id);
      return;
    // The triage's view, listed whole unless folded: an item's findings folded or not, a severity's, a word chosen before 确定.
    case "triage-open":
      await update($, triageFoldedSlot, (was) => [...(was ?? []).filter((i) => i !== action.item), ...action.open ? [] : [action.item]]);
      return;
    case "triage-group":
      await update($, triageGroupsFoldedSlot, (was) => [...(was ?? []).filter((g) => g !== action.group), ...action.open ? [] : [action.group]]);
      return;
    case "triage-detail":
      await update($, triageDetailsSlot, (was) => [...(was ?? []).filter((k) => k !== `${action.item}:${action.finding}`), ...action.open ? [`${action.item}:${action.finding}`] : []]);
      return;
    // An item's parts listed under its row or folded; a part left for later chosen or not.
    case "parts-open":
      await update($, partsOpenSlot, (was) => [...(was ?? []).filter((i) => i !== action.id), ...action.open ? [action.id] : []]);
      return;
    case "part-choose":
      await update($, partsChosenSlot, (was) => [...(was ?? []).filter((i) => i !== action.id), ...action.on ? [action.id] : []]);
      return;
    // 拿出来做: the chosen parts left for later become the parts of a new item, at its flow's first step, whose questions
    // are answered once for all of them; its title the first part's, 等 n 条.
    case "parts-take": {
      const items = await freshWorkItems($);
      const parent = items.find((i) => i.id === action.parent);
      const flow = (await coachFlowsKept($)).find((f) => f.name === parent?.flow);
      const parts = items.filter((i) => action.parts.includes(i.id) && i.parent === action.parent && i.status === "held");
      if (parent === void 0 || flow === void 0 || parts.length === 0) return;
      const at = await nowIso($);
      const made = takenOut(items, parts, at, await wordsNow($));
      await appendOwn($, (so) => takeOutEvents(parts, flow, made, at, currentTurn(so)));
      await update($, partsChosenSlot, (was) => (was ?? []).filter((i) => !action.parts.includes(i)));
      await loadProjectSessions($);
      signoffAfter($, [parent.id, made.id]);
      return;
    }
    // 放弃勾中的: the chosen parts given up; their item's sheet says so.
    case "parts-drop": {
      const parts = (await freshWorkItems($)).filter((i) => action.parts.includes(i.id) && i.parent !== void 0 && i.status !== "dropped");
      if (parts.length === 0) return;
      const at = await nowIso($);
      await appendOwn($, (so) => parts.map((p) => closeEvent(p, "dropped", at, currentTurn(so))));
      await update($, partsChosenSlot, (was) => (was ?? []).filter((i) => !action.parts.includes(i)));
      await loadProjectSessions($);
      signoffAfter($, [...new Set(parts.map((p) => p.parent))]);
      return;
    }
    // A work item's brief: written by the bridge beside the record the session writes to, and named in the prompt box; the press sends nothing.
    case "work-brief": {
      const t2 = await wordsNow($);
      const text = await briefFor($, action.id);
      const geml = await gemlDir($);
      if (text === void 0 || geml === null) {
        $.ui.toast(t2("\u7B80\u62A5\u6CA1\u6709\u751F\u6210"));
        return;
      }
      const res = await $.request({ op: "brief", id: action.id, text, geml });
      const path = res?.ok === true ? res.brief : void 0;
      if (path === void 0) {
        $.ui.toast(t2("\u7B80\u62A5\u6CA1\u6709\u751F\u6210"));
        return;
      }
      const said = `${t2('\u7167\u8FD9\u4EFD\u7B80\u62A5\u505A\uFF1A@"{0}"', path)}
`;
      const filled = await $.prompt.fill({ text: said, mode: "insert", as: "draft" }).catch(() => void 0);
      $.ui.toast(filled?.isFilled === true ? told($, t2, "\u5DF2\u653E\u8FDB\u8F93\u5165\u6846\uFF0C\u8865\u4E0A\u63A5\u4E0B\u6765\u8981\u505A\u7684\u518D\u53D1\u51FA", said, true) : t2("\u7B80\u62A5\u5DF2\u5199\u5230 {0}", path));
      return;
    }
    case "triage-choose":
      await update($, triageChoicesSlot, (was) => ({ ...was ?? {}, [`${action.item}:${action.finding}`]: action.verdict }));
      return;
    // A work item's prompts: the sessions tab, showing only the turns that moved it.
    case "session-item":
      await update($, sessionFlowSlot, () => action.id);
      if (action.id !== null) await update($, tabSlot, () => "sessions");
      return;
    // A proposal answered: accepted, the flow changes (the project's own); declined, it is not proposed again.
    case "proposal-answer": {
      const list = await proposalsKept($);
      const p = list.find((x) => x.id === action.id);
      if (p === void 0) return;
      if (action.yes) {
        if (p.kind === "new-flow") await writeOwnFlow($, newFlow(p));
        else {
          const flow = (await coachFlowsKept($)).find((f) => f.name === p.flow);
          if (flow !== void 0) await writeOwnFlow($, applyToFlow(flow, p));
        }
      }
      await saveProposals($, list.map((x) => x.id === p.id ? { ...x, status: action.yes ? "accepted" : "declined" } : x));
      return;
    }
    case "proposal-skip": {
      const flow = (await coachFlowsKept($)).find((f) => f.name === action.flow);
      if (flow === void 0) return;
      if (action.yes) await writeOwnFlow($, applyToFlow(flow, { kind: "remove-step", remove: action.step }));
      const at = await nowIso($);
      const answered = { id: `k${Date.parse(at).toString(36).slice(-6)}`, kind: "remove-step", flow: action.flow, remove: action.step, why: "", at, by: "gemworks", status: action.yes ? "accepted" : "declined" };
      await saveProposals($, [...await proposalsKept($), answered]);
      return;
    }
    // 改成规定: the model is asked, as the person's words, to write the rule; the rule tool takes it for this practice only.
    case "practice-rule": {
      const practice = ((await practicesKept($))?.list ?? []).find((x) => x.id === action.id);
      const flow = (await coachFlowsKept($)).find((f) => f.name === practice?.flow);
      if (practice === void 0 || flow === void 0) return;
      await update($, pendingRuleSlot, () => practice.id);
      await act($, { op: "say", text: ruleAsk(practice, flow.title, flow.states.find((st) => st.id === practice.step)?.title ?? practice.step) }, surface);
      return;
    }
    // A flow shared with the team: its route (when the project changed it), its rules and its practices, into the repository's .gemworks/; the person commits.
    case "flow-share": {
      const repo = await read($, rootSlot);
      const geml = await gemlDir($);
      const flow = (await coachFlowsKept($)).find((f) => f.name === action.flow);
      if (repo === null || geml === null || flow === void 0) return;
      const t2 = await wordsNow($);
      if (flow.diff !== void 0) await $.fs.write(`${repo}/.gemworks/flows/${flow.name}.geml`, flowText(flow));
      const rules = await rulesKept($);
      const mine = rules.filter((r) => r.flow === flow.name && r.layer === "project");
      if (mine.length > 0) {
        const teamText = await $.fs.read(`${repo}/.gemworks/rules.geml`).then(String, () => "");
        await $.fs.write(`${repo}/.gemworks/rules.geml`, rulesText([...parseRules(teamText, "team"), ...mine.map((r) => ({ ...r, layer: "team" }))]));
        await saveRules($, rules.map((r) => mine.includes(r) ? { ...r, layer: "team" } : r));
      }
      const ids = ((await practicesKept($))?.list ?? []).filter((p) => p.flow === flow.name && p.layer === "project" && p.deleted !== true).map((p) => p.id);
      if (ids.length > 0) {
        const res = await $.request({ op: "practice-share", ids }).catch(() => void 0);
        if (res !== void 0 && res.ok && res.practices !== void 0) await update($, practicesSlot, () => res.practices);
      }
      await loadGrowth($);
      $.ui.toast(t2("\u5DF2\u5199\u8FDB .gemworks/\uFF0C\u63D0\u4EA4\u7531\u4F60"));
      return;
    }
    case "flow-export": {
      const geml = await gemlDir($);
      const flow = (await coachFlowsKept($)).find((f) => f.name === action.flow);
      if (geml === null || flow === void 0) return;
      const file = `${geml}/exports/flow-${flow.name}.geml`;
      await $.fs.write(file, exportText(flow, (await practicesKept($))?.list ?? [], await rulesKept($)));
      $.ui.toast((await wordsNow($))("\u5DF2\u5BFC\u51FA {0}", file));
      return;
    }
    case "practice-share": {
      const res = await $.request({ op: "practice-share", ids: [action.id] }).catch(() => void 0);
      if (res !== void 0 && res.ok && res.practices !== void 0) await update($, practicesSlot, () => res.practices);
      $.ui.toast((await wordsNow($))("\u5DF2\u5199\u8FDB .gemworks/\uFF0C\u63D0\u4EA4\u7531\u4F60"));
      return;
    }
    case "practice-claude-md": {
      const practice = ((await practicesKept($))?.list ?? []).find((x) => x.id === action.id);
      if (practice === void 0) return;
      await act($, { op: "say", text: (await wordsNow($))("\u628A\u505A\u6CD5\u300C{0}\u300D\u5199\u8FDB CLAUDE.md\uFF1A\u5B83\u6BCF\u8F6E\u90FD\u8981\u7528\u3002\u5148\u628A\u6539\u52A8\u7ED9\u6211\u770B\uFF0C\u6211\u6279\u4E86\u518D\u5199\uFF1B\u5199\u597D\u540E\u7528 practice \u5DE5\u5177\u8BB0\u4E00\u6761 ref \u6307\u5411\u90A3\u4E00\u6BB5\u3002", practice.text) }, surface);
      return;
    }
    // A file imported, whichever gemworks export it is: one reader for every press that imports (the flow tab's field,
    // the sessions tab's 导入, which picks the file first). A session's export is carried on from in this session; a
    // flow's, or every flow in another project's .gemworks/flows, is a reference whose steps the project lacks are
    // offered back.
    case "import-file": {
      const t2 = await wordsNow($);
      const home = await $.env.get("HOME").catch(() => void 0) ?? await $.env.get("USERPROFILE").catch(() => void 0);
      const repo = await read($, rootSlot);
      const path = action.path !== void 0 ? fullPath(action.path, home, repo) : await pickSessionExport($, t2, home, repo);
      if (path === void 0) return;
      const given = path.replace(/[\\/]+$/, "");
      let files = [];
      try {
        files = [...await $.fs.list(`${given}/flows`)].filter((en) => en.kind === "file" && en.name.endsWith(".geml")).map((en) => `${given}/flows/${en.name}`);
      } catch {
      }
      if (files.length === 0) {
        const text = await $.fs.read(given).then(String, () => void 0);
        if (text === void 0) {
          $.ui.toast(t2("\u8BFB\u4E0D\u4E86 {0}", given));
          return;
        }
        const session = sessionExportOf(text);
        if (session !== void 0) {
          await carryOn($, t2, given, session);
          return;
        }
        files = [given];
      }
      const geml = await gemlDir($);
      if (geml === null) return;
      const flows = await coachFlows($);
      const at = await nowIso($);
      const stamp = Date.parse(at).toString(36).slice(-6);
      let kept = await proposalsKept($);
      let taken = 0;
      for (const file of files) {
        const text = await $.fs.read(file).then(String, () => void 0);
        const name = referenceName(file, "ref");
        const ref = text !== void 0 ? readCoachFlow(name, text) : void 0;
        if (ref === void 0 || text === void 0) continue;
        taken++;
        await $.fs.write(`${geml}/references/${name}.geml`, text);
        kept = [...kept, ...referenceProposals(ref, name, flows, kept, at, (n) => `f${stamp}${taken}${n}`)];
      }
      if (taken === 0) {
        $.ui.toast(t2("\u8BA4\u4E0D\u51FA\u8FD9\u4EFD\u5BFC\u51FA\uFF1A{0}\uFF08\u80FD\u5BFC\u5165\u7684\u662F\u5BFC\u51FA\u7684\u4F1A\u8BDD\u3001\u5BFC\u51FA\u7684\u6D41\u7A0B\uFF0C\u6216\u53E6\u4E00\u4E2A\u9879\u76EE\u7684 .gemworks/\uFF09", given));
        return;
      }
      await update($, manualMenuSlot, () => null);
      await saveProposals($, kept);
      $.ui.toast(t2("\u5DF2\u5BFC\u5165 {0} \u4EFD\u53C2\u8003\uFF0C\u5B83\u6709\u7684\u6B65\u9AA4\u5728\u6D41\u7A0B\u9875\u4E0A\u63D0\u8BAE", taken));
      return;
    }
    case "work-fold":
      await update($, workOpenSlot, (was) => [...(was ?? []).filter((g) => g !== action.group), ...action.open ? [action.group] : []]);
      return;
    case "tab": {
      await update($, tabSlot, () => action.tab);
      traceLine($, `tab is now ${action.tab}`);
      const filter = action.filter;
      if (filter !== void 0) await update($, filterSlot, () => filter);
      if (action.tab === "tools") $.clock.after(0, () => {
        void outwardChanged($, {}).catch(() => void 0);
      });
      if (action.tab === "sessions") {
        await update($, decisionsShownSlot, () => 20);
        await update($, memoryShownSlot, () => 10);
        $.clock.after(0, () => {
          void loadMemory($);
        });
      }
      if (action.tab === "flow") $.clock.after(0, () => {
        void loadCorrections($).catch(() => void 0);
      });
      if (action.tab === "made") await update($, madeViewSlot, () => MADE_VIEW);
      if (action.tab === "made" || action.tab === "items") $.clock.after(0, () => {
        void loadMade($);
      });
      return;
    }
    // A work item's 产物 n: the 产物 tab with its own alone; × there shows every one's again.
    case "made-item": {
      await update($, madeViewSlot, () => ({ ...MADE_VIEW, item: action.id }));
      if (action.id !== null) {
        await update($, tabSlot, () => "made");
        $.clock.after(0, () => {
          void loadMade($);
        });
      }
      return;
    }
    case "made-kind":
      await update($, madeViewSlot, (was) => ({ ...was ?? MADE_VIEW, kind: action.kind, shown: 0 }));
      return;
    case "made-more":
      await update($, madeViewSlot, (was) => ({ ...was ?? MADE_VIEW, shown: Math.max(MADE_PAGE, was?.shown ?? 0) + MADE_PAGE }));
      return;
    case "memory-group": {
      await update($, memoryGroupSlot, () => action.group);
      await update($, memoryMenuSlot, () => null);
      await update($, memoryEditSlot, () => null);
      await update($, memoryShownSlot, () => 10);
      return;
    }
    case "memory-menu":
      await update($, memoryMenuSlot, () => action.file);
      await update($, memoryEditSlot, () => null);
      return;
    case "memory-edit":
      await update($, memoryEditSlot, () => action.file);
      return;
    case "memory-more":
      await update($, memoryShownSlot, () => action.shown);
      return;
    case "artifact-menu":
      await update($, artifactMenuSlot, () => action.key);
      return;
    case "open-file":
      await openFile($, action.path, action.reveal === true, surface);
      return;
    case "capture":
      await capture($, action.platform);
      return;
    case "filter":
      await update($, filterSlot, () => action.filter);
      return;
    case "expand":
      await update($, expandedSlot, () => action.entry);
      return;
    case "evidence":
      await update($, evidenceSlot, () => action.entry);
      return;
    case "fold":
      if (action.what === "dropped") await update($, droppedOpenSlot, () => action.open);
      else if (action.what === "held") await update($, heldOpenSlot, () => action.open);
      else if (action.what === "docs") await update($, docsOpenSlot, () => action.open);
      else await update($, doneOpenSlot, () => action.open);
      return;
    case "tool-menu":
      await update($, toolMenuSlot, () => action.key);
      await update($, toolNamingSlot, () => null);
      return;
    case "tool-name":
      await update($, toolNamingSlot, () => action.key);
      return;
    case "tool-search":
      await update($, toolQuerySlot, () => action.query);
      return;
    case "tool-fold":
      await update($, toolsOpenSlot, (was) => {
        const list = new Set(was ?? []);
        if (action.open) list.add(action.group);
        else list.delete(action.group);
        return [...list];
      });
      return;
    case "flow-state":
      await update($, flowStateSlot, () => action.id);
      return;
    case "session-open":
      await update($, openSessionSlot, () => action.id);
      return;
    case "sessions-more":
      await update($, sessionsAllSlot, () => action.all);
      return;
    case "pick-turn": {
      const was = await read($, pickedSlot) ?? [];
      await update($, pickedSlot, () => action.on ? was.includes(action.id) ? was : [...was, action.id] : was.filter((x) => x !== action.id));
      return;
    }
    case "pick-clear":
      await update($, pickedSlot, () => []);
      return;
    case "tidy": {
      await update($, tidyingSlot, () => action.on);
      if (!action.on) await update($, pickedSlot, () => []);
      return;
    }
    case "pick-after": {
      const [prompts, was] = await Promise.all([readPrompts($), read($, pickedSlot)]);
      const checked = was ?? [];
      const from = Math.max(...prompts.map((p, i) => checked.includes(p.id) ? i : -1));
      if (from < 0) return;
      const live = (p, i) => i === prompts.length - 1 && p.did === void 0 && p.backfilled !== true;
      const after = prompts.filter((p, i) => i > from && !live(p, i)).map((p) => p.id);
      await update($, pickedSlot, () => [...checked, ...after.filter((id) => !checked.includes(id))]);
      return;
    }
    case "decisions-more":
      await update($, decisionsShownSlot, () => action.shown);
      return;
    case "turns-more":
      await update($, turnsShownSlot, (n) => (typeof n === "number" ? n : TURNS_SHOWN) + TURNS_SHOWN);
      return;
    case "session-flow":
      await update($, sessionFlowSlot, () => action.flow);
      return;
    case "session-run":
      await update($, sessionRunsSlot, (was) => {
        const list = new Set(was ?? []);
        if (action.open) list.add(action.id);
        else list.delete(action.id);
        return [...list];
      });
      return;
    // A turn unfolds the moment it is pressed (its answer reads in after), and the one unfolded before folds.
    case "expand-turn": {
      await update($, expandedTurnSlot, () => action.id === null ? null : { id: action.id, answer: null });
      if (action.id === null) return;
      const p = (await readPrompts($)).find((x) => x.id === action.id);
      const answer = p === void 0 ? "" : await answerOf($, p) ?? "";
      await update($, expandedTurnSlot, (was) => was?.id === action.id ? { id: action.id, answer } : was);
      return;
    }
    default:
      break;
  }
  const t = await wordsNow($);
  const confirm = "confirm" in action ? action.confirm : void 0;
  if (confirm !== void 0) {
    let answer;
    try {
      answer = await $.ui.ask(confirm.question, [confirm.yes, t("\u53D6\u6D88")]);
    } catch {
      return;
    }
    if (answer !== confirm.yes) return;
  }
  const root = await read($, rootSlot);
  const through = async (op, timeout = BRIDGE_TIMEOUT_MS) => {
    const res = await $.request(op, timeout);
    if (res !== void 0 && !res.ok) $.ui.toast(`gemworks\uFF1A${res.error.replace(/^gemworks: /, "")}`);
    return res;
  };
  switch (action.op) {
    // A step the project took out of the shipped flow, put back where it stood; kept as a proposal accepted, so the flow's growth lists it.
    case "flow-step-back": {
      const flow = (await coachFlowsKept($)).find((f) => f.name === action.flow);
      const m = flow?.missing?.find((x) => x.id === action.step);
      if (flow === void 0 || m === void 0) return;
      const step = { id: m.id, title: m.title, need: m.need, judge: m.judge, prevents: m.prevents };
      await writeOwnFlow($, applyToFlow(flow, { kind: "add-step", after: m.after, step }));
      const at = await nowIso($);
      const back = { id: `b${Date.parse(at).toString(36).slice(-6)}`, kind: "add-step", flow: action.flow, after: m.after, step, why: t("\u4ECE\u53C2\u8003\u52A0\u56DE\u6765"), at, by: "reference", status: "accepted" };
      await saveProposals($, [...await proposalsKept($), back]);
      return;
    }
    // A person's option: taken on its own work item, then put in the prompt box in their words, so the model hears what they chose once they send it.
    case "advance": {
      const res = await $.request({ op: "advance", to: action.to }, BRIDGE_TIMEOUT_MS, action.file);
      if (res !== void 0 && !res.ok) $.ui.toast(`gemworks\uFF1A${res.error.replace(/^gemworks: /, "")}`);
      await loadBoard($);
      if (res?.ok === true && action.say !== void 0 && await pressSay($, t, action.say) === "filled") $.ui.toast(t("\u5DF2\u653E\u8FDB\u8F93\u5165\u6846\uFF0C\u56DE\u8F66\u53D1\u51FA"));
      return;
    }
    case "mark":
      await through({ op: "mark", variable: action.variable, checked: action.checked });
      await loadBoard($);
      return;
    case "bind":
      await through({ op: "bind", id: action.id });
      await loadBoard($);
      return;
    case "pause":
      await through({ op: "pause" });
      await loadBoard($);
      return;
    case "resume":
      await through({ op: "resume" });
      await loadBoard($);
      return;
    case "refresh":
      await loadBoard($);
      return;
    case "learn":
      await through({ op: "learn", lessons: action.lessons, tool: "", input: {}, cwd: root ?? "" });
      await update($, toolMenuSlot, () => null);
      await update($, toolNamingSlot, () => null);
      await loadBoard($);
      return;
    // Taken out of the dictionary: asked about again before it runs.
    case "outward-forget":
      await outwardChanged($, { forget: [action.key] });
      return;
    case "pass-once":
      await update($, passesSlot, (was) => [.../* @__PURE__ */ new Set([...was ?? [], ...action.keys])]);
      $.ui.toast(t("\u653E\u884C\u4E00\u6B21"));
      return;
    case "retry":
      await $.restart();
      await loadBoard($);
      return;
    // Going back is the person's, asked once more: the recorded state changes, nothing that was done is undone.
    case "rollback": {
      const state = (await readBoard($))?.timeline.find((e) => e.kind === "snapshot" && e.rev === action.rev);
      const where = state !== void 0 && state.kind === "snapshot" ? state.state : "?";
      let answer;
      try {
        answer = await $.ui.ask(t("\u56DE\u5230\u7B2C {0} \u6761\u4FEE\u8BA2\uFF08{1}\uFF09\uFF1F\u53EA\u6539\u8BB0\u4E0B\u7684\u9636\u6BB5\u548C\u53D8\u91CF\uFF0C\u5DF2\u7ECF\u505A\u4E86\u7684\u4E8B\u4E0D\u4F1A\u64A4\u9500\u3002", action.rev, where), [t("\u56DE\u5230\u8FD9\u91CC"), t("\u53D6\u6D88")]);
      } catch {
        return;
      }
      if (answer !== t("\u56DE\u5230\u8FD9\u91CC")) return;
      await update($, expandedSlot, () => null);
      await through({ op: "rollback", rev: action.rev });
      await loadBoard($);
      return;
    }
    case "new-item": {
      const res = await through({ op: "new-item", path: action.path, title: action.title, text: action.text });
      if (res?.ok === true) {
        $.ui.toast(t("\u5DF2\u8BB0\u6210\u4E8B\u9879"));
        if (action.dismiss !== void 0) await act($, { op: "dismiss", key: action.dismiss }, surface);
      }
      await loadBoard($);
      return;
    }
    case "judge-yes": {
      const j = await read($, judgedSlot);
      if (j === null || j.taken) return;
      const undo = await takeOption($, j.option);
      await update($, judgedSlot, () => ({ ...j, taken: true, ...undo !== void 0 ? { undo } : {} }));
      return;
    }
    case "judge-pick": {
      const j = await read($, judgedSlot);
      const pick = j?.alternatives?.[action.n - 1];
      if (j === null || j.taken || pick === void 0) return;
      const undo = await takeOption($, pick);
      await update($, judgedSlot, () => ({ ...j, option: pick, alternatives: [], taken: true, ...undo !== void 0 ? { undo } : {} }));
      return;
    }
    case "judge-no":
      await update($, judgedSlot, () => null);
      return;
    case "judge-undo": {
      const j = await read($, judgedSlot);
      await update($, judgedSlot, () => null);
      if (j?.undo === void 0) return;
      const res = await $.request({ op: "rollback", rev: j.undo.rev }, BRIDGE_TIMEOUT_MS, j.undo.file);
      await loadBoard($);
      $.ui.toast(res?.ok === true ? t("\u5DF2\u64A4\u9500") : `gemworks\uFF1A${res !== void 0 && !res.ok ? res.error.replace(/^gemworks: /, "") : t("\u64A4\u9500")}`);
      return;
    }
    case "dismiss":
    case "undismiss": {
      const was = await dismissedOf($);
      const nextOnes = action.op === "dismiss" ? [.../* @__PURE__ */ new Set([...was, action.key])] : was.filter((k) => k !== action.key);
      await update($, dismissedSlot, () => nextOnes);
      try {
        await $.store.set(`dismissed:${root ?? ""}`, nextOnes);
      } catch {
      }
      return;
    }
    case "flow-switch": {
      await update($, flowSwitchSlot, () => action.open);
      if (action.open && await read($, workflowsSlot) === null) await loadWorkflows($);
      return;
    }
    case "export": {
      const t2 = await wordsNow($);
      const which = action.session;
      await update($, exportedSlot, () => null);
      const s = await sessionDoc($, which, "geml");
      if (s === void 0) return;
      const home = await $.env.get("HOME").catch(() => void 0) ?? await $.env.get("USERPROFILE").catch(() => void 0);
      const has = async (dir) => home !== void 0 && await $.fs.exists(`${home}/${dir}`).catch(() => false);
      const [downloads, desktop] = await Promise.all([has("Downloads"), has("Desktop")]);
      const places = [
        [t2("\u5BFC\u51FA\u76EE\u5F55 ~/.gemworks/exports/"), "~/.gemworks/exports"],
        ...downloads ? [[t2("\u4E0B\u8F7D ~/Downloads"), "~/Downloads"]] : [],
        ...desktop ? [[t2("\u684C\u9762 ~/Desktop"), "~/Desktop"]] : []
      ];
      if (places.length < 2) places.push([t2("\u4E3B\u76EE\u5F55 ~"), "~"]);
      const question = s.label !== void 0 ? t2("\u628A\u4F1A\u8BDD\u300C{0}\u300D\u5BFC\u51FA\u5230\u54EA\uFF1F", s.label) : t2("\u628A\u672C\u4F1A\u8BDD\u5BFC\u51FA\u5230\u54EA\uFF1F");
      let answer;
      try {
        answer = (await $.ui.ask(question, { options: places.map(([label]) => label), header: t2("\u5BFC\u51FA") })).trim();
      } catch {
        return;
      }
      const to = places.find(([label]) => label === answer)?.[1] ?? pathTyped(answer);
      if (to === void 0) return;
      await update($, exportedForSlot, () => which);
      await exportSession($, "text", "geml", { name: s.name, text: s.text, to });
      return;
    }
    case "dialog":
      await openDialog($, action.dialog);
      return;
    case "open-board": {
      $.clock.after(0, () => {
        void loadMemory($);
      });
      const expand = action.expand;
      if (expand !== void 0) await update($, manualExpandedSlot, () => [...expand]);
      const opened = await openBoard($, action.tab);
      if (!opened.isPlaced) $.ui.toast(boardText(opened.reason));
      return;
    }
    case "use":
      await through({ op: "use", workflow: action.workflow }, SLOW_TIMEOUT_MS);
      await loadWorkflows($);
      await loadBoard($);
      return;
    case "add": {
      const res = await through({ op: "add", workflow: action.workflow }, SLOW_TIMEOUT_MS);
      if (res?.ok && res.added !== void 0) $.ui.toast(t("\u5DF2\u6DFB\u52A0 {0}", res.added.name));
      await loadWorkflows($);
      await loadBoard($);
      return;
    }
    case "import": {
      const res = await through({ op: "import", path: action.path }, SLOW_TIMEOUT_MS);
      if (res?.ok && res.added !== void 0) $.ui.toast(t("\u5DF2\u5BFC\u5165 {0}", res.added.name));
      await loadWorkflows($);
      await loadBoard($);
      return;
    }
    case "setting": {
      const changed = withSetting(await readSettings($), action.key, action.value);
      settingsStored = changed;
      await update($, settingsSlot, () => changed);
      try {
        await $.store.set(STORE_SETTINGS, changed);
      } catch {
      }
      return;
    }
    // A press in the person's words goes in the prompt box for their Enter: the band's moment ends here. What it decided
    // waits for the prompt to be sent as it stood, and goes into the record with it as the person's own (pressSent).
    case "say": {
      if (action.dismiss !== void 0) await act($, { op: "dismiss", key: action.dismiss }, surface);
      if (action.toast !== void 0) $.ui.toast(action.toast);
      const how = await pressSay($, t, action.text, action.decisions ?? [], async (h) => {
        if (action.dismiss !== void 0 || h === "said") return;
        await setQueued($, (q) => [...q.filter((x) => x.text !== action.text), ...h === "none" ? [] : [{ text: action.text, entered: false, ...h === "sent" ? { sent: true } : {} }]]);
      });
      if (how === false) return;
      await attentionOnPrompt($, action.text, false);
      return;
    }
    // One of several asks answered: kept, the band moves to the next; the last answer puts them all in the prompt box as the person's words.
    case "pick": {
      const a = await readAttention($);
      if (a === null || a.consumed) return;
      const asks = (a.asks ?? []).map((q) => q.question);
      if (asks.length === 0) return;
      const picks = asks.map((_, i) => i === action.index ? action.answer : a.picks?.[i] ?? null);
      if (picks.some((p) => p === null)) {
        await update($, attentionSlot, () => ({ ...a, picks }));
        return;
      }
      await update($, attentionSlot, () => ({ ...a, picks }));
      const decided = asks.flatMap((q, i) => {
        const p = picks[i];
        return typeof p === "string" && !isDeferral(p) ? [`${q}\uFF1A${p}`] : [];
      });
      await act($, { op: "say", text: picksText(asks, picks), ...decided.length > 0 ? { decisions: decided } : {} }, surface);
      return;
    }
    // A slash command (重载插件): put in the prompt box for the person's Enter, never run by the module itself.
    case "command": {
      const typed = `/${action.command}`;
      $.ui.toast(await fillPrompt($, typed, "replace") ? t("\u56DE\u8F66\u6267\u884C {0}", typed) : `gemworks\uFF1A${typed}`);
      return;
    }
    case "copy": {
      const r = await $.ui.copy({ text: action.text, ...surface !== void 0 ? { surface } : {} });
      $.ui.toast(r.isCopied ? t("\u5DF2\u590D\u5236") : `gemworks\uFF1A${r.reason}`);
      return;
    }
    case "switch-file": {
      await update($, lastFileSlot, () => action.file);
      const res = await through({ op: "status" });
      await loadBoard($);
      if (res?.ok === true && action.say !== void 0 && await pressSay($, t, action.say) === "filled") $.ui.toast(t("\u5DF2\u653E\u8FDB\u8F93\u5165\u6846\uFF0C\u56DE\u8F66\u53D1\u51FA"));
      return;
    }
    case "use-decision": {
      const text = `${t("\u53C2\u7167 {0}\uFF1A{1}", action.from, action.text)}
`;
      const filled = await $.prompt.fill({ text, mode: "insert", as: "draft" }).catch(() => void 0);
      if (filled?.isFilled !== true) $.ui.toast(t("\u653E\u4E0D\u8FDB\u8F93\u5165\u6846"));
      else if (!$.can.fill) $.ui.toast(told($, t, "", text, true));
      return;
    }
    // The conversation scrolls to the prompt's row, by the id the host gave it (session.append); a press is the person's own input, which is when a transcript row may move.
    case "locate": {
      const p = (await readPrompts($)).find((x) => x.id === action.id);
      if (surface !== void 0 && surface !== "terminal") {
        if (p === void 0) return;
        const answer = await answerOf($, p) ?? "";
        await update($, expandedTurnSlot, () => ({ id: p.id, answer }));
        await update($, tabSlot, () => "sessions");
        return;
      }
      if (p?.uuid === void 0) {
        $.ui.toast(t("\u8FD9\u6761 prompt \u5728\u5BF9\u8BDD\u91CC\u7684\u4F4D\u7F6E\u8FD8\u4E0D\u77E5\u9053"));
        return;
      }
      let deny;
      try {
        deny = (await $.ui.scroll({ to: { requestId: p.uuid }, block: "start" })).deny;
      } catch (err) {
        deny = reasonOf(err);
      }
      if (deny !== void 0) $.ui.toast(t("\u5BF9\u8BDD\u6CA1\u6709\u6EDA\u5230\u90A3\u4E00\u5904\uFF1A{0}", deny));
      return;
    }
    // One memory's hook rewritten, or the memory taken out after a yes: the bridge answers the memory as it now stands.
    case "memory-set":
    case "memory-delete": {
      const list = await read($, memorySlot);
      const title = list?.entries.find((x) => x.file === action.file)?.title ?? action.file;
      if (action.op === "memory-delete") {
        let answer;
        try {
          answer = await $.ui.ask(t("\u5220\u9664\u300C{0}\u300D\uFF1F\u4F1A\u5148\u653E\u8FDB\u56DE\u6536\u7AD9\uFF1B\u4E0B\u4E00\u4E2A\u4F1A\u8BDD\u8D77\u4E0D\u518D\u8BFB\u5B83\u3002", title), [t("\u5220\u9664"), t("\u53D6\u6D88")]);
        } catch {
          return;
        }
        if (answer !== t("\u5220\u9664")) return;
      }
      const res = await $.request(action.op === "memory-set" ? { op: "memory-set", file: action.file, hook: action.hook } : { op: "memory-delete", file: action.file }, SLOW_TIMEOUT_MS);
      if (res === void 0 || !res.ok || res.memory === void 0) {
        $.ui.toast(t("\u6CA1\u6539\u6210\uFF1A{0}", res !== void 0 && !res.ok ? res.error : title));
        return;
      }
      const memory = res.memory;
      await update($, memorySlot, () => memory);
      await update($, memoryEditSlot, () => null);
      if (action.op === "memory-delete") await update($, memoryMenuSlot, () => null);
      $.ui.toast(action.op === "memory-set" ? t("\u5DF2\u6539\uFF1A{0}\u3002\u4E0B\u4E00\u4E2A\u4F1A\u8BDD\u8D77\u751F\u6548", title) : t("\u5DF2\u5220\u9664\uFF1A{0}\u3002\u4E0B\u4E00\u4E2A\u4F1A\u8BDD\u8D77\u751F\u6548", title));
      return;
    }
    // The checked turns, named to the script by their record ids so the model matches nothing by hand: one new session, or gone.
    case "split-picked": {
      const [known, was] = await Promise.all([readPrompts($), read($, pickedSlot)]);
      const checked = was ?? [];
      let prompts = known;
      const unknown = known.filter((p) => checked.includes(p.id) && p.uuid === void 0);
      if (unknown.length > 0) {
        const session = await $.session.id().catch(() => "");
        const res = session !== "" ? await $.request({ op: "turn-ids", session }, SLOW_TIMEOUT_MS).catch(() => void 0) : void 0;
        const messages = res !== void 0 && res.ok && res.backfill !== void 0 && "uuids" in res.backfill ? res.backfill.messages ?? [] : [];
        const used = new Set(known.flatMap((p) => p.uuid !== void 0 ? [p.uuid] : []));
        const learned = /* @__PURE__ */ new Map();
        for (const p of unknown) {
          const near = messages.filter((m) => !used.has(m.uuid) && m.text.trim() === p.text.trim() && Math.abs(Date.parse(m.at) - Date.parse(p.at)) < QUEUED_MATCH_MS).sort((a, b) => Math.abs(Date.parse(a.at) - Date.parse(p.at)) - Math.abs(Date.parse(b.at) - Date.parse(p.at)))[0];
          if (near !== void 0) {
            learned.set(p.id, near.uuid);
            used.add(near.uuid);
          }
        }
        if (learned.size < unknown.length) {
          $.ui.toast(t("\u6709 {0} \u6761\u5728\u5BF9\u8BDD\u8BB0\u5F55\u91CC\u627E\u4E0D\u5230\uFF0C\u6CA1\u6709\u4EA4\u7ED9\u6A21\u578B", unknown.length - learned.size));
          return;
        }
        const withIds = (list) => list.map((p) => learned.has(p.id) ? { ...p, uuid: learned.get(p.id) } : p);
        await update($, promptsSlot, (w) => withIds(w ?? []));
        $.clock.after(0, () => {
          void storePrompts($);
        });
        prompts = withIds(known);
      }
      const picked = prompts.filter((p) => checked.includes(p.id) && p.uuid !== void 0);
      if (picked.length === 0) return;
      const n = picked.length;
      const question = action.remove ? t("\u5220\u9664\u9009\u4E2D\u7684 {0} \u8F6E\uFF1F\u4F1A\u5148\u5907\u4EFD\uFF0C\u53EF\u6062\u590D\uFF1B\u91CD\u542F\u5E94\u7528\u540E\u624D\u770B\u4E0D\u5230\u3002", n) : t("\u628A\u9009\u4E2D\u7684 {0} \u8F6E\u62C6\u5230\u4E00\u4E2A\u65B0\u4F1A\u8BDD\uFF1F\u4F1A\u5148\u5907\u4EFD\uFF1B\u91CD\u542F\u5E94\u7528\u540E\u751F\u6548\u3002", n);
      const yes = action.remove ? t("\u5220\u9664") : t("\u62C6\u5206");
      let answer;
      try {
        answer = await $.ui.ask(question, [yes, t("\u53D6\u6D88")]);
      } catch {
        return;
      }
      if (answer !== yes) return;
      const script = `${$.plugin.root}/skills/split-session/split-session.mjs`;
      const uuids = picked.map((p) => p.uuid).join(",");
      const lines = picked.map((p) => `${hhmm(p.at)}\u300C${promptLine(p.text, 40)}\u300D`).join("\u3001");
      const text = action.remove ? t("\u7528 gemworks:split-session skill\uFF08\u811A\u672C {0}\uFF09\uFF1A\u7528 remove --uuids {1} \u5220\u6389\u8FD9 {2} \u8F6E\uFF1A{3}\uFF08\u4E0D\u5EFA\u65B0\u4F1A\u8BDD\uFF09\u3002\u5148\u52A0 --dry-run \u6838\u5BF9\u662F\u8FD9\u51E0\u8F6E\uFF0C\u518D\u5220\uFF1B\u5220\u5B8C\u518D list \u6838\u5BF9\uFF0C\u7136\u540E\u6C47\u62A5\u3002", script, uuids, n, lines) : t("\u7528 gemworks:split-session skill\uFF08\u811A\u672C {0}\uFF09\uFF1A\u7528 split --uuids {1} \u628A\u8FD9 {2} \u8F6E\u62C6\u5230\u4E00\u4E2A\u65B0\u4F1A\u8BDD\uFF1A{3}\u3002\u6807\u9898\u6982\u62EC\u8FD9\u4E9B\u8F6E\u7684\u5185\u5BB9\u3002\u5148\u52A0 --dry-run \u6838\u5BF9\u662F\u8FD9\u51E0\u8F6E\uFF0C\u518D\u62C6\uFF1B\u62C6\u5B8C\u518D list \u6838\u5BF9\uFF0C\u7136\u540E\u6C47\u62A5\u3002", script, uuids, n, lines);
      const how = await handOn($, t, text);
      if (how === false) return;
      await update($, pickedSlot, () => []);
      $.ui.toast(handedToast($, t, how, text));
      return;
    }
    // Moving turns out of the session is the split-session skill's work, done by the model in a turn of its own: the person says yes here, the prompt names the turn by its time and first line and the skill's script by its path.
    case "split":
    case "remove": {
      const p = (await readPrompts($)).find((x) => x.id === action.id);
      if (p === void 0) return;
      const question = action.op === "split" ? t("\u628A\u8FD9\u4E00\u8F6E\u53CA\u4E4B\u540E\u7684\u8F6E\u6B21\u62C6\u5230\u65B0\u4F1A\u8BDD\uFF1F\u6700\u540E\u4E00\u8F6E\u7559\u4E0B\uFF0C\u4F1A\u5148\u5907\u4EFD\uFF1B\u91CD\u542F\u5E94\u7528\u540E\u751F\u6548\u3002") : t("\u5220\u9664\u8FD9\u4E00\u8F6E\uFF1F\u4F1A\u5148\u5907\u4EFD\uFF0C\u53EF\u6062\u590D\uFF1B\u91CD\u542F\u5E94\u7528\u540E\u624D\u770B\u4E0D\u5230\u3002");
      const yes = action.op === "split" ? t("\u62C6\u5206") : t("\u5220\u9664");
      let answer;
      try {
        answer = await $.ui.ask(question, [yes, t("\u53D6\u6D88")]);
      } catch {
        return;
      }
      if (answer !== yes) return;
      const script = `${$.plugin.root}/skills/split-session/split-session.mjs`;
      const line = promptLine(p.text, 60);
      const text = action.op === "split" ? t("\u7528 gemworks:split-session skill\uFF08\u811A\u672C {0}\uFF09\uFF1A\u5148 list\uFF0C\u627E\u5230 {1} \u53D1\u7684\u300C{2}\u300D\u90A3\u4E00\u8F6E\uFF0C\u628A\u5B83\u548C\u4E4B\u540E\u7684\u8F6E\u6B21\uFF08\u6700\u540E\u4E00\u8F6E\u9664\u5916\uFF09\u62C6\u5230\u65B0\u4F1A\u8BDD\uFF0C\u6807\u9898\u6982\u62EC\u8FD9\u4E9B\u8F6E\u7684\u5185\u5BB9\uFF1B\u62C6\u5B8C\u518D list \u6838\u5BF9\uFF0C\u7136\u540E\u6C47\u62A5\u3002", script, hhmm(p.at), line) : t("\u7528 gemworks:split-session skill\uFF08\u811A\u672C {0}\uFF09\uFF1A\u5148 list\uFF0C\u627E\u5230 {1} \u53D1\u7684\u300C{2}\u300D\u90A3\u4E00\u8F6E\uFF0C\u7528 remove \u53EA\u5220\u6389\u8FD9\u4E00\u8F6E\uFF08\u4E0D\u5EFA\u65B0\u4F1A\u8BDD\uFF09\uFF1B\u5220\u5B8C\u518D list \u6838\u5BF9\uFF0C\u7136\u540E\u6C47\u62A5\u3002", script, hhmm(p.at), line);
      const how = await handOn($, t, text);
      if (how !== false) $.ui.toast(handedToast($, t, how, text));
      return;
    }
    case "close-item": {
      const where = action.worktree !== void 0 ? t("worktree {0} \u548C\u5206\u652F {1}", action.worktree, action.id) : t("\u5206\u652F {0}", action.id);
      let answer;
      try {
        answer = await $.ui.ask(t("\u5220\u6389 {0}\uFF1F\u63D0\u4EA4\u90FD\u5728 main \u91CC\u624D\u5220\uFF0C\u8FDC\u7AEF\u5206\u652F\u4E0D\u52A8\u3002", where), [t("\u6536\u5C3E"), t("\u53D6\u6D88")]);
      } catch {
        return;
      }
      if (answer !== t("\u6536\u5C3E")) return;
      const steps = action.worktree !== void 0 ? t("\u6536\u5C3E\u5DE5\u4F5C\u9879 {0}\uFF1A\u5148\u7528 git branch --merged \u786E\u8BA4\u5B83\u7684\u63D0\u4EA4\u90FD\u5728 main \u91CC\uFF1B\u518D git worktree remove {1}\uFF08\u4E0D\u52A0 --force\uFF0C\u6709\u6CA1\u63D0\u4EA4\u7684\u6539\u52A8\u5C31\u505C\u4E0B\u544A\u8BC9\u6211\uFF09\uFF1B\u7136\u540E git branch -d {0}\uFF08\u7528 -d\uFF0C\u4E0D\u7528 -D\uFF09\uFF1B\u8FDC\u7AEF\u5206\u652F\u4E0D\u52A8\u3002\u505A\u5B8C\u6C47\u62A5\u3002", action.id, action.worktree) : t("\u6536\u5C3E\u5DE5\u4F5C\u9879 {0}\uFF1A\u5148\u7528 git branch --merged \u786E\u8BA4\u5B83\u7684\u63D0\u4EA4\u90FD\u5728 main \u91CC\uFF1B\u7136\u540E git branch -d {0}\uFF08\u7528 -d\uFF0C\u4E0D\u7528 -D\uFF09\uFF1B\u8FDC\u7AEF\u5206\u652F\u4E0D\u52A8\u3002\u505A\u5B8C\u6C47\u62A5\u3002", action.id);
      const how = await handOn($, t, steps);
      if (how !== false) $.ui.toast(handedToast($, t, how, steps));
      return;
    }
    case "share":
      await share($, action.what, action.how, action.strip, surface, action.flow);
      return;
    // A pick in the share dialog changes the dialog, nothing else.
    case "share-pick": {
      const { op: _op, ...pick } = action;
      await update($, shareSlot, (was) => ({ ...was ?? { what: "status", how: "copy", strip: true }, ...pick }));
      return;
    }
    default:
      return;
  }
}
async function waitingTriage($, id) {
  return pendingTriage(await read($, projectSessionsSlot) ?? [], await workItems($)).find((x) => x.item.id === id);
}
async function loadOutward($, change = {}) {
  const res = await $.request({ op: "outward", ...change });
  if (res === void 0 || !res.ok || res.outward === void 0) return null;
  const list = res.outward;
  await update($, outwardSlot, () => list);
  return list;
}
async function outwardKept($) {
  return await read($, outwardSlot) ?? [];
}
var bar = (color, opacity, dash = "") => `<svg ${SVG_XMLNS} width="3" height="2000" viewBox="0 0 3 2000" preserveAspectRatio="none"><line x1="1.5" y1="0" x2="1.5" y2="2000" stroke="${color}" stroke-opacity="${opacity}" stroke-width="3"${dash !== "" ? ` stroke-dasharray="${dash}"` : ""}/></svg>`;
var goneOnKept = async ($) => await read($, goneOnSlot) ?? [];
var doingKept = async ($) => await read($, doingSlot);
var readQueued = async ($) => await read($, queuedSlot) ?? [];
async function setQueued($, f) {
  await update($, queuedSlot, (was) => f(was ?? []));
  $.ui.invalidate("ui.render");
}
var STORE_SETTINGS = "settings";
var reasonOf = (err) => (err instanceof Error ? err.message : String(err)).replace(/^gemworks: /, "");
function takenOut(items, parts, at, t) {
  const stamp = Date.parse(at).toString(36).slice(-6);
  let n = 0;
  while (items.some((i) => i.id === `${stamp}${n}`)) n++;
  const first = parts[0]?.title ?? "";
  return { id: `${stamp}${n}`, title: parts.length > 1 ? t("{0} \u7B49 {1} \u6761", first, parts.length) : first, goal: parts.map((p) => p.title).join(t("\u3001")) };
}
async function nowIso($) {
  return new Date(await $.clock.now()).toISOString();
}
async function readShell($) {
  return await read($, shellSlot);
}
async function readBoard($) {
  return await read($, boardSlot);
}
async function readPrompts($) {
  return await read($, promptsSlot) ?? [];
}
var settingsReadAt = 0;
var settingsStored;
function settingsStale(forget = false) {
  settingsReadAt = 0;
  if (forget) settingsStored = void 0;
}
var SETTINGS_FRESH_MS = 5e3;
async function readSettings($) {
  const now = await $.clock.now().catch(() => Date.now());
  if (settingsReadAt === 0 || now - settingsReadAt >= SETTINGS_FRESH_MS) {
    settingsReadAt = now;
    try {
      const stored = await $.store.get(STORE_SETTINGS);
      if (stored !== void 0) settingsStored = settingsFrom(stored);
    } catch {
    }
  }
  const own = await read($, settingsSlot);
  return settingsStored ?? settingsFrom(own);
}
async function wordsNow($) {
  const [s, shell, locale] = await Promise.all([readSettings($), readShell($), read($, localeSlot)]);
  return wordsFor(langOf(s.language, shell?.locale ?? locale ?? void 0));
}
var turnBusy = false;
function setTurnBusy(busy) {
  turnBusy = busy;
}
async function loadMade($) {
  const res = await $.request({ op: "made" }, SLOW_TIMEOUT_MS).catch(() => void 0);
  if (res !== void 0 && res.ok && res.made !== void 0) {
    const made = res.made;
    await update($, madeAllSlot, () => made);
  }
}
async function loadBoard($) {
  const shown = ["items", "made"].includes(await read($, tabSlot)) && (await $.ui.panes().catch(() => [])).some((p) => p.id === BOARD_ID);
  const [res] = await Promise.all([$.request({ op: "board" }, SLOW_TIMEOUT_MS), shown ? loadMade($) : Promise.resolve()]);
  const failure = boardFailure(res, await read($, problemSlot), await wordsNow($)) ?? null;
  await update($, boardProblemSlot, () => failure);
  if (res !== void 0 && res.ok && res.board !== void 0) {
    const board = res.board;
    await update($, boardSlot, () => board);
  }
  await notifyInbox($);
  return failure;
}
async function readAttention($) {
  return await read($, attentionSlot);
}
async function factsNow($) {
  const [kept, reload, shell, running] = await Promise.all([read($, factsSlot), read($, reloadSlot), readShell($), read($, versionSlot)]);
  const f = kept ?? NO_FACTS;
  const synced = shell?.versions?.gemworks;
  const differ = typeof running === "string" && running !== "" && synced !== void 0 && synced !== "" && synced !== running;
  return reload || differ ? { ...f, reload: true, ...differ ? { versions: { running, synced } } : {} } : f;
}
async function attentionNow($, t) {
  const [a, facts, now, clients, origin, dismissed] = await Promise.all([readAttention($), factsNow($), $.clock.now(), read($, clientsSlot), read($, originSlot), dismissedOf($)]);
  const reply = a !== null && !a.consumed ? a.reply : "";
  const memory = a?.memory ?? NO_MEMORY;
  const remote = remoteInPlay({ clients: clients ?? [], ...origin !== null ? { origin } : {} });
  const standing = standingOf(reply, facts, now, t, { reloadHere: !remote, restart: !$.can.fill }).filter((s) => !dismissed.includes(s.key));
  const { branches, prs } = heldSteps(dismissed, facts);
  const held = { branches, prs };
  const lead = a === null || a.consumed ? null : leadOf({ reply, standing, memory, picks: a.picks ?? [], ...a.asks !== void 0 ? { asked: a.asks } : {}, t });
  const line = bandLine({ lead, standing, memory, reply, awayMs: a === null ? null : now - a.replyAt, t });
  return { attention: a, reply, standing, memory, lead, line, held };
}
async function attentionOnPrompt($, said, typed = true) {
  try {
    const t = await wordsNow($);
    const now = await attentionNow($, t);
    const a = now.attention;
    if (a === null) return [];
    if (!a.consumed) {
      const memory = remember(a.memory, { standing: now.standing, lead: now.lead });
      await update($, attentionSlot, () => ({ ...a, memory, consumed: true }));
      const open = openAfter(a.asks ?? [], a.picks ?? [], said);
      await update($, leftAsksSlot, () => open);
      const settled = (a.asks ?? []).filter((q) => !open.some((x) => x.question === q.question)).map((q) => q.question);
      const before = await read($, answeredSlot) ?? [];
      await update($, answeredSlot, () => [.../* @__PURE__ */ new Set([...before, ...settled])]);
      if (typed && open.length > 0 && (await readSettings($)).judge.enabled) $.clock.after(0, () => {
        void judgeOpenAsks($, open, said).catch(() => void 0);
      });
    } else {
      const left = await read($, leftAsksSlot) ?? [];
      const open = openAfter(left, [], said);
      if (open.length < left.length) {
        const settled = left.filter((q) => !open.some((x) => x.question === q.question)).map((q) => q.question);
        await update($, leftAsksSlot, () => open);
        await update($, answeredSlot, (done) => [.../* @__PURE__ */ new Set([...done ?? [], ...settled])]);
      }
    }
    const news = newsOf(await read($, factsAtReplySlot), await factsNow($), t);
    return news.length > 0 ? [`[gemworks] since your last reply: ${news.join("; ")}`] : [];
  } catch {
    return [];
  }
}
async function judgeOpenAsks($, open, said) {
  const from = open.every((q) => q.at !== void 0) ? open.map((q) => q.at).sort()[0] : void 0;
  const since = (await readPrompts($)).filter((p) => from === void 0 || p.at >= from).map((p) => ({ at: p.at, text: p.text }));
  const history = since.at(-1)?.text === said ? since : [...since, { at: await nowIso($), text: said }];
  const ask = asksJudgeRequest(open, history);
  const r = await $.model.complete({ model: "haiku", system: ask.system, prompt: ask.prompt, maxTokens: 120, effort: "low", timeoutMs: 2e4 }).catch(() => void 0);
  const places = r !== void 0 && r.isAnswered ? readAsksJudgement(r.text, open.length) : void 0;
  const settled = (places ?? [0]).flatMap((i) => open[i] !== void 0 ? [open[i].question] : []);
  if (settled.length === 0) return;
  await update($, leftAsksSlot, (left) => (left ?? []).filter((x) => !settled.includes(x.question)));
  if (turnBusy) await update($, answeredSlot, (done) => [.../* @__PURE__ */ new Set([...done ?? [], ...settled])]);
  const a = await readAttention($);
  if (a === null || a.consumed || a.asks === void 0 || !a.asks.some((x) => settled.includes(x.question))) return;
  const { asks: _asks, picks: _picks, ...rest } = a;
  const stays = a.asks.map((x) => !settled.includes(x.question));
  const asks = a.asks.filter((_, i) => stays[i]);
  const picks = (a.picks ?? []).filter((_, i) => stays[i]);
  const kept = { ...rest, ...asks.length > 0 ? { asks } : {}, ...a.picks !== void 0 && asks.length > 0 ? { picks } : {} };
  await update($, attentionSlot, () => kept);
}
async function envNow($, t, surface) {
  const [hostSeen, c, o, root] = await Promise.all([read($, hostSlot), read($, clientsSlot), read($, originSlot), read($, rootSlot)]);
  const host = hostSeen;
  const clients = c ?? [];
  const origin = o ?? void 0;
  const remote = remoteInPlay({ ...surface !== void 0 ? { surface } : {}, clients, ...origin !== void 0 ? { origin } : {} });
  return { parts: envParts({ host, root, remote, t }), host, remote };
}
var OWN_HOST = "claude-code";
async function ownLogText($, dir, id) {
  for (const name of [logName($.host, id), legacyLogName($.host, id)]) {
    try {
      return String(await $.fs.read(`${dir}/${name}`));
    } catch {
    }
  }
  return "";
}
async function appendOwn($, make) {
  try {
    const dir = await read($, sessionsDirSlot);
    if (dir === null) return [];
    const id = await $.session.id();
    const path = `${dir}/${logName($.host, id)}`;
    const text = await ownLogText($, dir, id);
    const events = parseLog(text);
    const head = [];
    if (!events.some((x) => x.t === "session")) {
      const host = await read($, hostSlot);
      const root = await read($, rootSlot);
      head.push({ t: "session", id, host: $.host, at: await nowIso($), ...host?.branch !== void 0 ? { branch: host.branch } : {}, ...root !== null ? { checkout: root } : {} });
      if (!await $.fs.exists(`${dir}/.gitignore`)) await $.fs.write(`${dir}/.gitignore`, SESSIONS_GITIGNORE);
    }
    const added = [...head, ...make([...events, ...head])];
    if (added.length > 0) await $.fs.write(path, appendEvents(text, added));
    return [...events, ...added];
  } catch {
    return [];
  }
}
var logsRead = /* @__PURE__ */ new Map();
async function loadProjectSessions($) {
  const dir = await read($, sessionsDirSlot);
  if (dir === null) return [];
  let entries;
  try {
    entries = [...await $.fs.list(dir)];
  } catch {
    return [];
  }
  const sessions = [];
  const names = entries.map((en) => en.name);
  for (const en of entries) {
    if (en.kind !== "file" || !isLogName(en.name, names)) continue;
    const known = logsRead.get(en.name);
    let summary = known !== void 0 && known.size === en.size && known.mtimeMs === en.mtimeMs ? known.summary : void 0;
    if (summary === void 0) {
      try {
        summary = summarize(parseLog(String(await $.fs.read(`${dir}/${en.name}`))));
      } catch {
        summary = void 0;
      }
      if (summary !== void 0) summary = { ...summary, turns: summary.turns.map(({ answer, ...turn }) => {
        const gist = answer !== void 0 ? answerGist(answer) : void 0;
        return gist !== void 0 ? { ...turn, gist } : turn;
      }) };
      logsRead.set(en.name, { size: en.size, mtimeMs: en.mtimeMs, summary });
    }
    if (summary !== void 0) sessions.push(summary);
  }
  if (JSON.stringify(sessions) !== JSON.stringify(await read($, projectSessionsSlot))) await update($, projectSessionsSlot, () => sessions);
  return sessions;
}
async function pressSent($, said, behind) {
  const presses = await read($, pressedSlot) ?? [];
  const press = presses.find((p) => p.text.trim() === said.trim());
  if (presses.length > 0) await update($, pressedSlot, () => presses.filter((p) => p !== press && p.sent === true));
  if ((await readQueued($)).some((q) => !q.entered)) await setQueued($, (q) => queuedSent(q, said));
  if ((await goneOnKept($)).some((g) => g.filled === true)) await update($, goneOnSlot, (was) => goneOnSent(was ?? [], said, behind));
  return press;
}
async function coachFlows($) {
  const dir = await read($, sessionsDirSlot);
  const own = dir !== null ? dir.replace(/[\\/]sessions[\\/]?$/, "/coach") : void 0;
  const repo = await read($, rootSlot);
  const files = [];
  for (const at of [own, repo !== null ? `${repo}/.gemworks/flows` : void 0]) {
    if (at === void 0) continue;
    try {
      files.push(...[...await $.fs.list(at)].filter((en) => en.kind === "file").map((en) => `${at}/${en.name}:${en.size}:${en.mtimeMs}`));
    } catch {
    }
  }
  const version = `${await read($, versionSlot) ?? ""}#${files.sort().join("|")}`;
  const kept = keptFlows(await read($, coachFlowsSlot));
  if (kept.version === version && kept.flows.length > 0) return kept.flows;
  const flows = [];
  const readAt = async (path) => $.fs.read(path).then(String, () => void 0);
  for (const name of COACH_FLOWS) {
    const shippedText = await readAt(`${$.plugin.root}/flows/starter/${name}.geml`);
    const shipped = shippedText !== void 0 ? readCoachFlow(name, shippedText) : void 0;
    const ownText = own !== void 0 ? await readAt(`${own}/${name}.geml`) : void 0;
    const teamText = ownText === void 0 && repo !== null ? await readAt(`${repo}/.gemworks/flows/${name}.geml`) : void 0;
    const flow = (ownText !== void 0 ? readCoachFlow(name, ownText, shipped) : teamText !== void 0 ? readCoachFlow(name, teamText, shipped) : void 0) ?? shipped;
    if (flow !== void 0) flows.push(flow);
  }
  if (own !== void 0) {
    let entries = [];
    try {
      entries = [...await $.fs.list(own)];
    } catch {
    }
    for (const en of entries) {
      const name = en.name.replace(/\.geml$/, "");
      if (en.kind !== "file" || !en.name.endsWith(".geml") || COACH_FLOWS.includes(name)) continue;
      const text = await readAt(`${own}/${en.name}`);
      const flow = text !== void 0 ? readCoachFlow(name, text) : void 0;
      if (flow !== void 0) flows.push(flow);
    }
  }
  if (flows.length > 0) await update($, coachFlowsSlot, () => ({ version, flows }));
  return flows;
}
function keptFlows(kept) {
  if (Array.isArray(kept)) return { version: null, flows: kept };
  if (kept === null || typeof kept !== "object") return { version: null, flows: [] };
  const { version, flows } = kept;
  return { version: typeof version === "string" ? version : null, flows: Array.isArray(flows) ? flows : [] };
}
async function coachFlowsKept($) {
  return keptFlows(await read($, coachFlowsSlot)).flows;
}
async function openAsks($) {
  const a = await readAttention($);
  if (a !== null && !a.consumed) return (a.asks ?? []).filter((_, i) => (a.picks?.[i] ?? null) === null);
  return await read($, leftAsksSlot) ?? [];
}
async function freshWorkItems($) {
  await loadProjectSessions($);
  return workItems($);
}
async function workItems($) {
  const items = workItemsOf(await read($, projectSessionsSlot) ?? [], await coachFlowsKept($));
  const line = await read($, sessionLineSlot) ?? [];
  if (line.length === 0) return items;
  const id = await $.session.id().catch(() => "");
  return id === "" ? items : items.map((i) => line.includes(i.session) ? { ...i, session: id } : i);
}
async function movedOf($, t) {
  const session = await $.session.id().catch(() => "");
  const own = (await read($, projectSessionsSlot) ?? []).find((x) => x.id === session);
  const flows = await coachFlowsKept($);
  const learned = ((await practicesKept($))?.list ?? []).filter((x) => x.session === session);
  return (p) => {
    const at = Date.parse(p.at);
    const turn = (own?.turns ?? []).filter((x) => x.prompt === p.text).sort((a, b) => Math.abs(Date.parse(a.at) - at) - Math.abs(Date.parse(b.at) - at))[0];
    if (turn === void 0) return { words: [] };
    const moved = turn.moved ?? [];
    const one = moved.length === 1 ? moved[0] : void 0;
    return { words: turnWords(turn, flows, learned.filter((x) => x.turn === turn.turn), t), ...one !== void 0 ? { item: { id: one.id, title: one.title } } : {} };
  };
}
async function briefFor($, id) {
  const t = await wordsNow($);
  const item = (await workItems($)).find((i) => i.id === id);
  const flow = flowsIn(await coachFlowsKept($), t).find((f) => f.name === item?.flow);
  if (item === void 0 || flow === void 0) return void 0;
  const geml = await gemlDir($);
  return briefText(item, flow, decisionsOfItem(id, await read($, projectSessionsSlot) ?? []), t, geml !== null ? geml.replace(/[\\/]\.geml[\\/]?$/, "") : void 0);
}
async function gemlDir($) {
  const dir = await read($, sessionsDirSlot);
  return dir === null ? null : dir.replace(/[\\/]sessions[\\/]?$/, "");
}
async function loadGrowth($) {
  const geml = await gemlDir($);
  if (geml === null) return;
  const readAt = async (p) => $.fs.read(p).then(String, () => "");
  const proposals = parseProposals(await readAt(`${geml}/proposals.geml`));
  const root = await read($, rootSlot);
  const rules = [...parseRules(await readAt(`${geml}/rules.geml`), "project"), ...root !== null ? parseRules(await readAt(`${root}/.gemworks/rules.geml`), "team") : []];
  await update($, proposalsSlot, () => proposals);
  await update($, rulesSlot, () => rules);
}
async function proposalsKept($) {
  return await read($, proposalsSlot) ?? [];
}
async function rulesKept($) {
  return await read($, rulesSlot) ?? [];
}
async function outwardChanged($, change) {
  await loadOutward($, change);
}
async function saveProposals($, list) {
  const geml = await gemlDir($);
  if (geml === null) return;
  await $.fs.write(`${geml}/proposals.geml`, proposalsText(list));
  await update($, proposalsSlot, () => list);
}
async function saveRules($, list) {
  const geml = await gemlDir($);
  if (geml === null) return;
  await $.fs.write(`${geml}/rules.geml`, rulesText(list.filter((r) => r.layer === "project")));
  await update($, rulesSlot, () => list);
}
async function writeOwnFlow($, flow) {
  const geml = await gemlDir($);
  if (geml === null) return;
  await $.fs.write(`${geml}/coach/${flow.name}.geml`, flowText(flow));
  await update($, coachFlowsSlot, () => null);
  await coachFlows($);
}
async function loadPractices($) {
  const res = await $.request({ op: "practices" }).catch(() => void 0);
  if (res === void 0 || !res.ok || res.practices === void 0) return;
  if (JSON.stringify(res.practices) === JSON.stringify(await read($, practicesSlot))) return;
  await update($, practicesSlot, () => res.practices);
}
async function practicesKept($) {
  return await read($, practicesSlot);
}
async function triageOf($, id) {
  return waitingTriage($, id);
}
var LEDGER_MODEL = "sonnet";
var THEME_RUNS = 12;
var theming = false;
async function loadCorrections($) {
  const res = await $.request({ op: "corrections" }).catch(() => void 0);
  if (res === void 0 || !res.ok || res.corrections === void 0) return void 0;
  await update($, correctionsSlot, () => res.corrections);
  return res.corrections;
}
async function correctionsKept($) {
  return await read($, correctionsSlot);
}
async function ledgerKept($) {
  const view = await correctionsKept($);
  return view !== null ? { cards: view.cards, counts: view.counts } : void 0;
}
async function themeLedger($) {
  if (theming) return;
  if (!(await readSettings($)).learn.enabled) return;
  theming = true;
  try {
    const session = await $.session.id().catch(() => "");
    if (session === "") return;
    for (let run = 0; run < THEME_RUNS; run++) {
      const res = await $.request({ op: "corrections", toTheme: true, session }).catch(() => void 0);
      const view = res !== void 0 && res.ok ? res.corrections : void 0;
      const given = view?.toTheme;
      if (view === void 0 || given === void 0 || given.corrections.length === 0 && !view.stale) break;
      const ask = themeRequest(given.corrections, given.themes, given.practices);
      const r = await $.model.complete({ model: LEDGER_MODEL, system: ask.system, prompt: ask.prompt, maxTokens: 6e3, effort: "low", timeoutMs: 18e4 });
      if (!r.isAnswered) break;
      const answer = readThemes(r.text, ask.handles);
      if (given.corrections.length > 0 && answer.assign.length === 0) break;
      const answered = new Set(answer.assign.map((a) => a.id));
      const most = answer.assign.length * 2 >= given.corrections.length;
      const whole = { ...answer, assign: [...answer.assign, ...most ? given.corrections.filter((c) => !answered.has(c.id)).map((c) => ({ id: c.id, theme: null })) : []] };
      const done = await $.request({ op: "corrections-themes", answer: whole, linked: linkKey(given.practices) }).catch(() => void 0);
      if (done === void 0 || !done.ok || done.corrections === void 0) break;
      await update($, correctionsSlot, () => done.corrections);
      if (done.corrections.unthemed === 0 && !done.corrections.stale) break;
    }
    await checkLedger($, session);
    await proposeFlows($);
  } finally {
    theming = false;
  }
}
var CHECK_RUNS = 4;
async function checkLedger($, session) {
  for (let run = 0; run < CHECK_RUNS; run++) {
    const res = await $.request({ op: "corrections", toTheme: true, session }).catch(() => void 0);
    const items = res !== void 0 && res.ok ? res.corrections?.toCheck : void 0;
    if (items === void 0 || items.length === 0) break;
    const ask = checkRequest(items);
    const r = await $.model.complete({ model: LEDGER_MODEL, system: ask.system, prompt: ask.prompt, maxTokens: 400, effort: "low", timeoutMs: 12e4 });
    if (!r.isAnswered) break;
    const verdicts = readChecks(r.text, ask.handles);
    if (verdicts.length === 0) break;
    const done = await $.request({ op: "corrections-check", verdicts }).catch(() => void 0);
    if (done === void 0 || !done.ok || done.corrections === void 0) break;
    await update($, correctionsSlot, () => done.corrections);
    if (done.corrections.unchecked === 0) break;
  }
}
async function proposeFlows($) {
  const view = await correctionsKept($);
  if (view === null || view.flowless.length === 0 || await gemlDir($) === null) return;
  const flows = await coachFlowsKept($);
  const t = await wordsNow($);
  for (const f of view.flowless) {
    const kept = await proposalsKept($);
    if (flows.some((x) => x.name === f.work) || kept.some((p) => p.kind === "new-flow" && p.flow === f.work)) continue;
    const ask = flowRequest(f.work, f.quotes);
    const r = await $.model.complete({ model: LEDGER_MODEL, system: ask.system, prompt: ask.prompt, maxTokens: 1500, effort: "low", timeoutMs: 12e4 });
    const draft = r.isAnswered ? readFlowDraft(r.text) : void 0;
    if (draft === void 0) continue;
    const at = await nowIso($);
    const made = newProposals([{ kind: "new-flow", name: f.work, ...draft, why: t("\u8FD1 7 \u5929\u7EA0\u6B63 {0} \u6B21\uFF0C\u5176\u4E2D\u5224\u65AD {1} \u6B21\uFF0C\u65E0\u6D41\u7A0B\u53EF\u6302", f.n, f.judgment) }], flows, kept, at, (n) => `c${Date.parse(at).toString(36).slice(-6)}${n}`);
    if (made.added.length > 0) await saveProposals($, [...kept, ...made.added.map((p) => ({ ...p, by: "gemworks" }))]);
  }
}
function signoffAfter($, ids) {
  if (ids.length === 0) return;
  $.clock.after(0, () => {
    void (async () => {
      const [s, shell, locale] = await Promise.all([readSettings($), readShell($), read($, localeSlot)]);
      await $.request({ op: "signoff", ids: [...ids], lang: langOf(s.language, shell?.locale ?? locale ?? void 0) }, SLOW_TIMEOUT_MS);
    })().catch(() => void 0);
  });
}
async function answerOf($, p) {
  try {
    const dir = await read($, sessionsDirSlot);
    if (dir === null) return null;
    const events = parseLog(await ownLogText($, dir, await $.session.id()));
    const at = Date.parse(p.at);
    const asked = events.filter((x) => x.t === "prompt" && x.text === p.text).sort((a, b) => Math.abs(Date.parse(a.at) - at) - Math.abs(Date.parse(b.at) - at))[0];
    if (asked === void 0) return null;
    const answered = events.find((x) => x.t === "answer" && x.turn === asked.turn);
    return answered?.text ?? null;
  } catch {
    return null;
  }
}
var USAGE_DAYS_KEPT = 7;
var USAGE_DAYS_SHOWN = 2;
async function usageBook($) {
  const stored = await read($, usageBookSlot) ?? {};
  return mergeBooks(stored, await read($, usagePendingSlot) ?? {});
}
async function loadStored($) {
  const root = await read($, rootSlot) ?? "";
  let book = {};
  let dismissed = [];
  try {
    book = await $.store.get(`usage:${root}`) ?? {};
  } catch {
    book = {};
  }
  try {
    dismissed = await $.store.get(`dismissed:${root}`) ?? [];
  } catch {
    dismissed = [];
  }
  await update($, usageBookSlot, () => book);
  await update($, dismissedSlot, () => dismissed);
}
var PROMPT_SESSIONS_KEPT = 10;
var PROMPT_TEXT_KEPT = 2e3;
async function storePrompts($) {
  try {
    const id = await $.session.id();
    const prompts = (await readPrompts($)).map((p) => p.text.length > PROMPT_TEXT_KEPT ? { ...p, text: p.text.slice(0, PROMPT_TEXT_KEPT) } : p);
    const was = await $.store.get("prompts:sessions");
    const others = Array.isArray(was) ? was.filter((x) => x !== id) : [];
    if (prompts.length === 0) {
      await $.store.delete(`prompts:${id}`);
      if (Array.isArray(was) && was.length !== others.length) await $.store.set("prompts:sessions", others);
      return;
    }
    await $.store.set(`prompts:${id}`, prompts);
    const order = [...others, id];
    for (const old of order.slice(0, -PROMPT_SESSIONS_KEPT)) await $.store.delete(`prompts:${old}`);
    await $.store.set("prompts:sessions", order.slice(-PROMPT_SESSIONS_KEPT));
  } catch {
  }
}
async function usageNow($) {
  return usesSince(await usageBook($), await nowIso($), USAGE_DAYS_SHOWN);
}
async function usageDrawn($) {
  const [book, now] = await Promise.all([read($, usageBookSlot), nowIso($)]);
  return usesSince(book ?? {}, now, USAGE_DAYS_SHOWN);
}
async function storeUsage($) {
  const pending = await read($, usagePendingSlot) ?? {};
  if (Object.keys(pending).length === 0) return;
  const key = `usage:${await read($, rootSlot) ?? ""}`;
  try {
    const stored = await $.store.get(key) ?? {};
    const merged = pruneBook(mergeBooks(stored, pending), USAGE_DAYS_KEPT);
    await $.store.set(key, merged);
    await update($, usageBookSlot, () => merged);
    await update($, usagePendingSlot, () => ({}));
  } catch {
  }
}
async function dismissedOf($) {
  return await read($, dismissedSlot) ?? [];
}
async function takeOption($, option) {
  const a = option.action;
  if (a.op === "advance") {
    const before = a.file === void 0 ? (await readShell($))?.status?.state?.rev : (await readBoard($))?.items.find((i) => i.file === a.file)?.rev;
    const res = await $.request({ op: "advance", to: a.to }, BRIDGE_TIMEOUT_MS, a.file);
    await loadBoard($);
    if (res !== void 0 && !res.ok) $.ui.toast(`gemworks\uFF1A${res.error.replace(/^gemworks: /, "")}`);
    return res?.ok === true && before !== void 0 ? { ...a.file !== void 0 ? { file: a.file } : {}, rev: before } : void 0;
  }
  if (a.op === "switch-file") {
    await update($, lastFileSlot, () => a.file);
    await $.request({ op: "status" });
    await loadBoard($);
  }
  return void 0;
}
async function inboxOf($, t) {
  const [board, shell, problem, now, said] = await Promise.all([readBoard($), readShell($), read($, problemSlot), nowIso($), t !== void 0 ? Promise.resolve(t) : wordsNow($)]);
  return inboxItems({ shell, timeline: board?.timeline ?? [], problem, now, t: said });
}
async function notifyInbox($) {
  const t = await wordsNow($);
  const items = (await inboxOf($, t)).filter((i) => i.kind !== "broken");
  const seen = await read($, seenInboxSlot);
  const keys = items.map((i) => i.key);
  await update($, seenInboxSlot, () => keys);
  if (seen === null) return;
  const fresh = items.filter((i) => !seen.includes(i.key));
  if (fresh.length === 0 || !(await readSettings($)).notify.inbox) return;
  const first = fresh[0];
  const head = first.kind === "approve" ? first.closes === true ? t("\u9700\u9A8C\u6536\uFF1A{0}", first.title) : t("\u9700\u51B3\u5B9A\uFF1A{0}", first.title) : `${first.verb} ${first.title}`.trim();
  const text = [head, ...first.detail.slice(0, 1)].join("\n");
  try {
    await $.ui.notify(text, { title: "Gemworks" });
  } catch {
  }
}
var PANE_TITLE = "Gemworks";
async function openBoard($, tab, readNow = true) {
  if (tab !== void 0) await update($, tabSlot, () => tab);
  const opened = await $.ui.open({ id: BOARD_ID, title: PANE_TITLE });
  if (await readBoard($) === null) await update($, boardProblemSlot, () => null);
  if (readNow) $.clock.after(0, () => {
    void loadBoard($);
  });
  else if (["items", "made"].includes(await read($, tabSlot))) $.clock.after(0, () => {
    void loadMade($);
  });
  return opened;
}
async function loadWorkflows($) {
  const res = await $.request({ op: "add" }, SLOW_TIMEOUT_MS);
  if (res !== void 0 && res.ok) {
    const value = { bundled: res.workflows ?? [], installed: res.installed ?? [] };
    await update($, workflowsSlot, () => value);
  }
}
async function openDialog($, dialog) {
  const [, , t] = await Promise.all([update($, dialogSlot, () => dialog), update($, sharedTextSlot, () => null), wordsNow($)]);
  if (dialog === null) {
    await $.ui.close({ id: DIALOG_ID });
    return;
  }
  const title = dialog === "settings" ? t("\u8BBE\u7F6E") : dialog === "upgrade" ? t("\u5347\u7EA7") : dialog === "about" ? t("\u5173\u4E8E") : t("\u5206\u4EAB");
  await $.ui.open({ id: DIALOG_ID, title, focus: true, closeOnEscape: true, holdToasts: true });
  if (dialog === "settings") void loadWorkflows($);
}
async function exportSession($, kind, format, extra = {}) {
  const t = await wordsNow($);
  const res = await $.request({ op: "export", kind, format, ...extra }, SLOW_TIMEOUT_MS);
  if (res === void 0) return void 0;
  if (!res.ok) {
    $.ui.toast(t("\u5BFC\u51FA\u5931\u8D25\uFF1A{0}", res.error.replace(/^gemworks: /, "")));
    return void 0;
  }
  if (res.exported !== void 0) {
    const path = res.exported.path;
    $.ui.toast(t("\u5DF2\u5BFC\u51FA {0}", path));
    await update($, exportedSlot, () => path);
  }
  return res.exported?.text;
}
async function sessionDoc($, which, format) {
  const t = await wordsNow($);
  const dir = await read($, sessionsDirSlot);
  let own = "";
  try {
    own = await $.session.id();
  } catch {
  }
  const id = which === "own" ? own : which;
  const known = (await read($, projectSessionsSlot))?.find((s) => s.id === id);
  const host = known?.host ?? (id === own ? $.host : void 0);
  let summary;
  if (dir !== null && id !== "" && host !== void 0) {
    for (const name of [logName(host, id), legacyLogName(host, id)]) {
      try {
        summary = summarize(parseLog(String(await $.fs.read(`${dir}/${name}`))));
        break;
      } catch {
      }
    }
  }
  if (summary === void 0 || summary.turns.length === 0) {
    $.ui.toast(t("\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684\u5185\u5BB9"));
    return void 0;
  }
  if (id === own) summary = withRowIds(summary, await readPrompts($));
  const project = (await gemlDir($))?.split(/[\\/]/).filter((p) => p !== "").slice(-2, -1)[0];
  return { text: logExport(summary, t, format, project), name: `session-${id.slice(0, 8)}`, ...known !== void 0 && id !== own ? { label: sessionLabel(known, "", t) } : {} };
}
var STRICT_FLOW = "#strict";
async function share($, what, how, strip, surface, flowName) {
  const t = await wordsNow($);
  const copy = async (text2) => {
    const r = await $.ui.copy({ text: text2, ...surface !== void 0 ? { surface } : {} });
    $.ui.toast(r.isCopied ? t("\u5DF2\u590D\u5236") : `gemworks\uFF1A${r.reason}`);
  };
  let text;
  if (what === "status") {
    text = await shareStatus($, t);
    if (how === "file") text = await exportSession($, "text", "md", { name: "status", text, strip });
  } else if (what === "session") {
    const s = await sessionDoc($, "own", how === "copy" ? "md" : "geml");
    if (s === void 0) return;
    text = how === "copy" ? s.text : await exportSession($, "text", "geml", { name: s.name, text: s.text, strip });
  } else if (what === "flow" && flowName === STRICT_FLOW) {
    text = await exportSession($, "workflow", "geml", { strip });
  } else if (what === "flow") {
    const flow = (await coachFlowsKept($)).find((f) => f.name === flowName);
    if (flow === void 0) {
      $.ui.toast(t("\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684\u5185\u5BB9"));
      return;
    }
    const whole = exportText(flow, (await practicesKept($))?.list ?? [], await rulesKept($));
    text = how === "file" ? await exportSession($, "text", "geml", { name: `flow-${flow.name}`, text: whole, strip }) : whole;
  } else text = await exportSession($, what, how === "copy" ? "md" : "geml", { strip });
  if (text === void 0 || text === "") {
    if (text === "") $.ui.toast(t("\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684\u5185\u5BB9"));
    return;
  }
  if (how === "copy" && surface !== void 0 && surface !== "terminal") {
    await update($, sharedTextSlot, () => text);
    return;
  }
  if (how === "copy") await copy(text);
  else if (how === "pr") {
    const root = await read($, rootSlot);
    let answer;
    try {
      answer = await $.ui.ask(t("\u53D1\u5230\u5F53\u524D\u5206\u652F\u7684 PR \u8BC4\u8BBA\uFF1F\u8BC4\u8BBA\u5C06\u5BF9\u4ED3\u5E93\u7684\u5176\u4ED6\u4EBA\u53EF\u89C1\u3002"), [t("\u53D1\u51FA\u53BB"), t("\u53D6\u6D88")]);
    } catch {
      return;
    }
    if (answer !== t("\u53D1\u51FA\u53BB")) return;
    try {
      const r = await $.process.run(["gh", "pr", "comment", "--body", text], { cwd: root ?? void 0, timeoutMs: SLOW_TIMEOUT_MS });
      $.ui.toast(r.exitCode === 0 ? r.stdout.trim() || "gh: ok" : `gh: ${r.stderr.trim() || r.stdout.trim()}`);
    } catch (err) {
      $.ui.toast(`gh: ${reasonOf(err)}`);
    }
  }
}
var traceLines = [];
function traceLine($, text) {
  void (async () => {
    if (!(await readSettings($)).trace.enabled) return;
    traceLines.push(`${(/* @__PURE__ */ new Date()).toISOString()} ${text}`);
    if (traceLines.length > 300) traceLines.splice(0, traceLines.length - 300);
    try {
      $.ui.log(`gemworks: ${text}`);
    } catch {
    }
    const root = await read($, rootSlot);
    if (root !== null) await $.fs.write(`${root}/.geml/trace.log`, `${traceLines.join("\n")}
`);
  })().catch(() => void 0);
}
async function loadMemory($) {
  const res = await $.request({ op: "memory" }).catch(() => void 0);
  if (res === void 0 || !res.ok || res.memory === void 0) return;
  const memory = res.memory;
  if (JSON.stringify(memory) !== JSON.stringify(await read($, memorySlot))) await update($, memorySlot, () => memory);
}
var QUEUED_MATCH_MS = 10 * 6e4;
var OPEN_MS = 1e4;
async function openFile($, path, reveal, surface) {
  const t = await wordsNow($);
  const name = baseName(path);
  if (!await $.fs.exists(path).catch(() => false)) {
    $.ui.toast(t("\u627E\u4E0D\u5230\uFF1A{0}", name));
    return;
  }
  const [hostSeen, o] = await Promise.all([read($, hostSlot), read($, originSlot)]);
  const platform = hostSeen?.platform;
  const away = remoteInPlay({ ...surface !== void 0 ? { surface } : {}, clients: [], ...o !== null ? { origin: o } : {} });
  const done = away ? reveal ? "\u5DF2\u5728\u672C\u673A\u7684\u6587\u4EF6\u5939\u91CC\u663E\u793A\uFF1A{0}" : "\u5DF2\u5728\u672C\u673A\u6253\u5F00\uFF1A{0}" : void 0;
  const browser = platform === "win32" && !reveal && opensInBrowser(path) ? await browserOf($) : void 0;
  for (const opener of openersFor(platform, path, reveal, browser)) {
    try {
      const r = await $.process.run(opener.argv, { timeoutMs: OPEN_MS, ...opener.env !== void 0 ? { env: opener.env } : {} });
      if (r.exitCode !== 0) continue;
      if (done !== void 0) $.ui.toast(t(done, name));
      return;
    } catch (err) {
      if (/timed out|still running/i.test(reasonOf(err))) {
        if (done !== void 0) $.ui.toast(t(done, name));
        return;
      }
    }
  }
  $.ui.toast(t("\u6253\u4E0D\u5F00\uFF1A{0}", name));
}
async function browserOf($) {
  const kept = await read($, browserSlot);
  if (kept !== null) return kept === "" ? void 0 : kept;
  let exe = "";
  try {
    const id = progIdOf(String((await $.process.run(BROWSER_PROGID_ARGV, { timeoutMs: 3e3 })).stdout));
    if (id !== void 0) exe = browserExeOf(String((await $.process.run(browserCommandArgv(id), { timeoutMs: 3e3 })).stdout)) ?? "";
  } catch {
  }
  await update($, browserSlot, () => exe);
  return exe === "" ? void 0 : exe;
}
async function shareStatus($, t) {
  const [shell, board, inbox, usage, dismissed] = await Promise.all([readShell($), readBoard($), inboxOf($, t), usageNow($), dismissedOf($)]);
  const item = shell?.status?.item;
  const pending = pendingList(inbox, [...othersWaiting(board, item?.kind === "item" ? item.id : void 0, t), ...board !== null ? toolSuggestions(board, usage, dismissed, t) : []]);
  return statusShareText(shell, pending, board?.artifacts, t);
}
async function tabRows($, e, t, tab) {
  const columns = e.props.bodyColumns;
  const shows = (visible) => (get, otherwise) => visible ? get() : Promise.resolve(otherwise);
  const attention = shows(tab === "items")(() => Promise.all([attentionNow($, t), readQueued($), read($, heldOpenSlot)]).catch(() => null), null);
  const [inbox, board, problem, shell, now, root, filter, expanded, evidence, prompts, project, unfolded, doneOpen, sessionFlow, sessionRuns, flowState, switching, workflows, usage, dismissed, toolQuery, toolMenu, toolNaming, toolsOpen, exported, exportedFor, droppedOpen, artifactMenu, docsOpen] = await Promise.all([
    inboxOf($, t),
    readBoard($),
    read($, boardProblemSlot),
    readShell($),
    nowIso($),
    read($, rootSlot),
    read($, filterSlot),
    read($, expandedSlot),
    read($, evidenceSlot),
    shows(tab === "sessions" || tab === "journal")(() => readPrompts($), []),
    shows(tab === "sessions" || tab === "journal")(async () => {
      const [sessions, own, open, all, decisionsShown] = await Promise.all([read($, projectSessionsSlot), $.session.id().catch(() => ""), read($, openSessionSlot), read($, sessionsAllSlot), read($, decisionsShownSlot)]);
      return { sessions: sessions ?? [], own, open, all: all === true, decisionsShown: typeof decisionsShown === "number" ? decisionsShown : 20 };
    }, null),
    shows(tab === "sessions")(() => read($, expandedTurnSlot), null),
    read($, doneOpenSlot),
    read($, sessionFlowSlot),
    read($, sessionRunsSlot),
    read($, flowStateSlot),
    read($, flowSwitchSlot),
    read($, workflowsSlot),
    usageDrawn($),
    dismissedOf($),
    read($, toolQuerySlot),
    read($, toolMenuSlot),
    read($, toolNamingSlot),
    read($, toolsOpenSlot),
    // The last export's line, while its file is there: one moved or deleted since draws none. A look that fails keeps it.
    shows(tab === "sessions" || tab === "journal")(async () => {
      const [path, at] = await Promise.all([read($, exportedSlot), read($, rootSlot)]);
      if (path === null || path === "" || at === null) return path;
      return await $.fs.exists(projectPath(at, path)).catch(() => true) ? path : null;
    }, null),
    shows(tab === "sessions")(() => read($, exportedForSlot), null),
    shows(tab === "items")(() => read($, droppedOpenSlot), false),
    shows(tab === "items")(() => read($, artifactMenuSlot), null),
    shows(tab === "items")(() => read($, docsOpenSlot), false)
  ]);
  const env = tab === "sessions" ? await envNow($, t, e.surface).then((x) => x.parts, () => []) : [];
  const memory = tab === "sessions" ? { list: await read($, memorySlot), group: await read($, memoryGroupSlot), menu: await read($, memoryMenuSlot), edit: await read($, memoryEditSlot), shown: await read($, memoryShownSlot) ?? 10 } : void 0;
  const made = tab === "items" || tab === "made" ? { madeAll: await read($, madeAllSlot), madeView: await read($, madeViewSlot) } : {};
  const rows = paneRows({
    board,
    problem,
    shell,
    tab,
    columns,
    maxRows: Math.max(4, e.props.scroll.bodyRows - 4),
    t,
    now,
    root: root ?? "",
    env,
    inbox,
    ...made,
    edits: $.can.edit,
    filter,
    expanded,
    evidence,
    prompts,
    ...project !== null ? { project, scrolls: e.surface === "terminal", unfolded } : {},
    ...tab === "items" || tab === "flow" || tab === "made" ? { coach: {
      items: await workItems($),
      flows: await coachFlowsKept($),
      focus: await read($, coachFocusSlot),
      asks: tab === "items" ? await openAsks($) : [],
      own: await $.session.id().catch(() => ""),
      open: await read($, workOpenSlot) ?? [],
      practices: (await practicesKept($))?.list ?? [],
      expanded: await read($, manualExpandedSlot),
      menu: await read($, manualMenuSlot),
      anywhereFrom: Number(await read($, manualAnywhereSlot) ?? 0) || 0,
      triageView: { folded: await read($, triageFoldedSlot) ?? [], groupsFolded: await read($, triageGroupsFoldedSlot) ?? [], choices: await read($, triageChoicesSlot) ?? {}, details: await read($, triageDetailsSlot) ?? [] },
      unfolded: await read($, workUnfoldedSlot),
      sessions: await read($, projectSessionsSlot) ?? [],
      proposals: await proposalsKept($),
      rules: await rulesKept($),
      skipped: skippedSteps(await workItems($), await coachFlowsKept($), await proposalsKept($)),
      gone: await goneOnKept($),
      doing: await doingKept($),
      parts: { open: await read($, partsOpenSlot) ?? [], chosen: await read($, partsChosenSlot) ?? [] },
      ...tab === "flow" ? { ledger: await ledgerKept($) } : {}
    } } : {},
    exportedFor,
    doneOpen,
    droppedOpen,
    sessionItem: sessionFlow,
    ...tab === "sessions" ? { moved: await movedOf($, t) } : {},
    sessionLimit: await read($, turnsShownSlot),
    picked: await read($, pickedSlot) ?? [],
    tidying: await read($, tidyingSlot) === true,
    sessionRuns: sessionRuns ?? [],
    flowState,
    switching,
    workflows,
    usage,
    dismissed,
    toolQuery,
    toolMenu,
    toolNaming,
    toolsOpen: toolsOpen ?? [],
    outward: await outwardKept($),
    ...tab === "tools" ? { spends: await read($, projectSessionsSlot) } : {},
    exported,
    artifactMenu,
    docsOpen,
    ...memory !== void 0 ? { memory } : {}
  });
  const here = await attention;
  const asked = here !== null && here[0].attention !== null && !here[0].attention.consumed ? here[0].attention.asks : void 0;
  return here === null ? rows : [...nowRows({ reply: here[0].reply, standing: here[0].standing, memory: here[0].memory, queued: here[1], picks: here[0].attention?.picks ?? [], ...asked !== void 0 ? { asked } : {}, t }), ...heldRows(here[0].held, here[2], t, now), ...rows];
}
var REPO = "https://github.com/geml-spec/gemworks";
var LICENSE = "AGPL-3.0-only";
var LINKS = {
  docs: { zh: `${REPO}/blob/main/README.zh.md`, other: `${REPO}#readme` },
  repo: REPO,
  feedback: `${REPO}/issues`,
  changelog: `${REPO}/blob/main/CHANGELOG.md`
};
var LATE = /* @__PURE__ */ Symbol("late");
function marketplaceOf(root) {
  return root.split("\\").join("/").match(/\/plugins\/(?:cache|marketplaces)\/([^/]+)\//)?.[1];
}
async function headerRows($, t) {
  const [shell, stored] = await Promise.all([readShell($), read($, versionSlot)]);
  const s = shell?.status ?? null;
  const version = stored ?? shell?.versions?.gemworks ?? "";
  const synced = shell?.versions?.gemworks;
  const dialogs = ["share", "settings", "upgrade", "about"].map((d) => ({ key: `dialog-${d}`, label: d === "share" ? t("\u5206\u4EAB") : d === "settings" ? t("\u8BBE\u7F6E") : d === "upgrade" ? t("\u5347\u7EA7") : t("\u5173\u4E8E"), action: { op: "dialog", dialog: d } }));
  const head = { version, dialogs, ...synced !== void 0 && synced !== "" && version !== "" && synced !== version ? { synced } : {} };
  if (s !== null && s.item.kind === "item") {
    return { ...head, name: s.title ?? s.item.id, ...s.state !== void 0 ? { stage: s.paused ? `${s.state.title} \xB7 ${t("\u5DF2\u6682\u505C")}` : s.state.title } : {}, flow: s.workflow.title };
  }
  if (s !== null && s.item.kind === "inactive") return { ...head, reason: s.item.reason };
  return head;
}
async function dialogRows($, t, dialog, columns, surface) {
  const terminal = surface === "terminal";
  const text = (s2, tone = "normal") => ({ kind: "text", text: truncate(s2, columns), tone });
  const label = (key, s2) => ({ kind: "label", key, text: s2 });
  const check = (key, checked, said, note) => ({ kind: "check", key: `set-${key}`, label: said, ...note !== void 0 ? { note } : {}, on: checked, action: { op: "setting", key, value: !checked } });
  const rows = [];
  const [shell, stored, s, locale, picked, shown, status] = await Promise.all([
    readShell($),
    read($, versionSlot),
    readSettings($),
    read($, localeSlot),
    read($, shareSlot),
    read($, sharedTextSlot),
    dialog === "share" ? shareStatus($, t) : Promise.resolve("")
  ]);
  const version = stored ?? shell?.versions?.gemworks ?? "?";
  if (dialog === "settings") {
    const system = langOf("system", shell?.locale ?? locale ?? void 0);
    const names = { zh: "\u4E2D\u6587", en: "English", ja: "\u65E5\u672C\u8A9E" };
    const languages = [["system", t("\u8DDF\u968F\u7CFB\u7EDF\uFF08{0}\uFF09", names[system] ?? system)], ["zh", "\u4E2D\u6587"], ["en", "English"], ["ja", "\u65E5\u672C\u8A9E"]];
    rows.push(label("language", t("\u8BED\u8A00")), {
      kind: "select",
      key: "lang",
      label: t("\u504F\u597D\u8BED\u8A00"),
      value: s.language,
      options: languages.map(([value, l]) => ({ value, label: l })),
      actions: Object.fromEntries(languages.map(([value]) => [value, { op: "setting", key: "language", value }]))
    }, text(t("\u72B6\u6001\u5E26\u3001\u770B\u677F\u3001\u63D0\u9192\u7684\u6587\u5B57\u8DDF\u7740\u6362\uFF1B\u6D41\u7A0B\u81EA\u5DF1\u7684\u6807\u9898\u548C\u8BF4\u660E\u4FDD\u6301\u4F5C\u8005\u5199\u7684\u8BED\u8A00\u3002"), "dim"));
    if ($.can.model) rows.push(label("judge", t("\u72B6\u6001\u5E26")), check("judge.enabled", s.judge.enabled, t("\u53EF\u76F4\u63A5\u8F93\u5165\u56DE\u7B54\u72B6\u6001\u5E26\u4E0A\u7684\u95EE\u9898"), t("\u7528\u5C0F\u6A21\u578B\u628A\u4F60\u8F93\u5165\u7684\u6587\u5B57\u5339\u914D\u5230\u5F85\u4F60\u51B3\u5B9A\u7684\u95EE\u9898\uFF1B\u6709\u628A\u63E1\u76F4\u63A5\u9009\uFF0C\u5426\u5219\u5148\u95EE\u3002")));
    if ($.can.model) rows.push(label("learn", t("\u5B66\u4E60")), check("learn.enabled", s.learn.enabled, t("\u4ECE\u4F60\u7684\u7EA0\u6B63\u91CC\u63D0\u8BAE\u505A\u6CD5\u548C\u6D41\u7A0B\u6B65\u9AA4"), t("\u6BCF\u6761\u63D0\u793A\u8BCD\u4EA4\u7ED9\u5C0F\u6A21\u578B\u5F52\u7C7B\uFF0C\u6512\u6210\u7EA0\u6B63\u8D26\u672C\u3001\u63D0\u8BAE\u6D41\u7A0B\u6B65\u9AA4\uFF1B\u5173\u6389\u540E\u4E0D\u518D\u8BFB\u4F60\u7684\u63D0\u793A\u8BCD\u3002")));
    if ($.can.critique) rows.push(label("critique", t("\u540E\u53F0\u8BC4\u8BBA")), check("critique.enabled", s.critique.enabled, t("\u5DE5\u4F5C\u9879\u5B8C\u6210\u540E\uFF0C\u5728\u540E\u53F0\u8BF7\u591A\u4E2A\u89C6\u89D2\u627E\u95EE\u9898"), t("\u6BCF\u4E2A\u9879\u76EE\u6BCF\u5929\u6700\u591A\u82B1 100 \u4E07 token\uFF1B\u5173\u95ED\u540E\uFF0C\u5230\u8FBE\u8BC4\u8BBA\u8FD9\u4E00\u6B65\u7684\u5DE5\u4F5C\u9879\u8BB0\u4E3A\u672A\u8BC4\u8BBA\u3002")));
    if (terminal) {
      rows.push(
        label("notify", t("\u684C\u9762\u63D0\u9192")),
        check("notify.inbox", s.notify.inbox, t("\u5F85\u4F60\u51B3\u5B9A\u7684\u95EE\u9898")),
        check("notify.confirm", s.notify.confirm, t("\u5DE5\u4F5C\u9879\u5230\u4E86\u8981\u4F60\u786E\u8BA4\u7684\u4E00\u6B65")),
        check("notify.refusal", s.notify.refusal, t("\u88AB\u89C4\u5B9A\u62E6\u4E0B"), t("\u540C\u4E00\u539F\u56E0 3 \u5206\u949F\u5185\u53EA\u63D0\u4E00\u6B21"))
      );
      if (shell?.status !== null && shell?.status !== void 0) rows.push(label("strict", t("\u56FA\u5316\u6D41\u7A0B")), check("notify.stage", s.notify.stage, t("\u9636\u6BB5\u53D8\u66F4\u65F6\u63D0\u9192")));
    }
    rows.push(label("trace", t("\u8BCA\u65AD")), check("trace.enabled", s.trace.enabled, t("\u8BB0\u5F55\u770B\u677F\u7684\u70B9\u51FB\u548C\u753B\u9762"), t("\u5199\u8FDB\u5BF9\u8BDD\u548C .geml/trace.log\uFF0C\u6392\u67E5\u770B\u677F\u95EE\u9898\u65F6\u6253\u5F00\uFF1B\u6253\u5F00\u540E\u5BF9\u8BDD\u91CC\u4F1A\u591A\u51FA\u5F88\u591A\u884C\u3002")));
  } else if (dialog === "upgrade") {
    rows.push({ kind: "panel", key: "version", lines: [{ text: t("\u5F53\u524D {0}", version), tone: "normal", bold: true }] });
    const commands = $.plugin.update;
    const keyed = (base, i) => i === 0 ? base : `${base}-${i}`;
    if (terminal && commands.length > 0) {
      rows.push({ kind: "buttons", items: commands.map((command, i) => ({ key: keyed("copy-update", i), label: `${t("\u66F4\u65B0")}: ${command}`, primary: i === 0, action: { op: "copy", text: command } })) });
    } else if (commands.length > 0) {
      rows.push(text(commands.length === 1 ? t("\u66F4\u65B0\u547D\u4EE4\uFF08\u5728\u7EC8\u7AEF\u91CC\u8FD0\u884C\uFF09") : t("\u66F4\u65B0\u547D\u4EE4\uFF08\u5728\u7EC8\u7AEF\u91CC\u4F9D\u6B21\u8FD0\u884C\uFF09"), "dim"));
      commands.forEach((command, i) => rows.push({ kind: "prose", key: keyed("update-command", i), text: command }));
    }
    let notes = [];
    try {
      notes = releaseNotesOf(String(await $.fs.read(`${$.plugin.root}/CHANGELOG.md`)), version);
    } catch {
    }
    if (notes.length > 0) {
      rows.push(label("notes", t("\u672C\u7248\u66F4\u65B0\u5185\u5BB9")));
      for (const line of notes) rows.push(text(`\xB7 ${line}`));
    }
    rows.push({ kind: "linkrow", key: "link-changelog", items: [{ href: LINKS.changelog, label: t("\u5B8C\u6574 CHANGELOG") }] }, { kind: "rule", key: "rule-upgrade" });
    const market = marketplaceOf($.plugin.root);
    if (market !== void 0) rows.push(text(t("\u88C5\u5728 marketplace {0}", market), "dim"));
    rows.push(text($.can.fill ? t("\u66F4\u65B0\u540E\u4E0B\u4E00\u4E2A\u4F1A\u8BDD\u751F\u6548\uFF1B\u672C\u4F1A\u8BDD\u4E0D\u53D7\u5F71\u54CD") : t("\u66F4\u65B0\u540E\u8981\u91CD\u542F\uFF0C\u65B0\u7248\u672C\u624D\u4F1A\u52A0\u8F7D"), "dim"));
  } else if (dialog === "about") {
    rows.push({ kind: "image", key: "lockup", svg: LOCKUP_SVG, alt: "Gemworks", width: 180 });
    rows.push(text(t("\u628A\u5199\u4E0B\u4E00\u6761\u63D0\u793A\u8BCD\u524D\u8981\u770B\u7684\u4FE1\u606F\u653E\u5728\u4E00\u5904\uFF1A\u5DE5\u4F5C\u8FDB\u5EA6\u3001\u5F85\u51B3\u5B9A\u4E8B\u9879\u3001\u4EA7\u7269\u3002\u6D41\u7A0B\u7528 GEML \u7F16\u5199\uFF0C\u53EF\u66FF\u6362\u3001\u8C03\u6574\u3001\u5BFC\u5165\u3002")));
    const engine = await read($, engineSlot);
    rows.push({ kind: "facts", key: "facts", rows: [[t("\u63D2\u4EF6"), `gemworks ${version}`], ...engine !== null ? [["Claude Code", engine]] : [], [t("\u8BB8\u53EF"), LICENSE]] }, { kind: "rule", key: "rule-about" });
    const zh = langOf(s.language, shell?.locale ?? locale ?? void 0) === "zh";
    rows.push({ kind: "linkrow", key: "links", items: [
      { href: zh ? LINKS.docs.zh : LINKS.docs.other, label: t("\u8BF4\u660E\u6587\u6863") },
      { href: LINKS.repo, label: t("\u4ED3\u5E93") },
      { href: LINKS.feedback, label: t("\u53CD\u9988") }
    ] });
  } else {
    const here = shell?.status;
    if (here?.item.kind === "item") rows.push({ kind: "heading", key: "share-title", text: t("\u5206\u4EAB {0}", here.title ?? here.item.id), sub: "" });
    const strict = here !== null && here !== void 0;
    const [flows, practices, own] = await Promise.all([coachFlowsKept($), practicesKept($), $.session.id().then(async (id) => turnItem(await workItems($), id)?.flow).catch(() => void 0)]);
    const flowChoices = [...flows.map((f) => ({ name: f.name, title: f.title })), ...strict ? [{ name: STRICT_FLOW, title: t("{0}\uFF08\u56FA\u5316\u6D41\u7A0B\uFF09", here.workflow.title) }] : []];
    const kept = picked ?? { what: "status", how: "copy", strip: true };
    const flowName = flowChoices.some((f) => f.name === kept.flow) ? kept.flow : (flowChoices.find((f) => f.name === own) ?? flowChoices[0])?.name;
    const flowTitle = flowChoices.find((f) => f.name === flowName)?.title ?? "";
    const flowPractices = (practices?.list ?? []).filter((p) => p.flow === flowName && p.deleted !== true && p.layer !== "personal").length;
    const whats = [
      ["status", t("\u5F53\u524D\u4F4D\u7F6E"), t("\u8FDB\u5EA6\u3001\u5F85\u529E\u3001\u6700\u8FD1\u4EA7\u7269")],
      ...flowName !== void 0 ? [["flow", t("\u4E00\u6761\u6D41\u7A0B"), flowName === STRICT_FLOW ? t("{0} \xB7 \u72B6\u6001\u673A\u548C\u5B83\u7528\u7684\u5DE5\u5177\uFF0C\u7ED9\u522B\u7684\u9879\u76EE\u7528", flowTitle) : t("{0} \xB7 \u542B {1} \u6761\u505A\u6CD5\uFF0C\u7ED9\u522B\u7684\u9879\u76EE\u6216\u540C\u4E8B\u7528", flowTitle, flowPractices)]] : [],
      ["session", t("\u672C\u4F1A\u8BDD"), t("\u63D0\u793A\u8BCD\u548C\u90A3\u4E00\u8F6E\u505A\u4E86\u4EC0\u4E48\uFF1B\u5DE5\u5177\u8C03\u7528\u7684\u8F93\u51FA\u4E0D\u5E26")],
      ...strict ? [["journal", t("\u8FD9\u4E2A\u5DE5\u4F5C\u9879\u7684\u8BB0\u5F55"), t("\u6BCF\u6B21\u9636\u6BB5\u53D8\u66F4\u3001\u51ED\u636E\u3001\u4EA7\u7269\u3001\u88AB\u62E6\uFF0C\u5E26\u54C8\u5E0C\u94FE\uFF0C\u5BF9\u65B9\u80FD\u6821\u9A8C")]] : []
    ];
    const choice = whats.some(([w]) => w === kept.what) ? kept : { ...kept, what: "status" };
    rows.push(label("what", t("\u5206\u4EAB\u5185\u5BB9")));
    for (const [what, said, note] of whats) {
      rows.push({ kind: "radio", key: `what-${what}`, label: said, note, on: choice.what === what, action: { op: "share-pick", what } });
      if (what === "flow" && choice.what === "flow" && flowChoices.length > 1) rows.push({ kind: "buttons", items: flowChoices.map((f) => ({ key: `flow-${f.name}`, label: f.title, ...f.name === flowName ? { primary: true } : {}, action: { op: "share-pick", flow: f.name } })) });
    }
    rows.push(label("how", t("\u5206\u4EAB\u65B9\u5F0F")), { kind: "buttons", items: [["copy", terminal ? t("\u590D\u5236\u6587\u5B57") : t("\u663E\u793A\u6587\u5B57")], ["file", t("\u5B58\u6210\u6587\u4EF6")], ["pr", t("PR \u8BC4\u8BBA")]].map(([how, said]) => ({ key: `how-${how}`, label: said, ...choice.how === how ? { primary: true } : {}, action: { op: "share-pick", how } })) });
    if (choice.what === "status") rows.push({ kind: "panel", key: "preview", lines: status.split("\n").filter((line) => line !== "").map((line) => ({ text: line, tone: "normal" })) });
    rows.push({ kind: "check", key: "strip", label: t("\u53BB\u6389\u547D\u4EE4\u884C\u91CC\u7684\u7EDD\u5BF9\u8DEF\u5F84"), on: choice.strip, action: { op: "share-pick", strip: !choice.strip } });
    rows.push({ kind: "buttons", end: true, items: [
      { key: "share-cancel", label: t("\u53D6\u6D88"), action: { op: "dialog", dialog: null } },
      { key: "share-go", label: choice.how === "copy" ? terminal ? t("\u590D\u5236") : t("\u663E\u793A") : choice.how === "file" ? t("\u5B58\u6210\u6587\u4EF6") : t("\u53D1 PR \u8BC4\u8BBA"), primary: true, action: { op: "share", what: choice.what, how: choice.how, strip: choice.strip, ...choice.what === "flow" && flowName !== void 0 ? { flow: flowName } : {} } }
    ] });
    if (shown !== null && shown !== "") rows.push(text(t("\u9009\u4E2D\u540E\u590D\u5236"), "dim"), { kind: "prose", key: "shared-text", text: shown });
  }
  return rows;
}
var BOARD_READ_MS = 4e3;
async function within($, ms, work) {
  if (typeof AbortController === "undefined") return work;
  const ctl = new AbortController();
  let timer;
  try {
    timer = $.clock.sleep(ms, { signal: ctl.signal }).then(() => LATE, () => new Promise(() => void 0));
  } catch {
    return work;
  }
  try {
    const r = await Promise.race([work, timer]);
    return r === LATE ? void 0 : r;
  } finally {
    ctl.abort();
  }
}
async function boardView($, e, t) {
  const kept = await read($, tabSlot).catch(() => null);
  const tab = TAB_IDS.includes(kept) ? kept : HOME_TAB;
  const label = tabs(t).find((x) => x.id === tab)?.label ?? tab;
  const failed = (why) => ({ kind: "text", text: truncate(t("gemworks\uFF1A{0}\u753B\u4E0D\u51FA\u6765\uFF08{1}\uFF09", label, why), e.props.bodyColumns), tone: "error" });
  const [head, rows] = await Promise.all([
    within($, BOARD_READ_MS, headerRows($, t)).catch(() => void 0),
    within($, BOARD_READ_MS, tabRows($, e, t, tab)).then(
      (r) => r ?? [failed(t("\u8BFB\u53D6\u8D85\u65F6"))],
      (err) => [failed(reasonOf(err))]
    )
  ]);
  return { head, tab, label, rows, tabs: tabs(t).map((x) => ({ id: x.id, label: x.label, active: x.id === tab, action: { op: "tab", tab: x.id } })) };
}
async function loadFacts($) {
  let session;
  try {
    session = await $.session.id();
  } catch {
  }
  const res = await $.request({ op: "attention", ...session !== void 0 && session !== "" ? { session } : {} }, SLOW_TIMEOUT_MS);
  if (res === void 0 || !res.ok) return;
  const host = res.host;
  if (host !== void 0 && JSON.stringify(host) !== JSON.stringify(await read($, hostSlot))) {
    await update($, hostSlot, () => host);
    $.ui.invalidate("ui.render");
  }
  if (res.attention === void 0) return;
  const dir = res.sessions;
  if (dir !== void 0 && dir !== await read($, sessionsDirSlot) && await read($, boundSlot) === null) {
    await update($, sessionsDirSlot, () => dir);
    await loadProjectSessions($);
  }
  const facts = res.attention;
  const dismissed = await dismissedOf($);
  const kept = heldSteps(dismissed, facts).dismissed;
  if (kept.length !== dismissed.length) {
    await update($, dismissedSlot, () => kept);
    try {
      await $.store.set(`dismissed:${await read($, rootSlot) ?? ""}`, kept);
    } catch {
    }
  }
  if (JSON.stringify(facts) === JSON.stringify(await read($, factsSlot))) return;
  await update($, factsSlot, () => facts);
  $.ui.invalidate("ui.render");
}
var PROMPTS_KEPT = 300;
async function restoreFromLog($) {
  const dir = await read($, sessionsDirSlot);
  if (dir === null) return;
  try {
    const log = summarize(parseLog(await ownLogText($, dir, await $.session.id())));
    const was = await readPrompts($);
    if (withLogged(was, log).length === was.length) return;
    await update($, promptsSlot, (w) => withLogged(w ?? [], log).slice(-PROMPTS_KEPT));
    $.clock.after(0, () => {
      void storePrompts($);
    });
    traceLine($, `prompts: back from the record, ${(await readPrompts($)).length - was.length}`);
  } catch {
  }
}
async function critiqueBand($, t) {
  const left = pendingTriage(await read($, projectSessionsSlot) ?? [], await workItems($)).reduce((n, x) => n + x.left.length, 0);
  if (left > 0) return { key: "band-critique", label: t("\u8BC4\u8BBA\uFF1A{0} \u6761\u5F85\u5904\u7406", left), action: { op: "open-board", tab: "items" } };
  if ((await read($, critiqueHeldSlot) ?? []).length > 0) return { key: "band-critique", label: t("\u8BC4\u8BBA\uFF1A\u4ECA\u5929\u8BC4\u8BBA\u989D\u5EA6\u7528\u5B8C\u4E86"), action: { op: "open-board", tab: "tools" } };
  return void 0;
}
async function bandNow($, t, o) {
  let view;
  let workflow = false;
  let waitingOnPerson = 0;
  let notice = null;
  try {
    const shell = await readShell($);
    const board = await readBoard($);
    const item = shell?.status?.item;
    const inbox = pendingList(await inboxOf($, t), [...othersWaiting(board, item?.kind === "item" ? item.id : void 0, t), ...board !== null ? [...toolSuggestions(board, await usageDrawn($), await dismissedOf($), t), ...ciSuggestions(board, shell?.units ?? [], await dismissedOf($), t)] : []]);
    workflow = shell?.status != null || (await coachFlowsKept($)).length > 0;
    waitingOnPerson = inbox.length;
    const init = await read($, initSlot);
    notice = init === null ? null : init.state === "running" ? { text: t("\u6B63\u5728\u4E86\u89E3\u8FD9\u4E2A\u9879\u76EE\u4EE5\u524D\u7684\u4F1A\u8BDD\uFF08{0}/{1}\uFF09\uFF0C\u53EA\u5B58\u5728\u672C\u673A .geml/ \u76EE\u5F55", init.done, init.total), tone: "dim" } : { text: `${t("\u521D\u59CB\u5316\u5B8C\u6BD5\u3002\u6B22\u8FCE\u4F7F\u7528\u3002")}${init.failed > 0 ? t("\uFF08{0} \u4E2A\u4F1A\u8BDD\u8BFB\u4E0D\u4E86\uFF09", init.failed) : ""}`, tone: "normal" };
    view = bandView({
      shell,
      problem: o.gap ?? await read($, problemSlot),
      setup: await read($, setupSlot),
      notice,
      todo: await read($, todoSlot),
      inbox,
      timeline: board?.timeline ?? [],
      now: await nowIso($),
      t
    });
    if (view.verb === t("\u8FDB\u884C\u4E2D")) {
      const session = await $.session.id().catch(() => "");
      const own = (await read($, projectSessionsSlot) ?? []).find((x) => x.id === session);
      const line = coachBand(await workItems($), await coachFlowsKept($), session, t, own?.turns.at(-1)?.at, await goneOnKept($), await doingKept($));
      if (line !== void 0) view = { ...view, verb: line.verb, title: line.title, note: line.note, detail: line.detail, actions: line.actions, ...line.more.count > 0 ? { more: line.more } : {} };
      else if (view.title === "") view = { ...view, verb: "", title: t("\u7A7A\u95F2") };
    }
    if (shell === null && o.retrying && view.tone !== "error") view = { ...view, note: t("\u6865\u63A5\u672A\u5E94\u7B54\uFF0C\u91CD\u8BD5\u4E2D") };
  } catch (err) {
    view = { verb: "", title: `gemworks\uFF1A\u72B6\u6001\u5E26\u753B\u4E0D\u51FA\u6765\uFF08${reasonOf(err)}\uFF09`, tone: "error", note: "", detail: "", actions: [], more: { count: 0, detail: "" } };
  }
  const judged = await read($, judgedSlot);
  if (judged !== null && Date.parse(await nowIso($)) - Date.parse(judged.at) < JUDGEMENT_MS) {
    const line = judgementLine(judged, t);
    view = { ...view, verb: t("\u5224\u5B9A"), title: line.title, tone: "normal", note: line.note, detail: `${judged.said}${SEP}${line.title}${line.note !== "" ? `${SEP}${line.note}` : ""}`, actions: line.actions };
  }
  let attentionPresses = null;
  let question;
  const judgedFresh = judged !== null && Date.parse(await nowIso($)) - Date.parse(judged.at) < JUDGEMENT_MS;
  if (view.tone !== "error" && !judgedFresh) {
    try {
      const at = await attentionNow($, t);
      const workflowWaits = waitingOnPerson > 0 || view.verb === t("\u5DF2\u6682\u505C");
      if (at.line !== null && (at.line.lead !== null || !workflowWaits)) {
        view = { verb: "", title: at.line.text, tone: at.line.lead === "broken" ? "error" : at.line.lead === "maybe" ? "dim" : "normal", note: "", detail: at.line.text, actions: [], more: { count: 0, detail: "" } };
        attentionPresses = [...pressablesFor(at.lead, at.line.options, t), ...stepPressables(at.line.steps, t)];
        question = at.line.full;
        const pressed = pressedOf(attentionPresses, await readQueued($));
        if (pressed !== void 0) {
          view = { ...view, note: pendingNote(pressed, t) };
          attentionPresses = [];
        }
      }
    } catch {
    }
  }
  if (notice !== null && attentionPresses !== null && view.note === "") view = { ...view, note: notice.text };
  let proposed;
  let learned;
  let critiqued;
  try {
    critiqued = await critiqueBand($, t);
  } catch {
  }
  try {
    const nowAt = await nowIso($);
    const openProposals = (await proposalsKept($)).filter((p) => p.status === "open");
    const skipped = skippedSteps(await workItems($), await coachFlowsKept($), await proposalsKept($));
    const fresh = ((await practicesKept($))?.list ?? []).filter((p) => p.deleted !== true && isNew(p, nowAt, 1));
    if (fresh.length > 0) learned = { key: "band-learned", label: t("\u65B0\u5B66\u5230 {0} \u6761", fresh.length), action: { op: "open-board", tab: "flow", expand: [...new Set(fresh.map((p) => p.flow))] } };
    if (openProposals.length + skipped.length > 0) proposed = { key: "band-proposals", label: t("{0} \u6761\u63D0\u8BAE", openProposals.length + skipped.length), action: { op: "open-board", tab: "flow", expand: [.../* @__PURE__ */ new Set([...openProposals.filter((p) => p.kind !== "new-flow").map((p) => p.flow), ...skipped.map((x) => x.flow)])] } };
  } catch {
  }
  const options = attentionPresses ?? view.actions;
  const tail = [
    ...view.more.count > 0 ? [{ key: "more", label: t("\u8FD8\u6709 {0} \u4EF6", view.more.count), action: { op: "open-board", tab: "items" } }] : [],
    ...workflow ? [{ key: "board", label: t("\u770B\u677F"), action: { op: "open-board", tab: "items" } }] : []
  ];
  return { view, workflow, options, tail, ...question !== void 0 ? { question } : {}, ...critiqued !== void 0 ? { critiqued } : {}, ...learned !== void 0 ? { learned } : {}, ...proposed !== void 0 ? { proposed } : {} };
}
async function writeRule($, args) {
  const pending = await read($, pendingRuleSlot);
  const id = typeof args["practice"] === "string" ? args["practice"] : "";
  if (pending === null || pending !== id) return "Not recorded: a rule is written only for the practice whose \u6539\u6210\u89C4\u5B9A the person pressed.";
  const practice = ((await practicesKept($))?.list ?? []).find((p) => p.id === id);
  const flow = (await coachFlows($)).find((f) => f.name === practice?.flow);
  const requires = typeof args["requires"] === "string" ? args["requires"] : "";
  const key = typeof args["key"] === "string" ? args["key"].trim() : "";
  if (practice === void 0 || flow === void 0) return "Not recorded: that practice is gone.";
  if (!flow.states.some((st) => st.id === requires && !st.final)) return `Not recorded: ${flow.name} has no step "${requires}" (${flow.states.map((st) => st.id).join(", ")}).`;
  if (key === "" || !/^[A-Za-z_][\w.-]*(\(.*\))?$/s.test(key)) return "Not recorded: key is a tool key, as Bash(npm run deploy*).";
  await loadGrowth($);
  const at = await nowIso($);
  const text = typeof args["text"] === "string" && args["text"].trim() !== "" ? args["text"].trim() : practice.text;
  const rule = { id: `r${Date.parse(at).toString(36).slice(-6)}`, flow: flow.name, requires, key, text, why: practice.why, at, layer: "project", from: `practice:${practice.id}` };
  await saveRules($, [...await rulesKept($), rule]);
  await update($, pendingRuleSlot, () => null);
  return `Rule written: ${key} is held while \xAB${flow.states.find((st) => st.id === requires)?.title ?? requires}\xBB is unmet.`;
}

export {
  settingsFrom,
  NO_MEMORY,
  read,
  update,
  shellSlot,
  problemSlot,
  rootSlot,
  lastFileSlot,
  todoSlot,
  dialogSlot,
  settingsSlot,
  localeSlot,
  versionSlot,
  attentionSlot,
  sessionsDirSlot,
  projectSessionsSlot,
  practicesSlot,
  nativePath,
  fullPath,
  pickSessionExport,
  carryOn,
  fillPrompt,
  told,
  PRESS_CONSENT,
  handOn,
  handedToast,
  pressSay,
  CAPTURE_MS,
  capture,
  act,
  waitingTriage,
  loadOutward,
  outwardKept,
  bar,
  goneOnKept,
  doingKept,
  readQueued,
  setQueued,
  STORE_SETTINGS,
  reasonOf,
  takenOut,
  nowIso,
  readShell,
  readBoard,
  readPrompts,
  settingsReadAt,
  settingsStored,
  settingsStale,
  SETTINGS_FRESH_MS,
  readSettings,
  wordsNow,
  turnBusy,
  setTurnBusy,
  loadMade,
  loadBoard,
  readAttention,
  factsNow,
  attentionNow,
  attentionOnPrompt,
  judgeOpenAsks,
  envNow,
  OWN_HOST,
  ownLogText,
  appendOwn,
  logsRead,
  loadProjectSessions,
  pressSent,
  coachFlows,
  keptFlows,
  coachFlowsKept,
  openAsks,
  freshWorkItems,
  workItems,
  movedOf,
  briefFor,
  gemlDir,
  loadGrowth,
  proposalsKept,
  rulesKept,
  outwardChanged,
  saveProposals,
  saveRules,
  writeOwnFlow,
  loadPractices,
  practicesKept,
  triageOf,
  LEDGER_MODEL,
  THEME_RUNS,
  theming,
  loadCorrections,
  correctionsKept,
  ledgerKept,
  themeLedger,
  CHECK_RUNS,
  checkLedger,
  proposeFlows,
  signoffAfter,
  answerOf,
  USAGE_DAYS_KEPT,
  USAGE_DAYS_SHOWN,
  usageBook,
  loadStored,
  PROMPT_SESSIONS_KEPT,
  PROMPT_TEXT_KEPT,
  storePrompts,
  usageNow,
  usageDrawn,
  storeUsage,
  dismissedOf,
  takeOption,
  inboxOf,
  notifyInbox,
  PANE_TITLE,
  openBoard,
  loadWorkflows,
  openDialog,
  exportSession,
  sessionDoc,
  STRICT_FLOW,
  share,
  traceLines,
  traceLine,
  loadMemory,
  QUEUED_MATCH_MS,
  OPEN_MS,
  openFile,
  browserOf,
  shareStatus,
  tabRows,
  REPO,
  LICENSE,
  LINKS,
  LATE,
  marketplaceOf,
  headerRows,
  dialogRows,
  BOARD_READ_MS,
  within,
  boardView,
  loadFacts,
  PROMPTS_KEPT,
  restoreFromLog,
  critiqueBand,
  bandNow,
  writeRule
};
