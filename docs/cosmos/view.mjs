// Draws the whole universe as one batch of rectangles. Each has a kind, and the shader paints it.
// Positions arrive as "where the middle of the screen is, seen from this body", which stays
// exact whether the body covers one pixel or a million.

export const KIND = { sky: 0, galaxy: 1, star: 2, planet: 3, orbit: 4, hole: 5 };
const FLOATS = 16, LIMIT = 12000;

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec4 body;   // middle of the screen in body units, body size in pixels, kind
layout(location=1) in vec4 color;
layout(location=2) in vec4 look;   // each kind reads these its own way
layout(location=3) in vec4 more;   // more.x is how far the rectangle reaches, in body units
uniform vec2 halfScreen;
out vec2 uv; flat out vec4 tint, a, b; flat out float size; flat out int kind;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec2 pixel = clamp((corner * more.x - body.xy) * body.z, -halfScreen - 2., halfScreen + 2.);
  uv = body.xy + pixel / body.z;
  tint = color; a = look; b = more; size = body.z; kind = int(body.w);
  gl_Position = vec4(pixel / halfScreen * vec2(1, -1), 0, 1);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; flat in vec4 tint, a, b; flat in float size; flat in int kind;
uniform float time; uniform vec4 layers; uniform vec2 pan;
out vec4 result;
const float TAU = 6.2831853;

float hash(ivec3 p) {
  uvec3 v = uvec3(p) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z;
  return float(v.x >> 8u) / 16777216.;
}
float noise(vec3 p) {
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p); f *= f * (3. - 2. * f);
  vec4 near = vec4(hash(i), hash(i + ivec3(1,0,0)), hash(i + ivec3(0,1,0)), hash(i + ivec3(1,1,0)));
  vec4 far = vec4(hash(i + ivec3(0,0,1)), hash(i + ivec3(1,0,1)), hash(i + ivec3(0,1,1)), hash(i + ivec3(1,1,1)));
  vec4 m = mix(near, far, f.z); vec2 n = mix(m.xz, m.yw, f.x);
  return mix(n.x, n.y, f.y);
}
float fbm(vec3 p, int octaves) {
  float sum = 0., gain = .5, total = 0.;
  for (int i = 0; i < octaves; i++) { sum += noise(p) * gain; total += gain; gain *= .5; p = p * 2.03 + 7.1; }
  return sum / total;
}
vec2 turn(vec2 p, float angle) { float c = cos(angle), s = sin(angle); return vec2(p.x * c + p.y * s, p.y * c - p.x * s); }

// Endless depth: layers of far stars that grow, fade and are replaced as you travel.
vec4 sky() {
  vec3 sum = vec3(.008, .011, .026);
  for (int i = 0; i < 3; i++) {
    float phase = layers.x + float(i) / 3., z = fract(phase), cell = 38. * exp2(z * 2.4);
    vec2 q = (uv + pan * (.3 + z)) / cell + float(int(floor(phase)) * 7 + i * 31);
    ivec2 id = ivec2(floor(q));
    float bright = hash(ivec3(id, 3)), show = sin(z * TAU * .5);
    vec2 at = fract(q) - .2 - .6 * vec2(hash(ivec3(id, 1)), hash(ivec3(id, 2)));
    sum += mix(vec3(1, .8, .62), vec3(.7, .82, 1), hash(ivec3(id, 4))) * show * pow(bright, 5.) * 1.5 * exp(-dot(at, at) * cell * cell * .9);
  }
  for (int i = 0; i < 2; i++) {
    float phase = layers.x * .8 + float(i) * .5, z = fract(phase);
    vec3 p = vec3((uv + pan * .4) * .0052 * exp2(-z * 1.7), floor(phase) * 9. + float(i) * 5.);
    float cloud = smoothstep(.42, .95, fbm(p + fbm(p * 1.7, 2) * .8, 4));
    sum += tint.rgb * cloud * sin(z * TAU * .5) * tint.a;
  }
  return vec4(sum, 1);
}

