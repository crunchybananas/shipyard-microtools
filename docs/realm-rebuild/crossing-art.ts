import { Mesh, cross, instances, sub, unit, type V } from "./engine.js";
import { spanLength } from "./crossings.js";
import { finish } from "./surfaces.js";
import { crossingFloor, groundAt, waterLevel } from "./terrain.js";

const pitch = 0x412727,
  heart = 0x814128,
  honey = 0xbf7743,
  tar = 0x33292b,
  bronze = 0xe6a63d,
  linen = 0xffe4ad;
const sides = [-1, 1];

// The contact pass normally uses a separate precomputed foundation index.
// While the deck is incomplete it must respect the same cut as the colour pass.
class Span extends Mesh {
  complete = 0;
  override draw(contact = false) {
    super.draw(contact && this.count === this.complete);
  }
}

// Flat faces keep a shared normal and finish. Use the same wood-grain,
// iron and wet limestone shaders as the houses and watch towers.
export function workshop() {
  const points: number[] = [],
    tags: number[] = [],
    indices: number[] = [];
  function face(
    a: V,
    b: V,
    c: V,
    d: V | undefined,
    colour: number,
    material: number,
  ) {
    const n = unit(cross(sub(b, a), sub(c, a)));
    const start = tags.length;
    const r = (colour >> 16) / 255,
      g = ((colour >> 8) & 255) / 255,
      blue = (colour & 255) / 255;
    for (const v of d ? [a, b, c, d] : [a, b, c]) {
      points.push(...v, ...n, r, g, blue);
      tags.push(material);
    }
    indices.push(start, start + 1, start + 2);
    if (d) indices.push(start + 2, start + 3, start);
  }
  function timber(
    a: V,
    b: V,
    width: number,
    colour: number,
    depth = width,
    tag?: number,
  ) {
    const f = unit(sub(b, a));
    const along = Math.abs(f[2]) > 0.51;
    const right = unit(cross(f, along ? [1, 0, 0] : [0, 0, 1]));
    const up = cross(f, right);
    const grain =
      tag ??
      (along
        ? finish.rail
        : Math.abs(f[1]) > 0.7
          ? finish.post
          : finish.lintel);
    const section = (p: V) =>
      [-1, 1].flatMap((k) =>
        [-1, 1].map(
          (h) =>
            p.map(
              (v, i) => v + (k * width * right[i] + h * depth * up[i]) * 0.5,
            ) as V,
        ),
      );
    const [u, v, w, y] = section(a),
      [e, g, j, k] = section(b);
    face(u, v, y, w, colour, grain);
    face(e, j, k, g, colour, grain);
    face(u, w, j, e, colour, grain);
    face(w, y, k, j, colour, grain);
    face(y, v, g, k, colour, grain);
    face(v, u, e, g, colour, grain);
  }
  function bake() {
    const mesh = new Span();
    mesh.indexed(
      new Float32Array(points),
      new Uint16Array(indices),
      new Uint8Array(tags),
    );
    mesh.complete = indices.length;
    return mesh;
  }
  return { face, timber, bake, indices };
}

// A striped trestle advances with the work front. The northward opening
// stays clear as soon as the crew takes the last barrier away.
function survey(dye: number) {
  const { timber, face, bake } = workshop();
  for (const i of sides) {
    const u = i * 1.18;
    for (const k of sides)
      timber([u, -0.11, k * 0.32], [u, 1.03, -k * 0.066], 0.105, heart);
    timber([u, 0.68, 0], [u, 1.72, 0], 0.063, pitch);
    face(
      [u, 1.69, 0],
      [u + i * 0.59, 1.57, 0.07],
      [u, 1.34, 0],
      undefined,
      dye,
      finish.plain,
    );
    timber(
      [u - 0.078, 1.727, 0],
      [u + 0.078, 1.727, 0],
      0.083,
      bronze,
      0.09,
      finish.brass,
    );
  }
  timber([-1.51, 0.78, 0], [1.51, 0.78, 0], 0.23, pitch, 0.105);
  for (let j = 0; j < 10; j++) {
    const x = j * 0.29 - 1.47;
    face(
      [x, 0.685, 0.056],
      [x + 0.171, 0.685, 0.056],
      [x + 0.317, 0.875, 0.056],
      [x + 0.146, 0.875, 0.056],
      j % 2 ? linen : 0xe88734,
      finish.plain,
    );
  }
  for (let j = 0; j < 3; j++)
    timber(
      [-0.88, 0.079 + j * 0.138, j * 0.06],
      [0.94 - j * 0.114, 0.079 + j * 0.138, j * 0.06],
      0.13,
      honey,
      0.153,
    );
  return bake();
}

