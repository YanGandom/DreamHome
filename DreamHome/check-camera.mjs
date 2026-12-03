// Exercise the actual scene loop and OrbitControls without browser/GPU automation.
import {stepSceneFrame} from './check-geometry.mjs';
import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.js';
const {camera,controls,views,goView,editor,furnitureSystem:system}=window.__winterScene;
const button=document.getElementById('camera-view-toggle'),label=document.getElementById('camera-view-label');
const settle=()=>{const now=performance.now();stepSceneFrame(now+1100);stepSceneFrame(now+1200)};
const same=(actual,expected)=>assert.ok(actual.distanceTo(new THREE.Vector3(...expected))<.0001);
const before=system.serialize();

// A user may pan/rotate/enable orbit before requesting a fixed view.
camera.position.set(10,14,17);controls.target.set(3,1,2);controls.update();controls.autoRotate=true;
const focus=controls.target.clone(),offset=camera.position.clone().sub(focus),heading=Math.atan2(offset.x,offset.z),distance=offset.length();
button.onclick();const start=performance.now();
for(const elapsed of [0,200,500,800,999,1100,1500]){
  stepSceneFrame(start+elapsed);const v=camera.position.clone().sub(controls.target);
  assert.ok(Math.abs(Math.atan2(v.x,v.z)-heading)<1e-6,'heading stays fixed throughout the transition');
  assert.ok(Math.abs(v.length()-distance)<1e-5,'distance stays fixed');same(controls.target,focus.toArray());
}
assert.equal(controls.autoRotate,false);
assert.ok(camera.getWorldDirection(new THREE.Vector3()).dot(new THREE.Vector3(0,-1,0))>.999999);
assert.equal(label.textContent,'原始位置');assert.equal(button.attributes['aria-pressed'],'true');
button.onclick();stepSceneFrame(performance.now()+16);
const firstReturn=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
assert.ok(firstReturn.phi<.01,'first return frame must not snap to the normal-view .08-radian limit');
settle();same(camera.position,views.overview.p);same(controls.target,views.overview.t);
assert.equal(label.textContent,'俯视');assert.equal(button.attributes['aria-pressed'],'false');
assert.deepEqual(system.serialize(),before);

// Rapid taps reverse the transition, and completed views do not drift later.
button.onclick();stepSceneFrame(performance.now()+250);button.onclick();settle();same(camera.position,views.overview.p);
const resting=camera.position.clone();for(let i=0;i<20;i++)stepSceneFrame(performance.now()+1300+i*16);
assert.ok(camera.position.distanceTo(resting)<.0001);
editor.dragging=true;button.onclick();assert.equal(label.textContent,'俯视');editor.dragging=false;

// Returning to the original view must also provide a way out of room cutaway.
const model=system.construction,id=model.addRoom({x:14,z:0});model.setRoof(id,'gable');
model.setView('1');editor.options.onBuildingView('1',model.room(id));settle();
const saved=system.serialize();button.onclick();settle();assert.equal(model.view,'1');
button.onclick();settle();assert.equal(model.view,'outside');assert.equal(model.getModel(id+'-roof').children[0].layers.mask&1,1);
assert.deepEqual(system.serialize(),saved);system.load(before);

// Responsive resizing must not reset the user's heading, focus or zoom.
for(const [width,height]of [[390,420],[844,230],[1600,900]]){
  goView('overview',true);
  const mount=document.querySelector('#scene');mount.clientWidth=width;mount.clientHeight=height;
  editor.options.onResize();const origin=controls.target.clone(),v=camera.position.clone().sub(origin),angle=Math.atan2(v.x,v.z);
  goView('top',true);camera.updateMatrixWorld(true);const topOffset=camera.position.clone().sub(controls.target);
  same(controls.target,origin.toArray());assert.ok(Math.abs(topOffset.length()-v.length())<1e-5);assert.ok(Math.abs(Math.atan2(topOffset.x,topOffset.z)-angle)<1e-6);
  const center=origin.project(camera);assert.ok(Math.abs(center.x)<1e-5&&Math.abs(center.y)<1e-5,`${width}x${height}: focus remains centred`);
}
goView('overview',true);
console.log('4 camera checks passed: stable heading/focus/distance throughout overhead transition, exact return and rapid taps, room exit, mobile framing');