// The same arms as starlight() in universe.mjs, plus dust, knots of new stars and grain.
vec4 galaxy() {
  float seed = a.x, twist = a.y, arms = a.z, form = a.w;
  vec2 p = turn(uv, b.z); p.y /= b.y;
  float rho = length(p), light;
  if (rho > 1.) return vec4(0);
  if (size < 7.) return vec4(mix(vec3(1, .85, .68), tint.rgb, .4) * exp(-rho * 2.6) * tint.a, 0);
  float cloud = fbm(vec3(p * 5., seed), 5);
  vec3 color = mix(vec3(1, .8, .58), tint.rgb, smoothstep(.05, .45, rho)) ;
  if (form == 2.) { light = exp(-rho * 4.2) * 1.5; color = mix(vec3(1, .84, .64), vec3(1, .68, .5), rho); }
  else if (form == 3.) light = exp(-rho * 2.) * pow(cloud, 2.4) * 4.2;
  else {
    float curl = arms * (atan(p.y, p.x) - twist * log(rho + .08)) + (cloud - .5) * 2.2;
    float wave = .5 + .5 * cos(curl), lane = pow(.5 + .5 * cos(curl + 1.15), 5.) * smoothstep(.06, .22, rho);
    light = exp(-rho * 2.1) * (.1 + wave * wave * (.35 + cloud * 1.1)) + exp(-rho * rho * 44.) * 1.5;
    if (form == 1.) light += exp(-dot(p * vec2(4.2, 17.), p * vec2(4.2, 17.))) * .9;
    light *= 1. - lane * .75 * smoothstep(.35, .65, cloud);
    float knot = smoothstep(.7, .85, noise(vec3(p * 34., seed))) * wave * exp(-rho * 1.6);
    color = mix(color, vec3(1, .45, .6), min(1., knot * 1.4)); light += knot * .35;
  }
  float grain = hash(ivec3(ivec2(floor(p * 230.)), int(seed)));
  light *= 1. + (pow(grain, 14.) * 5. - .25) * smoothstep(50., 160., size) * smoothstep(1800., 500., size);
  light *= smoothstep(1., .6, rho);
  return vec4(color * light * tint.a, 0);
}

// uv runs to 1 at the edge of the glow; a.y is the radius of the disc itself.
vec4 star() {
  float r = length(uv), disc = a.y, real = disc * size;
  if (r > 1.) return vec4(0);
  float d = r / disc, surface = smoothstep(1.5, 9., real);
  float glow = pow(min(1., disc / max(r, .0001)), mix(1.45, 2.2, surface)) * pow(1. - r, 2.);
  float ray = max(exp(-abs(uv.y) * size * .9), exp(-abs(uv.x) * size * .9)) * pow(1. - r, 5.) * a.z * (1. - surface * .7);
  vec3 light = tint.rgb * (glow * mix(1., .75, surface) + ray) + vec3(exp(-d * d * 1.3)) * .8 * (1. - surface);
  if (a.w > 0.) {
    vec2 q = turn(uv, time * 2.2 + a.x); // a pulsar's two beams
    light += tint.rgb * exp(-abs(q.y) / (.012 + abs(q.x) * .09)) * pow(1. - r, 1.5) * .9;
  }
  if (d < 1. && surface > 0.) {
    float z = sqrt(1. - d * d); vec3 n = vec3(uv / disc, z);
    float boil = fbm(n * 5. + vec3(time * .06, 0, a.x), 5), spots = smoothstep(.66, .8, fbm(n * 2.2 + a.x, 3));
    vec3 face = tint.rgb * (.75 + .75 * z) * (.7 + boil * .8) * (1. - spots * .55) + vec3(1, .95, .85) * pow(z, 1.5) * .35;
    light = mix(light, face, surface * smoothstep(0., 1.5 / max(real, 1.), 1. - d));
  }
  return vec4(light * tint.a, 0);
}

