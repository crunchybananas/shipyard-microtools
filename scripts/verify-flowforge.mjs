// FlowForge: expressions never run as code, results are always live, and a flow survives undo, reload and links.
import assert from 'node:assert/strict';
import { compile } from '../docs/flowforge/expression.mjs';
import { EXAMPLES, NOTHING, PARTS, canJoin, evaluate, parseTable, readFlow } from '../docs/flowforge/flow.mjs';
import { PHONE, run } from './site.mjs';

const wire = (a, out, b, into) => ({ from: { nodeId: a, portName: out }, to: { nodeId: b, portName: into } });
/** What a lone part makes of some inputs. */
const work = (type, inputs, fields = {}) => PARTS[type].run(inputs, { ...Object.fromEntries(PARTS[type].fields.map(({ name, value }) => [name, value])), ...fields });
const part = (page, type) => page.locator(`.node[data-type="${type}"]`), port = (page, type, side, name) => part(page, type).locator(`.port.${side}[data-port="${name}"] i`);
const add = (page, ...types) => types.reduce((wait, type) => wait.then(() => page.click(`#shelf [data-part="${type}"]`)), Promise.resolve());
const center = async spot => { await spot.scrollIntoViewIfNeeded(); const box = await spot.boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
async function drag(page, from, to) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 3 });
  await page.mouse.move(...to, { steps: 3 });
  await page.mouse.up();
}
const kept = page => page.evaluate(() => JSON.parse(localStorage.flowforge_now));