// A forked cloth standard with woven gold borders and a pale lozenge.
function standard(dye: number) {
  const { face, bake } = workshop();
  const pt = (i: number, k: number): V => {
    const f = i / 9,
      u = f * (1.81 - 0.49 * (1 - Math.abs(k)));
    return [
      u,
      0.48 * k - 0.23 * f + 0.085 * Math.sin(6 * f),
      0.19 * Math.sin(5 * u) * f + 0.24 * f,
    ];
  };
  const rows = [-1, -0.84, -0.51, 0, 0.51, 0.84, 1];
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 6; j++) {
      const lo = rows[j],
        hi = rows[j + 1];
      const color =
        !j || j === 5
          ? bronze
          : i === 1 || (i === 3 && Math.abs(j - 2.5) < 1)
            ? linen
            : dye;
      face(
        pt(i, lo),
        pt(i + 1, lo),
        pt(i + 1, hi),
        pt(i, hi),
        color,
        finish.plain,
      );
    }
  return bake();
}

function build(x: number) {
  const west = x < 9,
    dye = west ? 0x107878 : 0xb6322d;
  // Space the two cutwaters around the actual bend of the river.
  const channel = 14 + 5 * Math.sin(0.12 * x);
  const bays = [
    0,
    (channel - 5) * 0.5,
    channel - 5,
    channel + 5,
    west ? 25 : 28,
  ];
  const mid = bays[4] * 0.5;
  const floor = (d: number) => crossingFloor(x, -10 - d);
  const p = (d: number, u: number, h = 0): V => [u, floor(d) + h, mid - d];
  const { timber, face, bake, indices } = workshop();
  const cuts: { progress: number; count: number; front: number }[] = [];
  const stage = (progress: number, front: number) =>
    cuts.push({ progress, front, count: indices.length });
  const post = (
    d: number,
    u: number,
    bottom: number,
    top: number,
    width: number,
    colour: number,
    tag: number = finish.post,
  ) => timber(p(d, u, bottom), p(d, u, top), width, colour, width, tag);

  // The pointed ends shed branches. Splay the foot at the waterline,
  // then corbel out under the saddle where the oak stringers land.
  function pier(d: number, abutment: boolean) {
    const y = floor(d),
      bed = waterLevel - y - 0.52;
    const ashlar = [0x655851, 0x807668, 0x938772, 0xaa9477, 0xcaae87];
    const n = Math.max(2, Math.ceil((-0.56 - bed) / 0.39));
    function ring(scale: number, h: number) {
      const profile = [
        [1.62, 0.5],
        [1.97, 0],
        [1.62, -0.5],
        [-1.62, -0.5],
        [-1.97, 0],
        [-1.62, 0.5],
      ];
      return profile.map(
        ([u, v]) =>
          [u * scale, y + h, mid - d + v * scale * (abutment ? 1.58 : 1)] as V,
      );
    }
    let previous: V[] | undefined;
    for (let j = 0; j < n; j++) {
      const r = 0.89 + 0.135 * (1 - j / n) + (j === n - 1 ? 0.091 : 0);
      const a = ring(r, bed + ((-0.56 - bed) * j) / n + 0.024),
        b = ring(r - 0.021, bed + ((-0.56 - bed) * (j + 1)) / n);
      for (let k = 0; k < 6; k++) {
        const l = (k + 1) % 6;
        const stone = ashlar[Math.min(4, Math.floor((5 * j) / n))];
        if (previous)
          face(previous[k], previous[l], a[l], a[k], 0x564b42, finish.stone);
        if (k === 2 || k === 5) {
          // Alternate the bond on the long faces under the truss.
          const split = j % 2 ? 0.43 : 0.62;
          const joint = (row: V[]) =>
            row[k].map((q, i) => q + (row[l][i] - q) * split) as V;
          const low = joint(a),
            high = joint(b);
          face(a[k], low, high, b[k], stone, finish.stone);
          face(low, a[l], b[l], high, stone - 0x0c0809, finish.stone);
        } else face(a[k], a[l], b[l], b[k], stone, finish.stone);
        if (j === n - 1)
          face(b[k], b[l], p(d, 0, -0.56), undefined, stone, finish.stone);
      }
      previous = b;
    }
    timber(p(d, -1.855, -0.479), p(d, 1.855, -0.479), 0.201, pitch, 0.41);
    for (const side of sides) {
      post(d, side * 1.49, -0.51, 1.18, 0.228, heart);
      post(d, side * 1.49, 0.936, 1.041, 0.267, tar, finish.iron);
      post(d, side * 1.49, 1.16, 1.245, 0.29, honey);
      if (abutment) {
        post(d, side * 1.55, -0.56, 0.39, 0.51, 0xab9781, finish.stone);
        post(d, side * 1.55, 0.39, 0.53, 0.573, 0xd6bd94, finish.stone);
      }
    }
  }

  function board(a: number, b: number, j: number) {
    const colour = [
      0xb97c49, 0xb27443, 0xbf824e, 0xad7247, 0xab693e, 0xc48b53, 0xb5794e,
    ][(j * 5) % 7];
    const l = -1.566 - 0.014 * Math.sin(j * 3.71),
      r = 1.564 + 0.012 * Math.sin(j * 4.2);
    // Short end-grain faces, a worn arris along the lip, and a narrow
    // dark joint between planks without a view through the road.
    const q = a + 0.016;
    face(
      p(a, l, -0.017),
      p(a, r, -0.017),
      p(q, r),
      p(q, l),
      0x764428,
      finish.lintel,
    );
    face(p(q, l), p(q, r), p(b, r), p(b, l), colour, finish.lintel);
    face(
      p(b, l),
      p(b, r),
      p(b, r, -0.145),
      p(b, l, -0.145),
      pitch,
      finish.lintel,
    );
    for (const u of [l, r]) {
      const k = u > 0 ? a : b,
        m = u > 0 ? b : a;
      face(
        p(k, u, -0.14),
        p(m, u, -0.14),
        p(m, u),
        p(k, u),
        honey,
        finish.post,
      );
      if (j % 2 === 0) {
        const t = (a + b) / 2,
          x = Math.sign(u) * 1.158;
        face(
          p(t - 0.037, x - 0.037, 0.005),
          p(t - 0.037, x + 0.037, 0.005),
          p(t + 0.037, x + 0.037, 0.005),
          p(t + 0.037, x - 0.037, 0.005),
          tar,
          finish.iron,
        );
      }
    }
  }
  function rail(a: number, b: number, side: number, main: boolean) {
    const u = 1.435 * side;
    const span = b - a;
    const n = main ? 6 : 4;
    const top = (f: number) =>
      main
        ? west
          ? 0.94 + 1.74 * (1 - Math.abs(2 * f - 1))
          : 0.94 + 1.46 * Math.min(1, 3 * f, 3 - 3 * f)
        : 0.885 + 0.178 * Math.sin(Math.PI * f);
    for (let j = 0; j < n; j++) {
      const t = j / n,
        r = (j + 1) / n,
        d = a + t * span,
        e = a + r * span;
      timber(p(d, u, 0.103), p(e, u, 0.103), 0.167, heart, 0.184);
      timber(
        p(d, u, top(t)),
        p(e, u, top(r)),
        main ? 0.19 : 0.135,
        pitch,
        main ? 0.213 : 0.145,
      );
      timber(
        p(d, u, top(t) + 0.094),
        p(e, u, top(r) + 0.094),
        0.046,
        honey,
        main ? 0.251 : 0.167,
      );
      if (j) {
        const king = main && (west ? j === 3 : j === 2 || j === 4);
        post(
          d,
          u,
          -0.29,
          top(t) + (king ? 0.238 : 0.01),
          king ? 0.248 : 0.124,
          king ? dye : heart,
        );
        if (king) {
          post(
            d,
            u,
            top(t) + 0.161,
            top(t) + 0.234,
            0.302,
            bronze,
            finish.brass,
          );
          post(d, u, 0.24, 0.41, 0.268, tar, finish.iron);
          // Projecting hammerbeam with a gilded end on either face.
          timber(
            p(d, side * 1.08, -0.33),
            p(d, side * 1.95, -0.33),
            0.235,
            heart,
          );
          timber(
            p(d, side * 1.88, -0.33),
            p(d, side * 2.02, -0.33),
            0.244,
            bronze,
            0.244,
            finish.brass,
          );
          timber(
            p(d, side * 1.877, -0.29),
            p(d, side * 1.446, 0.62),
            0.106,
            honey,
          );
        }
      }
      const rising = main ? j < n / 2 : j % 2 === 0;
      timber(
        p(d, u, rising ? 0.17 : top(t) - 0.07),
        p(e, u, rising ? top(r) - 0.07 : 0.17),
        main ? 0.132 : 0.083,
        main ? honey : heart,
      );
      if (main) {
        timber(
          p(d, u - 0.079 * side, 0.776),
          p(e, u - 0.079 * side, 0.776),
          0.101,
          dye,
        );
        // Iron washer and square brass tenon pins.
        for (const y of [0.246, top(t)]) {
          timber(
            p(d, side * 1.51, y),
            p(d, side * 1.563, y),
            0.172,
            tar,
            0.172,
            finish.iron,
          );
          timber(
            p(d, side * 1.56, y),
            p(d, side * 1.583, y),
            0.075,
            bronze,
            0.075,
            finish.brass,
          );
        }
      }
    }
  }

  function lantern(d: number, u: number, h: number) {
    post(d, u, h, h + 0.116, 0.374, pitch);
    // Match the leaded glass palette used by the night lighting pass.
    post(d, u, h + 0.115, h + 0.53, 0.294, 0xffba54, finish.plain);
    for (const sign of sides) {
      for (const k of sides)
        timber(
          p(d + sign * 0.15, u + k * 0.15, h + 0.076),
          p(d + sign * 0.15, u + k * 0.15, h + 0.55),
          0.043,
          tar,
          0.043,
          finish.iron,
        );
      const apex = p(d, u, h + 0.866);
      face(
        p(d - 0.234 * sign, u + 0.236 * sign, h + 0.538),
        p(d + 0.234 * sign, u + 0.236 * sign, h + 0.538),
        apex,
        undefined,
        dye,
        finish.plain,
      );
      face(
        p(d + 0.234 * sign, u + 0.236 * sign, h + 0.538),
        p(d + 0.234 * sign, u - 0.236 * sign, h + 0.538),
        apex,
        undefined,
        dye,
        finish.plain,
      );
    }
    post(d, u, h + 0.49, h + 0.567, 0.416, tar, finish.iron);
    post(d, u, h + 0.797, h + 0.947, 0.092, bronze, finish.brass);
  }

  pier(0, true);
  stage(0.027, 0);
  for (let i = 0; i < bays.length - 1; i++) {
    const a = bays[i],
      b = bays[i + 1],
      span = b - a;
    const start = 0.04 + (0.89 * a) / bays[4],
      duration = (0.89 * span) / bays[4];
    pier(b, i === 3);
    stage(start, a);
    // Assemble the bent caps, three stringers, then the plank run.
    const count = Math.ceil(span / 0.308);
    for (let k = 0; k < 4; k++) {
      const d = a + (k * span) / 4,
        e = a + ((k + 1) * span) / 4;
      for (const u of [-1.321, 0, 1.321])
        timber(p(d, u, -0.273), p(e, u, -0.273), 0.261, pitch, 0.24);
      for (const u of sides)
        timber(
          p(d, 1.31 * u, -0.091),
          p(e, 1.31 * u, -0.091),
          0.122,
          heart,
          0.525,
        );
      stage(start + duration * (0.068 + 0.041 * k), a);
    }
    for (let j = 0; j < count; j++) {
      const edge = a + (span * (j + 1)) / count;
      board(a + (span * j) / count, edge, j);
      stage(start + duration * (0.219 + (0.548 * (j + 1)) / count), edge);
    }
    for (const side of sides) {
      rail(a, b, side, i === 2);
      stage(start + duration * (side < 0 ? 0.865 : 0.994), b);
    }
  }
  for (let i = 2; i <= 4; i++) {
    for (const side of sides) lantern(bays[i], 1.49 * side, 1.24);
    stage(0.939 + (i - 2) * 0.016, bays[4]);
  }
  // The west crossing has a peaked, open bell frame. The east carries
  // a pair of independent red standards with clear sky between them.
  for (const side of sides) {
    const u = 1.49 * side;
    const top = west ? 2.84 : 3.43;
    post(0, u, 0.518, top, 0.284, pitch);
    post(0, u, 1.097, 1.4, 0.312, dye);
    post(0, u, top - 0.24, top - 0.103, 0.344, bronze, finish.brass);
    if (west) {
      timber(p(0, u, 1.849), p(0, 0.751 * side, 2.596), 0.148, honey);
      timber(p(0, 1.862 * side, 2.637), p(0, 0, 3.92), 0.218, pitch, 0.429);
      timber(
        p(0, 1.932 * side, 2.726),
        p(0, 0, 4.06),
        0.13,
        dye,
        0.648,
        finish.plain,
      );
      timber(p(0, 0.952 * side, 2.643), p(0, 0, 3.82), 0.112, honey);
    } else {
      post(0, u, top, 4.076, 0.084, honey);
      post(0, u, 4.057, 4.217, 0.153, bronze, finish.brass);
    }
    lantern(0.835, 1.448 * side, 1.16);
    post(0.835, 1.448 * side, 0, 1.175, 0.209, heart);
  }
  if (west) {
    timber(p(0, -1.74, 2.6), p(0, 1.74, 2.6), 0.24, heart);
    post(0, 0, 3.477, 5.27, 0.096, honey);
    post(0, 0, 5.208, 5.381, 0.169, bronze, finish.brass);
    for (let j = 0; j < 12; j++) {
      const lip = (i: number, h: number, r: number): V =>
        p(Math.sin((i * Math.PI) / 6) * r, Math.cos((i * Math.PI) / 6) * r, h);
      face(
        lip(j, 2.853, 0.283),
        lip(j + 1, 2.853, 0.283),
        lip(j + 1, 3.244, 0.144),
        lip(j, 3.244, 0.144),
        bronze,
        finish.brass,
      );
    }
    post(0, 0, 2.762, 2.929, 0.112, tar, finish.iron);
    post(0, 0, 3.217, 3.51, 0.084, bronze, finish.brass);
  }
  stage(1, bays[4]);
  return { mesh: bake(), cuts, trestle: survey(dye), flag: standard(dye), mid };
}

