// Keyboard, gamepads and touch, read as one NES button mask per player.

export const [A, B, SELECT, START, UP, DOWN, LEFT, RIGHT] = [1, 2, 4, 8, 16, 32, 64, 128];

const KEYS = [
  { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT, KeyZ: A, KeyX: B, Enter: START, ShiftRight: SELECT, ShiftLeft: SELECT },
  { KeyW: UP, KeyS: DOWN, KeyA: LEFT, KeyD: RIGHT, KeyG: A, KeyF: B, Digit1: START, Digit2: SELECT },
];
const GAMEPAD = [[0, A], [2, B], [1, B], [8, SELECT], [9, START], [12, UP], [13, DOWN], [14, LEFT], [15, RIGHT]];

const held = [0, 0], touched = new Map();

const typing = event => event.target.closest?.('input, textarea, select') || event.metaKey || event.ctrlKey || event.altKey;
addEventListener('keydown', event => {
  if (typing(event)) return;
  KEYS.forEach((map, i) => { if (event.code in map) { held[i] |= map[event.code]; if (!event.target.closest?.('button') || event.code !== 'Enter') event.preventDefault(); } });
});
addEventListener('keyup', event => KEYS.forEach((map, i) => { if (event.code in map) held[i] &= ~map[event.code]; }));
addEventListener('blur', () => { held.fill(0); touched.clear(); });

/** Buttons slide: a finger can move from left to down without lifting. */
export function bindTouch(root) {
  const read = event => {
    const button = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-pad]');
    if (event.type === 'pointerdown' || touched.has(event.pointerId)) touched.set(event.pointerId, button && root.contains(button) ? Number(button.dataset.pad) : 0);
    paint();
  };
  const lift = event => { touched.delete(event.pointerId); paint(); };
  const paint = () => { const mask = [...touched.values()].reduce((m, v) => m | v, 0); for (const b of root.querySelectorAll('[data-pad]')) b.toggleAttribute('data-held', (mask & b.dataset.pad) === Number(b.dataset.pad)); };
  root.addEventListener('pointerdown', event => { event.target.releasePointerCapture?.(event.pointerId); event.preventDefault(); read(event); });
  root.addEventListener('pointermove', read);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, lift);
  root.addEventListener('contextmenu', event => event.preventDefault());
}

/** Opposite directions cancel out, because real pads cannot press both. */
const clean = mask => ((mask & 0x30) === 0x30 ? mask & ~0x30 : mask) & ((mask & 0xc0) === 0xc0 ? ~0xc0 : ~0);

export function readPads() {
  const masks = [held[0], held[1]];
  for (const mask of touched.values()) masks[0] |= mask;
  let player = 0;
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad || player > 1) continue;
    for (const [button, mask] of GAMEPAD) if (pad.buttons[button]?.pressed) masks[player] |= mask;
    if (pad.axes[0] < -0.5) masks[player] |= LEFT;
    if (pad.axes[0] > 0.5) masks[player] |= RIGHT;
    if (pad.axes[1] < -0.5) masks[player] |= UP;
    if (pad.axes[1] > 0.5) masks[player] |= DOWN;
    player++;
  }
  return masks.map(clean);
}
