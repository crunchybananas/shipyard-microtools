// A lit sea for the top-down games: waves, shallows, breaking shores, land and wakes,
// painted by one WebGL 2 shader and copied under the 2D sprites. No dependencies.
//
// Positions are stage pixels with y pointing down, the same as the games use.

import { TAU, calm } from './arcade.js';

const ISLANDS = 24;
const COAST = 33;   // coastline samples from the top of the stage to the bottom
const FOAM = 4;     // stage pixels per foam texel

const VERTEX = /* glsl */`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`;

const FRAGMENT = /* glsl */`#version 300 es
precision highp float;
out vec4 color;
uniform vec2 uSize, uPixels;
uniform float uTime, uScroll, uSwirl, uSpin, uFoamShift, uLeft[${COAST}], uRight[${COAST}];
uniform int uCount;
uniform vec3 uIslands[${ISLANDS}], uDeep, uShallow, uSand, uGrass;
uniform sampler2D uFoam;

float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
/** Value noise with its slope: (value, d/dx, d/dy). Wraps every \`wrap\` cells across. */
vec3 noise(vec2 p, float wrap) {
  vec2 i = floor(p), f = p - i, u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
  float x0 = mod(i.x, wrap), x1 = mod(i.x + 1., wrap);
  float a = hash(vec2(x0, i.y)), b = hash(vec2(x1, i.y)), c = hash(vec2(x0, i.y + 1.)), d = hash(vec2(x1, i.y + 1.));
  float k = a - b - c + d;
  return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * (vec2(b - a, c - a) + k * u.yx));
}
vec3 noise(vec2 p) { return noise(p, 4096.); }

/** How far inside the land a point is, in pixels. Negative is open water. */
float bare = 0.; // 1 where the nearest land is naked rock
float land(vec2 p, vec2 world) {
  float inside = -400., at = clamp(p.y / uSize.y, 0., 1.) * ${COAST - 1}.;
  int i = min(int(at), ${COAST - 2});
  inside = max(mix(uLeft[i], uLeft[i + 1], at - float(i)) - p.x, p.x - mix(uRight[i], uRight[i + 1], at - float(i)));
  bare = 0.;
  for (int k = 0; k < uCount; k++) {
    float here = abs(uIslands[k].z) - distance(p, uIslands[k].xy);
    if (here > inside) { inside = here; bare = step(uIslands[k].z, 0.); }
  }
  return inside + (noise(world * .045).x - .5) * 13. + (noise(world * .16).x - .5) * 5.;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPixels.y - gl_FragCoord.y) * uSize / uPixels;
  vec2 world = p - vec2(0, uScroll);
  vec3 sun = normalize(vec3(-.55, -.6, .75));
  float inside = land(p, world), t = uTime;

  // Three sizes of wave drift across each other; their slopes light the surface.
  vec2 slope = noise(world * .017 + vec2(t * .16, t * .1)).yz * .5
    + noise(world * .052 + vec2(-t * .3, t * .24)).yz * .34 + noise(world * .15 + vec2(t * .5, -t * .42)).yz * .2;
  float froth = noise(world * .11 + t * .12).x * .6 + noise(world * .31 - t * .2).x * .4;

  float foam = max(0., texture(uFoam, (p + vec2(0, -uFoamShift)) / uSize).a - .04);
  foam = foam * .3 + smoothstep(.95 - foam, 1.2 - foam, froth) * foam;

  float dark = 0.;
  if (uSwirl > 0.) {
    // A spiral of streaks turns about the middle, and the surface dips towards it.
    vec2 from = p - uSize * .5;
    float r = length(from), around = atan(from.y, from.x) / ${TAU};
    vec2 q = vec2(around * 20. + log(r + 20.) * 7. + uSpin * .5, r * .045 + uSpin * .35);
    vec3 streak = noise(q, 20.), fine = noise(q * vec2(3, 2.6), 60.);
    float reach = smoothstep(uSize.y * .72, 60., r);
    foam += smoothstep(.62, .95, streak.x * .72 + fine.x * .42) * (.16 + .5 * reach) * min(uSwirl, 2.);
    slope += from / (r + 40.) * reach * .8 + (fine.yz + streak.yz * .6) * reach * .22;
    dark = reach * .55;
  }

  vec3 n = normalize(vec3(-slope, 1));
  float depth = 1. - exp(min(inside, 0.) * .021), shade = dot(n, sun);
  vec3 c = mix(uShallow, uDeep, depth) * (.62 + .52 * shade) * (.86 + .28 * noise(world * .006 + t * .02).x) * (1. - dark);
  // Light nets on the shallow bottom, then sparks where a wave faces the sun.
  float net = 1. - abs(noise(world * .07 + slope * .6 + t * .16).x * 2. - 1.);
  c += uShallow * pow(net, 7.) * (1. - depth) * .5;
  c += vec3(1, .95, .8) * pow(max(dot(n, normalize(sun + vec3(0, 0, 1))), 0.), 46.) * smoothstep(.52, .8, froth) * .3;

  // Breakers walk up the shore and leave lace behind them.
  float swash = sin(inside * .2 - t * 1.5 + froth * 5.);
  foam += smoothstep(-34., -3., inside) * smoothstep(.1, .95, swash) * smoothstep(.3, .62, froth) * .75 + smoothstep(-6., -1., inside) * .75;
  c = mix(c, vec3(.9, .97, .97), clamp(foam, 0., .92));

  if (inside > -1.) {
    float e = 3., rock = bare;
    vec2 tilt = vec2(land(p + vec2(e, 0), world + vec2(e, 0)), land(p + vec2(0, e), world + vec2(0, e))) - inside;
    float up = smoothstep(9., 60., inside);
    vec3 grain = noise(world * .12), knobs = noise(world * .05);
    vec3 m = normalize(vec3(-tilt / e * mix(.9, .35, up) - (grain.yz * .3 + knobs.yz * .5) * max(rock * 1.3, smoothstep(6., 16., inside)), 1));
    vec3 ground = mix(uSand * (.55 + .5 * smoothstep(-1., 5., inside)), uGrass * (.75 + .5 * grain.x) * (.8 + .4 * knobs.x), smoothstep(8., 14., inside + (grain.x - .5) * 9.));
    ground = mix(ground, uSand * vec3(.5, .52, .56) * (.7 + .6 * grain.x), rock);
    c = mix(c, ground * (.35 + .85 * max(dot(m, sun), 0.)), smoothstep(-1., .8, inside));
  }
  color = vec4(c, 1);
}`;

