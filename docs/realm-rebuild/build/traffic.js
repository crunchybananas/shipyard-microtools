// Annotate only actual journeys through this section or its bypass.
// A path can change a few steps after the door closes at a cell boundary.
export function crossings(s, gate, around) {
    const onSection = (p) => gate.vertical
        ? p.x === gate.x && Math.abs(p.z - gate.z) < 2
        : p.z === gate.z && Math.abs(p.x - gate.x) < 2;
    const bypass = new Set(around
        .filter((p) => (gate.vertical ? p.x === gate.x : p.z === gate.z))
        .map((p) => (gate.vertical ? p.z : p.x)));
    const onRoute = (p) => onSection(p) ||
        ((gate.vertical ? p.x === gate.x : p.z === gate.z) &&
            bypass.has(gate.vertical ? p.z : p.x));
    return s.workers.flatMap((w, index) => {
        const end = w.path.findIndex(onRoute);
        if (end < 0)
            return [];
        return [
            { index, path: w.path.slice(0, end + 1), direct: onSection(w.path[end]) },
        ];
    });
}
export class Traffic {
    layer;
    marks = new Map();
    world;
    selected = 0;
    constructor(layer) {
        this.layer = layer;
    }
    clear() {
        if (!this.world)
            return;
        this.layer.replaceChildren();
        this.world = undefined;
        this.marks.clear();
    }
    draw(s, gate, around, people, project) {
        if (this.world !== s || gate.id !== this.selected)
            this.clear();
        this.world = s;
        this.selected = gate.id;
        const group = crossings(s, gate, around);
        const routes = new Map(group.map((r) => [r.index, r.path]));
        for (const { index, direct } of group)
            this.marks.set(index, { until: s.tick + 28, direct });
        const tags = [];
        const ns = "http://www.w3.org/2000/svg";
        if (!this.layer.firstChild)
            this.layer.innerHTML = "<g></g><g></g>";
        const [lines, names] = this.layer.children;
        let count = 0;
        for (const [i, { until, direct }] of this.marks) {
            if (s.tick > until) {
                this.marks.delete(i);
                continue;
            }
            const pos = people[i], w = s.workers[i];
            const p = project(pos.x, pos.z, 0.9);
            if (p.scale <= 0 ||
                p.x < 0 ||
                p.x > innerWidth ||
                p.y < 0 ||
                p.y > innerHeight)
                continue;
            let g = lines.children[count++];
            if (!g) {
                g = document.createElementNS(ns, "g");
                g.innerHTML =
                    '<path stroke="#11231ff0" stroke-width="5" fill="none"/><path stroke-width="2.5" fill="none" stroke-dasharray="5 4"/><line stroke-width="1.5"/><circle r="4" stroke="#11231f" stroke-width="2"/><g><rect x="-31" y="-10" width="62" height="20" rx="8" fill="#11231ff5"/><text text-anchor="middle" y="4" fill="#fff5da" stroke="none" style="font:600 12px system-ui"></text></g>';
                names.append(g.lastElementChild);
                lines.append(g);
            }
            const [base, trail, line, dot] = g.children;
            const tag = names.children[count - 1];
            const color = direct ? "#78ffe0" : "#ffce63";
            const x = Math.max(34, Math.min(innerWidth - 34, p.x));
            let y = p.y - Math.min(66, Math.max(27, 1.06 * p.scale));
            while (tags.some(([u, v]) => Math.abs(x - u) < 65 && Math.abs(y - v) < 23))
                y -= 23;
            tags.push([x, y]);
            const route = routes.get(i) ?? [];
            let d = "M" + p.x + " " + p.y;
            for (const q of route) {
                const a = project(q.x, q.z, 0.12);
                if (a.scale <= 0)
                    break;
                d += "L" + a.x + " " + a.y;
            }
            for (const a of [base, trail])
                a.setAttribute("d", d);
            g.setAttribute("stroke", color);
            tag.setAttribute("stroke", color);
            dot.setAttribute("fill", color);
            dot.setAttribute("cx", String(p.x));
            dot.setAttribute("cy", String(p.y));
            line.setAttribute("x1", String(p.x));
            line.setAttribute("x2", String(x));
            line.setAttribute("y1", String(p.y));
            line.setAttribute("y2", String(y));
            tag.setAttribute("transform", "translate(" + x + "," + y + ")");
            if (tag.lastElementChild.textContent !== w.name)
                tag.lastElementChild.textContent = w.name;
        }
        while (lines.childElementCount > count) {
            lines.lastChild.remove();
            names.lastChild.remove();
        }
    }
}
