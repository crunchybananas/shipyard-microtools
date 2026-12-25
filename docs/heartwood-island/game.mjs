// Heartwood Island: a frog, three lost melodies and the morning they bring back.
import * as THREE from '../shared/three/three.module.js';
import { GLTFLoader } from '../shared/three/addons/loaders/GLTFLoader.js';
import { buildFrogRig, createFrogAnimator } from './frog-animation.mjs';
import { createSky } from './sky.mjs';
import { createWorld } from './world.mjs';
import { SHRINES, PLATES, freshSave, validateSave, walkable, findPath, configureNavigation } from './model.mjs';

const KEY = 'heartwood-island-v1', START = [4, 0, 5], TAU = Math.PI * 2;
const NOTES = [{ symbol: '☾', name: 'Moon', pitch: 329.63 }, { symbol: '♧', name: 'Leaf', pitch: 440 }, { symbol: '☀', name: 'Sun', pitch: 587.33 }];
const SHRINE_COLORS = { moon: '#dcb4ff', moss: '#c9f07c', dew: '#9deaff' };
const WALK_KEYS = { up: 'w', left: 'a', down: 's', right: 'd' };
const { damp } = THREE.MathUtils;

const $ = selector => document.querySelector(selector), $$ = selector => document.querySelectorAll(selector);
const canvas = $('#scene'), behindIntro = $$('.hud, .quest-progress, .camera-controls, .dpad, .interaction');
const setInert = inert => { behindIntro.forEach(element => { element.inert = inert; }); canvas.tabIndex = inert ? -1 : 0; };
setInert(true);

// ------------------------------------------------------------------- save

let save = freshSave(), storage = true;
try { const raw = localStorage.getItem(KEY); if (raw) save = validateSave(JSON.parse(raw)); } catch { storage = false; }
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); storage = true; } catch { storage = false; }
  $('#save-status').textContent = storage ? 'Discoveries saved on this device.' : 'Local saving is unavailable. You can still play, but this visit will not persist.';
}

// ------------------------------------------------------------------ scene

let renderer, world, actor, animator;
let started = false, ready = false, frame = 0, previous = 0, elapsed = 0, slowFrames = 0;
let quality = 'auto', motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let angle = 0.65, closeView = false, path = [], nearest = null, noticeUntil = 0;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 130), sky = createSky(scene);
const look = new THREE.Vector3(), wantedLook = new THREE.Vector3(), wantedEye = new THREE.Vector3();
const player = new THREE.Group();
player.position.set(...START);
scene.add(player);

function flatRing(inner, outer, color, opacity) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 32), new THREE.MeshBasicMaterial({ color, opacity, transparent: true, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  return ring;
}
const ring = flatRing(0.48, 0.54, '#f4e6a7', 0.65), marker = flatRing(0.15, 0.23, '#fff4b8', 0.8);
ring.position.y = 0.035;
marker.visible = false;
player.add(ring);
scene.add(marker);

// The flask she carries lights her way until morning.
const flask = new THREE.PointLight('#a8dcff', 0, 6, 1.4);
flask.position.set(0.5, 1.7, 0.9);
player.add(flask);

const objects = [], sparks = [];
const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const glowing = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
function add(parent, geometry, surface, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(geometry, surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}
function place({ x, z }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  return group;
}

/** A soft column of light, brightest at its foot. */
const BEAM = new THREE.CylinderGeometry(0.34, 0.5, 9, 20, 1, true).translate(0, 4.5, 0);
const beamMaterial = color => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(color) }, uGain: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying float vUp; varying float vFace; void main() { vUp = position.y / 9.; vec4 p = modelViewMatrix * vec4(position, 1.); vFace = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform vec3 uColor; uniform float uGain; varying float vUp, vFace; void main() { gl_FragColor = vec4(uColor * uGain * pow(1. - vUp, 2.) * vFace * vFace, 1.); }',
});

