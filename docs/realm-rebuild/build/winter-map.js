import { mill, crewRoute } from "./sim.js";
import { haul } from "./haul.js";
import { quay } from "./river-trade.js";
import { footHeight } from "./terrain.js";
import { banks } from "./crossings.js";
import { icySpan, cold } from "./frost.js";
const colors = ["#6ff2ce", "#ffacb7", "#ffd36e"];
// These are the roads a NEW mill dispatch would take. Keep the projection
// separate from workers already under way, whose routes may differ.
export function dispatchMap(s) {
    const village = [haul(s, 1), haul(s, 2)];
    const bridge = crewRoute(s, mill, [quay]);
    const path = (points) => points ? [mill, ...points] : [];
    return {
        village,
        paths: [...village.map((r) => path(r?.path)), path(bridge)],
    };
}
export class WinterMap {
    world;
    key = "";
    roads;
    root;
    quay;
    lines;
    constructor(visit) {
        const ns = "http://www.w3.org/2000/svg";
        const panel = document.getElementById("landmarks");
        this.root = document.createElementNS(ns, "svg");
        this.root.setAttribute("aria-hidden", "true");
        this.root.id = "winterRoutes";
        panel.prepend(this.root);
        this.quay = document.createElement("button");
        this.quay.id = "quayPin";
        this.quay.innerHTML = "<span>Toll bridge</span><small>River trade</small>";
        this.quay.onclick = visit;
        panel.append(this.quay);
        const line = (color, width, dash) => {
            const el = document.createElementNS(ns, "polyline");
            el.setAttribute("stroke", color);
            el.setAttribute("stroke-width", String(width));
            if (dash)
                el.setAttribute("stroke-dasharray", dash);
            this.root.append(el);
            return el;
        };
        this.lines = colors.map((color, i) => [
            line("#0a2326bc", i === 0 ? 7 : 5, ""),
            line(color, i === 0 ? 4.5 : 3, i === 0 ? "" : i === 1 ? "6 9" : "2 6"),
        ]);
        // One shared crossing should show both village colours.
        for (const pair of this.lines)
            this.root.append(pair[1]);
    }
    label(b) {
        const trip = this.roads.village[banks.indexOf(b)];
        if (!trip)
            return "No mill route";
        return (Math.round(trip.ticks / 20) +
            "s " +
            (trip.via === b ? "direct" : "via " + trip.via.name));
    }
    update(s, project) {
        const visible = !!s.frost;
        this.root.style.display = visible ? "" : "none";
        this.quay.hidden = !visible;
        if (!visible)
            return;
        const key = [
            s.revision,
            s.trackVersion,
            icySpan(s),
            cold(s),
            ...s.workers.map((w) => w.home),
        ].join(".");
        if (s !== this.world || key !== this.key) {
            this.key = key;
            this.world = s;
            this.roads = dispatchMap(s);
            this.quay.querySelector("small").textContent = this.roads.paths[2].length
                ? "River trade"
                : "Road blocked";
        }
        this.roads.paths.forEach((path, i) => {
            const points = [];
            for (const p of path) {
                const { x, y, scale } = project(p.x, p.z, footHeight(p.x, p.z) + 0.1);
                if (scale <= 0) {
                    points.length = 0;
                    break;
                }
                points.push(Math.round(x) + "," + Math.round(y));
            }
            const value = points.join(" ");
            const pair = this.lines[i];
            if (pair[0].getAttribute("points") !== value)
                for (const line of pair)
                    line.setAttribute("points", value);
        });
    }
    // Give village names priority in small windows. Put the trade marker in
    // the empty space west of the water if there is room to read it.
    trade(project, top, base, labels) {
        const pin = this.quay;
        if (pin.hidden)
            return;
        const q = project(quay.x, -25, 1.2), w = pin.offsetWidth, h = pin.offsetHeight;
        const side = q.x > w + 18;
        pin.classList.toggle("lateral", side);
        const left = side ? q.x - w - 16 : Math.max(6, q.x - w + 18);
        const right = left + w;
        const ideal = side ? q.y - h * 0.5 : q.y - h - 7;
        const floor = labels.reduce((floor, r) => right + 4 > r.left && left < r.right + 4
            ? Math.max(floor, r.bottom + 5)
            : floor, top);
        const y = side ? Math.max(floor, ideal) : ideal;
        const show = (!side || y <= q.y + 6) &&
            q.scale > 0 &&
            q.x > 1 &&
            right < innerWidth - 4 &&
            y >= floor &&
            y + h <= base;
        pin.style.visibility = show ? "" : "hidden";
        if (!show)
            return;
        pin.style.setProperty("--tip", Math.round(q.x - left) + "px");
        pin.style.transform =
            "translate(" + Math.round(left) + "px," + Math.round(y) + "px)";
        labels.push({ left, right, bottom: y + h });
    }
}
