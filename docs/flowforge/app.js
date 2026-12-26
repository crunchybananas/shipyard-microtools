// The board: parts you can move and join, wires, undo, saving and links. flow.mjs does the working out.
import { EXAMPLES, NOTHING, PARTS, brief, canJoin, evaluate, inOrder, join, readFlow, requestKey } from './flow.mjs';

const $ = id => document.getElementById(id);
const make = (tag, props = {}, ...kids) => { const node = Object.assign(document.createElement(tag), props); node.append(...kids); return node; };
const board = $('board'), world = $('world'), wires = $('wires'), panel = $('panel'), narrow = matchMedia('(max-width: 760px)');
const NOW = 'flowforge_now', SAVED = 'flowforge_flows';

let flow = readFlow(), results = new Map(), chosen = null, armed = null;
const view = { x: 0, y: 0, k: 1 }, drawn = new Map(), paths = new Map(), fetched = new Map();
const nodeOf = id => flow.nodes.find(node => node.id === id);
const wireKey = ({ from, to }) => `${from.nodeId}.${from.portName}>${to.nodeId}.${to.portName}`;

const store = {
  read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
};
let toastTimer;
function say(words) {
  $('toast').textContent = words;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200);
}

// ---- History. Each step is the whole flow as text; typing in one field counts as one step.

let past = [], future = [], present = JSON.stringify(flow), lastTag = null;
function commit(tag = null) {
  const next = JSON.stringify(flow);
  if (next !== present) {
    if (!tag || tag !== lastTag) past = [...past.slice(-99), present];
    future = [];
    present = next;
    store.write(NOW, flow);
  }
  lastTag = tag;
  update();
}
function travel(from, to) {
  if (!from.length) return;
  to.push(present);
  present = from.pop();
  lastTag = null;
  flow = readFlow(JSON.parse(present));
  store.write(NOW, flow);
  rebuild();
}
const undo = () => travel(past, future), redo = () => travel(future, past);

function open(next, fitted = true) {
  flow = next;
  rebuild();
  commit();
  choose(flow.nodes.findLast(({ id }) => results.get(id).state === 'ok')?.id ?? null);
  if (fitted) fit();
}

// ---- Showing values

const kindOf = value => value === NOTHING || value == null ? 'none' : Array.isArray(value) ? 'list' : typeof value;
const plain = value => typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? String(value);

/** A value as a chart, a table, a list, or text, whichever reads best. */
function show(value, rows) {
  if (value?.bars) {
    const most = Math.max(...value.bars.map(bar => Math.abs(bar.size)), 1e-9);
    return make('div', { className: 'bars' }, ...value.bars.slice(0, rows * 2).flatMap(({ name, size }) => {
      const bar = make('i', { className: size < 0 ? 'under' : '' });
      bar.style.width = `${Math.abs(size) / most * 100}%`;
      return [make('span', { textContent: name }), make('div', {}, bar), make('b', { textContent: brief(size) })];
    }));
  }
  if (Array.isArray(value) && value.length) {
    const list = value.slice(0, rows), records = list.every(item => item && typeof item === 'object' && !Array.isArray(item));
    const names = records ? [...new Set(list.flatMap(Object.keys))].slice(0, 8) : [];
    const cell = item => make('td', { textContent: item === undefined ? '' : brief(item, 60), className: typeof item === 'number' ? 'number' : '' });
    const table = make('table', {}, ...records ? [make('tr', {}, ...names.map(name => make('th', { textContent: name })))] : [], ...list.map(item => make('tr', {}, ...records ? names.map(name => cell(item[name])) : [cell(item)])));
    return make('div', { className: 'table' }, table, ...value.length > rows ? [make('p', { textContent: `and ${value.length - rows} more` })] : []);
  }
  return make('pre', { textContent: plain(value).slice(0, rows * 400), className: kindOf(value) });
}
/** What an input is receiving now. */
function arriving(node, port) {
  const wire = flow.connections.find(({ to }) => to.nodeId === node.id && to.portName === port), source = wire && nodeOf(wire.from.nodeId);
  return source && results.get(source.id)?.values[PARTS[source.type].outputs.indexOf(wire.from.portName)];
}

// ---- Drawing parts

