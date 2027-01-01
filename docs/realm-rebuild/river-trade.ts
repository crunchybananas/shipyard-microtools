// The rye trader comes from upstream before the first freeze. The hull is
// always upstream of the toll bridge, including during the turn to leave.
export const docksAt = 1600;
export const lastTrade = 4800;
export const turnTicks = 92;
export const passageTicks = 628;
export const wharf = { x: -21.8, z: -24.06 };
const ease = (n: number) => Math.max(0, Math.min(1, n));
const soft = (n: number) => ease(n) ** 2 * (3 - 2 * ease(n));
export function traderPose(t: number) {
  const arriving = t < docksAt;
  const depart = t - lastTrade;
  const turn = soft(depart / turnTicks);
  const progress = ease(
    (arriving ? docksAt - t : depart - turnTicks) / passageTicks,
  );
  const speed = ease(progress * 5);
  // Travel at constant speed except for the final approach to the berth.
  const distance =
    (progress < 0.2 ? 2.5 * progress * progress : progress - 0.1) * 82;
  const x = wharf.x - distance;
  const width = -24 - 5 * Math.sin(0.12 * x);
  const berth = wharf.z + 24 + 5 * Math.sin(0.12 * wharf.x);
  const bend = soft(1 - distance / 10);
  const z = width + berth * bend;
  const slope =
    -0.6 * Math.cos(0.12 * x) +
    berth * 0.6 * ease(distance / 10) * ease(1 - distance / 10);
  const angle = Math.atan(slope) + (1 - turn) * Math.PI;
  // Fade behind the upstream headland, far outside the playable plots.
  return { x, z, angle, speed, scale: soft((x + 94) / 9) };
}
