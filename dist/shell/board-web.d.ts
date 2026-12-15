/** The page's address and the type an MCP Apps host draws as an app. */
export declare const BOARD_URI = "ui://gemworks/board.html";
export declare const BOARD_MIME = "text/html;profile=mcp-app";
/** The tools the page asks: the board, and a press (or an answer, or a dialog closed) on it. */
export declare const BOARD_TOOL = "board";
export declare const BOARD_ACT_TOOL = "board_act";
/** Where the press token goes in the page. */
export declare const TOKEN_MARK = "__GEMWORKS_TOKEN__";
/** The page, with `token` as the one a press must carry (the server's own, never shown to the model). */
export declare function boardPage(token: string): string;
