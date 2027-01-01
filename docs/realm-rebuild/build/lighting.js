import { passShelf, passSide } from "./refuge.js";
import { uplandAt, spring } from "./crossings.js";
import { district, fairMarket, honored, fairBells, lampAt } from "./frost.js";
import { emberKey, occupied, warmth } from "./houses.js";
import { activePlazas, edge, paved, toll, complete, } from "./sim.js";
import { deck } from "./terrain.js";
// One game minute per second at normal speed, matching the guild clock.
export const localTick = (tick) => (tick + 11100) % 28800;
export const looks = ["Live", "Day", "Dusk", "Night"];
export function daylight(tick, look) {
    const hour = [localTick(tick) / 1200, 10.25, 17.62, 22][look];
    const a = ((hour - 6) * Math.PI) / 12;
    const elevation = Math.sin(a);
    const smooth = (x) => {
        const k = Math.max(0, Math.min(1, x));
        return k * k * (3 - 2 * k);
    };
    const day = smooth((elevation + 0.16) / 0.64);
    const dusk = 1 - smooth(Math.abs(elevation - 0.08) / 0.39);
    const night = 1 - smooth((elevation + 0.39) / 0.48);
    // Shadow direction stays above the horizon, fading through twilight.
    const dir = [
        -Math.cos(a),
        0.14 + Math.abs(elevation) * 0.74,
        -0.67 + elevation * 0.98,
    ];
    const norm = Math.hypot(...dir);
    return { dir: dir.map((v) => v / norm), day, dusk, night };
}
let cached;
let heat = -1, population = -1, rev = -1, next = -1;
let lights = [];
export function lamps(s) {
    const f = s.frost;
    const camp = (f?.refuge ? passSide(f.year) : 0) + 4 * (f?.beacons?.length ?? 0);
    const tally = emberKey(s) + 64 * (f?.fair?.served ?? 0) + 1024 * camp;
    if (heat === tally &&
        s === cached &&
        s.revision === rev &&
        s.next === next &&
        s.workers.length === population)
        return lights;
    heat = tally;
    cached = s;
    population = s.workers.length;
    rev = s.revision;
    next = s.next;
    lights = [];
    for (const sign of [-1, 1])
        for (let z = -10; z >= -30; z -= 4)
            lights.push({
                x: -16 + sign * 1.41,
                y: deck(z) + 1.75,
                z,
                radius: 2.85,
                angle: 0,
                hanging: false,
            });
    for (const side of [-1, 1])
        lights.push({
            x: toll.x + side * 1.924,
            z: toll.z + 0.403,
            y: 2.074,
            radius: 3.09,
            angle: 0,
            hanging: true,
        });
    for (const h of s.sites) {
        if (!complete(h) && !h.repair)
            continue;
        const angle = ((h.facing ?? Number(h.vertical)) * Math.PI) / 2;
        const put = (u, y, v, radius, back = false) => {
            lights.push({
                site: h.id,
                x: h.x + u * Math.cos(angle) - v * Math.sin(angle),
                y,
                z: h.z + u * Math.sin(angle) + v * Math.cos(angle),
                radius,
                angle: angle + (back ? Math.PI : 0),
                hanging: true,
            });
        };
        if (h.kind === "gate")
            for (const k of [-1, 1])
                for (const j of [-1, 1])
                    put(k * 2.03, 2.29, j * 0.74, 2.56, j < 0);
        if (h.kind === "wood")
            put(-0.22, 1.596, 0.915, 2.94);
        // Light the way to the wheel or the stone face after the first
        // building goes up. The lamp stays on the ledge if the shed turns.
        const shelf = uplandAt(h);
        if (shelf?.kind === h.kind && complete(h)) {
            const side = shelf === spring ? 1 : -1;
            lights.push({
                site: h.id,
                x: h.x + 1.98 * side,
                z: -70.43,
                y: 2.295,
                angle: Math.atan2(-1, side),
                radius: 4.38,
                hanging: false,
                post: { x: h.x + 2.48 * side, z: -70.93 },
            });
        }
        if (h.kind === "mill")
            put(-0.837, 1.92, 1.949, 3.84);
        if (h.kind === "home") {
            const radius = occupied(s, h.id) ? 1.1 + 0.75 * warmth(s, h) : 1.52;
            if ((h.paint & 3) === 3)
                put(0, 2.198, 2.494, radius);
            else
                put(0.56, 1.76, 2.014, radius);
        }
        if (h.kind === "market")
            for (const k of [-1, 1])
                put(k * 1.68, 2.06, 1.48, 3);
        if (h.kind === "market" && s.frost) {
            const to = district(h);
            if ((s.frost.fair?.to === to || honored(s.frost, to)) &&
                fairMarket(s, to, false) === h)
                for (let j = 0; j < 10; j++) {
                    const fair = s.frost.fair;
                    if (fair?.to === to && lampAt(fair, fairBells(s), j) !== "paid")
                        continue;
                    const x = (j - 4.5) * 0.38;
                    put(x, 3.78 - (0.78 * x * x) / 5.65 - 0.134 * Math.cos(0.7 * j + 1.5), 2.21, 1.35);
                    lights[lights.length - 1].hanging = false;
                }
        }
        if (h.kind === "hall")
            for (const k of [-1, 1])
                for (const j of [-1, 1])
                    put(k * 0.65, 1.92, j * 2.065, 3.4, j < 0);
    }
    if (f?.refuge) {
        const { x, z, lift } = passShelf(passSide(f.year));
        for (const k of [-1, 1])
            lights.push({
                x: x + 1.89 * k,
                y: lift + 1.71,
                z: z + 1.34,
                hanging: false,
                angle: 0,
                radius: 3.4,
            });
    }
    for (const b of f?.beacons ?? []) {
        const { bx, z, lift } = passShelf(passSide(b.year));
        lights.push({
            x: bx,
            y: lift + 3.35,
            z,
            angle: 0,
            radius: 5.1,
            hanging: false,
        });
    }
    streets(s, lights);
    return lights;
}
// Derived from the purchased network, independent of the order in which
// the player paved its segments. Stand between walking lanes, with the
// hook projecting back over the road. Keep new work sites clear too.
function streets(s, lights) {
    const plazas = activePlazas(s);
    const candidates = [];
    const stone = (x, z) => s.tracks[x + 64 * z] === paved;
    for (let z = -10; z <= 22; z++)
        for (let x = -22; x <= 22; x++)
            if (stone(x, z)) {
                if (plazas.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 10))
                    continue;
                const east = Number(stone(x - 1, z)) + Number(stone(x + 1, z));
                const north = Number(stone(x, z - 1)) + Number(stone(x, z + 1));
                const degree = east + north;
                if (degree >= 2)
                    candidates.push({ x, z, priority: degree + (east * north ? 1 : 0) });
            }
    candidates.sort((a, b) => b.priority - a.priority);
    for (const { x, z } of candidates) {
        if (lights.some((l) => (l.x - x) ** 2 + (l.z - z) ** 2 < (l.post ? 5.7 : 3.3) ** 2))
            continue;
        for (const [dx, dz] of [
            [-1, -1],
            [1, 1],
            [1, -1],
            [-1, 1],
        ]) {
            if (stone(x + dx, z + dz) || (stone(x + dx, z) && stone(x, z + dz)))
                continue;
            const post = { x: x + dx * 0.5, z: z + dz * 0.5 };
            if (Math.abs(post.x) > 22 || post.z < -10 || post.z > 22)
                continue;
            if (s.sites.some((h) => {
                const u = Math.abs(post.x - h.x), v = Math.abs(post.z - h.z);
                if (!edge(h))
                    return Math.max(u, v) < (h.kind === "mill" ? 4 : 2.5);
                return h.vertical ? u < 1.5 && v < 4.5 : v < 1.5 && u < 4.5;
            }))
                continue;
            lights.push({
                x,
                z,
                y: 2.295,
                angle: Math.atan2(-dz, -dx),
                radius: 3.9,
                hanging: false,
                post,
            });
            break;
        }
    }
}
// A close orbit can pass behind the hook of a street lantern. Keep
// the pool of light on the stones while the post clears the subject.
export function lanternFade(light, cam, pitch, aspect) {
    if (!light.post || cam.dist >= 24 || pitch > 1.03)
        return 0;
    const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
    const smooth = (v) => {
        const t = Math.max(0, Math.min(1, v));
        return t * t * (3 - 2 * t);
    };
    const toward = (p) => (p.x - cam.x) * s + (p.z - cam.z) * c;
    const near = Math.max(toward(light), toward(light.post));
    const r = Math.cos(pitch) * cam.dist - near;
    if (near <= 0.37 || r < -0.9)
        return 0;
    const across = (p) => (p.x - cam.x) * c - (p.z - cam.z) * s;
    const a = across(light), b = across(light.post);
    const dx = a * b < 0 ? 0 : Math.min(Math.abs(a), Math.abs(b));
    const margin = 0.28 + Math.max(0, r) * Math.min(0.237, 0.19 * aspect);
    return (smooth((near - 0.37) / 1.57) *
        smooth((margin + 0.56 - dx) / 0.55) *
        smooth((24 - cam.dist) / 9) *
        smooth((1.03 - pitch) / 0.42));
}
