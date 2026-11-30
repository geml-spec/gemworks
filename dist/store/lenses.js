/**
 * Where the critique's lenses are kept (core/lenses.ts): the plugin's catalog in its flows/lenses.geml, the person's
 * own in ~/.gemworks/lenses.geml, the project's in the main working tree's .geml/lenses.geml (out of git). A layer whose
 * file is missing or unreadable gives none.
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { journalBaseOf } from "../host-git.js";
import { mergeLenses, parseLenses } from "../core/lenses.js";
import { SHIPPED_LENSES } from "../shipped-lenses.js";
export { SHIPPED_LENSES };
export const LENSES_FILE = "lenses.geml";
/** The file of each layer for a checkout. */
export function lensPaths(root, home = homedir(), shipped = SHIPPED_LENSES) {
    return { bundled: shipped, personal: join(home, ".gemworks", LENSES_FILE), project: join(journalBaseOf(root), ".geml", LENSES_FILE) };
}
function readLayer(path, layer) {
    if (!existsSync(path))
        return [];
    try {
        return parseLenses(readFileSync(path, "utf8"), layer);
    }
    catch {
        return [];
    }
}
/** Every layer's lenses made one: the plugin's, then the person's, then the project's taking their place. */
export function readLenses(root, home, shipped) {
    const paths = lensPaths(root, home, shipped);
    return mergeLenses([readLayer(paths.bundled, "bundled"), readLayer(paths.personal, "personal"), readLayer(paths.project, "project")]);
}
