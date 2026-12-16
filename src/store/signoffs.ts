// Sign-off sheets on disk (core/signoff-page.ts): `.geml/signoffs/<id>.geml` in
// the project's main working tree, written again whenever one of the item's
// steps is met, and kept among the item's artifacts once it is done — one
// version each time it finishes with something new to say. Out of git, as all
// of `.geml/` is. Nothing here throws at a caller: a sheet that cannot be
// written is one the person does not see this time, never a stopped turn.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readArtifactRows, recordBytes } from "./artifacts.js";
import { boardLang } from "./board.js";
import { signoffPage, type SignoffCommit } from "../core/signoff-page.js";
import type { CritiqueSize, SessionEvent, TriagePick } from "../core/session-log.js";
import { journalBaseOf } from "../host-git.js";
import { flowsIn } from "../shell/coach.js";
import { wordsFor, type Lang } from "../shell/text.js";
import { coachFlowsAt, gemlHome, workItemsAt } from "../loop.js";
import { readSessionLogs } from "./sessions.js";

export const SIGNOFF_DIR = "signoffs";

/** Where a work item's sign-off sheet is. */
export const signoffPath = (root: string, id: string): string => join(gemlHome(root), SIGNOFF_DIR, `${id.replace(/[^A-Za-z0-9._-]+/g, "-")}.geml`);

const pad = (n: number): string => String(n).padStart(2, "0");
const local = (iso: string): Date | undefined => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? undefined : d; };
const clock = (iso: string): string => { const d = local(iso); return d === undefined ? "" : `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const day = (iso: string): string => { const d = local(iso); return d === undefined ? "" : `${d.getFullYear()}-${clock(iso)}`; };

/** The newest critique handed back for the item, in any session, and the person's word on its findings; none yet, undefined. */
function critiqueIn(logs: readonly SessionEvent[][], id: string): { findings: Extract<SessionEvent, { t: "findings" }>["findings"]; picks: Map<string, TriagePick>; size?: CritiqueSize } | undefined {
  let newest: Extract<SessionEvent, { t: "findings" }> | undefined;
  for (const events of logs) for (const e of events) if (e.t === "findings" && e.item === id && (newest === undefined || e.at > newest.at)) newest = e;
  if (newest === undefined) return undefined;
  const triages = logs.flat().flatMap((e) => (e.t === "triage" && e.item === id && e.critique === newest.at ? [e] : [])).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const picks = new Map<string, TriagePick>();
  for (const e of triages) for (const p of e.picks) picks.set(p.finding, p);
  return { findings: newest.findings, picks, ...(newest.size !== undefined ? { size: newest.size } : {}) };
}

/** The item's events across every session, and the commits each session made in the turns it worked on the item. */
function trailOf(logs: readonly SessionEvent[][], id: string): { opened: string | undefined; commits: SignoffCommit[] } {
  let opened: string | undefined;
  const commits: SignoffCommit[] = [];
  for (const events of logs) {
    const turns = events.flatMap((e) => (e.t === "item" && e.id === id ? [e.turn] : []));
    for (const e of events) if (e.t === "item" && e.id === id && (opened === undefined || e.at < opened)) opened = e.at;
    if (turns.length === 0) continue;
    const from = Math.min(...turns), to = Math.max(...turns);
    for (const e of events) {
      if (e.t === "commit" && e.turn >= from && e.turn <= to && !commits.some((c) => c.sha === e.sha)) commits.push({ sha: e.sha, subject: e.subject, at: e.at });
    }
  }
  return { opened, commits };
}

/**
 * The sheets of the items named, written again from the record as it stands; a finished one's sheet also goes among
 * its artifacts when it says something new. Answers the paths written.
 */
export function writeSignoffs(root: string, ids: readonly string[], lang: Lang = boardLang()): string[] {
  const written: string[] = [];
  if (ids.length === 0) return written;
  let flows, items, logs, rows;
  try {
    flows = coachFlowsAt(root);
    items = workItemsAt(root, flows);
    logs = readSessionLogs(root);
    rows = readArtifactRows(journalBaseOf(root));
  } catch { return written; }
  const t = wordsFor(lang);
  const shown = flowsIn(flows, t);
  const self = `${t("验收单")}.geml`;
  // A part has no sheet of its own: it is listed on its item's, which is written in its place.
  const own = ids.map((id) => { const p = items.find((x) => x.id === id)?.parent; return p !== undefined && items.some((x) => x.id === p) ? p : id; });
  for (const id of new Set(own)) {
    try {
      const item = items.find((x) => x.id === id);
      const flow = item !== undefined ? shown.find((f) => f.name === item.flow) : undefined;
      if (item === undefined || flow === undefined) continue;
      const trail = trailOf(logs, id);
      const critique = critiqueIn(logs, id);
      const parts = new Map(items.filter((x) => critique?.picks !== undefined && [...critique.picks.values()].some((p) => p.child === x.id)).map((x) => [x.id, { status: x.status, ...(x.parent !== undefined ? { parent: x.parent } : {}) }] as const));
      const text = signoffPage({ item, flow, opened: trail.opened ?? item.at, commits: trail.commits, artifacts: rows, clock, day, t, self, ...(critique !== undefined ? critique : {}), ...(parts.size > 0 ? { parts } : {}) });
      const path = signoffPath(root, id);
      let was = "";
      try { was = readFileSync(path, "utf8"); } catch { /* the first */ }
      if (was !== text) {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, text, "utf8");
      }
      written.push(path);
      if (item.status === "done") recordBytes(journalBaseOf(root), id, { name: self, bytes: Buffer.from(text, "utf8"), kind: "file", at: new Date().toISOString() });
    } catch { /* the next one */ }
  }
  return written;
}
