import { workshop } from "./crossing-art.js";
import { instances, type V } from "./engine.js";
import { finish } from "./surfaces.js";
import { groundAt } from "./terrain.js";

const x = 8.94,
  z = -43.05;
const oak = 0x693629,
  bark = 0x422622,
  iron = 0x353036;
const gold = 0xf5b94d,
  ivory = 0xffedb4,
  copper = 0x267368;
const hookX = -1.095,
  hookY = 1.79;

// The same octagonal profile turns the post, the verdigris cap and the
// swinging cage. A change in radius at equal heights makes a stone ledge.
type Section = [height: number, radius: number, colour: number, finish: number];
function turned(
  face: ReturnType<typeof workshop>["face"],
  rings: Section[],
  depth = 1,
) {
  const at = (j: number, i: number): V => {
    const [y, r] = rings[j],
      a = ((i + 0.5) * Math.PI) / 4;
    return [r * Math.sin(a), y, r * depth * Math.cos(a)];
  };
  for (let j = 1; j < rings.length; j++) {
    const [, r, c, f] = rings[j];
    for (let i = 0; i < 8; i++)
      face(
        at(j - 1, i),
        at(j - 1, i + 1),
        at(j, i + 1),
        r ? at(j, i) : undefined,
        c,
        f,
      );
  }
}

function marker() {
  const { face, timber, bake } = workshop();
  // Embed the foot below the low edge of the bank, with the dressed
  // upper course just clear of the high side. Keep both roads open.
  turned(
    face,
    [
      [-0.44, 0.436, 0, 0],
      [0.165, 0.384, 0x807268, finish.stone],
      [0.205, 0.329, 0xb5a286, finish.stone],
      [0.409, 0.316, 0x99876e, finish.stone],
      [0.414, 0.353, 0x5d524d, finish.stone],
      [0.507, 0.345, 0xd3ba93, finish.stone],
      [0.565, 0.264, 0xbda17c, finish.stone],
      [0.565, 0.164, 0xac9375, finish.stone],
      [0.687, 0.164, iron, finish.iron],
      [0.716, 0.136, gold, finish.brass],
      [2.432, 0.152, oak, finish.post],
      [2.485, 0.201, iron, finish.iron],
      [2.536, 0.201, gold, finish.brass],
      [2.536, 0.357, bark, finish.post],
      [2.577, 0.357, 0x8e5b32, finish.brass],
      [2.678, 0.198, copper, finish.plain],
      [2.802, 0.108, 0x204849, finish.plain],
      [2.825, 0.148, gold, finish.brass],
      [2.884, 0.138, 0x8d5928, finish.brass],
      [2.946, 0.116, gold, finish.brass],
      [3.066, 0, 0xf5c575, finish.brass],
    ],
    0.764,
  );
  // Rolled iron straps round the tenons, peened over on both faces.
  for (const y of [1.202, 1.781, 2.374])
    timber(
      [0, y - 0.043, 0],
      [0, y + 0.043, 0],
      0.309,
      iron,
      0.245,
      finish.iron,
    );
  const outline = [
    [0.096, -0.133],
    [0.209, -0.224],
    [1.136, -0.217],
    [1.114, -0.329],
    [1.712, 0],
    [1.114, 0.329],
    [1.136, 0.217],
    [0.209, 0.224],
    [0.096, 0.133],
  ];
  for (const side of [-1, 1]) {
    const west = side < 0,
      y = west ? 2.071 : 1.486;
    const dye = west ? 0x138483 : 0xdf8229;
    const point = (u: number, h: number, d: number): V => [
      side * u,
      y + h + 0.063 * u,
      d,
    ];
    // Keep the inset centre inside the arrowhead so the bevels share an
    // edge at the two re-entrant shoulders instead of folding over.
    const centre = 1.23;
    const corner = (i: number, r: number, d: number) => {
      const [u, h] = outline[i % outline.length];
      return point(centre + (u - centre) * r, h * r, d);
    };
    // A pitched lip, narrow gilded bevel and painted field.
    for (let i = 0; i < outline.length; i++) {
      const a = side < 0 ? i + 1 : i,
        b = side < 0 ? i : i + 1;
      face(
        corner(a, 1, -0.069),
        corner(b, 1, -0.069),
        corner(b, 1, 0.069),
        corner(a, 1, 0.069),
        oak,
        finish.lintel,
      );
    }
    for (const view of [-1, 1]) {
      for (let i = 0; i < outline.length; i++) {
        const a = view * side < 0 ? i + 1 : i,
          b = view * side < 0 ? i : i + 1;
        const rim = (
          start: number,
          end: number,
          h: number,
          k: number,
          c: number,
          f: number,
        ) =>
          face(
            corner(a, start, view * h),
            corner(b, start, view * h),
            corner(b, end, view * k),
            corner(a, end, view * k),
            c,
            f,
          );
        rim(1, 0.87, 0.069, 0.095, bark, finish.lintel);
        rim(0.87, 0.769, 0.095, 0.096, west ? gold : ivory, finish.brass);
        face(
          corner(a, 0.769, view * 0.096),
          corner(b, 0.769, view * 0.096),
          point(centre, 0, view * 0.096),
          undefined,
          dye,
          finish.lintel,
        );
      }
      // Each charge is legible from town and from the north road.
      // Alderbank carries an ear of grain, Eastmere a pierced coin.
      const diamond = (
        u: number,
        h: number,
        w: number,
        r: number,
        slope: number,
        colour: number,
        d = 0.102,
      ) => {
        const at = (du: number, dh: number) =>
          point(u + du, h + dh + slope * du, d * view);
        face(
          at(-w, 0),
          at(0, -r * side * view),
          at(w, 0),
          at(0, r * side * view),
          colour,
          finish.brass,
        );
      };
      diamond(0.264, 0, 0.074, 0.084, 0, iron);
      diamond(0.264, 0, 0.037, 0.044, 0, gold, 0.108);
      diamond(1.344, 0, 0.083, 0.058, 0, ivory);
      if (west) {
        diamond(0.723, 0, 0.282, 0.027, 0, gold);
        for (let k = 0; k < 3; k++)
          for (const dir of [-1, 1])
            diamond(
              0.624 + 0.156 * k,
              0.073 * dir,
              0.082,
              0.047,
              0.516 * dir,
              ivory,
            );
        diamond(1.081, 0, 0.112, 0.06, 0, ivory, 0.106);
      } else {
        const coin = (i: number, r: number) =>
          point(
            0.835 + r * Math.cos((i * Math.PI) / 6),
            r * Math.sin((i * Math.PI) / 6) * side * view,
            view * 0.103,
          );
        for (let i = 0; i < 12; i++) {
          face(
            coin(i, 0.153),
            coin(i + 1, 0.153),
            coin(i + 1, 0.119),
            coin(i, 0.119),
            ivory,
            finish.brass,
          );
          face(
            coin(i, 0.119),
            coin(i + 1, 0.119),
            coin(0, 0),
            undefined,
            0x703229,
            finish.lintel,
          );
        }
        diamond(0.835, 0, 0.082, 0.097, 0, gold, 0.109);
        for (const k of [-1, 1])
          diamond(0.835 + k * 0.256, 0, 0.077, 0.049, 0, ivory);
      }
    }
    timber(
      point(0.118, -0.463, 0),
      point(0.614, -0.166, 0),
      0.088,
      oak,
      0.093,
      finish.brace,
    );
  }
  timber(
    [hookX, hookY - 0.026, 0],
    [hookX, hookY + 0.16, 0],
    0.045,
    iron,
    0.052,
    finish.iron,
  );
  return bake();
}

