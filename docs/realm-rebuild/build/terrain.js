import { grade, passAt, passDistance } from "./passroad.js";
import { crags } from "./crags.js";
const smooth = (n) => {
    const f = Math.min(1, Math.max(0, n));
    return f * f * (3 - 2 * f);
};
// Both shelves open onto a path at the edge of the meadow. Leave room for
// scaffolding and the crane's full sweep, including the four corner samples.
export function shelfDistance(x, z) {
    return Math.min(Math.max(Math.abs(x + 24), Math.abs(z - 6)), Math.max(Math.abs(x - 12), Math.abs(z + 12)));
}
const lowlands = (x, z) => {
    // Preserve the surveyed meadow and river width, with a short, shallow
    // bank where the south bridge abutment meets the town.
    const edge = Math.max(Math.abs(x) - 22, Math.abs(z - 6) - 16, 0);
    if (!edge)
        return 0;
    const bank = Math.abs(z + 24 + 5 * Math.sin(x * 0.12)) - 8;
    const fade = Math.min(1, edge * 0.3);
    if (bank <= 0)
        return bank * 0.65 * fade;
    const distance = Math.min(bank * 1.21, edge);
    const folds = 0.53 * Math.sin(x * 0.158 + z * 0.119) +
        0.42 * Math.cos(z * 0.207 - x * 0.063) +
        0.25 * Math.sin(x * 0.29 + z * 0.351);
    const talus = Math.abs(Math.cos(0.467 * x - 0.174 * z + 0.83 * Math.sin(z * 0.29)));
    const relief = 0.335 + folds * 0.19 + talus * 0.094;
    const shoulder = smooth((distance - 4) / 18);
    const terrace = shoulder *
        (0.58 * Math.sin(distance * 0.93 + folds * 3.6) +
            0.39 * Math.sin(z * 0.61 - x * 0.74));
    const raw = fade * Math.max(0, distance * relief + terrace);
    const apron = smooth(Math.min((14 - Math.abs(x + 16)) / 6, (15 - Math.abs(z + 34)) / 7));
    const shelf = shelfDistance(x, z);
    if (shelf < 7) {
        // A low, broken bed of stone behind the crane continues towards the
        // upright outcrop. The opposite edge feathers into the wooded slope.
        const bed = smooth((x - 5) / 5) *
            smooth((19 - x) / 2.4) *
            smooth((-z - 15) / 1.8) *
            smooth((z + 19) / 1.6);
        return (raw * smooth((shelf - 3) / 3.8) +
            bed * (1.34 + 0.37 * Math.sin(2.42 * x) + 0.21 * Math.cos(1.13 * x)));
    }
    return raw * (1 - apron) + Math.min(raw, 0.18) * apron;
};
// Broken summit ridgelines, in world coordinates. The saddles behind the
// crossing and downriver deliberately carry the eye past the lower hills.
const divides = [
    [
        [-158, -122, 21],
        [-121, -144, 52],
        [-97, -142, 42],
        [-74, -148, 68],
        [-52, -131, 45],
        [-25, -142, 54],
        [5, -137, 24],
        [34, -126, 43],
        [47, -133, 59],
        [82, -141, 31],
        [146, -127, 39],
    ],
    [
        [-148, -107, 34],
        [-109, -97, 24],
        [-92, -87, 35],
        [-65, -91, 18],
        [-43, -107, 39],
        [-27, -96, 22],
        [-13, -79, 11],
        [18, -101, 21],
        [38, -97, 37],
        [58, -87, 18],
        [99, -86, 34],
    ],
    [
        [-173, -156, 39],
        [-144, -102, 51],
        [-156, -65, 24],
        [-149, -29, 47],
        [-133, -12, 30],
        [-146, 15, 34],
        [-125, 46, 53],
        [-124, 73, 25],
        [-147, 100, 38],
    ],
    [
        [-88, -108, 23],
        [-87, -68, 31],
        [-79, -52, 18],
        [-62, -40, 9],
    ],
    [
        [-65, -6, 11],
        [-79, 29, 28],
        [-96, 46, 19],
        [-83, 83, 33],
        [-47, 80, 15],
        [-35, 63, 13],
    ],
    [
        [-162, 142, 37],
        [-89, 130, 34],
        [-57, 121, 50],
        [-48, 131, 42],
        [-36, 129, 53],
        [2, 122, 31],
        [35, 139, 22],
        [66, 115, 43],
        [94, 127, 56],
        [142, 116, 30],
    ],
    [
        [-17, 83, 21],
        [8, 75, 17],
        [19, 91, 29],
        [58, 84, 18],
        [87, 59, 28],
        [85, 31, 15],
        [74, 16, 18],
        [72, -4, 8],
    ],
    [
        [135, 148, 31],
        [131, 84, 37],
        [111, 63, 25],
        [133, 32, 44],
        [134, 0, 27],
        [147, -51, 22],
        [128, -70, 57],
        [138, -97, 25],
        [117, -129, 38],
    ],
];
const spines = divides.flatMap((points) => points.slice(1).map(([x1, z1, h1], i) => {
    const [x, z, h] = points[i], dx = x1 - x, dz = z1 - z;
    return { x, z, h, dx, dz, dh: h1 - h, k: 1 / (dx * dx + dz * dz) };
}));
function lattice(x, z) {
    let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
function noise(x, z) {
    const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j);
    return ((1 - v) * ((1 - u) * lattice(i, j) + u * lattice(i + 1, j)) +
        v * ((1 - u) * lattice(i, j + 1) + u * lattice(i + 1, j + 1)));
}
function highlands(x, z) {
    const long = noise(x * 0.051, z * 0.051), cross = noise(z * 0.063 + 17, x * 0.063);
    const a = x + long * 7.4 + noise(z * 0.131, x * 0.131) * 2.4, b = z + cross * 6.3 + noise(x * 0.174, z * 0.174) * 1.92;
    let summit = 0;
    for (const p of spines) {
        const u = a - p.x, v = b - p.z;
        if (Math.abs(u) > 118 || Math.abs(v) > 118)
            continue;
        const f = Math.min(1, Math.max(0, (p.dx * u + p.dz * v) * p.k));
        const dx = u - p.dx * f, dz = v - p.dz * f;
        summit = Math.max(summit, p.h + f * p.dh - Math.sqrt(dx * dx + dz * dz) * 0.99);
    }
    const rib = 1 - Math.abs(noise(a * 0.107, b * 0.107));
    const scree = noise(z * 0.301, x * 0.301) + 0.54 * noise(x * 0.551, z * 0.551);
    const alpine = smooth((summit - 3) / 25);
    const foothill = 6 + long * 4.8 + cross * 2.5 + rib * 3.6;
    return Math.max(0.7, Math.max(foothill, summit) +
        (rib - 0.68) * (3.5 + alpine * 9) +
        scree * (0.8 + alpine * 1.3));
}
// Carry the water past the receiving hall and into the mountain cut.
export const riverReach = 144;
function valley(x, z) {
    const extent = Math.max(Math.abs(x), Math.abs(z));
    if (extent <= 43)
        return grade(x, z, lowlands(x, z));
    const blend = smooth((extent - 43) / 26);
    const hill = highlands(x, z);
    const gorge = Math.abs(z + 24 + 5 * Math.sin(x * 0.12)) -
        8 +
        smooth((Math.abs(x) - 94) / 40) * 8 +
        smooth((Math.abs(x) - 126) / 34) * 64;
    const outer = gorge <= 0
        ? gorge * 0.65
        : Math.min(hill, gorge * (0.66 + smooth((extent - 58) / 30) * 0.28));
    return grade(x, z, (1 - blend) * lowlands(x, z) + blend * outer);
}
const landing = (x) => (x < 9 ? -35 : -38);
function arch(x, z) {
    const t = (-10 - z) / (-10 - landing(x));
    return (x < 9 ? 1.42 : 1.51) * t + 1.45 * Math.sin(t * Math.PI);
}
// Feet, planks and the approach path use the same profile. On the far
// bank sample the actual triangles, including the camber of the pass.
export function crossingFloor(x, z) {
    if (z >= -10 || z <= -44 || Math.abs(x - (x < 9 ? 2 : 16)) > 2)
        return 0;
    return z >= landing(x) ? arch(x, z) : groundAt(x, z);
}
// The back two rows of lots share the same grade as the original wards.
// Keep the northern tree line and the toe of the slope on that boundary.
export const terraceNorth = -70;
export function height(x, z) {
    let y = valley(x, z);
    // A level river terrace for the two wards. Rise into the north woods
    // around a scalloped rim and grade down from the existing cart track.
    if (x > -24 && x < 42 && z > terraceNorth - 14 && z < -35) {
        const back = Math.max(0, terraceNorth - z);
        const side = Math.max(0, Math.abs(x - 9) - 19);
        const rim = 11 + 1.7 * Math.sin(x * 0.37 + z * 0.17) + Math.cos(z * 0.71);
        const lip = passAt(x) - 1.05;
        if (z <= lip) {
            // On the shorter east descent begin the grade in the road shoulder.
            // Keep the two triangle samples under the cart wheels unchanged.
            const east = smooth((3.5 - Math.abs(x - 16)) / 2);
            // A wooded ledge wraps around the western bluff and trails off into
            // the saddle. A shallower one carries the stand of firs to the east.
            const rise = smooth(Math.hypot(side, back) / rim);
            const bench = 0.88 * smooth((11 - x) / 6) + 0.59 * smooth((x - 18) / 10);
            const ledge = rise * bench * smooth((-58 - z) / 6);
            const cut = (1 - rise) * (1 + ledge) * smooth((lip - z) / 0.22);
            const bank = Math.max(0, (z + 44) / (lip + 44 + 0.75 * east));
            y = y * (1 - cut) + cut * (passAt(x, 1) - 0.026) * bank;
        }
    }
    // Excavate only the dry approaches. Preserve the channel and its
    // submerged banks, and blend back into the hillside beyond each rail.
    const edge = Math.abs(x - (x < 9 ? 2 : 16));
    if (edge < 4 && z < -10 && z > landing(x) - 1 && y >= 0) {
        const d = z - landing(x);
        const end = arch(x, landing(x));
        const apron = Math.min(y, arch(x, z) - Math.min(0.21, (-z - 10) * 0.14));
        const bed = d < 0 ? y : apron;
        const surface = end + (bed - end) * smooth(Math.abs(d));
        y += (surface - y) * (1 - smooth((edge - 2) / 2));
    }
    return y;
}
// A single continuous lattice. Widen the spacing only outside the playable
// valley, so the banks, bridges and foreground roots still share 1m samples.
const positive = Array.from({ length: 119 }, (_, i) => i <= 60 ? i : i <= 96 ? 60 + (i - 60) * 2 : 132 + (i - 96) * 4);
export const axis = [
    ...positive
        .slice(1)
        .reverse()
        .map((n) => -n),
    ...positive,
];
const width = axis.length;
const elevations = Float64Array.from({ length: width * width }, (_, i) => height(axis[i % width], axis[Math.floor(i / width)]));
const elevation = (i, j) => elevations[j * width + i];
function cell(x) {
    const v = Math.abs(x);
    return Math.max(0, Math.min(width - 2, Math.floor((width - 1) / 2 +
        Math.sign(x) *
            (v <= 60 ? v : v <= 132 ? 60 + (v - 60) / 2 : 96 + (v - 132) / 4))));
}
function sample(x, z, value) {
    const i = cell(x), j = cell(z), u = (x - axis[i]) / (axis[i + 1] - axis[i]), v = (z - axis[j]) / (axis[j + 1] - axis[j]);
    return (value(i, j) * (1 - Math.max(u, v)) +
        value(i + 1, j + 1) * Math.min(u, v) +
        (v > u ? (v - u) * value(i, j + 1) : (u - v) * value(i + 1, j)));
}
export function groundAt(x, z) {
    return sample(x, z, elevation);
}
// Alpine tree scatter depends on the original height. Sampling that field
// only along the new terrace keeps distant stands and their seeds stable.
const uncut = (i, j) => valley(axis[i], axis[j]);
export function alpineHeight(x, z) {
    return x > -25 && x < 43 && z > terraceNorth - 16 && z < -35
        ? sample(x, z, uncut)
        : groundAt(x, z);
}
export function terrainMesh() {
    const vertices = new Float32Array(width * width * 9);
    const indices = new Uint16Array((width - 1) * (width - 1) * 6);
    let p = 0;
    for (let j = 0; j < width; j++)
        for (let i = 0; i < width; i++) {
            const left = Math.max(0, i - 1), right = Math.min(width - 1, i + 1), back = Math.max(0, j - 1), front = Math.min(width - 1, j + 1);
            const u = (elevation(left, j) - elevation(right, j)) / (axis[right] - axis[left]);
            const v = (elevation(i, back) - elevation(i, front)) / (axis[front] - axis[back]);
            const norm = 1 / Math.hypot(u, 1, v), q = j * width + i;
            vertices.set([
                axis[i],
                elevation(i, j),
                axis[j],
                u * norm,
                norm,
                v * norm,
                143 / 255,
                165 / 255,
                68 / 255,
            ], q * 9);
            if (i + 1 < width && j + 1 < width) {
                indices.set([q, q + width, q + width + 1, q, q + width + 1, q + 1], p);
                p += 6;
            }
        }
    return { vertices, indices };
}
// Cache the highest rock touching each half-metre cell. Expand by half
// a sample step so even a narrow tip cannot fall between orbit samples.
const ledges = new Float32Array(112 * 128).fill(-Infinity);
function ledgeIndex(x, z) {
    const u = Math.floor((x - 16) * 2), v = Math.floor((z + 60) * 2);
    return u >= 0 && u < 112 && v >= 0 && v < 128 ? v * 112 + u : -1;
}
crags(groundAt, (a, b, c) => {
    const top = Math.max(a[1], b[1], c[1]);
    const right = Math.max(a[0], b[0], c[0]) + 0.25;
    const front = Math.max(a[2], b[2], c[2]) + 0.25;
    for (let x = Math.floor((Math.min(a[0], b[0], c[0]) - 0.25) * 2) / 2; x <= right; x += 0.5)
        for (let z = Math.floor((Math.min(a[2], b[2], c[2]) - 0.25) * 2) / 2; z <= front; z += 0.5) {
            const k = ledgeIndex(x, z);
            if (k >= 0)
                ledges[k] = Math.max(top, ledges[k]);
        }
});
export function skyline(x, z) {
    const floor = groundAt(x, z);
    if (z < -69.84 && z > -78.5) {
        // A smooth camera envelope for the two outcrops behind the north path.
        const margin = Math.min(Math.abs(x + 6), Math.abs(x - 24));
        const rim = 6.84 * smooth((5.94 - margin) / 2.34) * smooth((-69.84 - z) / 4.05);
        return Math.max(floor, rim);
    }
    if (x < 16 || z > 4)
        return floor;
    return Math.max(floor, ledges[ledgeIndex(x, z)] ?? -Infinity);
}
// Maintain a clear ray to the same target when the camera climbs. Check
// the crest between the target and eye too, not just the ground at the eye.
export function orbitPitch(x, z, yaw, pitch, dist, level) {
    const u = Math.sin(yaw), v = Math.cos(yaw);
    let angle = Math.max(pitch, 0.16 + 0.62 * smooth((dist - 33) / 89));
    const reach = dist * Math.cos(angle), anticipation = 8 +
        4 * smooth((x - 19) / 11) * smooth((-z - 7) / 17) +
        6 * smooth((-z - 38) / 6);
    for (let r = 0.5; r < reach + anticipation; r += 0.5) {
        const clearance = Math.min(r * 0.55, 0.8 + 0.094 * r);
        const a = x + r * u, b = z + r * v;
        let top = skyline(a, b);
        // A diagonal orbit out of the new terrace can skim the corner of a
        // high cliff cell between samples. Cover the full half-metre step.
        if (a >= 16.25 && a < 71.75 && b >= -59.75 && b < -36) {
            const k = ledgeIndex(a - 0.25, b - 0.25);
            top = Math.max(top, ledges[k], ledges[k + 1], ledges[k + 112], ledges[k + 113]);
        }
        top += clearance;
        if (top > level) {
            const weight = smooth((reach + anticipation - r) / (anticipation - 0.5));
            angle = Math.max(angle, Math.atan2(top - level, r) * weight);
        }
    }
    return angle;
}
// Shared by the planks, courier feet and navigation markers. The two aprons
// meet the graded banks at z=-10 and z=-32.
export function deck(z) {
    if (z >= -10)
        return 0;
    if (z <= -32)
        return 0.18;
    const t = (-10 - z) / 22;
    return 0.18 * t + 1.18 * Math.sin(t * Math.PI);
}
export function footHeight(x, z) {
    return x < -11 ? deck(z) : crossingFloor(x, z);
}
// These ribbons follow the same center line as the sampled terrain. Each
// side extends past the wet bank to cover interpolation between samples.
export const waterLevel = -0.55;
function bank(x, sign) {
    return [x, waterLevel, -24 - 5 * Math.sin(x * 0.12) + sign * 10];
}
export const channel = Array.from({ length: riverReach / 2 }, (_, i) => {
    const x = -riverReach + 4 * i;
    return [bank(x, -1), bank(x, 1), bank(x + 4, 1), bank(x + 4, -1)];
});
// Bound reflection work by the visible part of the channel. A patch that
// straddles the near plane gets the full buffer to avoid perspective seams.
export function riverWindow(view, aspect, near) {
    const { eye, R, U, F } = view;
    let left = 1, bottom = 1, right = 0, top = 0;
    for (const patch of channel) {
        let a = 1, b = 1, c = 0, d = 0, min = Infinity, max = -Infinity;
        for (const p of patch) {
            const x = p[0] - eye[0], y = p[1] - eye[1], z = p[2] - eye[2];
            const depth = x * F[0] + y * F[1] + z * F[2];
            const k = 1.05 / Math.max(0.001, depth);
            const u = 0.5 + (k * (x * R[0] + y * R[1] + z * R[2])) / aspect;
            const v = 0.5 + k * (x * U[0] + y * U[1] + z * U[2]);
            min = Math.min(min, depth);
            max = Math.max(max, depth);
            a = Math.min(a, u);
            b = Math.min(b, v);
            c = Math.max(c, u);
            d = Math.max(d, v);
        }
        if (max < near || c <= 0 || d <= 0 || a >= 1 || b >= 1)
            continue;
        if (min <= near)
            return [0, 0, 1, 1];
        left = Math.min(left, a);
        bottom = Math.min(bottom, b);
        right = Math.max(right, c);
        top = Math.max(top, d);
    }
    if (right <= left || top <= bottom)
        return;
    // Include tap offsets from both noise fields and the linear filter.
    return [
        Math.max(0, left - 0.016),
        Math.max(0, bottom - 0.04),
        Math.min(1, right + 0.016),
        Math.min(1, top + 0.04),
    ];
}
// Follow the deck during close orbits. Ease back to the high valley view as
// the camera pulls away, including the Trade control's wide establishing view.
export function orbitLevel(x, z, dist) {
    return (1.85 -
        Math.min(0.86, Math.max(0, (9 - dist) * 0.191)) +
        focusHeight(x, z, dist));
}
export function focusHeight(x, z, dist) {
    const relief = skyline(x, z);
    const terrace = 1 - smooth((-z - 38) / 6) * (1 - smooth((Math.abs(x - 9) - 19) / 6));
    const wide = Math.max(relief, Math.min(3, (-z - 14) * 0.25) * terrace);
    const road = (1 - smooth((dist - 10) / 11)) *
        (1 - smooth((passDistance(x, z) - 1.2) / 3));
    const lane = x < 9 ? 2 : 16;
    const crossing = (1 - smooth((dist - 9) / 20)) *
        (1 - smooth((Math.abs(x - lane) - 1) / 2)) *
        smooth((-z - 9) / 2);
    if (crossing > 0) {
        const floor = crossingFloor(lane, z);
        const view = relief * road + wide * (1 - road);
        return view + (Math.max(relief, floor) - view) * crossing;
    }
    const near = (1 - smooth((dist - 9) / 20)) *
        (1 - smooth((Math.abs(x + 16) - 2) / 4)) *
        smooth((-z - 9) / 2);
    return (relief * road +
        (1 - road) * (wide * (1 - near) + Math.max(relief, deck(z)) * near));
}
