import { Steps, copy, linkTo, onLink, saveFile, say, store } from '../shared/work.mjs';
import { FONTS, PALETTES, SHAPES, SIZES, bounds, compose, corner, drawing, markup, measure, newId, readItem, readSheet, recolor, round, spin, starter } from './sheet.mjs';

const $ = id => document.getElementById(id), NAMES = { dome: 'Half circle', quarter: 'Quarter' };
const nameOf = type => NAMES[type] ?? type[0].toUpperCase() + type.slice(1);
const safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
const KEY = 'atelier_sheet', stage = $('sheet');

let sheet = readSheet(store.read(KEY)) ?? readSheet(store.read('atelier.canvas.v2')) ?? starter();
let chosen = new Set(), guides = [], band = null, drag = null, clip = [], palette = 'Studio', full = false;
const steps = new Steps(sheet);
const picked = () => sheet.items.filter(item => chosen.has(item.id)), only = () => chosen.size === 1 ? picked()[0] : null;

/* ---------- drawing ---------- */
function draw() {
  const [w, h] = sheet.size;
  stage.setAttribute('viewBox', `0 0 ${w} ${h}`);
  $('art').innerHTML = `<rect id="page" width="${w}" height="${h}" fill="${sheet.paper}"/>${sheet.items.filter(item => !item.hidden).map(item => `<g data-id="${item.id}"${item.locked ? ' class="locked"' : ''}>${drawing(item)}</g>`).join('')}`;
  marks();
}
function marks() {
  const unit = sheet.size[0] / (stage.getScreenCTM()?.a * sheet.size[0] || 1), one = only(), path = item => `M${corner(item).map(p => p.map(round)).join('L')}Z`;
  let html = picked().map(item => `<path class="box" d="${path(item)}"/>`).join('');
  if (one && !one.locked) {
    const top = [one.x + one.w / 2, one.y + one.h / 2], at = far => { const [dx, dy] = spin(0, -one.h / 2 - far, one.turn); return [round(top[0] + dx), round(top[1] + dy)]; };
    const r = 7 * unit * (matchMedia('(pointer: coarse)').matches ? 1.7 : 1), [sx, sy] = at(0), [tx, ty] = at(30 * unit);
    html += `<path class="stem" d="M${sx} ${sy}L${tx} ${ty}"/>${corner(one).map(([x, y], i) => `<rect class="grip" data-grip="${i}" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}"/>`).join('')}<circle class="grip turn" data-grip="turn" cx="${tx}" cy="${ty}" r="${r}"/>`;
  }
  html += guides.map(([way, at]) => `<path class="guide" d="${way === 'x' ? `M${at} 0V${sheet.size[1]}` : `M0 ${at}H${sheet.size[0]}`}"/>`).join('');
  if (band) html += `<rect class="band" x="${band.x}" y="${band.y}" width="${band.w}" height="${band.h}"/>`;
  $('marks').innerHTML = html;
  const box = chosen.size && bounds(picked());
  $('readout').textContent = !box ? 'Drag across the desk to pick several items' : `${chosen.size > 1 ? `${chosen.size} items` : nameOf(one.type)}: ${Math.round(box.w)} by ${Math.round(box.h)} at ${Math.round(box.x)}, ${Math.round(box.y)}${one?.turn ? `, turned ${Math.round(one.turn)}°` : ''}`;
}
function pick(...ids) { chosen = new Set(ids); marks(); panel(); }
/** Draws, saves and remembers a change. Changes that share a tag undo together. */
function commit(tag) {
  draw();
  $('undo').disabled = !(steps.add(sheet, tag), steps.past.length);
  $('redo').disabled = !steps.future.length;
  if (!store.write(KEY, sheet) && !full) { full = true; say('Too big to keep in this browser. Save it as an Atelier file.'); }
}
function change(edit, tag) { for (const item of picked()) { edit(item); measure(item); } commit(tag); if (!tag) panel(); }
function use(next, words) {
  if (!next) return false;
  sheet = next;
  chosen.clear();
  commit(); panel();
  if (words) say(words);
}
function travel(state) { if (state) { sheet = state; chosen = new Set(picked().map(item => item.id)); commit(); panel(); } }

