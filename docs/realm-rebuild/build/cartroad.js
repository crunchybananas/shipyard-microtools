import { passAt, passStart, passEnd } from "./passroad.js";
// The founding road is part of the landscape. It grants no travel discount.
// Bake two distance fields once, sharing the result between grass and soil.
export const roadWidth = 512, roadHeight = 256;
const cartway = [
    [-16, -11.5],
    [-16, -9],
    [-15.62, -6.4],
    [-14.5, -3.9],
    [-12.4, -1.95],
    [-9.4, 0.08],
    [-6.4, 1.63],
    [-3, 2.13],
    [0.35, 1.89],
    [3.3, 2.02],
    [6.6, 2.45],
    [10, 2.35],
    [14, 1.11],
    [18, 1.37],
    [21, 2.65],
    [24, 4.82],
    [28, 5.35],
];
const mill = [
    [-6, -4.58],
    [-6, -3.6],
    [-6.36, -1.64],
    [-6.15, 0.26],
    [-5.2, 1.93],
];
const west = [
    [-27, 3.3],
    [-21, 2.05],
    [-16, 1.92],
    [-12, 1.22],
    [-9.4, 0.08],
];
export const spacing = 10;
export const passScale = 4, passX = 40, passZ = -36;
export function bakeRoad(north = false) {
    const resolution = north ? passScale : spacing;
    const pixels = new Uint8Array(roadWidth * roadHeight * 4);
    function segment(a, b, branch) {
        const [x, z] = a, dx = b[0] - x, dz = b[1] - z, len = dx * dx + dz * dz;
        if (!len)
            return;
        const left = Math.max(0, Math.floor((Math.min(x, b[0]) - 1.6) * resolution + roadWidth * 0.5)), right = Math.min(roadWidth, Math.ceil((Math.max(x, b[0]) + 1.6) * resolution + roadWidth * 0.5));
        const top = Math.max(0, Math.floor((Math.min(z, b[1]) - 1.6) * resolution + roadHeight * 0.5)), bottom = Math.min(roadHeight, Math.ceil((Math.max(z, b[1]) + 1.6) * resolution + roadHeight * 0.5));
        for (let j = top; j < bottom; j++)
            for (let i = left; i < right; i++) {
                const u = (i + 0.5 - roadWidth * 0.5) / resolution - x, v = (j + 0.5 - roadHeight * 0.5) / resolution - z;
                const t = Math.max(0, Math.min(1, (u * dx + v * dz) / len));
                const rx = u - dx * t, rz = v - dz * t, d = Math.sqrt(rx * rx + rz * rz);
                const k = (j * roadWidth + i) * 4, channel = branch ? k + 3 : k;
                const n = Math.round(255 * (1 - d / 1.6));
                if (n <= pixels[channel])
                    continue;
                pixels[channel] = n;
                if (!branch) {
                    pixels[k + 1] = Math.round(127.5 + (127.5 * rx) / Math.max(0.05, d));
                    pixels[k + 2] = Math.round(127.5 + (127.5 * rz) / Math.max(0.05, d));
                }
            }
    }
    function curve(knots, branch) {
        let last = knots[0];
        for (let i = 1; i < knots.length; i++) {
            const a = knots[i - 2] ?? knots[i - 1], b = knots[i - 1], c = knots[i], d = knots[i + 1] ?? c;
            const steps = Math.ceil(3 * Math.hypot(c[0] - b[0], c[1] - b[1]));
            for (let j = 1; j <= steps; j++) {
                const t = j / steps;
                const interp = (k) => b[k] +
                    0.5 *
                        t *
                        (c[k] -
                            a[k] +
                            t *
                                (2 * a[k] -
                                    5 * b[k] +
                                    4 * c[k] -
                                    d[k] +
                                    t * (3 * (b[k] - c[k]) + d[k] - a[k])));
                const next = [interp(0), interp(1)];
                segment(last, next, branch);
                last = next;
            }
        }
    }
    if (north) {
        for (let x = passStart; x < passEnd; x += 0.25) {
            segment([x - passX, passAt(x) - passZ], [x + 0.25 - passX, passAt(x + 0.25) - passZ], false);
        }
        return pixels;
    }
    curve(cartway, false);
    curve(west, true);
    curve(mill, true);
    return pixels;
}
export function roadAtlas() {
    const size = roadWidth * roadHeight * 4;
    const combined = new Uint8Array(2 * size);
    combined.set(bakeRoad());
    combined.set(bakeRoad(true), size);
    return combined;
}
