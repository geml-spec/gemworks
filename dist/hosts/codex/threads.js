// Where Codex keeps a thread, and the folder it runs in. Codex writes each thread to
// <codex home>/sessions/YYYY/MM/DD/rollout-<local time>-<thread id>.jsonl (CODEX_HOME moves ~/.codex), and the file's
// first line, `session_meta`, names the folder the thread runs in (`payload.cwd`). The board's page names only the thread,
// and a turn's metadata need not name a workspace, so this is how the MCP server finds a thread's project when no hook
// of it has noted one (the hooks are skipped until the person trusts them). Only that first line is read.
import { closeSync, openSync, readdirSync, readSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
/** The threads found in this process, by id. */
const found = new Map();
/** The threads looked for and not found, by id, when: not looked for again for a while, as the board asks every few seconds. */
const missed = new Map();
const MISS_MS = 30_000;
/** Codex's own folder: CODEX_HOME, else ~/.codex. */
export function codexHome(env = process.env, home = homedir()) {
    const set = env["CODEX_HOME"];
    return set !== undefined && set !== "" ? set : join(home, ".codex");
}
/** When a UUIDv7 thread id was made (its first 48 bits are milliseconds since 1970), or undefined for any other id. */
function madeAt(id) {
    const hex = id.replace(/-/g, "").slice(0, 12);
    if (!/^[0-9a-f]{12}$/i.test(hex))
        return undefined;
    const ms = parseInt(hex, 16);
    // A plausible time: after 2020 and before 2100.
    return ms > 1_577_836_800_000 && ms < 4_102_444_800_000 ? new Date(ms) : undefined;
}
const two = (n) => String(n).padStart(2, "0");
/** The folder Codex files a day's threads in: its local date. */
const dayDir = (sessions, d) => join(sessions, String(d.getFullYear()), two(d.getMonth() + 1), two(d.getDate()));
/** The names under a folder, newest-sorting first; none when it cannot be read. */
function names(dir) {
    try {
        return readdirSync(dir).sort().reverse();
    }
    catch {
        return [];
    }
}
/** A thread's file in one day's folder. */
function inDay(dir, id) {
    const name = names(dir).find((n) => n.startsWith("rollout-") && n.endsWith(`-${id}.jsonl`));
    return name !== undefined ? join(dir, name) : undefined;
}
/** A file's first line, read up to `max` bytes (Codex puts its instructions in it, so it can be long). */
function firstLine(file, max = 8 << 20) {
    let fd;
    try {
        fd = openSync(file, "r");
        const chunks = [];
        const buf = Buffer.alloc(64 << 10);
        let total = 0;
        for (;;) {
            const n = readSync(fd, buf, 0, buf.length, null);
            if (n <= 0)
                break;
            const at = buf.subarray(0, n).indexOf(0x0a);
            chunks.push(Buffer.from(buf.subarray(0, at >= 0 ? at : n)));
            total += at >= 0 ? at : n;
            if (at >= 0 || total >= max)
                break;
        }
        return Buffer.concat(chunks).toString("utf8");
    }
    catch {
        return undefined;
    }
    finally {
        if (fd !== undefined)
            try {
                closeSync(fd);
            }
            catch { /* closed */ }
    }
}
/**
 * The folder Codex runs thread `id` in, from the first line of its session file: looked for on the day the id was made
 * (and the days either side, for a time zone's edge), else in every day's folder, newest first. Undefined when there is
 * no such file, or its first line names no absolute folder for this thread.
 */
export function codexThreadRoot(id, o = {}) {
    if (!/^[0-9A-Za-z][0-9A-Za-z-]{7,63}$/.test(id))
        return undefined;
    const known = found.get(id);
    if (known !== undefined)
        return known;
    const at = missed.get(id);
    if (at !== undefined && Date.now() - at < MISS_MS)
        return undefined;
    const miss = () => { missed.set(id, Date.now()); return undefined; };
    const sessions = join(codexHome(o.env, o.home), "sessions");
    const made = madeAt(id);
    let file = made !== undefined ? [0, -1, 1].map((k) => inDay(dayDir(sessions, new Date(made.getTime() + k * 86_400_000)), id)).find((f) => f !== undefined) : undefined;
    // An id that says when it was made is filed on that day or not at all: only an id that does not is looked for everywhere.
    if (file === undefined && made === undefined) {
        outer: for (const y of names(sessions))
            for (const m of names(join(sessions, y)))
                for (const d of names(join(sessions, y, m))) {
                    file = inDay(join(sessions, y, m, d), id);
                    if (file !== undefined)
                        break outer;
                }
    }
    if (file === undefined)
        return miss();
    const line = firstLine(file);
    if (line === undefined)
        return miss();
    try {
        const meta = JSON.parse(line);
        const cwd = meta.payload?.cwd;
        if (meta.type !== "session_meta" || meta.payload?.id !== id || typeof cwd !== "string" || !isAbsolute(cwd))
            return miss();
        missed.delete(id);
        found.set(id, cwd);
        return cwd;
    }
    catch {
        return miss();
    }
}