function drawNode(node) {
  const part = PARTS[node.type], root = make('article', { className: 'node', id: node.id, tabIndex: 0 });
  root.setAttribute('role', 'group');
  root.dataset.type = node.type;
  const fields = part.fields.map(field => {
    const input = make(field.kind === 'choice' ? 'select' : field.kind === 'area' || field.hint ? 'textarea' : 'input', { id: `${node.id}-${field.name}`, spellcheck: false, autocomplete: 'off' });
    if (field.kind === 'choice') input.append(...field.options.map(option => make('option', { textContent: option })));
    if (field.hint) { input.rows = 1; input.placeholder = field.hint; }
    if (field.kind === 'area') input.rows = 5;
    input.value = node.fields[field.name];
    input.oninput = () => { node.fields[field.name] = input.value; commit(input.id); };
    return make('label', {}, make('span', { textContent: field.name }), input, ...field.hint ? [make('div', { className: 'chips' })] : []);
  });
  const port = (name, side) => {
    const button = make('button', { type: 'button', className: `port ${side}` }, make('i'), make('span', { textContent: name }), make('b'));
    Object.assign(button.dataset, { node: node.id, port: name, side });
    return button;
  };
  root.append(
    make('header', {}, make('h2', { textContent: part.title })),
    ...fields,
    ...part.action ? [make('button', { type: 'button', className: 'act', textContent: part.action, onclick: () => ACTIONS[node.type](node) })] : [],
    make('div', { className: 'ports' }, make('div', {}, ...part.inputs.map(name => port(name, 'in'))), make('div', {}, ...part.outputs.map(name => port(name, 'out')))),
    make('p', { className: 'note' }), make('div', { className: 'result' }),
  );
  root.addEventListener('focusin', () => choose(node.id));
  world.append(root);
  drawn.set(node.id, root);
  place(node);
}
const place = node => { drawn.get(node.id).style.transform = `translate(${node.x}px, ${node.y}px)`; };

function rebuild() {
  for (const root of drawn.values()) root.remove();
  drawn.clear();
  armed = null;
  if (chosen && !chosen.includes('>') && !nodeOf(chosen)) chosen = null;
  flow.nodes.forEach(drawNode);
  update();
}

/** Works everything out again and shows it. Runs after every change. */
function update() {
  const before = results;
  results = evaluate(flow, fetched);
  for (const node of flow.nodes) {
    const root = drawn.get(node.id), part = PARTS[node.type], { state, message, values } = results.get(node.id);
    root.dataset.state = state;
    root.setAttribute('aria-label', `${part.title}. ${message ?? 'Working'}`);
    root.querySelector('.note').textContent = message ?? '';
    root.querySelectorAll('.port').forEach(port => {
      const out = port.dataset.side === 'out', value = out ? values[part.outputs.indexOf(port.dataset.port)] : arriving(node, port.dataset.port);
      const known = out ? state === 'ok' : value !== undefined;
      port.dataset.kind = known ? kindOf(value) : 'none';
      port.lastChild.textContent = out && known ? brief(value) : '';
      port.setAttribute('aria-label', `${out ? 'Output' : 'Input'} ${port.dataset.port}${known ? `: ${brief(value)}` : ''}`);
    });
    const result = root.querySelector('.result');
    result.replaceChildren(...state === 'ok' && !part.outputs.length ? [show(values[0], 8)] : []);
    if (node.type === 'console' && state === 'ok' && plain(values[0]) !== plain(before.get(node.id)?.values[0])) console.log(node.fields.label, values[0]);
  }
  $('empty').hidden = flow.nodes.length > 0;
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
  drawWires(before);
  drawPanel();
}

function choose(id) {
  if (chosen === id) return;
  chosen = id;
  lastTag = null;
  drawWires();
  drawPanel();
}

// ---- Wires

