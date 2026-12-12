// The critique's lenses (docs/critique.zh.md §3.2): each an expert's angle a work item's results are looked at from —
// what it checks, whether it sees only the finished work or may also read the sources, the skill or model it would use,
// what counts as must / should / taste. Kept as data in three layers like the practices: the plugin's own catalog
// (flows/lenses.geml), the person's (~/.gemworks/lenses.geml) and the project's (.geml/lenses.geml); a later layer's
// lens of the same id takes the earlier one's place, and one marked deleted takes it out. Pure.

/** Where a lens's file is: shipped with the plugin, the person's own, the project's. */
export type LensLayer = "bundled" | "personal" | "project";
export const LENS_LAYERS: readonly LensLayer[] = ["bundled", "personal", "project"];

/** What a lens sees: only the finished work (as a reader would), or the sources as well (to check it against them). */
export type LensSees = "work" | "source";

/**
 * A lens: its id, the flow it belongs to (`*` for every flow), its name, what it checks, what it sees, the skill or
 * model it would use (none: the model the session picks), what each severity means for it; `deleted` takes out a lens
 * of the same id from an earlier layer, and needs nothing but the id. Its place in its file is its rank: a small item runs a flow's first ones.
 */
export interface Lens { id: string; flow: string; name: string; checks: string; sees: LensSees; skill?: string; model?: string; severity?: string; deleted?: boolean; layer: LensLayer }

const OPEN = "=== data {#lenses format=jsonl}";

function isLens(v: unknown): v is Omit<Lens, "layer"> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const l = v as Record<string, unknown>;
  // Taking a lens out needs only its id.
  if (l["deleted"] === true) return typeof l["id"] === "string" && l["id"] !== "";
  const text = (k: string): boolean => l[k] === undefined || typeof l[k] === "string";
  return ["id", "flow", "name", "checks"].every((k) => typeof l[k] === "string" && l[k] !== "") && (l["sees"] === "work" || l["sees"] === "source")
    && text("skill") && text("model") && text("severity") && (l["deleted"] === undefined || typeof l["deleted"] === "boolean");
}

/** A layer's file read: its lenses in order, each given the layer; a line that is no lens is left out. */
export function parseLenses(text: string, layer: LensLayer): Lens[] {
  const lines = text.split(/\r?\n/);
  const open = lines.findIndex((l) => l.trim() === OPEN);
  if (open < 0) return [];
  const close = lines.findIndex((l, i) => i > open && l.trim() === "===");
  const out: Lens[] = [];
  for (const line of lines.slice(open + 1, close < 0 ? undefined : close)) {
    if (line.trim() === "") continue;
    try {
      const v: unknown = JSON.parse(line);
      if (isLens(v)) out.push(v.deleted === true ? { id: v.id, flow: "*", name: v.id, checks: "", sees: "work", deleted: true, layer } : { ...v, layer });
    } catch { /* not a lens */ }
  }
  return out;
}

/** A layer's file written: its meta, then one lens a line, without the layer it is in. */
export function lensesText(lenses: readonly Lens[]): string {
  const lines = lenses.map(({ layer: _layer, ...l }) => `${JSON.stringify(l)}\n`).join("");
  return `=== meta\ntitle = "评论视角"\n===\n\n${OPEN}\n${lines}===\n`;
}

/**
 * The layers made one, the bundled first: a lens of an id already there takes its place (keeping its rank), one marked
 * deleted takes it out; a new id goes after the rest.
 */
export function mergeLenses(layers: readonly (readonly Lens[])[]): Lens[] {
  const out: Lens[] = [];
  for (const layer of layers) {
    for (const l of layer) {
      const at = out.findIndex((x) => x.id === l.id);
      if (l.deleted === true) { if (at >= 0) out.splice(at, 1); continue; }
      if (at >= 0) out[at] = l; else out.push(l);
    }
  }
  return out;
}

/** A flow's lenses, in rank: its own, then those for every flow. */
export function lensesFor(lenses: readonly Lens[], flow: string): Lens[] {
  return [...lenses.filter((l) => l.flow === flow), ...lenses.filter((l) => l.flow === "*")];
}
