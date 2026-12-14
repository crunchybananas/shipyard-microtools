import { height } from "./terrain.js";
import { Mesh, instances, sub, unit, cross } from "./engine.js";
import { edge, complete, duration } from "./sim.js";
let data = [], seed = 222;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const choose = (cs) => cs[Math.floor(rand() * cs.length)];
const wood = 0x703d28, dark = 0x402a27, oak = 0xb8733b, linen = 0xffe5ae, red = 0xc24529;
function tri(a, b, c, color) {
    const n = unit(cross(sub(b, a), sub(c, a)));
    const rgb = color === -1
        ? [-1, 0, 0]
        : color > 0xffffff
            ? [1.2, ((color >> 8) & 255) / 255, (color & 255) / 255]
            : [(color >> 16) & 255, (color >> 8) & 255, color & 255].map((v) => v / 255);
    for (const p of [a, b, c])
        data.push(...p, ...n, ...rgb);
}
function quad(a, b, c, d, col) {
    tri(a, b, c, col);
    tri(c, d, a, col);
}
function beam(a, b, width, col, depth = width) {
    const f = unit(sub(b, a)), r = unit(cross(f, Math.abs(f[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1])), u = cross(f, r);
    function pt(p, i, j) {
        return p.map((v, k) => v + (i * r[k] * width + j * u[k] * depth) / 2);
    }
    const A = pt(a, -1, -1), B = pt(a, 1, -1), C = pt(a, 1, 1), D = pt(a, -1, 1), E = pt(b, -1, -1), F = pt(b, 1, -1), G = pt(b, 1, 1), H = pt(b, -1, 1);
    quad(D, C, B, A, col);
    quad(E, F, G, H, col);
    quad(A, B, F, E, col);
    quad(B, C, G, F, col);
    quad(C, D, H, G, col);
    quad(D, A, E, H, col);
}
function box(x, y, z, w, h, d, c) {
    beam([x, y, z], [x, y + h, z], w, c, d);
}
function cone(x, y, z, r, h, c, n = 7, top = 0) {
    const p = (i, k, v) => [
        x + k * Math.sin((i * 6.283185) / n),
        y + v,
        z + k * Math.cos((i * 6.283185) / n),
    ];
    for (let i = 0; i < n; i++) {
        const a = p(i, r, 0), b = p(i + 1, r, 0), d = p(i, top, h);
        tri(a, b, d, c);
        if (top) {
            const e = p(i + 1, top, h);
            tri(b, e, d, c);
            tri(d, e, [x, y + h, z], c);
        }
    }
}
function flush(m) {
    m.upload(data);
    data = [];
}
export const land = new Mesh(), moving = new Mesh();
export function landscape() {
    quad([-210, -0.55, -210], [-210, -0.55, 210], [210, -0.55, 210], [210, -0.55, -210], -1);
    const point = (x, z) => [x, height(x, z), z];
    for (let x = -72; x < 72; x += 2)
        for (let z = -66; z < 66; z += 2) {
            const y = height(x, z);
            const palette = y < 0
                ? [0xd4b473, 0xceb67d]
                : y > 6
                    ? [0x59736a, 0x677969, 0x627566]
                    : [0x9eb847, 0xa4bc49, 0x99b347, 0xa6ba4b, 0x95b048];
            quad(point(x, z), point(x, z + 2), point(x + 2, z + 2), point(x + 2, z), y > 6 ? choose(palette) : 0x8fa544);
        }
    // Ridged mountain bowls with eroded saddles and snow catching on ledges.
    for (let band = 0; band < 2; band++) {
        const ring = [];
        for (let i = 0; i < 360; i++) {
            const a = (2 * Math.PI * i) / 360;
            const relief = 7 * Math.cos(9 * a + band * 3) +
                6 * Math.sin(16 * a) +
                4 * Math.sin(23 * a + band) +
                3 * Math.sin(49 * a) +
                rand() * 2;
            const base = 67 + band * 33 + 8 * Math.cos(a * 7);
            const profile = [];
            for (let j = 0; j <= 10; j++) {
                const f = j / 10, r = base + f * 27 + rand() * 3 + 2 * Math.cos(a * 52);
                profile.push([
                    Math.sin(a) * r,
                    -5 + (28 + band * 14 + relief) * f + rand() * 2,
                    Math.cos(a) * r,
                ]);
            }
            ring.push(profile);
        }
        for (let i = 0; i < 360; i++)
            for (let j = 0; j < 10; j++) {
                const a = ring[i], b = ring[(i + 1) % 360], h = a[j][1];
                const c = h > 23 + rand() * 5 ? 0xe3ecf1 : h > 16 ? 0x586478 : 0x425e65;
                quad(a[j], a[j + 1], b[j + 1], b[j], c);
            }
    }
    // Sprays of split needles. Each whorl has its own angle, length and dip.
    function pine(x, y, z, h) {
        const shadow = choose([0x153d38, 0x163f3e, 0x244d44, 0x23473b]);
        cone(x, y - 1, z, h * 0.036, (h * 1.94) / 1.7, wood, 6, 0.018);
        for (let j = 0; j < 10; j++) {
            const reach = h * (0.252 - j * 0.021), level = y + h * (0.19 + j * 0.086);
            const origin = [x, level + 0.09 * h, z];
            for (let k = 0; k < 8; k++) {
                const a = (k * Math.PI) / 4 + j * 2.399 + rand() * 0.28, r = reach * (0.64 + rand() * 0.46);
                const p = (b, f, s) => [
                    x + Math.sin(a + b) * r * f,
                    level + r * s,
                    z + Math.cos(a + b) * r * f,
                ];
                const l = p(-0.61, 0.72, -0.12), u = p(0, 0.63, 0.19), v = p(0.61, 0.79, -0.14);
                const c = shadow + Math.floor(rand() * 9 + j * 1.5) * 0x010202;
                tri(origin, l, u, c);
                tri(origin, u, v, c);
                tri(u, l, p(-0.27, 1.19, -0.19), c + 0x060804);
                tri(u, p(-0.39, 0.75, -0.08), p(0.04, 1.25, -0.24), c);
                tri(u, p(0.09, 1.03, -0.16), v, c + 0x060804);
            }
        }
    }
    function broadleaf(x, y, z, h) {
        const c = choose([0xc7711a, 0xd58a19, 0xba4e15, 0xb68222, 0x82943e]);
        const root = [x, y - 1, z], crotch = [x + h * 0.046, y + h * 0.52, z];
        beam(root, crotch, h * 0.057, wood);
        for (let j = 0; j < 10; j++) {
            const a = j * 2.4, r = h * (0.28 - j * 0.023);
            const end = [
                x + Math.sin(a) * r,
                y + h * (0.5 + j * 0.049),
                z + Math.cos(a) * r,
            ];
            beam(crotch, end, h * 0.021, wood);
            for (let k = 0; k < 28; k++) {
                const angle = k * 2.4, dist = h * 0.19 * Math.sqrt(rand()), sz = h * (0.045 + rand() * 0.052);
                const u = end[0] + dist * Math.sin(angle), v = end[1] + rand() * h * 0.17 - dist * 0.39, w = end[2] + dist * Math.cos(angle);
                const shade = c + (k % 6) * 0x070604;
                const top = [u, v + sz * 0.87, w];
                const leaf = (a) => [
                    u + sz * Math.sin(a),
                    v + rand() * sz * 0.61,
                    w + sz * Math.cos(a),
                ];
                for (let t = 0; t < 4; t++)
                    tri(top, leaf(t * 1.57), leaf((t + 1) * 1.57), shade);
            }
        }
    }
    for (let i = 0; i < 820; i++) {
        const x = rand() * 118 - 59, z = rand() * 104 - 52, y = height(x, z);
        if ((Math.abs(x + 16) < (z < -27 ? 9 : 3) && z < -10 && z > -40) ||
            (Math.abs(x) < 23 && Math.abs(z - 6) < 17) ||
            y < 0)
            continue;
        const h = 2.4 + rand() * 6;
        if (rand() < 0.21)
            broadleaf(x, y, z, h * 0.77);
        else
            pine(x, y, z, h);
    }
    const herbs = data.length;
    for (let i = 0; i < 13000; i++) {
        const x = rand() * 48 - 24, z = rand() * 38 - 19, y = height(x, z);
        if (y < 0)
            continue;
        const h = 0.06 + rand() * 0.18;
        tri([x - 0.06, y, z], [x + 0.06, y, z], [x + 0.07, y + h, z], choose([0x809a31, 0xcbcf54, 0xdadc62, 0x849f38]));
        if (rand() < 0.045)
            cone(x, y + h * 0.6, z, 0.078, 0.083, choose([0xfff9cb, 0xff9132, 0xf7e952]), 5, 0.047);
    }
    for (let i = herbs + 6; i < data.length; i += 9)
        data[i] += 3;
    // The abandoned toll crossing beyond the mill.
    const stone = 0x857c71, cap = 0xb6a489;
    for (let i = 0; i <= 40; i++) {
        const z = -12 - i * 0.5, y = deck(z);
        box(-16, y - 0.25, z, 3.2, 0.25, 0.51, i % 2 ? oak : 0x995432);
        for (const x of [-17.4, -14.6]) {
            if (i % 4 === 0)
                box(x, -6, z, 0.25, 6.93 + y, 0.25, wood);
            if (i < 40)
                beam([x, y + 0.83, z], [x, deck(z - 0.5) + 0.83, z - 0.5], 0.13, wood);
        }
    }
    function deck(z) {
        return 0.33 + 1.1 * Math.sin((Math.PI * (-12 - z)) / 20);
    }
    for (const x of [-21, -11]) {
        const z = -34, h = x === -21 ? 9 : 6;
        cone(x, -1, z, 2.22, h + 1, stone, 10, 1.88);
        for (let y = 1; y < h; y += 2)
            cone(x, y, z, 2.28 - y * 0.035, 0.21, cap, 10, 2.26 - y * 0.035);
        cone(x, h, z, 2, 0.62, cap, 10, 2.32);
        for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5;
            box(x + 1.91 * Math.sin(a), h + 0.61, z + 1.91 * Math.cos(a), 0.69, 0.72, 0.69, stone);
        }
        for (const dx of [-0.65, 0.65])
            box(x + dx, h - 2, z + 1.82, 0.24, 1.14, 0.24, dark);
        if (h === 9) {
            cone(x, h + 0.5, z, 1.46, 2.15, linen, 10, 1.41);
            cone(x, h + 2.65, z, 2.02, 4.65, 0x254555, 10);
            box(x, h + 7, z, 0.11, 1.65, 0.11, wood);
            tri([x, h + 8.6, z], [x + 2.2, h + 8.08, z], [x, h + 7.78, z], red);
        }
    }
    flush(land);
}
const kit = new Map();
await Promise.all([
    "arm",
    "leg",
    "person0",
    "person1",
    "person2",
    "mill",
    "cottage",
    "gate",
    "leaf1",
    "leaf2",
    "wall0",
    "wall1",
    "wall2",
    "farm",
    "basket",
    "wheat",
    "market",
    "hall",
].map(async (name) => {
    const res = await fetch(new URL("../models/" + name + ".bin", import.meta.url));
    if (!res.ok)
        throw Error("Missing model " + name);
    const bytes = new DataView(await res.arrayBuffer()), vertices = [];
    for (let i = 0; i < bytes.byteLength; i += 12) {
        for (let j = 0; j < 6; j += 2)
            vertices.push(bytes.getInt16(i + j, true) / 2048);
        for (let j = 6; j < 9; j++)
            vertices.push(bytes.getInt8(i + j) / 127);
        for (let j = 9; j < 12; j++)
            vertices.push(bytes.getUint8(i + j) / 255);
    }
    const mesh = new Mesh();
    mesh.upload(vertices);
    kit.set(name, mesh);
}));
function model(name, x, z, angle = 0, limit = 500) {
    instances.push({ mesh: kit.get(name), x, z, angle, limit });
}
function outline(p, c) {
    const a = edge(p) && p.vertical ? 0.38 : 2.94, b = edge(p) && !p.vertical ? 0.38 : 2.94;
    for (const i of [-1, 1]) {
        box(p.x, 0.09, p.z + i * b, a * 2, 0.07, 0.084, c);
        box(p.x + i * a, 0.09, p.z, 0.084, 0.07, b * 2, c);
        box(p.x + i * a, 0, p.z - b, 0.1, 0.65, 0.1, c);
    }
}
const faces = new Map();
const gates = new Map();
export function animate(s, t, plans, valid, selected, paving) {
    instances.length = 0;
    for (let i = 0; i < 4; i++) {
        const a = t * 0.57 + (i * Math.PI) / 2;
        const p = (r, k = 0) => [
            -6 + r * Math.cos(a) - k * Math.sin(a),
            4.45 + r * Math.sin(a) + k * Math.cos(a),
            -3.63,
        ];
        beam(p(0), p(3.36), 0.13, wood);
        quad(p(0.94), p(3.27), p(3.27, 0.64), p(0.94, 0.35), linen);
        beam(p(0.94), p(0.94, 0.35), 0.066, oak);
        beam(p(0.88, 0.34), p(3.34, 0.66), 0.058, wood);
        for (let k = 0; k <= 10; k++) {
            const r = 0.94 + k * 0.233;
            const a = p(r, -0.12), b = p(r, 0.43 + k * 0.03);
            a[2] += 0.031;
            b[2] += 0.031;
            beam(a, b, 0.039, wood);
        }
    }
    box(-6, 4.22, -3.63, 0.46, 0.46, 1.94, dark);
    for (const h of s.sites) {
        const { x, z, kind, hp } = h;
        if (!complete(h) || h.id === selected)
            outline(h, h.id === selected ? 0x1ffda77 : 0xe6b64c);
        if (kind === "mill") {
            model("mill", x, z);
            continue;
        }
        const angle = h.vertical ? Math.PI / 2 : 0;
        const limit = complete(h) || h.repair
            ? 500
            : Math.max(0.08, (h.work / duration) *
                {
                    hall: 10.9,
                    wall: 2.8,
                    home: 5.6,
                    market: 3.4,
                    gate: 5.9,
                    farm: 1.4,
                }[kind]);
        model(kind === "wall" ? "wall" + hp : kind === "home" ? "cottage" : kind, x, z, angle, limit);
        if (kind === "hall" && complete(h)) {
            for (const side of [-1, 1])
                for (const [period, radius] of [
                    [1200, 0.432],
                    [14400, 0.29],
                ]) {
                    const a = (2 * Math.PI * s.tick) / period;
                    beam([x, 6.136, z + side * 0.99], [
                        x + side * radius * Math.sin(a),
                        6.136 + radius * Math.cos(a),
                        z + side * 0.99,
                    ], 0.051, 0xffda7b);
                }
            const tip = [x + 1.38, 10.38, z + Math.sin(t * 2.4) * 0.167];
            tri([x, 10.56, z], [x, 9.98, z], tip, 0xc63828);
        }
        if (kind === "farm" && complete(h)) {
            const growth = Math.max(0.09, Math.min(1, 1 - (h.ready - s.tick) / 200));
            instances.push({ mesh: kit.get("wheat"), x, z, angle, limit, growth });
        }
        if (kind === "gate" && hp) {
            const target = h.open ? 1 : 0;
            const openness = target + ((gates.get(h.id) ?? target) - target) * 0.85;
            gates.set(h.id, openness);
            for (const i of [-1, 1])
                model("leaf" + hp, x + Math.cos(angle) * 1.89 * i, z + Math.sin(angle) * 1.89 * i, angle + (i === 1 ? Math.PI : 0) - (i * openness * Math.PI) / 2, limit);
        }
    }
    for (const p of paving)
        cone(p.x, 0.084, p.z, 0.129, 0.06, 0x1ffcb60, 8);
    for (const p of plans) {
        const gold = 0x1ffca52;
        const c = valid ? (p.kind === "gate" ? gold : 0x36fbc4) : 0x1ff3030;
        outline(p, c);
        if (!edge(p))
            continue;
        const post = (n, y) => [
            p.x + (p.vertical ? 0 : n),
            y,
            p.z + (p.vertical ? n : 0),
        ];
        if (p.kind === "gate") {
            for (const i of [-1, 1])
                beam(post(i * 1.97, 0), post(i * 1.97, 2.77), 0.15, c);
            beam(post(-2.48, 2.65), post(2.48, 2.65), 0.195, c);
            beam(post(-0.46, 1.78), post(0, 1.36), 0.134, c);
            beam(post(0.46, 1.78), post(0, 1.36), 0.134, c);
        }
        else {
            beam(post(-3, 0.54), post(3, 0.54), 0.063, c);
        }
    }
    for (const w of s.workers) {
        const x = w.x / 5, z = w.z / 5;
        const carry = w.phase === "Carrying timber" || w.phase === "Delivering";
        const reap = w.phase === "Harvesting";
        const work = w.phase === "Building" || w.phase === "Gathering timber";
        const goal = w.path[0] ??
            (w.phase === "Gathering timber"
                ? { x: -6, z: -6 }
                : s.sites.find((h) => h.id === w.job));
        const last = faces.get(w.id) ?? 0;
        const target = goal ? Math.atan2(x - goal.x, goal.z - z) : last;
        const angle = last +
            0.32 * Math.atan2(Math.sin(target - last), Math.cos(target - last));
        faces.set(w.id, angle);
        const c = Math.cos(angle), d = Math.sin(angle);
        const stride = w.path.length ? Math.sin(s.tick * 0.49 + w.id) * 0.51 : 0;
        const lift = Math.sin(t * 2 + w.id) * 0.008 - Math.abs(stride) * 0.05;
        const at = (u, y, v) => [
            x + c * u - d * v,
            y + lift,
            z + d * u + c * v,
        ];
        function part(name, side, pivot, swing) {
            instances.push({
                mesh: kit.get(name),
                x: x + c * side,
                z: z + d * side,
                angle,
                swing,
                pivot,
                lift,
                limit: 500,
            });
        }
        part("person" + ((w.id - 1) % 3), 0, 0, 0);
        for (const i of [-1, 1]) {
            part("leg", i * 0.109, 0.59, i * stride);
            part("arm", i * 0.251, 0.998, carry || w.cargo
                ? -1.22
                : work || reap
                    ? -0.97 + Math.sin(s.tick * 0.54) * 0.56
                    : -i * stride * 0.76);
        }
        if (w.cargo)
            part("basket", 0, 0, 0);
        if (carry)
            for (let i = 0; i < 3; i++)
                beam(at(-0.76, 0.89 + i * 0.15, 0.437), at(0.76, 0.89 + i * 0.15, 0.437), 0.143, oak);
        if (work) {
            const y = 0.92 - 0.31 * Math.sin(s.tick * 0.54);
            beam(at(0.25, y - 0.18, 0.27), at(0.25, y + 0.14, 0.52), 0.055, wood);
            beam(at(0.25, y + 0.19, 0.46), at(0.25, y + 0.076, 0.604), 0.105, 0x565664);
        }
        for (const p of w.path) {
            cone(p.x, 0.065, p.z, 0.167, 0.035, dark, 8);
            cone(p.x, 0.104, p.z, 0.127, 0.04, 0x1fff4aa, 8);
        }
    }
    if (plans.length)
        for (let x = -21; x <= 21; x += 6)
            for (let z = -9; z <= 21; z += 6) {
                box(x, 0.065, z, 0.67, 0.035, 0.055, linen);
                box(x, 0.065, z, 0.055, 0.035, 0.67, linen);
            }
    // A pair of swallows circling above the far bank.
    for (let i = 0; i < 5; i++) {
        const a = t * 0.29 + i * 0.19, x = 14 * Math.cos(a), z = -20 + Math.sin(a) * 6, y = 5 + i * 0.49;
        for (const k of [-1, 1])
            tri([x, y, z], [x + k * 0.53, y + 0.24 * Math.sin(7 * t + i), z + 0.13], [x, y, z + 0.17], dark);
    }
    for (const sign of [-1, 1]) {
        const a = sign * 22.45;
        box(a, 0, 1, 0.15, 3.65, 0.15, wood);
        for (let i = 0; i < 6; i++) {
            const point = (u, v) => [
                a - sign * u * 0.29,
                3.5 - v + 0.085 * Math.sin(u * 0.9 + t * 3),
                1 + 0.13 * Math.sin(t * 3 + u),
            ];
            quad(point(i, 0), point(i, 0.82 - i * 0.07), point(i + 1, 0.75 - i * 0.07), point(i + 1, 0), i === 1 ? linen : 0xac3321);
        }
    }
    flush(moving);
}
