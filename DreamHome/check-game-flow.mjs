import './check-geometry.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from './vendor/three.module.js';
import {startGame,MODE_KEYS} from './game-flow.js';
import {createLevelConfig,LEVEL_CONFIG_KEY} from './level-config.js';
import {customLayout,levelTasks,layoutCount,limitLayout} from './game-rules.js';
const app=window.__winterScene,s=app.furnitureSystem,b=s.construction,initial=s.serialize(),cases=[];
const test=async(name,fn)=>{s.load(initial);await fn();cases.push(name)};
await test('five lighthouse paintings share one library entry and equal geometry while the portrait stays separate',()=>{
  const models=['wall-art-2','wall-art-3','wall-art-4','wall-art-5','wall-art-6'].map(id=>s.get(id));assert.equal(s.catalog().filter(r=>r.catalogId==='wall-art-2').length,1);for(const m of models){assert.equal(m.catalogId,'wall-art-2');const size=m.localBounds.getSize(new THREE.Vector3()),base=models[0].localBounds.getSize(new THREE.Vector3());assert.ok(Math.abs(size.y-base.y)<1e-5);assert.ok(Math.abs(Math.max(size.x,size.z)-Math.max(base.x,base.z))<1e-5)}assert.notEqual(s.get('wall-art-1').catalogId,'wall-art-2');
});
await test('custom mode has one 6m foundation, its compact underlying ground and no visible original models',()=>{
  s.load(customLayout(initial));assert.equal(s.all().filter(r=>r.root.visible).length,0);assert.equal(b.all().length,1);assert.equal(b.all()[0].width,6);assert.equal(b.state.pavings.length,0);assert.equal(b.state.walls.length,0);assert.equal(s.objectCount(),1);assert.equal(b.ground.root.children.at(-1).geometry.userData.area,64);
  app.scene.updateMatrixWorld(true);assert.equal(s.placement.supportAt(8,0,100,'__test__').object.userData.islandLand,true);assert.ok(s.placement.supportAt(0,0,100,'__test__').object);const saved=s.serialize();s.loadSaved(saved);assert.deepEqual(s.serialize(),saved);s.load(initial);assert.equal(b.ground.root.children.at(-1).geometry.userData.area,18.5*15.4);
});
await test('tasks require a changed tile style, a new rotated sofa and a removed original window; undo reverses progress',()=>{
  assert.deepEqual(levelTasks(initial,s.serialize()),[false,false,false]);const woodCheck=structuredClone(initial);woodCheck.building.rooms[0].floorStyle=initial.building.rooms[0].floorStyle==='wood-herringbone'?'wood-planks':'wood-herringbone';assert.equal(levelTasks(initial,woodCheck)[0],true,'changed wood flooring qualifies');const floor=b.all()[0].id;b.setStyle(floor,'tile-floral');const sofa=s.add('salon-sofa');assert.deepEqual(levelTasks(initial,s.serialize()),[true,false,false]);s.move(sofa.id,24,0,.14);s.rotate(sofa.id,30);s.remove('window-salon-a');assert.deepEqual(levelTasks(initial,s.serialize()),[true,true,true]);s.undo();assert.deepEqual(levelTasks(initial,s.serialize()),[true,true,false]);s.redo();assert.deepEqual(levelTasks(initial,s.serialize()),[true,true,true]);
});
await test('one shared 200-object budget blocks furniture, stored restores, construction and additional spray cells',()=>{
  const saved=customLayout(initial),sample=saved.items.find(i=>i.sourceId==='salon-chair-a');for(let i=0;i<199;i++)saved.items.push({...structuredClone(sample),id:'budget-'+i,position:[20+i*.01,.14,20],visible:true});s.load(saved);assert.equal(s.objectCount(),200);assert.equal(s.add('salon-sofa'),null);assert.equal(s.restore('salon-sofa'),false);assert.equal(b.addRoom({x:24,z:0}),false);assert.equal(b.addGround({x:24,z:0}),false);assert.equal(b.addWall(b.all()[0].id,'back'),false);assert.equal(b.setRoof(b.all()[0].id,'flat'),false);assert.equal(s.scatter.paint('snow',new THREE.Vector3(3.5,.14,0),1),false);
  s.remove('budget-0');assert.equal(s.objectCount(),199);s.restore('salon-sofa');assert.equal(s.objectCount(),200);s.remove('budget-1');assert.ok(b.setRoof(b.all()[0].id,'flat'));assert.equal(s.objectCount(),200);assert.ok(b.setRoof(b.all()[0].id,'gable'));assert.equal(s.objectCount(),200);
  saved.items.push({...structuredClone(sample),id:'budget-overflow',visible:true});assert.ok(layoutCount(limitLayout(saved))<=200);s.loadSaved(saved);assert.ok(s.objectCount()<=200);
});

