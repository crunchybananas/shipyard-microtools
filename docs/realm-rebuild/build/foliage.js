// Two grey-scale masks, painted once at startup. Their colour comes from
// the branch and the tree instance, including the warm/cool valley tints.
export function foliageAtlas() {
    const sheet = document.createElement("canvas");
    sheet.width = 1024;
    sheet.height = 512;
    const g = sheet.getContext("2d");
    let seed = 9845;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const tone = (v) => "rgb(" + [v, v, v].join(",") + ")";
    const { sin, cos, PI } = Math;
    function twig(x, y, a, b, w, light) {
        g.lineWidth = w;
        g.strokeStyle = tone(light);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(a, b);
        g.stroke();
    }
    g.save();
    g.beginPath();
    g.rect(4, 3, 504, 509);
    g.clip();
    // Spruce. A curved stem with opposing laterals, each bearing its
    // own rows of pointed needles. The bright tips catch the sun.
    function brush(x, y, a, l, v) {
        const dx = sin(a), dy = -cos(a);
        twig(x, y, x + dx * l, y + dy * l, 5, v * 0.61);
        for (let j = 0; j < 32; j++) {
            const t = j / 32, r = l * (0.185 + 0.098 * rand()) * (1 - 0.45 * t);
            for (const side of [-1, 1]) {
                const q = a + side * (0.33 + 0.8 * rand()) * (1 - 0.4 * t);
                const u = x + dx * l * t, z = y + dy * l * t;
                g.fillStyle = tone(v * (0.61 + 0.24 * t + 0.4 * rand()));
                g.beginPath();
                g.moveTo(u - 3 * dy, z + 3 * dx);
                g.lineTo(u + r * sin(q), z - r * cos(q));
                g.lineTo(u + 3 * dy, z - 3 * dx);
                g.fill();
            }
        }
    }
    twig(256, 512, 260, 44, 11, 95);
    for (let j = 0; j < 16; j++) {
        const y = 494 - j * 27.4;
        for (const side of [-1, 1]) {
            const a = side * (0.88 + rand() * 0.41 - j * 0.025);
            const length = Math.min((230 - j * 6.1) * (0.73 + 0.24 * rand()), y * 0.86);
            const x = 256 + sin(j * 0.73) * 5;
            const ex = x + sin(a) * length, ey = y - cos(a) * length;
            twig(x, y, ex, ey, 6, 118);
            for (let k = 1; k <= 6; k++) {
                const t = k / 8;
                brush(x + (ex - x) * t, y + (ey - y) * t, a + (k % 2 ? 0.49 : -0.42), length * (0.48 - 0.24 * t), 146 + 36 * rand() + 23 * t);
            }
            brush(x, y, a, length, 178 + 45 * rand());
        }
    }
    brush(259, 152, 0.04, 128, 225);
    g.restore();
    g.translate(512, 0);
    function maple(x, y, r, a, light) {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.scale(r, r);
        // Three lobes and small teeth on the shoulders of a folded leaf.
        for (const d of [-1, 1]) {
            g.save();
            g.scale(d, 1);
            g.fillStyle = tone(light * (d < 0 ? 0.87 : 1));
            g.beginPath();
            g.moveTo(0, 0.49);
            for (const [u, v] of [
                [0.57, 0.58],
                [0.48, 0.32],
                [0.91, -0.13],
                [0.72, -0.18],
                [0.77, -0.51],
                [0.32, -0.33],
                [0.39, -0.7],
                [0.21, -0.62],
                [0, -1.15],
            ])
                g.lineTo(u, v);
            g.fill();
            twig(0, 0.46, 0.61, -0.21, 0.038, light * 1.15);
            g.restore();
        }
        twig(0, 0.73, 0, -0.84, 0.045, light * 1.18);
        g.restore();
    }
    twig(256, 512, 245, 101, 9, 91);
    for (let j = 0; j < 12; j++) {
        const t = j / 12, y = 480 - t * 365;
        const sign = j % 2 ? -1 : 1, a = sign * (0.85 + rand() * 0.79);
        const len = (94 + 92 * sin(PI * t)) * (0.9 + 0.17 * rand());
        const x = 256 - 11 * t;
        twig(x, y, x + len * sin(a), y - len * cos(a), 6, 90);
        for (let k = 1; k <= 6; k++) {
            const xx = x + (len * sin(a) * k) / 6, yy = y - (len * cos(a) * k) / 6;
            for (const d of [-1, 1]) {
                const turn = a + d * (0.47 + rand() * 0.98);
                const px = xx + 34 * sin(turn), py = yy - 34 * cos(turn);
                if (px < 39 || px > 473 || py < 45 || py > 471)
                    continue;
                twig(xx, yy, px, py, 3, 116);
                maple(px, py, 21 + 17 * rand(), turn, 115 + 42 * t + 85 * rand());
            }
        }
    }
    maple(244, 56, 40, 0.02, 228);
    return sheet;
}
