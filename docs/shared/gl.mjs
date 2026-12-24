// A small WebGL 2 renderer for the 3D games: instanced solids, glowing sprites,
// point lights, one spotlight, fog and bloom. No dependencies.
//
// Each frame a game calls draw(), light(), glow() and streak() for whatever is
// visible, then render(). Nothing is kept between frames, so there is no scene
// graph to synchronize and nothing to dispose of.

// ------------------------------------------------------------------- math

/** 0xrrggbb as linear-light [r, g, b], optionally brighter than white. */
export const rgb = (hex, gain = 1) => [16, 8, 0].map(shift => (((hex >> shift) & 255) / 255) ** 2.2 * gain);
export const mixColor = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = v => { const l = Math.hypot(...v) || 1; return v.map(n => n / l); };

export function mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}

/** A placement: position, then yaw, pitch and roll, then scale. */
export function at(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
  const [cy, s1, cp, s2, cr, s3] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  return new Float32Array([
    (cy * cr + s1 * s2 * s3) * sx, cp * s3 * sx, (cy * s2 * s3 - s1 * cr) * sx, 0,
    (s1 * s2 * cr - cy * s3) * sy, cp * cr * sy, (s1 * s3 + cy * s2 * cr) * sy, 0,
    s1 * cp * sz, -s2 * sz, cy * cp * sz, 0,
    x, y, z, 1,
  ]);
}

/** Stretch a unit cube along the line from `a` to `b`. */
export function span(a, b, thick, wide = thick) {
  const d = b.map((v, i) => v - a[i]), length = Math.hypot(...d), x = d.map(v => v / length);
  const z = unit(cross(x, Math.abs(x[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), y = cross(z, x);
  return new Float32Array([...d, 0, ...y.map(v => v * thick), 0, ...z.map(v => v * wide), 0, ...a.map((v, i) => (v + b[i]) / 2), 1]);
}

function projection(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}

/** Inverse of a rotation plus translation. */
function rigidInverse(m) {
  const out = new Float32Array(16);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) out[c * 4 + r] = m[r * 4 + c];
  for (let r = 0; r < 3; r++) out[12 + r] = -(out[r] * m[12] + out[4 + r] * m[13] + out[8 + r] * m[14]);
  out[15] = 1;
  return out;
}

// ----------------------------------------------------------------- shapes
// A shape is a flat list of triangles: x y z nx ny nz for every corner.

const face = (...corners) => {
  const [a, b, c] = corners, n = unit(cross(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i])));
  const out = [];
  for (let i = 2; i < corners.length; i++) for (const p of [a, corners[i - 1], corners[i]]) out.push(...p, ...n);
  return out;
};

export function box(w = 1, h = w, d = w) {
  const [x, y, z] = [w / 2, h / 2, d / 2];
  const p = (a, b, c) => [a * x, b * y, c * z];
  return [
    face(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)), face(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)),
    face(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)), face(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)),
    face(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)), face(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)),
  ].flat();
}

/** Join two rings of points; `ring(i)` may return any closed outline. */
export function loft(rings, caps = true) {
  const out = [], n = rings[0].length;
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < n; i++) out.push(...face(rings[k - 1][i], rings[k - 1][(i + 1) % n], rings[k][(i + 1) % n], rings[k][i]));
  if (caps) out.push(...face(...[...rings[0]].reverse()), ...face(...rings.at(-1)));
  return out;
}

/** A tube standing on Y, with a bottom and a top radius. */
export const tube = (bottom, top, height, sides = 12) => loft([[bottom, -height / 2], [top || 1e-4, height / 2]].map(([r, y]) => Array.from({ length: sides }, (_, i) => {
  const a = -i / sides * Math.PI * 2;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
})));

