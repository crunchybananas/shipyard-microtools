import { available, bridgeOpen, isolated, mill, toll, phase, walk, } from "./sim.js";
// A reserved load belongs to the tollhouse. It leaves the mill ledger
// immediately, but only the handcart reaching the far bank counts.
export function cartDriver(s, d) {
    const crew = s.workers.filter((w) => !d.guards.some((g) => g.worker === w.id) && !w.blocked && !isolated(s, w));
    const cost = (w) => (available(w) ? 0 : 1000) +
        Math.abs(w.x - 5 * mill.x) +
        Math.abs(w.z - 5 * mill.z);
    crew.sort((a, b) => cost(a) - cost(b) || a.id - b.id);
    return crew[0];
}
export function sendCart(s, d) {
    const run = d.convoy;
    if (run.driver)
        return "The relief cart is already out";
    if (!bridgeOpen(s))
        return "Open a route to the toll bridge";
    const driver = cartDriver(s, d);
    if (!driver)
        return "Reconnect a worker to the mill";
    s.grain -= 6;
    run.driver = driver.id;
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
// Turning on a fractional metre must keep the next endpoint. Dropping it
// would leave the crew between cells and unable to find a new path.
function turn(w) {
    const end = w.x % 5 || w.z % 5 ? w.path[0] : undefined;
    phase(w, "Returning from the pass");
    if (end)
        w.path.push(end);
}
export function cartOrder(s, d, c) {
    const run = d.convoy;
    if (!run?.driver)
        return "No cart on the road";
    const w = s.workers[run.driver - 1];
    if (c.action === "recall") {
        if (w.phase === "Returning from the pass")
            return "Already heading home";
        if (w.phase === "Winter convoy") {
            run.homeward = "recalled";
            turn(w);
        }
        else {
            // A worker finishing a different job has not collected this load.
            if (w.phase === "Fetching relief")
                phase(w, "Returning");
            s.grain += 6;
            run.driver = 0;
        }
        return "";
    }
    if (c.action === "cancel" && run.reserved) {
        delete run.reserved;
        s.grain += 6;
        return "";
    }
    if (c.action !== "reserve" ||
        run.reserved ||
        d.relief >= 18 ||
        w.phase !== "Returning from the pass" ||
        w.cargo)
        return "Wait for an empty cart";
    if (s.grain < 6)
        return "Harvest 6 grain at the mill";
    if (!bridgeOpen(s))
        return "Open a route to the toll bridge";
    s.grain -= 6;
    run.reserved = true;
    return "";
}
export function driveCart(s, w) {
    const d = s.siege, run = d.convoy;
    // Calling the cart back changes its destination, not its vulnerability.
    if (w.cargo &&
        d.foes.some((f) => (f.x - w.x) ** 2 + (f.z - w.z) ** 2 <= 49)) {
        run.lost++;
        run.homeward = "raided";
        w.cargo = 0;
        turn(w);
    }
    else if (w.phase === "Fetching relief") {
        if (walk(s, w, [mill])) {
            w.cart = { travel: 0, trail: [] };
            w.cargo = 6;
            phase(w, "Winter convoy");
        }
    }
    else if (w.phase === "Winter convoy") {
        if (walk(s, w, [toll])) {
            d.relief += 6;
            d.millHP = Math.min(4, d.millHP + 1);
            w.cargo = 0;
            run.homeward = "delivered";
            phase(w, "Returning from the pass");
        }
    }
    else if (walk(s, w, [mill])) {
        s.grain += w.cargo;
        w.cargo = 0;
        delete w.cart;
        delete run.homeward;
        if (run.reserved) {
            delete run.reserved;
            phase(w, "Fetching relief");
        }
        else {
            run.driver = 0;
            phase(w, "Idle");
        }
    }
}
export function releaseDriver(s) {
    const run = s.siege?.convoy;
    if (!run?.driver)
        return;
    const w = s.workers[run.driver - 1];
    if (run.reserved || !assigned(w) || w.phase === "Fetching relief")
        s.grain += 6;
    if (assigned(w))
        phase(w, "Returning");
}
export function checkConvoy(s) {
    const d = s.siege, run = d?.convoy;
    const inbound = !!run?.driver &&
        s.workers[run.driver - 1]?.phase === "Returning from the pass";
    if (run !== undefined &&
        (!run ||
            (run.homeward !== undefined &&
                (!inbound ||
                    !["raided", "delivered", "recalled"].includes(run.homeward) ||
                    (run.homeward === "raided" && !run.lost) ||
                    (run.homeward === "delivered" && !d.relief) ||
                    (run.homeward !== "delivered" && d.relief === 18))) ||
            (run.reserved !== undefined &&
                (run.reserved !== true ||
                    !inbound ||
                    run.homeward === "recalled" ||
                    d.relief === 18)) ||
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
                w.cargo !== (outbound || run.homeward === "recalled" ? 6 : 0) ||
                !!w.cart === fetching ||
                ((outbound || fetching) && d.relief === 18) ||
                ((w.x % 5 || w.z % 5) && !w.path.length))
                throw Error("Invalid relief driver");
        }
    }
}
