// What each part does, and how values travel along the wires. No drawing happens here.
import { compile } from './expression.mjs';

/** Sent down a branch that was not taken. Everything after it simply waits. */
export const NOTHING = Symbol('nothing');

const listOf = value => Array.isArray(value) ? value : [value];
const perItem = (expression, list) => {
  const run = compile(expression, ['item', 'index']);
  return listOf(list).map((item, index) => { try { return run(item, index); } catch (error) { throw new Error(`Item ${index + 1}: ${error.message}`); } });
};
function number(value, name) {
  const n = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (typeof n !== 'number' || Number.isNaN(n)) throw new Error(`${name} is ${value === undefined ? 'missing' : JSON.stringify(value)}, not a number`);
  return n;
}
const compareValues = (a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'en', { numeric: true });

/** Rows from comma-separated text, using the first line as names. Numbers become numbers. */
export function parseTable(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  const endCell = () => { rows.at(-1).push(cell.trim()); cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',' || c === '\t') endCell();
    else if (c === '\n') { endCell(); rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  endCell();
  const [names, ...lines] = rows.filter(row => row.some(Boolean));
  if (!names) throw new Error('Paste a table with names in the first line');
  return lines.map(line => Object.fromEntries(names.map((name, i) => [name || `column ${i + 1}`, line[i] && Number.isFinite(Number(line[i])) ? Number(line[i]) : line[i] ?? ''])));
}

const text = (name, value, hint) => ({ name, kind: 'text', value, hint });
const area = (name, value) => ({ name, kind: 'area', value });
const choice = (name, options) => ({ name, kind: 'choice', value: options[0], options });

/** Every part. `run` gets its inputs and field values and returns one value per output. */
export const PARTS = {
  'csv-input': { title: 'Table', group: 'Start with', about: 'Rows pasted from a spreadsheet', inputs: [], outputs: ['rows'], fields: [area('value', 'name,age\nAlice,25\nBob,30')], run: (_, { value }) => [parseTable(value)] },
  'json-input': { title: 'JSON', group: 'Start with', about: 'Structured data', inputs: [], outputs: ['out'], fields: [area('value', '[\n  { "name": "Alice", "age": 25 },\n  { "name": "Bob", "age": 30 }\n]')], run: (_, { value }) => { try { return [JSON.parse(value)]; } catch (error) { throw new Error(`Not valid JSON yet: ${error.message}`); } } },
  'text-input': { title: 'Text', group: 'Start with', about: 'A piece of text', inputs: [], outputs: ['out'], fields: [text('value', 'Hello')], run: (_, { value }) => [value] },
  'number-input': { title: 'Number', group: 'Start with', about: 'A single number', inputs: [], outputs: ['out'], fields: [text('value', '42')], run: (_, { value }) => [number(value.trim() || undefined, 'This')] },
  'http-input': { title: 'Web request', group: 'Start with', about: 'JSON from an address. Asks only when you press Fetch', inputs: [], outputs: ['response'], action: 'Fetch', fields: [text('url', 'https://jsonplaceholder.typicode.com/users/1'), choice('method', ['GET', 'POST'])] },

  map: { title: 'Change each', group: 'Change', about: 'Make something new from every item', inputs: ['array'], outputs: ['result'], fields: [text('expression', 'item', 'item.name or item * 2')], run: ([list], { expression }) => [perItem(expression, list)] },
  filter: { title: 'Keep only', group: 'Change', about: 'Drop items that fail a test', inputs: ['array'], outputs: ['result'], fields: [text('condition', 'item.age > 18', 'item.age > 18')], run: ([list], { condition }) => { const keep = perItem(condition, list); return [listOf(list).filter((_, i) => keep[i])]; } },
  sort: { title: 'Sort', group: 'Change', about: 'Put items in order', inputs: ['array'], outputs: ['result'], fields: [text('by', 'item', 'item.age'), choice('order', ['lowest first', 'highest first'])], run: ([list], { by, order }) => { const keys = perItem(by, list), way = order === 'highest first' ? -1 : 1; return [listOf(list).map((item, i) => [keys[i], item]).sort((a, b) => way * compareValues(a[0], b[0])).map(pair => pair[1])]; } },
  group: { title: 'Group', group: 'Change', about: 'Gather items that share something', inputs: ['array'], outputs: ['groups'], fields: [text('by', 'item.name', 'item.city')], run: ([list], { by }) => { const keys = perItem(by, list), groups = new Map(); listOf(list).forEach((item, i) => { const key = String(keys[i]); groups.set(key, [...groups.get(key) ?? [], item]); }); return [[...groups].map(([name, items]) => ({ name, count: items.length, items }))]; } },
  summarize: { title: 'Summarize', group: 'Change', about: 'One number from many', inputs: ['array'], outputs: ['result'], fields: [choice('find', ['total', 'average', 'smallest', 'largest', 'count']), text('of', 'item', 'item.price')], run: ([list], { find, of }) => {
    if (find === 'count') return [listOf(list).length];
    const values = perItem(of, list).map((value, i) => number(value, `Item ${i + 1}`));
    if (!values.length) throw new Error('There is nothing to summarize');
    const total = values.reduce((sum, value) => sum + value, 0);
    return [{ total, average: total / values.length, smallest: values.reduce((a, b) => Math.min(a, b)), largest: values.reduce((a, b) => Math.max(a, b)) }[find]];
  } },
  jsonpath: { title: 'Pick', group: 'Change', about: 'Reach inside, such as users[0].name', inputs: ['json'], outputs: ['result'], fields: [text('path', 'items', 'users[0].name')], run: ([value], { path }) => {
    let at = value;
    for (const key of path.split(/[.[\]]/).filter(Boolean)) { if (at == null || !Object.hasOwn(Object(at), key)) throw new Error(`There is no "${key}" here`); at = at[key]; }
    return [at];
  } },
  merge: { title: 'Join', group: 'Change', about: 'Two lists or objects into one', inputs: ['a', 'b'], outputs: ['result'], fields: [], run: ([a, b]) => { const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value); return [Array.isArray(a) || Array.isArray(b) ? [...listOf(a), ...listOf(b)] : plain(a) && plain(b) ? { ...a, ...b } : [a, b]]; } },

  math: { title: 'Math', group: 'Decide', about: 'Combine two numbers', inputs: ['a', 'b'], outputs: ['result'], fields: [choice('op', ['+', '-', '*', '/', '%', '^'])], run: (inputs, { op }) => {
    const [a, b] = inputs.map((value, i) => number(value, 'ab'[i]));
    if (b === 0 && (op === '/' || op === '%')) throw new Error('Cannot divide by zero');
    return [{ '+': a + b, '-': a - b, '*': a * b, '/': a / b, '%': a % b, '^': a ** b }[op]];
  } },
  compare: { title: 'Compare', group: 'Decide', about: 'True or false', inputs: ['a', 'b'], outputs: ['result'], fields: [choice('op', ['==', '!=', '>', '<', '>=', '<='])], run: ([a, b], { op }) => [compile(`a ${op} b`, ['a', 'b'])(a, b)] },
  'if-else': { title: 'If / else', group: 'Decide', about: 'Send a value one way or the other', inputs: ['condition', 'value'], outputs: ['true', 'false'], fields: [], run: ([condition, value]) => condition ? [value, NOTHING] : [NOTHING, value] },
  switch: { title: 'Switch', group: 'Decide', about: 'Three ways out', inputs: ['value'], outputs: ['case1', 'case2', 'default'], fields: [text('case1', 'a'), text('case2', 'b')], run: ([value], { case1, case2 }) => { const way = String(value) === case1 ? 0 : String(value) === case2 ? 1 : 2; return [0, 1, 2].map(i => i === way ? value : NOTHING); } },

  display: { title: 'Show', group: 'Finish with', about: 'Text or a table', inputs: ['data'], outputs: [], fields: [], run: ([data]) => [data] },
  chart: { title: 'Bar chart', group: 'Finish with', about: 'One bar for each item', inputs: ['data'], outputs: [], fields: [text('label', 'item.name', 'item.name'), text('size', 'item.count', 'item.count')], run: ([data], { label, size }) => { const names = perItem(label, data); return [{ bars: perItem(size, data).map((value, i) => ({ name: String(names[i]), size: number(value, names[i]) })) }]; } },
  console: { title: 'Console', group: 'Finish with', about: 'Prints to the browser console', inputs: ['data'], outputs: [], fields: [text('label', 'Output')], run: ([data]) => [data] },
  download: { title: 'Save file', group: 'Finish with', about: 'Downloads when you press Save', inputs: ['data'], outputs: [], action: 'Save', fields: [text('filename', 'output.json')], run: ([data]) => [data] },
};