const curve = (a, b) => { const pull = Math.max(40, Math.min(160, Math.abs(b.x - a.x) / 2)); return `M${a.x} ${a.y}C${a.x + pull} ${a.y} ${b.x - pull} ${b.y} ${b.x} ${b.y}`; };
/** The middle of a port's dot, in board units. */
function dot(id, name, side) {
  const node = nodeOf(id), spot = drawn.get(id).querySelector(`.port.${side}[data-port="${name}"] i`);
  return { x: node.x + spot.offsetLeft + spot.offsetWidth / 2, y: node.y + spot.offsetTop + spot.offsetHeight / 2 };
}
const route = wire => paths.get(wireKey(wire)).forEach(path => path.setAttribute('d', curve(dot(wire.from.nodeId, wire.from.portName, 'out'), dot(wire.to.nodeId, wire.to.portName, 'in'))));
const svg = className => { const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('class', className); return path; };

function drawWires(before) {
  for (const [id, root] of drawn) { root.classList.toggle('chosen', id === chosen); suggest(nodeOf(id), id === chosen); }
  const keep = new Set(flow.connections.map(wireKey));
  for (const [key, pair] of paths) if (!keep.has(key)) { pair.forEach(path => path.remove()); paths.delete(key); }
  for (const wire of flow.connections) {
    const key = wireKey(wire), added = !paths.has(key);
    if (added) {
      const line = svg('line'), grip = svg('grip');
      grip.dataset.wire = key;
      wires.append(line, grip);
      paths.set(key, [line, grip]);
    }
    const [line] = paths.get(key), at = PARTS[nodeOf(wire.from.nodeId).type].outputs.indexOf(wire.from.portName);
    const { state, values } = results.get(wire.from.nodeId), value = values[at];
    line.dataset.kind = state === 'ok' ? kindOf(value) : 'none';
    line.classList.toggle('chosen', key === chosen);
    if (before && state === 'ok' && value !== NOTHING && !added && plain(value) !== plain(before.get(wire.from.nodeId)?.values[at])) line.animate([{ strokeWidth: 7 }, { strokeWidth: 3 }], 450);
    route(wire);
  }
}

/** Offers the names found in the arriving data, so that nobody has to remember them. */
function suggest(node, on) {
  const boxes = drawn.get(node.id).querySelectorAll('.chips');
  if (!boxes.length) return;
  const value = on ? arriving(node, PARTS[node.type].inputs[0]) : null, inside = node.type === 'jsonpath';
  const sample = inside || !Array.isArray(value) ? value : value[0];
  const words = !sample || typeof sample !== 'object' ? [] : Object.keys(sample).slice(0, 8).map(key => inside ? key : /^[A-Za-z_$][\w$]*$/.test(key) ? `item.${key}` : `item[${JSON.stringify(key)}]`);
  boxes.forEach(box => {
    if (box.dataset.words === words.join()) return;
    box.dataset.words = words.join();
    const input = box.previousSibling;
    box.replaceChildren(...words.map(word => make('button', { type: 'button', textContent: word, onclick: () => {
      const simple = /^\s*(item)?[\w.$]*\s*$/.test(input.value);
      input.setRangeText(word, simple ? 0 : input.selectionStart, simple ? input.value.length : input.selectionEnd, 'end');
      input.dispatchEvent(new Event('input'));
      input.focus();
    } })));
  });
}

// ---- The panel beside the board

function drawPanel() {
  const node = nodeOf(chosen), wire = !node && flow.connections.find(item => wireKey(item) === chosen);
  const value = (name, data) => make('section', {}, make('h3', {}, name, make('button', { type: 'button', textContent: 'Copy', onclick: () => copy(plain(data), 'Copied') })), show(data, 100));
  if (node) {
    const part = PARTS[node.type], { state, message, values } = results.get(node.id);
    panel.replaceChildren(
      make('h2', { textContent: part.title }), make('p', { textContent: message ?? part.about, className: state }),
      ...values.flatMap((data, i) => data === NOTHING ? [] : [value(part.outputs[i] ?? 'Result', data)]),
      ...part.outputs.length ? part.inputs.flatMap(name => { const data = arriving(node, name); return data === undefined || data === NOTHING ? [] : [value(`From ${name}`, data)]; }) : [],
      make('div', { className: 'row' }, make('button', { type: 'button', textContent: 'Duplicate', onclick: duplicate }), make('button', { type: 'button', textContent: 'Delete part', onclick: remove })),
    );
  } else if (wire) panel.replaceChildren(make('h2', { textContent: 'Wire' }), make('p', { textContent: `${PARTS[nodeOf(wire.from.nodeId).type].title} to ${PARTS[nodeOf(wire.to.nodeId).type].title}` }), make('div', { className: 'row' }, make('button', { type: 'button', textContent: 'Remove wire', onclick: remove })));
  else panel.replaceChildren(make('h2', { textContent: 'Data' }), make('p', { textContent: 'Choose a part or a wire to see what is passing through it.' }));
}
async function copy(words, done) {
  try { await navigator.clipboard.writeText(words); say(done); } catch { say('This browser would not allow copying'); }
}

