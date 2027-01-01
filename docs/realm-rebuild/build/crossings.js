// One fifth of a metre per fixed tick. Job positions and completed
// lengths use the same integer scale as worker movement.
export const spanLength = 170;
export const bridgeFee = 12, bridgeStone = 2;
export const banks = [
    {
        x: 2,
        center: 0,
        name: "Alderbank",
        benefit: "Crofts deliver 3 extra grain",
        trade: "farm",
    },
    {
        x: 16,
        center: 18,
        name: "Eastmere",
        benefit: "Local sales earn 3 extra crowns",
        trade: "market",
    },
];
export function plots(b) {
    return [-48, -54].flatMap((z) => [b.center, b.center - 6, b.center + 6].map((x) => ({ x, z })));
}
export function bankAt(p) {
    return p.z <= -45 && p.z >= -57
        ? banks.find((b) => Math.abs(p.x - b.center) <= 9)
        : undefined;
}
export function openBank(s, b) {
    return !!s.crossings?.some((c) => c.x === b.x && c.work === spanLength);
}
export function northernLand(s, p) {
    return (p.z <= -45 &&
        p.z >= -57 &&
        banks.some((b) => Math.abs(p.x - b.center) <= 9 && openBank(s, b)));
}
export function insidePlots(s, p) {
    return (Math.abs(p.x) <= 18 && p.z >= -6 && p.z <= 18) || northernLand(s, p);
}
export function meadowCell(x, z) {
    return z >= -10 && z <= 22 && Math.abs(x) <= 22;
}
// With both bridges, the border path is shared. Neither side grants
// access to land on the other side before its own bridge is finished.
export function northCell(s, x, z, k = 1) {
    if (z >= -10 * k || z < -58 * k || !s.crossings)
        return false;
    for (const c of s.crossings) {
        if (c.work !== spanLength)
            continue;
        if (z > -44 * k) {
            if (x === c.x * k)
                return true;
        }
        else if (Math.abs(x - (c.x === 2 ? 0 : 18) * k) <= 10 * k)
            return true;
    }
    return false;
}
export function roadCell(s, x, z) {
    return meadowCell(x, z) || northCell(s, x, z);
}