function makeShrine(shrine) {
  const group = place(shrine), color = SHRINE_COLORS[shrine.id];
  add(group, new THREE.CylinderGeometry(0.8, 1, 0.3, 9), material('#8b9780'), 0, 0.1, 0);
  add(group, new THREE.CylinderGeometry(0.6, 0.7, 0.12, 9), material('#d6c79a'), 0, 0.3, 0);
  for (let i = 0; i < 3; i++) add(group, new THREE.CylinderGeometry(0.08, 0.12, 0.45, 7), material('#c1b48b'), Math.cos(i * TAU / 3) * 0.7, 0.4, Math.sin(i * TAU / 3) * 0.7);
  const gem = add(group, new THREE.IcosahedronGeometry(0.32, 1), material(color, { emissive: color }), 0, 1, 0);
  const halo = add(group, new THREE.TorusGeometry(0.62, 0.025, 8, 40), glowing(color), 0, 0.46, 0, false);
  halo.rotation.x = Math.PI / 2;
  const beam = add(group, BEAM, beamMaterial(color), 0, 0.4, 0, false);
  const lamp = new THREE.PointLight(color, 0, 7, 1.7);
  lamp.position.y = 1.5;
  group.add(lamp);
  objects.push({ ...shrine, type: 'shrine', group, gem, halo, beam, lamp, height: 1 });
}
function makePlate(plate) {
  const group = place(plate);
  add(group, new THREE.BoxGeometry(0.38, 0.06, 0.48), material('#e4c576', { metalness: 0.25 }), 0, 0.25, 0).rotation.z = 0.15;
  objects.push({ ...plate, type: 'plate', group, gem: add(group, new THREE.OctahedronGeometry(0.12), glowing('#fff1b5'), 0, 0.75, 0, false), height: 0.75 });
}

const isDone = id => save.shrines.includes(id);
const available = object => object.type !== 'plate' || !save.plates.includes(object.id);

function animateObjects(dt) {
  for (const { type, id, x, gem, halo, beam, lamp, height } of objects) {
    if (!gem) continue;
    gem.rotation.y = motion ? elapsed * 0.5 : 0;
    gem.position.y = height + (motion ? Math.sin(elapsed * 1.6 + x) * 0.08 : 0);
    if (type !== 'shrine') continue;
    const done = isDone(id), night = 1 - sky.now.dawn, pulse = motion ? 0.85 + Math.sin(elapsed * 1.3 + x) * 0.15 : 1;
    gem.material.emissiveIntensity = damp(gem.material.emissiveIntensity, done ? 0.9 : 0.5, 3, dt);
    halo.scale.setScalar(damp(halo.scale.x, done ? 1.2 : 1, 3, dt));
    beam.material.uniforms.uGain.value = damp(beam.material.uniforms.uGain.value, done ? 0 : (0.25 + night * 0.4) * pulse, 2, dt);
    lamp.intensity = (3 + night * 13) * (done ? 1.2 : pulse);
  }
}

const SPARK = new THREE.SphereGeometry(0.04, 5, 4), SPARK_COLORS = ['#cceba4', '#f4d483'].map(color => glowing(color));
function burst(x, z) {
  animator?.celebrate();
  for (let i = 0; i < 24; i++) sparks.push({ mesh: add(scene, SPARK, SPARK_COLORS[i % 2], x, 0.8, z, false), start: elapsed, dx: Math.sin(i * 2.4) * (1 + i % 3 * 0.2), dz: Math.cos(i * 2.4) * (1 + i % 3 * 0.2), rise: 1.2 + i % 4 * 0.3 });
}
function animateSparks(dt) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const { mesh, start, dx, dz, rise } = sparks[i], t = elapsed - start;
    if (t > 1.5 || !motion) { scene.remove(mesh); sparks.splice(i, 1); continue; }
    mesh.position.set(mesh.position.x + dx * dt, 0.8 + rise * t - 1.5 * t * t, mesh.position.z + dz * dt);
  }
}

// ------------------------------------------------------------------ sound

