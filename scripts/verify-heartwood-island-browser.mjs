import assert from 'node:assert/strict';
import {PLATES} from '../docs/heartwood-island/model.mjs';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium,expect:baseExpect}=require('@playwright/test');
const expect=baseExpect.configure({timeout:15000});
const root=resolve('docs'),server=createServer(async(req,res)=>{try{let file=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(file.endsWith('/'))file+='index.html';const path=resolve(root,'.'+file);if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}const data=await readFile(path);res.writeHead(200,{'Content-Type':/\.m?js$/.test(path)?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.svg')?'image/svg+xml':path.endsWith('.html')?'text/html':'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=process.env.HEARTWOOD_ISLAND_URL||`http://127.0.0.1:${server.address().port}/heartwood-island/`;let browser;
const patterns={moon:[0,2,0,1],moss:[1,0,2,1],dew:[2,1,0,1,2]};

async function checkJournal(page, action, discoveredIds) {
  await action(page.locator('#journal-button'));
  await expect(page.locator('.journal-page')).toHaveCount(PLATES.length);
  await expect(page.locator('.journal-page.locked')).toHaveCount(PLATES.length - discoveredIds.length);
  await expect(page.locator('.journal-story')).toHaveCount(discoveredIds.length);
  for (const plate of PLATES.filter(plate => discoveredIds.includes(plate.id))) {
    const card = page.locator('.journal-page').filter({
      has: page.getByRole('heading', {name: plate.name, exact: true})
    });
    const story = card.locator('.journal-story');
    await expect(story).toBeVisible();
    await expect(story).toHaveText(plate.story);
  }
  const fitsDialog = await page.locator('#journal').evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth);
  assert.ok(fitsDialog, 'Journal entries stay within the dialog width');
  await action(page.locator('[data-close="journal"]'));
}

try{browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});for(const mobile of [false,true]){const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?'reduce':'no-preference'});const page=await context.newPage();page.setDefaultTimeout(25000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});await page.goto(base);await expect(page.locator('#begin')).toBeVisible();await page.locator('#begin').click();await expect(page.locator('#loading')).toBeHidden();await expect(page.locator('#fallback')).toBeHidden();
const action=async loc=>mobile?loc.tap():loc.click();
await checkJournal(page, action, []);
// Hold a direction and release; motion must stop.
const before=await page.locator('#scene').getAttribute('data-player-x');await page.locator('#scene').focus();await page.keyboard.down('d');await page.waitForTimeout(350);await page.keyboard.up('d');await page.waitForTimeout(100);const stopped=await page.locator('#scene').getAttribute('data-player-x');assert.notEqual(stopped,before);await page.waitForTimeout(150);assert.equal(await page.locator('#scene').getAttribute('data-player-x'),stopped);
// Discover a field plate by tapping its actual projected place, not by mutating game state.
await page.waitForTimeout(1200);
const platePoint=await page.evaluate(async()=>{const T=await import('../shared/three/three.module.js');const c=document.querySelector('#scene'),x=Number(c.dataset.playerX),z=Number(c.dataset.playerZ),cam=new T.PerspectiveCamera(42,innerWidth/innerHeight,.1,130);cam.position.set(x+Math.sin(.65)*12,10,z+Math.cos(.65)*12);cam.lookAt(x,.4,z);cam.updateMatrixWorld();const p=new T.Vector3(8,0,4).project(cam);return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2};});
if(mobile)await page.touchscreen.tap(platePoint.x,platePoint.y);else await page.mouse.click(platePoint.x,platePoint.y);
await expect(page.locator('#nearby')).toHaveText('Woodland Robot',{timeout:20000});await action(page.locator('#interact'));await expect(page.locator('#journal-count')).toHaveText('1/5');
await checkJournal(page, action, ['woodland-robot']);
for(const id of ['moon','moss','dew']){console.log('Testing',mobile?'mobile':'desktop',id);await action(page.locator(`[data-destination="${id}"]`));await expect.poll(()=>page.locator('#nearby').textContent(),{timeout:45000}).toContain(id==='moon'?'Moonflower':id==='moss'?'Mosskeeper':'dawn');await action(page.locator('#interact'));await expect(page.locator('#puzzle')).toBeVisible();if(id==='moon'){await action(page.locator('[data-close="puzzle"]'));await expect(page.locator('#puzzle')).toBeHidden();await action(page.locator('#interact'));await expect(page.locator('#puzzle')).toBeVisible();}
await expect(page.locator('[data-note="0"]')).toBeEnabled();await action(page.locator('#show-song'));if(id==='moon'){await action(page.locator('[data-note="1"]'));await expect(page.locator('#puzzle-feedback')).toContainText('Almost');}
for(const note of patterns[id])await action(page.locator(`[data-note="${note}"]`));await expect(page.locator(`#progress-${id}`)).toHaveClass(/done/);await expect(page.locator('#puzzle')).toBeHidden();}
await action(page.locator('#menu-button'));await action(page.locator('#home'));await expect(page.locator('#interact')).toHaveText('Brew a little dawn');await action(page.locator('#interact'));await expect(page.locator('#ending')).toBeVisible();await action(page.locator('#ending [data-close]').last());await page.reload();await page.locator('#begin').click();await expect(page.locator('#quest')).toContainText('island is awake');
await checkJournal(page, action, ['woodland-robot']);

