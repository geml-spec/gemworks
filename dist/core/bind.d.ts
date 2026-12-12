import type { SessionSummary } from "./session-log.js";
/** What a brief names: the work item by its id and the project's main checkout. */
export interface BriefMark {
    item: string;
    project: string;
}
/** The brief's last line. Not translated: it is read back by gemworks, in whatever language the brief is. */
export declare const briefMark: (item: string, project: string) => string;
/** The mark a prompt carries: the brief's own line first, else the brief file it mentions; undefined for none. */
export declare function readMark(prompt: string): BriefMark | undefined;
/**
 * Where the project a mark names keeps its sessions: `<project>/.geml/sessions`, for an absolute path with no `..`
 * step in it and no control character; undefined otherwise. The words came in a prompt, so nothing but a plain
 * absolute directory is taken, and every write a bound session makes stays under that directory's `.geml`.
 */
export declare function sessionsDirIn(project: string): string | undefined;
/** A question another session of the project ended a turn with, about a work item, not yet answered there. */
export interface AskedElsewhere {
    session: string;
    item: string;
    question: string;
}
/** The questions the project's other sessions have open on work items; a session's next prompt takes its own away. */
export declare function askedElsewhere(sessions: readonly SessionSummary[], own: string | undefined): AskedElsewhere[];
/** A session's id as a row shows it. */
export declare const shortSession: (id: string) => string;
/** The lines beside a prompt: the questions already asked in another session, so this one does not ask them again. */
export declare function askedElsewhereContext(asked: readonly AskedElsewhere[], open: readonly string[]): string[];
