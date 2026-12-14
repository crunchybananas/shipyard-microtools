import { height, deck } from "./terrain.js";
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
    // The charter crossing. Each timber follows the camber of the deck.
    const rock = [0x897d71, 0x9d8d7c, 0xa69984, 0x877966, 0xafa18c];
    const patina = 0x276869, brass = 0xe6ab48;
    const plank = (x, z, h) => [x, deck(z) + h, z];
    for (let i = 0; i < 55; i++) {
        const z = -10 - i * 0.4;
        const a = deck(z), b = deck(z - 0.4);
        beam([-17.62 - rand() * 0.075, (a + b) / 2 - 0.091, z - 0.2], [-14.38 + rand() * 0.075, (a + b) / 2 - 0.091, z - 0.2], 0.18, choose([0x99623a, 0xaf7847, 0xa9764b, 0x865637]), 0.395);
        for (const side of [-1, 1]) {
            const x = -16 + 1.41 * side;
            beam(plank(x, z, -0.24), plank(x, z - 0.4, -0.24), 0.24, dark);
            for (const h of [0.46, 1.02])
                beam(plank(x, z, h), plank(x, z - 0.4, h), 0.104, h > 0.6 ? oak : wood);
            if (i % 5 === 0) {
                beam(plank(x, z, 0.27), plank(x, z - 2, 0.99), 0.084, wood);
                beam(plank(x, z, 0.99), plank(x, z - 2, 0.27), 0.084, wood);
                beam(plank(x, z, -0.18), plank(x, z, 1.16), 0.195, wood);
                box(x, a + 1.14, z, 0.283, 0.082, 0.283, brass);
            }
        }
    }
    for (const side of [-1, 1]) {
        const x = -16 + 1.41 * side;
        beam(plank(x, -32, -0.18), plank(x, -32, 1.16), 0.195, wood);
        for (const z of [-10, -14, -18, -22, -26, -30]) {
            const y = deck(z);
            for (let n = 0; n < 6; n++)
                box(x, y - 0.44 - n * 0.29, z, 0.62 + n * 0.046, 0.285, 0.77, choose(rock));
            for (const k of [-1, 1]) {
                if (z === -10 && k === 1)
                    continue;
                beam(plank(x, z, -1.24), plank(x, z + 2 * k, -0.24), 0.172, wood);
            }
            beam(plank(x, z, 1.1), plank(x, z, 1.54), 0.105, dark);
            box(x, y + 1.55, z, 0.24, 0.39, 0.24, 0x1ffb95c);
            for (const k of [-1, 1])
                for (const l of [-1, 1])
                    box(x + k * 0.134, y + 1.49, z + l * 0.134, 0.036, 0.51, 0.036, dark);
            cone(x, y + 1.94, z, 0.32, 0.24, patina, 4, 0.052);
        }
    }
    // Curved blocks laid in staggered courses, with tapered base and corbels.
    for (const x of [-21, -11]) {
        const z = -34, h = x === -21 ? 9 : 6;
        function course(y, r, r2, depth, count, shift, merlons = false) {
            for (let j = 0; j < count; j++) {
                if (merlons && j % 2)
                    continue;
                const a = ((j + shift) * Math.PI * 2) / count + 0.006, b = ((j + 1 + shift) * Math.PI * 2) / count - 0.006;
                const pt = (ang, r, y) => [
                    x + Math.sin(ang) * r,
                    y,
                    z + Math.cos(ang) * r,
                ];
                const u = pt(a, r, y), v = pt(b, r, y), w = pt(b, r2, y + depth), k = pt(a, r2, y + depth);
                const shade = choose(rock);
                quad(u, v, w, k, shade);
                const r3 = r2 - 0.48;
                quad(k, w, pt(b, r3, y + depth), pt(a, r3, y + depth), shade);
                quad(u, k, pt(a, r3, y + depth), pt(a, r3, y), shade);
                quad(w, v, pt(b, r3, y), pt(b, r3, y + depth), shade);
                if (merlons)
                    quad(pt(a, r3, y), pt(a, r3, y + depth), pt(b, r3, y + depth), pt(b, r3, y), shade);
            }
        }
        cone(x, -0.3, z, 2.08, h + 0.42, 0x493e39, 24, 1.795);
        for (let j = 0; j < 3 * h; j++) {
            const r = 2.18 - j * 0.013;
            const ledge = j % 8 === 0 ? 0.088 : 0;
            course(j / 3, r + ledge, r - 0.012 + ledge, 0.319, 20, (j % 2) * 0.5);
        }
        for (let j = 0; j < 12; j++) {
            const a = (j * Math.PI) / 6;
            const radial = (r, y) => [
                x + r * Math.sin(a),
                y,
                z + r * Math.cos(a),
            ];
            beam(radial(1.72, h - 0.88), radial(2.27, h + 0.08), 0.256, choose(rock));
            if (j % 2 === 1) {
                const slit = (offset, y) => [
                    x + 1.99 * Math.sin(a) + offset * Math.cos(a),
                    y,
                    z + 1.99 * Math.cos(a) - offset * Math.sin(a),
                ];
                quad(slit(-0.144, h - 2.61), slit(0.144, h - 2.61), slit(0.144, h - 1.4), slit(-0.144, h - 1.4), 0x211e22);
                for (const level of [h - 2.61, h - 1.4])
                    beam(slit(-0.26, level), slit(0.26, level), 0.125, 0xc5b59a);
            }
        }
        course(h, 2.19, 2.38, 0.35, 24, 0);
        course(h + 0.36, 2.39, 2.36, 0.28, 24, 0.5);
        course(h + 0.65, 2.34, 2.3, 0.68, 24, 0, true);
        cone(x, h + 0.56, z, 2.1, 0.11, 0x675249, 24, 2.1);
        if (x === -21) {
            cone(x, h + 0.62, z, 1.49, 2.01, linen, 16, 1.43);
            for (let j = 0; j < 16; j++) {
                const a = (Math.PI * j) / 8;
                box(x + Math.sin(a) * 1.45, h + 0.67, z + Math.cos(a) * 1.45, 0.135, 2.03, 0.135, wood);
                const r = 2.08 * (1 - j / 17) ** 1.26;
                cone(x, h + 2.55 + 0.24 * j, z, r, 0.31, choose([0x224852, 0x295962, 0x305d62]), 16, Math.max(0.026, r - 0.206));
            }
            box(x, h + 6.39, z, 0.096, 1.98, 0.096, wood);
            tri([x, h + 8.36, z], [x + 2.18, h + 7.98, z], [x, h + 7.47, z], red);
        }
    }
    // A covered weighing station at the far end.
    for (const i of [-1, 1])
        for (const j of [-1, 1])
            box(-16 + i * 1.86, 0.11, -35 + j * 0.86, 0.2, 3, 0.2, wood);
    for (const k of [-1, 1])
        for (let j = 0; j < 7; j++) {
            const z = -35 + k * 0.209 * j;
            beam([-18.37, 4.24 - j * 0.174, z], [-13.63, 4.24 - j * 0.174, z], 0.15, j % 2 ? patina : 0x286364, 0.253);
        }
    for (let j = 0; j < 14; j++)
        box(-17.5 + j * 0.23, 0.15, -35.55, 0.225, 1.22, 0.16, oak);
    box(-16, 1.33, -35.52, 3.74, 0.17, 0.71, dark);
    for (const x of [-17, -15])
        cone(x, 1.48, -35.53, 0.24, 0.25, brass, 12, 0.19);
    // Gravel bars with broken rims and ochre rushes on the sheltered banks.
    for (let i = 0; i < 210; i++) {
        const x = rand() * 108 - 54;
        if (Math.abs(x + 16) < 2.25)
            continue;
        const z = -24 - 5 * Math.sin(x * 0.12) + (i % 2 ? -1 : 1) * (6.35 + rand() * 1.91);
        const y = height(x, z);
        if (y < -1 || y > -0.08)
            continue;
        for (let j = 0; j < 6; j++) {
            const u = x + rand() * 1.45 - 0.72, v = z + rand() * 0.84 - 0.42;
            const r = (0.3 + rand() * 0.52) / (1 + j * 0.63), tone = choose([0x77695d, 0x61605a, 0x706f6c, 0x988b7d]);
            const h = height(u, v) - 0.07;
            const rim = [], lip = [];
            for (let k = 0; k < 7; k++) {
                const a = k * 0.8976 + 0.32 * j, dx = r * Math.sin(a) * (0.91 + rand() * 0.55), dz = r * Math.cos(a) * (0.64 + rand() * 0.27);
                rim.push([u + dx, h - r * 0.35, v + dz]);
                lip.push([
                    u + dx * 0.69 + r * 0.16,
                    h + r * (0.38 + rand() * 0.22),
                    v + dz * 0.74,
                ]);
            }
            for (let k = 0; k < 7; k++) {
                const n = (k + 1) % 7;
                quad(rim[k], rim[n], lip[n], lip[k], tone);
                tri(lip[k], lip[n], [u, h + r * 0.64, v], tone + 0x181a12);
            }
        }
        if (i % 3 === 0)
            continue;
        for (let j = 0; j < 42; j++) {
            const a = j * 2.4, u = x + rand() * 1.6 - 0.8, v = z + rand() * 0.8 - 0.4, h = height(u, v) - 0.11;
            const dx = Math.cos(a), dz = Math.sin(a), size = 0.46 + rand() * 0.67;
            const tip = [u + dx * 0.24, h + size, v + dz * 0.24];
            const mid = [u + dx * 0.07, h + size * 0.62, v + dz * 0.07];
            const c = choose([0x797527, 0x949037, 0xafa24b, 0x879239]);
            const left = [mid[0] - dz * 0.037, mid[1], mid[2] + dx * 0.037];
            const right = [mid[0] + dz * 0.037, mid[1], mid[2] - dx * 0.037];
            quad([u - dz * 0.03, h, v + dx * 0.03], [u + dz * 0.03, h, v - dx * 0.03], right, left, c);
            tri(left, right, tip, c + 0x23221b);
            if (j % 9 === 0)
                beam(tip, [tip[0] + dx * 0.04, tip[1] + 0.22, tip[2] + dz * 0.04], 0.058, 0x75411e);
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
        const lift = deck(z) + Math.sin(t * 2 + w.id) * 0.008 - Math.abs(stride) * 0.05;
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
        if (w.payment) {
            const pouch = at(0.18, 0.75, 0.19);
            cone(...pouch, 0.124, 0.16, oak, 8, 0.11);
            cone(pouch[0], pouch[1] + 0.16, pouch[2], 0.14, 0.086, 0xffcc60, 8, 0.048);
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
            cone(p.x, deck(p.z) + 0.065, p.z, 0.167, 0.035, dark, 8);
            cone(p.x, deck(p.z) + 0.104, p.z, 0.127, 0.04, 0x1fff4aa, 8);
        }
    }
    if (plans.length)
        for (let x = -21; x <= 21; x += 6)
            for (let z = -9; z <= 21; z += 6) {
                box(x, 0.065, z, 0.67, 0.035, 0.055, linen);
                box(x, 0.065, z, 0.055, 0.035, 0.67, linen);
            }
    // Banking swallows. Tangent to the flight arc, with a bent wrist and forked tail.
    for (let i = 0; i < 5; i++) {
        const a = t * 0.29 + i * 0.19, x = 14 * Math.cos(a), z = -20 + Math.sin(a) * 6;
        const y = 5 + i * 0.49 + 0.37 * Math.sin(a * 3);
        const heading = Math.atan2(-14 * Math.sin(a), 6 * Math.cos(a));
        const c = Math.cos(heading), s = Math.sin(heading);
        const lift = 0.19 * Math.sin(t * 7 + i) * Math.max(0, Math.sin(t * 2.34 + i));
        const p = (u, v, h) => [
            x + c * u + s * v,
            y + h - u * 0.19,
            z - s * u + c * v,
        ];
        const back = p(0, 0.04, 0.064), chest = p(0, 0.06, -0.042), nose = p(0, 0.245, 0.02), tail = p(0, -0.19, 0);
        for (const k of [-1, 1]) {
            const shoulder = p(k * 0.064, 0.084, 0), elbow = p(k * 0.24, 0.096, lift * 0.57), tip = p(k * 0.52, -0.103, lift - 0.04), wrist = p(k * 0.24, -0.066, lift * 0.48);
            tri(back, shoulder, nose, 0x253947);
            tri(nose, chest, shoulder, 0xc66934);
            tri(shoulder, back, tail, 0x213345);
            tri(chest, shoulder, tail, 0xe6d4ac);
            tri(p(k * 0.04, -0.106, 0), tail, p(k * 0.128, -0.389, 0.024), 0x192c41);
            quad(shoulder, elbow, wrist, tail, 0x243d54);
            tri(elbow, wrist, tip, 0x1a2d41);
        }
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
