import { dairyStops, milkingTicks } from "./flock.js";
import { bellEvery, firstSnow, walkTicks } from "./frost.js";
import { approach, connected, route, streetPlan, key, paved, same, } from "./sim.js";
// The steady route starts at a reachable edge of the field, includes
// milking, and comes back from a real occupied house or open market.
// Estimate a best round in snow. The first worker still has to arrive.
function round(s, h, mode) {
    const options = dairyStops(s, h, mode);
    const goals = options.flatMap(approach);
    if (!goals.length)
        return;
    const ticks = (from, path, offset = 0) => walkTicks(s, { path, x: from.x * 5, z: from.z * 5, id: 1 }, true, offset);
    let best;
    const starts = approach(h).filter((p) => connected(s, p));
    for (const p of starts) {
        const out = route(s, p, goals);
        if (!out)
            continue;
        const end = out.at(-1) ?? p;
        const back = route(s, end, starts);
        if (!back)
            continue;
        const delivery = ticks(p, out) + 1;
        const total = delivery + ticks(end, back, delivery) + 1 + milkingTicks;
        if (!best || total < best.ticks)
            best = {
                ticks: total,
                door: options.find((site) => approach(site).some((q) => same(q, end))),
            };
    }
    return best;
}
export function dairyForecast(s, h) {
    const winter = {
        ...s,
        frost: { ...s.frost, start: s.tick - firstSnow, summer: undefined },
    };
    const milk = round(winter, h, "milk");
    const cheese = round(winter, h, "cheese");
    const mode = s.frost?.flock?.mode ?? "milk";
    const focus = mode === "milk" ? milk : cheese;
    const base = { milk: milk?.ticks, cheese: cheese?.ticks };
    if (!focus || focus.ticks <= bellEvery - 40)
        return { ...base, lane: undefined };
    const point = (h) => ({ x: h.x, z: h.z });
    const origin = point(h), door = point(focus.door);
    let lane;
    for (const pins of [[origin], [door, origin], [origin, door]]) {
        const q = streetPlan(s, pins);
        if (q.error || !q.cost)
            continue;
        const tracks = { ...s.tracks };
        for (const cell of q.cells)
            tracks[key(cell.x, cell.z)] = paved;
        const after = round({ ...winter, tracks }, h, mode);
        if (after &&
            after.ticks + 20 < focus.ticks &&
            (!lane ||
                after.ticks < lane.ticks ||
                (after.ticks === lane.ticks && q.cost < lane.cost)))
            lane = { pins, cost: q.cost, ticks: after.ticks };
    }
    return { ...base, lane };
}
