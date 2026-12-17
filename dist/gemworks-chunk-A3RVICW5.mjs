import {
  briefMark
} from "./gemworks-chunk-Q4BSIWTH.mjs";
import {
  checklistsOf,
  itemProgress,
  stepOwed
} from "./gemworks-chunk-RCM45EJO.mjs";
import {
  keyMatches
} from "./gemworks-chunk-7V6DATRB.mjs";

// src/core/brief.ts
var SAY_ZH = (key, ...args) => key.replace(/\{(\d+)\}/g, (hole, n) => args[Number(n)] !== void 0 ? String(args[Number(n)]) : hole);
var BRIEF_DIR = "briefs";
var briefName = (id) => `${id.replace(/[^A-Za-z0-9._-]+/g, "-")}.geml`;
function decisionsOfItem(id, sessions) {
  const out = [];
  for (const s of sessions) {
    const moved = new Set(s.turns.filter((t) => (t.moved ?? []).some((m) => m.id === id)).map((t) => t.turn));
    for (const d of s.decisions) {
      if (d.item !== void 0 ? d.item !== id : !moved.has(d.turn)) continue;
      out.push({ text: d.text, by: d.by, at: d.at, ...d.said !== void 0 ? { said: d.said } : {}, ...d.pressed === true ? { pressed: true } : {} });
    }
  }
  out.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  return out.filter((d, i) => out.findIndex((x) => x.text === d.text) === i);
}
var flat = (s) => s.replace(/\s+/g, " ").trim();
function briefText(item, flow, decisions, t = SAY_ZH, project) {
  const out = [
    `# ${t("\u7B80\u62A5\uFF1A{0}\uFF08#{1}\uFF09", flat(item.title), item.id)}`,
    "",
    t("\u5148\u6838\u5BF9\u4E0B\u9762\u7684\u80CC\u666F\u548C\u5DF2\u5B9A\u7684\u4E8B\uFF1A\u548C\u4EE3\u7801\u6216\u5B9E\u9645\u60C5\u51B5\u5BF9\u4E0D\u4E0A\uFF0C\u5C31\u505C\u4E0B\u6765\u95EE\uFF0C\u4E0D\u8981\u7167\u7740\u505A\u3002")
  ];
  if (item.goal !== "") out.push("", `## ${t("\u76EE\u6807")}`, "", flat(item.goal));
  for (const l of checklistsOf(item, flow)) {
    out.push("", `## ${flat(l.step.title)}`, "");
    for (const r of l.rows) out.push(`- ${t("{0}\uFF1A{1}", flat(r.title), r.answered !== void 0 ? flat(r.answered.answer) : t("\uFF08\u672A\u7B54\uFF09"))}`);
  }
  const theirs = decisions.filter((d) => d.by === "person");
  const models = decisions.filter((d) => d.by !== "person");
  if (decisions.length > 0) out.push("", `## ${t("\u5DF2\u5B9A\u7684\u4E8B")}`);
  if (theirs.length > 0) {
    out.push("", t("\u7528\u6237\u5B9A\u7684\uFF08\u5F15\u53F7\u91CC\u662F\u539F\u8BDD\uFF09\uFF1A"), "");
    for (const d of theirs) out.push(`- ${flat(d.text)}${d.said !== void 0 && d.said !== "" ? t("\u300C{0}\u300D", flat(d.said)) : d.pressed === true ? t("\uFF08\u6309\u94AE\uFF09") : ""}`);
  }
  if (models.length > 0) {
    out.push("", t("\u6A21\u578B\u8BB0\u4E0B\u7684\uFF0C\u7528\u6237\u6CA1\u8BF4\u8FC7\uFF0C\u53EA\u4F5C\u53C2\u8003\uFF1A"), "");
    for (const d of models) out.push(`- ${flat(d.text)}`);
  }
  const p = itemProgress(item, flow);
  const steps = flow.states.filter((s) => !s.final);
  const here = steps.find((s) => s.id === p.here);
  const met = steps.filter((s) => item.met.some((m) => m.step === s.id)).map((s) => s.title);
  out.push("", `## ${t("\u73B0\u5728\u5728\u54EA")}`, "", t("{0} \xB7 {1}\uFF08\u5DF2\u8FC7\uFF1A{2}\uFF09", flat(flow.title), flat(here?.title ?? t("\u5B8C\u6210")), met.length > 0 ? met.map(flat).join(t("\u3001")) : t("\u65E0")));
  if (item.needs !== "") out.push(t("\u8FD8\u9700\uFF1A{0}", flat(item.needs)));
  if (item.next !== "") out.push(t("\u4E0B\u4E00\u6B65\uFF1A{0}", flat(item.next)));
  if (project !== void 0 && project !== "") out.push("", briefMark(item.id, project));
  return `${out.join("\n")}
`;
}
var BRIEF_TOOL = {
  name: "brief",
  description: "The brief of a work item, put together from the record: where it should end, what its steps' checklists were answered, the decisions on it (the person's in their own words, a model's marked as such) and where it stands, under the line that tells the reader to check the background first. Call it before you start or instruct another session, a subagent or a teammate on a work item, and hand that text on whole instead of writing a brief yourself; add what only this conversation knows after it, never in place of it.",
  inputSchema: {
    type: "object",
    properties: {
      item: { type: "string", description: "The work item, by its id." }
    },
    required: ["item"],
    additionalProperties: false
  }
};
var NO_BRIEF = "No brief: no work item of that id is on record. Report it with the work tool first.";