/* ---------- the panel ---------- */
const swatches = (what, now) => `<div class="colors">${[...new Set([...PALETTES[palette], sheet.paper])].map(hex => `<button data-color="${what}" value="${hex}" style="background:${hex}" aria-label="${hex}" aria-pressed="${hex === now}"></button>`).join('')}<input type="color" data-color="${what}" value="${now}" aria-label="Another color"></div>`;
const slide = (label, key, low, high, step, value) => `<label>${label}<input type="range" data-set="${key}" min="${low}" max="${high}" step="${step}" value="${value}"></label>`;
const list = (label, key, choices, value) => `<label>${label}<select data-set="${key}">${choices.map(([id, words]) => `<option value="${id}"${String(id) === String(value) ? ' selected' : ''}>${words}</option>`).join('')}</select></label>`;
const row = buttons => `<div class="row">${buttons.map(([act, words, on]) => `<button data-act="${act}"${on === undefined ? '' : ` aria-pressed="${on}"`}>${words}</button>`).join('')}</div>`;
function panel() {
  palette = Object.keys(PALETTES).find(name => PALETTES[name][0] === sheet.paper) ?? palette;
  const items = picked(), one = only(), first = items[0];
  let html = '';
  if (!first) {
    const size = Object.entries(SIZES).find(([, [w, h]]) => w === sheet.size[0] && h === sheet.size[1])?.[0];
    html = `<section><h2>Sheet</h2>${row(Object.keys(SIZES).map(name => [`size ${name}`, name, name === size]))}</section><section><h2>Paper</h2>${swatches('paper', sheet.paper)}</section>
      <section><h2>Palettes</h2>${Object.entries(PALETTES).map(([name, colors]) => `<button class="palette" data-act="palette ${name}"><span>${name}</span>${colors.map(hex => `<i style="background:${hex}"></i>`).join('')}</button>`).join('')}</section>`;
  } else {
    if (one?.type === 'text') html += `<section><h2>Words</h2><label class="wide"><textarea data-set="text" maxlength="600" aria-label="Words">${safe(one.text)}</textarea></label>
      ${list('Typeface', 'font', Object.entries(FONTS).map(([id, [name]]) => [id, name]), one.font)}${list('Weight', 'weight', [[400, 'Regular'], [600, 'Semibold'], [800, 'Heavy']], one.weight)}
      ${slide('Size', 'size', 8, 300, 1, one.size)}${slide('Letter gap', 'spacing', -6, 40, .5, one.spacing)}${slide('Line gap', 'leading', .7, 2, .02, one.leading)}
      ${row([['align start', 'Left', one.align === 'start'], ['align middle', 'Center', one.align === 'middle'], ['align end', 'Right', one.align === 'end']])}</section>`;
    if (first.type !== 'picture') html += `<section><h2>Color</h2>${swatches('fill', first.fill)}${row([['edge', first.edge ? 'Remove outline' : 'Add outline']])}${first.edge ? `<div class="row"></div>${swatches('edge', first.edge)}${slide('Thickness', 'edgeWidth', 1, 60, 1, first.edgeWidth)}` : ''}</section>`;
    html += `<section><h2>${one ? 'Place' : `${items.length} items`}</h2>${one ? `<div class="pair">${[['x', 'X'], ['y', 'Y'], ['w', 'W'], ['h', 'H']].map(([key, words]) => `<label>${words}<input type="number" data-set="${key}" value="${Math.round(one[key])}"${one.type === 'text' && 'wh'.includes(key) ? ' disabled' : ''}></label>`).join('')}</div>${slide('Turn', 'turn', -180, 180, 1, one.turn)}` : ''}
      ${slide('Opacity', 'fade', .05, 1, .05, first.fade)}
      ${row([['line left', 'Left'], ['line center', 'Center'], ['line right', 'Right'], ['line top', 'Top'], ['line middle', 'Middle'], ['line bottom', 'Bottom']])}
      ${items.length > 2 ? row([['spread x', 'Space across'], ['spread y', 'Space down']]) : ''}
      ${row([['front', 'To front'], ['up', 'Up'], ['down', 'Down'], ['back', 'To back']])}${row([['double', 'Duplicate'], ['remove', 'Delete']])}</section>`;
  }
  $('panel').innerHTML = `${html}<section><h2>Layers</h2>${sheet.items.length ? `<ol id="layers">${sheet.items.toReversed().map(item => `<li${chosen.has(item.id) ? ' class="on"' : ''}><button class="name" data-pick="${item.id}" style="--fill:${item.fill}">${safe(item.type === 'text' ? item.text.replaceAll('\n', ' ') : nameOf(item.type))}</button><button class="flag" data-flag="locked ${item.id}" aria-pressed="${!!item.locked}">${item.locked ? 'Locked' : 'Lock'}</button><button class="flag" data-flag="hidden ${item.id}" aria-pressed="${!!item.hidden}">${item.hidden ? 'Hidden' : 'Hide'}</button></li>`).join('')}</ol>` : 'Nothing here yet. Add a shape, or let Atelier make one up.'}</section>`;
}