const bridges = new Map<number, ReturnType<typeof build>>();

function crossing(x: number) {
  let bridge = bridges.get(x);
  if (!bridge) {
    bridge = build(x);
    bridges.set(x, bridge);
  }
  return bridge;
}

// The crew advances one metre per five work points, while the piers,
// beams and rails consume different fractions of each construction bay.
// Keep a clear board beyond the leading foot and room for the trestle.
export function constructionStage(x: number, work: number) {
  if (work <= 0) return 0;
  if (work >= spanLength) return 1;
  const { cuts, mid } = crossing(x);
  const clearance = 1.37;
  const lead = work / 5 + clearance;
  const end = 2 * mid;
  let lo = 0,
    hi = cuts.length - 1;
  while (lo < hi) {
    const i = (lo + hi) >> 1;
    if (cuts[i].front < Math.min(lead, end)) lo = i + 1;
    else hi = i;
  }
  const stage = cuts[lo].progress;
  // Fit the last guard rails and lamps while paving the north approach.
  if (lead <= end) return stage;
  return (
    stage + (1 - stage) * ((lead - end) / (spanLength / 5 + clearance - end))
  );
}

// The static index stream follows construction order. Normal frames
// only change the visible prefix and the pose of the pennants.
export function drawCrossing(x: number, progress: number, t = 0) {
  const bridge = crossing(x);
  const { mesh, cuts, mid, trestle, flag } = bridge;
  let i = cuts.length - 1;
  while (i >= 0 && progress < cuts[i].progress) i--;
  const current = cuts[i];
  if (current) {
    mesh.count = current.count;
    instances.push({ mesh, x, z: -10 - mid, angle: 0, limit: 500 });
  }
  if (progress < 1 && (!current || current.front < 2 * mid)) {
    const z = -10 - Math.max(0.79, (current?.front ?? 0) - 0.42);
    instances.push({
      mesh: trestle,
      x,
      z,
      angle: 0,
      lift: current?.front ? crossingFloor(x, z) : groundAt(x, z),
      limit: 500,
    });
  } else if (progress >= 1) {
    const pennant = (offset: number, lift: number) => {
      const wind = t * 2.9 + x + offset * 0.81;
      instances.push({
        mesh: flag,
        x: x + offset,
        z: -10,
        angle: -0.2 + 0.098 * Math.sin(wind),
        swing: 0.1 * Math.sin(wind * 1.7),
        lift,
        limit: 500,
      });
    };
    if (x < 9) pennant(0, 4.71);
    else for (const side of sides) pennant(side * 1.49, 3.571);
  }
}
