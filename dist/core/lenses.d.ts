/** Where a lens's file is: shipped with the plugin, the person's own, the project's. */
export type LensLayer = "bundled" | "personal" | "project";
export declare const LENS_LAYERS: readonly LensLayer[];
/** What a lens sees: only the finished work (as a reader would), or the sources as well (to check it against them). */
export type LensSees = "work" | "source";
/**
 * A lens: its id, the flow it belongs to (`*` for every flow), its name, what it checks, what it sees, the skill or
 * model it would use (none: the model the session picks), what each severity means for it; `deleted` takes out a lens
 * of the same id from an earlier layer, and needs nothing but the id. Its place in its file is its rank: a small item runs a flow's first ones.
 */
export interface Lens {
    id: string;
    flow: string;
    name: string;
    checks: string;
    sees: LensSees;
    skill?: string;
    model?: string;
    severity?: string;
    deleted?: boolean;
    layer: LensLayer;
}
/** A layer's file read: its lenses in order, each given the layer; a line that is no lens is left out. */
export declare function parseLenses(text: string, layer: LensLayer): Lens[];
/** A layer's file written: its meta, then one lens a line, without the layer it is in. */
export declare function lensesText(lenses: readonly Lens[]): string;
/**
 * The layers made one, the bundled first: a lens of an id already there takes its place (keeping its rank), one marked
 * deleted takes it out; a new id goes after the rest.
 */
export declare function mergeLenses(layers: readonly (readonly Lens[])[]): Lens[];
/** A flow's lenses, in rank: its own, then those for every flow. */
export declare function lensesFor(lenses: readonly Lens[], flow: string): Lens[];