await run('flowforge', {
  'expressions agree with JavaScript'() {
    const item = { name: 'Ann', age: 30, tags: ['a', 'bb'], 'odd key': 1 };
    for (const text of ['item.age * 2 + 1', 'item.age > 18 && item.name != "Bob"', '`${item.name} is ${item.age + 1}`', 'item.tags.map(t => t.length).join("-")', '({ a: 1, "b c": item.age })', 'item.none?.deep ?? "none"', '2 ** 3 ** 2', '1 - 2 - 3', 'item["odd key"]', '[1, 2, 3].reduce((a, b) => a + b, 0)', 'Math.round(2.567 * 100) / 100', 'item.age > 40 ? "old" : "young"', '-item.age % 7', '!item.age || index'])
      assert.deepEqual(compile(text, ['item', 'index'])(item, 4), new Function('item', 'index', `return ${text}`)(item, 4), text); // eslint-disable-line no-new-func
  },
  'expressions cannot reach the page or run code'() {
    for (const text of ['window', 'globalThis', 'fetch("x")', 'this', 'item.constructor', '""["constructor"]', 'item[["constructor"]]', 'item[{ toString: () => "constructor" }]', '((__proto__) => constructor)(Math.max)("return 1")()', '{ __proto__: 1 }', '[].map.call', '`${item.constructor}`', 'item.toString.constructor("return 1")()', '', '1 +', 'a b'])
      assert.throws(() => compile(text, ['item'])('text'), undefined, text);
  },
  'parts give the right answers and explain wrong ones'() {
    const people = [{ name: 'Bo', age: 9 }, { name: 'Al', age: 30 }, { name: 'Cy', age: 30 }];
    assert.deepEqual(parseTable('name,note\n"Lee, Jo","say ""hi"""\nMax,007x\nKim,4'), [{ name: 'Lee, Jo', note: 'say "hi"' }, { name: 'Max', note: '007x' }, { name: 'Kim', note: 4 }]);
    assert.deepEqual(work('sort', [people], { by: 'item.age', order: 'highest first' })[0].map(({ name }) => name), ['Al', 'Cy', 'Bo']);
    assert.deepEqual(work('sort', [['item 10', 'item 9']], { by: 'item' }), [['item 9', 'item 10']]);
    assert.deepEqual(work('group', [people], { by: 'item.age' })[0].map(({ name, count }) => [name, count]), [['9', 1], ['30', 2]]);
    assert.deepEqual(['total', 'average', 'smallest', 'largest', 'count'].map(find => work('summarize', [people], { find, of: 'item.age' })[0]), [69, 23, 9, 30, 3]);
    assert.deepEqual(work('jsonpath', [{ users: people }], { path: 'users[1].name' }), ['Al']);
    assert.deepEqual([work('merge', [[1], [2]]), work('merge', [{ a: 1 }, { b: 2 }]), work('merge', [null, 1])], [[[1, 2]], [{ a: 1, b: 2 }], [[null, 1]]]);
    assert.deepEqual(work('switch', ['b']), [NOTHING, 'b', NOTHING]);
    assert.throws(() => work('math', [1, 0], { op: '/' }), /divide by zero/);
    assert.throws(() => work('math', [undefined, 1]), /a is missing/);
    assert.throws(() => work('jsonpath', [{}], { path: 'users' }), /no "users"/);
    assert.throws(() => work('filter', [people], { condition: 'item.age.x.y' }), /Item 1/);
  },
  'every plan works, and hostile data is dropped'() {
    for (const { title, flow } of EXAMPLES) for (const [id, { state, message }] of evaluate(flow())) assert.notEqual(state, 'error', `${title} ${id} ${message}`);
    const loop = { nodes: [{ id: 'a', type: 'map' }, { id: 'b', type: 'map' }, { id: 'a', type: 'map' }, { id: '"><img>', type: 'map' }, { id: 'c', type: 'constructor' }, null], connections: [wire('a', 'result', 'b', 'array'), wire('b', 'result', 'a', 'array'), wire('a', 'nope', 'b', 'array'), {}, null] };
    const flow = readFlow(loop);
    assert.deepEqual([flow.nodes.length, flow.connections.length], [2, 1]);
    assert.equal(canJoin(flow, { nodeId: 'a', portName: 'result' }, { nodeId: 'a', portName: 'array' }), false);
    for (const nonsense of [null, 4, 'x', [], { nodes: 3, connections: 'x' }]) assert.deepEqual(readFlow(nonsense), { nodes: [], connections: [] });
  },
  'parts chosen in turn join up, and typing changes the answer at once': visit => visit({}, async page => {
    await page.click('#new');
    await add(page, 'json-input', 'filter', 'summarize', 'display');
    assert.equal((await kept(page)).connections.length, 3);
    await part(page, 'summarize').locator('select').selectOption('count');
    assert.equal(await part(page, 'display').locator('.result').textContent(), '2');
    await part(page, 'filter').locator('textarea').fill('item.age > 28');
    assert.equal(await part(page, 'display').locator('.result').textContent(), '1');
    await part(page, 'filter').locator('textarea').fill('item.age >');
    assert.equal(await part(page, 'filter').getAttribute('data-state'), 'error');
    assert.equal(await part(page, 'display').getAttribute('data-state'), 'waiting');
    await part(page, 'filter').locator('.chips button', { hasText: 'item.name' }).waitFor();
  }),
  'wires can be drawn, moved, refused and removed': visit => visit({}, async page => {
    await page.click('#new');
    for (const [type, x, y] of [['number-input', 330, 160], ['math', 640, 260], ['display', 660, 520]]) await drag(page, await center(page.locator(`#shelf [data-part="${type}"]`)), [x, y]);
    assert.equal((await kept(page)).nodes.length, 3, 'parts can be dragged from the shelf');
    const out = await center(port(page, 'number-input', 'out', 'out'));
    await drag(page, out, await center(port(page, 'math', 'in', 'a')));
    await drag(page, out, await center(port(page, 'math', 'in', 'b')));
    await drag(page, await center(port(page, 'math', 'out', 'result')), await center(part(page, 'display').locator('h2')));
    assert.equal(await part(page, 'display').locator('.result').textContent(), '84');
    await drag(page, await center(port(page, 'math', 'in', 'b')), [900, 700]);
    assert.equal((await kept(page)).connections.length, 2, 'pulling a wire off an input removes it');
    await drag(page, await center(port(page, 'number-input', 'out', 'out')), [560, 640]);
    await page.click('#picker [data-part="text-input"], #picker [data-part="sort"]');
    assert.equal((await kept(page)).connections.length, 3, 'a wire dropped on nothing offers a part');
    const at = await center(port(page, 'math', 'in', 'a')), from = await center(port(page, 'number-input', 'out', 'out'));
    await page.mouse.click((at[0] + from[0]) / 2, (at[1] + from[1]) / 2);
    await page.keyboard.press('Delete');
    assert.equal((await kept(page)).connections.length, 2, 'a chosen wire can be deleted');
  }),
  'undo and redo step through everything, and work is kept': visit => visit({}, async page => {
    const first = await kept(page);
    await part(page, 'filter').locator('textarea').click();
    await page.keyboard.press('End');
    await page.keyboard.type('0000');
    await page.click('#undo');
    assert.deepEqual(await kept(page), first, 'typing undoes as one step');
    await page.click('#redo');
    assert.match(JSON.stringify(await kept(page)), /500000/);
    await part(page, 'filter').locator('h2').click();
    await page.keyboard.press('Delete');
    await page.click('#new');
    await page.reload();
    assert.equal(await page.locator('.node').count(), 7, 'an empty board starts with a plan');
    await page.click('#tidy');
    const spots = (await kept(page)).nodes.map(({ x, y }) => `${x},${y}`);
    assert.equal(new Set(spots).size, 7);
    const tidied = await kept(page);
    await page.reload();
    assert.deepEqual(await kept(page), tidied);
  }),
  'a copied link carries the flow, and undo returns your own': visit => visit({ permissions: ['clipboard-read', 'clipboard-write'] }, async page => {
    await page.click('#shelf [data-plan="math-calc"]');
    await page.locator('.node input').first().fill('20');
    await page.click('#share');
    await page.locator('#toast.on', { hasText: 'Link copied' }).waitFor();
    const link = await page.evaluate(() => navigator.clipboard.readText()), sent = await kept(page);
    await page.click('#shelf [data-plan="choose"]');
    const own = await kept(page);
    await page.goto(link);
    await page.waitForFunction(() => document.querySelector('.node[data-type=display] .result')?.textContent === '50');
    assert.deepEqual(await kept(page), sent);
    await page.click('#undo');
    assert.deepEqual(await kept(page), own);
    await page.goto(`${link.slice(0, -20)}`);
    await page.locator('#toast.on', { hasText: 'damaged' }).waitFor();
    assert.deepEqual(await kept(page), own);
  }),
  'flows saved by the old FlowForge still open': visit => visit({ before: page => page.addInitScript(() => localStorage.setItem('flowforge_flows', JSON.stringify([{ name: 'Old <b>one</b>', timestamp: 1, nodes: [{ id: 'node-1', type: 'number-input', x: 80, y: 80, fields: { value: '7' } }, { id: 'node-2', type: 'display', x: 400, y: 80, fields: {} }], connections: [{ from: { nodeId: 'node-1', portName: 'out' }, to: { nodeId: 'node-2', portName: 'data' } }] }]))) }, async page => {
    await page.click('#flows');
    await page.click('text=Old <b>one</b>');
    assert.equal(await part(page, 'display').locator('.result').textContent(), '7');
  }),
  'nothing is requested or downloaded until asked': visit => visit({ outside: true }, async page => {
    const asked = [];
    await page.route(/jsonplaceholder/, route => { asked.push(route.request().url()); return route.fulfill({ json: { name: 'Leanne' }, headers: { 'access-control-allow-origin': '*' } }); });
    await page.click('#shelf [data-plan="http-fetch"]');
    await page.waitForTimeout(300);
    assert.deepEqual(asked, []);
    await page.click('.act');
    await page.waitForFunction(() => document.querySelector('.node[data-type=display] .result').textContent === 'Leanne');
    assert.equal(asked.length, 1);
    await add(page, 'jsonpath');
  }),
  'keys alone can join two parts': visit => visit({}, async page => {
    await page.click('#new');
    await add(page, 'text-input');
    await page.locator('#board').focus();
    await page.mouse.click(700, 700);
    await add(page, 'display');
    assert.equal((await kept(page)).connections.length, 0);
    await part(page, 'text-input').locator('.port.out').press('Enter');
    await part(page, 'display').locator('.port.in').press('Enter');
    assert.equal(await part(page, 'display').locator('.result').textContent(), 'Hello');
  }),
  'a phone can add, join and pinch by touch': visit => visit(PHONE, async page => {
    await page.tap('#new');
    for (const type of ['number-input', 'display']) { await page.tap('#add'); await page.tap(`#picker [data-part="${type}"]`); }
    assert.equal(await part(page, 'display').locator('.result').textContent(), '42');
    const width = () => page.locator('.node').first().evaluate(node => node.getBoundingClientRect().width), before = await width();
    await page.evaluate(() => {
      const board = document.getElementById('board'), touch = (type, pointerId, clientX) => board.dispatchEvent(new PointerEvent(type, { pointerId, clientX, clientY: 300, pointerType: 'touch', bubbles: true }));
      touch('pointerdown', 7, 150); touch('pointerdown', 8, 200); touch('pointermove', 8, 250); touch('pointerup', 8, 250); touch('pointerup', 7, 150);
    });
    assert.ok(Math.abs(await width() / before - 2) < .1, 'fingers twice as far apart make everything twice the size');
    await page.tap('#undo');
    await page.tap('#undo');
    assert.equal(await page.locator('.node').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  }),
});
