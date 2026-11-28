// The plugin's own lens catalog, flows/lenses.geml (store/lenses.ts reads it). Kept at the top of src/ like loop.ts's
// SHIPPED_COACH: the path is one level up both from dist/ and from the bundle, dist/gemworks.mjs, which a module in a
// folder of dist/ would not be once bundled.
import { fileURLToPath } from "node:url";

export const SHIPPED_LENSES = fileURLToPath(new URL("../flows/lenses.geml", import.meta.url));
