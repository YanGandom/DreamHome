import {installOceanLighting} from './ocean-lighting.js';
import {makeMarineModels,animateRayWing} from './marine-models.js';
import {createReef,WATER_LEVEL} from './marine-habitat.js';
import {createMarineBehavior} from './marine-behavior.js';
import {createSeaTurtle} from './sea-turtle.js';
import {coastFactor,createOceanMaterial} from './ocean-material.js';
import * as THREE from './vendor/three.module.js';
import {drawBottleMessage} from './bottle-messages.js';

export const ISLAND_KEY='dreamhome-island-v1';
export function createIsland({scene,world,camera,canvas,controls,system,blocked=()=>false,doc=globalThis.document,eventTarget=globalThis.window,storage,random=Math.random}){
  if(!storage)try{storage=globalThis.localStorage}catch{}
  const defaults={width:28,depth:26,color:'#e6ce94'},palette=['#e6ce94','#a6bf7e','#84b59a'];
  let saved;try{saved=JSON.parse(storage?.getItem(ISLAND_KEY))}catch{}
  let config={...defaults,...saved};if(!Number.isFinite(config.width)||!Number.isFinite(config.depth))config={...defaults};
  config.width=THREE.MathUtils.clamp(config.width,24,52);config.depth=THREE.MathUtils.clamp(config.depth,22,52);if(!palette.includes(config.color))config.color=defaults.color;
  const root=new THREE.Group();root.name='IslandOcean';scene.add(root);
  const land=new THREE.Group();land.name='EditableIsland';world.add(land);
  const materials=[],geometries=[],sphere=new THREE.SphereGeometry(1,24,16);geometries.push(sphere);
  const mat=(color,extra={})=>{const m=new THREE.MeshStandardMaterial({color,roughness:.65,...extra});materials.push(m);return m};
  const sand=mat(config.color),beach=mat('#e9d5a6'),submerged=mat('#c3c6a6'),pale=mat('#d9eef0'),orange=mat('#ff903e'),white=mat('#fff6df'),black=mat('#263f50');
  function ell(parent,name,p,s,m){const o=new THREE.Mesh(sphere,m);o.name=name;o.position.set(...p);o.scale.set(...s);parent.add(o);return o}
  const shoreline=(a,w=config.width,d=config.depth)=>new THREE.Vector2(Math.cos(a)*w/2*coastFactor(a),Math.sin(a)*d/2*coastFactor(a));
  function terrainGeometry(inner,outer,y0,y1){const positions=[],n=192;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,p=shoreline(a),q=shoreline(b);const A=[p.x*inner,y0,p.y*inner],B=[q.x*inner,y0,q.y*inner],C=[q.x*outer,y1,q.y*outer],D=[p.x*outer,y1,p.y*outer];positions.push(...A,...B,...C,...A,...C,...D)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();g.computeBoundingSphere();return g}
  function rebuild(){for(const o of land.children)o.geometry.dispose();land.clear();
    for(const [i,o,y0,y1,m]of [[0,1,.13,.13,sand],[1,1.10,.13,-.3,beach],[1.10,1.23,-.3,-1.35,beach],[1.23,1.45,-1.35,-3.2,submerged],[1.45,2.0,-3.2,-7.5,submerged],[2.0,4.0,-7.5,-16,submerged]]){
      const mesh=new THREE.Mesh(terrainGeometry(i,o,y0,y1),m);mesh.material.side=THREE.DoubleSide;mesh.receiveShadow=true;mesh.userData.islandLand=true;mesh.userData.surfaceId='outdoor';land.add(mesh);
    }land.updateMatrixWorld(true);
  }rebuild();
  const waterMaterial=createOceanMaterial(config.width,config.depth);materials.push(waterMaterial);
  const waterGeometry=new THREE.PlaneGeometry(170,170,96,96);waterGeometry.rotateX(-Math.PI/2);geometries.push(waterGeometry);
  const water=new THREE.Mesh(waterGeometry,waterMaterial);water.position.y=WATER_LEVEL;water.name='ShallowOcean';water.userData.oceanWater=true;water.renderOrder=3;root.add(water);
  // No offscreen scene mirror: soft sky light is evaluated in the water shader
  // each frame, so camera movement cannot expose an old reflected image.
  const reflection={stats:{renders:0,skipped:0,enabled:false},render(){},dispose(){}};
  const bed=ell(root,'SandySeaFloor',[0,-17,0],[130,.2,130],mat('#123e61'));
  const reef=createReef({root,materials,geometries,config}),corals=reef.corals;
  const animals=makeMarineModels({root,materials,geometries,ell,mat,black,pale,orange,white}),bottles=[];
  const behavior=createMarineBehavior({animals,corals,getConfig:()=>config,random});
  const turtle=createSeaTurtle({root,ell,mat,geometries,getConfig:()=>config,corals,random});
  const glass=mat('#b2ead9',{transparent:true,opacity:.78,roughness:.15}),cork=mat('#bb8b57'),paper=mat('#fff1c3');
  for(let i=0;i<3;i++){const model=new THREE.Group();model.name='MessageBottle-'+i;model.userData.seaActor={type:'bottle',id:i};root.add(model);model.rotation.z=.95;
    ell(model,'GlassBottle',[0,0,0],[.17,.36,.17],glass);ell(model,'BottleNeck',[0,.36,0],[.08,.14,.08],glass);ell(model,'Cork',[0,.50,0],[.085,.07,.085],cork);ell(model,'Letter',[0,0,0],[.10,.23,.10],paper);bottles.push({model,angle:.5+i*2.0});
  }
  const $=id=>doc?.getElementById?.(id);let time=0,press=null,previousMessage=null,disposed=false;
  function setConfig(patch){const next={...config,...patch};if(!Number.isFinite(next.width)||!Number.isFinite(next.depth)||next.width<24||next.width>52||next.depth<22||next.depth>52||!palette.includes(next.color))return false;
    // Refuse to shrink dry land out from under existing construction or placed furniture.
    const fits=(x,z)=>Math.hypot(x/(next.width/2),z/(next.depth/2))<=coastFactor(Math.atan2(z/(next.depth/2),x/(next.width/2)))*.98;
    const rooms=system.construction?.all()||[];
    if(rooms.some(r=>[-1,1].some(x=>[-1,1].some(z=>!fits(r.x+x*r.width/2,r.z+z*r.depth/2)))))return false;
    if(next.width<config.width||next.depth<config.depth){for(const r of system.all()){if(!r.root.visible)continue;const b=new THREE.Box3().setFromObject(r.root);if(!fits(b.min.x,b.min.z)||!fits(b.max.x,b.max.z))return false}}
    const resized=next.width!==config.width||next.depth!==config.depth;
    config=next;sand.color.set(config.color);waterMaterial.uniforms.islandSize.value.set(config.width/2,config.depth/2);rebuild();
    if(resized){reef.rebuild(config);behavior.resize();turtle.resize()}
    try{storage?.setItem(ISLAND_KEY,JSON.stringify(config))}catch{}return true;
  }
  const lowSphere=new THREE.SphereGeometry(1,12,8);geometries.push(lowSphere);
  const lodMeshes=[];root.traverse(o=>{if(o.isMesh&&o.geometry===sphere&&o.name!=='SandySeaFloor'){o.userData.marineLod={high:sphere,low:lowSphere};lodMeshes.push(o)}else if(o.userData.marineLod)lodMeshes.push(o)});
  const lodPosition=new THREE.Vector3(),lodScale=new THREE.Vector3();let lodTimer=0;
  function updateLod(dt){
   lodTimer-=dt;if(lodTimer>0)return;lodTimer=.25;
   const height=canvas?.clientHeight||canvas?.getBoundingClientRect?.().height||900;
   const pixelsPerUnit=height/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
   for(const animal of animals)animal.nav.far=camera.position.distanceToSquared(animal.model.position)>35*35;
   for(const o of lodMeshes){o.getWorldPosition(lodPosition);o.getWorldScale(lodScale);const pixels=2*Math.max(...lodScale.toArray())*pixelsPerUnit/Math.max(1,camera.position.distanceTo(lodPosition));
    const levels=o.userData.marineLod;if(pixels<38)o.geometry=levels.low;else if(pixels>52)o.geometry=levels.high;
   }
  }
  function update(dt){if(disposed)return;dt=Number.isFinite(dt)?Math.min(.1,Math.max(0,dt)):0;time+=dt;waterMaterial.uniforms.time.value=time;waterMaterial.uniforms.daylight.value=doc?.body?.classList?.contains?.('night')?0:1;
    updateLod(dt);behavior.update(dt);
    turtle.update(dt);
    for(const a of animals){const t=a.nav.animationTime;
      if(a.type==='ray'){a.wings.forEach(w=>animateRayWing(w,t*2.3));a.tail.rotation.y=Math.sin(t*2)*.14}
      else{a.tail.rotation.y=Math.sin(t*12)*.48}
    }
    bottles.forEach((b,i)=>{const p=shoreline(b.angle),lane=1.26+i*.025;b.model.position.set(p.x*lane+Math.sin(time*.037+i*2.1)*.38,-.71+Math.sin(time*(1.15+i*.13)+i)*.055,p.y*lane+Math.sin(time*.029+i)*.31);b.model.rotation.x=Math.sin(time*.8+i)*.12;b.model.rotation.y=Math.sin(time*.12+i)*.15});
  }
  function interact(type,id){if(type==='land'){$('island-panel').hidden=false;$('island-width').value=config.width;$('island-depth').value=config.depth;$('island-color').value=config.color;return true}
    if(type==='turtle')return turtle.interact();
    if(type==='bottle'){const message=drawBottleMessage(previousMessage,random);previousMessage=message.id;$('bottle-category').textContent=message.category;$('bottle-text').textContent=message.text;$('bottle-panel').hidden=false;$('bottle-close').focus?.();return message}
    const animal=animals.filter(a=>a.type===type)[id];if(!animal)return false;behavior.react(animal,camera.position);return true;
  }
  const ray=new THREE.Raycaster();
  function pick(e){const r=canvas.getBoundingClientRect();camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
    for(const hit of ray.intersectObjects(scene.children,true)){const o=hit.object;if(!o.isMesh||o.material?.isShadowMaterial||o===water||o===bed)continue;let actor=null,hidden=false,helper=false;for(let p=o;p;p=p.parent){if(!p.visible)hidden=true;if(p.userData.editorHelper)helper=true;if(p.userData.seaActor)actor=p.userData.seaActor}if(hidden||helper)continue;if(actor)return actor;if(o.userData.islandLand)return{type:'land',id:0};return null}return null;
  }
  const down=e=>{if(e.target!==canvas||e.button!==0||e.isPrimary===false||blocked()||!controls.enabled)return;const actor=pick(e);if(!actor)return;press={actor,id:e.pointerId,x:e.clientX,y:e.clientY,enabled:controls.enabled,time:e.timeStamp};if(actor.type==='land')return;controls.enabled=false;canvas.setPointerCapture?.(e.pointerId);e.preventDefault();e.stopImmediatePropagation()};
  function release(){if(!press)return;const p=press;press=null;controls.enabled=p.enabled;if(canvas.hasPointerCapture?.(p.id))canvas.releasePointerCapture(p.id)}
  const up=e=>{if(press?.id!==e.pointerId)return;const p=press;release();if(p.actor.type!=='land'){e.preventDefault();e.stopImmediatePropagation()}if(Math.hypot(e.clientX-p.x,e.clientY-p.y)<10&&(p.actor.type!=='land'||e.timeStamp-p.time<400))interact(p.actor.type,p.actor.id)};
  eventTarget?.addEventListener?.('pointerdown',down,true);eventTarget?.addEventListener?.('pointerup',up,true);eventTarget?.addEventListener?.('pointercancel',release,true);eventTarget?.addEventListener?.('blur',release);
  for(const name of ['island','bottle']){$(name+'-close')?.addEventListener('click',()=>{$(name+'-panel').hidden=true});$(name+'-panel')?.addEventListener('click',e=>{if(e.target===$(name+'-panel'))$(name+'-panel').hidden=true})}
  $('island-save')?.addEventListener('click',()=>{const ok=setConfig({width:Number($('island-width').value),depth:Number($('island-depth').value),color:$('island-color').value});$('island-error').textContent=ok?'':'尺寸超出范围，或岸边已有建筑和物件，请先移开。';if(ok)$('island-panel').hidden=true});
  $('island-open')?.addEventListener('click',()=>interact('land',0));
  installOceanLighting(materials,waterMaterial.uniforms);
  update(0);
  return{reflectionStats:reflection.stats,renderReflection:reflection.render,root,land,water,animals,bottles,corals,behavior,turtle,update,interact,pick,setConfig,get config(){return{...config}},dispose(){release();turtle.dispose();reflection.dispose();disposed=true;land.children.forEach(o=>o.geometry.dispose());land.removeFromParent();root.removeFromParent();reef.mesh.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());eventTarget?.removeEventListener?.('pointerdown',down,true);eventTarget?.removeEventListener?.('pointerup',up,true);eventTarget?.removeEventListener?.('pointercancel',release,true);eventTarget?.removeEventListener?.('blur',release)}};
}
