import { banks, openBank, expanded } from "./crossings.js";
import { same, accessLoss, complete, edge, center, } from "./sim.js";
// The grid is the set of actual endpoints of legal wall sections. A trace
// is a local draft. Only the final list of vacant sites goes into the log.
export const posts = Array.from({ length: 48 }, (_, i) => ({
    x: 6 * (i % 8) - 21,
    z: 6 * Math.floor(i / 8) - 9,
}));
export function surveyPosts(s) {
    if (!s.crossings)
        return posts;
    const joined = posts.slice();
    for (const b of banks)
        if (openBank(s, b))
            for (let x = b.center - 9; x <= b.center + 9; x += 6)
                for (let z = expanded(s, b) ? -69 : -57; z <= -45; z += 6)
                    if (!joined.some((p) => p.x === x && p.z === z))
                        joined.push({ x, z });
    return joined;
}
export const closed = (draft) => draft.nodes.length > 1 && same(draft.nodes[0], draft.nodes.at(-1));
export function commission(draft) {
    // Gates first so builders retain a route as the walls close.
    return draft.sections
        .filter((a) => !a.reused)
        .sort((a, b) => Number(b.kind === "gate") - Number(a.kind === "gate"))
        .map(({ kind, x, z, vertical }) => ({ kind, x, z, vertical }));
}
function pathTo(path, goal, acrossFirst) {
    const nodes = path.slice();
    for (const axis of acrossFirst
        ? ["x", "z"]
        : ["z", "x"]) {
        let p = nodes.at(-1);
        while (p[axis] !== goal[axis]) {
            p = { ...p, [axis]: p[axis] + Math.sign(goal[axis] - p[axis]) * 6 };
            if (nodes.some((node) => same(node, p)) &&
                !(same(nodes[0], p) && same(p, goal) && nodes.length >= 4))
                return;
            nodes.push(p);
        }
    }
    return nodes;
}
export class Trace {
    history = [{ nodes: [], sections: [] }];
    gates = false;
    get draft() {
        return this.history.at(-1);
    }
    get canUndo() {
        return this.history.length > 1;
    }
    undo() {
        if (!this.canUndo)
            return;
        const edit = this.history.pop();
        this.gates = this.draft.nodes === edit.nodes;
    }
    tap(s, point) {
        const { nodes, sections } = this.draft;
        if (this.gates) {
            let nearest, best = 2.85;
            for (const a of sections) {
                const d = Math.hypot(a.x - point.x, a.z - point.z);
                if (d < best) {
                    nearest = a;
                    best = d;
                }
            }
            if (!nearest)
                return "Tap the middle of a marked section";
            if (nearest.reused)
                return "Existing section · select it after building";
            this.history.push({
                nodes,
                sections: sections.map((a) => a === nearest
                    ? { ...a, kind: a.kind === "gate" ? "wall" : "gate" }
                    : a),
            });
            return "";
        }
        const post = { x: center(point.x - 3) + 3, z: center(point.z - 3) + 3 };
        if (!surveyPosts(s).some((p) => same(p, post)))
            return s.crossings?.length
                ? "Choose a marked post on this bank"
                : "Choose a post inside the meadow";
        const from = nodes.at(-1);
        if (!from) {
            this.history.push({ nodes: [post], sections });
            return "";
        }
        if (post.z < -10 !== from.z < -10)
            return "Trace within one bank";
        if (closed(this.draft))
            return "Loop complete · choose Gates or Undo";
        if (same(from, post))
            return "Choose the next post";
        const across = Math.abs(post.x - from.x) >= Math.abs(post.z - from.z);
        const extended = pathTo(nodes, post, across) ?? pathTo(nodes, post, !across);
        if (!extended)
            return "Path crosses itself · try a different corner";
        const next = sections.slice();
        for (let i = nodes.length; i < extended.length; i++) {
            const a = extended[i - 1], b = extended[i];
            const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
            const existing = s.sites.find((h) => edge(h) && same(h, middle));
            next.push({
                ...middle,
                vertical: a.x === b.x,
                kind: existing?.fittingGate ? "gate" : (existing?.kind ?? "wall"),
                reused: !!existing,
            });
        }
        const draft = { nodes: extended, sections: next };
        if (closed(draft)) {
            if (!next.some((a) => a.kind === "gate")) {
                // Prefer the southern entrance nearest the middle of the perimeter.
                const xs = extended.map((a) => a.x), middle = (Math.min(...xs) + Math.max(...xs)) / 2;
                const rank = (a) => a.z * 48 - Math.abs(a.x - middle);
                const gate = next
                    .filter((a) => !a.reused)
                    .sort((a, b) => rank(b) - rank(a))[0];
                if (gate)
                    next[next.indexOf(gate)] = { ...gate, kind: "gate" };
            }
            this.gates = true;
        }
        this.history.push(draft);
        return "";
    }
}
// Use the same editable draft and route warnings as hand-drawn walls.
// Prefer a central gate, but only if its actual opening keeps access.
export function councilLine(s, start, count) {
    const draft = new Trace();
    const end = (d) => ({
        x: start.x + (start.vertical ? 0 : d),
        z: start.z + (start.vertical ? d : 0),
    });
    draft.tap(s, end(-3));
    draft.tap(s, end(6 * count - 3));
    draft.gates = true;
    const pieces = commission(draft.draft);
    const safe = (plans) => {
        const loss = accessLoss(s, plans);
        return !loss.bridge && !loss.lots;
    };
    if (!safe(pieces)) {
        const centre = (count - 1) / 2;
        const preference = pieces
            .map((_, i) => i)
            .sort((a, b) => Math.abs(a - centre) - Math.abs(b - centre));
        for (const index of preference) {
            if (safe(pieces.map((p, i) => (i === index ? { ...p, kind: "gate" } : p)))) {
                draft.tap(s, pieces[index]);
                break;
            }
        }
    }
    return draft;
}
// Both ends of a breached section still stand. Only dismantling removes
// its claim on the corner. Repairs retain the original profile until fitted.
export function lookouts(s) {
    const joints = new Map();
    for (const h of s.sites) {
        if (!edge(h) || (!complete(h) && !h.repair))
            continue;
        for (const offset of [-3, 3]) {
            const x = h.x + (h.vertical ? 0 : offset), z = h.z + (h.vertical ? offset : 0);
            const key = z * 64 + x;
            let post = joints.get(key);
            if (!post) {
                post = { x, z, axes: 0, stone: false, gate: false };
                joints.set(key, post);
            }
            post.axes |= h.vertical ? 2 : 1;
            post.stone ||= !!h.masonry;
            post.gate ||= h.kind === "gate";
        }
    }
    return [...joints.values()]
        .filter((j) => j.axes === 3)
        .map(({ x, z, stone, gate }) => ({
        x,
        z,
        stone,
        courses: gate ? 17 : stone ? 12 : 8,
    }));
}
// Hoist the swallowtail above the crown when all surrounding lanes are open.
// A gust travels from the fixed edge to each free tip.
export function pennant(p, lit, t, q, v) {
    const u = q * (1 - 0.29 * (1 - Math.abs(v * 2 - 1)) * q);
    const wave = 4.71 * t - 7.1 * u + p.x * 0.37 + p.z * 0.29 + v * 0.64;
    return [
        p.x + 0.046 + u * (lit ? 1.584 : 1.124),
        p.courses * 0.335 +
            (lit ? 2.816 : 2.655) -
            v * 0.594 -
            (lit ? 0.13 : 0.186) * u +
            0.066 * u * Math.sin(wave),
        p.z +
            u * (0.181 * Math.sin(wave) + 0.14) +
            0.032 * Math.sin(v * 6.28 + wave) * q,
    ];
}