const acts = {
  size([name]) {
    const [w, h] = SIZES[name], [ow, oh] = sheet.size, k = Math.min(w / ow, h / oh);
    for (const item of sheet.items) {
      Object.assign(item, { x: (item.x - ow / 2) * k + w / 2, y: (item.y - oh / 2) * k + h / 2, w: item.w * k, h: item.h * k });
      if (item.type === 'text') { item.size *= k; item.spacing *= k; measure(item); }
      if (item.edge) item.edgeWidth = Math.max(1, item.edgeWidth * k);
    }
    sheet.size = [w, h];
  },
  palette([name]) { recolor(sheet, palette = name); },
  align([way]) { for (const item of picked()) item.align = way; },
  edge() { const add = !picked()[0].edge; for (const item of picked()) if (add) Object.assign(item, { edge: PALETTES[palette][1], edgeWidth: 6 }); else { delete item.edge; delete item.edgeWidth; } },
  /** One item lines up with the sheet. Several line up with each other. */
  line([way]) {
    const to = chosen.size > 1 ? bounds(picked()) : { x: 0, y: 0, w: sheet.size[0], h: sheet.size[1] };
    for (const item of picked().filter(item => !item.locked)) {
      const box = bounds([item]), across = { left: 0, center: .5, right: 1 }[way], down = { top: 0, middle: .5, bottom: 1 }[way];
      if (across !== undefined) item.x += to.x + (to.w - box.w) * across - box.x;
      else item.y += to.y + (to.h - box.h) * down - box.y;
    }
  },
  spread([way]) {
    const long = way === 'x' ? 'w' : 'h', all = picked().map(item => [item, bounds([item])]).sort((a, b) => a[1][way] - b[1][way]), whole = bounds(picked());
    const gap = (whole[long] - all.reduce((sum, [, box]) => sum + box[long], 0)) / (all.length - 1);
    let at = whole[way];
    for (const [item, box] of all) { if (!item.locked) item[way] += at - box[way]; at += box[long] + gap; }
  },
  front() { sheet.items = [...sheet.items.filter(item => !chosen.has(item.id)), ...picked()]; },
  back() { sheet.items = [...picked(), ...sheet.items.filter(item => !chosen.has(item.id))]; },
  up() { for (let i = sheet.items.length - 2; i >= 0; i--) swap(i, i + 1); },
  down() { for (let i = 1; i < sheet.items.length; i++) swap(i, i - 1); },
  double() { paste(picked(), 24); },
  remove() { sheet.items = sheet.items.filter(item => !chosen.has(item.id)); chosen.clear(); },
};
function swap(i, j) { const { items } = sheet; if (chosen.has(items[i].id) && !chosen.has(items[j].id)) [items[i], items[j]] = [items[j], items[i]]; }
function paste(items, by) {
  const fresh = items.map(item => ({ ...item, id: newId(), x: item.x + by, y: item.y + by }));
  sheet.items.push(...fresh);
  chosen = new Set(fresh.map(item => item.id));
}
function act(words) { const [name, ...rest] = words.split(' '); acts[name](rest); commit(); panel(); }