const LIMIT = 300;

/** Whether a wire may join two ports: real ports, different parts, and no loops. */
export function canJoin(flow, from, to) {
  const source = flow.nodes.find(node => node.id === from.nodeId), target = flow.nodes.find(node => node.id === to.nodeId);
  if (!source || !target || !PARTS[source.type].outputs.includes(from.portName) || !PARTS[target.type].inputs.includes(to.portName)) return false;
  const seen = new Set(), reaches = id => id === source.id || !seen.has(id) && (seen.add(id), flow.connections.some(wire => wire.from.nodeId === id && reaches(wire.to.nodeId)));
  return !reaches(target.id);
}
/** Joins two ports. An input holds one wire, so any earlier one is replaced. */
export function join(flow, from, to) {
  if (!canJoin(flow, from, to)) return false;
  flow.connections = flow.connections.filter(wire => wire.to.nodeId !== to.nodeId || wire.to.portName !== to.portName);
  flow.connections.push({ from: { nodeId: from.nodeId, portName: from.portName }, to: { nodeId: to.nodeId, portName: to.portName } });
  return true;
}

/** Rebuilds a flow from saved or shared data, dropping anything that does not belong. */
export function readFlow(data) {
  const flow = { nodes: [], connections: [] }, ids = new Set();
  for (const node of Array.isArray(data?.nodes) ? data.nodes.slice(0, LIMIT) : []) {
    if (!Object.hasOwn(PARTS, node?.type) || typeof node.id !== 'string' || !/^[\w-]{1,40}$/.test(node.id) || ids.has(node.id)) continue;
    ids.add(node.id);
    const at = value => Number.isFinite(value) ? Math.max(-1e5, Math.min(1e5, Math.round(value))) : 0;
    flow.nodes.push({ id: node.id, type: node.type, x: at(node.x), y: at(node.y), fields: Object.fromEntries(PARTS[node.type].fields.map(({ name, value, options }) => {
      const kept = node.fields?.[name];
      return [name, typeof kept === 'string' && (!options || options.includes(kept)) ? kept : value];
    })) });
  }
  for (const wire of Array.isArray(data?.connections) ? data.connections.slice(0, LIMIT * 3) : []) if (wire?.from && wire?.to) join(flow, wire.from, wire.to);
  return flow;
}

