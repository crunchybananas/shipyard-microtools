// Conservative world-space clipping for instanced vegetation. Keep the
// planes in render order and test a whole plant, never individual branches.
type V = [number, number, number];
type View = { eye: V; F: V; R: V; U: V };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Volume {
  private planes = new Float64Array(24);
  version = 0;

  private plane(i: number, x: number, y: number, z: number, w: number) {
    const p = this.planes;
    if (p[i] !== x || p[i + 1] !== y || p[i + 2] !== z || p[i + 3] !== w) {
      this.version++;
      p[i] = x;
      p[i + 1] = y;
      p[i + 2] = z;
      p[i + 3] = w;
    }
  }

  // u = .5 + 1.05 * dot(delta,R) / (aspect * depth), likewise for v.
  // The reflection uses the actual rounded scissor of its smaller buffer.
  perspective(
    { eye, F, R, U }: View,
    aspect: number,
    near: number,
    left = 0,
    bottom = 0,
    right = 1,
    top = 1,
  ) {
    const side = (i: number, axis: V, slope: number, sign: number) => {
      const k = sign / Math.hypot(1, slope);
      const x = (axis[0] - slope * F[0]) * k;
      const y = (axis[1] - slope * F[1]) * k;
      const z = (axis[2] - slope * F[2]) * k;
      this.plane(i, x, y, z, -(x * eye[0] + y * eye[1] + z * eye[2]));
    };
    side(0, R, ((left - 0.5) * aspect) / 1.05, 1);
    side(4, R, ((right - 0.5) * aspect) / 1.05, -1);
    side(8, U, (bottom - 0.5) / 1.05, 1);
    side(12, U, (top - 0.5) / 1.05, -1);
    const d = dot(eye, F);
    this.plane(16, ...F, -d - near);
    this.plane(20, -F[0], -F[1], -F[2], d + 360);
  }
  // Same light basis, snapped centre and orthographic extent as light(P).
  light(right: V, up: V, sun: V, centre: V) {
    const pair = (i: number, v: V, c: number, r: number) => {
      this.plane(i, ...v, r - c);
      this.plane(i + 4, -v[0], -v[1], -v[2], r + c);
    };
    pair(0, right, centre[0], 32);
    pair(8, up, centre[1], 32);
    pair(16, sun, -centre[2], 80);
  }
  intersects(x: number, y: number, z: number, radius: number) {
    const p = this.planes;
    for (let i = 0; i < 24; i += 4) {
      if (x * p[i] + y * p[i + 1] + z * p[i + 2] + p[i + 3] < -radius)
        return false;
    }
    return true;
  }
}

// Bound the mesh after the most extreme storm gust (|wave| < 4.72).
// Include meadow plants pushed down by roads, and allow for float precision.
export function plantBounds(
  vertices: number[],
  roots: Float32Array,
  ground: boolean,
) {
  let radial = 0,
    height = 0,
    low = 0;
  for (let i = 0; i < vertices.length; i += 9) {
    radial = Math.max(radial, Math.hypot(vertices[i], vertices[i + 2]));
    height = Math.max(height, vertices[i + 1]);
    low = Math.min(low, vertices[i + 1]);
  }
  const bounds = new Float32Array(roots.length / 2);
  for (let i = 0; i < roots.length; i += 8) {
    const scale = roots[i + 3],
      top = scale * height;
    const base = ground ? low * scale - 0.19 : low * scale;
    const wind = ground ? 2.51 * top * top : 0.062 * top * height;
    const j = i / 2;
    bounds[j] = roots[i];
    bounds[j + 1] = roots[i + 1] + (top + base) * 0.5;
    bounds[j + 2] = roots[i + 2];
    bounds[j + 3] =
      0.035 + Math.hypot(radial * scale + wind, (top - base) * 0.5);
  }
  return bounds;
}

// Reuse the instance buffer when moving planes still enclose the same
// roots. The source order is also the index into the canopy fade stream.
export class PlantSelection {
  readonly ids: Uint32Array;
  count = 0;
  private version = -1;
  constructor(size: number) {
    this.ids = new Uint32Array(size);
  }
  update(volume: Volume, bounds: Float32Array) {
    if (this.version === volume.version) return false;
    this.version = volume.version;
    let n = 0,
      changed = false;
    for (let j = 0; j < bounds.length; j += 4) {
      if (
        !volume.intersects(
          bounds[j],
          bounds[j + 1],
          bounds[j + 2],
          bounds[j + 3],
        )
      )
        continue;
      const id = j / 4;
      if (this.ids[n] !== id) {
        changed = true;
        this.ids[n] = id;
      }
      n++;
    }
    changed ||= this.count !== n;
    this.count = n;
    return changed;
  }
}
