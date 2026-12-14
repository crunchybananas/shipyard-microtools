export const height = (x, z) => {
    const edge = Math.max(Math.abs(x) - 22, Math.abs(z - 6) - 16, 0);
    const river = Math.abs(z + 24 + 5 * Math.sin(x * 0.12));
    const raw = Math.min(1, edge * 0.3) *
        (river < 8
            ? (river - 8) * 0.65
            : Math.min((river - 8) * 0.42, edge * 0.32) *
                (1.1 + 0.5 * Math.sin(x * 0.31 + z * 0.2) + 0.45 * Math.cos(z * 0.41)));
    // Grade the approach to the two towers, fading into the natural banks.
    const apron = Math.max(0, Math.min(1, (12 - Math.abs(x + 16)) / 4, (13 - Math.abs(z + 34)) / 5));
    return raw > 0 ? raw * (1 - apron) + Math.min(raw, 0.18) * apron : raw;
};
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
