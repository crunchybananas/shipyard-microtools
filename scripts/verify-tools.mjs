// Uses the sixteen small tools as a visitor would, and measures every visible piece
// of text against WCAG AA contrast, both empty and filled in, on a desktop and a phone.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const docs = fileURLToPath(new URL('../docs', import.meta.url));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  const path = resolve(docs, `.${new URL(request.url, 'http://x').pathname.replace(/\/$/, '/index.html')}`);
  try {
    if (!path.startsWith(docs + sep)) throw new Error('outside docs');
    const body = await readFile(path);
    response.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }).end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
const text = (page, selector) => page.locator(selector).textContent();
const shows = (page, selector, wanted) => page.waitForFunction(([s, w]) => document.querySelector(s)?.textContent.includes(w), [selector, wanted], { timeout: 5000 });

/** What to do in each tool. Contrast is measured on arrival and again after every step. */
const TOOLS = {
  'base64-tools': [
    async page => { await page.fill('#textInput', 'Hello ⚓'); assert.equal(await page.inputValue('#base64Input'), 'SGVsbG8g4pqT', 'typing text encodes it'); },
    async page => { await page.fill('#base64Input', 'c2hpcA'); assert.equal(await page.inputValue('#textInput'), 'ship', 'typing Base64 decodes it'); await page.click('#decodeTextBtn'); },
    page => page.click('[data-tab=file]'),
  ],
  chronicle: [page => page.click('#loadSampleBtn'), page => page.click('#generateBtn')],
  'color-palette': [],
  'cron-parser': [
    async page => { await page.fill('#cronInput', '0 9 * * 1'); await shows(page, '#humanReadable', '09:00 on Monday'); },
    async page => { await page.fill('#cronInput', '0 9'); assert.ok(!(await text(page, '#nextRuns')).includes('09:00'), 'an unfinished schedule shows no old runs'); },
  ],
  'data-forge': [page => page.getByText('Generate Data').first().click()],
  'gradient-generator': [],
  'http-status': [
    async page => { await page.fill('#codeInput', '404'); assert.equal(await text(page, '#statusName'), 'Not Found', 'a code is looked up as you type'); },
    async page => { await page.fill('#codeInput', 'teapo'); assert.equal(await page.inputValue('#codeInput'), 'teapo', 'searching leaves your words alone'); },
    page => page.fill('#codeInput', 'not'),
  ],
  'json-formatter': [
    async page => { await page.fill('#jsonInput', '{"a":[1,true,null],"b":"c"}'); await shows(page, '#output', '\n  "a"'); },
    page => page.click('#treeViewBtn'),
    async page => { await page.fill('#jsonInput', '{"a":'); await page.click('#validateBtn'); await shows(page, '#status', 'Invalid JSON'); },
  ],
  'markdown-preview': [],
  'rate-limit': [page => page.click('#burstBtn')],
  'regex-tester': [page => page.getByText('Email', { exact: true }).first().click()],
  'ship-roast': [async page => {
    await page.fill('#proofUrl', 'https://github.com/you/project');
    await page.fill('#shipTitle', 'My Tool');
    await page.click('#roastBtn');
    await page.locator('#attestVerdict').waitFor({ state: 'visible' });
  }],
  'text-diff': [
    async page => { await page.fill('#textA', 'one\ntwo'); await page.fill('#textB', 'one\n2\nthree'); await shows(page, '#addedCount', '+2'); },
    page => page.click('#splitViewBtn'),
  ],
  'token-lens': [async page => {
    await page.fill('#jwtInput', TOKEN);
    await page.fill('#secretInput', 'your-256-bit-secret');
    await page.click('#verifyBtn');
    await shows(page, '#verifyStatus', 'Signature valid');
  }],
  'url-health': [],
  'uuid-generator': [page => page.click('#bulkGenBtn')],
};

/** Runs in the page: every visible text whose contrast with what is painted behind it is too low. */
function faintText() {
  const brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const read = color => { brush.clearRect(0, 0, 1, 1); brush.fillStyle = color; brush.fillRect(0, 0, 1, 1); const [r, g, b, a] = brush.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3]));
  const light = color => { const [r, g, b] = color.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const behind = element => {
    const layers = [];
    for (let e = element; e && layers.at(-1)?.[3] !== 1; e = e.parentElement) {
      const { backgroundColor, backgroundImage } = getComputedStyle(e);
      const wash = /^linear-gradient/.test(backgroundImage) && !/\dpx/.test(backgroundImage) && read(backgroundImage.match(/(rgba?|color)\([^)]*\)/)[0]);
      layers.push(wash && wash[3] > 0.5 ? wash : read(backgroundColor));
    }
    return layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255]);
  };
  const faint = new Set();
  for (const element of document.querySelectorAll('body *')) {
    const field = element.matches('textarea, select, input:not([type=range], [type=checkbox], [type=radio], [type=color], [type=file])');
    if (element.disabled || element.closest('.suite-home, script, style, option') || !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    if (!field && ![...element.childNodes].some(node => node.nodeType === 3 && node.textContent.trim())) continue;
    const hint = field && !element.value && element.placeholder;
    const style = getComputedStyle(element, hint ? '::placeholder' : null), under = behind(element), ink = read(style.color);
    if (hint) ink[3] *= Number(style.opacity);
    for (let e = element; e; e = e.parentElement) ink[3] *= Number(getComputedStyle(e).opacity);
    const [high, low] = [light(over(ink, under)), light(under)].sort((a, b) => b - a), ratio = (high + 0.05) / (low + 0.05);
    const size = parseFloat(style.fontSize), large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) faint.add(`${ratio.toFixed(2)} "${(element.value || element.placeholder || element.textContent).trim().slice(0, 30)}"`);
  }
  return [...faint];
}

const browser = await chromium.launch();
async function check(slug, name, options) {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
  const page = await context.newPage(), problems = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('request', request => { if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(origin)) problems.push(`outside request ${request.url()}`); });
  try {
    await page.goto(`${origin}/${slug}/`);
    for (const step of [() => {}, ...TOOLS[slug]]) {
      await step(page);
      await page.waitForTimeout(350); // let color transitions settle
      problems.push(...await page.evaluate(faintText));
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    assert.deepEqual([...new Set(problems)], []);
    console.log(`PASS ${slug} (${name})`);
  } catch (error) {
    process.exitCode = 1;
    console.error(`FAIL ${slug} (${name}): ${error.message}`);
  }
  await context.close();
}
const queue = Object.keys(TOOLS).flatMap(slug => [[slug, 'desktop', { viewport: { width: 1280, height: 800 } }], [slug, 'phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]);
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await check(...queue.shift()); }));
await browser.close();
server.close();
