import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.js';
import {createReef,seededRandom,seabedHeight,seaRadius,WATER_LEVEL} from './marine-habitat.js';
import {createMarineBehavior} from './marine-behavior.js';

let totalSteps=0;
for(const [seed,width,depth]of [[47,28,26],[192,24,22],[771,52,52],[519,24,52],[103,52,22]]) {
  let config={width,depth};
  const root=new THREE.Group(),materials=[],geometries=[];
  const reef=createReef({root,materials,geometries,config});
  assert.equal(root.children.filter(o=>o.isInstancedMesh).length,1,'entire reef shares one draw');
  assert.equal(new Set(reef.corals.map(c=>c.style)).size,5,'five coral silhouettes');
  assert.deepEqual([...new Set(reef.corals.map(c=>c.patch))].map(p=>reef.corals.filter(c=>c.patch===p).length),[12,7,5,4,3]);
  function checkReef() {
    const heights=reef.corals.map(c=>c.model.position.y);
    assert.ok(Math.max(...heights)-Math.min(...heights)>1.5,'near/far reefs occupy different seabed depths');
    for(const c of reef.corals) {
      assert.ok(c.top<WATER_LEVEL-.3,'corals remain underwater');
      assert.ok(c.model.position.y>=seabedHeight(c.model.position.x,c.model.position.z,config),'coral is supported on the seabed');
    }
    // Long empty angular stretches prove we kept sand channels instead of a uniform ring.
    const angles=reef.corals.map(c=>Math.atan2(c.model.position.z,c.model.position.x)).sort((a,b)=>a-b);
    const gaps=angles.map((a,i)=>(angles[(i+1)%angles.length]+(i===angles.length-1?Math.PI*2:0))-a);
    assert.ok(Math.max(...gaps)>1,'substantial open-water gaps');
  }
  checkReef();
  const animals=Array.from({length:10},(_,i)=>{
    const model=new THREE.Group(),type=i<3?'ray':'fish';model.name=type+'-'+i;
    model.scale.setScalar(i<3?1.05+i*.12:(1.05+((i-3)%3)*.16)*.5);
    return{type,model,react:0};
  });
  const behavior=createMarineBehavior({animals,corals:reef.corals,getConfig:()=>config,random:seededRandom(seed)});
  const paths=animals.map(a=>({last:a.model.position.clone(),travel:0,minY:Infinity,maxY:-Infinity,minR:Infinity,maxR:-Infinity,positive:0,negative:0,theta:Math.atan2(a.model.position.z,a.model.position.x)}));
  const initialRelocations=behavior.stats.relocations;
  for(let frame=0;frame<3600;frame++) {
    if(frame===300||frame===1800) {
      const actor=animals[frame===300?0:4];
      behavior.react(actor,actor.model.position.clone().add(new THREE.Vector3(3,4,5)));
      assert.equal(actor.nav.state,'flee');assert.equal(actor.react,3);
    }
    behavior.update(.1);totalSteps++;
    for(const [i,a]of animals.entries()) {
      const p=a.model.position,n=a.nav,history=paths[i];
      assert.ok(p.toArray().every(Number.isFinite));
      const col=behavior.column(a,p.x,p.z);
      assert.ok(col&&p.y>=col.low-1e-6&&p.y<=col.high+1e-6,'fish clear the shore, coral and water surface');
      const distance=p.distanceTo(history.last);
      assert.ok(distance<.4,'no movement teleport');history.travel+=distance;history.last.copy(p);
      history.minY=Math.min(history.minY,p.y);history.maxY=Math.max(history.maxY,p.y);
      const radius=seaRadius(p.x,p.z,config);history.minR=Math.min(history.minR,radius);history.maxR=Math.max(history.maxR,radius);
      const theta=Math.atan2(p.z,p.x),turn=Math.atan2(Math.sin(theta-history.theta),Math.cos(theta-history.theta));
      if(turn>.0001)history.positive++;if(turn<-.0001)history.negative++;history.theta=theta;
      for(let j=0;j<i;j++) {
        const b=animals[j],dy=Math.abs(p.y-b.model.position.y);
        if(dy<n.halfHeight+b.nav.halfHeight+.2)
          assert.ok(Math.hypot(p.x-b.model.position.x,p.z-b.model.position.z)>=n.radius+b.nav.radius-.001,`animals do not intersect: seed ${seed}, frame ${frame}, ${a.model.name}/${b.model.name}`);
      }
    }
  }
  assert.equal(behavior.stats.relocations,initialRelocations,'normal swimming never teleports');
  for(const [i,a]of animals.entries()) {
    assert.equal(a.react,0);assert.ok(paths[i].travel>10,'every animal actively explores');
    assert.ok(paths[i].maxY-paths[i].minY>.2,`individual depth changes: ${a.model.name}, ${paths[i].minY} to ${paths[i].maxY}`);
    assert.ok(paths[i].positive>20&&paths[i].negative>20,`swimming is not a one-way coastal orbit: ${JSON.stringify({seed,name:a.model.name,path:paths[i],states:[...a.nav.states],home:a.nav.home?.model.position})}`);
    assert.ok(a.nav.states.has(a.type==='ray'?'glide':'hover'),`individual idle / glide decisions: seed ${seed}, ${a.model.name}, ${[...a.nav.states]}, position ${a.model.position.toArray()}, home ${a.nav.home?.model.position.toArray()}`);
    if(a.type==='fish')assert.ok(a.nav.states.has('forage')&&a.nav.states.has('visit'),'fish forage and visit their reef');
  }
  // Island edits rebuild habitat and reroute immediately, without touching the saved building layout.
  config={width:width===52?24:52,depth:depth===52?22:52};reef.rebuild(config);behavior.resize();checkReef();
  for(let frame=0;frame<300;frame++)behavior.update(.1);
  for(const a of animals){const p=a.model.position,col=behavior.column(a,p.x,p.z);assert.ok(col&&p.y>=col.low-1e-6&&p.y<=col.high+1e-6)}
  const positions=animals.map(a=>a.model.position.toArray());
  behavior.update(NaN);behavior.update(-1);behavior.update(Infinity);assert.deepEqual(animals.map(a=>a.model.position.toArray()),positions);
  behavior.update(500);for(let i=0;i<animals.length;i++)assert.ok(animals[i].model.position.distanceTo(new THREE.Vector3(...positions[i]))<.4,'suspended tab has no large jump');
  console.log(JSON.stringify({seed,size:[width,depth],seconds:360,travel:paths.map(p=>Math.round(p.travel)),decisions:behavior.stats.decisions}));
  reef.mesh.dispose();materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());
}
console.log(`PASS marine life: ${totalSteps} frames / 30 simulated minutes, five island sizes, independent paths, depth/shore/coral clearance, separation, reactions and resize recovery. CPU only.`);