export function torus(radius, thick, sides = 24, facets = 6) {
  const rings = Array.from({ length: sides + 1 }, (_, i) => Array.from({ length: facets }, (__, k) => {
    const a = i / sides * Math.PI * 2, b = k / facets * Math.PI * 2, r = radius + Math.cos(b) * thick;
    return [Math.cos(a) * r, Math.sin(b) * thick, Math.sin(a) * r];
  }));
  return loft(rings, false);
}

export function ball(radius, sides = 12, stacks = 8) {
  const point = (i, k) => { const a = -i / sides * Math.PI * 2, b = k / stacks * Math.PI - Math.PI / 2; return [Math.cos(a) * Math.cos(b) * radius, Math.sin(b) * radius, Math.sin(a) * Math.cos(b) * radius]; };
  const out = [];
  for (let k = 0; k < stacks; k++) for (let i = 0; i < sides; i++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = point(i + u, k + v); out.push(...p, ...p.map(n => n / radius)); }
  return out;
}

export const gem = (radius, height = radius) => {
  const rim = [[radius, 0, 0], [0, 0, -radius], [-radius, 0, 0], [0, 0, radius]];
  return rim.flatMap((p, i) => [...face(p, rim[(i + 1) % 4], [0, height, 0]), ...face(rim[(i + 1) % 4], p, [0, -height, 0])]);
};

/** A level sheet of `cells` by `cells` quads, for water. */
export function sheet(size, cells) {
  const out = [], step = size / cells;
  for (let i = 0; i < cells; i++) for (let k = 0; k < cells; k++) {
    const [x, z] = [i * step - size / 2, k * step - size / 2];
    out.push(...face([x, 0, z], [x, 0, z + step], [x + step, 0, z + step], [x + step, 0, z]));
  }
  return out;
}

// ---------------------------------------------------------------- shaders

const FRAME = /* glsl */`#version 300 es
precision highp float; precision highp int;
uniform mat4 uView, uProjection;
uniform vec3 uEye, uSkyLight, uGroundLight, uSunDir, uSunColor, uFogColor;
uniform vec4 uLights[32];     // position and range, then color
uniform vec4 uSpot[3];        // position, direction with cosine of the edge, color with range
uniform float uTime, uFog;
uniform int uLightCount;
float hash(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fogAt(float d) { return 1. - exp(-d * d * uFog * uFog); }
vec3 spotAt(vec3 p, vec3 n) {
  vec3 to = uSpot[0].xyz - p; float d = length(to); to /= d;
  float cone = smoothstep(uSpot[1].w, mix(uSpot[1].w, 1., .35), dot(-to, uSpot[1].xyz));
  return uSpot[2].rgb * cone * max(dot(n, to), 0.) / (1. + pow(d / uSpot[2].w, 2.));
}
vec3 lit(vec3 p, vec3 n, vec3 albedo, float gloss) {
  vec3 v = normalize(uEye - p), light = mix(uGroundLight, uSkyLight, n.y * .5 + .5) + uSunColor * max(dot(n, uSunDir), 0.), shine = vec3(0);
  float power = mix(8., 90., gloss);
  shine += uSunColor * pow(max(dot(n, normalize(uSunDir + v)), 0.), power);
  for (int i = 0; i < uLightCount; i++) {
    vec4 l = uLights[i * 2]; vec3 to = l.xyz - p; float d = length(to); to /= d;
    float fall = pow(clamp(1. - pow(d / l.w, 4.), 0., 1.), 2.) / (1. + d * d * .35);
    vec3 c = uLights[i * 2 + 1].rgb * fall;
    light += c * max(dot(n, to), 0.);
    shine += c * pow(max(dot(n, normalize(to + v)), 0.), power);
  }
  light += spotAt(p, n);
  float rim = pow(1. - max(dot(n, v), 0.), 4.);
  return albedo * light + shine * gloss * 1.6 + uSkyLight * rim * gloss * .6;
}
`;

