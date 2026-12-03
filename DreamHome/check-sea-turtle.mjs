import './check-geometry.mjs';
import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.js';
import {seaRadius,seabedHeight,WATER_LEVEL} from './marine-habitat.js';
const app=window.__winterScene,island=app.island,turtle=island.turtle;
island.animals.filter(a=>a.type==='fish').forEach((a,i)=>assert.equal(a.model.scale.x,(1.05+(i%3)*.16)*.5));
assert.equal(turtle.state,'basking');
const cameraPosition=app.camera.position.clone(),cameraQuaternion=app.camera.quaternion.clone();
app.renderer.domElement.getBoundingClientRect=()=>({left:0,top:0,width:400,height:800});
app.camera.position.copy(turtle.model.position).add(new THREE.Vector3(0,10,.001));app.camera.lookAt(turtle.model.position);
assert.equal(island.pick({clientX:200,clientY:400})?.type,'turtle','real geometry picks turtle on beach');
app.camera.position.copy(cameraPosition);app.camera.quaternion.copy(cameraQuaternion);
const initialSave=app.furnitureSystem.serialize();
for(const [width,depth]of [[28,26],[52,22],[24,52]]) {
 assert.ok(island.setConfig({width,depth}));
 for(let trip=0;trip<3;trip++){
  const start=turtle.model.position.clone(),startAngle=turtle.angle,states=new Set();
  assert.ok(island.interact('turtle',0));assert.equal(island.interact('turtle',0),false,'repeated clicks do not reset an active route');
  let frames=0,last=start.clone();
  while(turtle.state!=='basking'&&frames<6000){
   turtle.update(.05);states.add(turtle.state);frames++;
   const p=turtle.model.position;
   assert.ok(p.toArray().every(Number.isFinite));assert.ok(p.distanceTo(last)<.15,`continuous movement ${turtle.state}, frame ${frames}, delta ${p.distanceTo(last)}`);last.copy(p);
   assert.ok(seaRadius(p.x,p.z,island.config)>=1.03,'route stays on beach and sea, never crosses the island');
   assert.ok(p.y>=seabedHeight(p.x,p.z,island.config),'belly above terrain');
   if(frames%50===0){
    turtle.model.updateMatrixWorld(true);const v=new THREE.Vector3();
    turtle.model.traverse(o=>{if(!o.isMesh)return;const pos=o.geometry.attributes.position;
     for(let j=0;j<pos.count;j+=11){v.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld);assert.ok(v.y>seabedHeight(v.x,v.z,island.config)-.04,`shell and limbs do not sink into beach: ${o.name}, ${turtle.state}, ${v.y-seabedHeight(v.x,v.z,island.config)}`)}
    });
   }
  }
  assert.equal(turtle.state,'basking');assert.ok(states.has('swimming')&&states.has('landing')&&states.has('leaving'));
  assert.ok(Math.abs(turtle.angle-startAngle)>=.64,'different beach');assert.ok(turtle.model.position.distanceTo(start)>5);
  const rest=turtle.model.position.clone();for(let i=0;i<100;i++)turtle.update(.05);assert.ok(Math.hypot(turtle.model.position.x-rest.x,turtle.model.position.z-rest.z)<.001,'rests until clicked again');
 }
}
assert.deepEqual(app.furnitureSystem.serialize(),initialSave,'wildlife does not edit player layouts');
console.log('PASS half-sized clownfish; turtle ray picking; 9 complete beach/sea/beach trips; repeated click protection; slope contact; three island sizes; independent room saves. CPU only.');
