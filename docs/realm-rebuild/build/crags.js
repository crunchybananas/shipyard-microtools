// Spines seen along the upstream bend. The long axis follows the strike of the beds.
// East, south, length, depth, exposed height, bearing in radians.
const seams = [
    [39, -46, 12, 5, 3.1, 0.66],
    [34, -43, 8, 3.3, 2.4, 0.92],
    [32.4, -41, 6, 2, 1.3, 1.1],
    [34, -49, 8, 3.4, 1.9, 0.49],
    [43, -43, 5, 3.6, 2.1, 0.28],
    [50, -9, 13, 5, 3, -0.91],
    [47, -12, 10, 4, 2, -0.69],
    [54, -14, 7, 3, 1.5, -1.1],
    // The stone ridge dips into the working ledge at the head of the quarry.
    [23.6, -15.05, 7.2, 2.18, 2.14, 0.37],
];
export function bareRock(x, z) {
    return seams.some(([u, v, w, d, , a]) => {
        const dx = x - u, dz = z - v;
        return (((dx * Math.cos(a) + dz * Math.sin(a)) / (w * 0.58)) ** 2 +
            ((dz * Math.cos(a) - dx * Math.sin(a)) / (d * 0.82)) ** 2 <
            1);
    });
}
export function crags(groundAt, tri) {
    let seed = 72;
    const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const shade = 0x788187;
    for (const [x, z, len, depth, rise, angle] of seams) {
        const co = Math.cos(angle), si = Math.sin(angle);
        function shard(u, v, w, d, h) {
            const X = x + u * co - v * si, Z = z + u * si + v * co, Y = groundAt(X, Z);
            const twist = rand() * 0.43 - 0.215;
            const point = (i, j, k) => [
                X + i * co - j * si,
                Y + k + (0.21 + twist) * i - (0.27 - twist) * j,
                Z + i * si + j * co,
            ];
            // Follow the same fractures through successive lips. Flake off the crown.
            const edges = Array.from({ length: 11 }, (_, i) => {
                const a = ((i + rand() * 0.44) * Math.PI * 2) / 11 + twist;
                const radius = 0.72 + rand() * 0.52;
                return [
                    Math.sin(a) * radius * w,
                    Math.cos(a) * radius * d,
                    rand() * 0.27,
                ];
            });
            let prev = [];
            const bands = h < 1
                ? [
                    [1.17, -1.6],
                    [0.97, 0.49],
                    [0.51, 1],
                ]
                : [
                    [1.59, -1.6],
                    [1.31, 0.12],
                    [1.13, 0.31],
                    [0.84, 0.38],
                    [0.88, 0.45],
                    [0.59, 0.81],
                    [0.29, 1],
                ];
            for (const [scale, y] of bands) {
                const ring = edges.map(([i, j, k]) => point(i * scale + (y - 0.5) * w * 0.23, j * scale + (rand() - 0.5) * 0.22 * d, h * (y + (k - 0.14) * 1.58 * Math.min(1, Math.abs(y)))));
                if (!prev.length)
                    for (const p of ring)
                        p[1] = Math.min(p[1], groundAt(p[0], p[2]) - 0.86);
                if (prev.length)
                    ring.forEach((a, i) => {
                        const n = (i + 1) % ring.length;
                        tri(prev[i], prev[n], a, shade);
                        tri(a, prev[n], ring[n], shade);
                    });
                prev = ring;
            }
            const cap = point(w * 0.15, 0, h * 1.08);
            prev.forEach((p, i) => tri(p, prev[(i + 1) % prev.length], cap, shade));
        }
        for (let t = -0.48; t < 0.52; t += 0.095 + rand() * 0.085) {
            const taper = Math.sqrt(1 - 3.5 * t * t);
            shard(t * len, (rand() - 0.5) * depth * 0.37, len * (0.09 + rand() * 0.09), depth * (0.37 + rand() * 0.23) * taper, rise * taper * (0.49 + rand() * 0.77));
        }
        for (let j = 0; j < 27; j++) {
            const s = depth * (0.027 + 0.137 * rand() ** 2);
            shard((rand() - 0.5) * len, (0.47 + rand() * 0.49) * depth, s * 1.48, s, s * (0.47 + rand() * 0.74));
        }
    }
}