vec3 land(float world, vec3 n, float seed, out float gloss, out float lit) {
  gloss = 0.; lit = 0.;
  vec3 p = n * 2.1 + seed; float h = fbm(p, 6), cold = abs(n.y);
  if (world == 3.) { // gas: bands dragged sideways by their own weather
    float swirl = fbm(vec3(n.x * 2., n.y * 7., n.z * 2.) + seed, 4), band = sin(n.y * 13. + swirl * 5. + seed);
    vec3 pale = mix(vec3(.93, .84, .68), vec3(.66, .78, .9), step(.5, fract(seed * 3.7)));
    vec3 deep = mix(vec3(.62, .36, .22), vec3(.25, .4, .66), step(.5, fract(seed * 3.7)));
    vec3 c = mix(deep, pale, .5 + .5 * band) * (.8 + swirl * .4);
    vec2 eye = vec2(n.x - .25, (n.y - .3) * 2.1); float storm = length(eye);
    return mix(c, vec3(.86, .4, .26) * (.75 + .5 * sin(storm * 60. - swirl * 9.) * .3), smoothstep(.24, .15, storm) * step(0., n.z));
  }
  if (world == 2.) {
    float sea = smoothstep(.535, .52, h), ice = smoothstep(.78, .86, cold + (h - .5) * .4);
    vec3 ground = mix(mix(vec3(.2, .36, .13), vec3(.5, .42, .24), smoothstep(.55, .68, h)), vec3(.88), smoothstep(.69, .76, h));
    float cloud = smoothstep(.5, .72, fbm(n * 3. + vec3(time * .012, seed, time * .006), 5));
    gloss = sea * (1. - ice) * (1. - cloud); lit = (1. - sea) * (1. - ice) * smoothstep(.62, .72, noise(n * 34. + seed)) * smoothstep(.6, .5, h);
    vec3 water = mix(vec3(.015, .07, .2), vec3(.05, .28, .4), smoothstep(.4, .53, h));
    return mix(mix(mix(ground, water, sea), vec3(.9, .95, 1), ice), vec3(1), cloud * .85);
  }
  if (world == 5.) { // lava: glowing cracks where the noise folds
    float crack = 1. - smoothstep(.0, .07, abs(fbm(p * 1.6, 5) - .5)); lit = crack * (.5 + h);
    return vec3(.09, .07, .07) + h * .1;
  }
  if (world == 4.) { float crack = 1. - smoothstep(0., .025, abs(fbm(p * 1.3, 5) - .5)); gloss = .35; return mix(mix(vec3(.62, .76, .88), vec3(.95, .98, 1), h * 1.3), vec3(.22, .46, .68), crack * .75); }
  if (world == 1.) return mix(mix(vec3(.5, .25, .13), vec3(.88, .62, .36), smoothstep(.3, .68, h + sin(n.y * 9. + h * 8.) * .06)), vec3(.95, .9, .85), smoothstep(.88, .95, cold + h * .1));
  float pit = 0.; vec3 q = n * 5. + seed; // barren: craters are round dents in a grid
  for (int i = 0; i < 2; i++) { vec3 f = fract(q) - .5; float d = length(f) * (2.2 + hash(ivec3(floor(q))) * 2.); pit += smoothstep(1., .8, d) * -.16 + smoothstep(.2, 0., abs(d - 1.)) * .12; q = q * 2.3 + 4.; }
  return vec3(.46, .43, .4) * (.5 + h) + pit;
}

// uv is in planet radii. Light comes from the star's direction, b.yz.
vec4 planet() {
  float r = length(uv), seed = a.x, world = a.y, ringed = a.z, living = a.w, edge = 1.5 / size;
  vec3 sun = normalize(vec3(b.yz, .42)), air = world == 2. ? vec3(.35, .62, 1) : world == 5. ? vec3(1, .35, .1) : world == 3. ? vec3(.8, .75, .65) : world == 1. ? vec3(.9, .6, .4) : vec3(.5, .65, .8);
  float thin = world == 0. ? .12 : world == 4. ? .4 : 1.;
  vec4 sum = vec4(0);
  if (r < 1.) {
    vec3 n = vec3(uv, sqrt(1. - r * r)), m = n;
    m.xy = turn(m.xy, .35); m.xz = turn(m.xz, time * .05 + seed); // tilted, and turning
    float gloss, lit, day = dot(n, sun), light = smoothstep(-.08, .9, day);
    vec3 c = land(world, m, seed, gloss, lit) * (light * tint.rgb * 1.25 + .012);
    c += gloss * pow(max(0., dot(reflect(-sun, n), vec3(0, 0, 1))), 26.) * tint.rgb * .8;
    if (world == 5.) c += vec3(1, .32, .06) * lit * 1.3;
    if (living > 0.) c += vec3(1, .74, .36) * lit * smoothstep(.06, -.12, day) * 1.2;
    c += air * pow(1. - n.z, 3.) * smoothstep(-.25, .5, day) * .75 * thin;
    sum = vec4(c, 1) * smoothstep(0., edge, 1. - r);
  } else {
    float halo = exp(-(r - 1.) * 16.) * smoothstep(-.5, .8, dot(uv / r, sun.xy)) * thin;
    sum = vec4(air * halo * .55, 0) * smoothstep(1.25, 1.1, r);
  }
  if (ringed > 0.) {
    vec2 q = turn(uv, .35 + seed); q.y /= .3; float ring = length(q);
    if (ring > 1.3 && ring < 2.35 && (r > 1. || q.y > 0.)) {
      float grain = noise(vec3(ring * 16., seed, 0)) * .65 + noise(vec3(ring * 70., seed, 1)) * .35;
      float cover = smoothstep(1.3, 1.38, ring) * smoothstep(2.35, 2.25, ring) * smoothstep(.2, .55, grain) * .9;
      cover *= 1. - .85 * smoothstep(.05, .02, abs(ring - 1.93));
      float shade = dot(uv, sun.xy) < 0. && abs(uv.x * sun.y - uv.y * sun.x) < length(sun.xy) ? .12 : 1.;
      sum = mix(sum, vec4(mix(vec3(.62, .5, .38), vec3(.95, .88, .76), grain) * tint.rgb * shade, 1), cover);
    }
  }
  return sum * tint.a;
}