let audio, chorusAt = 6;
function chime(frequency, delay = 0, volume = 0.08, length = 0.7) {
  if (!save.sound) return;
  try {
    audio ||= new AudioContext();
    void audio.resume();
    const at = audio.currentTime + delay, voice = new OscillatorNode(audio, { frequency }), level = new GainNode(audio, { gain: 0.0001 });
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(volume, at + 0.03);
    level.gain.exponentialRampToValueAtTime(0.0001, at + length);
    voice.connect(level).connect(audio.destination);
    voice.start(at);
    voice.stop(at + length + 0.02);
  } catch { save.sound = false; updateUI(); }
}
const playNote = note => chime(NOTES[note].pitch);
const fanfare = () => [392, 523.25, 659.25].forEach((pitch, i) => chime(pitch, i * 0.12));

/** Every melody that comes home joins the pond, an octave down and very quiet. */
function chorus() {
  if (elapsed < chorusAt || !save.shrines.length || document.querySelector('dialog[open]')) return;
  const melody = save.shrines[Math.floor(Math.random() * save.shrines.length)], { pattern } = SHRINES.find(shrine => shrine.id === melody);
  pattern.forEach((note, i) => chime(NOTES[note].pitch / 2, i * 0.42, 0.02, 1.4));
  chorusAt = elapsed + 7 + Math.random() * 6;
}

// --------------------------------------------------------------- interface

function tell(message, duration = 7000) {
  $('#notice').textContent = message;
  $('#notice').classList.remove('quiet');
  noticeUntil = performance.now() + duration;
}

function updateUI() {
  nearest = null;
  for (const { id } of SHRINES) $(`#progress-${id}`).classList.toggle('done', isDone(id));
  for (const object of objects) if (object.type === 'plate') object.group.visible = available(object);
  $('#journal-count').textContent = `${save.plates.length}/5`;
  $('#quest').textContent = save.complete ? 'The island is awake. Find its hidden stories.' : save.shrines.length === 3 ? 'Bring the three ingredients to your workshop.' : `Recover the woodland melodies · ${save.shrines.length}/3`;
  for (const [id, on, label] of [['#sound', save.sound, 'Sound'], ['#motion', motion, 'Motion']]) {
    $(id).textContent = `${label} ${on ? 'on' : 'off'}`;
    $(id).setAttribute('aria-pressed', String(on));
  }
  renderJournal();
  persist();
}

const element = (tag, properties) => Object.assign(document.createElement(tag), properties);
function renderJournal() {
  const pages = PLATES.map(({ id, name, story }) => {
    const found = save.plates.includes(id), page = element('article', { className: found ? 'journal-page' : 'journal-page locked' });
    if (found) page.append(element('img', { src: `./assets/plates/${id}.svg`, alt: name, width: 180, height: 180 }), element('h3', { textContent: name }), element('p', { className: 'journal-story', textContent: story }));
    else page.append(element('b', { textContent: '✧' }), element('p', { textContent: 'A story still hidden' }));
    return { found, page };
  });
  $('#journal-pages').replaceChildren(...pages.sort((a, b) => b.found - a.found).map(({ page }) => page));
}

function openDialog(id) { keys.clear(); path = []; marker.visible = false; $(`#${id}`).showModal(); }
const closeDialog = id => $(`#${id}`).close();
for (const button of $$('[data-close]')) button.addEventListener('click', () => closeDialog(button.dataset.close));
for (const dialog of $$('dialog')) dialog.addEventListener('close', () => {
  if (dialog.id === 'settings') $('#reset-confirm').hidden = true;
  if (dialog.id === 'ending') animator?.celebrate();
  if (dialog.id === 'puzzle') endPuzzle();
  if (started) canvas.focus({ preventScroll: true });
});

// ---------------------------------------------------------------- melodies

let activeShrine = null, echo = [], playing = false, reveal = false, song = 0, winTimer;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const feedback = text => { $('#puzzle-feedback').textContent = text; };
const stopBells = () => $$('.bells .playing').forEach(bell => bell.classList.remove('playing'));

