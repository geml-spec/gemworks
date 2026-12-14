import { type BridgeRequest, type BridgeResponse } from "./shell/protocol.js";
/** The text with the project's and the home directory's absolute paths taken out, both separators. */
export declare function stripPaths(text: string, root: string): string;
/** One request, answered. A throw — from opening the workspace or from the op — becomes an error answer with no shell: the last good one stays. */
export declare function handleRequest(req: BridgeRequest): Promise<BridgeResponse>;
/**
 * One line a held bridge (`gemworks hook --serve`) read, answered: the answer's
 * line, with the request's `seq` beside it. A line that does not decode is
 * answered with the error, as `gemworks hook` answers one; nothing throws.
 */
export declare function answerServed(line: string): Promise<string>;
/** handleRequest, answered at once: every op is answered without waiting on anything but the files and git. */
export declare function answerRequest(req: BridgeRequest): BridgeResponse;
