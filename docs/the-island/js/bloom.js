// The island's whole post chain: scene (HDR, antialiased) → bright pass → a soft
// pyramid of halves → tone mapping. Four small shaders in place of three.js's
// EffectComposer, RenderPass, UnrealBloomPass and OutputPass.
import * as THREE from 'three';

const LEVELS = 5;
const TRIANGLE = new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  .setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));

const pass = (uniforms, body, options) => new THREE.ShaderMaterial({
  uniforms: Object.fromEntries(Object.entries({ map: null, ...uniforms }).map(([name, value]) => [name, { value }])),
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D map; ${body}`,
  depthTest: false, depthWrite: false, ...options,
});

/**
 * `clamp` bounds what one pixel may feed the blur. Above it a highlight still blooms, it
 * just cannot light the room: the chart table's brass mirrors a 3.5-intensity sun (#147).
 */
export function createBloom(renderer, scene, camera, { strength, radius, threshold, clamp }) {
  const target = (samples = 0) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: samples > 0, samples });
  const frame = target(4), bright = target();
  const downs = Array.from({ length: LEVELS }, () => target()), ups = Array.from({ length: LEVELS - 1 }, () => target());
  const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(TRIANGLE);
  quad.frustumCulled = false;

  const highPass = pass({ threshold, limit: clamp }, `uniform float threshold, limit;
    void main() {
      vec3 color = texture2D(map, vUv).rgb;
      float luma = dot(color, vec3(.2126, .7152, .0722));
      gl_FragColor = vec4(min(color * smoothstep(threshold, threshold + .01, luma), vec3(limit)), 1.);
    }`);
  // Thirteen taps in overlapping boxes: small bright things do not shimmer as they move.
  const shrink = pass({ texel: new THREE.Vector2() }, `uniform vec2 texel;
    vec3 tap(float x, float y) { return texture2D(map, vUv + texel * vec2(x, y)).rgb; }
    void main() {
      vec3 inner = tap(-1., -1.) + tap(1., -1.) + tap(-1., 1.) + tap(1., 1.);
      vec3 edges = tap(-2., 0.) + tap(2., 0.) + tap(0., -2.) + tap(0., 2.);
      vec3 corners = tap(-2., -2.) + tap(2., -2.) + tap(-2., 2.) + tap(2., 2.);
      gl_FragColor = vec4(inner * .125 + edges * .0625 + corners * .03125 + tap(0., 0.) * .125, 1.);
    }`);
  const grow = pass({ below: null, texel: new THREE.Vector2(), own: 1, under: 1 }, `uniform sampler2D below; uniform vec2 texel; uniform float own, under;
    vec3 tap(float x, float y) { return texture2D(below, vUv + texel * vec2(x, y)).rgb; }
    void main() {
      vec3 tent = tap(0., 0.) * 4. + (tap(1., 0.) + tap(-1., 0.) + tap(0., 1.) + tap(0., -1.)) * 2. + tap(1., 1.) + tap(-1., 1.) + tap(1., -1.) + tap(-1., -1.);
      gl_FragColor = vec4(texture2D(map, vUv).rgb * own + tent / 16. * under, 1.);
    }`);
  const develop = pass({ glow: null, strength }, `uniform sampler2D glow; uniform float strength;
    void main() {
      gl_FragColor = vec4(texture2D(map, vUv).rgb + texture2D(glow, vUv).rgb * strength, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`);

  let ratio = 1;
  const draw = (material, into) => {
    quad.material = material;
    renderer.setRenderTarget(into);
    renderer.render(quad, lens);
  };

  const bloom = {
    enabled: true, dead: false, strength, threshold, base: strength,
    setSize(width, height, pixelRatio = ratio) {
      ratio = pixelRatio;
      const size = divide => [Math.max(1, Math.round(width / divide)), Math.max(1, Math.round(height / divide))];
      frame.setSize(...size(1 / ratio));
      bright.setSize(...size(2));                 // the blur is soft by nature, so it starts at half size
      downs.forEach((level, i) => level.setSize(...size(4 << i)));
      ups.forEach((level, i) => level.setSize(...size(4 << i)));
    },
    render(world = scene, eye = camera) {
      renderer.setRenderTarget(frame);
      renderer.render(world, eye);
      highPass.uniforms.map.value = frame.texture;
      highPass.uniforms.threshold.value = bloom.threshold;
      draw(highPass, bright);
      downs.reduce((from, into) => {
        shrink.uniforms.map.value = from.texture;
        shrink.uniforms.texel.value.set(1 / from.width, 1 / from.height);
        draw(shrink, into);
        return into;
      }, bright);
      // Each level's share leans from tight glow to wide haze as the radius grows.
      const share = i => THREE.MathUtils.lerp(1 - i * 0.2, 0.2 + i * 0.2, radius);
      const wide = ups.reduceRight((below, into, i) => {
        Object.entries({ map: downs[i].texture, below: below.texture, own: share(i), under: i === LEVELS - 2 ? share(LEVELS - 1) : 1 }).forEach(([name, value]) => { grow.uniforms[name].value = value; });
        grow.uniforms.texel.value.set(1 / below.width, 1 / below.height);
        draw(grow, into);
        return into;
      }, downs[LEVELS - 1]);
      Object.assign(develop.uniforms.map, { value: frame.texture });
      Object.assign(develop.uniforms.glow, { value: wide.texture });
      develop.uniforms.strength.value = bloom.strength;
      draw(develop, null);
    },
  };
  return bloom;
}
