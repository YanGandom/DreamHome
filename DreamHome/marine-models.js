import * as THREE from './vendor/three.module.js';

// Smooth, continuous silhouettes. Fin vertices are deformed rather than hinged as rigid plates.
export function makeMarineModels({root,materials,geometries,ell,mat,black,pale,orange,white}){
 const animals=[];
 const rayMat=mat('#ffffff',{vertexColors:true,side:THREE.DoubleSide,roughness:.4});
 const top=new THREE.Color('#286b93'),spot=new THREE.Color('#8ce8e2');
 function rayWing(side){const p=[],c=[],uv=[],indices=[],nx=28,nz=24;
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const u=i/nx,v=j/nz,x=side*(.22+1.65*u),width=.72*(1-u**1.4)+.025,z=(v-.5)*2*width+.27*u;
   p.push(x,.09*Math.sin(Math.PI*v)*(1-u)-.035*u,z);uv.push(u,v);
   let dots=false;for(let k=0;k<20;k++){const sx=.32+(k*.237%1.28),sz=-.55+(k*.317%1.1);if((Math.abs(x)-sx)**2+(z-sz)**2<(.035+k%3*.008)**2)dots=true}
   const col=(dots?spot:top).clone().multiplyScalar(.86+.14*Math.sin(v*Math.PI));c.push(col.r,col.g,col.b);
   if(i<nx&&j<nz){const a=i*(nz+1)+j,b=a+nz+1;indices.push(a,b,a+1,b,b+1,a+1)}
  }const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();geometries.push(g);g.computeBoundingBox();g.boundingBox.min.y-=.4;g.boundingBox.max.y+=.4;g.computeBoundingSphere();g.boundingSphere.radius+=.4;const material=rayMat.clone();material.userData.rayWingTime={value:0};materials.push(material);const mesh=new THREE.Mesh(g,material);mesh.userData.rest=new Float32Array(p);mesh.userData.side=side;return mesh;
 }
 for(let i=0;i<3;i++){const model=new THREE.Group();model.name='SculptedBlueRay-'+i;model.userData.seaActor={type:'ray',id:i};root.add(model);
  const skin=mat(['#35799b','#466faa','#388a9d'][i],{roughness:.4});ell(model,'StreamlinedDisc',[0,0,-.06],[.43,.15,.78],skin);ell(model,'CreamUnderbelly',[0,-.075,-.04],[.40,.08,.7],pale);
  const wings=[-1,1].map(side=>{const wing=rayWing(side);model.add(wing);return wing});
  for(const s of [-1,1]){ell(model,'RaisedEyeSocket',[s*.19,.13,-.39],[.10,.07,.12],skin);ell(model,'Eye',[s*.20,.185,-.42],[.046,.032,.052],black);ell(model,'EyeCatchlight',[s*.20-.01,.211,-.437],[.014,.01,.014],white);ell(model,'Spiracle',[s*.23,.145,-.20],[.06,.014,.08],black)}
  const tail=new THREE.Group();tail.position.z=.52;model.add(tail);
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.05,-.02,.6),new THREE.Vector3(.18,.02,1.3),new THREE.Vector3(.37,.13,2.1)]);
  const tg=new THREE.TubeGeometry(curve,28,.025,7,false);geometries.push(tg);tail.add(new THREE.Mesh(tg,skin));ell(tail,'TailBase',[0,0,.16],[.07,.045,.25],skin);
  model.scale.setScalar(1.05+i*.12);animals.push({type:'ray',model,wings,tail,react:0});
 }
 function bodyGeometry(rings,sides){
 const positions=[],colors=[],indices=[];
 const dark=new THREE.Color('#352d28'),cream=new THREE.Color('#fff8de'),gold=new THREE.Color('#ff8d28');
 for(let i=0;i<=rings;i++){const t=i/rings,z=-.53+t*1.02,r=Math.sin(Math.PI*t)**.65*(1-.38*t)+.015;
  for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2;positions.push(Math.cos(a)*.26*r,Math.sin(a)*.41*r,z);
   const stripe=Math.min(...[.22,.52,.80].map(center=>Math.abs(t-center-.014*Math.sin(a*2))));const col=(stripe<.043?cream:stripe<.061?dark:gold).clone().multiplyScalar(.78+.22*(Math.sin(a)+1)/2);colors.push(col.r,col.g,col.b);
   if(i<rings&&j<sides){const n=i*(sides+1)+j;indices.push(n,n+1,n+sides+1,n+1,n+sides+2,n+sides+1)}
  }
 }const bodyGeo=new THREE.BufferGeometry();bodyGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));bodyGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));bodyGeo.setIndex(indices);bodyGeo.computeVertexNormals();geometries.push(bodyGeo);return bodyGeo}
 const bodyGeo=bodyGeometry(96,32),lowBodyGeo=bodyGeometry(32,16);const bodyMat=mat('#ffffff',{vertexColors:true,roughness:.38});
 function fin(parent,name,points){const shape=new THREE.Shape();shape.moveTo(...points[0]);for(const point of points.slice(1))shape.lineTo(...point);shape.closePath();const g=new THREE.ShapeGeometry(shape,16);geometries.push(g);const border=new THREE.Mesh(g,black);border.material.side=THREE.DoubleSide;border.name=name;parent.add(border);const fill=new THREE.Mesh(g,orange);orange.side=THREE.DoubleSide;fill.scale.setScalar(.86);fill.position.z=.006;border.add(fill);return border}
 for(let i=0;i<7;i++){const model=new THREE.Group();model.name='DetailedClownfish-'+i;model.userData.seaActor={type:'fish',id:i};root.add(model);const body=new THREE.Mesh(bodyGeo,bodyMat);body.userData.marineLod={high:bodyGeo,low:lowBodyGeo};body.name='ContinuousStripedBody';model.add(body);
  const tail=new THREE.Group();tail.position.z=.43;model.add(tail);const fan=fin(tail,'TailFan',[[0,-.035],[.34,-.25],[.42,-.16],[.44,0],[.42,.16],[.34,.25],[0,.035]]);fan.rotation.y=-Math.PI/2;
  const dorsal=fin(model,'DorsalFin',[[-.31,.24],[-.20,.46],[0,.47],[.30,.23]]);dorsal.rotation.y=Math.PI/2;
  const pelvic=fin(model,'PelvicFin',[[-.10,-.22],[.08,-.39],[.25,-.20]]);pelvic.rotation.y=Math.PI/2;
  for(const s of [-1,1]){ell(model,'EyeRim',[s*.147,.07,-.34],[.055,.069,.07],white);ell(model,'Pupil',[s*.184,.07,-.35],[.025,.046,.046],black);ell(model,'EyeGlint',[s*.204,.092,-.37],[.012,.014,.014],white);const f=fin(model,'PectoralFin',[[0,0],[s*.25,-.09],[s*.20,.08]]);f.position.set(s*.13,-.04,-.03);f.rotation.x=.45}
  ell(model,'Mouth', [0,-.025,-.522],[.055,.03,.018],black);model.scale.setScalar((1.05+(i%3)*.16)*.5);
  animals.push({type:'fish',model,tail,react:0});
 }
 return animals;
}
export function animateRayWing(wing,time){
 wing.material.userData.rayWingTime.value=time;
 if(wing.userData.gpuPicking)return;
 wing.userData.gpuPicking=true;
 // Match the GPU silhouette only when a pointer ray actually queries this wing.
 wing.raycast=function(raycaster,hits){
  const original=this.geometry,positions=original.attributes.position,rest=this.userData.rest;
  const scratch=new Float32Array(rest.length),phase=this.material.userData.rayWingTime.value;
  for(let i=0;i<positions.count;i++){const u=Math.max(0,(Math.abs(rest[i*3])-.22)/1.65);scratch[i*3]=rest[i*3];scratch[i*3+1]=rest[i*3+1]+Math.sin(phase-u*2.2)*u*u*.40;scratch[i*3+2]=rest[i*3+2]}
  const proxy=new THREE.BufferGeometry();proxy.setAttribute('position',new THREE.BufferAttribute(scratch,3));proxy.setIndex(original.index);proxy.setAttribute('normal',original.attributes.normal);proxy.setAttribute('uv',original.attributes.uv);
  try{this.geometry=proxy;THREE.Mesh.prototype.raycast.call(this,raycaster,hits)}finally{this.geometry=original;proxy.dispose()}
 };
}
