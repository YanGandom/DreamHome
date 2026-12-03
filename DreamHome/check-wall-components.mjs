import './check-geometry.mjs';
import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.js';
import {createBuildingControls} from './building-controls.js';
const app=window.__winterScene,s=app.furnitureSystem,b=s.construction,a=s.architecture,initial=s.serialize();
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,`${x} != ${y}`),size=o=>new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
// Compare the actual differently sized level-one walls, not only copies of one template.
function checkBrickMetres(wall){
 const mesh=wall.root.children.find(o=>o.material?.map),p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal,uv=mesh.geometry.attributes.uv;
 const cross=wall.lengthAxis==='x'?'z':'x',axis=wall.lengthAxis,pts=[];
 for(let i=0;i<p.count;i++)if(n[cross==='z'?'getZ':'getX'](i)>.99)pts.push({x:p[axis==='x'?'getX':'getZ'](i)*wall.root.scale[axis],y:p.getY(i)*wall.root.scale.y,u:uv.getX(i),v:uv.getY(i)});
 const range=k=>Math.max(...pts.map(v=>v[k]))-Math.min(...pts.map(v=>v[k]));
 near(range('u')/range('x'),1/2.32);near(range('v')/range('y'),1);
}
for(const id of ['wall-5','wall-6','wall-7']){
 checkBrickMetres(s.get(id));
 const copy=s.add(id,new THREE.Vector3(40,.15,0));checkBrickMetres(copy);
 s.lengthPreview(copy.id,8);s.resizeWallPreview(copy.id,'top',1,{position:copy.root.position.clone(),scale:copy.root.scale.clone()});checkBrickMetres(copy);
 const saved=s.serialize();s.loadSaved(saved);checkBrickMetres(s.get(copy.id));s.load(initial);
}
for(const source of ['wall-1','wall-2','wall-3']){
  const wall=s.add(source,new THREE.Vector3(40,.15,0));s.lengthPreview(wall.id,4);a.sync();const panel=wall.root.getObjectByName('WainscotPanel'),before=size(panel),oldCount=wall.root.getObjectByName('WallWainscot').children.filter(o=>o.name==='WainscotPanel').length;
  s.resizeWallPreview(wall.id,'top',1,{position:wall.root.position.clone(),scale:wall.root.scale.clone()});near(size(wall.root.getObjectByName('WainscotPanel')).y,before.y);
  s.lengthPreview(wall.id,8);const next=wall.root.getObjectByName('WainscotPanel');near(size(next).x,before.x);near(size(next).z,before.z);assert.ok(wall.root.getObjectByName('WallWainscot').children.filter(o=>o.name==='WainscotPanel').length>oldCount);
  const save=s.serialize();s.loadSaved(save);assert.deepEqual(s.serialize(),save);near(size(s.get(wall.id).root.getObjectByName('WainscotPanel')).y,before.y);s.load(initial);
}
const brick=s.add('wall-5',new THREE.Vector3(40,.15,0));assert.equal(brick.root.children.length,2,'brick courses use a texture, not separate meshes');assert.ok(brick.paint[0].map);
function texelDensity(r){const mesh=r.root.children.find(o=>o.material.map),g=mesh.geometry,uv=g.attributes.uv,p=g.attributes.position,n=g.attributes.normal;const pts=[];for(let i=0;i<p.count;i++)if(n.getZ(i)>.99)pts.push({x:p.getX(i)*r.root.scale.x,y:p.getY(i)*r.root.scale.y,u:uv.getX(i),v:uv.getY(i)});const range=k=>Math.max(...pts.map(p=>p[k]))-Math.min(...pts.map(p=>p[k]));return[range('u')/range('x'),range('v')/range('y')]}
const density=texelDensity(brick);s.lengthPreview(brick.id,8);s.resizeWallPreview(brick.id,'top',1,{position:brick.root.position.clone(),scale:brick.root.scale.clone()});texelDensity(brick).forEach((v,i)=>near(v,density[i]));s.load(initial);
const family=s.catalog().filter(r=>r.catalogId==='wall-5');assert.equal(family.length,1,'one brick-wall library entry');
texelDensity(family[0]).forEach((v,i)=>near(v,density[i]));
const previewUV=Array.from(family[0].root.children.find(o=>o.material.map).geometry.attributes.uv.array);
for(const id of ['wall-5','wall-6','wall-7'])s.remove(id);
for(const id of ['wall-5','wall-6','wall-7']){
 s.restore(id);s.lengthPreview(id,2);assert.equal(s.catalog().filter(r=>r.catalogId==='wall-5').length,1);
 assert.deepEqual(Array.from(family[0].root.children.find(o=>o.material.map).geometry.attributes.uv.array),previewUV,'restoring or resizing walls does not change library UVs');
}
s.load(initial);
for(const source of ['wall-1','wall-2']){
 const wall=s.add(source,new THREE.Vector3(40,.15,0));
 const resize=h=>s.resizeWallPreview(wall.id,'top',h-size(wall.root).y,{position:wall.root.position.clone(),scale:wall.root.scale.clone()});
 resize(3);a.sync();
 const details=()=>wall.root.getObjectByName('WallWainscot'),bands=()=>details().children.filter(o=>o.name==='WallPierBand');
 const before=size(bands()[0]),count=bands().length;
 s.lengthPreview(wall.id,8);near(size(bands()[0]).x,before.x);near(size(bands()[0]).z,before.z);
 resize(5);assert.ok(bands().length>count);near(size(bands()[0]).y,.08);
 const backing=new THREE.Box3().setFromObject(wall.root.getObjectByName('WainscotBacking'));
 const body=wall.collisionBounds.clone().applyMatrix4(wall.root.matrixWorld);near(backing.min.z-body.max.z,.01);
 const pier=wall.root.getObjectByName('WallPierBody'),band=bands()[0];
 near(pier.getWorldPosition(new THREE.Vector3()).z-body.max.z,.035);
 near(band.getWorldPosition(new THREE.Vector3()).z-body.max.z,.105);
 near(pier.getWorldPosition(new THREE.Vector3()).x,wall.root.position.x+wall.wallPiers[0]*wall.root.scale.x);
 const crown=new THREE.Box3().setFromObject(wall.root.getObjectByName('WainscotCrown'));near(crown.max.y-backing.max.y,.02);
 const snapshot=s.serialize();s.loadSaved(snapshot);assert.deepEqual(s.serialize(),snapshot);s.load(initial);
}
const roomId=b.addRoom({x:24,z:0});
for(const [x,z]of [[21.2,0],[26.8,0],[24,-2.8],[24,2.8]]){
 const r=s.add('wall-1',new THREE.Vector3(40,.15,10));assert.ok(s.movePreview(r.id,x,z,1.02));assert.ok(a.validWall(r));const inward=new THREE.Vector3(24,0,0).sub(r.root.position);inward.y=0;assert.ok(a.normal(r).dot(inward)>0,'wall interior points into room');s.remove(r.id);
}
const free=b.addFreeWall({x:42,z:0});assert.ok(free);assert.deepEqual(b.wall(free).rooms,[]);const crown=b.getWall(free).root.getObjectByName('WhiteWallCrown');near(size(crown).x,b.wall(free).width+.04);
assert.ok(b.addDoor(free,0));assert.ok(b.addStackedWall(free));assert.ok(b.addUpper({x:52,z:0}));assert.ok(b.addPaving({x:44,z:6}));
const before=s.serialize();b.removeFoundation(roomId);assert.ok(b.wall(free),'removing unrelated foundation preserves free walls');s.loadSaved(before);assert.deepEqual(s.serialize(),before);
// Register the same loose component templates used by the live library.
globalThis.window.addEventListener=()=>{};const create=document.createElement;document.createElement=()=>({style:{},setAttribute(){},addEventListener(){}});
const oldAppend=document.body.append;document.body.append=()=>{};
createBuildingControls({...app,system:s,toast(){}});document.createElement=create;document.body.append=oldAppend;
for(const tool of ['flat','gable','door','chimney']){const r=s.add('loose-'+tool,new THREE.Vector3(55,.14,10));assert.ok(r);assert.equal(r.kind,'furniture')}
const art=s.add('wall-art-3',new THREE.Vector3(45,.14,10));assert.ok(art.detached);assert.equal(art.mount,null);const final=s.serialize();s.loadSaved(final);assert.deepEqual(s.serialize(),final);assert.ok(s.get(art.id).detached);
console.log('PASS: fixed-size wainscot panels, repeated brick texture, crown separation, four-edge snapping, free walls/floors/roofs/doors/chimneys/decor, persistence and deletion isolation');