class Element{append(...v){this.children.push(...v)}replaceChildren(...v){this.children=v}constructor(){this.children=[];this.style={};this.hidden=false;this.disabled=false;this.inert=false;this.dataset={};this.attributes={};this.textContent='';this.events={};const set=new Set();this.classList={add:(...v)=>v.forEach(x=>set.add(x)),remove:(...v)=>v.forEach(x=>set.delete(x)),contains:v=>set.has(v),toggle:(v,on)=>{if(on)set.add(v);else set.delete(v)}}}setAttribute(k,v){this.attributes[k]=String(v)}addEventListener(k,fn){(this.events[k]??=[]).push(fn)}click(){let result;if(!this.disabled)for(const fn of this.events.click||[])result=fn();return result}focus(){this.focused=true}}
await test('entry, modes, animated camera, task panel and independent saved layouts form a complete flow',async()=>{
  const ids=[...fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]),nodes=new Map(ids.map(id=>[id,new Element()])),doc={createElement:()=>new Element(),body:new Element(),getElementById:id=>{assert.ok(nodes.has(id),id);return nodes.get(id)},events:{},addEventListener(type,fn){(this.events[type]??=[]).push(fn)}};
  for(const match of fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g))if(nodes.has(match[1]))nodes.get(match[1]).hidden=/\bhidden(?:\s|>)/.test(match[0]);
  let time=0,frames=[],editing=true,storageKey='winter-grand-layout-v1';const store=new Map(),storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k),key:i=>[...store.keys()][i],get length(){return store.size}};
  const previews=[];
  const editor={previewThumbnail:(record,image)=>previews.push({record,image}),dragging:false,close(){},builder:{close(){},catalog:['room','upper','ground','paving','garden','wall','door','flat','gable','chimney'].map(tool=>({id:'tool-'+tool,name:tool,tool}))},setEditing:v=>editing=v,setStorageKey:k=>storageKey=k,setCategory(){},setLibraryCollapsed(){}};
  const flow=startGame({...app,editor},{doc,storage,requestFrame:fn=>frames.push(fn),now:()=>time,reducedMotion:false});
  if(flow.levelConfig.get(1).initialLayout)assert.deepEqual(s.serialize(),flow.levelConfig.get(1).initialLayout,'entry preview uses the exported level-one scene');
  const finish=async promise=>{let completed=false,result;Promise.resolve(promise).then(v=>{result=v;completed=true});for(let i=0;i<80&&!completed;i++){time+=100;const pending=frames;frames=[];pending.forEach(fn=>fn(time));await Promise.resolve();await Promise.resolve()}assert.ok(completed,'animation completes');return result};
  assert.equal(flow.state,'intro');assert.equal(editing,false);assert.equal(app.controls.enabled,false);const defaultDirection=new THREE.Vector3(18,18,24).sub(new THREE.Vector3(0,2.3,1)).normalize(),entryOffset=app.camera.position.clone().sub(app.controls.target);assert.ok(entryOffset.clone().normalize().distanceTo(defaultDirection)<1e-6);assert.ok(Math.abs(entryOffset.length()-app.controls.maxDistance)<1e-6);assert.equal(flow.orbiting,true);const startPosition=app.camera.position.clone();for(let i=0;i<12;i++){time+=50;const pending=frames;frames=[];pending.forEach(fn=>fn(time))}assert.ok(app.camera.position.distanceTo(startPosition)>.5);assert.ok(Math.abs(app.camera.position.y-startPosition.y)<1e-6);assert.ok(Math.abs(app.camera.position.distanceTo(app.controls.target)-app.controls.maxDistance)<1e-6);const center=new THREE.Vector3(0,2.3,1).project(app.camera);assert.ok(Math.abs(center.x)<.001&&Math.abs(center.y)<.001);nodes.get('dream-start').click();assert.equal(flow.state,'modes');assert.equal(nodes.get('mode-panel').hidden,false);
  const level=flow.choose('level');assert.equal(flow.busy,true);assert.equal(await flow.choose('custom'),false);await finish(level);assert.equal(flow.state,'playing');assert.equal(flow.orbiting,false);const settled=app.camera.position.clone();time+=100;const staleFrames=frames;frames=[];staleFrames.forEach(fn=>fn(time));assert.ok(app.camera.position.distanceTo(settled)<1e-6);assert.equal(flow.mode,'level');assert.equal(storageKey,MODE_KEYS.level+(flow.levelConfig.get(1).sceneConfigured?'-'+flow.levelConfig.get(1).revision:''));assert.equal(editing,true);assert.ok(app.camera.position.distanceTo(new THREE.Vector3(18,18,24))<1e-6);assert.equal(nodes.get('task-toggle').hidden,false);nodes.get('task-toggle').click();assert.equal(nodes.get('task-panel').hidden,false);nodes.get('task-close').click();assert.equal(nodes.get('task-panel').hidden,true);
  nodes.get('task-toggle').click();
  const press=path=>doc.events.pointerdown.forEach(fn=>fn({target:path[0],composedPath:()=>path}));
  press([nodes.get('task-floor'),nodes.get('task-panel')]);assert.equal(nodes.get('task-panel').hidden,false,'inside task panel remains open');
  press([nodes.get('task-toggle')]);assert.equal(nodes.get('task-panel').hidden,false,'toggle is excluded from outside dismissal');
  press([nodes.get('scene')]);assert.equal(nodes.get('task-panel').hidden,true,'outside scene press dismisses task panel');assert.equal(nodes.get('task-toggle').attributes['aria-expanded'],'false');
  b.setStyle(b.all()[0].id,s.floorSystem.styles.find(style=>style.id.startsWith('tile-')&&style.id!==b.all()[0].floorStyle&&s.progression.finishAllowed(style.id)).id);s.transaction(()=>{});flow.tasks();assert.equal(nodes.get('task-count').textContent,'1/3');assert.equal(nodes.get('task-tip').hidden,false);assert.equal(nodes.get('task-tip-text').textContent,flow.levelConfig.get(1).labels[0]);const levelSaved=s.serialize();await finish(flow.home());assert.equal(flow.orbiting,true);assert.ok(app.camera.position.clone().sub(app.controls.target).normalize().distanceTo(defaultDirection)<.01);const custom=flow.choose('custom');time+=350;const midway=frames;frames=[];midway.forEach(fn=>fn(time));assert.ok(app.camera.position.x>10,'scene pans horizontally');await finish(custom);assert.equal(flow.mode,'custom');assert.equal(storageKey,MODE_KEYS.custom);assert.equal(nodes.get('task-toggle').hidden,true);assert.equal(s.objectCount(),1);assert.equal(b.state.customGround,true);assert.equal(s.canUndo,false);
  b.updateRoom(b.all()[0].id,{width:8});const customSaved=s.serialize();await finish(flow.home());await finish(flow.choose('level'));assert.deepEqual(s.serialize(),levelSaved);assert.equal(s.canUndo,false);await finish(flow.home());await finish(flow.choose('custom'));assert.deepEqual(s.serialize(),customSaved);assert.ok(store.has(MODE_KEYS.level+(flow.levelConfig.get(1).sceneConfigured?'-'+flow.levelConfig.get(1).revision:''))&&store.has(MODE_KEYS.custom));
  await finish(flow.home());nodes.get('mode-level').click();assert.equal(nodes.get('level-picker').hidden,true);assert.equal(nodes.get('level-brief').hidden,false);assert.ok(nodes.get('level-brief-title').textContent.includes('第 1 关'));assert.equal(nodes.get('level-brief-tasks').children.length,3);assert.equal(nodes.get('level-brief-rewards').children.length,2);nodes.get('level-brief-close').click();assert.equal(nodes.get('level-brief').hidden,true);
  assert.equal(await flow.choose('level',2),false);await finish(flow.choose('level',1));
  const newSofa=s.add('salon-sofa',new THREE.Vector3(24,.14,0));s.rotate(newSofa.id,30);s.remove('window-salon-a');assert.equal(nodes.get('task-count').textContent,'3/3');assert.deepEqual(flow.progression.state.completed,[1]);assert.equal(flow.progression.state.counts.levels,1);assert.ok(flow.progression.rewards[0].every(r=>flow.progression.allowed(r.id)));
  assert.equal(nodes.get('task-panel').hidden,false,'completion automatically opens tasks');
  assert.equal(nodes.get('level-confetti').children.length,48,'one bounded confetti burst');
  flow.tasks();assert.equal(nodes.get('level-confetti').children.length,48,'no duplicate celebration on reevaluation');
  time+=400;{const pending=frames;frames=[];pending.forEach(fn=>fn(time))}
  const ribbons=nodes.get('level-confetti').children,transforms=ribbons.map(p=>p.style.transform);
  assert.equal(new Set(transforms).size,48,'each ribbon has an independent flight and tumble');
  assert.ok(transforms.every(t=>t.includes('translate3d')&&!t.includes('NaN')));
  time+=100;{const pending=frames;frames=[];pending.forEach(fn=>fn(time))}
  assert.ok(ribbons.every((p,i)=>p.style.transform!==transforms[i]),'flight advances with the animation clock');

  assert.equal(nodes.get('task-tip').hidden,false);
  assert.equal(nodes.get('task-tip-text').textContent,flow.levelConfig.get(1).labels[1]);
  for(let i=0;i<30;i++){time+=100;const pending=frames;frames=[];pending.forEach(fn=>fn(time))}
  assert.equal(nodes.get('task-tip-text').textContent,flow.levelConfig.get(1).labels[2],'completed tasks display in order');
  for(let i=0;i<30;i++){time+=100;const pending=frames;frames=[];pending.forEach(fn=>fn(time))}
  assert.equal(nodes.get('task-tip').hidden,true,'tips expire without blocking play');flow.tasks();assert.equal(nodes.get('task-tip').hidden,true,'reevaluation does not repeat tips');
  nodes.get('next-level').click();assert.equal(nodes.get('task-panel').hidden,true);
  assert.equal(nodes.get('level-complete').hidden,false);assert.equal(nodes.get('completion-rewards').children.length,2);
  assert.equal(nodes.get('completion-next').hidden,false);assert.equal(app.controls.enabled,false);
  const rotations=flow.progression.state.counts.rotations;s.undo();s.redo();assert.equal(flow.progression.state.counts.rotations,rotations);assert.equal(flow.progression.state.counts.levels,1);assert.equal(nodes.get('task-tip').hidden,true,'undo/redo does not spam completed task notices');
  await finish(nodes.get('completion-next').click());assert.equal(nodes.get('level-complete').hidden,true);assert.equal(nodes.get('level-confetti').children.length,0);assert.equal(flow.levelId,2);assert.equal(b.all()[0].width,10);assert.equal(storageKey,'dreamhome-level-2-v1-room10-fixed-v3');assert.equal(nodes.get('task-title').textContent,'第 2 关 · 第一间小屋');assert.equal(b.updateRoom(b.all()[0].id,{width:12,depth:12}),false,'level 2 foundation dimensions locked');assert.equal(b.updateRoom(b.all()[0].id,{x:2,z:2}),false,'level 2 foundation position locked');assert.equal(b.updateRoom(b.all()[0].id,{width:10,depth:10}),true);assert.equal(b.updateRoom(b.all()[0].id,{width:21}),false,'global 20m limit remains');
  const level2=s.serialize();await finish(flow.home());await finish(flow.choose('custom'));assert.equal(s.levelRule,null);assert.deepEqual(s.serialize(),customSaved);await finish(flow.home());await finish(flow.choose('level',2));assert.deepEqual(s.serialize(),level2);
  nodes.get('achievement-toggle').click();assert.equal(nodes.get('achievement-panel').hidden,false);assert.equal(nodes.get('achievement-list').children.length,12);nodes.get('achievement-close').click();assert.equal(nodes.get('achievement-panel').hidden,true);
  assert.ok(previews.length>=2);assert.ok(previews[0].record.root);assert.equal(nodes.get('level-brief-rewards').children[0].children.length,2);
  const currentLevelStart=s.serialize();currentLevelStart.building.rooms[0].width=10;currentLevelStart.building.rooms[0].depth=10;
  s.remove(s.all().find(r=>r.root.visible)?.id);const beforeReset=s.serialize();
  nodes.get('edit-mode').click();assert.equal(nodes.get('reset-confirm').hidden,false);assert.deepEqual(s.serialize(),beforeReset);
  nodes.get('reset-no').click();assert.equal(nodes.get('reset-confirm').hidden,true);assert.deepEqual(s.serialize(),beforeReset);
  const beforeResetProgress=JSON.stringify(flow.progression.state);
  nodes.get('edit-mode').click();nodes.get('reset-yes').click();assert.equal(nodes.get('reset-confirm').hidden,true);assert.deepEqual(s.serialize(),currentLevelStart);assert.equal(JSON.stringify(flow.progression.state),beforeResetProgress);assert.equal(s.canUndo,false);
  await finish(flow.home());assert.equal(flow.state,'intro');assert.equal(nodes.get('dream-start').hidden,false);assert.equal(nodes.get('mode-panel').hidden,true);
  await finish(flow.choose('custom'));b.updateRoom(b.all()[0].id,{width:10});const customProgress=JSON.stringify(flow.progression.state);nodes.get('edit-mode').click();nodes.get('reset-yes').click();assert.equal(s.objectCount(),1);assert.equal(b.all()[0].width,6);assert.equal(JSON.stringify(flow.progression.state),customProgress);assert.deepEqual(JSON.parse(store.get(MODE_KEYS.custom)),s.serialize());
  await finish(flow.home());await finish(flow.choose('level',2));
  const draft=flow.levelConfig.draft(2);draft.preset='empty';draft.width=9;draft.tasks=[{type:'structure',target:1},{type:'place',target:3},{type:'yellow',target:1}];flow.levelConfig.set(2,draft);await finish(flow.home());await finish(flow.choose('level',2));assert.equal(b.all().length,0);assert.ok(storageKey.endsWith(flow.levelConfig.get(2).revision));assert.equal(s.levelRule.width,9);
  assert.equal(flow.reset(),true);assert.equal(b.all().length,0);assert.equal(s.levelRule.width,9);

  assert.equal(await flow.editScene(2),false,'scene editor requires its own code');
  flow.progression.redeem('AsiScene');const countsBefore=structuredClone(flow.progression.state.counts),completedBefore=[...flow.progression.state.completed];
  const playerKey=storageKey,playerSave=store.get(storageKey);await finish(flow.editScene(2));assert.equal(flow.sceneEditing,true);assert.equal(storageKey,'dreamhome-scene-draft-v1');assert.equal(s.levelRule,null);assert.ok(flow.progression.locked.every(r=>flow.progression.allowed(r.id)));
  const designedSofa=s.add('salon-sofa',new THREE.Vector3(24,.14,0));s.rotate(designedSofa.id,60);assert.deepEqual(flow.progression.state.counts,countsBefore);assert.deepEqual(flow.progression.state.completed,completedBefore);
  assert.equal(flow.saveScene(),true);const sceneSaved=s.serialize(),sceneRevision=flow.levelConfig.get(2).revision;assert.deepEqual(createLevelConfig(storage).get(2).initialLayout,sceneSaved);
  s.add('salon-chair-a',new THREE.Vector3(24,.14,2));await finish(flow.home());assert.equal(flow.sceneEditing,false);assert.equal(flow.mode,null);assert.equal(store.get('dreamhome-level-2-v1-'+flow.levelConfig.get(2).revision),undefined);
  assert.equal(store.get(playerKey),playerSave,'authoring must leave the previous player save intact');
  await finish(flow.choose('level',2));assert.deepEqual(s.serialize(),sceneSaved,'unsaved scene edits must not overwrite the level');assert.ok(storageKey.endsWith(sceneRevision));s.add('salon-chair-a');flow.reset();assert.deepEqual(s.serialize(),sceneSaved);
  await finish(flow.editScene(21));assert.equal(flow.levelId,21);assert.equal(flow.sceneEditing,true);assert.equal(flow.progression.levelAvailable(21),false);assert.equal(flow.progression.complete(21),false);await finish(flow.home());assert.ok(flow.progression.locked.some(r=>!flow.progression.allowed(r.id)));
  flow.progression.redeem('Asi');await finish(flow.choose('level',21));flow.progression.complete(21);flow.tasks();
  nodes.get('next-level').click();assert.equal(nodes.get('completion-next').hidden,true,'last level has no invalid next destination');assert.equal(nodes.get('completion-last').hidden,false);
  await finish(nodes.get('completion-home').click());assert.equal(flow.state,'intro');assert.equal(nodes.get('level-complete').hidden,true);
  const customBefore=store.get(MODE_KEYS.custom),configBefore=store.get(LEVEL_CONFIG_KEY);store.set('dreamhome-level-8-v1-obsolete','old save');store.set('unrelated-setting','keep');flow.progression.redeem('Asi');await finish(flow.resetAll());
  assert.equal(flow.state,'intro');assert.equal(flow.mode,null);assert.deepEqual(flow.progression.state.completed,[]);assert.deepEqual(flow.progression.state.counts,{});assert.equal(flow.progression.state.unlockAll,false);assert.equal(flow.progression.levelAvailable(2),false);assert.equal(flow.progression.state.sceneUnlocked,true);
  assert.equal(store.get(MODE_KEYS.custom),customBefore);assert.equal(store.get(LEVEL_CONFIG_KEY),configBefore);assert.equal(store.get('unrelated-setting'),'keep');assert.equal([...store.keys()].some(k=>/^dreamhome-level-\d+-v1/.test(k)),false);
  await finish(flow.choose('level',1));assert.deepEqual(s.serialize(),flow.levelConfig.get(1).initialLayout||s.initialLayout());assert.equal(nodes.get('task-count').textContent,'0/3');assert.equal(s.canUndo,false);
  const railIds=['camera-view-toggle','task-toggle','achievement-toggle'];
  assert.equal(doc.body.classList.contains('tool-rail-ready'),true);
  assert.equal(railIds.filter(id=>!nodes.get(id).hidden).length,3,'level mode shows all three tools together');
  const changing=flow.choose('custom');assert.equal(doc.body.classList.contains('tool-rail-ready'),false,'rail waits for the camera transition');
  await finish(changing);assert.equal(doc.body.classList.contains('tool-rail-ready'),true);
  assert.deepEqual(railIds.filter(id=>!nodes.get(id).hidden),['camera-view-toggle','achievement-toggle']);
  await finish(flow.home());assert.equal(doc.body.classList.contains('tool-rail-ready'),false);
  await finish(flow.choose('level',1));assert.equal(doc.body.classList.contains('tool-rail-ready'),true);assert.equal(nodes.get('task-toggle').hidden,false);

});
s.load(initial);console.log(JSON.stringify({passed:cases.length,cases,scope:'CPU geometry, actual state systems, simulated DOM and animation clock; no WebGL'},null,2));

const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8'),sceneSource=fs.readFileSync(new URL('./scene.js',import.meta.url),'utf8');
assert.ok(!sceneSource.includes("querySelector('#loading').classList.add('done')"));
assert.ok(html.indexOf('startGame(window.__winterScene)')<html.indexOf('await app.renderer.compileAsync'));
assert.ok(html.indexOf('app.renderer.render(app.scene,app.camera)')<html.indexOf("loading.classList.add('done')"));
console.log('PASS: entry loading stays covered through layout, camera and first render; completion UI, rewards, next level and final level');
