import { backgroundOwed, itemProgress } from "./work.js";
/** How a met step falls short of what its judge asks for; undefined when it does not. */
function metGap(m, judge) {
    if (judge === "fact") {
        if (m.evidence === undefined || m.evidence === "")
            return "no-evidence";
        if (m.seen === undefined)
            return "unseen";
        return m.seen.exit !== 0 ? "failed" : undefined;
    }
    // A press is the person's own act; words never checked (a record from before the check) claim nothing either way.
    if (judge === "you" && m.pressed !== true && m.heard === false)
        return "unheard";
    return undefined;
}
/** The item's gaps, in the flow's order of steps. A step met that the flow no longer has is left out. */
export function processGaps(item, flow) {
    const p = itemProgress(item, flow);
    const out = [];
    for (const s of flow.states.filter((x) => !x.final)) {
        const m = item.met.find((x) => x.step === s.id);
        const cell = p.cells.find((c) => c.id === s.id)?.cell;
        const closed = item.status === "done" || p.whose === "done";
        // A background step is met by gemworks itself (every finding back and triaged): nothing to doubt about it. One the
        // person switched off (the background critique) owes nothing: the sheet says it was not critiqued.
        const kind = m !== undefined ? (s.background === true ? undefined : metGap(m, s.judge)) : s.background === true ? (closed && item.unreviewed !== true && backgroundOwed(item, flow, s) ? "pending" : undefined) : cell === "skipped" ? "skipped" : closed ? "unfinished" : undefined;
        if (kind !== undefined)
            out.push({ step: s.id, kind });
    }
    return out;
}
