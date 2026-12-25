// The ships: what each one signals, how it looks, and its outline in the codebook.
import { at, box, loft, rgb, tube } from '../shared/gl.mjs';

export const LIGHTS = { green: rgb(0x38f08a, 2.4), red: rgb(0xff4038, 2.6), white: rgb(0xfff4dc, 2.2) };

/** `from` is the night a ship first appears. Outlines come from the original 2D game. */
export const FLEET = {
  fishing: { name: 'Fishing boat', code: ['white'], from: 1, speed: 6, size: 12, outline: [[-18, 8], [-14, -2], [2, -2], [4, -16], [6, -16], [6, -2], [18, 4], [15, 8]] },
  passenger: { name: 'Passenger ship', code: ['green'], from: 1, speed: 7.5, size: 30, outline: [[-35, 8], [-30, -5], [-25, -10], [20, -10], [25, -5], [35, 2], [30, 8]] },
  cargo: { name: 'Cargo ship', code: ['green', 'green'], from: 2, speed: 6.5, size: 32, outline: [[-30, 10], [-28, -8], [-10, -8], [-8, -18], [5, -18], [7, -8], [15, -8], [15, -14], [22, -14], [22, -8], [30, -5], [28, 10]] },
  warship: { name: 'Warship', code: ['red', 'green', 'red'], from: 3, speed: 9, size: 30, outline: [[-28, 6], [-24, -4], [-5, -4], [-3, -14], [3, -14], [5, -4], [28, 2], [25, 6]] },
  pirate: { name: 'Pirate', code: ['red', 'red', 'red'], from: 4, speed: 10, size: 22, outline: [[-25, 10], [-20, -2], [-3, -2], [-2, -22], [2, -22], [2, -2], [25, 6], [20, 10]] },
};

/** A hull that points its bow toward -Z, as rings from stern to bow. */
function hull(length, width, height, sheer = 0.25) {
  return loft([1, 0.85, 0.4, -0.1, -0.5, -0.8, -1].map(t => {
    const w = width / 2 * (t < 0 ? Math.max(0.03, 1 - (-t) ** 2.6) : 1 - 0.22 * t * t), deck = height * (1 + sheer * t * t * (t < 0 ? 1.4 : 0.6)), z = t * length / 2;
    return [[-w * 0.65, -2, z * 0.94], [w * 0.65, -2, z * 0.94], [w, deck, z], [-w, deck, z]];
  }));
}

const steel = rgb(0x8a94a3), dark = rgb(0x39424e), white = rgb(0xe3e7ea), wood = rgb(0x6b4a30), window = { glow: 5 };
const lamp = rgb(0xffd590);
const windows = (count, y, z, step, x) => Array.from({ length: count }, (_, i) => [-1, 1].map(side => [box(0.3, 1.1, step * 0.5), at(side * x, y, z + i * step), lamp, window])).flat();

