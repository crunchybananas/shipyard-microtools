// A day that looks like one: the sun crosses the island, windows and lanterns come on
// after sunset and chimneys smoke. The night stays bright enough to build in.
import * as THREE from 'three';
import { groundHeight } from './island.js';

/** Fraction of the day, sun direction, sun tint and strength, sky tint and strength, sea tint, lamps. */
const HOURS = [
  { at: 0, from: [-34, 15, 6], sun: '#ffc79a', power: 2.3, sky: '#f0d4d6', fill: 1.55, sea: '#e3cfc9', lamps: 0.35 },
  { at: 0.12, from: [-27, 30, 13], sun: '#fff0dc', power: 3.05, sky: '#ffffff', fill: 1.9, sea: '#ffffff', lamps: 0 },
  { at: 0.36, from: [-12, 40, 18], sun: '#ffffff', power: 3.25, sky: '#ffffff', fill: 1.95, sea: '#ffffff', lamps: 0 },
  { at: 0.58, from: [14, 32, 20], sun: '#ffedcb', power: 3.15, sky: '#fff6e4', fill: 1.8, sea: '#fff6e6', lamps: 0 },
  { at: 0.72, from: [30, 17, 17], sun: '#ffcf9f', power: 2.9, sky: '#f6e2dc', fill: 1.6, sea: '#f2dfd6', lamps: 0.25 },
  { at: 0.82, from: [33, 13, 13], sun: '#e8b0a4', power: 2.05, sky: '#c6bbe0', fill: 1.5, sea: '#a99cc4', lamps: 0.75 },
  { at: 0.9, from: [-18, 30, 20], sun: '#a6baf0', power: 1.65, sky: '#a6b9e6', fill: 1.55, sea: '#6d84b8', lamps: 1 },
  { at: 0.97, from: [-28, 20, 12], sun: '#bcb9e0', power: 1.75, sky: '#bab9de', fill: 1.5, sea: '#8c8fbd', lamps: 0.9 },
];
const COLORS = ['sun', 'sky', 'sea'], NUMBERS = ['power', 'fill', 'lamps'];
for (const hour of HOURS) for (const name of COLORS) hour[name] = new THREE.Color(hour[name]);

/** What the light is doing at `fraction` of the day, blended around midnight. */
export function lightAt(fraction, out = { sun: new THREE.Color(), sky: new THREE.Color(), sea: new THREE.Color(), from: new THREE.Vector3() }) {
  let i = HOURS.length - 1;
  while (i > 0 && HOURS[i].at > fraction) i--;
  const a = HOURS[i], b = HOURS[(i + 1) % HOURS.length], length = (b.at - a.at + 1) % 1, t = THREE.MathUtils.smoothstep((fraction - a.at) / length, 0, 1);
  for (const name of COLORS) out[name].lerpColors(a[name], b[name], t);
  for (const name of NUMBERS) out[name] = THREE.MathUtils.lerp(a[name], b[name], t);
  out.from.set(...a.from.map((v, k) => THREE.MathUtils.lerp(v, b.from[k], t)));
  return out;
}

const lamps = { value: 0 }, clock = { value: 0 };
const GLASS = 'vec3(.0307, .1001, .1119)', INK = [0.0296, 0.0482, 0.0497];

/** Teach the shared building material to light its window glass, house by house. */
function lightWindows(material) {
  if (material.userData.windows) return;
  material.userData.windows = true;
  material.onBeforeCompile = shader => {
    shader.uniforms.uLamps = lamps;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHome;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHome = fract(sin(dot(floor(modelMatrix[3].xz * 4.), vec2(12.99, 78.23))) * 43758.55);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHome; uniform float uLamps;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float glass = step(distance(vColor.rgb, ${GLASS}), .004);
        totalEmissiveRadiance += glass * smoothstep(vHome * .6, vHome * .6 + .3, uLamps) * vec3(1.9, .92, .27);`);
  };
  material.needsUpdate = true;
}

/** The top of a model's chimney, found by the soot color painted inside it. */
function chimney(model) {
  const top = new THREE.Vector3(0, -1, 0), point = new THREE.Vector3();
  model.updateMatrixWorld(true);
  model.traverse(({ geometry, matrixWorld }) => {
    const color = geometry?.attributes.color;
    if (!color) return;
    for (let i = 0; i < color.count; i++) {
      if (Math.abs(color.getX(i) - INK[0]) + Math.abs(color.getY(i) - INK[1]) + Math.abs(color.getZ(i) - INK[2]) > 0.004) continue;
      point.fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(matrixWorld);
      if (point.y > top.y + 0.02) top.copy(point);
    }
  });
  return top.y > 1.2 ? top : null;
}

const PUFFS = 5, MOST = 512;
const HOMES = ['cottage', 'bakery', 'smith', 'toolmaker'];
/** Additive or soft sprites drawn in one call. `spot` is a building, `seed` staggers it. */
function sprites(geometry, count, vertex, fragment, blending) {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending, uniforms: { uLamps: lamps, uTime: clock },
    vertexShader: `uniform float uTime, uLamps; varying vec2 vAt; varying float vFade; void main() { vAt = position.xy; ${vertex} }`,
    fragmentShader: `uniform float uLamps; varying vec2 vAt; varying float vFade; void main() { float r = length(vAt); ${fragment}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }), count);
  Object.assign(mesh, { count: 0, frustumCulled: false, raycast() {} });
  return mesh;
}

