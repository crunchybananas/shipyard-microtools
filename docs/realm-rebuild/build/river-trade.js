// The rye trader comes from upstream before the first freeze. The hull is
// always upstream of the toll bridge, including during the turn to leave.
export const docksAt = 1600;
export const lastTrade = 4800;
export const turnTicks = 92;
export const passageTicks = 628;
export const wharf = { x: -21.8, z: -24.06 };
const ease = (n) => Math.max(0, Math.min(1, n));
const soft = (n) => ease(n) ** 2 * (3 - 2 * ease(n));
export function traderPose(t) {
    const arriving = t < docksAt;
    const depart = t - lastTrade;
    const turn = soft(depart / turnTicks);
    const progress = ease((arriving ? docksAt - t : depart - turnTicks) / passageTicks);
    const speed = ease(progress * 5);
    // Travel at constant speed except for the final approach to the berth.
    const distance = (progress < 0.2 ? 2.5 * progress * progress : progress - 0.1) * 82;
    const x = wharf.x - distance;
    const width = -24 - 5 * Math.sin(0.12 * x);
    const berth = wharf.z + 24 + 5 * Math.sin(0.12 * wharf.x);
    const bend = soft(1 - distance / 10);
    const z = width + berth * bend;
    const slope = -0.6 * Math.cos(0.12 * x) +
        berth * 0.6 * ease(distance / 10) * ease(1 - distance / 10);
    const angle = Math.atan(slope) + (1 - turn) * Math.PI;
    // Fade behind the upstream headland, far outside the playable plots.
    return { x, z, angle, speed, scale: soft((x + 94) / 9) };
}
// Cargo is sold in lots of five porter loads. The quay has one crane.
// The hoist is facing the water while lowering its empty hook and returns
// on the same arc after each lift. All interpolations are visual only.
export const liftTicks = 120;
export const quay = { x: -16, z: -30 };
export const winch = { x: -19.84, z: -28.57 };
export function derrickPose(progress, lot) {
    const swivel = soft((progress - 0.28) / 0.36);
    const loaded = progress >= 0.08 && progress < 0.83;
    const onboard = progress < 0.08;
    const reach = 0.925 + 0.52 * lot;
    const boatAngle = Math.atan(-0.6 * Math.cos(0.12 * wharf.x));
    const dx = wharf.x + Math.cos(boatAngle) * reach - winch.x;
    const dz = wharf.z + Math.sin(boatAngle) * reach - winch.z;
    const distance = Math.hypot(dx, dz);
    const start = Math.atan2(dz, dx);
    const finish = Math.atan2(-1.125, 1.28 - 0.68 * lot);
    const angle = start + (finish - start) * swivel;
    const run = distance + swivel * (Math.hypot(1.125, 1.28 - 0.68 * lot) - distance);
    const x = winch.x + Math.cos(angle) * run, z = winch.z + Math.sin(angle) * run;
    const high = 3.12;
    const y = onboard
        ? high - (high - 0.11) * soft(progress / 0.08)
        : progress < 0.64
            ? 0.11 + (high - 0.11) * soft((progress - 0.08) / 0.2)
            : progress < 0.83
                ? high - (high - 0.54) * soft((progress - 0.64) / 0.19)
                : 0.54 + (high - 0.54) * soft((progress - 0.83) / 0.17);
    return { x, z, y, angle, run, loaded, onboard, swivel };
}