// src/shell/open-file.ts
var OPEN_PATH_VAR = "GEMWORKS_OPEN_PATH";
var POWERSHELL = ["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command"];
var WIN_OPEN = `Start-Process -FilePath $env:${OPEN_PATH_VAR} -WindowStyle Normal`;
var WIN_REVEAL = `Start-Process -FilePath explorer.exe -ArgumentList ('/select,' + [char]34 + $env:${OPEN_PATH_VAR} + [char]34) -WindowStyle Normal`;
var START_VAR = "GEMWORKS_START";
var CMD_START = ["cmd.exe", "/d", "/c", "start", `%${START_VAR}%`];
function winStart(...args) {
  return { argv: CMD_START, env: { [START_VAR]: ['""', ...args.map((a) => `"${a}"`)].join(" ") } };
}
var IN_BROWSER = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif", "html", "htm", "pdf", "txt", "json", "geml"]);
function opensInBrowser(path) {
  const ext = /\.([A-Za-z0-9]+)$/.exec(baseName(path))?.[1];
  return ext !== void 0 && IN_BROWSER.has(ext.toLowerCase());
}
function fileUrl(path) {
  const p = path.split("\\").join("/");
  const segments = p.split("/").map((s, i) => i === 0 && /^[A-Za-z]:$/.test(s) ? s : encodeURIComponent(s)).join("/");
  return p.startsWith("/") ? `file://${segments}` : `file:///${segments}`;
}
var BROWSER_PROGID_ARGV = ["reg", "query", "HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice", "/v", "ProgId"];
function progIdOf(out) {
  return /ProgId\s+REG_SZ\s+(\S+)/.exec(out)?.[1];
}
function browserCommandArgv(progId) {
  return ["reg", "query", `HKCR\\${progId}\\shell\\open\\command`, "/ve"];
}
function browserExeOf(out) {
  const line = /REG_(?:EXPAND_)?SZ\s+(.+)$/m.exec(out)?.[1]?.trim();
  if (line === void 0 || line === "") return void 0;
  const exe = line.startsWith('"') ? line.slice(1, line.indexOf('"', 1)) : line.split(/\s+/)[0] ?? "";
  return /\.exe$/i.test(exe) ? exe : void 0;
}
function folderOf(path) {
  const p = path.split("\\").join("/").replace(/\/+$/, "");
  const cut = p.lastIndexOf("/");
  return cut <= 0 ? "/" : p.slice(0, cut);
}
function openersFor(platform, path, reveal = false, browser) {
  const os = platform ?? (/^[A-Za-z]:[\\/]/.test(path) || path.startsWith("\\\\") ? "win32" : void 0);
  if (os === "win32") {
    const win = path.split("/").join("\\");
    const shell = { argv: [...POWERSHELL, reveal ? WIN_REVEAL : WIN_OPEN], env: { [OPEN_PATH_VAR]: win } };
    if (reveal) return [shell];
    const inBrowser = browser !== void 0 && opensInBrowser(path) ? [winStart(browser, fileUrl(path))] : [];
    return [...inBrowser, winStart(win), shell];
  }
  const mac = { argv: reveal ? ["open", "-R", path] : ["open", path] };
  if (os === "darwin") return [mac];
  const xdg = { argv: ["xdg-open", reveal ? folderOf(path) : path] };
  return os === void 0 ? [xdg, mac] : [xdg];
}
function baseName(path) {
  const p = path.split("\\").join("/").replace(/\/+$/, "");
  return p.slice(p.lastIndexOf("/") + 1) || p;
}