const BUILD = {
  fishing: [
    [hull(22, 7, 3), at(0, 0, 0), rgb(0x2b7f8c)], [box(4.6, 4.4, 5), at(0, 5, 3), white], [box(5.2, 0.5, 6), at(0, 7.3, 3), rgb(0xc4573a)],
    [box(4.7, 1.2, 0.3), at(0, 5.8, 0.5), lamp, window], [tube(0.25, 0.18, 11), at(0, 8.5, -3), wood], [tube(0.16, 0.12, 11), at(0, 9.5, -6.8, 0, -0.95), wood], [box(3.4, 1.8, 4), at(0, 3.6, 8), rgb(0x9b7d44)],
  ],
  passenger: [
    [hull(60, 13, 6), at(0, 0, 0), rgb(0x22304d)], [box(11, 4, 42), at(0, 8.6, 3), white], [box(9.4, 3.4, 32), at(0, 12.2, 3), white], [box(7.4, 2.8, 12), at(0, 15.2, -6), white],
    ...windows(16, 9, -16, 2.5, 5.5), ...windows(12, 12.6, -11, 2.5, 4.75),
    ...[2, 11].flatMap(z => [[tube(1.9, 1.7, 7), at(0, 17, z, 0, 0.12), rgb(0xc9482f)], [tube(1.75, 1.75, 1.6), at(0, 20.8, z + 0.5, 0, 0.12), dark]]),
  ],
  cargo: [
    [hull(66, 13, 6.5), at(0, 0, 0), rgb(0x7d2f27)], [box(10, 10, 8), at(0, 12, 24), white], [box(11.5, 1, 9), at(0, 17.4, 24), dark], [box(10.2, 1.3, 0.4), at(0, 15, 19.9), lamp, window], [tube(1.4, 1.2, 6), at(0, 20, 27), dark],
    ...Array.from({ length: 18 }, (_, i) => [box(5.3, 4, 6.6), at(i % 2 ? 2.8 : -2.8, 8.8 + (i >= 12 ? 4 : 0), 13.5 - Math.floor(i % 12 / 2) * 7.2), rgb([0xb5542f, 0x3f7f86, 0xc79a3a, 0x54709b][(i * 7) % 4])]),
  ],
  warship: [
    [hull(62, 10, 5, 0.45), at(0, 0, 0), steel], [loft([[4.4, 0], [2.6, 9]].map(([w, y]) => [[-w, y, 9], [w, y, 9], [w * 0.9, y, -7], [-w * 0.9, y, -7]])), at(0, 5, 2), steel], [box(5.6, 0.9, 0.5), at(0, 12, -5.2, 0, -0.1), lamp, window],
    [tube(0.7, 0.2, 15), at(0, 20, 3), dark], [box(6.5, 1.6, 0.4), at(0, 20, 3), dark], [box(4, 0.4, 2), at(0, 23, 3), dark],
    ...[[-15, 1], [17, -1]].flatMap(([z, face]) => [[tube(2.6, 2.1, 2.6, 8), at(0, 7, z), dark], [tube(0.35, 0.3, 9, 6), at(0, 7.6, z - face * 5, 0, Math.PI / 2 - face * 0.1), dark]]),
  ],
  pirate: [
    [hull(42, 11, 6, 0.8), at(0, 0, 0), rgb(0x2a1c15)], [box(9, 4, 8), at(0, 8.5, 15), wood], [tube(0.3, 0.15, 14), at(0, 10, -24, 0, -1.15), wood], [box(6, 1.3, 0.3), at(0, 9.2, 19.2), rgb(0xff5136), window],
    ...[-9, 5].flatMap(z => [[tube(0.45, 0.25, 32), at(0, 20, z), wood], ...[[13, 17, 9], [23, 13, 7]].map(([y, w, h]) => [loft([[0, 0], [1.4, h / 2], [0, h]].map(([bulge, up]) => [[-w / 2, up, -bulge + 0.12], [w / 2, up, -bulge + 0.12], [w / 2 - 0.4, up, -bulge - 0.12], [-w / 2 + 0.4, up, -bulge - 0.12]])), at(0, y, z - 0.7), rgb(0x3b3136)])]),
  ],
};

// Not in the codebook: she carries the crew of a wreck and only needs light to row by.
BUILD.lifeboat = [
  [hull(13, 5, 2), at(0, 0, 0), rgb(0xe8622c)], [box(4.4, 0.4, 1), at(0, 2.1, -1), wood], [box(4.6, 0.4, 1), at(0, 2.1, 2.4), wood],
  ...[[-1, -1], [1, 0.4], [-0.6, 2.4], [1.1, 3]].flatMap(([x, z]) => [[tube(0.65, 0.5, 2), at(x, 3.2, z), rgb(0xf2b63c)], [tube(0.42, 0.36, 0.8), at(x, 4.6, z), rgb(0xd9a27c)]]),
];

export const buildFleet = view => Object.fromEntries(Object.entries(BUILD).map(([type, parts]) => [type, view.mesh(parts)]));
export const MAST = { fishing: 14, passenger: 22, cargo: 24, warship: 28, pirate: 37 };