// Pre-existing saves can contain discoveries in any order.
const plateIds = PLATES.map(plate => plate.id);
const discoveryOrder = mobile ? [...plateIds.slice(2), ...plateIds.slice(0, 2)] : [...plateIds].reverse();
await page.evaluate(plates => {
  const key = 'heartwood-island-v1';
  const save = JSON.parse(localStorage.getItem(key));
  localStorage.setItem(key, JSON.stringify({...save, plates}));
}, discoveryOrder);
await page.reload();
await page.locator('#begin').click();
await checkJournal(page, action, discoveryOrder);

await action(page.locator('#menu-button'));await action(page.locator('#reset'));await action(page.locator('#cancel-reset'));await expect(page.locator('#reset-confirm')).toBeHidden();await action(page.locator('#motion'));await action(page.locator('[data-close="settings"]'));await action(page.locator('#zoom'));await page.waitForTimeout(600);
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');const budget=await page.locator('#scene').evaluate(e=>({...e.dataset}));assert.ok(Number(budget.triangles)<180000,'bounded mesh budget');assert.ok(Number(budget.drawCalls)<160,'bounded draw budget');assert.deepEqual(errors,[]);if(process.env.HEARTWOOD_EVIDENCE){await mkdir(process.env.HEARTWOOD_EVIDENCE,{recursive:true});await page.screenshot({path:resolve(process.env.HEARTWOOD_EVIDENCE,`island-${mobile?'mobile':'desktop'}.png`)});}console.log(`PASS ${mobile?'mobile touch':'desktop'}: movement stops, 3 shrines, cancel/reopen during melody, wrong note recovery, win, journal story unlocks and reload in different orders, settings/reset cancel; draw calls ${budget.drawCalls}, triangles ${budget.triangles}`);await context.close();}

// The island hums a finished melody every few seconds. Each frame's random numbers alternate
// between high and low here, which once matched no melody and froze the game for good.
const humming=await browser.newContext({viewport:{width:390,height:844}});await humming.addInitScript(()=>{
  localStorage.setItem('heartwood-island-v1',JSON.stringify({version:1,shrines:['moon','moss'],plates:[],complete:false,sound:false}));
  const nextFrame=window.requestAnimationFrame.bind(window);let high=true;
  Math.random=()=>(high=!high)?0:0.99;
  window.requestAnimationFrame=callback=>nextFrame(now=>{high=true;callback(now);});
});
const h=await humming.newPage(),humErrors=[];h.on('pageerror',e=>humErrors.push(e.message));await h.goto(base);await h.locator('#begin').click();await h.waitForTimeout(12000);
assert.deepEqual(humErrors,[]);await h.locator('[data-destination="dew"]').click();await expect(h.locator('#nearby')).toContainText('dawn',{timeout:45000});await humming.close();console.log('PASS the island keeps moving while it hums');

// Storage denial must not block loading; WebGL denial must offer the usable 2D fallback.
const denied=await browser.newContext();await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('Storage denied');}}));const d=await denied.newPage();await d.goto(base);await expect(d.locator('#begin')).toBeVisible();await d.locator('#begin').click();await d.locator('#menu-button').click();await expect(d.locator('#save-status')).toContainText('unavailable');await denied.close();
const noGL=await browser.newContext();await noGL.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:old.call(this,type,...args);};});const g=await noGL.newPage();await g.goto(base);await expect(g.locator('#fallback')).toBeVisible();await expect(g.locator('#fallback a')).toHaveAttribute('href','./assets/plates/frog-alchemist.svg');await noGL.close();console.log('PASS denied storage and unavailable WebGL fallbacks');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
