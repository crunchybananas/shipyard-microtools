// The night the pond went dark, and the morning the player brings back.
import * as THREE from '../shared/three/three.module.js';

/** Four moods from midnight to dawn. Colors are what the eye should see. */
const MOODS = [
  { at: 0, zenith: '#0b1a35', horizon: '#35566f', light: '#a9c8ff', key: 1.5, fill: 1.0, ground: '#1b3a35', water: '#5d86a8' },
  { at: 0.35, zenith: '#1d2b55', horizon: '#6f7396', light: '#bfc4f4', key: 1.7, fill: 1.25, ground: '#2b443d', water: '#8492b8' },
  { at: 0.6, zenith: '#3d5583', horizon: '#d99c93', light: '#ffc3a0', key: 2.2, fill: 1.6, ground: '#41564a', water: '#d3a7a4' },
  { at: 1, zenith: '#6ea6bf', horizon: '#ffd9a0', light: '#ffd79c', key: 3.5, fill: 2.1, ground: '#55694f', water: '#ffe9c4' },
].map(mood => ({ ...mood, ...Object.fromEntries(['zenith', 'horizon', 'light', 'ground', 'water'].map(name => [name, new THREE.Color(mood[name])])) }));

export function createSky(scene) {
  const now = { dawn: 0, zenith: new THREE.Color(), horizon: new THREE.Color(), light: new THREE.Color(), ground: new THREE.Color(), water: new THREE.Color(), key: 0, fill: 0 };
  scene.fog = new THREE.Fog(0, 26, 85);

  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
  Object.assign(key.shadow, { bias: -0.0005, normalBias: 0.03 });
  const fill = new THREE.HemisphereLight();
  scene.add(key, fill);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uZenith: { value: now.zenith }, uHorizon: { value: now.horizon }, uDawn: { value: 0 }, uTime: { value: 0 }, uMoon: { value: new THREE.Vector3(-0.2, 0.3, -1).normalize() } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uZenith, uHorizon, uMoon; uniform float uDawn, uTime; varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDir), cell = floor(d * 90.), offset = fract(d * 90.) - .5;
        vec3 color = mix(uHorizon, uZenith, smoothstep(-.02, .5, d.y));
        float star = step(.985, hash(cell)) * smoothstep(.32, .05, length(offset)) * (.6 + .4 * sin(uTime * 1.5 + hash(cell + 3.) * 40.));
        color += star * smoothstep(.02, .25, d.y) * max(0., 1. - uDawn * 1.8);
        float near = distance(d, uMoon);
        color += (vec3(.95, .97, 1.) * smoothstep(.052, .048, near) + vec3(.3, .4, .55) * exp(-near * 9.)) * max(0., 1. - uDawn * 1.3);
        color += vec3(1., .55, .2) * exp(-distance(d, normalize(vec3(-.35, .02, -1.))) * 2.6) * uDawn;
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  scene.add(dome);

  return {
    now, key,
    /** Ease toward `target` (0 midnight, 1 morning) and repaint everything that depends on it. */
    update(time, dt, target, eye) {
      now.dawn = THREE.MathUtils.damp(now.dawn, target, 0.9, dt);
      const next = Math.max(1, MOODS.findIndex(mood => mood.at >= now.dawn)), [a, b] = [MOODS[next - 1], MOODS[next]];
      const t = (now.dawn - a.at) / (b.at - a.at);
      for (const name of ['zenith', 'horizon', 'light', 'ground', 'water']) now[name].lerpColors(a[name], b[name], t);
      key.color.copy(now.light);
      key.intensity = THREE.MathUtils.lerp(a.key, b.key, t);
      key.position.set(-8 - now.dawn * 3, 18 - now.dawn * 6, 9 - now.dawn * 4);
      fill.color.copy(now.zenith).lerp(now.horizon, 0.6).multiplyScalar(1.5);
      fill.groundColor.copy(now.ground);
      fill.intensity = THREE.MathUtils.lerp(a.fill, b.fill, t) * 1.4;
      scene.fog.color.copy(now.horizon);
      dome.position.copy(eye);
      dome.material.uniforms.uDawn.value = now.dawn;
      dome.material.uniforms.uTime.value = time;
    },
  };
}