/** Parts in an order where everything a part needs comes before it. */
export function inOrder({ nodes, connections }) {
  const done = new Set(), order = [];
  const visit = node => {
    if (!node || done.has(node.id)) return;
    done.add(node.id);
    for (const wire of connections) if (wire.to.nodeId === node.id) visit(nodes.find(other => other.id === wire.from.nodeId));
    order.push(node);
  };
  nodes.forEach(visit);
  return order;
}

export const requestKey = ({ fields }) => `${fields.method} ${fields.url}`;

/**
 * Works out every part. Each gets a state: ok, error, waiting (for a neighbor or a button) or
 * skipped (the branch was not taken). `fetched` holds what web requests have brought back.
 */
export function evaluate(flow, fetched = new Map()) {
  const results = new Map();
  for (const node of inOrder(flow)) {
    const part = PARTS[node.type], note = (state, message) => results.set(node.id, { state, message, values: [] });
    if (node.type === 'http-input') {
      const got = fetched.get(requestKey(node));
      if (!got) note('waiting', 'Press Fetch to ask'); else results.set(node.id, { values: [], ...got });
      continue;
    }
    const inputs = [];
    let stop = null;
    for (const name of part.inputs) {
      const wire = flow.connections.find(({ to }) => to.nodeId === node.id && to.portName === name), source = wire && results.get(wire.from.nodeId);
      const value = source?.values[PARTS[flow.nodes.find(other => other.id === wire.from.nodeId).type].outputs.indexOf(wire.from.portName)];
      if (!wire) stop ??= ['waiting', part.inputs.length > 1 ? `Connect ${name}` : 'Connect something'];
      else if (source.state !== 'ok') stop = source.state === 'skipped' ? ['skipped', 'Nothing came this way'] : ['waiting', 'Waiting for the part before'];
      else if (value === NOTHING) stop = ['skipped', 'Nothing came this way'];
      inputs.push(value);
    }
    if (stop) { note(...stop); continue; }
    try { results.set(node.id, { state: 'ok', values: part.run(structuredClone(inputs), node.fields) }); } catch (error) { note('error', error.message); }
  }
  return results;
}

