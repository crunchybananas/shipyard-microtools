import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
const p=await b.newPage({viewport:{width:1280,height:800},hasTouch:true})
p.setDefaultTimeout(6000)
const errors=[]
p.on('pageerror',e=>{errors.push(e);console.log(e)})
p.on('console',m=>console.log(m.text().slice(0,120)))
await p.goto('http://127.0.0.1:8743/realm-rebuild/')
const click=id=>p.click('#'+id),shot=async name=>{await p.waitForTimeout(360);await p.screenshot({path:name+'.jpg',quality:91})}
await p.getByText('Choose a building',{exact:false}).waitFor()
await shot('opening')
await click('speed');await click('speed')
for(const k of ['gate','wall','market','farm','home']){
 await click(k)
 await click('place')
}
await shot('jobs')
await p.waitForTimeout(5400)
await click('save')
const state=()=>p.evaluate(()=>JSON.parse(localStorage['oakmoot.v2']))
const s=await state()
console.log(s.sites.map(h=>[h.kind,h.x,h.z,h.work]),s.workers.length)
await shot('town')
assert.ok(s.sites.every(h=>h.work===60))
await p.reload();await click('load')
await p.waitForTimeout(500)
assert.deepEqual(errors,[])
}finally{await b.close()}
