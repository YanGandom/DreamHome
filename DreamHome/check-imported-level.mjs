import './check-geometry.mjs';
import assert from 'node:assert/strict';
import presets from './level-presets.js';
import {createLevelConfig} from './level-config.js';
import {layoutCount} from './game-rules.js';
const system=window.__winterScene.furnitureSystem;
const config=createLevelConfig({getItem:()=>null}),level=config.get(1);
assert.ok(level.sceneConfigured);assert.deepEqual(level.initialLayout,presets.scenes['1']);assert.ok(layoutCount(level.initialLayout)<=200);
for(const item of level.initialLayout.items)assert.ok(system.templates.has(item.sourceId),'missing component '+item.sourceId);
assert.equal(system.loadSaved(level.initialLayout),true);
for(const item of level.initialLayout.items){const record=system.get(item.id);assert.ok(record,item.id);assert.equal(record.root.visible,item.visible);assert.ok(record.root.position.distanceTo({x:item.position[0],y:item.position[1],z:item.position[2]})<.03,'placement changed '+item.id)}
const saved=system.serialize();assert.equal(system.loadSaved(saved),true);assert.deepEqual(system.serialize(),saved);
assert.ok(level.initialLayout.items.some(i=>i.visible&&i.sourceId.startsWith('window-')),'first level retains a window for its deletion task');
console.log(JSON.stringify({level:1,revision:level.revision,visibleItems:level.initialLayout.items.filter(i=>i.visible).length,totalObjects:layoutCount(level.initialLayout),sceneConfigured:true,loadAndRoundTrip:'passed'}));
