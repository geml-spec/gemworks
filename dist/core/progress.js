// Where a work item stands on a light flow, worked out from which steps' leave
// requirements are met rather than kept as a state someone has to move: it
// stands at the first unmet step after the furthest met one; an unmet step
// before that was skipped, which reminds and holds nothing. Whose turn it is
// follows from who judges the step it stands at. A background step (the
// critique, which runs while the work goes on) is never where an item stands
// and never skipped: unmet, it is ahead whatever is met after it. Nor is a
// step the item does not owe (`exempt`: the flow gained it after the item was
// past its place) where it stands or skipped. Pure, importing nothing.
/**
 * Where an item stands: `met` the steps whose requirement is met, `running`
 * the fact steps a check is under way for. A final step is met once every
 * other step is; until then it is ahead. `exempt` the unmet steps the item
 * does not owe: the item never stands at one, and behind a later step met
 * they are ahead, not skipped. `held`: a step the item stands at, at most
 * (its parts still to fix): from there on nothing counts as met but a
 * background step. An item that had got that far stands at it, the unmet
 * steps before it skipped as behind one met; one that had not stands where it is.
 */
export function progressOf(steps, met, running = new Set(), exempt = new Set(), held) {
    const work = steps.filter((s) => !s.final);
    const hold = held !== undefined ? work.findIndex((s) => s.id === held) : -1;
    const index = (id) => work.findIndex((s) => s.id === id);
    const past = hold >= 0 && [...met].some((id) => index(id) >= hold && work[index(id)]?.background !== true);
    if (hold >= 0)
        met = new Set([...met].filter((id) => index(id) < hold || work[index(id)]?.background === true));
    let furthest = -1;
    work.forEach((s, i) => { if (met.has(s.id) && s.background !== true)
        furthest = i; });
    const behind = past ? Math.max(furthest, hold) : furthest;
    const at = work.findIndex((s, i) => i > (past ? Math.max(furthest, hold - 1) : furthest) && !met.has(s.id) && s.background !== true && !exempt.has(s.id));
    const here = at < 0 ? null : work[at];
    const cells = steps.map((s) => {
        if (s.final)
            return { id: s.id, cell: (here === null ? "met" : "ahead") };
        const i = work.indexOf(s);
        const cell = met.has(s.id) ? "met" : i === at ? "here" : i < behind && s.background !== true && !exempt.has(s.id) ? "skipped" : "ahead";
        return { id: s.id, cell };
    });
    if (here === null)
        return { cells, here: null, whose: "done" };
    const whose = here.judge === "you" ? "you" : here.judge === "fact" && running.has(here.id) ? "wait" : "me";
    return { cells, here: here.id, whose };
}