const SOLID_VERTEX = /* glsl */`
layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aColor; layout(location=3) in float aKind;
layout(location=4) in mat4 iPlace; layout(location=8) in vec4 iTint;
out vec3 vWorld, vNormal; out vec4 vColor; flat out float vKind;
void main() {
  mat3 m = mat3(iPlace);
  vWorld = (iPlace * vec4(aPosition, 1)).xyz;
  vNormal = m * (aNormal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
  vColor = vec4(aColor.rgb * iTint.rgb, aColor.a + iTint.a); vKind = aKind;
  gl_Position = uProjection * uView * vec4(vWorld, 1);
}`;

const solidFragment = surface => /* glsl */`
in vec3 vWorld, vNormal; in vec4 vColor; flat in float vKind; out vec4 color;
void surface(int kind, vec3 p, inout vec3 n, inout vec3 albedo, inout float gloss, inout float glow) { ${surface} }
void main() {
  vec3 n = normalize(vNormal), albedo = vColor.rgb; float gloss = .25, glow = vColor.a;
  surface(int(vKind + .5), vWorld, n, albedo, gloss, glow);
  vec3 c = lit(vWorld, n, albedo, gloss) + albedo * glow;
  color = vec4(mix(c, uFogColor, fogAt(distance(uEye, vWorld)) * (1. - min(glow * .08, .6))), 1);
}`;

const SPRITE_VERTEX = /* glsl */`
layout(location=0) in vec3 iFrom; layout(location=1) in vec3 iTo; layout(location=2) in float iWidth; layout(location=3) in vec4 iColor;
out vec2 vUv; out vec4 vColor; flat out float vLine;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec4 a = uView * vec4(iFrom, 1), b = uView * vec4(iTo, 1);
  vec3 along = b.xyz - a.xyz; vLine = step(.0001, dot(along, along));
  vec4 p = a;
  if (vLine > .5) { p = mix(a, b, q.x * .5 + .5); p.xyz += normalize(cross(along, p.xyz) + vec3(1e-6)) * q.y * iWidth; } else p.xy += q * iWidth;
  vUv = q; vColor = iColor;
  float d = length(p.xyz); vColor *= 1. - fogAt(d) * .85;
  gl_Position = uProjection * p;
}`;
const SPRITE_FRAGMENT = /* glsl */`
in vec2 vUv; in vec4 vColor; flat in float vLine; out vec4 color;
void main() { float r = vLine > .5 ? abs(vUv.y) : length(vUv); float a = max(1. - r, 0.); color = vColor * a * a; }`;

const SCREEN_VERTEX = /* glsl */`#version 300 es
out vec2 vUv; void main() { vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(vUv * 2. - 1., 0, 1); }`;
const SCREEN = /* glsl */`#version 300 es
precision highp float; in vec2 vUv; out vec4 color; uniform sampler2D uImage; uniform vec2 uTexel;`;
const DOWN = `${SCREEN} uniform float uThreshold; void main() { vec3 c = vec3(0); for (int i = 0; i < 4; i++) c += min(texture(uImage, vUv + uTexel * (vec2(i & 1, i >> 1) * 2. - 1.)).rgb, vec3(24)); c *= .25; float l = max(c.r, max(c.g, c.b)); color = vec4(c * max(l - uThreshold, 0.) / max(l, 1e-4), 1); }`;
const UP = `${SCREEN} void main() { vec3 c = texture(uImage, vUv).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(uImage, vUv + uTexel * o).rgb + texture(uImage, vUv + uTexel * (i < 2 ? vec2(o.x, 0) : vec2(0, o.x))).rgb * 2.; } color = vec4(c / 16., 1); }`;
const FINISH = `${SCREEN} uniform sampler2D uBloom; uniform float uExposure, uBloomGain, uVignette, uTime; uniform vec4 uWash;
void main() {
  vec3 c = (texture(uImage, vUv).rgb + texture(uBloom, vUv).rgb * uBloomGain) * uExposure;
  vec2 q = vUv - .5; c *= 1. - dot(q, q) * uVignette;
  c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = mix(pow(c, vec3(1. / 2.2)), uWash.rgb, uWash.a);
  color = vec4(c + (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160., 1);
}`;

