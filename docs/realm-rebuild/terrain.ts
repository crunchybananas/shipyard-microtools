const smooth = (n: number) => {
  const f = Math.min(1, Math.max(0, n));
  return f * f * (3 - 2 * f);
};
export const height = (x: number, z: number) => {
  // Preserve the surveyed meadow and river width, with a short, shallow
  // bank where the south bridge abutment meets the town.
  const edge = Math.max(Math.abs(x) - 22, Math.abs(z - 6) - 16, 0);
  if (!edge) return 0;
  const bank = Math.abs(z + 24 + 5 * Math.sin(x * 0.12)) - 8;
  const fade = Math.min(1, edge * 0.3);
  if (bank <= 0) return bank * 0.65 * fade;
  const distance = Math.min(bank * 1.21, edge);
  const folds =
    0.53 * Math.sin(x * 0.158 + z * 0.119) +
    0.42 * Math.cos(z * 0.207 - x * 0.063) +
    0.25 * Math.sin(x * 0.29 + z * 0.351);
  const talus = Math.abs(
    Math.cos(0.467 * x - 0.174 * z + 0.83 * Math.sin(z * 0.29)),
  );
  const relief = 0.335 + folds * 0.19 + talus * 0.094;
  const shoulder = smooth((distance - 4) / 18);
  const terrace =
    shoulder *
    (0.58 * Math.sin(distance * 0.93 + folds * 3.6) +
      0.39 * Math.sin(z * 0.61 - x * 0.74));
  const raw = fade * Math.max(0, distance * relief + terrace);
  const apron = smooth(
    Math.min((14 - Math.abs(x + 16)) / 6, (15 - Math.abs(z + 34)) / 7),
  );
  return raw * (1 - apron) + Math.min(raw, 0.18) * apron;
};
// Barycentric height on the exact pair of triangles used by the renderer.
export function groundAt(x: number, z: number) {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = x - a,
    v = z - b;
  return (
    height(a, b) * (1 - Math.max(u, v)) +
    height(a + 1, b + 1) * Math.min(u, v) +
    (v > u ? (v - u) * height(a, b + 1) : (u - v) * height(a + 1, b))
  );
}
// Shared by the planks, courier feet and navigation markers. The two aprons
// meet the graded banks at z=-10 and z=-32.
export function deck(z: number) {
  if (z >= -10) return 0;
  if (z <= -32) return 0.18;
  const t = (-10 - z) / 22;
  return 0.18 * t + 1.18 * Math.sin(t * Math.PI);
}

// These ribbons follow the same center line as the sampled terrain. Each
// side extends past the wet bank to cover interpolation between samples.
export const waterLevel = -0.55;
type Corner = [number, number, number];
function bank(x: number, sign: number): Corner {
  return [x, waterLevel, -24 - 5 * Math.sin(x * 0.12) + sign * 10];
}
export const channel = Array.from({ length: 36 }, (_, i) => {
  const x = -72 + 4 * i;
  return [bank(x, -1), bank(x, 1), bank(x + 4, 1), bank(x + 4, -1)] as const;
});

// Bound reflection work by the visible part of the channel. A patch that
// straddles the near plane gets the full buffer to avoid perspective seams.
export function riverWindow(
  view: { eye: Corner; R: Corner; U: Corner; F: Corner },
  aspect: number,
  near: number,
) {
  const { eye, R, U, F } = view;
  let left = 1,
    bottom = 1,
    right = 0,
    top = 0;
  for (const patch of channel) {
    let a = 1,
      b = 1,
      c = 0,
      d = 0,
      min = Infinity,
      max = -Infinity;
    for (const p of patch) {
      const x = p[0] - eye[0],
        y = p[1] - eye[1],
        z = p[2] - eye[2];
      const depth = x * F[0] + y * F[1] + z * F[2];
      const k = 1.05 / Math.max(0.001, depth);
      const u = 0.5 + (k * (x * R[0] + y * R[1] + z * R[2])) / aspect;
      const v = 0.5 + k * (x * U[0] + y * U[1] + z * U[2]);
      min = Math.min(min, depth);
      max = Math.max(max, depth);
      a = Math.min(a, u);
      b = Math.min(b, v);
      c = Math.max(c, u);
      d = Math.max(d, v);
    }
    if (max < near || c <= 0 || d <= 0 || a >= 1 || b >= 1) continue;
    if (min <= near) return [0, 0, 1, 1];
    left = Math.min(left, a);
    bottom = Math.min(bottom, b);
    right = Math.max(right, c);
    top = Math.max(top, d);
  }
  if (right <= left || top <= bottom) return;
  // Include tap offsets from both noise fields and the linear filter.
  return [
    Math.max(0, left - 0.016),
    Math.max(0, bottom - 0.04),
    Math.min(1, right + 0.016),
    Math.min(1, top + 0.04),
  ];
}

// Follow the deck during close orbits. Ease back to the high valley view as
// the camera pulls away, including the Bridge control's wide establishing view.
export function focusHeight(x: number, z: number, dist: number) {
  const relief = height(x, z);
  const wide = Math.max(relief, Math.min(3, (-z - 14) * 0.25));
  const near =
    (1 - smooth((dist - 9) / 20)) *
    (1 - smooth((Math.abs(x + 16) - 2) / 4)) *
    smooth((-z - 9) / 2);
  return wide * (1 - near) + Math.max(relief, deck(z)) * near;
}