function paintMelody() {
  if (!activeShrine) return;
  $('#melody').replaceChildren(...activeShrine.pattern.map((note, i) => {
    const correct = i < echo.length, known = reveal || correct;
    const rune = element('span', { className: `rune${correct ? ' correct' : reveal ? '' : ' hidden-note'}`, textContent: known ? NOTES[note].symbol : '·' });
    rune.setAttribute('aria-label', known ? NOTES[note].name : 'Hidden note');
    return rune;
  }));
}
function showSongButton() { $('#show-song').textContent = reveal ? 'Hide pattern' : 'Keep pattern visible'; }
function setBells(enabled) { [...$$('[data-note]'), $('#replay-song')].forEach(button => { button.disabled = !enabled; }); }

async function playSong() {
  if (!activeShrine) return;
  const token = ++song, stale = () => token !== song;
  stopBells();
  echo = [];
  playing = true;
  paintMelody();
  setBells(false);
  feedback('Watch the lights. Your turn comes next.');
  for (const [i, note] of activeShrine.pattern.entries()) {
    const rune = $('#melody').children[i], lit = [rune, $(`[data-note="${note}"]`)];
    rune.textContent = NOTES[note].symbol;
    lit.forEach(item => item.classList.add('playing'));
    playNote(note);
    await pause(580);
    if (stale()) return;
    lit.forEach(item => item.classList.remove('playing'));
    if (!reveal) rune.textContent = '·';
    await pause(160);
    if (stale()) return;
  }
  playing = false;
  setBells(true);
  feedback('Your turn. Echo the melody, one note at a time.');
}

function openPuzzle(shrine) {
  activeShrine = shrine;
  reveal = false;
  showSongButton();
  $('#puzzle-title').textContent = shrine.name;
  $('#puzzle-description').textContent = shrine.story;
  $('#puzzle-location').textContent = `Recover ${shrine.ingredient.toLowerCase()}`;
  openDialog('puzzle');
  void playSong();
}
function endPuzzle() {
  if (activeShrine && isDone(activeShrine.id)) animator?.celebrate();
  clearTimeout(winTimer);
  song++;
  stopBells();
  playing = false;
  activeShrine = null;
}

function answer(note) {
  if (playing || !activeShrine) return;
  playNote(note);
  if (note !== activeShrine.pattern[echo.length]) {
    echo = [];
    paintMelody();
    feedback('Almost. The song starts again. Replay it or keep the pattern visible, then try once more.');
    return;
  }
  echo.push(note);
  paintMelody();
  feedback(`${echo.length} of ${activeShrine.pattern.length} notes remembered.`);
  if (echo.length === activeShrine.pattern.length) recover(activeShrine);
}
function recover(shrine) {
  playing = true;
  if (!isDone(shrine.id)) save.shrines.push(shrine.id);
  updateUI();
  burst(shrine.x, shrine.z);
  fanfare();
  feedback(`${shrine.ingredient} found! Its melody is safe with you.`);
  winTimer = setTimeout(() => {
    if (activeShrine?.id !== shrine.id) return;
    closeDialog('puzzle');
    tell(save.shrines.length === 3 ? 'All three ingredients! Return to the glowing workshop to brew a little dawn.' : `${shrine.ingredient} recovered. The sky is a little lighter. Follow another light.`);
  }, 1000);
}
for (const button of $$('[data-note]')) button.addEventListener('click', () => answer(Number(button.dataset.note)));
$('#replay-song').addEventListener('click', () => void playSong());
$('#show-song').addEventListener('click', () => { reveal = !reveal; showSongButton(); paintMelody(); });

// ------------------------------------------------------------- interaction

function interact() {
  if (!nearest || !inputAllowed()) return;
  const { type, id, name, x, z } = nearest, missing = 3 - save.shrines.length;
  if (type === 'plate') {
    if (save.plates.includes(id)) return;
    save.plates.push(id);
    burst(x, z);
    fanfare();
    updateUI();
    tell(`The ${name} story is in your field journal.`);
  } else if (type === 'shrine') {
    if (isDone(id)) tell(`${name} is singing again. Look for another shrine.`); else openPuzzle(nearest);
  } else if (missing) tell(`Your workshop needs ${missing} more woodland ${missing === 1 ? 'melody' : 'melodies'}. Follow the lavender, green and blue lights.`);
  else {
    if (!save.complete) { save.complete = true; updateUI(); burst(5, -2.8); fanfare(); }
    openDialog('ending');
  }
}
$('#interact').addEventListener('click', interact);

