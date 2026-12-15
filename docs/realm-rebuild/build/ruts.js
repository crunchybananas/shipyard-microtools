// Each cell remembers traffic between pairs of edges. Three bits per
// pair keep slow wear bounded and let crossings retain both sets of grooves.
const edges = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
];
const pairs = [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
];
export function roll(code, from, to, loaded) {
    const i = pairs.findIndex(([a, b]) => (a === from && b === to) || (a === to && b === from));
    if (i < 0)
        return code;
    const shift = i * 3;
    return code + (Math.min(loaded ? 2 : 1, 7 - ((code >> shift) & 7)) << shift);
}
const tile = 16;
function stamp([a, b]) {
    const [x, z] = edges[a], [u, v] = edges[b];
    return Float32Array.from({ length: tile * tile }, (_, i) => {
        const X = ((i % tile) + 0.5) / tile - 0.5, Z = (Math.floor(i / tile) + 0.5) / tile - 0.5;
        // A bend is a quarter-circle around the shared corner of two edges.
        const centre = b - a === 2
            ? Math.abs(X * z - Z * x)
            : Math.abs(Math.hypot(X - (x + u) * 0.5, Z - (z + v) * 0.5) - 0.5);
        return Math.max(0, 1 - Math.abs(centre - 0.403) / 0.117);
    });
}
export class RutMap {
    width = 48 * tile;
    height = 36 * tile;
    pixels = new Uint8Array(this.width * this.height);
    stamps = pairs.map(stamp);
    codes = new Uint32Array(48 * 36);
    sync(ruts) {
        let left = 48, right = 0, top = 36, bottom = 0;
        for (let z = -10; z <= 22; z++)
            for (let x = -22; x <= 22; x++) {
                const code = ruts[x + z * 64] ?? 0, u = x + 23, v = z + 11, index = v * 48 + u;
                if (code === this.codes[index])
                    continue;
                this.codes[index] = code;
                left = Math.min(left, u);
                right = Math.max(right, u + 1);
                top = Math.min(top, v);
                bottom = Math.max(bottom, v + 1);
                const start = (v * this.width + u) * tile;
                for (let y = 0; y < tile; y++)
                    this.pixels.fill(0, start + y * this.width, start + y * this.width + tile);
                for (const [j, mask] of this.stamps.entries()) {
                    const n = (code >> (j * 3)) & 7;
                    if (!n)
                        continue;
                    const depth = 255 * (0.44 + 0.56 * Math.sqrt(n / 7));
                    for (let i = 0; i < mask.length; i++) {
                        const at = start + Math.floor(i / tile) * this.width + (i % tile);
                        this.pixels[at] = Math.max(this.pixels[at], depth * mask[i]);
                    }
                }
            }
        if (left < right)
            return {
                x: left * tile,
                y: top * tile,
                width: (right - left) * tile,
                height: (bottom - top) * tile,
            };
    }
}
