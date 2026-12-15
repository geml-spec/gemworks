import { BOARD_ACT_TOOL, BOARD_TOOL, BOARD_URI } from "../shell/board-web.js";
export { BOARD_ACT_TOOL, BOARD_TOOL, BOARD_URI };
/** The tool that opens the board beside the conversation. */
export declare const OPEN_TOOL = "panel";
/** The tools, as tools/list carries them; `open` what the host's own meta adds to the one that opens the board (its entry points). */
export declare function boardTools(open?: Record<string, unknown>): Record<string, unknown>[];
/** The page, as resources/list names it. */
export declare const BOARD_RESOURCE: {
    uri: string;
    name: string;
    mimeType: string;
    _meta: {
        ui: {
            prefersBorder: boolean;
        };
    };
};
/** resources/read's answer for the page; undefined for any other address. */
export declare function readBoardResource(uri: unknown): Record<string, unknown> | undefined;
/** Whether a tool is one of the board's. */
export declare function isBoardTool(name: unknown): boolean;
/** Where a board is: the conversation and its project, the host's name, the package. */
export interface BoardPlace {
    readonly host: string;
    readonly session: string;
    readonly root: string;
    readonly pluginRoot: string;
    readonly version: string;
}
/** A call of one of the board's tools; `place` undefined while no hook has named the conversation's project. */
export declare function boardCall(name: string, given: unknown, place: BoardPlace | undefined, version: string): Promise<Record<string, unknown>>;