$('panel').addEventListener('click', event => {
  const at = event.target.closest('button');
  if (!at) return;
  const { act: words, color, pick: id, flag } = at.dataset;
  if (words) act(words);
  else if (color) paint(color, at.value);
  else if (id) event.shiftKey ? pick(...chosen, id) : pick(id);
  else if (flag) { const [key, which] = flag.split(' '), item = sheet.items.find(item => item.id === which); item[key] ? delete item[key] : item[key] = true; commit(); panel(); }
});
function paint(what, hex, tag) {
  if (what === 'paper') sheet.paper = hex; else for (const item of picked()) if (item.type !== 'picture') item[what] = hex;
  commit(tag);
  if (!tag) panel();
}
$('panel').addEventListener('input', ({ target }) => {
  if (target.dataset.color) return paint(target.dataset.color, target.value, target.dataset.color);
  const key = target.dataset.set;
  if (!key || target.type === 'number' && !Number.isFinite(target.valueAsNumber)) return;
  const value = key === 'text' || key === 'font' ? target.value : +target.value;
  change(item => { if (!'wh'.includes(key) || value >= 2) item[key] = value; }, key);
});
$('panel').addEventListener('change', panel);

/* ---------- adding ---------- */
const glyph = type => type === 'text' ? '<svg viewBox="0 0 24 24"><path d="M4 4h16v4h-6v13h-4V8H4z"/></svg>' : type === 'picture' ? '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M2 4h20v16H2zM4 6v9l5-5 4 4 3-3 4 4V6z"/></svg>'
  : `<svg viewBox="0 0 24 24">${drawing({ type, x: 2, y: type === 'dome' ? 7 : 2, w: 20, h: type === 'dome' ? 10 : 20, turn: 0, fade: 1, fill: 'currentColor' }).replace('fill="currentColor"', '')}</svg>`;
$('shelf').innerHTML = [...SHAPES, 'text', 'picture'].map(type => `<button data-add="${type}">${glyph(type)}${nameOf(type)}</button>`).join('');
$('shelf').addEventListener('click', event => {
  const type = event.target.closest('button')?.dataset.add;
  if (type === 'picture') return ask('image/*');
  if (type) add({ type, w: 160, h: type === 'dome' ? 80 : 160, fill: PALETTES[palette][type === 'text' ? 1 : 2 + sheet.items.length % 3], text: 'New words', size: 56, weight: 800 });
});
function add(from) {
  const item = readItem(from), shift = sheet.items.length % 5 * 18 - 36;
  if (!item) return;
  Object.assign(item, { x: (sheet.size[0] - item.w) / 2 + shift, y: (sheet.size[1] - item.h) / 2 + shift });
  sheet.items.push(item);
  chosen = new Set([item.id]);
  commit(); panel();
}
/** Shrinks a photo so the sheet stays small enough to keep. */
async function addPicture(file) {
  try {
    const bitmap = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width * k, height: bitmap.height * k });
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const fit = Math.min(sheet.size[0] * .6 / canvas.width, sheet.size[1] * .6 / canvas.height);
    add({ type: 'picture', w: canvas.width * fit, h: canvas.height * fit, src: canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', .85) });
  } catch { say('That picture could not be read'); }
}
function ask(kind) { $('file').accept = kind; $('file').value = ''; $('file').click(); }
async function take(file) {
  if (file.type.startsWith('image/')) return addPicture(file);
  let next = null;
  try { next = readSheet(JSON.parse(await file.text())); } catch { /* said below */ }
  if (use(next, 'Opened. Undo brings your last sheet back.') === false) say('That is not an Atelier file');
}
$('file').addEventListener('change', event => event.target.files[0] && take(event.target.files[0]));
addEventListener('dragover', event => event.preventDefault());
addEventListener('drop', event => { event.preventDefault(); for (const file of event.dataTransfer.files) take(file); });
addEventListener('paste', event => { const file = event.clipboardData?.files[0]; if (file) take(file); });

