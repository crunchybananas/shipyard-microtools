import { edge, complete, charterReport, } from "./sim.js";
import { colors, device, heraldry } from "./banners.js";
export function nextPassage(s, from, path) {
    const openings = s.sites.filter((h) => edge(h) && (!h.hp || (h.kind === "gate" && h.open)));
    for (let i = 0; i < path.length; i++) {
        const p = path[i];
        for (const h of openings) {
            const axis = h.vertical ? "x" : "z", along = h.vertical ? "z" : "x";
            if (p[axis] !== h[axis] || Math.abs(p[along] - h[along]) > 1)
                continue;
            const start = (path[i - 1] ?? from)[axis] - h[axis];
            let k = i + 1;
            while (k < path.length && path[k][axis] === h[axis])
                k++;
            if (k === path.length || start * (path[k][axis] - h[axis]) >= 0)
                continue;
            const enters = path[k][axis] < h[axis];
            const flag = heraldry
                .read(s)
                .find((f) => f.gate === h &&
                (h.vertical ? -Math.sin(f.angle) : Math.cos(f.angle)) > 0 ===
                    enters);
            return { h, gate: p, flag };
        }
    }
}
function district(s, trip) {
    const scene = [];
    for (const market of s.sites) {
        if (market.charter === undefined)
            continue;
        const r = charterReport(s, market);
        if (!r.enclosed)
            continue;
        for (const lot of r.lots)
            scene.push(`<rect x="${lot.x - 2.98}" y="${lot.z - 2.98}" width="5.96" height="5.96" fill="${colors[device(market)]}" opacity=".51"/>`);
    }
    for (const h of s.sites) {
        const at = `translate(${h.x} ${h.z})`;
        if (edge(h)) {
            const open = !h.hp || (h.kind === "gate" && h.open), c = complete(h) ? (h.masonry ? "#eee1bc" : "#b4946d") : "#665841";
            scene.push(`<g transform="${at} rotate(${h.vertical ? 90 : 0})"><path d="${open ? "M-3 0H-1.46M1.46 0H3" : "M-3 0H3"}" stroke="${c}" stroke-width=".56"/>${h.kind === "gate" || !h.hp ? `<path stroke="${open ? "#86f5dd" : "#ff8a61"}" stroke-width=".74" d="M-1.6 -.76V.76M1.6 -.76V.76${open ? "" : "M-1.6 0H1.6"}"/>` : ""}</g>`);
        }
        else {
            const icon = h.kind === "mill"
                ? '<path stroke="#ffedb5" stroke-width=".87" d="M-1.38 -1.38L1.38 1.38M1.38 -1.38L-1.38 1.38"/>'
                : h.id === trip.farm
                    ? '<path stroke="#ffdc80" stroke-width=".56" d="M-1 -1V1 M0 -1V1 M1 -1V1"/>'
                    : h.kind === "market"
                        ? '<path fill="#dab38c" d="M-1.18 .96V-1.12H1.18V.96L0 .39Z"/>'
                        : '<rect x="-1.15" y="-1.15" width="2.3" height="2.3" rx=".27" fill="#aab297" opacity=".37"/>';
            scene.push(`<g transform="${at}">${icon}</g>`);
        }
    }
    return scene.join("");
}
const points = (line) => line.map((p) => p.x + "," + p.z).join(" ");
// Retain the travel history after the worker accepts another job.
// Only the dotted remainder comes from a plan. Read it every tick in
// case a queued closure or a newly available hoist changes the route.
export class PassageMap {
    button;
    trip;
    tick = -1;
    revision = -1;
    collapsed = false;
    bounds = "";
    shape;
    svg;
    status;
    constructor(button) {
        this.button = button;
        this.svg = button.querySelector("svg");
        this.shape = this.svg.querySelector("g");
        this.status = button.querySelector("span");
        button.onclick = () => {
            this.collapsed = !this.collapsed;
            this.updateButton();
        };
    }
    updateButton() {
        this.button.setAttribute("aria-expanded", String(!this.collapsed));
        this.button.title = this.collapsed ? "Show route" : "Hide route";
    }
    show(s, trip, done) {
        this.button.hidden = !trip;
        if (!trip) {
            this.trip = undefined;
            return;
        }
        const size = innerWidth + "x" + innerHeight;
        if (this.bounds !== size || this.trip !== trip) {
            this.bounds = size;
            const bottom = Math.max(...["header", "nav"].map((q) => document.querySelector(q).getBoundingClientRect().bottom));
            this.button.style.top = bottom + 6 + "px";
        }
        if (this.trip === trip && this.tick === s.tick)
            return;
        if (this.trip !== trip) {
            this.revision = -1;
            this.updateButton();
            this.trip = trip;
        }
        this.tick = s.tick;
        if (this.revision !== s.revision) {
            this.shape.innerHTML = district(s, trip);
            this.revision = s.revision;
        }
        const w = s.workers.find((w) => w.id === trip.worker);
        const remaining = !done && w.phase === "Hauling grain" ? w.path : [];
        const next = nextPassage(s, trip.head, remaining);
        const [past, future] = this.svg.querySelectorAll("polyline");
        past.setAttribute("points", points([...trip.trail, trip.head]));
        future.setAttribute("points", points([trip.head, ...remaining]));
        const [target, head] = this.svg.querySelectorAll("circle");
        target.setAttribute("opacity", next ? "1" : "0");
        if (next)
            target.setAttribute("transform", `translate(${next.gate.x} ${next.gate.z})`);
        head.setAttribute("transform", `translate(${trip.head.x} ${trip.head.z})`);
        const label = done
            ? "Delivered"
            : w.phase === "Harvesting"
                ? "Croft #" + trip.farm
                : next
                    ? (next.h.hp ? "Gate" : "Breach") +
                        " #" +
                        next.h.id +
                        (next.flag ? " · " + next.flag.banner : "")
                    : w.oven
                        ? "Village oven"
                        : "Mill";
        if (this.status.textContent !== label)
            this.status.textContent = label;
    }
}