export function createDaylight(world) {
  const { scene, sun, skyLight, water, templates } = world, now = lightAt(0);
  for (const [name, template] of templates) if (name !== 'well') template.traverse(({ material }) => { if (material?.vertexColors) lightWindows(material); });

  const chimneys = new Map(), square = new THREE.PlaneGeometry(2, 2);
  const chimneyOf = (type, level) => {
    const key = type === 'cottage' && level > 1 ? 'upgrade_cottage' : world.modelName(type);
    if (!chimneys.has(key)) chimneys.set(key, chimney(templates.get(key).clone(true)));
    return chimneys.get(key);
  };
  const pools = sprites(square, MOST, 'vFade = 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);',
    'float light = pow(max(0., 1. - r), 2.) * uLamps; gl_FragColor = vec4(vec3(1., .5, .16) * light * .5, 1.);', THREE.AdditiveBlending);
  const smoke = sprites(square, MOST * PUFFS, `
      vec4 origin = instanceMatrix[3]; float age = fract(uTime * .11 + origin.x * .37 + origin.z * .73 + float(gl_InstanceID % ${PUFFS}) / ${PUFFS}.);
      vec4 at = viewMatrix * vec4(origin.xyz + vec3(age * age * .9, age * 1.7, age * .35), 1.);
      vFade = smoothstep(0., .12, age) * (1. - age); at.xy += position.xy * (.1 + age * .34); gl_Position = projectionMatrix * at;`,
    'gl_FragColor = vec4(mix(vec3(.86, .84, .78), vec3(.42, .45, .6), uLamps), smoothstep(1., .1, r) * vFade * .5);', THREE.NormalBlending);
  scene.add(pools, smoke);

  let signature = '';
  const place = new THREE.Matrix4(), spot = new THREE.Vector3(), flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), size = new THREE.Vector3(0.95, 0.95, 1);
  /** Put a pool of light at each finished door and smoke over each occupied hearth. */
  function settle() {
    const ready = [...world.buildings.values()].filter(({ userData: { building } }) => !building.status || building.status === 'ready');
    const next = ready.map(({ userData: { building: b } }) => `${b.id}:${b.level}:${b.rotation}:${b.x},${b.z}`).join();
    if (next === signature) return;
    signature = next;
    pools.count = smoke.count = 0;
    for (const root of ready.slice(0, MOST)) {
      const { type, level = 1 } = root.userData.building;
      if (['orchard', 'garden', 'farm', 'flaxfield', 'fishingpier', 'well'].includes(type)) continue;
      root.updateMatrixWorld();
      spot.set(-0.15, 0, 1.05).applyMatrix4(root.matrixWorld);
      spot.y = groundHeight(spot.x / world.cell, spot.z / world.cell) + 0.05;
      pools.setMatrixAt(pools.count++, place.compose(spot, flat, size));
      const flue = HOMES.includes(type) && chimneyOf(type, level);
      if (!flue) continue;
      spot.copy(flue).applyMatrix4(root.userData.model.matrixWorld);
      for (let i = 0; i < PUFFS; i++) smoke.setMatrixAt(smoke.count++, place.makeTranslation(spot));
    }
    pools.instanceMatrix.needsUpdate = smoke.instanceMatrix.needsUpdate = true;
  }

  return {
    now, settle,
    update(time, fraction, season) {
      lightAt(fraction, now);
      clock.value = time;
      lamps.value = now.lamps;
      pools.visible = now.lamps > 0.01;
      sun.color.setRGB(...(season?.sun || [1, 0.94, 0.85])).multiply(now.sun);
      sun.intensity = now.power;
      sun.position.copy(sun.target.position).add(now.from);
      skyLight.color.set(season?.skyLight || '#dbe9d4').multiply(now.sky);
      skyLight.intensity = now.fill;
      water.material.uniforms.uLight.value.copy(now.sea);
    },
  };
}