// ---- Changing the flow

const freshId = () => `node-${1 + flow.nodes.reduce((most, { id }) => Math.max(most, Number(id.slice(5)) || 0), 0)}`;
function addPart(type, at, wire = null) {
  const node = { id: freshId(), type, x: Math.round(at.x), y: Math.round(at.y), fields: Object.fromEntries(PARTS[type].fields.map(({ name, value }) => [name, value])) };
  flow.nodes.push(node);
  drawNode(node);
  if (wire?.side === 'out') join(flow, { nodeId: wire.node, portName: wire.port }, { nodeId: node.id, portName: PARTS[type].inputs[0] });
  if (wire?.side === 'in') join(flow, { nodeId: node.id, portName: PARTS[type].outputs[0] }, { nodeId: wire.node, portName: wire.port });
  chosen = node.id;
  return node;
}
/** Adds beside the chosen part, already joined to it when that makes sense. Otherwise in the middle. */
function addNext(type) {
  const from = nodeOf(chosen), output = from && PARTS[from.type].outputs[0], joined = output && PARTS[type].inputs.length;
  const middle = toBoard(board.clientWidth / 2, board.clientHeight / 2);
  const at = joined ? { x: from.x + drawn.get(from.id).offsetWidth + 90, y: from.y } : { x: middle.x - 100, y: middle.y - 60 };
  const taken = () => flow.nodes.some(node => Math.abs(node.x - at.x) < 180 && at.y > node.y - 90 && at.y < node.y + drawn.get(node.id).offsetHeight + 20);
  while (taken()) at.y += 40;
  const node = addPart(type, at, joined ? { side: 'out', node: from.id, port: output } : null);
  commit();
  reveal(node);
}
function remove() {
  if (!chosen) return;
  flow.connections = flow.connections.filter(wire => wireKey(wire) !== chosen && wire.from.nodeId !== chosen && wire.to.nodeId !== chosen);
  flow.nodes = flow.nodes.filter(node => node.id !== chosen);
  drawn.get(chosen)?.remove();
  drawn.delete(chosen);
  chosen = null;
  commit();
}
function duplicate() {
  const node = nodeOf(chosen);
  if (!node) return;
  const twin = { ...node, id: freshId(), x: node.x + 30, y: node.y + drawn.get(node.id).offsetHeight + 24, fields: { ...node.fields } };
  flow.nodes.push(twin);
  drawNode(twin);
  chosen = twin.id;
  commit();
  reveal(twin);
}
/** Lays parts out in columns, each one after everything it needs. */
function tidy() {
  const depth = new Map(), columns = [];
  for (const node of inOrder(flow)) {
    const sources = flow.connections.filter(({ to }) => to.nodeId === node.id).map(({ from }) => nodeOf(from.nodeId));
    depth.set(node.id, Math.max(-1, ...sources.map(({ id }) => depth.get(id))) + 1);
    const pull = sources.length ? sources.reduce((sum, { y }) => sum + y, 0) / sources.length : node.y;
    (columns[depth.get(node.id)] ??= []).push({ node, pull });
  }
  let x = 0;
  for (const column of columns) {
    const sizes = column.sort((a, b) => a.pull - b.pull).map(({ node }) => drawn.get(node.id));
    let y = -(sizes.reduce((sum, root) => sum + root.offsetHeight, 0) + 40 * (sizes.length - 1)) / 2;
    column.forEach(({ node }, i) => { Object.assign(node, { x, y: Math.round(y) }); place(node); y += sizes[i].offsetHeight + 40; });
    x += Math.max(...sizes.map(root => root.offsetWidth)) + 90;
  }
  commit();
  fit();
}