/** A few words that stand for a value, short enough by default to sit beside a port. */
export function brief(value, most = 16) {
  if (value === NOTHING) return 'nothing';
  if (Array.isArray(value)) return `${value.length} item${value.length === 1 ? '' : 's'}`;
  if (value && typeof value === 'object') return `{ ${Object.keys(value).slice(0, 2).join(', ')}${Object.keys(value).length > 2 ? ', …' : ''} }`;
  const words = typeof value === 'number' ? String(+value.toPrecision(10)) : String(value);
  return words.length > most ? `${words.slice(0, most - 1)}…` : words;
}

const SALES = 'item,kind,price,sold\nEspresso,Drinks,3,86\nLatte,Drinks,4.5,64\nGreen tea,Drinks,3.5,22\nCroissant,Bakery,3.25,48\nSourdough,Bakery,7,19\nBagel,Bakery,2.5,57\nSoup,Kitchen,8,31\nSalad,Kitchen,9.5,14';
/** Plans to start from: parts as [type, x, y, fields], wires as [from, output, to, input] by position. */
const PLANS = {
  cafe: ['A café’s day', [['csv-input', 0, 0, { value: SALES }], ['group', 320, -40, { by: 'item.kind' }], ['map', 620, -40, { expression: '{ name: item.name, count: item.items.reduce((sum, x) => sum + x.price * x.sold, 0) }' }], ['chart', 920, -60, { label: 'item.name', size: 'item.count' }], ['filter', 320, 230, { condition: 'item.sold >= 50' }], ['sort', 620, 230, { by: 'item.sold', order: 'highest first' }], ['display', 920, 260]], [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [0, 0, 4, 0], [4, 0, 5, 0], [5, 0, 6, 0]]],
  'json-transform': ['Names from a list', [['json-input', 0, 0, { value: '{\n  "users": [\n    { "name": "Alice", "age": 25 },\n    { "name": "Bob", "age": 30 },\n    { "name": "Carol", "age": 22 }\n  ]\n}' }], ['jsonpath', 320, 0, { path: 'users' }], ['map', 620, 0, { expression: '`${item.name} is ${item.age}`' }], ['display', 920, 0]], [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0]]],
  'math-calc': ['A small sum', [['number-input', 0, 0, { value: '10' }], ['number-input', 0, 160, { value: '5' }], ['math', 300, 40, { op: '+' }], ['number-input', 300, 260, { value: '2' }], ['math', 600, 120, { op: '*' }], ['display', 900, 120]], [[0, 0, 2, 0], [1, 0, 2, 1], [2, 0, 4, 0], [3, 0, 4, 1], [4, 0, 5, 0]]],
  choose: ['Two ways out', [['number-input', 0, 0, { value: '12' }], ['number-input', 0, 160, { value: '10' }], ['compare', 300, 60, { op: '>' }], ['text-input', 300, 260, { value: 'The parcel' }], ['if-else', 600, 120], ['map', 900, 0, { expression: 'item + " needs a van"' }], ['map', 900, 230, { expression: 'item + " fits a bike"' }], ['display', 1200, 0], ['display', 1200, 230]], [[0, 0, 2, 0], [1, 0, 2, 1], [2, 0, 4, 0], [3, 0, 4, 1], [4, 0, 5, 0], [4, 1, 6, 0], [5, 0, 7, 0], [6, 0, 8, 0]]],
  'http-fetch': ['Ask the web', [['http-input', 0, 0], ['jsonpath', 340, 0, { path: 'name' }], ['display', 640, 0]], [[0, 0, 1, 0], [1, 0, 2, 0]]],
};
export const EXAMPLES = Object.entries(PLANS).map(([id, [title, parts, wires]]) => ({
  id, title, flow: () => readFlow({
    nodes: parts.map(([type, x, y, fields], i) => ({ id: `node-${i + 1}`, type, x, y, fields })),
    connections: wires.map(([a, out, b, into]) => ({ from: { nodeId: `node-${a + 1}`, portName: PARTS[parts[a][0]].outputs[out] }, to: { nodeId: `node-${b + 1}`, portName: PARTS[parts[b][0]].inputs[into] } })),
  }),
}));
