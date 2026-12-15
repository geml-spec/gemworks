import {
  mayWriteOnlineDoc,
  onlineDocWrites
} from "./gemworks-chunk-DBPPXNCX.mjs";

// src/core/artifact-tool.ts
var IMAGE = /\.(png|jpe?g|gif|webp|avif|bmp|svg|ico|tiff?|heic)$/i;
var MADE_FOR_PEOPLE = /\.(md|markdown|mdx|geml|txt|rst|adoc|html?|pdf|docx?|odt|rtf|pptx?|key|odp|xlsx?|ods|csv|tsv|png|jpe?g|gif|webp|avif|bmp|svg|ico|tiff?|heic|mp4|mov|webm|mkv|avi|mp3|wav|m4a|ogg|flac)$/i;
var isImagePath = (path) => IMAGE.test(path);
var isMadeForPeople = (path) => MADE_FOR_PEOPLE.test(path);
function publishedLink(result) {
  const m = /\b(?:Published|Updated)\b[^\n]*?\bat (https:\/\/claude\.ai\/(?:code\/)?artifact\/[A-Za-z0-9-]+)(?:\s*\(Version (\d+))?/.exec(result);
  if (m === null) return void 0;
  return { url: m[1], ...m[2] !== void 0 ? { version: m[2] } : {} };
}
var ARTIFACT_TOOL = {
  name: "artifact",
  description: "Record something this work item made that gemworks cannot see by itself, so the board lists it under the work item's artifacts: a link (an online document, a published page, a design) or a generated picture or file. Files written with the write tools, commits, and pages published with the Artifact tool are recorded already; do not record those.",
  inputSchema: {
    type: "object",
    properties: {
      kind: { type: "string", enum: ["link", "image", "file"], description: "link: an address; image or file: a file on this machine." },
      name: { type: "string", description: "What it is, in a few words (a link's title)." },
      where: { type: "string", description: "The link's address, or the file's path." },
      version: { type: "string", description: "The version its publisher gave it, when it gave one." }
    },
    required: ["kind", "where"],
    additionalProperties: false
  }
};

// src/core/turn.ts
function waitsOnPerson(next, sources) {
  const ticked = (x) => x.judge === "machine" && x.reads.length > 0 && x.reads.every((r) => sources[r] === "human");
  const on = next.filter((x) => !x.toStart);
  return !on.some((x) => !x.approval && !ticked(x)) && on.some((x) => x.approval ? x.holds : ticked(x));
}

// src/core/transcript.ts
function slugOf(path) {
  return path.replace(/[^A-Za-z0-9-]/g, "-");
}
var str = (v) => typeof v === "string" ? v : void 0;
var blocksOf = (content) => Array.isArray(content) ? content.filter((b) => typeof b === "object" && b !== null) : [];
var textOf = (content) => typeof content === "string" ? content : blocksOf(content).filter((b) => b.type === "text").map((b) => str(b.text) ?? "").join("\n");
var resultText = (b) => typeof b.content === "string" ? b.content : blocksOf(b.content).filter((x) => x.type === "text").map((x) => str(x.text) ?? "").join("\n");
function promptWords(text) {
  return text.replace(/<system-reminder>[\s\S]*?(?:<\/system-reminder>|$)/g, "").replace(/<artifact-content-authored-by-others\/>/g, "").trim();
}
function promptShown(text) {
  const words = promptWords(text);
  return words !== "" ? words : text.replace(/<\/?system-reminder>/g, "").trim();
}
function promptKind(o, words) {
  if (o.isSidechain === true || o.isMeta === true || o.isCompactSummary === true) return void 0;
  const origin = o.origin?.kind;
  if (origin === "task-notification") return void 0;
  if (words === "" || /^<(local-command|command-name|task-notification)/.test(words)) return void 0;
  if (/^The summarized conversation/.test(words) || /^<command-message>/.test(words)) return void 0;
  if (/^<scheduled-task\b/.test(words)) return "scheduled";
  if (origin === "peer") return "peer";
  return "person";
}
function queuedMessages(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.includes("queued_command")) continue;
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    if (o.type !== "attachment" || o.isSidechain === true || o.attachment?.type !== "queued_command") continue;
    const uuid = str(o.uuid);
    const words = str(o.attachment.prompt);
    const at = str(o.attachment.timestamp) ?? str(o.timestamp);
    if (uuid !== void 0 && words !== void 0 && at !== void 0) out.push({ uuid, text: words, at });
  }
  return out;
}
function readTranscript(text) {
  let id;
  let started;
  let last;
  let cwd;
  let branch;
  const turns = [];
  const pending = /* @__PURE__ */ new Map();
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "") continue;
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    if (typeof o !== "object" || o === null) continue;
    const at = str(o.timestamp);
    if (at !== void 0) {
      started ??= at;
      last = at;
    }
    id ??= str(o.sessionId);
    const current = turns[turns.length - 1];
    if (o.type === "user") {
      if (o.isSidechain === true) continue;
      const content = o.message?.content;
      const results = blocksOf(content).filter((b) => b.type === "tool_result");
      if (results.length > 0) {
        for (const r of results) {
          const call = pending.get(str(r.tool_use_id) ?? "");
          if (call === void 0) continue;
          pending.delete(str(r.tool_use_id) ?? "");
          if (call.tool === "Artifact") {
            const link = publishedLink(resultText(r));
            const title = str(call.input["title"]);
            if (link !== void 0 && !call.turn.links.some((l) => l.url === link.url && l.version === link.version)) call.turn.links.push({ ...link, ...title !== void 0 ? { title } : {} });
          } else if (r.is_error !== true) {
            for (const d of onlineDocWrites(call.tool, call.input, resultText(r))) {
              const was = call.turn.links.find((l) => l.online === true && l.url === d.url);
              if (was === void 0) call.turn.links.push({ url: d.url, online: true, ...d.name !== void 0 ? { title: d.name } : {} });
              else if (d.name !== void 0) was.title = d.name;
            }
          }
        }
        continue;
      }
      const words = promptWords(textOf(content));
      const kind = promptKind(o, words);
      if (kind === void 0 || at === void 0) continue;
      const uuid = str(o.uuid) ?? `${at}#${turns.length}`;
      const scheduled = kind === "scheduled" ? /<scheduled-task\b[^>]*\bname="([^"]*)"/.exec(words)?.[1] : void 0;
      const uploads = blocksOf(content).filter((b) => b.type === "image" || b.type === "document").flatMap((b) => {
        const source = b.source;
        const data = str(source?.data);
        return source?.type === "base64" && data !== void 0 && data !== "" ? [{ ...str(source.media_type) !== void 0 ? { mediaType: str(source.media_type) } : {}, data }] : [];
      });
      const turn = {
        uuid,
        at,
        text: words,
        kind,
        ...scheduled !== void 0 ? { scheduled } : {},
        ...str(o.gitBranch) !== void 0 ? { branch: str(o.gitBranch) } : {},
        ...str(o.cwd) !== void 0 ? { cwd: str(o.cwd) } : {},
        files: [],
        links: [],
        uploads
      };
      cwd ??= turn.cwd;
      branch ??= turn.branch;
      turns.push(turn);
      continue;
    }
    if (o.type === "assistant" && current !== void 0 && o.isSidechain !== true) {
      const blocks = blocksOf(o.message?.content);
      const words = blocks.filter((b) => b.type === "text").map((b) => str(b.text) ?? "").join("\n").trim();
      if (words !== "") {
        current.answer = words;
        if (at !== void 0) current.answerAt = at;
      }
      for (const b of blocks) {
        if (b.type !== "tool_use") continue;
        const tool = str(b.name) ?? "";
        const input = typeof b.input === "object" && b.input !== null ? b.input : {};
        if (tool === "Write" || tool === "Edit" || tool === "NotebookEdit") {
          const path = str(input["file_path"]) ?? str(input["notebook_path"]);
          if (path !== void 0 && !current.files.includes(path)) current.files.push(path);
        } else if ((tool === "Artifact" || mayWriteOnlineDoc(tool, input)) && str(b.id) !== void 0) {
          pending.set(str(b.id), { turn: current, tool, input });
        }
      }
    }
  }
  if (turns.length === 0 && id === void 0) return void 0;
  const first = turns[0]?.at ?? started;
  if (first === void 0) return void 0;
  return { id: id ?? "", ...cwd !== void 0 ? { cwd } : {}, ...branch !== void 0 ? { branch } : {}, started: first, last: last ?? first, turns };
}
function transcriptEvents(tr, host, o) {
  const out = [];
  const scheduled = tr.turns[0]?.kind === "scheduled" ? tr.turns[0].scheduled ?? "" : void 0;
  if (o.head) out.push({ t: "session", id: tr.id, host, at: tr.started, ...tr.branch !== void 0 ? { branch: tr.branch } : {}, ...tr.cwd !== void 0 ? { checkout: tr.cwd } : {}, backfilled: true, ...scheduled !== void 0 ? { scheduled } : {} });
  let n = o.from ?? 1;
  for (const turn of tr.turns) {
    out.push({ t: "prompt", turn: n, at: turn.at, text: turn.text, uuid: turn.uuid, backfilled: true, ...turn.kind !== "person" ? { kind: turn.kind } : {} });
    if (turn.answer !== void 0) out.push({ t: "answer", turn: n, at: turn.answerAt ?? turn.at, text: turn.answer });
    for (const path of turn.files) out.push({ t: "file", turn: n, at: turn.at, path, ...turn.branch !== void 0 ? { branch: turn.branch } : {} });
    n += 1;
  }
  return out;
}
function newTurns(tr, events) {
  const seen = new Set(events.flatMap((e) => e.t === "prompt" && e.uuid !== void 0 ? [e.uuid] : []));
  return { ...tr, turns: tr.turns.filter((turn) => !seen.has(turn.uuid)) };
}

export {
  isImagePath,
  isMadeForPeople,
  ARTIFACT_TOOL,
  waitsOnPerson,
  slugOf,
  promptShown,
  queuedMessages,
  readTranscript,
  transcriptEvents,
  newTurns
};
