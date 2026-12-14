import { type Lens, type LensLayer } from "../core/lenses.js";
import { SHIPPED_LENSES } from "../shipped-lenses.js";
export { SHIPPED_LENSES };
export declare const LENSES_FILE = "lenses.geml";
/** The file of each layer for a checkout. */
export declare function lensPaths(root: string, home?: string, shipped?: string): Record<LensLayer, string>;
/** Every layer's lenses made one: the plugin's, then the person's, then the project's taking their place. */
export declare function readLenses(root: string, home?: string, shipped?: string): Lens[];
