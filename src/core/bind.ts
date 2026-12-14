// A session handed a work item with a brief (core/brief.ts) records to the project the brief came from, whatever
// repository the session itself runs in: the brief's last line names the item and the project, and so does the path of
// a brief file the prompt mentions. The host tells a session nothing about the session that started it, so this line is
// the only tie. Pure: the host checks the place exists and holds the item before it binds.
import type { SessionSummary } from "./session-log.js";

/** What a brief names: the work item by its id and the project's main checkout. */
export interface BriefMark { item: string; project: string }

/** The brief's last line. Not translated: it is read back by gemworks, in whatever language the brief is. */
export const briefMark = (item: string, project: string): string => `[gemworks] item #${item} · project ${project}`;

const LINE = /^\[gemworks\] item #([A-Za-z0-9._-]+) · project (.+?)\s*$/m;
// A brief file the prompt mentions: <project>/.geml/briefs/<id>.geml, quoted (a path with spaces) or bare.
const QUOTED = /"([^"\r\n]+?)[\\/]\.geml[\\/]briefs[\\/]([A-Za-z0-9._-]+)\.geml"/;
const BARE = /(?:^|[\s@])([^\s"@]+?)[\\/]\.geml[\\/]briefs[\\/]([A-Za-z0-9._-]+)\.geml(?=$|[\s"])/m;

/** The mark a prompt carries: the brief's own line first, else the brief file it mentions; undefined for none. */
export function readMark(prompt: string): BriefMark | undefined {
  const m = LINE.exec(prompt) ?? undefined;
  if (m !== undefined) return { item: m[1] as string, project: (m[2] as string).trim() };
  const f = QUOTED.exec(prompt) ?? BARE.exec(prompt) ?? undefined;
  return f !== undefined ? { item: f[2] as string, project: f[1] as string } : undefined;
}

/**
 * Where the project a mark names keeps its sessions: `<project>/.geml/sessions`, for an absolute path with no `..`
 * step in it and no control character; undefined otherwise. The words came in a prompt, so nothing but a plain
 * absolute directory is taken, and every write a bound session makes stays under that directory's `.geml`.
 */
export function sessionsDirIn(project: string): string | undefined {
  const p = project.trim().replace(/[\\/]+$/, "");
  // eslint-disable-next-line no-control-regex
  if (p === "" || /[\u0000-\u001f]/.test(p)) return undefined;
  const absolute = p.startsWith("/") || /^[A-Za-z]:[\\/]/.test(p) || p.startsWith("\\\\");
  if (!absolute || p.split(/[\\/]/).some((s) => s === ".." || s === ".")) return undefined;
  return `${p}/.geml/sessions`;
}

/** A question another session of the project ended a turn with, about a work item, not yet answered there. */
export interface AskedElsewhere { session: string; item: string; question: string }

/** The questions the project's other sessions have open on work items; a session's next prompt takes its own away. */
export function askedElsewhere(sessions: readonly SessionSummary[], own: string | undefined): AskedElsewhere[] {
  return sessions.filter((s) => s.id !== own).flatMap((s) => (s.asks ?? []).filter((q) => q.item !== undefined && q.item !== "").map((q) => ({ session: s.id, item: q.item as string, question: q.question })));
}

/** A session's id as a row shows it. */
export const shortSession = (id: string): string => id.slice(0, 8);

/** The lines beside a prompt: the questions already asked in another session, so this one does not ask them again. */
export function askedElsewhereContext(asked: readonly AskedElsewhere[], open: readonly string[]): string[] {
  return asked.filter((a) => open.includes(a.item)).map((a) => `[gemworks] #${a.item} has a question open in another session (${shortSession(a.session)}): «${a.question.replace(/\s+/g, " ")}» — do not ask it again here; tell the person it waits in that session.`);
}
