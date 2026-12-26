// Serves docs/ and drives one app in a browser. Every page must load without errors or outside requests.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const docs = fileURLToPath(new URL('../docs', import.meta.url));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
export const DESKTOP = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

/** Runs each check in `checks`, all at once. A check gets `visit(options, use)`, which opens the app and passes its page to `use`. */
export async function run(app, checks) {
  const server = createServer(async (request, response) => {
    const path = resolve(docs, `.${new URL(request.url, 'http://x').pathname.replace(/\/$/, '/index.html')}`);
    try {
      if (!path.startsWith(docs + sep)) throw new Error('outside docs');
      const body = await readFile(path);
      response.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }).end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(process.env.GPU ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});
  async function visit({ hash = '', before, outside, ...options }, use) {
    const context = await browser.newContext({ ...DESKTOP, ...options }), page = await context.newPage(), problems = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => problems.push(error.message));
    page.on('request', request => { if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(origin) && !outside) problems.push(`outside request ${request.url()}`); });
    try {
      await before?.(page);
      await page.goto(`${origin}/${app}/${hash}`);
      await use(page);
      assert.deepEqual(problems, []);
    } finally { await context.close(); }
  }
  let failed = 0;
  await Promise.all(Object.entries(checks).map(async ([name, check]) => {
    try { await check(visit); console.log(`PASS ${name}`); } catch (error) { failed++; console.log(`FAIL ${name}\n  ${error.stack.split('\n').slice(0, 6).join('\n  ')}`); }
  }));
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : `All ${Object.keys(checks).length} ${app} checks passed`);
  process.exitCode = failed ? 1 : 0;
}
