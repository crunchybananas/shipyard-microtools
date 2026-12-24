// Top-down boats shared by the naval games. Drawn in local space, bow towards +x.

/** Trace a hull of the given length and beam. */
export function hullPath(ctx, len, beam) {
  const l = len / 2, b = beam / 2;
  ctx.beginPath();
  ctx.moveTo(l, 0);
  ctx.quadraticCurveTo(l * 0.45, -b * 1.15, -l * 0.55, -b * 0.9);
  ctx.quadraticCurveTo(-l, -b * 0.75, -l, 0);
  ctx.quadraticCurveTo(-l, b * 0.75, -l * 0.55, b * 0.9);
  ctx.quadraticCurveTo(l * 0.45, b * 1.15, l, 0);
}

/** A timber sailing ship: shadow, hull, planked deck, square sails and a lantern. */
export function drawShip(ctx, { x, y, angle, len = 60, beam = 24, hull = '#6d4223', deck = '#b98750', sail = '#f4ead0', trim = '#e9c46a', masts = 2, fill = 1 }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = '#0005';
  ctx.translate(-3, 5);
  hullPath(ctx, len * 1.02, beam * 1.05);
  ctx.fill();
  ctx.translate(3, -5);

  hullPath(ctx, len, beam);
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  hullPath(ctx, len * 0.84, beam * 0.7);
  ctx.fillStyle = deck;
  ctx.fill();

  // Yards and sails bow outwards as they fill with wind.
  for (let i = 0; i < masts; i++) {
    const mx = len * (masts === 1 ? 0.02 : 0.24 - (i * 0.46) / (masts - 1));
    const span = beam * (0.82 - i * 0.08);
    const belly = len * 0.1 * (0.7 + fill);
    ctx.beginPath();
    ctx.moveTo(mx, -span);
    ctx.quadraticCurveTo(mx + belly * 2, 0, mx, span);
    ctx.quadraticCurveTo(mx - belly * 0.6, 0, mx, -span);
    ctx.fillStyle = sail;
    ctx.fill();
    ctx.strokeStyle = '#3a2413';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, -span);
    ctx.lineTo(mx, span);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd88a';
  ctx.beginPath();
  ctx.arc(-len * 0.42, 0, 2.4, 0, 7);
  ctx.fill();
  ctx.restore();
}

/** A fading V of foam behind a moving boat. `trail` holds past {x, y} points, newest last. */
export function drawWake(ctx, trail, width = 14, color = '210, 240, 245') {
  for (let i = 1; i < trail.length; i++) {
    const t = i / trail.length;
    const a = trail[i - 1], b = trail[i];
    ctx.strokeStyle = `rgba(${color}, ${t * 0.2})`;
    ctx.lineWidth = width * (1.5 - t);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** Record a wake point about every `gap` pixels. */
export function leaveWake(trail, x, y, gap = 9, max = 16) {
  const last = trail.at(-1);
  if (last && (last.x - x) ** 2 + (last.y - y) ** 2 < gap * gap) return;
  trail.push({ x, y });
  if (trail.length > max) trail.shift();
}
