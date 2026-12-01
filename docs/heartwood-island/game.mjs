import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js';
import {buildFrogRig,createFrogAnimator} from './frog-animation.mjs';
import {createWorld} from './world.mjs';
import {SHRINES,PLATES,freshSave,validateSave,walkable,findPath,configureNavigation} from './model.mjs';
const $=s=>document.querySelector(s),canvas=$('#scene'),KEY='heartwood-island-v1';
const behindIntro=[...document.querySelectorAll('.hud,.quest-progress,.camera-controls,.dpad,.interaction')];behindIntro.forEach(e=>e.inert=true);canvas.tabIndex=-1;
let save=freshSave(),storage=true;
try{const raw=localStorage.getItem(KEY);if(raw)save=validateSave(JSON.parse(raw));}catch{storage=false;}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(save));storage=true;}catch{storage=false;}$('#save-status').textContent=storage?'Discoveries saved on this device.':'Local saving is unavailable. You can still play, but this visit will not persist.';};
let renderer,world,actor,animator,started=false,ready=false,frame=0,previous=0,elapsed=0,noticeUntil=0,nearest=null,path=[],angle=.65,closeView=false,quality='auto',motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
let activeShrine=null,echo=[],playing=false,reveal=false,songToken=0,audio,winTimer;
const scene=new THREE.Scene();scene.background=new THREE.Color('#9bb7a4');scene.fog=new THREE.Fog('#9bb7a4',35,85);
const camera=new THREE.PerspectiveCamera(42,1,.1,130),ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),0),hit=new THREE.Vector3();
const player=new THREE.Group();player.position.set(4,0,5);scene.add(player);
const keylight=new THREE.DirectionalLight('#ffdfa1',3.2);keylight.position.set(-8,18,9);keylight.castShadow=true;keylight.shadow.mapSize.set(1024,1024);Object.assign(keylight.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:50});keylight.shadow.bias=-.0005;keylight.shadow.normalBias=.03;scene.add(keylight);scene.add(new THREE.HemisphereLight('#e5eec8','#4a5f4c',2.2));
const ring=new THREE.Mesh(new THREE.RingGeometry(.48,.54,32),new THREE.MeshBasicMaterial({color:'#f4e6a7',transparent:true,opacity:.65,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.035;player.add(ring);
const marker=new THREE.Mesh(new THREE.RingGeometry(.15,.23,24),new THREE.MeshBasicMaterial({color:'#fff4b8',transparent:true,opacity:.8,side:THREE.DoubleSide}));marker.rotation.x=-Math.PI/2;marker.visible=false;scene.add(marker);
const objects=[],sparks=[];
function material(color,extra={}){return new THREE.MeshStandardMaterial({color,roughness:.8,...extra});}
function mesh(geo,mat,x,y,z,parent=scene){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
const shrineMaterials=[material('#d2b4de',{emissive:'#8d6598',emissiveIntensity:.35}),material('#c4d98f',{emissive:'#839c48',emissiveIntensity:.35}),material('#c5e8ea',{emissive:'#4d9ba2',emissiveIntensity:.35})];
function makeShrines(){SHRINES.forEach((s,index)=>{const group=new THREE.Group();group.position.set(s.x,0,s.z);scene.add(group);mesh(new THREE.CylinderGeometry(.8,1,.3,9),material('#8b9780'),0,.1,0,group);mesh(new THREE.CylinderGeometry(.6,.7,.12,9),material('#d6c79a'),0,.3,0,group);const gem=mesh(new THREE.IcosahedronGeometry(.32,1),shrineMaterials[index],0,1,0,group);const halo=mesh(new THREE.TorusGeometry(.62,.025,8,40),new THREE.MeshBasicMaterial({color:['#e8bfef','#daed9a','#b6eff4'][index]}),0,.46,0,group);halo.rotation.x=Math.PI/2;for(let i=0;i<3;i++){const a=i*Math.PI*2/3;mesh(new THREE.CylinderGeometry(.08,.12,.45,7),material('#c1b48b'),Math.cos(a)*.7,.4,Math.sin(a)*.7,group);}objects.push({...s,type:'shrine',group,gem,halo});});PLATES.forEach(p=>{const group=new THREE.Group();group.position.set(p.x,0,p.z);scene.add(group);const plate=mesh(new THREE.BoxGeometry(.38,.06,.48),material('#e4c576',{metalness:.25}),0,.25,0,group);plate.rotation.z=.15;const glow=mesh(new THREE.OctahedronGeometry(.12),new THREE.MeshBasicMaterial({color:'#fff1b5'}),0,.75,0,group);objects.push({...p,type:'plate',group,gem:glow});});objects.push({type:'workshop',id:'workshop',name:'Frog’s workshop',x:5,z:-2.8});}
function tell(message,duration=7000){$('#notice').textContent=message;$('#notice').classList.remove('quiet');noticeUntil=performance.now()+duration;}
function tone(note=0,success=false){if(!save.sound)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();void audio.resume();const frequencies=success?[392,523.25,659.25]:[[329.63],[440],[587.33]][note];frequencies.forEach((frequency,i)=>{const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.12;osc.type='sine';osc.frequency.value=frequency;gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.08,t+.03);gain.gain.exponentialRampToValueAtTime(.0001,t+.7);osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.72);});}catch{save.sound=false;updateUI();}}
function burst(x,z){animator?.celebrate();for(let i=0;i<20;i++){const s=mesh(new THREE.SphereGeometry(.035,4,4),new THREE.MeshBasicMaterial({color:i%2?'#f4d483':'#cceba4'}),x,.8,z);s.castShadow=false;sparks.push({mesh:s,start:elapsed,dx:Math.sin(i*2.4)*(1+i%3*.2),dz:Math.cos(i*2.4)*(1+i%3*.2),vy:1.2+i%4*.3});}}
function updateUI(){nearest=null;for(const s of SHRINES)$('#progress-'+s.id).classList.toggle('done',save.shrines.includes(s.id));$('#journal-count').textContent=`${save.plates.length}/5`;$('#quest').textContent=save.complete?'The island is awake. Find its hidden stories.':save.shrines.length===3?'Bring the three ingredients to your workshop.':`Recover the woodland melodies · ${save.shrines.length}/3`;$('#sound').textContent=save.sound?'Sound on':'Sound off';$('#sound').setAttribute('aria-pressed',String(save.sound));$('#motion').textContent=motion?'Motion on':'Motion off';$('#motion').setAttribute('aria-pressed',String(motion));for(const obj of objects){if(obj.type==='plate')obj.group.visible=!save.plates.includes(obj.id);if(obj.type==='shrine'){obj.gem.material.emissiveIntensity=save.shrines.includes(obj.id)?1.4:.35;obj.halo.scale.setScalar(save.shrines.includes(obj.id)?1.2:1);}}renderJournal();persist();}
function renderJournal() {
  const discoveredPages = [];
  const lockedPages = [];
  for (const plate of PLATES) {
    const article = document.createElement('article');
    article.className = 'journal-page';
    if (save.plates.includes(plate.id)) {
      const image = document.createElement('img');
      image.src = `./assets/plates/${plate.id}.svg`;
      image.alt = plate.name;
      image.width = 180;
      image.height = 180;

      const heading = document.createElement('h3');
      heading.textContent = plate.name;
      const story = document.createElement('p');
      story.className = 'journal-story';
      story.textContent = plate.story;
      article.append(image, heading, story);
      discoveredPages.push(article);
    } else {
      article.classList.add('locked');
      const symbol = document.createElement('b');
      symbol.textContent = '✧';
      const hint = document.createElement('p');
      hint.textContent = 'A story still hidden';
      article.append(symbol, hint);
      lockedPages.push(article);
    }
  }
  $('#journal-pages').replaceChildren(...discoveredPages, ...lockedPages);
}
function openDialog(id){keys.clear();path=[];marker.visible=false;$('#'+id).showModal();}
function closeDialog(id){$('#'+id).close();}
for(const button of document.querySelectorAll('[data-close]'))button.addEventListener('click',()=>closeDialog(button.dataset.close));
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('close',()=>{if(dialog.id==='settings')$('#reset-confirm').hidden=true;if(dialog.id==='ending')animator?.celebrate();if(dialog.id==='puzzle'){if(activeShrine&&save.shrines.includes(activeShrine.id))animator?.celebrate();clearTimeout(winTimer);songToken++;document.querySelectorAll('.bells .playing').forEach(b=>b.classList.remove('playing'));playing=false;activeShrine=null;}if(started)canvas.focus({preventScroll:true});});
const symbols=['☾','♧','☀'];
function paintMelody(){if(!activeShrine)return;$('#melody').replaceChildren(...activeShrine.pattern.map((n,i)=>{const node=document.createElement('span');node.className='rune'+(i<echo.length?' correct':reveal?'':' hidden-note');node.textContent=reveal||i<echo.length?symbols[n]:'·';node.setAttribute('aria-label',reveal||i<echo.length?['Moon','Leaf','Sun'][n]:'Hidden note');return node;}));}
async function playSong(){if(!activeShrine)return;const pattern=[...activeShrine.pattern],token=++songToken;document.querySelectorAll('.bells .playing').forEach(b=>b.classList.remove('playing'));echo=[];playing=true;paintMelody();$('#puzzle-feedback').textContent='Watch the lights. Your turn comes next.';document.querySelectorAll('[data-note]').forEach(b=>b.disabled=true);$('#replay-song').disabled=true;for(let i=0;i<pattern.length;i++){if(token!==songToken||!activeShrine)return;const n=pattern[i],rune=$('#melody').children[i],bell=$(`[data-note="${n}"]`);rune.textContent=symbols[n];rune.classList.add('playing');bell.classList.add('playing');tone(n);await new Promise(r=>setTimeout(r,580));if(token!==songToken)return;rune.classList.remove('playing');bell.classList.remove('playing');if(!reveal)rune.textContent='·';await new Promise(r=>setTimeout(r,160));if(token!==songToken)return;}if(token!==songToken)return;playing=false;document.querySelectorAll('[data-note]').forEach(b=>b.disabled=false);$('#replay-song').disabled=false;$('#puzzle-feedback').textContent='Your turn. Echo the melody, one note at a time.';}
function shrinePuzzle(obj){activeShrine=obj;echo=[];reveal=false;$('#show-song').textContent='Keep pattern visible';$('#puzzle-title').textContent=obj.name;$('#puzzle-description').textContent=obj.story;$('#puzzle-location').textContent=`Recover ${obj.ingredient.toLowerCase()}`;openDialog('puzzle');void playSong();}
for(const button of document.querySelectorAll('[data-note]'))button.addEventListener('click',()=>{if(playing||!activeShrine)return;const n=Number(button.dataset.note);tone(n);if(n!==activeShrine.pattern[echo.length]){echo=[];paintMelody();$('#puzzle-feedback').textContent='Almost. The song starts again. Replay it or keep the pattern visible, then try once more.';return;}echo.push(n);paintMelody();$('#puzzle-feedback').textContent=`${echo.length} of ${activeShrine.pattern.length} notes remembered.`;if(echo.length===activeShrine.pattern.length){const obj=activeShrine;playing=true;if(!save.shrines.includes(obj.id))save.shrines.push(obj.id);updateUI();burst(obj.x,obj.z);tone(0,true);$('#puzzle-feedback').textContent=`${obj.ingredient} found! Its melody is safe with you.`;winTimer=setTimeout(()=>{if(activeShrine?.id===obj.id){closeDialog('puzzle');tell(save.shrines.length===3?'All three ingredients! Return to the glowing workshop to brew a little dawn.':`${obj.ingredient} recovered. Follow another glowing shrine.`);}},1000);}});
$('#replay-song').addEventListener('click',()=>void playSong());$('#show-song').addEventListener('click',()=>{reveal=!reveal;$('#show-song').textContent=reveal?'Hide pattern':'Keep pattern visible';paintMelody();});
function interact(){if(!nearest||!started||document.querySelector('dialog[open]'))return;const obj=nearest;if(obj.type==='plate'){if(!save.plates.includes(obj.id)){save.plates.push(obj.id);burst(obj.x,obj.z);tone(0,true);updateUI();tell(`The ${obj.name} story is in your field journal.`);}}else if(obj.type==='shrine'){if(save.shrines.includes(obj.id))tell(`${obj.name} is singing again. Look for another shrine.`);else shrinePuzzle(obj);}else if(save.shrines.length!==3)tell(`Your workshop needs ${3-save.shrines.length} more woodland ${3-save.shrines.length===1?'melody':'melodies'}. Follow the lavender, green and blue shrines.`);else if(!save.complete){save.complete=true;updateUI();burst(5,-2.8);tone(0,true);openDialog('ending');}else openDialog('ending');}
$('#interact').addEventListener('click',interact);
function findNearby(){const candidates=objects.filter(o=>!(o.type==='plate'&&save.plates.includes(o.id))).map(o=>({o,d:Math.hypot(player.position.x-o.x,player.position.z-o.z)})).filter(p=>p.d<2.05).sort((a,b)=>a.d-b.d);const next=candidates[0]?.o||null;if(next===nearest)return;nearest=next;$('#interact').disabled=!next;$('#nearby').textContent=next?.name||'Tap a path to walk';$('#interact').textContent=!next?'Explore the island':next.type==='plate'?'Discover field plate':next.type==='workshop'?(save.complete?'Visit your workshop':save.shrines.length===3?'Brew a little dawn':'Visit the workshop'):save.shrines.includes(next.id)?'Listen to the shrine':'Wake this shrine';}
const keys=new Set();
function inputAllowed(){return started&&!document.querySelector('dialog[open]');}
window.addEventListener('keydown',e=>{if(!inputAllowed()||e.target.closest('input,textarea,a,dialog'))return;const key=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(key)){e.preventDefault();keys.add(key);path=[];}else if(key===' '&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)interact();}else if(key==='q')angle-=.2;else if(key==='e')angle+=.2;});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
for(const button of document.querySelectorAll('[data-walk]')){const key={up:'w',left:'a',down:'s',right:'d'}[button.dataset.walk];button.addEventListener('pointerdown',e=>{if(!inputAllowed())return;e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(key);path=[];button.classList.add('active');});for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>{keys.delete(key);button.classList.remove('active');});button.addEventListener('click',e=>{if(e.detail===0&&inputAllowed()){const dx={a:-1,d:1}[key]||0,dz={w:-1,s:1}[key]||0;goTo(player.position.x+dx,player.position.z+dz);}});}
function goTo(x,z){path=findPath(player.position,{x,z});if(path.length){marker.position.set(path.at(-1).x,.06,path.at(-1).z);marker.visible=true;}else{marker.visible=false;tell('Choose a clear path on the island. The pond and workshop walls cannot be crossed.',3500);}}
let pointerStart=null;
canvas.addEventListener('pointerdown',e=>{if(!inputAllowed())return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);pointerStart={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,moved:false};});
canvas.addEventListener('pointermove',e=>{if(!pointerStart||pointerStart.id!==e.pointerId)return;if(Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>8)pointerStart.moved=true;if(pointerStart.moved)angle-=(e.clientX-pointerStart.lastX)*.006;pointerStart.lastX=e.clientX;});
canvas.addEventListener('pointerup',e=>{if(!pointerStart||pointerStart.id!==e.pointerId)return;const drag=pointerStart.moved;pointerStart=null;if(drag||!inputAllowed())return;const box=canvas.getBoundingClientRect();pointer.set((e.clientX-box.left)/box.width*2-1,-(e.clientY-box.top)/box.height*2+1);ray.setFromCamera(pointer,camera);if(ray.ray.intersectPlane(ground,hit)){const obj=objects.filter(o=>o.type!=='plate'||!save.plates.includes(o.id)).find(o=>Math.hypot(hit.x-o.x,hit.z-o.z)<1.2);if(obj){const dx=player.position.x-obj.x,dz=player.position.z-obj.z,len=Math.hypot(dx,dz)||1;let x=obj.x+dx/len*1.2,z=obj.z+dz/len*1.2;if(!walkable(x,z)){x=obj.x;z=obj.z+1.3;}goTo(x,z);}else goTo(hit.x,hit.z);}});canvas.addEventListener('pointercancel',()=>pointerStart=null);
for(const button of document.querySelectorAll('[data-destination]'))button.addEventListener('click',()=>{if(!inputAllowed())return;const obj=SHRINES.find(s=>s.id===button.dataset.destination);goTo(obj.x,obj.z+1.3);tell(`Following the path to ${obj.name.toLowerCase()}. You can change direction at any time.`);});
$('#rotate-left').addEventListener('click',()=>angle-=Math.PI/4);$('#rotate-right').addEventListener('click',()=>angle+=Math.PI/4);$('#zoom').addEventListener('click',()=>{closeView=!closeView;$('#zoom').textContent=closeView?'−':'＋';$('#zoom').setAttribute('aria-label',closeView?'Show whole island':'Follow the frog closely');});
$('#journal-button').addEventListener('click',()=>openDialog('journal'));$('#menu-button').addEventListener('click',()=>openDialog('settings'));$('#sound').addEventListener('click',()=>{save.sound=!save.sound;updateUI();tone(0,true);});$('#motion').addEventListener('click',()=>{motion=!motion;updateUI();});
$('#quality').addEventListener('click',()=>{quality=quality==='auto'?'low':quality==='low'?'high':'auto';$('#quality').textContent=`Graphics: ${quality[0].toUpperCase()+quality.slice(1)}`;resize();});
$('#home').addEventListener('click',()=>{player.position.set(5,0,-2.8);path=[];keys.clear();closeDialog('settings');tell('Back at the workshop. All your discoveries are safe.');});
$('#reset').addEventListener('click',()=>$('#reset-confirm').hidden=false);$('#cancel-reset').addEventListener('click',()=>$('#reset-confirm').hidden=true);$('#confirm-reset').addEventListener('click',()=>{save=freshSave();player.position.set(4,0,5);path=[];nearest=null;$('#reset-confirm').hidden=true;updateUI();closeDialog('settings');tell('A fresh island. Find the three woodland melodies.');});
$('#retry-load').addEventListener('click',()=>location.reload());
$('#begin').addEventListener('click',()=>{started=true;behindIntro.forEach(e=>e.inert=false);canvas.tabIndex=0;closeView=true;$('#zoom').textContent='−';$('#loading').hidden=true;canvas.focus();tell('Follow a glowing shrine. Tap a path to walk, or use the arrow pad. Drag to turn the island.',10000);});
function resize(){if(!renderer)return;const w=canvas.clientWidth,h=canvas.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(quality==='low'?1:Math.min(devicePixelRatio,quality==='high'?2:innerWidth<700?1.25:1.5));renderer.setSize(w,h,false);renderer.shadowMap.enabled=quality!=='low'&&(quality==='high'||innerWidth>=700);}
window.addEventListener('resize',resize);
function updatePlayer(dt){
 let dx=0,dz=0;
 if(inputAllowed()){
  dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
  dz=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
  if(dx||dz){const a=dx*Math.cos(angle)+dz*Math.sin(angle),b=-dx*Math.sin(angle)+dz*Math.cos(angle);dx=a;dz=b;}
  if(!dx&&!dz&&path.length){const next=path[0];dx=next.x-player.position.x;dz=next.z-player.position.z;if(Math.hypot(dx,dz)<.12){path.shift();if(!path.length)marker.visible=false;}}
 }
 const len=Math.hypot(dx,dz),moving=len>.05;
 let turn=0;
 if(moving&&actor){const target=Math.atan2(dx,dz);turn=Math.atan2(Math.sin(target-actor.rotation.y),Math.cos(target-actor.rotation.y));actor.rotation.y+=turn*Math.min(1,dt*12);}
 const pose=animator?.update(dt,{moving,motion,turn})||{travel:1};
 if(moving){const speed=Math.min(3.3*dt*pose.travel,len);dx=dx/len*speed;dz=dz/len*speed;const x=player.position.x+dx,z=player.position.z+dz;
  if(walkable(x,z))player.position.set(x,0,z);else if(walkable(x,player.position.z))player.position.x=x;else if(walkable(player.position.x,z))player.position.z=z;else{path=[];marker.visible=false;}
 }
 ring.scale.setScalar(1-(pose.height||0)*.35);ring.material.opacity=.65-(pose.height||0)*.6;
 canvas.dataset.frogState=pose.state||'loading';canvas.dataset.frogHeight=(pose.height||0).toFixed(3);
 canvas.dataset.playerX=player.position.x.toFixed(2);canvas.dataset.playerZ=player.position.z.toFixed(2);findNearby();
}
const look=new THREE.Vector3(),cameraTarget=new THREE.Vector3();
let slowFrames=0;
function tick(now){frame=0;if(document.hidden||!ready)return;const dt=Math.min((now-previous)/1000||0,.05);previous=now;elapsed+=dt;updatePlayer(dt);world.update?.(motion?elapsed:0,dt,save.complete);for(const obj of objects){if(obj.gem){obj.gem.rotation.y=motion?elapsed*.5:0;obj.gem.position.y=(obj.type==='plate'?.75:1)+(motion?Math.sin(elapsed*1.6+obj.x)*.08:0);}}for(let i=sparks.length-1;i>=0;i--){const p=sparks[i],t=elapsed-p.start;if(t>1.5||!motion){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();sparks.splice(i,1);}else p.mesh.position.set(p.mesh.position.x+p.dx*dt,.8+p.vy*t-1.5*t*t,p.mesh.position.z+p.dz*dt);}const target=closeView?new THREE.Vector3(player.position.x,0,player.position.z):new THREE.Vector3(0,0,-.5);look.lerp(target,1-Math.exp(-dt*4));const distance=closeView?12:camera.aspect<.8?62:27;cameraTarget.set(look.x+Math.sin(angle)*distance,closeView?10:camera.aspect<.8?45:23,look.z+Math.cos(angle)*distance);camera.position.lerp(cameraTarget,1-Math.exp(-dt*4));camera.lookAt(look.x,.4,look.z);scene.fog.near=closeView||camera.aspect>=.8?35:70;scene.fog.far=closeView||camera.aspect>=.8?85:130;keylight.intensity=THREE.MathUtils.lerp(keylight.intensity,save.complete?4:3.2,dt*.8);if(now>noticeUntil)$('#notice').classList.add('quiet');renderer.render(scene,camera);canvas.dataset.drawCalls=String(renderer.info.render.calls);canvas.dataset.triangles=String(renderer.info.render.triangles);if(quality==='auto'&&started&&dt>.042){slowFrames++;if(slowFrames>150){renderer.setPixelRatio(1);renderer.shadowMap.enabled=false;slowFrames=0;}}frame=requestAnimationFrame(tick);}
document.addEventListener('visibilitychange',()=>{keys.clear();if(document.hidden){cancelAnimationFrame(frame);frame=0;}else if(ready&&!frame){previous=performance.now();frame=requestAnimationFrame(tick);}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);ready=false;$('#failure-text').textContent='The browser paused the 3D canvas. Your discoveries are safe. Try again to continue.';$('#fallback').hidden=false;});
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'default'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.type=THREE.PCFSoftShadowMap;resize();world=createWorld(scene);configureNavigation(world.colliders||[]);makeShrines();$('#loading-status').textContent='Inviting the Frog Alchemist…';const gltf=await new GLTFLoader().loadAsync('./assets/frog-alchemist.glb');const rig=buildFrogRig(gltf.scene);actor=rig.root;animator=createFrogAnimator(rig);player.add(actor);camera.position.set(20,23,26);ready=true;updateUI();$('#loading-status').textContent='A tiny island. Three lost melodies. One curious frog.';$('#begin').hidden=false;previous=performance.now();frame=requestAnimationFrame(tick);}catch(error){console.error(error);$('#loading').hidden=true;$('#failure-text').textContent='The 3D island or its artwork could not load. Please retry on a browser with WebGL 2, or view the original character artwork.';$('#fallback').hidden=false;}
