import type { PanelView } from "../../shell/panel.js";
import { PANEL_DATA_TOOL, PANEL_HTML, PANEL_MIME, PANEL_URI } from "./panel-page.js";
export { PANEL_DATA_TOOL, PANEL_HTML, PANEL_MIME, PANEL_URI };
/** The tool that opens the panel. */
export declare const PANEL_TOOL = "panel";
/** Where Antigravity puts the conversation a call comes from. */
export declare const CONVERSATION_META = "antigravity.google/conversation_id";
/** The two tools, as tools/list carries them. */
export declare const PANEL_TOOLS: readonly Record<string, unknown>[];
/** The page, as resources/list names it. */
export declare const PANEL_RESOURCE: {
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
export declare function readPanel(uri: unknown): Record<string, unknown> | undefined;
/** A panel tool's result: a line for the model, the rows for the page. */
export declare function panelResult(name: string, view: PanelView): Record<string, unknown>;
