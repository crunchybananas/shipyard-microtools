import { available, bridgeOpen, isolated, mill, toll, phase, walk, } from "./sim.js";
// A reserved load belongs to the tollhouse. It leaves the mill ledger
// immediately, but only the handcart reaching the far bank counts.
export function sendCart(s, d) {
    const run = d.convoy;
    if (run.driver)
        return "The relief cart is already out";
    if (!bridgeOpen(s))
        return "Open a route to the toll bridge";
    const crew = s.workers.filter((w) => !d.guards.some((g) => g.worker === w.id) && !w.blocked && !isolated(s, w));
    const cost = (w) => (available(w) ? 0 : 1000) +
        Math.abs(w.x - 5 * mill.x) +
        Math.abs(w.z - 5 * mill.z);
    crew.sort((a, b) => cost(a) - cost(b) || a.id - b.id);
    if (!crew.length)
        return "Reconnect a worker to the mill";
    s.grain -= 6;
    run.driver = crew[0].id;
    return "";
}
export function assigned(w) {
    return (w.phase === "Fetching relief" ||
        w.phase === "Winter convoy" ||
        w.phase === "Returning from the pass");
}
export function callDriver(s) {
    const id = s.siege?.convoy?.driver;
    if (!id)
        return;
    const w = s.workers[id - 1];
    if (available(w) &&
        !(w.x % 5 ||
            w.z % 5 ||
            w.job ||
            w.cargo ||
            w.stone ||
            w.timber ||
            w.payment ||
            w.cart))
        phase(w, "Fetching relief");
}
export function driveCart(s, w) {
    const d = s.siege, run = d.convoy;
    if (w.phase === "Fetching relief") {
        if (walk(s, w, [mill])) {
            w.cart = { travel: 0, trail: [] };
            w.cargo = 6;
            phase(w, "Winter convoy");
        }
    }
    else if (w.phase === "Winter convoy") {
        if (d.foes.some((f) => (f.x - w.x) ** 2 + (f.z - w.z) ** 2 <= 49)) {
            run.lost++;
            w.cargo = 0;
            w.job = 0;
            // Keep the axle and finish the current step before routing home.
            const end = w.x % 5 || w.z % 5 ? w.path[0] : undefined;
            phase(w, "Returning from the pass");
            if (end)
                w.path.push(end);
        }
        else if (walk(s, w, [toll])) {
            d.relief += 6;
            d.millHP = Math.min(4, d.millHP + 1);
            w.cargo = 0;
            phase(w, "Returning from the pass");
        }
    }
    else if (walk(s, w, [mill])) {
        run.driver = 0;
        delete w.cart;
        phase(w, "Idle");
    }
}
export function releaseDriver(s) {
    const driver = s.siege?.convoy?.driver;
    if (!driver)
        return;
    const w = s.workers[driver - 1];
    if (!assigned(w) || w.phase === "Fetching relief")
        s.grain += 6;
    if (assigned(w))
        phase(w, "Returning");
}
export function checkConvoy(s) {
    const d = s.siege, run = d?.convoy;
    if (run !== undefined &&
        (!run ||
            !Number.isInteger(run.lost) ||
            run.lost < 0 ||
            run.lost > s.tick ||
            !Number.isInteger(run.driver) ||
            run.driver < 0 ||
            run.driver > s.workers.length ||
            d.guards.some((g) => g.worker === run.driver)))
        throw Error("Invalid relief cart");
    for (const w of s.workers) {
        if (assigned(w)) {
            const outbound = w.phase === "Winter convoy", fetching = w.phase === "Fetching relief";
            if (!run ||
                w.id !== run.driver ||
                w.job ||
                w.timber ||
                w.payment ||
                w.bread ||
                w.stone ||
                w.cargo !== (outbound ? 6 : 0) ||
                !!w.cart === fetching ||
                ((outbound || fetching) && d.relief === 18) ||
                ((w.x % 5 || w.z % 5) && !w.path.length))
                throw Error("Invalid relief driver");
        }
    }
}
