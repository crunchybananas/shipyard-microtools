// Night sky and open water. Both read the same light, so they always agree.

/** Water height, used to float the ships. Must match the shader below. */
export const swell = (x, z, t, rough) => rough * (Math.sin(x * 0.05 + t * 0.9) + 0.8 * Math.sin(z * 0.043 - t * 0.7 + 1.3) + 1.2 * Math.sin((x + z) * 0.021 + t * 0.5));

const HEAVENS = /* glsl */`
uniform float uDawn, uFlash, uCloud, uAurora; uniform vec3 uMoon;
/** Curtains of northern light, hung around the horizon and folded by noise. */
vec3 aurora(vec3 d) {
  vec3 c = vec3(0); vec2 w = normalize(d.xz + 1e-5); float t = uTime;
  for (int i = 0; i < 3; i++) {
    float k = float(i), h = d.y - (.07 + k * .1 + .16 * noise(w * 2.6 + k * 5. + t * .04));
    float folds = .3 + .7 * noise(w * 34. + 5. * noise(w * 6. + t * .09 + k) + vec2(t * .25, k));
    c += mix(vec3(.12, .95, .5), vec3(.5, .2, .85), clamp(h * 4.2, 0., 1.)) * smoothstep(0., .03, h) * exp(-max(h, 0.) * 7.) * folds * smoothstep(.3, .72, noise(w * 1.9 + k * 9. - t * .025));
  }
  return c;
}
vec3 heavens(vec3 d) {
  float up = max(d.y, 0.);
  vec3 night = mix(vec3(.035, .062, .115), vec3(.004, .008, .022), pow(up, .45));
  vec3 day = mix(vec3(1.05, .52, .26), vec3(.12, .26, .5), pow(up, .4)) + vec3(1.2, .45, .12) * pow(max(dot(d, normalize(vec3(.35, .03, -1))), 0.), 14.);
  float near = max(dot(d, uMoon), 0.);
  night += vec3(.16, .21, .33) * pow(near, 40.) * (1. - uCloud * .7) + vec3(.05, .07, .12) * pow(near, 6.);
  if (uAurora > .01) night += aurora(vec3(d.x, up, d.z)) * uAurora * .5;
  return mix(night, day, uDawn) + vec3(.4, .48, .7) * uFlash * (.35 + up);
}`;

export const SKY = /* glsl */`
in vec3 vRay; out vec4 color; ${HEAVENS}
void main() {
  vec3 d = normalize(vRay); vec3 c = heavens(d);
  float moon = smoothstep(.99955, .9997, dot(d, uMoon));
  vec2 grid = d.xz / (d.y + .35) * 170., cell = floor(grid);
  float pickStar = hash(cell), star = step(.985, pickStar) * smoothstep(.22, 0., length(fract(grid) - .3 - .4 * vec2(hash(cell + 3.), hash(cell + 9.))));
  star *= (.55 + .45 * sin(uTime * 2.3 + pickStar * 900.)) * smoothstep(.02, .3, d.y);
  vec2 q = d.xz / (d.y + .12) * 1.4 + uTime * .006;
  float cloud = smoothstep(.62 - uCloud * .45, 1., noise(q) * .6 + noise(q * 2.3 + 4.) * .3 + noise(q * 5.1) * .16) * smoothstep(.0, .12, d.y);
  c += (star * vec3(.8, .88, 1.) * 1.4 + moon * vec3(2.4, 2.5, 2.7) * (.8 + .2 * noise(d.xy * 90.))) * (1. - cloud) * (1. - uDawn);
  c = mix(c, heavens(vec3(d.x, .12, d.z)) * mix(.7, 1.15, uDawn) + uFlash * .2, cloud * .8);
  color = vec4(mix(c, uFogColor, smoothstep(.09 + uFog * 18., -.01, d.y)), 1);
}`;

export const SEA_VERTEX = /* glsl */`
layout(location=0) in vec3 aPosition; uniform float uRough; out vec3 vWorld, vNormal;
void main() {
  vec3 p = aPosition; float t = uTime;
  vec2 a = vec2(.05, 0), b = vec2(0, .043), c = vec2(.021);
  float x = dot(p.xz, a) + t * .9, y = dot(p.xz, b) - t * .7 + 1.3, z = dot(p.xz, c) + t * .5;
  p.y = uRough * (sin(x) + .8 * sin(y) + 1.2 * sin(z));
  vec2 slope = uRough * (a * cos(x) + b * .8 * cos(y) + c * 1.2 * cos(z));
  vWorld = p; vNormal = vec3(-slope.x, 1, -slope.y); gl_Position = uProjection * uView * vec4(p, 1);
}`;

export const SEA = /* glsl */`
in vec3 vWorld, vNormal; out vec4 color; uniform float uRough; ${HEAVENS}
void main() {
  vec3 v = uEye - vWorld; float d = length(v); v /= d;
  vec2 p = vWorld.xz; float fine = exp(-d * .006), t = uTime;
  vec2 ripple = vec2(noise(p * .22 + t * .5) - noise(p * .22 + vec2(1.4, 0) + t * .5), noise(p * .27 - t * .4) - noise(p * .27 + vec2(0, 1.4) - t * .4)) * (.2 + .5 * fine)
    + (vec2(noise(p * .9 - t), noise(p * .9 + 7. + t)) - .5) * .35 * fine;
  vec3 n = normalize(vNormal + vec3(ripple.x, 0, ripple.y) * (.6 + uRough * .4));
  vec3 r = reflect(-v, n); r.y = abs(r.y);
  float fresnel = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.);
  vec3 deep = mix(vec3(.004, .014, .022), vec3(.03, .1, .12), uDawn);
  vec3 c = mix(deep, heavens(r), fresnel * .85);
  c += vec3(.75, .85, 1.1) * pow(max(dot(r, uMoon), 0.), 160.) * 2.2 * (1. - uCloud * .8) * (1. - uDawn);
  // The lamp rakes the water: it catches the near side of every wave.
  vec3 lamp = spotAt(vWorld, normalize(uSpot[0].xyz - vWorld)) * 2.2;
  c += lamp * (vec3(.05, .1, .11) + .35 * pow(max(dot(n, normalize(v + normalize(uSpot[0].xyz - vWorld) * .9)), 0.), 30.) * noise(p * .7 + t));
  float crest = smoothstep(.62, .9, noise(p * .11 + t * .12) * (.4 + uRough * .35) + noise(p * .6 - t * .2) * .3);
  float shore = smoothstep(56., 34., length(p) + noise(p * .3 + t * .6) * 14.) * (.5 + .5 * noise(p * .8 - t));
  c += (crest * .4 + shore) * (vec3(.06, .08, .1) + heavens(vec3(0, .3, 0)) * .8 + lamp * .5);
  color = vec4(mix(c, uFogColor, fogAt(d)), 1);
}`;