function findNearby() {
  let next = null, reach = 2.05;
  for (const object of objects) {
    const distance = Math.hypot(player.position.x - object.x, player.position.z - object.z);
    if (distance < reach && available(object)) { reach = distance; next = object; }
  }
  if (next === nearest) return;
  nearest = next;
  $('#interact').disabled = !next;
  $('#nearby').textContent = next?.name || 'Tap a path to walk';
  $('#interact').textContent = !next ? 'Explore the island' : next.type === 'plate' ? 'Discover field plate'
    : next.type === 'shrine' ? (isDone(next.id) ? 'Listen to the shrine' : 'Wake this shrine')
      : save.complete ? 'Visit your workshop' : save.shrines.length === 3 ? 'Brew a little dawn' : 'Visit the workshop';
}

// ------------------------------------------------------------------- input

const keys = new Set();
const held = (...names) => names.some(name => keys.has(name));
const inputAllowed = () => started && !document.querySelector('dialog[open]');

addEventListener('keydown', event => {
  if (!inputAllowed() || event.target.closest('input, textarea, a, dialog')) return;
  const key = event.key.toLowerCase();
  if (/^([wasd]|arrow(up|left|down|right))$/.test(key)) { event.preventDefault(); keys.add(key); path = []; }
  else if (key === ' ' && !event.target.closest('button')) { event.preventDefault(); if (!event.repeat) interact(); }
  else if (key === 'q') angle -= 0.2;
  else if (key === 'e') angle += 0.2;
});
addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

for (const button of $$('[data-walk]')) {
  const key = WALK_KEYS[button.dataset.walk];
  button.addEventListener('pointerdown', event => {
    if (!inputAllowed()) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keys.add(key);
    path = [];
    button.classList.add('active');
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => { keys.delete(key); button.classList.remove('active'); });
  // Keyboard and switch users press the pad without a pointer: take one step.
  button.addEventListener('click', event => {
    if (event.detail === 0 && inputAllowed()) goTo(player.position.x + ({ a: -1, d: 1 }[key] || 0), player.position.z + ({ w: -1, s: 1 }[key] || 0));
  });
}

function goTo(x, z) {
  path = findPath(player.position, { x, z });
  marker.visible = path.length > 0;
  if (path.length) marker.position.set(path.at(-1).x, 0.06, path.at(-1).z);
  else tell('Choose a clear path on the island. The pond and workshop walls cannot be crossed.', 3500);
}
/** Walk up to something, stopping on the near side when there is room. */
function approach({ x, z }) {
  const dx = player.position.x - x, dz = player.position.z - z, length = Math.hypot(dx, dz) || 1, near = [x + dx / length * 1.2, z + dz / length * 1.2];
  goTo(...(walkable(...near) ? near : [x, z + 1.3]));
}

const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
let drag = null;
canvas.addEventListener('pointerdown', event => {
  if (!inputAllowed()) return;
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, moved: false };
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  drag.moved ||= Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8;
  if (drag.moved) angle -= (event.clientX - drag.lastX) * 0.006;
  drag.lastX = event.clientX;
});
canvas.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return;
  const { moved } = drag;
  drag = null;
  if (moved || !inputAllowed()) return;
  const box = canvas.getBoundingClientRect();
  pointer.set((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2);
  ray.setFromCamera(pointer, camera);
  if (!ray.ray.intersectPlane(ground, hit)) return;
  const object = objects.find(candidate => available(candidate) && Math.hypot(hit.x - candidate.x, hit.z - candidate.z) < 1.2);
  if (object) approach(object); else goTo(hit.x, hit.z);
});
canvas.addEventListener('pointercancel', () => { drag = null; });

