import assert from 'node:assert/strict';
import {LEVELS,evaluateLevel} from './levels.js';
const level=LEVELS[1],lookup=id=>({kind:'furniture',category:id});
const current={items:[],building:{rooms:[{id:'r',level:1,x:0,z:0,width:10,depth:10}],walls:[1,2,3].map(id=>({id,rooms:['r']}))}};
const check=()=>evaluateLevel(level,{items:[]},current,lookup);
assert.deepEqual(check(),[true,false,false]);
for(const [cat,n]of Object.entries(level.counts))for(let i=0;i<n;i++)current.items.push({id:cat+i,sourceId:cat,visible:true,position:[i,1.03,0]});
assert.deepEqual(check(),[true,true,true]);
for(const category of Object.keys(level.counts)){
 const item=current.items.find(i=>i.sourceId===category);item.visible=false;
 assert.equal(check()[['seating','tables'].includes(category)?1:2],false,category+' minimum enforced');item.visible=true;
 item.position[0]=20;assert.equal(check()[['seating','tables'].includes(category)?1:2],false,'outside '+category+' excluded');item.position[0]=0;
}
current.building.rooms[0].width=11;assert.deepEqual(check(),[false,false,false]);
current.building.rooms[0].width=10;current.building.walls.pop();assert.equal(check()[0],false);
assert.equal(level.freeResize,false);assert.equal(level.lockedFoundation.width,10);
console.log('PASS level 2: 10×10 target, 3 walls, all five furnishing quotas, missing/outdoor items excluded');