const ACTIONS = {
  async 'http-input'(node) {
    const key = requestKey(node);
    fetched.set(key, { state: 'waiting', message: 'Asking…' });
    update();
    try {
      const answer = await fetch(node.fields.url, { method: node.fields.method, credentials: 'omit', signal: AbortSignal.timeout(15000) });
      if (!answer.ok) throw new Error(`The site answered ${answer.status}`);
      fetched.set(key, { state: 'ok', values: [await answer.json()] });
    } catch (error) {
      fetched.set(key, { state: 'error', message: error instanceof SyntaxError ? 'The answer was not JSON' : error instanceof TypeError ? 'Could not reach that address from a web page' : error.name === 'TimeoutError' ? 'No answer after 15 seconds' : error.message });
    }
    update();
  },
  download(node) {
    const { state, values } = results.get(node.id);
    if (state === 'ok') saveFile(node.fields.filename || 'output.json', plain(values[0])); else say('There is nothing to save yet');
  },
};
function saveFile(name, words) {
  const link = make('a', { href: URL.createObjectURL(new Blob([words])), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// ---- Moving around

const toBoard = (x, y) => ({ x: (x - view.x) / view.k, y: (y - view.y) / view.k });
const local = event => { const box = board.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
function look() {
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
  board.style.setProperty('--grid', `${100 * view.k}px`);
  board.style.backgroundPosition = `${view.x}px ${view.y}px`;
}
function zoom(factor, at = { x: board.clientWidth / 2, y: board.clientHeight / 2 }) {
  const k = Math.max(.25, Math.min(2, view.k * factor)), ratio = k / view.k;
  Object.assign(view, { k, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio });
  look();
}
/** Shows the whole flow, or, where that would be too small to read, as much of its start as fits. */
function fit() {
  if (!flow.nodes.length) return;
  const boxes = flow.nodes.map(({ id, x, y }) => ({ x, y, r: x + drawn.get(id).offsetWidth, b: y + drawn.get(id).offsetHeight }));
  const x = Math.min(...boxes.map(box => box.x)), y = Math.min(...boxes.map(box => box.y)), w = Math.max(...boxes.map(box => box.r)) - x, h = Math.max(...boxes.map(box => box.b)) - y;
  const across = board.clientWidth - 48, down = board.clientHeight - 100;
  view.k = Math.max(narrow.matches ? .5 : .4, Math.min(1, across / w, down / h));
  view.x = 24 + Math.max(0, (across - w * view.k) / 2) - x * view.k;
  view.y = 24 + Math.max(0, (down - h * view.k) / 2) - y * view.k;
  look();
}
function reveal(node) {
  const root = drawn.get(node.id), pad = 24, shift = (at, size, room) => at < pad ? pad - at : at + size > room - pad ? Math.max(pad - at, room - pad - at - size) : 0;
  view.x += shift(view.x + node.x * view.k, root.offsetWidth * view.k, board.clientWidth);
  view.y += shift(view.y + node.y * view.k, root.offsetHeight * view.k, board.clientHeight - 56);
  look();
}

// ---- Joining: drag from port to port, or press one and then the other

const loose = svg('loose');
const ends = (a, b) => a.side === 'out' ? [{ nodeId: a.node, portName: a.port }, { nodeId: b.node, portName: b.port }] : [{ nodeId: b.node, portName: b.port }, { nodeId: a.node, portName: a.port }];
const fits = (a, b) => a.side !== b.side && canJoin(flow, ...ends(a, b));
function arm(port) {
  armed = port;
  for (const button of world.querySelectorAll('.port')) button.classList.toggle('open', !!port && fits(port, { ...button.dataset }));
  board.classList.toggle('joining', !!port);
  if (!port) loose.remove();
}
function finish(target) {
  if (fits(armed, target)) { join(flow, ...ends(armed, target)); chosen = armed.side === 'out' ? target.node : armed.node; arm(null); commit(); }
  else { say(armed.side === target.side ? 'Join an output to an input' : 'That would send the flow round in a circle'); arm(null); }
}
/** The port under or near the pointer, or the first free one on the part under it. */
function portNear(event) {
  let best = null, least = 26;
  for (const button of world.querySelectorAll('.port.open')) {
    const box = button.firstChild.getBoundingClientRect(), far = Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
    if (far < least) { least = far; best = button; }
  }
  const under = document.elementFromPoint(event.clientX, event.clientY), open = [...under?.closest('.node')?.querySelectorAll('.port.open') ?? []];
  best ??= under?.closest('.port.open') ?? open.find(button => button.dataset.side === 'out' || !flow.connections.some(({ to }) => to.nodeId === button.dataset.node && to.portName === button.dataset.port)) ?? open[0];
  return best ? { ...best.dataset } : null;
}

// ---- Pointer: one gesture at a time, and two fingers to zoom

const touches = new Map();
let gesture = null;
board.addEventListener('pointerdown', event => {
  if (event.button || event.target.closest('#tools')) return;
  touches.set(event.pointerId, local(event));
  if (touches.size === 2) { if (gesture?.kind === 'wire') arm(null); if (gesture?.kind === 'node' && gesture.moved) commit(); gesture = { kind: 'pinch' }; return; }
  if (event.target.closest('input, textarea, select, .act, .chips, .result')) return;
  const port = event.target.closest('.port'), root = event.target.closest('.node'), at = local(event);
  if (port) {
    if (port.hasPointerCapture(event.pointerId)) port.releasePointerCapture(event.pointerId);
    gesture = { kind: 'wire', at, port: { ...port.dataset } };
  } else if (root) {
    const node = nodeOf(root.id);
    root.parentNode.append(root);
    gesture = { kind: 'node', node, at, from: { x: node.x, y: node.y } };
    choose(node.id);
  } else {
    gesture = { kind: 'pan', at, from: { ...view }, wire: event.target.dataset?.wire };
  }
});
addEventListener('pointermove', event => {
  if (touches.has(event.pointerId)) {
    const before = touches.get(event.pointerId), at = local(event);
    if (gesture?.kind === 'pinch' && touches.size === 2) {
      const [other] = [...touches].filter(([id]) => id !== event.pointerId).map(([, spot]) => spot);
      const middle = { x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 };
      view.x += (at.x - before.x) / 2;
      view.y += (at.y - before.y) / 2;
      zoom(Math.hypot(at.x - other.x, at.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y)), middle);
    }
    touches.set(event.pointerId, at);
  }
  if (!gesture || gesture.kind === 'pinch') return;
  const at = local(event), dx = at.x - gesture.at.x, dy = at.y - gesture.at.y;
  if (!gesture.moved && Math.hypot(dx, dy) < 5) return;
  if (!gesture.moved) {
    gesture.moved = true;
    if (gesture.kind === 'shelf') Object.assign(gesture, { kind: 'node', node: addPart(gesture.type, { x: 0, y: 0 }), at: { x: 0, y: 0 }, from: { x: -100 - view.x / view.k, y: -20 - view.y / view.k } });
    if (gesture.kind === 'wire') {
      // Pulling on a joined input lifts its wire off, ready to go somewhere else.
      const held = gesture.port.side === 'in' && flow.connections.find(({ to }) => to.nodeId === gesture.port.node && to.portName === gesture.port.port);
      if (held) { flow.connections = flow.connections.filter(wire => wire !== held); gesture.port = { side: 'out', node: held.from.nodeId, port: held.from.portName }; gesture.lifted = true; update(); }
      arm(gesture.port);
      wires.append(loose);
    }
  }
  const { from } = gesture;
  if (gesture.kind === 'pan') { view.x = from.x + dx; view.y = from.y + dy; look(); }
  if (gesture.kind === 'node') {
    const { node } = gesture, now = local(event);
    node.x = Math.round(from.x + (now.x - gesture.at.x) / view.k);
    node.y = Math.round(from.y + (now.y - gesture.at.y) / view.k);
    place(node);
    flow.connections.filter(wire => wire.from.nodeId === node.id || wire.to.nodeId === node.id).forEach(wire => paths.has(wireKey(wire)) && route(wire));
  }
  if (gesture.kind === 'wire') {
    const { node, port, side } = gesture.port, near = portNear(event), tip = near ? dot(near.node, near.port, near.side) : toBoard(at.x, at.y), start = dot(node, port, side);
    loose.setAttribute('d', side === 'out' ? curve(start, tip) : curve(tip, start));
  }
});
function release(event) {
  touches.delete(event.pointerId);
  const done = gesture;
  if (!done || done.kind === 'pinch' && touches.size) return;
  gesture = null;
  if (done.kind === 'node' && done.moved) {
    const box = board.getBoundingClientRect(), outside = done.type && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
    if (outside) remove(); else commit();
  }
  if (done.kind === 'pan' && !done.moved) { if (armed) arm(null); choose(done.wire ?? null); if (!done.wire) document.activeElement?.blur(); }
  if (done.kind === 'wire' && done.moved) {
    const target = event.type === 'pointerup' && portNear(event);
    if (target) finish(target);
    else if (event.type === 'pointerup' && !done.lifted) { loose.remove(); pick(event, done.port); }
    else { arm(null); commit(); }
  }
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
world.addEventListener('click', event => {
  const button = event.target.closest('.port');
  if (!button) return;
  const port = { ...button.dataset };
  if (!armed) { choose(port.node); arm(port); say(`Now press an ${port.side === 'out' ? 'input' : 'output'} to join`); } else if (armed.node === port.node && armed.port === port.port && armed.side === port.side) arm(null); else finish(port);
});
board.addEventListener('dblclick', event => { if (event.target === board || event.target === world) pick(event); });
board.addEventListener('wheel', event => {
  const scroller = event.target.closest('textarea, .result');
  if (scroller && scroller.scrollHeight > scroller.clientHeight + 1 && !event.ctrlKey) return;
  event.preventDefault();
  if (event.ctrlKey || event.metaKey) return zoom(Math.exp(-event.deltaY * (event.deltaMode ? .05 : .01)), local(event));
  const step = event.deltaMode ? 24 : 1;
  view.x -= event.deltaX * step;
  view.y -= event.deltaY * step;
  look();
}, { passive: false });

// ---- The shelf and the picker

const GROUPS = Object.entries(Object.groupBy(Object.entries(PARTS), ([, { group }]) => group));
/** Buttons for every part that `suits`, in their groups. */
const partButtons = (use, suits = () => true) => GROUPS.flatMap(([group, parts]) => {
  const buttons = parts.filter(([, part]) => suits(part)).map(([type, { title, about }]) => { const button = make('button', { type: 'button', title: about, onclick: () => use(type) }, title); button.dataset.part = type; return button; });
  return buttons.length ? [make('section', {}, make('h3', { textContent: group }), ...buttons)] : [];
});
const planButtons = () => EXAMPLES.map(({ title, flow: plan, id }) => { const button = make('button', { type: 'button', textContent: title, onclick: () => { $('library').close(); open(plan()); } }); button.dataset.plan = id; return button; });

const shelf = $('shelf');
shelf.append(...partButtons(addNext), make('section', {}, make('h3', { textContent: 'Plans to try' }), ...planButtons()));
shelf.addEventListener('pointerdown', event => {
  const type = event.target.dataset.part;
  if (type && event.pointerType === 'mouse' && !event.button) gesture = { kind: 'shelf', type, at: local(event) };
});

/** Asks which part to add. Coming from a loose wire, it offers only what that wire can join. */
function pick(event, wire = null) {
  const at = event ? toBoard(...Object.values(local(event))) : null, picker = $('picker');
  picker.replaceChildren(...partButtons(type => {
    picker.close();
    if (!at) return addNext(type);
    addPart(type, wire?.side === 'in' ? { x: at.x - 210, y: at.y - 60 } : { x: at.x, y: at.y - 60 }, wire);
    commit();
  }, part => !wire || (wire.side === 'out' ? part.inputs : part.outputs).length));
  picker.showModal();
  picker.style.left = event ? `${Math.max(8, Math.min(event.clientX, innerWidth - picker.offsetWidth - 8))}px` : '';
  picker.style.top = event ? `${Math.max(8, Math.min(event.clientY, innerHeight - picker.offsetHeight - 8))}px` : '';
}
$('picker').onclose = () => arm(null);
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

// ---- Saving, files and links

function drawLibrary() {
  const saved = store.read(SAVED), list = Array.isArray(saved) ? saved : [];
  $('saved').replaceChildren(...list.map((item, i) => {
    const bin = make('button', { type: 'button', textContent: 'Delete' });
    bin.setAttribute('aria-label', `Delete ${item.name}`);
    bin.onclick = () => { if (bin.textContent === 'Delete') bin.textContent = 'Sure?'; else { store.write(SAVED, list.toSpliced(i, 1)); drawLibrary(); } };
    return make('div', { className: 'row' }, make('button', { type: 'button', textContent: item.name, onclick: () => { $('library').close(); open(readFlow(item)); } }), bin);
  }));
}
$('flows').onclick = () => { drawLibrary(); $('library').showModal(); };
$('plans').append(...planButtons());
$('close').onclick = () => $('library').close();
$('save').onsubmit = event => {
  event.preventDefault();
  const name = $('name').value.trim(), saved = store.read(SAVED), others = (Array.isArray(saved) ? saved : []).filter(item => item.name !== name);
  if (!name) return;
  say(store.write(SAVED, [{ name, timestamp: Date.now(), ...flow }, ...others]) ? `Saved ${name}` : 'This browser would not save it. Try Export file.');
  drawLibrary();
};
$('export').onclick = () => saveFile('flow.flowforge.json', JSON.stringify(flow, null, 2));
$('import').onclick = () => $('file').click();
$('file').onchange = async ({ target }) => {
  const [file] = target.files;
  target.value = '';
  try {
    const next = readFlow(JSON.parse(await file.text()));
    if (!next.nodes.length) throw new Error('empty');
    $('library').close();
    open(next);
  } catch { say('That file does not hold a flow'); }
};

const LIMIT = 2e6; // characters a link may unpack to
const through = (stream, bytes) => new Blob([bytes]).stream().pipeThrough(stream);
async function pack(value) {
  const bytes = new Uint8Array(await new Response(through(new CompressionStream('deflate-raw'), JSON.stringify(value))).arrayBuffer());
  return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
async function unpack(words) {
  const reader = through(new DecompressionStream('deflate-raw'), Uint8Array.from(atob(words.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt())).pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  for (let part; !(part = await reader.read()).done;) if ((text += part.value).length > LIMIT) throw new Error('too long');
  return JSON.parse(text);
}
$('share').onclick = async () => copy(`${location.origin}${location.pathname}#f=${await pack(flow)}`, 'Link copied. It holds the whole flow, data included.');
async function openLink() {
  if (!location.hash.startsWith('#f=')) return false;
  const words = location.hash.slice(3);
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const next = readFlow(await unpack(words));
    if (!next.nodes.length) throw new Error('empty');
    open(next);
    say(past.length > 1 ? 'Opened a shared flow. Undo brings yours back.' : 'Opened a shared flow');
    return true;
  } catch { say('That link is damaged or incomplete'); return false; }
}
addEventListener('hashchange', openLink);

// ---- Buttons and keys

$('undo').onclick = undo;
$('redo').onclick = redo;
$('new').onclick = () => { open(readFlow()); say('Started afresh. Undo brings the last flow back.'); };
$('tidy').onclick = tidy;
$('add').onclick = () => pick();
$('fit').onclick = fit;
$('in').onclick = () => zoom(1.25);
$('out').onclick = () => zoom(.8);
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]') || event.target.matches('input, textarea, select')) return;
  const command = event.metaKey || event.ctrlKey, key = event.key.toLowerCase(), arrow = ARROWS[event.key], node = nodeOf(chosen);
  if (command && key === 'z') { event.shiftKey ? redo() : undo(); } else if (command && key === 'y') redo();
  else if (command && key === 'd') duplicate();
  else if (command && key === 's') $('flows').click();
  else if (event.key === 'Delete' || event.key === 'Backspace') remove();
  else if (event.key === 'Escape') arm(null);
  else if (arrow && !command && event.target.matches('.node') && node) { node.x += arrow[0] * 10; node.y += arrow[1] * 10; place(node); commit(`move ${node.id}`); }
  else if (arrow && !command && event.target === board) { view.x -= arrow[0] * 60; view.y -= arrow[1] * 60; look(); } else return;
  event.preventDefault();
});
new ResizeObserver(() => look()).observe(board);

const kept = readFlow(store.read(NOW));
open(kept.nodes.length ? kept : EXAMPLES[0].flow());
past = [];
await openLink();
update();
document.fonts.ready.then(() => flow.connections.forEach(route));