// src/core/growth.ts
function parseLines(text, block, is) {
  const lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => l.trim() === `=== data {#${block} format=jsonl}`);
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
var linesText = (title, block, records) => `=== meta
title = "${title}"
===

=== data {#${block} format=jsonl}
${records.map((r) => `${JSON.stringify(r)}
`).join("")}===
`;
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var str = (v) => typeof v === "string" ? v : "";
var JUDGES = ["fact", "you", "model"];
var isStep = (v) => isObj(v) && ["id", "title", "need", "prevents"].every((k) => typeof v[k] === "string") && JUDGES.includes(v["judge"]);
var isName = (v) => isObj(v) && ["id", "title", "need", "was", "wasNeed"].every((k) => typeof v[k] === "string");
var isProposal = (v) => isObj(v) && ["id", "flow", "why", "at"].every((k) => typeof v[k] === "string") && (v["names"] === void 0 || Array.isArray(v["names"]) && v["names"].every(isName)) && ["add-step", "remove-step", "new-flow", "rename"].includes(v["kind"]) && ["model", "gemworks", "reference"].includes(v["by"]) && ["open", "accepted", "declined"].includes(v["status"]) && (v["step"] === void 0 || isStep(v["step"])) && (v["steps"] === void 0 || Array.isArray(v["steps"]) && v["steps"].every(isStep));
var parseProposals = (text) => parseLines(text, "proposals", isProposal);
var proposalsText = (list) => linesText("\u63D0\u8BAE", "proposals", list);
function stepId(title, taken) {
  const ascii = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  let base = ascii;
  if (base === "") {
    let h = 0;
    for (const ch of title) h = h * 31 + (ch.codePointAt(0) ?? 0) >>> 0;
    base = `s${h.toString(36).slice(0, 5)}`;
  }
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}
function newProposals(given, flows, kept, at, newId) {
  const added = [];
  const errors = [];
  const stepOf = (x, taken) => {
    const title = str(x["title"]).trim();
    if (title === "") return void 0;
    const judge = JUDGES.includes(x["judge"]) ? x["judge"] : "model";
    const step = { id: stepId(title, taken), title, need: str(x["need"]).trim(), judge, prevents: str(x["prevents"]).trim() };
    taken.push(step.id);
    return step;
  };
  given.forEach((v, n) => {
    if (!isObj(v)) {
      errors.push(`proposal ${n + 1} is not an object`);
      return;
    }
    const why = str(v["why"]).trim();
    if (v["kind"] === "add-step") {
      const flow = flows.find((f) => f.name === str(v["flow"]));
      if (flow === void 0) {
        errors.push(`proposal ${n + 1}: no flow "${str(v["flow"])}"`);
        return;
      }
      const after = str(v["after"]);
      if (!flow.states.some((s) => s.id === after && !s.final)) {
        errors.push(`proposal ${n + 1}: ${flow.name} has no step "${after}" to add after`);
        return;
      }
      const step = stepOf(v, flow.states.map((s) => s.id));
      if (step === void 0) {
        errors.push(`proposal ${n + 1} names no step title`);
        return;
      }
      if ([...kept, ...added].some((p) => p.kind === "add-step" && p.flow === flow.name && p.step?.title === step.title)) {
        errors.push(`proposal ${n + 1}: already proposed`);
        return;
      }
      added.push({ id: newId(n), kind: "add-step", flow: flow.name, after, step, why, at, by: "model", status: "open" });
    } else if (v["kind"] === "new-flow") {
      const title = str(v["title"]).trim();
      const raw = Array.isArray(v["steps"]) ? v["steps"] : [];
      const taken = ["done"];
      const steps = raw.flatMap((x) => isObj(x) ? [stepOf(x, taken)] : []).filter((s) => s !== void 0);
      if (title === "" || steps.length === 0) {
        errors.push(`proposal ${n + 1}: a new kind of work needs its title and its steps`);
        return;
      }
      const name = stepId(str(v["name"]) || title, flows.map((f) => f.name));
      if ([...kept, ...added].some((p) => p.kind === "new-flow" && p.title === title)) {
        errors.push(`proposal ${n + 1}: already proposed`);
        return;
      }
      added.push({ id: newId(n), kind: "new-flow", flow: name, title, steps, why, at, by: "model", status: "open" });
    } else if (v["kind"] === "rename") {
      const flow = flows.find((f) => f.name === str(v["flow"]));
      if (flow === void 0) {
        errors.push(`proposal ${n + 1}: no flow "${str(v["flow"])}"`);
        return;
      }
      const raw = Array.isArray(v["steps"]) ? v["steps"] : [];
      const unknown = raw.filter((x) => isObj(x) && !flow.states.some((s) => s.id === str(x["id"]) && !s.final)).map((x) => str(x["id"]));
      if (unknown.length > 0) {
        errors.push(`proposal ${n + 1}: ${flow.name} has no step ${unknown.map((x) => `"${x}"`).join(", ")} to rename`);
        return;
      }
      const names = flow.states.flatMap((s) => {
        const x = raw.find((y) => isObj(y) && str(y["id"]) === s.id);
        if (x === void 0) return [];
        const title = str(x["title"]).trim() || s.title;
        const need = str(x["need"]).trim() || s.need;
        return title !== s.title || need !== s.need ? [{ id: s.id, title, need, was: s.title, wasNeed: s.need }] : [];
      });
      if (names.length === 0) {
        errors.push(`proposal ${n + 1}: none of its steps would change`);
        return;
      }
      if ([...kept, ...added].some((p) => p.kind === "rename" && p.flow === flow.name && p.status === "open")) {
        errors.push(`proposal ${n + 1}: a renaming of ${flow.name} already waits on the person`);
        return;
      }
      added.push({ id: newId(n), kind: "rename", flow: flow.name, names, why, at, by: "model", status: "open" });
    } else errors.push(`proposal ${n + 1}: kind must be add-step, new-flow or rename`);
  });
  return { added, errors };
}
function skippedSteps(items, flows, kept, window = 5, least = 4) {
  const out = [];
  for (const f of flows) {
    const done = items.filter((i) => i.flow === f.name && i.status === "done").sort((a, b) => a.at < b.at ? 1 : -1).slice(0, window);
    if (done.length < window) continue;
    for (const s of f.states.filter((x) => !x.final)) {
      const skipped = done.filter((i) => !i.met.some((m) => m.step === s.id) && stepOwed(i, f, s)).length;
      if (skipped >= least && !kept.some((p) => p.kind === "remove-step" && p.flow === f.name && p.remove === s.id)) out.push({ flow: f.name, step: s.id, skipped });
    }
  }
  return out;
}
var toState = (s) => ({ id: s.id, title: s.title, need: s.need, final: false, judge: s.judge, prevents: s.prevents, answers: null });
function applyToFlow(flow, p) {
  if (p.kind === "rename" && p.names !== void 0) {
    const names = p.names;
    return { ...flow, states: flow.states.map((s) => {
      const n = names.find((x) => x.id === s.id);
      return n !== void 0 ? { ...s, title: n.title, need: n.need } : s;
    }) };
  }
  if (p.kind === "add-step" && p.after !== void 0 && p.step !== void 0) {
    const at = flow.states.findIndex((s) => s.id === p.after);
    const step = toState(p.step);
    const states = [...flow.states.slice(0, at + 1), step, ...flow.states.slice(at + 1)];
    const next = flow.states[at + 1]?.id;
    const edges = flow.edges.flatMap((e) => e.from === p.after && e.to === next && !e.back ? [{ ...e, to: step.id }, { from: step.id, to: next, label: "", back: false }] : [e]);
    return { ...flow, states, edges };
  }
  if (p.kind === "remove-step" && p.remove !== void 0) {
    const gone = p.remove;
    const into = flow.edges.filter((e) => e.to === gone && !e.back).map((e) => e.from);
    const out = flow.edges.filter((e) => e.from === gone && !e.back).map((e) => e.to);
    const kept = flow.edges.filter((e) => e.from !== gone && e.to !== gone);
    const joined = into.flatMap((a) => out.map((b) => ({ from: a, to: b, label: "", back: false })));
    const backs = flow.edges.filter((e) => e.back && e.to === gone).map((e) => ({ ...e, to: out[0] ?? e.to })).filter((e) => e.to !== gone);
    return { ...flow, states: flow.states.filter((s) => s.id !== gone), edges: [...kept, ...joined, ...backs] };
  }
  return flow;
}
function newFlow(p) {
  const steps = (p.steps ?? []).map(toState);
  const states = [...steps, { id: "done", title: "\u5B8C\u6210", need: "", final: true, judge: "model", prevents: "", answers: null }];
  const edges = states.slice(1).map((s, i) => ({ from: states[i].id, to: s.id, label: "", back: false }));
  return { name: p.flow, title: p.title ?? p.flow, states, edges };
}
function flowText(flow) {
  const states = Object.fromEntries(flow.states.map((s) => [s.id, s.final ? { title: s.title, final: true } : { title: s.title, description: s.need, judge: s.judge, ...s.prevents !== "" ? { prevents: s.prevents } : {}, ...s.answers !== null ? { answers: s.answers } : {}, ...s.expires === true ? { expires: true } : {}, ...s.checklist !== void 0 ? { checklist: Object.fromEntries(s.checklist.map((c) => [c.id, c.title])) } : {}, ...s.environment !== void 0 ? { environment: s.environment } : {}, ...s.background === true ? { background: true } : {}, ...s.since !== void 0 ? { since: s.since } : {} }]));
  const transitions = flow.edges.map((e) => ({ from: e.from, to: e.to, ...e.label !== "" ? { guard: e.label } : {} }));
  const initial = flow.states.find((s) => !s.final)?.id ?? flow.states[0]?.id ?? "done";
  const json = JSON.stringify({ initial, states, transitions }, null, 2);
  return `=== meta
title   = "${flow.title}"
profile = "geml-statechart/v1"
===

=== diagram {#flow format=geml-statechart caption="${flow.title}"}
${json}
===
`;
}
var isRule = (v) => isObj(v) && ["id", "flow", "requires", "key", "text", "why", "at"].every((k) => typeof v[k] === "string") && v["key"] !== "" && (v["held"] === void 0 || typeof v["held"] === "number") && (v["from"] === void 0 || typeof v["from"] === "string");
var parseRules = (text, layer) => parseLines(text, "rules", isRule).map((r) => ({ ...r, layer }));
var rulesText = (list) => linesText("\u89C4\u5B9A", "rules", list.map(({ layer: _layer, ...r }) => r));
function isRulesFile(path) {
  return /(^|[\\/])\.(geml|gemworks)[\\/]rules\.geml$/.test(path);
}
var RULES_FILE_HELD = "\u89C4\u5B9A\u53EA\u6709\u5B9A\u5B83\u7684\u4EBA\u80FD\u6539\uFF1Arules.geml \u8BF7\u4F60\u81EA\u5DF1\u6539\u3002";
function ruleRefusal(rules, item, flows, keys) {
  if (item === void 0 || item.status !== "open") return void 0;
  const flow = flows.find((f) => f.name === item.flow);
  if (flow === void 0) return void 0;
  for (const r of rules) {
    if (r.flow !== item.flow && r.flow !== "*") continue;
    if (!keys.some((k) => keyMatches(r.key, k))) continue;
    if (item.met.some((m) => m.step === r.requires)) continue;
    const step = flow.states.find((s) => s.id === r.requires)?.title ?? r.requires;
    return { rule: r, reason: `\u89C4\u5B9A\uFF1A${r.text}\uFF08\u300C${item.title}\u300D\u7684\u300C${step}\u300D\u8FD8\u6CA1\u6EE1\u8DB3\uFF09` };
  }
  return void 0;
}
var PROPOSE_TOOL = {
  name: "propose",
  description: "Propose a change to how the project's work goes, for the person to accept or decline on the flow tab: a step to add to a flow, when the same thing keeps being done at the same place in that kind of work and it prevents a pitfall; or a new kind of work, when several work items in a row fit none of the flows; or new words for a flow's steps, when its titles or requirements are hard to make sense of or are names gemworks has since changed. Nothing changes until the person accepts.",
  inputSchema: {
    type: "object",
    properties: {
      proposals: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["add-step", "new-flow", "rename"] },
            flow: { type: "string", description: "add-step, rename: the flow, by its name." },
            after: { type: "string", description: "add-step: the step it comes after, by id." },
            title: { type: "string", description: "add-step: the new step's title; new-flow: the kind of work's title." },
            need: { type: "string", description: "add-step: what it needs to be left, a few words." },
            judge: { type: "string", enum: ["fact", "you", "model"], description: "add-step: who judges that requirement." },
            prevents: { type: "string", description: "add-step: the pitfall it prevents." },
            name: { type: "string", description: "new-flow: a short ascii name for it." },
            steps: { type: "array", items: { type: "object", properties: { id: { type: "string", description: "rename: the step's id, which stays." }, title: { type: "string" }, need: { type: "string" }, judge: { type: "string", enum: ["fact", "you", "model"] }, prevents: { type: "string" } }, required: ["title"], additionalProperties: false }, description: "new-flow: its steps in order, as the work items that fit none actually went; rename: the steps to rename, each by its id with its new title and requirement (need), in the person's language." },
            why: { type: "string", description: "What you saw: the work items or the incidents behind it." }
          },
          required: ["kind", "why"],
          additionalProperties: false
        }
      }
    },
    required: ["proposals"],
    additionalProperties: false
  }
};
var RENAMED_STEPS = {
  confirm: [{ was: "\u4F60\u786E\u8BA4", now: "\u9A8C\u6536" }],
  settle: [{ was: "\u5B9A\u7A3F", now: "\u9700\u6C42" }],
  mockup: [{ was: "\u6837\u7A3F", now: "\u65B9\u6848" }],
  critique: [{ was: "\u4F1A\u5BA1", now: "\u8BC4\u8BBA" }]
};
function staleNames(flow) {
  return flow.states.flatMap((s) => (RENAMED_STEPS[s.id] ?? []).filter((r) => r.was === s.title).map((r) => ({ id: s.id, was: r.was, now: r.now })));
}
function renameContext(flows, kept, told = []) {
  const due = flows.filter((f) => !told.includes(f.name) && staleNames(f).length > 0 && !kept.some((p) => p.kind === "rename" && p.flow === f.name));
  const lines = due.map((f) => `[gemworks] The project's own flow \xAB${f.title}\xBB (${f.name}) still shows step names gemworks has since changed: ${staleNames(f).map((x) => `${x.id} \xAB${x.was}\xBB (now \xAB${x.now}\xBB)`).join(", ")}. Its steps: ${f.states.filter((s) => !s.final).map((s) => `${s.id} \xAB${s.title}\xBB${s.need !== "" ? ` (${s.need})` : ""}`).join("; ")}. Draft new words for them, these and any title or requirement a reader could not make sense of, and give them to the person with the gemworks propose tool (kind rename, each step by its id); nothing changes until they accept it on the flow tab.`);
  return { lines, flows: due.map((f) => f.name) };
}
var RULE_TOOL = {
  name: "rule",
  description: "Write down the rule the person asked for when they pressed \u6539\u6210\u89C4\u5B9A on a practice: the tool key it holds (as the tool dictionary writes keys, e.g. Bash(node scripts/sync-dev.mjs*)) and the step that must be met first. Only after that press; a rule then refuses matching calls while the step is unmet.",
  inputSchema: {
    type: "object",
    properties: {
      practice: { type: "string", description: "The practice's id, as the request named it." },
      key: { type: "string", description: "The tool key the rule holds, a pattern with * as the dictionary writes it." },
      requires: { type: "string", description: "The step of the practice's flow that must be met first, by id." },
      text: { type: "string", description: "The rule in a few words, in the person's language." }
    },
    required: ["practice", "key", "requires", "text"],
    additionalProperties: false
  }
};
function ruleAsk(practice, flowTitle, stepTitle) {
  return `\u628A\u505A\u6CD5\u300C${practice.text}\u300D\u6539\u6210\u89C4\u5B9A\uFF08${flowTitle} \xB7 ${stepTitle}\uFF0Cid ${practice.id}\uFF09\uFF1A\u7528 gemworks \u7684 rule \u5DE5\u5177\u5199\u4E0B\u5B83\u8981\u62E6\u7684\u547D\u4EE4\uFF08\u5DE5\u5177\u952E\uFF09\u548C\u5FC5\u987B\u5148\u6EE1\u8DB3\u7684\u90A3\u4E00\u6B65\u3002`;
}
function exportText(flow, practices, rules) {
  const mine = practices.filter((p) => p.flow === flow.name && p.deleted !== true && p.layer !== "personal").map(({ layer: _layer, session: _session, turn: _turn, ...p }) => p);
  const held = rules.filter((r) => r.flow === flow.name).map(({ layer: _layer, held: _held, ...r }) => r);
  return `${flowText(flow)}
=== data {#practices format=jsonl}
${mine.map((p) => `${JSON.stringify(p)}
`).join("")}===

=== data {#rules format=jsonl}
${held.map((r) => `${JSON.stringify(r)}
`).join("")}===
`;
}
function referenceName(file, fallback) {
  const base = file.replace(/^.*[\\/]/, "").replace(/\.geml$/i, "").replace(/^flow-/, "");
  return /^[A-Za-z0-9._-]+$/.test(base) ? base : fallback;
}
function referenceProposals(ref, refName, flows, kept, at, newId) {
  const out = [];
  const mine = flows.find((f) => f.name === ref.name);
  const steps = ref.states.filter((s) => !s.final);
  const asStep = (s) => ({ id: s.id, title: s.title, need: s.need, judge: s.judge, prevents: s.prevents });
  if (mine === void 0) {
    if (!kept.some((p) => p.kind === "new-flow" && p.flow === ref.name)) out.push({ id: newId(0), kind: "new-flow", flow: ref.name, title: ref.title, steps: steps.map(asStep), why: `\u53C2\u8003\u300C${refName}\u300D`, at, by: "reference", status: "open", ref: refName });
    return out;
  }
  steps.forEach((s, i) => {
    if (mine.states.some((x) => x.id === s.id)) return;
    const before = [...steps.slice(0, i)].reverse().find((x) => mine.states.some((y) => y.id === x.id && !y.final));
    const after = before?.id ?? mine.states.find((x) => !x.final)?.id;
    if (after === void 0) return;
    if (kept.some((p) => p.kind === "add-step" && p.flow === mine.name && p.step?.id === s.id)) return;
    out.push({ id: newId(out.length), kind: "add-step", flow: mine.name, after, step: asStep(s), why: `\u53C2\u8003\u300C${refName}\u300D\u91CC\u6709`, at, by: "reference", status: "open", ref: refName });
  });
  return out;
}
var PROPOSE_TOOL_ON_BOARD = {
  ...PROPOSE_TOOL,
  description: PROPOSE_TOOL.description.replace("for the person to accept or decline on the flow tab", "for the person to accept or decline in the conversation (the Gemworks board lists it)")
};
var ANSWER_TOOL = {
  name: "answer",
  description: "Carry out the person's answer to a proposal the Gemworks board lists (a step to add or take out, a new kind of work): yes adds it to the project's flows, no declines it so it is not proposed again. Only with the person's own words, this turn, in said; never on your own judgement.",
  inputSchema: {
    type: "object",
    properties: {
      proposal: { type: "string", description: "The proposal, by its id as the board lists it." },
      yes: { type: "boolean", description: "true to accept it, false to decline it." },
      said: { type: "string", description: "The person's own words, this turn, that answer it, e.g. \u300C\u52A0\u4E0A\u5199\u89C4\u8303\u300D." }
    },
    required: ["proposal", "yes", "said"],
    additionalProperties: false
  }
};
var GROWTH_PROMPT_ON_BOARD = "Gemworks: the flows grow from what happens here. When the same thing keeps being done at the same place in a kind of work, or several work items in a row fit none of the flows, propose it with the gemworks `propose` tool. The person answers a proposal in the conversation: when they say to add it or not, carry it out with the gemworks `answer` tool, their words in `said`.";

export {
  BRIEF_DIR,
  briefName,
  decisionsOfItem,
  briefText,
  BRIEF_TOOL,
  NO_BRIEF,
  opensInBrowser,
  fileUrl,
  BROWSER_PROGID_ARGV,
  progIdOf,
  browserCommandArgv,
  browserExeOf,
  openersFor,
  baseName,
  parseProposals,
  proposalsText,
  newProposals,
  skippedSteps,
  applyToFlow,
  newFlow,
  flowText,
  parseRules,
  rulesText,
  isRulesFile,
  RULES_FILE_HELD,
  ruleRefusal,
  renameContext,
  RULE_TOOL,
  ruleAsk,
  exportText,
  referenceName,
  referenceProposals,
  PROPOSE_TOOL_ON_BOARD,
  ANSWER_TOOL,
  GROWTH_PROMPT_ON_BOARD
};
