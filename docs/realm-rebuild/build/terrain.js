const smooth = (n) => {
    const f = Math.min(1, Math.max(0, n));
    return f * f * (3 - 2 * f);
};
export const height = (x, z) => {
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
    return raw * (1 - apron) + Math.min(raw, 0.18) * apron;
};
// Barycentric height on the exact pair of triangles used by the renderer.
export function groundAt(x, z) {
    const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b;
    return (height(a, b) * (1 - Math.max(u, v)) +
        height(a + 1, b + 1) * Math.min(u, v) +
        (v > u ? (v - u) * height(a, b + 1) : (u - v) * height(a + 1, b)));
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