/* ---------- moving, sizing and turning on the sheet ---------- */
function point(event) { const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(stage.getScreenCTM().inverse()); return [at.x, at.y]; }
$('desk').addEventListener('pointerdown', event => {
  if (event.button || drag) return;
  const [x, y] = point(event), grip = event.target.dataset.grip, id = event.target.closest('[data-id]')?.dataset.id, item = sheet.items.find(item => item.id === id);
  stage.classList.add('by-hand');
  stage.focus({ preventScroll: true });
  event.preventDefault();
  if (grip) drag = { how: grip === 'turn' ? 'turn' : 'size', grip: +grip, was: { ...only() } };
  else if (item && !item.locked) {
    if (event.shiftKey) { chosen.has(id) ? chosen.delete(id) : chosen.add(id); pick(...chosen); } else if (!chosen.has(id)) pick(id);
    if (event.altKey) { paste(picked(), 0); draw(); }
    drag = { how: 'move', was: new Map(picked().filter(item => !item.locked).map(item => [item, [item.x, item.y]])), box: chosen.size && bounds(picked()) };
  } else { if (!event.shiftKey) pick(); drag = { how: 'band', keep: [...chosen] }; }
  Object.assign(drag, { x, y, id: event.pointerId });
  $('desk').setPointerCapture(event.pointerId);
});
$('desk').addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const [x, y] = point(event), dx = x - drag.x, dy = y - drag.y;
  if (!drag.live && Math.hypot(dx, dy) * stage.getScreenCTM().a < 3) return;
  drag.live = true;
  ways[drag.how](dx, dy, x, y, event);
  if (drag.how === 'band') marks(); else draw();
});
function drop(event) {
  if (drag?.id !== event.pointerId) return;
  const { live, how } = drag;
  drag = band = null;
  guides = [];
  if (live && how !== 'band') commit(); else marks();
  panel();
}
$('desk').addEventListener('pointerup', drop);
$('desk').addEventListener('pointercancel', drop);
const ways = {
  move(dx, dy, x, y, event) {
    if (!drag.box) return;
    if (event.shiftKey) Math.abs(dx) > Math.abs(dy) ? dy = 0 : dx = 0;
    guides = [];
    if (!event.metaKey && !event.ctrlKey) { dx += snap('x', 'w', dx, 0); dy += snap('y', 'h', dy, 1); }
    for (const [item, [ox, oy]] of drag.was) Object.assign(item, { x: round(ox + dx), y: round(oy + dy) });
  },
  size(dx, dy, x, y, event) {
    const { was, grip } = drag, item = only(), [ax, ay] = corner(was)[(grip + 2) % 4], [sx, sy] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][grip];
    let [w, h] = spin(x - ax, y - ay, -was.turn);
    w = Math.max(8, w * sx); h = Math.max(8, h * sy);
    if (event.shiftKey || was.type === 'text' || was.type === 'picture') { const k = Math.max(w / was.w, h / was.h); w = was.w * k; h = was.h * k; }
    if (was.type === 'text') { item.size = round(Math.min(600, Math.max(6, was.size * w / was.w))); item.spacing = round(was.spacing * item.size / was.size); ({ w, h } = measure(item)); }
    const [cx, cy] = spin(sx * w / 2, sy * h / 2, was.turn);
    Object.assign(item, { w: round(w), h: round(h), x: round(ax + cx - w / 2), y: round(ay + cy - h / 2) });
  },
  turn(dx, dy, x, y, event) {
    const item = only(), degrees = Math.atan2(y - item.y - item.h / 2, x - item.x - item.w / 2) * 180 / Math.PI + 90, near = Math.round(degrees / 45) * 45;
    const turn = event.shiftKey ? Math.round(degrees / 15) * 15 : Math.abs(degrees - near) < 3 ? near : Math.round(degrees);
    item.turn = turn > 180 ? turn - 360 : turn;
  },
  band(dx, dy) {
    band = { x: Math.min(drag.x, drag.x + dx), y: Math.min(drag.y, drag.y + dy), w: Math.abs(dx), h: Math.abs(dy) };
    const inside = item => { const box = bounds([item]); return !item.locked && !item.hidden && box.x < band.x + band.w && box.x + box.w > band.x && box.y < band.y + band.h && box.y + box.h > band.y; };
    chosen = new Set([...drag.keep, ...sheet.items.filter(inside).map(item => item.id)]);
  },
};
/** How far to nudge a move so an edge or middle meets the sheet's or another item's. */
function snap(way, long, by, axis) {
  const lines = [0, sheet.size[axis] / 2, sheet.size[axis]], { box } = drag, reach = 6 / stage.getScreenCTM().a;
  for (const item of sheet.items) if (!chosen.has(item.id) && !item.hidden) { const other = bounds([item]); lines.push(other[way], other[way] + other[long] / 2, other[way] + other[long]); }
  let best = reach, to = 0, at = null;
  for (const mine of [box[way], box[way] + box[long] / 2, box[way] + box[long]]) for (const line of lines) if (Math.abs(line - mine - by) < best) { best = Math.abs(line - mine - by); to = line - mine - by; at = line; }
  if (at !== null) guides.push([way, at]);
  return to;
}
stage.addEventListener('dblclick', () => $('panel').querySelector('textarea')?.select());