const hex = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255);

/**
 * `deep`, `shallow`, `sand` and `grass` are #rrggbb. Call `wake` for anything that churns
 * the water, then `draw` once a frame. Without a working WebGL 2 the sea is flat but playable.
 */
export function createWater({ width, height, deep, shallow, sand = '#e2cd97', grass = '#6f9a5a' }) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  const foam = new OffscreenCanvas(Math.ceil(width / FOAM), Math.ceil(height / FOAM));
  const brush = foam.getContext('2d');
  brush.fillStyle = '#fff';
  let scrolled = 0, faded = 0;

  const wake = (x, y, size, strength = 0.5) => {
    brush.globalAlpha = strength;
    brush.beginPath();
    brush.arc(x / FOAM, y / FOAM, size / FOAM, 0, TAU);
    brush.fill();
  };
  const clear = () => brush.clearRect(0, 0, foam.width, foam.height);
  const plain = flat(width, height, deep, sand, grass);
  if (!gl) return { wake, clear, draw: plain };

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Drawing a plain sea:', gl.getProgramInfoLog(program));
    return { wake, clear, draw: plain };
  }
  gl.useProgram(program);
  const at = Object.fromEntries(['Size', 'Pixels', 'Time', 'Scroll', 'Swirl', 'Spin', 'FoamShift', 'Left', 'Right', 'Count', 'Islands', 'Deep', 'Shallow', 'Sand', 'Grass'].map(name => [name, gl.getUniformLocation(program, `u${name}`)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.uniform2f(at.Size, width, height);
  Object.entries({ Deep: deep, Shallow: shallow, Sand: sand, Grass: grass }).forEach(([name, value]) => gl.uniform3fv(at[name], hex(value)));

  // Water is soft, so it is painted below stage size, and smaller again on a slow machine.
  let scale = 0;
  const resize = to => {
    scale = to;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.Pixels, canvas.width, canvas.height);
  };
  resize(0.9);

  const left = new Float32Array(COAST), right = new Float32Array(COAST), islands = new Float32Array(ISLANDS * 3);
  let last = 0, slow = 0, then = 0, spin = 0;

  /** `left(y)` and `right(y)` give the coast; `islands` are { x, y, r, bare }; `swirl` is 0 to about 2. */
  function draw(ctx, time, scene = {}) {
    if (gl.isContextLost()) { plain(ctx, time, scene); return; }
    const { scroll = 0, islands: rocks = [], left: west, right: east, swirl = 0 } = scene;
    const now = performance.now(), spent = now - last;
    last = now;
    slow = spent > 24 && spent < 500 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 20 && scale > 0.3) { slow = 0; resize(scale * 0.65); }

    // Slide old foam along with the sea in whole texels, and let it fade in steps
    // large enough for 8-bit alpha to reach zero.
    const steps = Math.floor((scroll - scrolled) / FOAM);
    if (steps < 0 || steps > foam.height) scrolled = scroll;
    else if (steps) {
      brush.globalAlpha = 1;
      brush.globalCompositeOperation = 'copy';
      brush.drawImage(foam, 0, steps);
      scrolled += steps * FOAM;
    }
    if (now - faded > 90) {
      faded = now;
      brush.globalAlpha = 0.11;
      brush.globalCompositeOperation = 'destination-out';
      brush.fillRect(0, 0, foam.width, foam.height);
    }
    brush.globalCompositeOperation = 'source-over';
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, foam);

    for (let i = 0; i < COAST; i++) {
      const y = (i / (COAST - 1)) * height;
      left[i] = west ? west(y) : -400;
      right[i] = east ? east(y) : width + 400;
    }
    const count = Math.min(rocks.length, ISLANDS);
    for (let i = 0; i < count; i++) islands.set([rocks[i].x, rocks[i].y, rocks[i].bare ? -rocks[i].r : rocks[i].r], i * 3);
    gl.uniform1fv(at.Left, left);
    gl.uniform1fv(at.Right, right);
    gl.uniform3fv(at.Islands, islands);
    gl.uniform1i(at.Count, count);
    gl.uniform1f(at.Time, time * (calm ? 0.35 : 1));
    gl.uniform1f(at.Scroll, scroll);
    gl.uniform1f(at.FoamShift, scroll - scrolled);
    // Turning is summed step by step, so a change of strength never makes it jump.
    spin += Math.min(Math.max(time - then, 0), 0.1) * swirl * (calm ? 0.35 : 1);
    then = time;
    gl.uniform1f(at.Swirl, swirl);
    gl.uniform1f(at.Spin, spin);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.drawImage(canvas, 0, 0, width, height);
  }
  return { wake, clear, draw };
}

