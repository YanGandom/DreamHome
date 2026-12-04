import './check-geometry.mjs';
import * as THREE from './vendor/three.module.js';
import assert from 'node:assert/strict';
import {createPigeons} from './pigeons.js';
const {scene,furnitureSystem:system,pigeons:original}=window.__winterScene;original.root.visible=false;
let seed=17;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const handlers=new Map(),eventTarget={addEventListener:(n,fn)=>handlers.set(n,fn),removeEventListener:n=>handlers.delete(n)},captures=new Set(),canvas={getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)},controls={enabled:true},camera=new THREE.PerspectiveCamera(45,800/600,.01,100);
const flock=createPigeons({scene,system,camera,canvas,controls,eventTarget,random}),before=JSON.stringify(system.serialize());
assert.equal(flock.birds.filter(b=>b.isWhite).length,2);
assert.equal(new Set(flock.birds.map(b=>b.profile.flap)).size,4);
assert.equal(new Set(flock.birds.map(b=>b.profile.actions.join(','))).size,4);
for(const b of flock.birds){assert.ok(b.profile.speed>.3);assert.ok(b.profile.peck>5);if(b.isWhite){assert.equal(b.body.material.color.getHexString(),'fff9ee');for(const wing of b.wings){assert.equal(wing.getObjectByName('Wing').material,b.body.material);assert.equal(wing.getObjectByName('WingStripe'),undefined)}}}
for(let i=0;i<80;i++)flock.update(.1);
assert.equal(flock.birds.filter(b=>b.state==='ground').length,4);
for(const b of flock.birds){b.model.traverse(o=>{if(o.isMesh)assert.equal(o.castShadow,false,'birds never enter cached world shadows')});assert.equal(b.shadow.visible,true);assert.equal(b.shadow.position.x,b.model.position.x);assert.equal(b.shadow.position.z,b.model.position.z)}
const bird=flock.birds[0],aim=bird.model.position.clone().add(new THREE.Vector3(0,.3,0));camera.position.copy(aim).add(new THREE.Vector3(0,1,3));camera.lookAt(aim);camera.updateMatrixWorld(true);
const event={target:canvas,button:0,isPrimary:true,pointerId:4,clientX:400,clientY:300,preventDefault(){},stopImmediatePropagation(){}};
assert.equal(flock.pick(event),0);handlers.get('pointerdown')(event);assert.equal(controls.enabled,false);handlers.get('pointerup')(event);assert.equal(controls.enabled,true);assert.equal(captures.size,0);assert.equal(bird.state,'leaving');
for(let i=0;i<40;i++){flock.update(.1);for(const b of flock.birds){if(b.shadow.visible){assert.equal(b.shadow.position.x,b.model.position.x);assert.equal(b.shadow.position.z,b.model.position.z);assert.ok(b.shadow.position.y>b.shadowGround)}if(b.model.position.y>(b.shadowGround??.16)+8||b.state==='away')assert.equal(b.shadow.visible,false)}}assert.equal(bird.state,'away');assert.equal(bird.model.visible,false);
for(let i=0;i<650;i++)flock.update(.1);assert.ok(flock.birds.every(b=>b.state==='away'));
let arrivals=0,last=bird.state;
for(let i=0;i<3100;i++){flock.update(.1);if(bird.state==='landing'&&last==='away')arrivals++;last=bird.state;for(const b of flock.birds)assert.ok(b.model.position.toArray().every(Number.isFinite))}
assert.equal(arrivals,2,'returns at 180 and 360 seconds after first arrival');assert.equal(JSON.stringify(system.serialize()),before);
flock.dispose();assert.equal(handlers.size,0);
for(const aspect of [.6,1.8])for(const position of [[18,18,24],[.002,40,.002],[-30,12,-15]]){
 camera.aspect=aspect;camera.position.set(...position);camera.lookAt(0,1,0);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 const sample=createPigeons({scene,system,camera,canvas,controls,eventTarget:null,random});sample.update(.1);
 const b=sample.birds[0],frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 assert.equal(b.state,'landing');assert.equal(frustum.intersectsSphere(new THREE.Sphere(b.from,1.2)),false,'arrival starts fully outside view');
 for(let i=0;i<75;i++)sample.update(.1);sample.flyAway(0);
 // Follow the departure destination with the camera: it must keep flying,
 // rather than disappear merely because the first flight segment completed.
 const end=b.to.clone();camera.position.copy(end).add(new THREE.Vector3(0,3,8));camera.lookAt(end);camera.updateMatrixWorld(true);
 const duration=b.duration;for(let i=0;i<Math.ceil(duration/.1);i++)sample.update(.1);
 assert.equal(b.model.visible,true);assert.equal(b.state,'leaving');sample.dispose();
}
original.root.visible=true;
console.log('PASS: four safe landings, ray-picked click takeoff, camera restoration, automatic departure and two 180-second return cycles, no save changes');