function hangingLight() {
  const { face, timber, bake } = workshop();
  // Match the leaded windows so the wick lights up at dusk.
  turned(face, [
    [-0.791, 0.015, 0, 0],
    [-0.687, 0.097, gold, finish.brass],
    [-0.648, 0.17, iron, finish.iron],
    [-0.604, 0.17, 0xab7436, finish.brass],
    [-0.289, 0.146, 0xffba54, finish.plain],
    [-0.268, 0.227, iron, finish.iron],
    [-0.226, 0.227, gold, finish.brass],
    [-0.161, 0.117, copper, finish.plain],
    [-0.077, 0.048, 0x194844, finish.plain],
    [-0.044, 0, gold, finish.brass],
  ]);
  timber([0, -0.121, 0], [0, 0.012, 0], 0.036, iron, 0.036, finish.iron);
  for (const i of [-1, 1])
    for (const k of [-1, 1])
      timber(
        [i * 0.12, -0.643, k * 0.12],
        [i * 0.102, -0.262, k * 0.102],
        0.025,
        iron,
        0.025,
        finish.iron,
      );
  return bake();
}

let sign: ReturnType<typeof marker> | undefined,
  lamp: ReturnType<typeof hangingLight>;
export function drawWaystone(t: number) {
  if (!sign) {
    sign = marker();
    lamp = hangingLight();
  }
  const lift = groundAt(x, z);
  const wind = 0.068 * Math.sin(t * 3.49) + 0.032 * Math.sin(t * 2.14 + 0.7);
  instances.push(
    { mesh: sign, x, z, lift, angle: 0, limit: 500 },
    {
      mesh: lamp,
      x: x + hookX,
      z,
      lift: lift + hookY,
      swing: wind,
      angle: 0,
      limit: 500,
    },
  );
}
