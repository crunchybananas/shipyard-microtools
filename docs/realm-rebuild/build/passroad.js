// Survey through the north-bank saddle, starting behind the customs house.
// Knots are four metres apart. The centre line and grade share the same x.
const survey = [
    [-38.8, 0.18],
    [-38.9, 0.18],
    [-37.2, 0.18],
    [-36.2, 0.69],
    [-36.87, 1.28],
    [-38.64, 1.62],
    [-40.7, 1.86],
    [-41.36, 1.91],
    [-40.72, 1.56],
    [-39.21, 1.39],
    [-37.6, 1.73],
    [-35.39, 2.09],
    [-33.35, 2.21],
    [-32.39, 2.28],
    [-31.55, 2.02],
    [-31.7, 1.84],
    [-34.05, 1.92],
    [-36.55, 2.25],
    [-38.84, 2.57],
    [-40.36, 2.66],
    [-41.74, 2.57],
    [-40.95, 2.16],
    [-39.05, 1.78],
    [-37.93, 1.22],
    [-37.38, 1.03],
    [-36.64, 1.48],
    [-34.4, 2.04],
    [-32.5, 2.71],
    [-32.2, 3.32],
];
export const passStart = -16, passEnd = passStart + 4 * (survey.length - 1);
export function passAt(x, k = 0) {
    const q = Math.min(survey.length - 1, Math.max(0, (x - passStart) / 4)), i = Math.floor(q), t = q - i;
    const b = survey[i][k], a = survey[i - 1]?.[k] ?? b, c = survey[i + 1]?.[k] ?? b, d = survey[i + 2]?.[k] ?? c;
    return (b +
        0.5 *
            t *
            (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))));
}
export function passDistance(x, z) {
    if (x < passStart - 5 || x > passEnd + 5 || z > -25 || z < -47)
        return Infinity;
    return Math.hypot(Math.max(passStart - x, 0, x - passEnd), z - passAt(x));
}
export const depot = { x: 94.85, z: -32.46, y: 2.65, door: 91.6 };
export function grade(x, z, natural) {
    if (x > 87 && x < 103 && z > -41 && z < -24) {
        // Cut a shelf beneath the receiving hall, leaving a natural rise at its rear.
        const t = Math.max(0, Math.min(1, (Math.max(Math.abs(x - depot.x) - 4, Math.abs(z - depot.z) - 4) -
            0.15) /
            3.22));
        const base = Math.min(3.47, Math.max(0.7, passAt(x, 1))) - 0.087;
        natural = base + (natural - base) * t * t * (3 - 2 * t);
    }
    const distance = passDistance(x, z);
    if (distance > 4.7)
        return natural;
    const bed = passAt(x, 1) - 0.026 * Math.min(2, distance);
    const shoulder = x < 0 || x > 60 || z < passAt(x) ? 1.82 : 1.45;
    const t = Math.min(1, Math.max(0, (distance - shoulder) / (4.7 - shoulder)));
    return bed + (natural - bed) * t * t * (3 - 2 * t);
}