/** The plain sea used when WebGL 2 is missing. */
const flat = (width, height, deep, sand, grass) => (ctx, time, { islands = [], left, right } = {}) => {
  ctx.fillStyle = deep;
  ctx.fillRect(0, 0, width, height);
  for (const [color, inset] of [[sand, 0], [grass, 12]]) {
    ctx.fillStyle = color;
    for (const { x, y, r } of islands) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r - inset), 0, TAU); ctx.fill(); }
    for (const [edge, side] of [[left, 0], [right, width]]) {
      if (!edge) continue;
      ctx.beginPath();
      ctx.moveTo(side, 0);
      for (let y = 0; y <= height; y += 20) ctx.lineTo(edge(y) + (side ? inset : -inset), y);
      ctx.lineTo(side, height);
      ctx.fill();
    }
  }
};

/** Darken everything drawn so far to `tint`, then light the lamps: { x, y, r, color }. */
export function nightfall(ctx, width, height, tint, lamps = [], strength = 1) {
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = strength;
  if (strength > 0) for (const { x, y, r, color = 'amber' } of lamps) ctx.drawImage(halo(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

const HALO = { amber: '255, 184, 92', white: '205, 226, 255', red: '255, 92, 70', teal: '80, 235, 210' };
const halos = {};
function halo(name) {
  if (halos[name]) return halos[name];
  const layer = halos[name] = new OffscreenCanvas(128, 128), c = layer.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, alpha] of [[0, 0.9], [0.12, 0.5], [0.4, 0.16], [1, 0]]) g.addColorStop(stop, `rgba(${HALO[name]}, ${alpha})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return layer;
}