const onClick = (id, action) => $(id).addEventListener('click', action);
for (const button of $$('[data-destination]')) button.addEventListener('click', () => {
  if (!inputAllowed()) return;
  const { x, z, name } = SHRINES.find(shrine => shrine.id === button.dataset.destination);
  goTo(x, z + 1.3);
  tell(`Following the path to ${name.toLowerCase()}. You can change direction at any time.`);
});
function setCloseView(close) {
  closeView = close;
  $('#zoom').textContent = close ? '−' : '＋';
  $('#zoom').setAttribute('aria-label', close ? 'Show whole island' : 'Follow the frog closely');
}
onClick('#rotate-left', () => { angle -= Math.PI / 4; });
onClick('#rotate-right', () => { angle += Math.PI / 4; });
onClick('#zoom', () => setCloseView(!closeView));
onClick('#journal-button', () => openDialog('journal'));
onClick('#menu-button', () => openDialog('settings'));
onClick('#sound', () => { save.sound = !save.sound; updateUI(); fanfare(); });
onClick('#motion', () => { motion = !motion; updateUI(); });
onClick('#quality', () => {
  quality = { auto: 'low', low: 'high', high: 'auto' }[quality];
  $('#quality').textContent = `Graphics: ${quality[0].toUpperCase()}${quality.slice(1)}`;
  resize();
});
onClick('#home', () => { player.position.set(5, 0, -2.8); path = []; keys.clear(); closeDialog('settings'); tell('Back at the workshop. All your discoveries are safe.'); });
onClick('#reset', () => { $('#reset-confirm').hidden = false; });
onClick('#cancel-reset', () => { $('#reset-confirm').hidden = true; });
onClick('#confirm-reset', () => {
  save = freshSave();
  player.position.set(...START);
  path = [];
  updateUI();
  closeDialog('settings');
  tell('A fresh island, and a long night. Find the three woodland melodies.');
});
onClick('#retry-load', () => location.reload());
onClick('#begin', () => {
  started = true;
  setInert(false);
  setCloseView(true);
  $('#loading').hidden = true;
  canvas.focus();
  tell('Follow a light. Tap a path to walk, or use the arrow pad. Drag to turn the island.', 10000);
});

// -------------------------------------------------------------------- loop

function resize() {
  if (!renderer) return;
  const { clientWidth: width, clientHeight: height } = canvas, narrow = innerWidth < 700;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(quality === 'low' ? 1 : Math.min(devicePixelRatio, quality === 'high' ? 2 : narrow ? 1.25 : 1.5));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = quality === 'high' || (quality === 'auto' && !narrow);
}
addEventListener('resize', resize);

function updatePlayer(dt) {
  let dx = 0, dz = 0, routed = false;
  if (inputAllowed()) {
    const side = held('d', 'arrowright') - held('a', 'arrowleft'), ahead = held('s', 'arrowdown') - held('w', 'arrowup');
    if (side || ahead) {
      dx = side * Math.cos(angle) + ahead * Math.sin(angle);
      dz = ahead * Math.cos(angle) - side * Math.sin(angle);
    } else if (path.length) {
      routed = true;
      dx = path[0].x - player.position.x;
      dz = path[0].z - player.position.z;
      if (Math.hypot(dx, dz) < 0.12) { path.shift(); marker.visible = path.length > 0; }
    }
  }
  const length = Math.hypot(dx, dz), moving = length > 0.05;
  let turn = 0;
  if (moving && actor) {
    const change = Math.atan2(dx, dz) - actor.rotation.y;
    turn = Math.atan2(Math.sin(change), Math.cos(change));
    actor.rotation.y += turn * Math.min(1, dt * 12);
  }
  const { travel = 1, height = 0, state = 'loading' } = animator?.update(dt, { moving, motion, turn }) || {};
  if (moving) {
    const step = Math.min(3.3 * dt * travel, length) / length, x = player.position.x + dx * step, z = player.position.z + dz * step;
    // A planned route may brush the pond between two points; stopping there would strand the frog.
    if (routed || walkable(x, z)) player.position.set(x, 0, z);
    else if (walkable(x, player.position.z)) player.position.x = x;
    else if (walkable(player.position.x, z)) player.position.z = z;
  }
  ring.scale.setScalar(1 - height * 0.35);
  ring.material.opacity = 0.65 - height * 0.6;
  Object.assign(canvas.dataset, { frogState: state, frogHeight: height.toFixed(3), playerX: player.position.x.toFixed(2), playerZ: player.position.z.toFixed(2) });
  findNearby();
}

