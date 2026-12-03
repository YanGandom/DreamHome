import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from './vendor/three.module.js';
import {createRenderPerformance} from './render-performance.js';
import {createOceanReflection} from './ocean-reflection.js';
import {createOceanMaterial} from './ocean-material.js';
import {getCausticTexture} from './ocean-caustics.js';
import {THUMBNAILS} from './thumbnail-manifest.js';
import {createModelThumbnails,thumbnailKey} from './model-thumbnails.js';
globalThis.devicePixelRatio=2;
let listener,ratio=1.7;
const renderer={shadowMap:{},setPixelRatio:v=>ratio=v},system={subscribe(fn){listener=fn;return()=>{listener=null}}};
const scheduler=createRenderPerformance({renderer,system,now:()=>0,mobile:true});
for(let i=0;i<60;i++)scheduler.update(i*1000/60);
assert.ok(scheduler.stats.shadowUpdates<=12,'shadow refresh cap');
const before=scheduler.stats.shadowUpdates;listener('preview');scheduler.update(1001);assert.equal(scheduler.stats.shadowUpdates,before+1,'edits invalidate shadows immediately');
const stable=scheduler.stats.shadowUpdates;for(let i=0;i<60;i++)scheduler.update(1010+i*16,{dynamicShadows:false});assert.equal(scheduler.stats.shadowUpdates,stable,'static shadow map is reused');
for(let t=3000;t<30000;t+=40)scheduler.update(t);assert.equal(ratio,1.3,'sustained slow frames lower resolution to its floor');
for(let t=30000;t<80000;t+=16)scheduler.update(t);assert.equal(ratio,1.7,'sustained recovery restores original resolution');scheduler.dispose();assert.equal(listener,null);
const scene=new THREE.Scene(),water=new THREE.Mesh(),material=createOceanMaterial(28,26),camera=new THREE.PerspectiveCamera();water.position.y=-.88;camera.position.set(12,20,30);scene.add(water);
const helper=new THREE.Group();helper.userData.editorHelper=true;scene.add(helper);
const reflection=createOceanReflection(scene,water,material);let target=null,calls=0;
const r={getRenderTarget:()=>target,setRenderTarget:t=>target=t,clippingPlanes:[],xr:{enabled:false},shadowMap:{autoUpdate:false,needsUpdate:true},clear(){},render(){calls++;assert.equal(helper.visible,false);assert.equal(this.shadowMap.needsUpdate,false)}};
for(let i=0;i<60;i++){camera.position.x+=.1;camera.lookAt(0,0,0);camera.updateMatrixWorld();reflection.render(r,camera,i*1000/60)}
assert.ok(calls<=12,'camera movement cannot bypass reflection budget');assert.equal(helper.visible,true);assert.equal(r.shadowMap.needsUpdate,true,'mirror cannot consume pending main shadows');
r.render=()=>{throw Error('GPU failure')};assert.throws(()=>reflection.render(r,camera,2000));assert.equal(helper.visible,true);assert.equal(water.visible,true);assert.equal(target,null);assert.equal(r.shadowMap.needsUpdate,true);reflection.dispose();
const texture=getCausticTexture();assert.equal(texture,getCausticTexture());assert.equal(texture.image.width,128);assert.ok(new Set(texture.image.data).size>20);
assert.ok(Object.keys(THUMBNAILS).length>=80);for(const path of Object.values(THUMBNAILS)){const bytes=fs.readFileSync(new URL(path,import.meta.url));assert.equal(bytes.subarray(1,4).toString(),'PNG')}
// Default images must not require a GPU render or readback at all.
const key=Object.keys(THUMBNAILS)[0],parts=key.split(':'),record={sourceId:parts[0],color:parts[1]==='original'?null:parts[1],wallMaterial:parts[3],railingWidth:parts[4],root:{rotation:{y:Number(parts[2])},scale:{toArray:()=>parts[5].split(',').map(Number)}}};
const originalDoc=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({})})};
const service=createModelThumbnails({}),image={};assert.equal(thumbnailKey(record),key);service.request(record,image);service.update();assert.equal(image.src,THUMBNAILS[key]);assert.equal(service.stats.renders,0);service.dispose();globalThis.document=originalDoc;
console.log('PASS shadow/reflection budgets and invalidation, resolution adaptation/recovery, state restoration, caustic reuse and 84 packaged zero-render previews');