// --------------------------------------------------------------- renderer

const FLOATS = 11, PLACE = 20, SPRITE = 11, MAX_LIGHTS = 16;

export function createView(canvas, { surface = '', maxScale = 2 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL 2');
  const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const format = hdr ? gl.RGBA16F : gl.RGBA8;
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));

  function program(vertex, fragment) {
    const id = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(id, shader);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
    const types = {};
    for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name, type } = gl.getActiveUniform(id, i);
      types[name.replace('[0]', '')] = [gl.getUniformLocation(id, name), type];
    }
    return { id, types };
  }
  const setters = {
    [gl.FLOAT]: (l, v) => gl.uniform1f(l, v), [gl.INT]: (l, v) => gl.uniform1i(l, v), [gl.SAMPLER_2D]: (l, v) => gl.uniform1i(l, v),
    [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v), [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v), [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v),
    [gl.FLOAT_MAT4]: (l, v) => gl.uniformMatrix4fv(l, false, v),
  };
  function use({ id, types }, values) {
    gl.useProgram(id);
    for (const [name, value] of Object.entries(values)) if (types[name]) setters[types[name][1]](types[name][0], value);
  }

  const solids = program(FRAME + SOLID_VERTEX, FRAME + solidFragment(surface));
  const sprites = program(FRAME + SPRITE_VERTEX, FRAME + SPRITE_FRAGMENT);
  const [down, up, finish] = [DOWN, UP, FINISH].map(source => program(SCREEN_VERTEX, source));

  const attribute = (index, size, stride, offset, divisor = 0) => {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(index, divisor);
  };
  const buffer = (data, usage) => { const id = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, id); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, usage); return id; };

  const meshes = [];
  const grow = (list, need) => { if (need <= list.data.length) return; const old = list.data; list.data = new Float32Array(need * 2); list.data.set(old); };

  /** Merge parts into one mesh. A part is [shape, placement, color, { glow, kind }]. */
  function mesh(parts) {
    const data = new Float32Array(parts.reduce((n, [shape]) => n + shape.length / 6 * FLOATS, 0));
    let o = 0;
    for (const [shape, m = at(0, 0, 0), color = [1, 1, 1], { glow = 0, kind = 0 } = {}] of parts) {
      const scale = [0, 4, 8].map(c => m[c] ** 2 + m[c + 1] ** 2 + m[c + 2] ** 2);
      for (let i = 0; i < shape.length; i += 6) {
        const n = [0, 1, 2].map(k => shape[i + 3 + k] / scale[k]);
        for (let r = 0; r < 3; r++) data[o + r] = m[r] * shape[i] + m[4 + r] * shape[i + 1] + m[8 + r] * shape[i + 2] + m[12 + r];
        data.set(unit([0, 1, 2].map(r => m[r] * n[0] + m[4 + r] * n[1] + m[8 + r] * n[2])), o + 3);
        data.set(color, o + 6);
        data[o + 9] = glow;
        data[o + 10] = kind;
        o += FLOATS;
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer(data, gl.STATIC_DRAW);
    attribute(0, 3, FLOATS, 0); attribute(1, 3, FLOATS, 3); attribute(2, 4, FLOATS, 6); attribute(3, 1, FLOATS, 10);
    const places = buffer();
    for (let c = 0; c < 4; c++) attribute(4 + c, 4, PLACE, c * 4, 1);
    attribute(8, 4, PLACE, 16, 1);
    const made = { vao, places, size: data.length / FLOATS, count: 0, data: new Float32Array(PLACE * 4) };
    meshes.push(made);
    return made;
  }

  const spriteVao = gl.createVertexArray();
  gl.bindVertexArray(spriteVao);
  const spriteBuffer = buffer();
  attribute(0, 3, SPRITE, 0, 1); attribute(1, 3, SPRITE, 3, 1); attribute(2, 1, SPRITE, 6, 1); attribute(3, 4, SPRITE, 7, 1);
  const spriteList = { data: new Float32Array(SPRITE * 512), count: 0 };
  const blank = gl.createVertexArray();

  let targets = [], width = 0, height = 0, scale = maxScale, slow = 0, last = 0;
  const texture = (w, h) => {
    const image = gl.createTexture(), frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
    return { image, frame, w, h };
  };
  let sharp, sharpParts = [];
  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, scale);
    const w = Math.max(2, Math.round(canvas.clientWidth * ratio)), h = Math.max(2, Math.round(canvas.clientHeight * ratio));
    if (w === width && h === height) return;
    [width, height] = [canvas.width, canvas.height] = [w, h];
    for (const t of targets) { gl.deleteTexture(t.image); gl.deleteFramebuffer(t.frame); }
    sharpParts.forEach(part => gl.deleteRenderbuffer(part));
    if (sharp) gl.deleteFramebuffer(sharp);
    targets = [texture(w, h)];
    for (let i = 1; i < 6 && Math.min(w, h) >> i > 8; i++) targets.push(texture(w >> i, h >> i));
    sharp = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sharp);
    sharpParts = [[format, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([kind, slot]) => {
      const part = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, part);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, part);
      return part;
    });
  }

  /** Lower the resolution when frames run long, so play stays smooth on weak hardware. */
  function pace(now) {
    const took = now - last;
    last = now;
    if (took > 200) return;
    slow = took > 21 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && scale > 0.6) { scale = Math.max(0.6, Math.min(scale, devicePixelRatio || 1) * 0.82); slow = 0; }
  }

  function pass(shader, from, to, values) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    gl.viewport(0, 0, to?.w ?? width, to?.h ?? height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.image);
    use(shader, { uImage: 0, uTexel: [1 / from.w, 1 / from.h], ...values });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const lights = [], customs = [];
  const view = {
    gl, mesh,
    eye: [0, 2, 0], yaw: 0, pitch: 0, roll: 0, fov: 1.2, near: 0.05, far: 200,
    sky: rgb(0x445566), ground: rgb(0x111111), sunDir: [0, 1, 0], sun: [0, 0, 0], fog: [0, 0, 0], fogDensity: 0.03,
    spot: { from: [0, 0, 0], to: [0, 0, -1], edge: 2, color: [0, 0, 0], range: 1 },
    exposure: 1, bloom: 0.5, threshold: 0.9, vignette: 0.7, wash: [0, 0, 0, 0],

    /** A custom full-screen (no mesh) or mesh shader that shares the frame's lights and fog. */
    shader: (fragment, vertex = 'out vec3 vRay; uniform vec4 uLens; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; vRay = transpose(mat3(uView)) * vec3(q * uLens.xy, -1); gl_Position = vec4(q, 1, 1); }') => program(FRAME + vertex, FRAME + fragment),
    paint: (shader, values = {}, shape = null, blend = false) => customs.push({ shader, values, shape, blend }),

    draw(shape, place, tint = [1, 1, 1], glow = 0) {
      const o = shape.count++ * PLACE;
      grow(shape, o + PLACE);
      shape.data.set(place, o);
      shape.data.set(tint, o + 16);
      shape.data[o + 19] = glow;
    },
    light: (x, y, z, color, range) => lights.push({ x, y, z, color, range }),
    /** A soft round light. `solid` from 0 (adds light) to 1 (covers, like smoke). */
    glow: (x, y, z, size, color, solid = 0) => view.streak([x, y, z], [x, y, z], size, color, solid),
    streak(a, b, size, color, solid = 0) {
      const o = spriteList.count++ * SPRITE;
      grow(spriteList, o + SPRITE);
      spriteList.data.set(a, o);
      spriteList.data.set(b, o + 3);
      spriteList.data[o + 6] = size;
      spriteList.data.set(color, o + 7);
      spriteList.data[o + 10] = solid;
    },

    render(time = 0) {
      pace(performance.now());
      resize();
      const { eye, spot } = view, aspect = width / height, camera = at(...eye, view.yaw, view.pitch, view.roll);
      const tall = Math.tan(view.fov / 2);
      const near = lights.map(l => ({ ...l, d: Math.hypot(l.x - eye[0], l.y - eye[1], l.z - eye[2]) - l.range })).sort((a, b) => a.d - b.d).slice(0, MAX_LIGHTS);
      const frame = {
        uView: rigidInverse(camera), uProjection: projection(view.fov, aspect, view.near, view.far), uEye: eye, uLens: [tall * aspect, tall, 0, 0],
        uSkyLight: view.sky, uGroundLight: view.ground, uSunDir: unit(view.sunDir), uSunColor: view.sun, uFogColor: view.fog, uFog: view.fogDensity, uTime: time,
        uLights: new Float32Array(near.flatMap(l => [l.x, l.y, l.z, l.range, ...l.color, 0]).concat(Array(MAX_LIGHTS * 8).fill(0)).slice(0, MAX_LIGHTS * 8)), uLightCount: near.length,
        uSpot: [...spot.from, 0, ...unit(spot.to.map((v, i) => v - spot.from[i])), spot.edge, ...spot.color, spot.range],
      };

      gl.bindFramebuffer(gl.FRAMEBUFFER, sharp);
      gl.viewport(0, 0, width, height);
      gl.clearColor(...view.fog, 1);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);

      use(solids, frame);
      for (const shape of meshes) {
        if (!shape.count) continue;
        gl.bindVertexArray(shape.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, shape.places);
        gl.bufferData(gl.ARRAY_BUFFER, shape.data.subarray(0, shape.count * PLACE), gl.DYNAMIC_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.size, shape.count);
        shape.count = 0;
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const { shader, values, shape, blend } of customs) {
        gl[blend ? 'enable' : 'disable'](gl.BLEND);
        gl.depthMask(!blend);
        gl.bindVertexArray(shape ? shape.vao : blank);
        use(shader, { ...frame, ...values });
        gl.drawArrays(gl.TRIANGLES, 0, shape ? shape.size : 3);
      }
      if (spriteList.count) {
        gl.enable(gl.BLEND);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        gl.bindVertexArray(spriteVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, spriteList.data.subarray(0, spriteList.count * SPRITE), gl.DYNAMIC_DRAW);
        use(sprites, frame);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spriteList.count);
      }
      lights.length = customs.length = spriteList.count = 0;

      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sharp);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets[0].frame);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(blank);
      for (let i = 1; i < targets.length; i++) pass(down, targets[i - 1], targets[i], { uThreshold: i === 1 ? view.threshold : 0 });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = targets.length - 1; i > 1; i--) pass(up, targets[i], targets[i - 1]);
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, targets[1].image);
      pass(finish, targets[0], null, { uBloom: 1, uExposure: view.exposure, uBloomGain: view.bloom, uVignette: view.vignette, uWash: view.wash, uTime: time % 10 });
    },

    /** Where a world point lands on the canvas, in CSS pixels, or null when behind the camera. */
    project([x, y, z]) {
      const v = rigidInverse(at(...view.eye, view.yaw, view.pitch, view.roll));
      const depth = -(v[2] * x + v[6] * y + v[10] * z + v[14]);
      if (depth <= view.near) return null;
      const f = 1 / Math.tan(view.fov / 2), w = canvas.clientWidth, h = canvas.clientHeight;
      return [w / 2 + (v[0] * x + v[4] * y + v[8] * z + v[12]) / depth * f * h / 2, h / 2 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / depth * f * h / 2, depth];
    },
  };
  return view;
}
