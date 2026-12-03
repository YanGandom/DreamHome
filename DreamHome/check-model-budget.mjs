import './check-geometry.mjs';
import assert from 'node:assert/strict';
const system=window.__winterScene.furnitureSystem;
const triangles=r=>{let n=0;r.root.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3});return n};
assert.ok(triangles(system.get('shell-rug'))<6000,'rug retains tufts within mobile geometry budget');
assert.ok(triangles(system.get('plant-salon'))<4500,'plant retains flowers within mobile geometry budget');
assert.ok(triangles(system.get('stair-left'))<15000,'curved staircase geometry budget');
assert.ok(system.all().reduce((n,r)=>n+triangles(r),0)<180000,'default editable furniture geometry budget');
for(const record of system.all())record.root.traverse(o=>{
 if(!o.isMesh)return;
 const {position,normal,uv}=o.geometry.attributes;
 assert.ok(normal&&uv,'lighting and UV attributes survive simplification');
 assert.equal(normal.count,position.count);assert.equal(uv.count,position.count);
 for(const n of normal.array)assert.ok(Number.isFinite(n));
});
console.log('PASS simplified model budgets, finite normals and complete UVs');
