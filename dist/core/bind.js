/** The brief's last line. Not translated: it is read back by gemworks, in whatever language the brief is. */
export const briefMark = (item, project) => `[gemworks] item #${item} · project ${project}`;
const LINE = /^\[gemworks\] item #([A-Za-z0-9._-]+) · project (.+?)\s*$/m;
// A brief file the prompt mentions: <project>/.geml/briefs/<id>.geml, quoted (a path with spaces) or bare.
const QUOTED = /"([^"\r\n]+?)[\\/]\.geml[\\/]briefs[\\/]([A-Za-z0-9._-]+)\.geml"/;
const BARE = /(?:^|[\s@])([^\s"@]+?)[\\/]\.geml[\\/]briefs[\\/]([A-Za-z0-9._-]+)\.geml(?=$|[\s"])/m;
/** The mark a prompt carries: the brief's own line first, else the brief file it mentions; undefined for none. */
export function readMark(prompt) {
    const m = LINE.exec(prompt) ?? undefined;
    if (m !== undefined)
        return { item: m[1], project: m[2].trim() };
    const f = QUOTED.exec(prompt) ?? BARE.exec(prompt) ?? undefined;
    return f !== undefined ? { item: f[2], project: f[1] } : undefined;
}
/**
 * Where the project a mark names keeps its sessions: `<project>/.geml/sessions`, for an absolute path with no `..`
 * step in it and no control character; undefined otherwise. The words came in a prompt, so nothing but a plain
 * absolute directory is taken, and every write a bound session makes stays under that directory's `.geml`.
 */
export function sessionsDirIn(project) {
    const p = project.trim().replace(/[\\/]+$/, "");
    // eslint-disable-next-line no-control-regex
    if (p === "" || /[\u0000-\u001f]/.test(p))
        return undefined;
    const absolute = p.startsWith("/") || /^[A-Za-z]:[\\/]/.test(p) || p.startsWith("\\\\");
    if (!absolute || p.split(/[\\/]/).some((s) => s === ".." || s === "."))
        return undefined;
    return `${p}/.geml/sessions`;
}
/** The questions the project's other sessions have open on work items; a session's next prompt takes its own away. */
export function askedElsewhere(sessions, own) {
    return sessions.filter((s) => s.id !== own).flatMap((s) => (s.asks ?? []).filter((q) => q.item !== undefined && q.item !== "").map((q) => ({ session: s.id, item: q.item, question: q.question })));
}
/** A session's id as a row shows it. */
export const shortSession = (id) => id.slice(0, 8);
/** The lines beside a prompt: the questions already asked in another session, so this one does not ask them again. */
export function askedElsewhereContext(asked, open) {
    return asked.filter((a) => open.includes(a.item)).map((a) => `[gemworks] #${a.item} has a question open in another session (${shortSession(a.session)}): «${a.question.replace(/\s+/g, " ")}» — do not ask it again here; tell the person it waits in that session.`);
}
