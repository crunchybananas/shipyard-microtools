import { paved, type State } from "./sim.js";
// Derive kerbs from continuous rows of purchased paving. A widened
// existing lane has the same finish no matter which order laid the stones.
export function kerbs(s: State, k: number) {
  const stone = (i: number) => s.tracks[i] === paved;
  if (!stone(k)) return 0;
  let result = 0;
  for (const [i, d] of [1, -1, 64, -64].entries()) {
    if (stone(k + d) || !stone(k - d) || !stone(k - 2 * d)) continue;
    const along = Math.abs(d) === 1 ? 64 : 1;
    if (
      [along, -along].some(
        (a) => stone(k + a) && stone(k + a - d) && stone(k + a - 2 * d),
      )
    )
      result |= 1 << i;
  }
  return result;
}
// Positive Z runs south. Ease out of the passing lane at turns and
// before a counter, leaving the final step exactly on the work position.
export function passing(s: State, w: State["workers"][number]) {
  if (w.path.length < 2) return;
  const x = w.x / 5,
    z = w.z / 5,
    next = w.path[0];
  const dx = Math.sign(next.x - x),
    dz = Math.sign(next.z - z);
  if (Math.abs(dx) + Math.abs(dz) !== 1) return;
  const ahead = dx + 64 * dz,
    right = 64 * dx - dz,
    k = next.x + 64 * next.z;
  const open = (at: number) =>
    s.tracks[at] === paved &&
    s.tracks[at - right] === paved &&
    s.tracks[at + right] === paved;
  if (!open(k) || !open(k - ahead)) return;
  const turn = w.path[1].x !== next.x + dx || w.path[1].z !== next.z + dz;
  let blend =
    turn || !open(k + ahead) ? Math.abs(next.x - x) + Math.abs(next.z - z) : 1;
  // Leave the mosaic clear for diagonal crossings and conversations.
  for (const p of s.plazas)
    blend *= Math.max(0, Math.min(1, Math.hypot(x - p.x, z - p.z) - 2));
  const offset = (w.cart ? 0.46 : 0.32) * blend;
  return { x: x - dz * offset, z: z + dx * offset };
}
