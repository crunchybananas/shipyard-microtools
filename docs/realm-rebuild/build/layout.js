import { insidePlots, bankAt } from "./crossings.js";
import { edge, linkError, outpost, paved, trackAt, enclosure, forecastTown, reachable, reason, same, snap, } from "./sim.js";
export function withLink(s, link) {
    return link
        ? {
            ...s,
            sites: s.sites.map((h) => h === link ? { ...h, kind: "gate", open: true } : h),
        }
        : s;
}
// A layout belongs to the local player. Only Build commits it as one order.
export class Layout {
    history = [{ lots: [], enclosed: false }];
    get draft() {
        return this.history.at(-1);
    }
    get canUndo() {
        return this.history.length > 1;
    }
    undo() {
        if (this.canUndo)
            this.history.pop();
    }
    revise(next) {
        this.history.push(next);
        if (this.history.length > 128)
            this.history.shift();
    }
    // These are ordinary draft lots. Keep the plot just inside the mill gate
    // empty so a public plaza and a three-wide approach fit later.
    marketQuarter(reuseGate = false) {
        this.revise({
            enclosed: true,
            entrances: reuseGate ? undefined : [{ x: -6, z: 3 }],
            lots: [
                { kind: "home", x: 0, z: 12, facing: 1, paint: 2, vertical: false },
                { kind: "farm", crop: 1, x: -6, z: 12, vertical: false },
                { kind: "market", x: 0, z: 6, facing: 1, paint: 2, vertical: false },
                { kind: "wood", x: -6, z: 18, vertical: true },
                { kind: "home", x: -12, z: 12, facing: 3, paint: 1, vertical: false },
                { kind: "farm", crop: 2, x: -12, z: 18, vertical: false },
                { kind: "farm", x: 0, z: 18, vertical: false },
                { kind: "market", x: -12, z: 6, facing: 3, paint: 1, vertical: false },
            ],
        });
    }
    extend(draft) {
        this.revise(draft);
    }
    link(s) {
        if (!this.draft.link)
            return;
        const h = this.boundary(s)?.existing.find((a) => a.id === this.draft.link && a.kind === "wall");
        return h &&
            this.draft.lots.some((a) => Math.abs(a.x - h.x) + Math.abs(a.z - h.z) === 3)
            ? h
            : undefined;
    }
    surround() {
        const { lots, enclosed } = this.draft;
        if (lots.length)
            this.revise({ ...this.draft, enclosed: !enclosed });
    }
    boundary(s) {
        const { lots, enclosed, entrances } = this.draft;
        if (!lots.length || !enclosed)
            return;
        const xs = lots.map((a) => a.x), zs = lots.map((a) => a.z);
        const rim = enclosure(s, { x: Math.min(...xs), z: Math.min(...zs) }, { x: Math.max(...xs), z: Math.max(...zs) }, entrances?.[0]);
        // Preserve each added exit on the nearest unused section as the
        // district grows. Never convert a neighbour's existing wall or gate.
        for (const p of entrances?.slice(1) ?? []) {
            const cost = (q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
            const section = rim.plans
                .filter((q) => q.kind === "wall")
                .sort((a, b) => cost(a) - cost(b))[0];
            if (section)
                section.kind = "gate";
        }
        return rim;
    }
    toggleGate(s, point) {
        const rim = this.boundary(s);
        if (!rim)
            return "Enclose the plots first";
        const distance = (q) => Math.hypot(q.x - point.x, q.z - point.z);
        const side = [...rim.plans, ...rim.existing].sort((a, b) => distance(a) - distance(b))[0];
        if (!side || distance(side) > 2.9)
            return "Tap a section along the perimeter";
        if (!rim.plans.includes(side)) {
            const h = rim.existing.find((q) => q === side);
            if (h.id === this.draft.link) {
                this.revise({ ...this.draft, link: undefined });
                return "";
            }
            const error = linkError(s, h.id);
            if (error)
                return error;
            if (!this.draft.lots.some((a) => Math.abs(a.x - h.x) + Math.abs(a.z - h.z) === 3))
                return "Place a lot beside the link first";
            this.revise({ ...this.draft, link: h.id });
            return "";
        }
        const gates = rim.plans.filter((q) => q.kind === "gate" && q !== side);
        if (side.kind === "wall")
            gates.push(side);
        if (!gates.length &&
            !rim.existing.some((h) => h.kind === "gate" || h.fittingGate))
            return "Keep one gate · add another first";
        this.revise({
            ...this.draft,
            entrances: gates.map(({ x, z }) => ({ x, z })),
        });
        return "";
    }
    plans(s) {
        const rim = this.boundary(s)?.plans ?? [];
        return [
            ...rim
                .filter((p) => p.kind === "gate")
                .map((p, i) => (i % 2 ? { ...p, belfry: true } : p)),
            ...this.draft.lots,
            ...rim.filter((p) => p.kind === "wall"),
        ];
    }
    // Resolve the batch to ordinary plans before it enters the command log.
    // Scan in map order so selecting the same corners backwards is identical.
    fill(s, a, b, kind, style) {
        const inside = (p) => insidePlots(s, p);
        const first = snap(a, kind), last = snap(b, kind);
        if (!inside(first) || !inside(last) || !!bankAt(first) !== !!bankAt(last))
            return "Pick two corners on the same bank";
        const lots = this.draft.lots.slice();
        const existing = [...s.sites, ...lots];
        const centers = existing.filter((p) => p.kind === "hall" || p.kind === "market");
        if (!centers.length)
            centers.push({ x: 0, z: 6, kind: "market", vertical: false });
        const streets = [
            [0, 1],
            [-1, 0],
            [0, -1],
            [1, 0],
        ];
        for (let z = Math.min(first.z, last.z); z <= Math.max(first.z, last.z); z += 6)
            for (let x = Math.min(first.x, last.x); x <= Math.max(first.x, last.x); x += 6) {
                const p = snap({ x, z }, kind);
                if (reason(s, p) || lots.some((l) => same(l, p)))
                    continue;
                if (kind === "home") {
                    const adjacent = [...s.sites, ...lots].filter((h) => h.kind === "home" && Math.abs(x - h.x) + Math.abs(z - h.z) === 6);
                    const row = z / 6 + (z < -10 ? 13 : 1), col = x / 6 + 3;
                    const preferred = (style +
                        col +
                        2 * row +
                        Math.floor(col / 3) +
                        Math.floor(row / 2)) %
                        4;
                    const choices = [0, 1, 3, 2].map((d) => (preferred + d) % 4);
                    p.paint =
                        choices.find((id) => !adjacent.some((h) => h.paint === id)) ??
                            preferred;
                    let best = -Infinity;
                    for (const [i, [u, v]] of streets.entries()) {
                        const ax = x + u * 3, az = z + v * 3;
                        const side = existing.find((h) => h.x === ax && h.z === az);
                        const dist = Math.min(...centers.map((h) => (ax - h.x) ** 2 + (az - h.z) ** 2));
                        let score = -dist +
                            (side?.kind === "wall"
                                ? -5000
                                : side?.kind === "gate"
                                    ? 2500
                                    : 0);
                        for (let t = -2; t <= 2; t++)
                            if (trackAt(s, ax + v * t, az + u * t) === paved)
                                score += 500;
                        if (score > best) {
                            best = score;
                            p.facing = i;
                        }
                    }
                }
                if (kind === "farm" && style)
                    p.crop = style;
                lots.push(p);
            }
        if (lots.length === this.draft.lots.length)
            return "No empty plots in that area";
        this.revise({ ...this.draft, lots });
        return "";
    }
    tap(s, point, kind, paint, facing, vertical = false) {
        const draft = this.draft;
        const rim = this.boundary(s);
        const onEdge = (a) => {
            const u = Math.abs(point.x - a.x), v = Math.abs(point.z - a.z);
            return (a.vertical ? u : v) < 1.1 && (a.vertical ? v : u) < 2.97;
        };
        const side = rim?.plans.find(onEdge);
        if (side) {
            if (side.kind !== "gate")
                this.revise({
                    ...draft,
                    entrances: [
                        { x: side.x, z: side.z },
                        ...rim.plans
                            .filter((p) => p.kind === "gate")
                            .slice(1)
                            .map(({ x, z }) => ({ x, z })),
                    ],
                });
            return "";
        }
        const shared = rim?.existing.find(onEdge);
        if (shared)
            return shared.kind === "gate"
                ? "Shared gate · already connected"
                : "Shared wall · choose Gate to link";
        const lot = snap(point, kind, (kind === "quarry" || kind === "wood") && vertical);
        if (kind === "home" || kind === "market")
            Object.assign(lot, { paint, facing });
        if (kind === "farm" && paint)
            lot.crop = paint;
        if (outpost(lot))
            return "Choose this outpost outside Plan several";
        const why = reason(s, lot);
        if (why)
            return why;
        const lots = draft.lots.slice();
        const i = lots.findIndex((p) => same(p, lot));
        const old = lots[i];
        if (old &&
            old.kind === kind &&
            old.vertical === lot.vertical &&
            (old.crop ?? 0) === (lot.crop ?? 0) &&
            old.paint === lot.paint &&
            old.facing === lot.facing)
            lots.splice(i, 1);
        else {
            if (kind === "hall" && lots.some((p) => p.kind === "hall"))
                return "Only one guildhall · tap it to remove";
            if (i < 0)
                lots.push(lot);
            else
                lots[i] = lot;
        }
        this.revise(lots.length ? { ...draft, lots } : { lots, enclosed: false });
        return "";
    }
}
// Check the final approach cells, including closed gates and unfinished work.
export function layoutReport(s, plans) {
    const future = forecastTown(s, plans);
    const cut = future.sites
        .slice(s.sites.length)
        .filter((h) => !reachable(future, h));
    const lots = plans.filter((p) => !edge(p));
    const homes = lots.filter((p) => p.kind === "home").length;
    const walls = plans.filter((p) => p.kind === "wall").length;
    const gate = plans.some((p) => p.kind === "gate");
    return { cut, homes, walls, gate };
}
