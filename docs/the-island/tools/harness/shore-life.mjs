import {beginPlay,renderedFrames} from './play-ready.mjs';
export default async function(h) {
  h.ws.addEventListener('message', event=>{
    const message=JSON.parse(event.data);
    if(message.method==='Runtime.exceptionThrown')console.error('BROWSER EXCEPTION',JSON.stringify(message.params));
    if(message.method==='Log.entryAdded')console.error('BROWSER LOG',JSON.stringify(message.params));
  });
  await h.send('Log.enable');
  await h.navigate(`http://127.0.0.1:${process.env.SERVE_PORT||8642}/the-island/?debug&mute&localstack`);
  for(let i=0;i<100;i++) {
    if(await h.evaluate('!!window.ABYME').catch(()=>false))break;
    await h.wait(.4);
  }
  await beginPlay(h);
  await h.evaluate('ABYME.W.time=12;ABYME.W.timeDrift=0;ABYME.tp(0,-99,0,-.55);1');
  await renderedFrames(h);
  const support=await h.evaluate(`(()=>{
    const a=ABYME, surfaces=[];a.scene.updateMatrixWorld(true);
    a.scene.traverse(o=>{if(['terrain','pebbleApron'].includes(o.name)&&o.matrixWorld.elements[0]>.9)surfaces.push(o);});
    const ray=new a.THREE.Raycaster(new a.THREE.Vector3(),new a.THREE.Vector3(0,-1,0));
    return a.perched.filter(b=>b.userData.species==='gull').map(b=>{
      const u=b.userData,geo=b.children.find(o=>o.isMesh).geometry;
      geo.computeBoundingBox();let highest=-Infinity;
      for(const x of [-.06,.06])for(const z of [.02,.13]){
        ray.ray.origin.set(u.px+x*Math.cos(u.yaw)+z*Math.sin(u.yaw),20,u.pz-x*Math.sin(u.yaw)+z*Math.cos(u.yaw));
        highest=Math.max(highest,ray.intersectObjects(surfaces,false)[0].point.y);
      }
      return {sole:u.py+geo.boundingBox.min.y,surface:highest};
    });
  })()`);
  if(support.length!==5||support.some(s=>Math.abs(s.sole-s.surface)>.002))throw Error('Gull soles do not meet rendered shore '+JSON.stringify(support));
  console.log('GULL SUPPORT',support);
  if(process.env.SHOT_DIR)await h.screenshot(process.env.SHOT_DIR+'/shore-life.png');
  const water=await h.evaluate(`(()=>{
    const a=ABYME;let water;a.scene.traverse(o=>{if(o.name==='water'&&o.matrixWorld.elements[0]>.9)water=o;});
    const m=water.material;a.renderer.setAnimationLoop(null);
    window.shoreWater=m;window.shoreTime=m.uniforms.uTime.value;
    return {programs:a.renderer.info.programs.every(p=>p.diagnostics?.runnable!==false),water:!!m,mini:m.fragmentShader.includes('breakerZone')&&m.fragmentShader.includes('(1.0-mini)')};
  })()`);
  if(!water.programs||!water.water||!water.mini)throw Error('Water shader failed');
  if(process.env.SHOT_DIR) {
    for(const t of [0,1.5]){
      await h.evaluate(`shoreWater.uniforms.uTime.value=shoreTime+${t};ABYME.renderer.render(ABYME.scene,ABYME.camera);1`);
      await h.screenshot(process.env.SHOT_DIR+'/surf-'+t+'.png');
    }
  }
  console.log('WATER SHADER',water);
}
