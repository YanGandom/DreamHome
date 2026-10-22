import * as THREE from './vendor/three.module.js';
import {coastFactor} from './ocean-material.js';

export const WATER_LEVEL = -.88;
const TAU = Math.PI * 2;
const floorRings = [[1,.13],[1.10,-.3],[1.23,-1.35],[1.45,-3.2],[2,-7.5],[4,-16]];

export function seededRandom(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function coastPoint(angle, radius, config) {
  const shape = coastFactor(angle) * radius;
  return new THREE.Vector3(Math.cos(angle) * config.width / 2 * shape, 0,
    Math.sin(angle) * config.depth / 2 * shape);
}

export function seaRadius(x, z, config) {
  const nx = x / (config.width / 2), nz = z / (config.depth / 2);
  return Math.hypot(nx, nz) / coastFactor(Math.atan2(nz, nx));
}

// Same shelf profile as the editable terrain; all habitat positions use actual metres.
export function seabedHeight(x, z, config) {
  const r = seaRadius(x, z, config);
  if (r <= 1) return .13;
  for (let i = 1; i < floorRings.length; i++) {
    const [r0,y0] = floorRings[i-1], [r1,y1] = floorRings[i];
    if (r <= r1) return THREE.MathUtils.lerp(y0,y1,(r-r0)/(r1-r0));
  }
  return -16;
}

// Unequal reef patches with sand channels between them, rather than a coastal necklace.
export function createReefLayout() {
  const random = seededRandom(481516);
  const patches = [
    {angle:.72, lane:1.48, count:12, spread:3.1, colors:['#dc927a','#d6b384','#bb818e']},
    {angle:2.18, lane:1.52, count:7, spread:2.5, colors:['#8caeac','#9c93b5','#d2af8a']},
    {angle:-2.55, lane:1.65, count:5, spread:3.2, colors:['#a286b1','#8ca4b5','#c394a3']},
    {angle:-.87, lane:1.43, count:4, spread:2.1, colors:['#d4ac6e','#c98b7c','#93b4a2']},
    {angle:1.47, lane:1.76, count:3, spread:1.8, colors:['#af91b5','#82a9ab','#c99a87']}
  ];
  const colonies = [];
  patches.forEach((patch, patchId) => {
    const placed = [];
    for (let i=0; i<patch.count; i++) {
      let offset;
      for (let tries=0; tries<100; tries++) {
        const a=random()*TAU, r=i===0?0:Math.sqrt(random())*patch.spread;
        offset={x:Math.cos(a)*r,z:Math.sin(a)*r*.78};
        if (placed.every(p=>Math.hypot(p.x-offset.x,p.z-offset.z)>.82)) break;
      }
      placed.push(offset);
      const style=i===0&&patchId!==4?'anemone':['branch','fan','plate','boulder'][Math.floor(random()*4)];
      const scale=.64+random()*.55;
      colonies.push({patch:patchId,angle:patch.angle,lane:patch.lane,offset,
        style,scale,yaw:random()*TAU,color:patch.colors[i%patch.colors.length],
        radius:(style==='fan'?.63:.51)*scale,height:(style==='branch'?1.16:style==='fan'?1.28:style==='anemone'?.59:.62)*scale,
        model:new THREE.Group(),parts:[]});
    }
  });
  return colonies;
}

export function createReef({root,materials,geometries,config}) {
  const corals=createReefLayout(),random=seededRandom(91324);
  const geometry=new THREE.SphereGeometry(1,12,8);
  const material=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.88});
  geometries.push(geometry);materials.push(material);
  const q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  function part(c,p,s,color,rotation=null,rock=false) {
    c.parts.push({p:new THREE.Vector3(...p),s:new THREE.Vector3(...s),q:rotation?.clone()||new THREE.Quaternion(),color:new THREE.Color(color),rock});
  }
  function branch(c,from,to,r,color) {
    const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),d=b.clone().sub(a);
    q.setFromUnitVectors(up,d.clone().normalize());
    part(c,a.add(b).multiplyScalar(.5).toArray(),[r,d.length()/2+r,r],color,q);
  }
  for (const [index,c] of corals.entries()) {
    c.model.name='ReefColony-'+index;
    const tint=new THREE.Color(c.color),tip=tint.clone().lerp(new THREE.Color('#f4debb'),.32);
    if (c.style==='branch') {
      for(let j=0;j<5;j++) {
        const a=j*2.4+random(),x=Math.cos(a)*.29,z=Math.sin(a)*.29,h=.65+random()*.35;
        branch(c,[x*.45,0,z*.45],[x,h*.65,z],.068,tint);
        for(const sign of [-1,1]) {
          const end=[x+Math.cos(a+sign*.9)*.14,h+random()*.09,z+Math.sin(a+sign*.9)*.14];
          branch(c,[x,h*.55,z],end,.043,tip);
          part(c,end,[.056,.065,.056],tip);
        }
      }
    } else if(c.style==='fan') {
      branch(c,[0,0,0],[0,.55,0],.065,tint);
      for(let j=0;j<9;j++) {
        const a=(j/8-.5)*2.25,x=Math.sin(a)*.59,y=.53+Math.cos(a)*.64;
        branch(c,[0,.3,0],[x,y,Math.sin(j)*.025],.033,tint);
        for(let k=1;k<=3;k++) {
          const t=k/4,px=x*t,py=.3+(y-.3)*t;
          branch(c,[px,py,0],[px+(j<4?-.10:.10),py+.13,.015],.022,tip);
        }
      }
    } else if(c.style==='plate') {
      for(let j=0;j<4;j++) {
        const a=j*2.4;
        part(c,[Math.cos(a)*j*.075,.11+j*.13,Math.sin(a)*j*.075],[.43-j*.065,.065,.36-j*.05],j%2?tip:tint);
      }
    } else if(c.style==='boulder') {
      part(c,[0,.23,0],[.46,.33,.42],tint);
      for(let j=0;j<14;j++) {
        const a=j*2.4,r=Math.sqrt((j+.5)/14)*.36;
        part(c,[Math.cos(a)*r,.35+Math.sqrt(1-r/.5)*.13,Math.sin(a)*r],[.13,.12,.12],j%3?tip:tint);
      }
    } else {
      part(c,[0,.07,0],[.48,.1,.42],tint.clone().multiplyScalar(.74));
      for(let j=0;j<22;j++) {
        const a=j*2.4,r=Math.sqrt((j+.5)/22)*.40,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.29+random()*.18;
        branch(c,[x,.07,z],[x+Math.cos(a)*.06,h,z+Math.sin(a)*.06],.026,tint);
        part(c,[x+Math.cos(a)*.06,h,z+Math.sin(a)*.06],[.044,.058,.044],tip);
      }
    }
    part(c,[0,-.18,0],[c.radius/c.scale*1.07,.25,c.radius/c.scale],['#879b8d','#a0ac96','#899e98'][c.patch%3],null,true);
  }
  const count=corals.reduce((n,c)=>n+c.parts.length,0);
  const mesh=new THREE.InstancedMesh(geometry,material,count);
  mesh.name='ClusteredReef';mesh.receiveShadow=true;root.add(mesh);
  const matrix=new THREE.Matrix4(),local=new THREE.Matrix4();
  function rebuild(next) {
    let instance=0;
    for(const c of corals) {
      const center=coastPoint(c.angle,c.lane,next);
      center.x+=c.offset.x;center.z+=c.offset.z;
      let low,high;
      for(let attempt=0;attempt<30;attempt++) {
        low=Infinity;high=-Infinity;
        for(let j=0;j<12;j++) {
          const a=j/12*TAU,y=seabedHeight(center.x+Math.cos(a)*c.radius,center.z+Math.sin(a)*c.radius,next);
          low=Math.min(low,y);high=Math.max(high,y);
        }
        if(high+c.height<WATER_LEVEL-.4)break;
        const outward=Math.atan2(center.z,center.x);center.x+=Math.cos(outward)*.25;center.z+=Math.sin(outward)*.25;
      }
      center.y=high+.025;
      c.model.position.copy(center);c.model.scale.setScalar(c.scale);c.model.rotation.y=c.yaw;c.model.updateMatrixWorld(true);
      c.top=center.y+c.height;
      for(const p of c.parts) {
        if(p.rock) {
          const bottom=low-.17,top=high+.09;
          p.p.y=((bottom+top)/2-center.y)/c.scale;p.s.y=(top-bottom)/2/c.scale;
        }
        local.compose(p.p,p.q,p.s);matrix.multiplyMatrices(c.model.matrixWorld,local);
        mesh.setMatrixAt(instance,matrix);mesh.setColorAt(instance++,p.color);
      }
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();
  }
  rebuild(config);
  return {corals,rebuild,mesh};
}
