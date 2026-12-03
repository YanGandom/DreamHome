import './check-geometry.mjs';
import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.js';
import {BOTTLE_MESSAGES,drawBottleMessage} from './bottle-messages.js';
import {createIsland,ISLAND_KEY} from './island.js';
import {coastFactor} from './ocean-material.js';
import {seabedHeight,WATER_LEVEL} from './marine-habitat.js';
assert.equal(BOTTLE_MESSAGES.length,100);assert.equal(new Set(BOTTLE_MESSAGES.map(m=>m.text)).size,100);
for(const category of new Set(BOTTLE_MESSAGES.map(m=>m.category)))assert.equal(BOTTLE_MESSAGES.filter(m=>m.category===category).length,20);
let last=null;for(let i=0;i<200;i++){const m=drawBottleMessage(last);assert.notEqual(m.id,last);last=m.id}
const app=window.__winterScene,island=app.island;
assert.ok(Math.abs(coastFactor(.2)-coastFactor(.2+Math.PI))>.03,'coast is asymmetric');
assert.ok(island.land.children.at(-1).geometry.attributes.position.array.some(v=>v<=-16),'seabed slopes down to deep ocean');
assert.equal(island.water.material.isShaderMaterial,true);
assert.equal(island.reflectionStats.enabled,false,'lagoon does not capture delayed scene reflections');
island.renderReflection({render(){throw Error('unexpected mirror pass')}},app.camera);
assert.equal(island.reflectionStats.renders,0);
assert.ok(!island.water.material.fragmentShader.includes('reflectionMap'),'water has no scene reflection texture sample');
const fin=island.animals[0].wings[0],finBefore=Array.from(fin.geometry.attributes.position.array),phaseBefore=fin.material.userData.rayWingTime.value;island.update(.05);assert.notEqual(fin.material.userData.rayWingTime.value,phaseBefore,'GPU wing phase advances');assert.deepEqual(Array.from(fin.geometry.attributes.position.array),finBefore,'GPU animation avoids vertex uploads');
const fishBody=island.animals[3].model.getObjectByName('ContinuousStripedBody');assert.ok(fishBody.userData.marineLod.high.attributes.color.count>3000,'continuous detailed striped surface retained');assert.ok(fishBody.userData.marineLod.low.attributes.position.count<fishBody.userData.marineLod.high.attributes.position.count,'distant fish use fewer vertices');
assert.equal(island.animals.filter(a=>a.type==='ray').length,3);assert.equal(island.animals.filter(a=>a.type==='fish').length,7);assert.equal(island.bottles.length,3);assert.equal(island.corals.length,31);
const top=island.land.children[0].geometry.attributes.position;for(let i=0;i<top.count;i++)assert.ok(Math.abs(top.getY(i)-.13)<1e-6);
assert.ok(island.land.children[3].geometry.attributes.position.array.some(v=>v<-3),'shore slopes below water');
assert.equal(island.setConfig({width:23}),false);assert.equal(island.setConfig({width:32,depth:30,color:'#a6bf7e'}),true);
assert.equal(island.water.material.uniforms.islandSize.value.x,16,'water depth follows edited island dimensions');
const initial=app.furnitureSystem.serialize();island.interact('ray',0);assert.equal(island.animals[0].react,3);
assert.equal(island.animals[0].nav.state,'flee');island.update(.05);island.interact('fish',0);assert.equal(island.animals[3].react,3);assert.equal(island.animals[3].nav.state,'flee');
const one=island.interact('bottle',0),two=island.interact('bottle',1);assert.notEqual(one.id,two.id);assert.equal(document.getElementById('bottle-panel').hidden,false);
const vertex=new THREE.Vector3();
for(let i=0;i<600;i++){
 island.update(.05);
 if(i%40===0)for(const actor of island.animals){
  actor.model.updateMatrixWorld(true);
  actor.model.traverse(o=>{if(!o.isMesh)return;const positions=o.geometry.attributes.position;
   for(let j=0;j<positions.count;j+=7){vertex.fromBufferAttribute(positions,j);if(o.material.userData.rayWingTime){const u=Math.min(1,Math.abs(vertex.x)/1.65);vertex.y+=Math.sin(o.material.userData.rayWingTime.value-u*2.2)*u*u*.40}vertex.applyMatrix4(o.matrixWorld);
    assert.ok(vertex.y<WATER_LEVEL-.02,actor.model.name+' animated geometry stays submerged');
    assert.ok(vertex.y>seabedHeight(vertex.x,vertex.z,island.config)+.015,actor.model.name+' fins and tail clear the sloping seabed');
   }
  });
 }
}
assert.equal(island.animals[0].react,0);assert.deepEqual(app.furnitureSystem.serialize(),initial,'environment interactions do not alter room saves');
for(const a of island.animals)assert.ok(a.model.position.toArray().every(Number.isFinite));
const oldPosition=app.camera.position.clone(),oldQuaternion=app.camera.quaternion.clone();
app.renderer.domElement.getBoundingClientRect=()=>({left:0,top:0,width:400,height:800});
for(const actor of [island.animals[0],island.animals[3],island.bottles[0]]){
 app.camera.position.copy(actor.model.position).add(new THREE.Vector3(0,9,.001));app.camera.lookAt(actor.model.position);app.camera.updateMatrixWorld(true);
 const hit=island.pick({clientX:200,clientY:400});assert.ok(hit,'real ray reaches underwater animal or bottle');assert.equal(hit.type,actor.type||'bottle');
}
app.camera.position.copy(oldPosition);app.camera.quaternion.copy(oldQuaternion);app.camera.updateMatrixWorld(true);
const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
const other=createIsland({scene:new THREE.Scene(),world:new THREE.Group(),camera:app.camera,canvas:app.renderer.domElement,controls:app.controls,system:app.furnitureSystem,storage,eventTarget:null});
assert.equal(other.setConfig({width:34,depth:32}),true);assert.equal(JSON.parse(saved.get(ISLAND_KEY)).width,34);other.dispose();
const restored=createIsland({scene:new THREE.Scene(),world:new THREE.Group(),camera:app.camera,canvas:app.renderer.domElement,controls:app.controls,system:app.furnitureSystem,storage,eventTarget:null});assert.equal(restored.config.width,34);restored.dispose();
island.setConfig({width:28,depth:26,color:'#e6ce94'});
console.log('PASS island: 100 unique messages / 20 per category, terrain, 10 animals, reactions, bottle UI, configuration persistence and independent game saves. CPU only.');