function moveCamera(dt) {
  const tall = camera.aspect < 0.8;
  if (!started) {
    // The opening: at the frog's height, with the workshop lamp and the moon behind.
    const sway = motion ? Math.sin(elapsed * 0.16) : 0;
    wantedLook.set(tall ? 4 : 1.6, tall ? 0.7 : 1.9, tall ? 2 : 0);
    wantedEye.set(3.4 + sway * 0.9, 1.9 + sway * 0.15, tall ? 12.5 : 10.4);
  } else {
    const distance = closeView ? 12 : tall ? 62 : 27, height = closeView ? 10 : tall ? 45 : 23;
    if (closeView) wantedLook.set(player.position.x, 0.4, player.position.z); else wantedLook.set(0, 0.4, -0.5);
    wantedEye.set(look.x + Math.sin(angle) * distance, height, look.z + Math.cos(angle) * distance);
  }
  const ease = previous ? 1 - Math.exp(-dt * 4) : 1;
  look.lerp(wantedLook, ease);
  camera.position.lerp(wantedEye, ease);
  camera.lookAt(look);
  const far = started && tall && !closeView;
  scene.fog.near = far ? 70 : 26;
  scene.fog.far = far ? 130 : 85;
}

function tick(now) {
  frame = 0;
  if (document.hidden || !ready) return;
  const dt = Math.min((now - previous) / 1000 || 0, 0.05), time = motion ? elapsed : 0;
  elapsed += dt;
  updatePlayer(dt);
  moveCamera(dt);
  previous = now;
  sky.update(time, dt, save.complete ? 1 : save.shrines.length * 0.2, camera.position);
  world.update(time, dt, save.complete, sky.now, save.shrines.length);
  flask.intensity = (1 - sky.now.dawn) * 9;
  animateObjects(dt);
  animateSparks(dt);
  chorus();
  if (now > noticeUntil) $('#notice').classList.add('quiet');
  renderer.render(scene, camera);
  Object.assign(canvas.dataset, { drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles });
  if (quality === 'auto' && started && dt > 0.042 && ++slowFrames > 150) { renderer.setPixelRatio(1); renderer.shadowMap.enabled = false; slowFrames = 0; }
  frame = requestAnimationFrame(tick);
}
function resume() { previous = performance.now(); frame = requestAnimationFrame(tick); }

document.addEventListener('visibilitychange', () => {
  keys.clear();
  if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else if (ready && !frame) resume();
});
function fail(message) { $('#failure-text').textContent = message; $('#fallback').hidden = false; }
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  cancelAnimationFrame(frame);
  ready = false;
  fail('The browser paused the 3D canvas. Your discoveries are safe. Try again to continue.');
});

try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  resize();
  world = createWorld(scene);
  configureNavigation(world.colliders);
  SHRINES.forEach(makeShrine);
  PLATES.forEach(makePlate);
  objects.push({ type: 'workshop', id: 'workshop', name: 'Frog’s workshop', x: 5, z: -2.8 });
  $('#loading-status').textContent = 'Inviting the Frog Alchemist…';
  const rig = buildFrogRig((await new GLTFLoader().loadAsync('./assets/frog-alchemist.glb')).scene);
  actor = rig.root;
  animator = createFrogAnimator(rig);
  player.add(actor);
  sky.now.dawn = save.complete ? 1 : save.shrines.length * 0.2;
  updateUI();
  $('#loading-status').textContent = 'A tiny island. Three lost melodies. One curious frog.';
  $('#begin').hidden = false;
  moveCamera(0);
  look.copy(wantedLook);
  camera.position.copy(wantedEye);
  ready = true;
  resume();
} catch (error) {
  console.error(error);
  $('#loading').hidden = true;
  fail('The 3D island or its artwork could not load. Please retry on a browser with WebGL 2, or view the original character artwork.');
}
