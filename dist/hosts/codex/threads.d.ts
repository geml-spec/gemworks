/** Codex's own folder: CODEX_HOME, else ~/.codex. */
export declare function codexHome(env?: NodeJS.ProcessEnv, home?: string): string;
/**
 * The folder Codex runs thread `id` in, from the first line of its session file: looked for on the day the id was made
 * (and the days either side, for a time zone's edge), else in every day's folder, newest first. Undefined when there is
 * no such file, or its first line names no absolute folder for this thread.
 */
export declare function codexThreadRoot(id: string, o?: {
    env?: NodeJS.ProcessEnv;
    home?: string;
}): string | undefined;
