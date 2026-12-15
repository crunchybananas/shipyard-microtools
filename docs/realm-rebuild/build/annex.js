import { ward } from "./ward.js";
import { Layout, layoutReport, withLink } from "./layout.js";
import { capacity, accessLoss, edge, forecastTown, reason, same, linkError, perimeter, paved, trackAt, mill, road, } from "./sim.js";
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
const direction = (x, z) => ["South", "West", "North", "East"][x < 0 ? 1 : x > 0 ? 3 : z < 0 ? 2 : 0];
export function annexes(s, market) {
    const area = ward(s, market);
    if (!area.enclosed)
        return [];
    const vacancies = new Set();
    const key = (x, z) => x + z * 64;
    for (let x = -18; x <= 18; x += 6)
        for (let z = -6; z <= 18; z += 6) {
            if ([...area.lots, ...s.sites, ...s.plazas].some((p) => p.x === x && p.z === z))
                continue;
            let street = false;
            for (let i = -1; i <= 1; i++)
                for (let j = -1; j <= 1; j++)
                    if (trackAt(s, x + i, z + j) === paved)
                        street = true;
            if (!street)
                vacancies.add(key(x, z));
        }
    const options = [];
    for (const width of [3, 2])
        for (const depth of [3, 2])
            for (let x = -18; x + 6 * (width - 1) <= 18; x += 6)
                for (let z = -6; z + 6 * (depth - 1) <= 18; z += 6) {
                    const points = [];
                    for (let i = 0; i < width; i++)
                        for (let j = 0; j < depth; j++)
                            points.push({ x: x + i * 6, z: z + j * 6 });
                    if (points.some((p) => !vacancies.has(key(p.x, p.z))))
                        continue;
                    const a = points[0], b = points.at(-1);
                    // Do not wrap an existing divider inside a new enclosure.
                    if (s.sites.some((h) => (edge(h) &&
                        a.x < h.x &&
                        h.x < b.x &&
                        a.z <= h.z &&
                        h.z <= b.z &&
                        h.vertical) ||
                        (edge(h) &&
                            !h.vertical &&
                            a.z < h.z &&
                            h.z < b.z &&
                            a.x <= h.x &&
                            h.x <= b.x)))
                        continue;
                    const ring = perimeter(a, b);
                    const sides = area.rim.filter((h) => ring.some((p) => same(p, h)));
                    const exits = ring
                        .filter((p) => !s.sites.some((h) => same(h, p)))
                        .sort((a, b) => distance(a, mill) - distance(b, mill));
                    if (!exits.length)
                        continue;
                    for (const shared of sides) {
                        if (shared.kind === "gate"
                            ? !shared.open || shared.closing || !shared.hp
                            : linkError(s, shared.id))
                            continue;
                        const nearest = points.find((p) => distance(p, shared) === 3);
                        const name = direction(nearest.x - shared.x, nearest.z - shared.z);
                        const score = points.length * 100 +
                            sides.length * 10 +
                            (shared.kind === "gate" ? 25 : 0) -
                            distance(shared, market) -
                            distance(exits[0], mill) * 0.2;
                        options.push({ score, name, points, shared, outer: exits[0] });
                    }
                }
    const results = [];
    for (const option of options.sort((a, b) => b.score - a.score)) {
        const { name, shared, outer } = option;
        if (results.some((r) => r.name === name))
            continue;
        const points = option.points
            .slice()
            .sort((a, b) => distance(a, shared) - distance(b, shared));
        const center = points[0];
        const wantsHall = !s.sites.some((a) => a.kind === "hall");
        const jobs = [
            "market",
            "farm",
            "home",
            wantsHall ? "hall" : "home",
            "home",
            "farm",
            s.sites.some((a) => a.kind === "quarry") ? "wood" : "quarry",
            "home",
            "home",
        ];
        const lots = points.map((p, i) => {
            const kind = jobs[i];
            const plan = { ...p, kind, vertical: false };
            if (kind === "market" || kind === "home") {
                const goal = i ? center : shared;
                const x = goal.x - p.x, z = goal.z - p.z;
                plan.facing =
                    Math.abs(x) > Math.abs(z) ? (x < 0 ? 1 : 3) : z < 0 ? 2 : 0;
                plan.paint = kind === "market" ? (market.paint + 1) % 4 : i % 4;
            }
            if (kind === "farm")
                plan.crop = i === 1 ? 3 : 1;
            return plan;
        });
        const draft = {
            lots,
            enclosed: true,
            entrances: [outer],
            link: shared.kind === "wall" ? shared.id : undefined,
        };
        const layout = new Layout();
        layout.extend(draft);
        const plans = layout.plans(s);
        if (plans.some((p) => reason(s, p)))
            continue;
        const next = withLink(s, layout.link(s));
        const report = layoutReport(next, plans);
        if (report.cut.length)
            continue;
        const loss = accessLoss(next, plans);
        if (loss.lots || loss.bridge)
            continue;
        const future = forecastTown(next, plans);
        const shop = future.sites.find((h) => same(h, center));
        const sharedIDs = new Set(area.rim.map((h) => h.id));
        const exits = ward(future, shop).rim.filter((a) => a.kind === "gate" && a.open);
        const via = (link) => road({
            ...future,
            sites: future.sites.map((a) => exits.includes(a) &&
                (link ? a.id !== shared.id : sharedIDs.has(a.id))
                ? { ...a, open: false }
                : a),
        }, shop);
        const linkRoad = via(true);
        const outerRoad = via(false);
        if (!linkRoad || !outerRoad)
            continue;
        results.push({
            name,
            draft,
            shared,
            plans,
            beds: report.homes * 2,
            places: capacity(future) - capacity(forecastTown(s)),
            linkRoad,
            outerRoad,
        });
    }
    return results;
}
