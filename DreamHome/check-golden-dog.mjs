import './check-geometry.mjs';
import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.js';
import {createGoldenDog} from './golden-dog.js';
const {scene,furnitureSystem:system,goldenDog}=window.__winterScene;
goldenDog.root.visible=false;
let seed=123;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const dog=createGoldenDog({scene,system,random}),before=JSON.stringify(system.serialize()),states=new Set(),visited=new Set();
assert.equal(dog.root.visible,true);
const obstacles=system.all().filter(r=>r.root.visible).map(r=>new THREE.Box3().setFromObject(r.root)).filter(b=>b.min.y<=1.45&&b.max.y>=.25);
for(let i=0;i<12000;i++){
 const old=dog.position;dog.update(1/60);const p=dog.position;states.add(dog.state);visited.add(p.x.toFixed(1)+':'+p.z.toFixed(1));
 assert.ok(p.toArray().every(Number.isFinite));assert.ok(p.distanceTo(old)<.02,'bounded walking speed, no teleporting');
 assert.ok(p.x> -8.7&&p.x<8.7&&p.z> -6.2&&p.z<8.2,'stays on the site');
 for(const b of obstacles)assert.ok(!(p.x>b.min.x-.40&&p.x<b.max.x+.40&&p.z>b.min.z-.40&&p.z<b.max.z+.40),'keeps clearance from furnishings');
}
assert.ok(visited.size>20);for(const action of ['walk','sit','sniff','idle'])assert.ok(states.has(action),action);
const p=dog.position;for(let i=0;i<100;i++)dog.update(1/60,true);assert.ok(dog.position.equals(p));
assert.equal(JSON.stringify(system.serialize()),before,'pet does not change player saves or task progress');
dog.dispose();assert.equal(dog.root.parent,null);goldenDog.root.visible=true;
console.log('PASS: golden retriever geometry, four random actions, 200 seconds of obstacle-safe roaming, editing pause, no save/progression changes');