// a.y is where the planet is on its orbit, so the line can trail behind it. a.w draws asteroids.
vec4 orbit() {
  vec2 p = turn(uv, b.z); p.y /= b.y;
  float ring = length(p), angle = atan(p.y, p.x);
  if (a.w > 0.) {
    vec2 grid = vec2((angle / TAU + .5) * 620. + time * .12, ring * 60.); ivec2 id = ivec2(floor(grid)); id.x %= 620;
    float rock = hash(ivec3(id, 5)), d = length((fract(grid) - .5) * vec2(1, .8));
    return vec4(tint.rgb * step(.45, rock) * smoothstep(.12 + rock * .22, .05, d) * smoothstep(.075, .02, abs(ring - 1.)) * tint.a * (.4 + rock * .6), 0);
  }
  float line = 1. - smoothstep(.2, 1.4, abs(ring - 1.) / fwidth(ring)), behind = fract((a.y - angle) / TAU);
  return vec4(tint.rgb * line * (.16 + .7 * pow(1. - behind, 3.)) * tint.a, 0);
}

// uv is in shadow radii: a dark disc, the light bent round it, and matter falling in.
vec4 hole() {
  float r = length(uv);
  vec2 p = turn(uv, .22), q = vec2(p.x, p.y / .2); float ring = length(q);
  float whirl = fbm(vec3(ring * 2.6, turn(q / max(ring, .01), -time * 2.2 / ring) * 1.8), 4);
  float disc = smoothstep(1.7, 2.1, ring) * smoothstep(6.2, 2.4, ring) * (.35 + whirl * 1.3);
  float toward = 1. + .75 * -p.x / max(length(p), .01); // the side coming at you is brighter
  float bent = exp(-pow((r - 1.45 - whirl * .12) / .24, 2.)) * smoothstep(1.2, -.9, p.y) * (.4 + whirl);
  float rim = exp(-pow((r - 1.08) * 26., 2.));
  vec3 hot = mix(vec3(1, .36, .1), vec3(1, .9, .72), smoothstep(4.5, 1.8, ring));
  vec3 light = (hot * bent * 1.1 + vec3(1, .85, .65) * rim) * toward * step(1., r);
  float front = disc * (p.y > 0. || r > 1. ? 1. : 0.);
  light += hot * front * toward * 1.2 + vec3(1, .55, .25) * .06 * smoothstep(7., 1., r);
  return vec4(light, max(step(r, 1.02), min(1., front))) * tint.a * smoothstep(7., 6., r);
}

void main() {
  vec4 c = kind == 0 ? sky() : kind == 1 ? galaxy() : kind == 2 ? star() : kind == 3 ? planet() : kind == 4 ? orbit() : hole();
  if (kind == 0) c.rgb += (hash(ivec3(gl_FragCoord.xy, 9)) - .5) / 255.; // hides banding in the dark
  result = c;
}`;

/** Returns a painter for the canvas, or null where WebGL 2 is missing. */
export function createView(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = Object.fromEntries(['halfScreen', 'time', 'layers', 'pan'].map(name => [name, gl.getUniformLocation(program, name)]));
  const data = new Float32Array(LIMIT * FLOATS);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let count = 0, width = 1, height = 1;
  return {
    resize(w, h, ratio) { width = w; height = h; canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); gl.viewport(0, 0, canvas.width, canvas.height); },
    /** Adds a body centered at x, y (pixels from the middle of the screen). */
    add(kind, x, y, size, color, alpha, look, more) {
      const i = count * FLOATS, reach = more[0] * size;
      if (count >= LIMIT || Math.abs(x) - reach > width / 2 || Math.abs(y) - reach > height / 2) return;
      count++;
      data[i] = -x / size; data[i + 1] = -y / size; data[i + 2] = size; data[i + 3] = kind;
      data.set(color, i + 4); data[i + 7] = alpha; data.set(look, i + 8); data.set(more, i + 12);
    },
    draw(time, depth, panX, panY) {
      gl.uniform2f(at.halfScreen, width / 2, height / 2);
      gl.uniform1f(at.time, time);
      gl.uniform4f(at.layers, depth, 0, 0, 0);
      gl.uniform2f(at.pan, panX, panY);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * FLOATS);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      count = 0;
    },
  };
}