/* ---------- keys and buttons ---------- */
addEventListener('keydown', event => {
  stage.classList.remove('by-hand');
  const typing = event.target.closest('input:not([type=range], [type=color]), textarea, select'), key = event.key.toLowerCase(), mod = event.metaKey || event.ctrlKey;
  if (mod && key === 'z') { event.preventDefault(); return travel(event.shiftKey ? steps.redo() : steps.undo()); }
  if (typing) return;
  const arrow = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key], onSheet = event.target === stage || event.target === document.body;
  if (mod) {
    if (key === 'a') pick(...sheet.items.filter(item => !item.locked && !item.hidden).map(item => item.id));
    else if (key === 'd' && chosen.size) act('double');
    else if (key === 'c' && chosen.size) clip = structuredClone(picked());
    else if (key === 'v' && clip.length) { paste(clip, 24); clip = structuredClone(picked()); commit(); panel(); return; }
    else return;
  } else if ((key === 'delete' || key === 'backspace') && chosen.size) act('remove');
  else if (key === 'escape' && chosen.size) pick();
  else if (key === ']' && chosen.size) act('up');
  else if (key === '[' && chosen.size) act('down');
  else if (arrow && onSheet && chosen.size) { change(item => { if (!item.locked) { const by = event.shiftKey ? 10 : 1; item.x += arrow[0] * by; item.y += arrow[1] * by; } }, 'nudge'); panel(); }
  else if (key === 'tab' && event.target === stage && sheet.items.length) {
    const next = sheet.items.findIndex(item => chosen.has(item.id)) + (event.shiftKey ? -1 : 1);
    if (!chosen.size && event.shiftKey || next < 0 || next >= sheet.items.length) return pick();
    pick(sheet.items[next].id);
  } else return;
  event.preventDefault();
});
$('undo').onclick = () => travel(steps.undo());
$('redo').onclick = () => travel(steps.redo());
$('new').onclick = () => use({ size: sheet.size, paper: sheet.paper, items: [] }, 'A clean sheet. Undo brings the last one back.');
$('open').onclick = () => ask('.json,application/json,image/*');
$('invent').onclick = () => use(compose(sheet.size, palette = Object.keys(PALETTES)[Math.floor(Math.random() * 5)]));
$('share').onclick = async () => sheet.items.some(item => item.type === 'picture') ? say('A link cannot carry pictures. Save an Atelier file instead.') : copy(await linkTo(sheet), 'Link copied. It holds the whole sheet.');
$('saves').addEventListener('click', async event => {
  const kind = event.target.closest('button')?.dataset.save;
  if (!kind) return;
  $('saves').hidePopover();
  if (kind === 'json') return saveFile('atelier.json', JSON.stringify(sheet));
  if (kind === 'svg') return saveFile('atelier.svg', markup(sheet));
  const picture = new Image(), [w, h] = sheet.size, canvas = Object.assign(document.createElement('canvas'), { width: w * 3, height: h * 3 });
  picture.src = `data:image/svg+xml,${encodeURIComponent(markup(sheet))}`;
  await picture.decode();
  canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
  canvas.toBlob(blob => saveFile('atelier.png', blob));
});
addEventListener('resize', marks);

commit();
panel();
await onLink(value => use(readSheet(value), 'Opened from the link. Undo brings your last sheet back.'));
