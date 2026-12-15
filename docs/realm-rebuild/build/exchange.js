export const tradeTicks = 14;
export const marketRest = 100;
export const stowTicks = 24;
// Counter numbers are world directions, in the same order as the renderer.
export function counter(h, p) {
    const x = p.x - h.x, z = p.z - h.z;
    return Math.abs(x) > Math.abs(z) ? (x < 0 ? 1 : 3) : z < 0 ? 2 : 0;
}
const smooth = (x) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
};
export function exchange(s, h, fraction = 0) {
    if (h.kind !== "market" || h.bakery === "ready" || h.bakery === "building")
        return;
    const carrier = s.workers.find((w) => w.job === h.id &&
        (w.phase === "Trading" ||
            (w.phase === "Supplying market" && !h.exporting)));
    const trading = carrier?.phase === "Trading";
    const paid = h.receipt !== undefined;
    const now = s.tick + fraction;
    const age = paid ? now + marketRest - h.ready : 0;
    const time = trading
        ? carrier.time + fraction
        : paid
            ? tradeTicks + age
            : -1;
    const position = carrier ? { x: carrier.x / 5, z: carrier.z / 5 } : h;
    const end = carrier?.path.at(-1) ?? position;
    const front = h.facing ?? Number(h.vertical);
    const side = paid ? h.receipt : carrier ? counter(h, end) : front;
    const angle = (side * Math.PI) / 2;
    const relative = (side - front + 4) % 4;
    const reach = [0.456, 1.005, 0.54, 1.005][relative];
    const u = -Math.sin(angle), v = Math.cos(angle);
    const remaining = carrier?.path.length
        ? Math.max(carrier.path.length - 1, Math.hypot(end.x - position.x, end.z - position.z))
        : Math.max(0, Math.hypot(position.x - h.x, position.z - h.z) - 2);
    const approach = paid
        ? 1 - smooth(age / stowTicks)
        : trading
            ? 1
            : carrier
                ? smooth(1 - remaining / 4)
                : 0;
    const turn = relative === 3 ? -1 : relative;
    const yaw = ((front + turn * smooth(approach * 1.6)) * Math.PI) / 2;
    const stride = Math.sin(approach * reach * 10) * Math.sin(Math.PI * approach);
    // Raise the load before it reaches the lip, including arrivals on paving.
    const lifting = carrier && !trading ? smooth((1.3 - remaining) / 1.08) : 1;
    const lift = carrier || paid ? lifting : 0;
    const slide = smooth((time - 4) / 10);
    const receive = smooth((time - 5) / 7) * (1 - smooth((age - 5) / 11));
    const away = smooth((age - 6) / 9);
    const radius = 1.59 - (1.59 - reach * approach - 0.396) * slide - 0.068 * away;
    return {
        carrier: carrier && lift > 0 ? carrier.id : 0,
        side,
        angle,
        reach: lift * (1 - smooth((time - 8) / 6)),
        merchant: {
            x: h.x + reach * u * approach,
            z: h.z + reach * v * approach,
            angle: yaw,
            stride,
            receive,
            nod: 0.093 * Math.sin(time * 0.39) * receive +
                0.015 * Math.sin(now * 0.062 + h.id),
        },
        // The carrier lifts first. The basket slides across the counter, then the
        // merchant lowers it to the shelf as the transaction enters cooldown.
        basket: lift > 0 && age <= 15
            ? {
                x: h.x + radius * u,
                z: h.z + radius * v,
                bottom: 0.71 +
                    0.234 * lift +
                    0.065 * Math.sin(lift * Math.PI) -
                    0.51 * away,
                blend: smooth(time / 4),
            }
            : undefined,
    };
}
