import * as THREE from './vendor/three.module.js';
import {coastPoint,seabedHeight,WATER_LEVEL} from './marine-habitat.js';

export function createSeaTurtle({root,ell,mat,geometries,getConfig,corals,random=Math.random}) {
  const model=new THREE.Group();model.name='BeachSeaTurtle';model.userData.seaActor={type:'turtle',id:0};root.add(model);
  const skin=mat('#8f9b63'),light=mat('#c7c491'),shell=mat('#445e43'),eye=mat('#172d29'),shine=mat('#fff2ce');
  const body=new THREE.Group();model.add(body);
  ell(body,'CreamPlastron',[0,.13,0],[.65,.13,.87],light);
  ell(body,'ShellRim',[0,.23,0],[.76,.13,1.00],skin);
  const domeGeometry=new THREE.SphereGeometry(1,32,16,0,Math.PI*2,0,Math.PI/2);geometries.push(domeGeometry);
  const dome=new THREE.Mesh(domeGeometry,shell);dome.name='DomedShell';dome.position.y=.24;dome.scale.set(.71,.40,.94);body.add(dome);
  // Individually fitted scutes follow the dome, separated by dark seams, without coplanar faces.
  const scutes=[mat('#72834d'),mat('#84935a'),mat('#657a49')];
  const height=(x,z)=>.24+.40*Math.sqrt(Math.max(0,1-(x/.71)**2-(z/.94)**2))+.012;
  for(let row=0;row<3;row++)for(const side of [-1,0,1]) {
    const cx=side*.39,cz=(row-1)*.49+(side? .03:0),rx=side?.21:.27,rz=.26,vertices=[];
    for(let j=0;j<6;j++) {
      const a=j/6*Math.PI*2,b=(j+1)/6*Math.PI*2;
      const push=(u,v)=>{const x=cx+(Math.cos(a)*u+Math.cos(b)*v)*rx/4,z=cz+(Math.sin(a)*u+Math.sin(b)*v)*rz/4;vertices.push(x,height(x,z),z)};
      for(let u=0;u<4;u++)for(let v=0;v<4-u;v++){push(u,v);push(u+1,v);push(u,v+1);if(u+v<3){push(u+1,v);push(u+1,v+1);push(u,v+1)}}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();geometries.push(g);
    const m=new THREE.Mesh(g,scutes[(row+side+3)%3]);m.material.side=THREE.DoubleSide;m.name='ShellScute';body.add(m);
  }
  const head=new THREE.Group();head.position.set(0,.24,-.91);body.add(head);
  ell(head,'Neck',[0,0,-.12],[.22,.19,.34],skin);ell(head,'Head',[0,.035,-.40],[.29,.23,.36],skin);
  ell(head,'LowerJaw',[0,-.09,-.49],[.24,.10,.24],light);
  for(const side of [-1,1]) {
    ell(head,'Eye',[side*.245,.10,-.51],[.043,.052,.058],eye);
    ell(head,'EyeHighlight',[side*.275,.12,-.53],[.014,.018,.02],shine);
    ell(head,'Nostril',[side*.085,.095,-.717],[.022,.016,.015],eye);
  }
  const flippers=[];
  for(const side of [-1,1])for(const front of [true,false]) {
    const pivot=new THREE.Group();pivot.position.set(side*(front?.53:.46),.12,front?-.49:.65);body.add(pivot);
    const fin=ell(pivot,front?'FrontFlipper':'RearFlipper',[side*(front?.43:.22),0,front?.13:.18],[front?.60:.34,.075,front?.22:.20],skin);
    fin.rotation.y=side*(front?-.35:.55);flippers.push({pivot,side,front});
  }
  ell(body,'Tail',[0,.11,.94],[.10,.08,.25],skin);
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  const contacts=[];model.traverse(o=>{if(!o.isMesh)return;const positions=o.geometry.attributes.position,points=[];for(let i=0;i<positions.count;i+=4)points.push(new THREE.Vector3().fromBufferAttribute(positions,i));contacts.push({mesh:o,points})});
  const contact=new THREE.Vector3();
  let state='basking',angle=.62,destination=angle,direction=1,radius=1.035,time=0,phase=0;
  let headingAngle=0;
  function place(dt=0) {
    const cfg=getConfig(),p=coastPoint(angle,radius,cfg);
    const ahead=state==='swimming'?coastPoint(angle+direction*.005,radius,cfg):coastPoint(angle,radius+(state==='leaving'?.005:-.005),cfg);
    // Rest facing along the coast; swimming and crawling turn smoothly toward their next waypoint.
    const targetHeading=state==='basking'?angle+Math.PI/2:Math.atan2(-(ahead.x-p.x),-(ahead.z-p.z));
    headingAngle+=Math.atan2(Math.sin(targetHeading-headingAngle),Math.cos(targetHeading-headingAngle))*Math.min(1,dt?dt*3:1);
    const floor=seabedHeight(p.x,p.z,cfg),waterY=WATER_LEVEL-.44;
    const c=Math.cos(headingAngle),s=Math.sin(headingAngle);
    const ground=(x,z)=>seabedHeight(p.x+c*x+s*z,p.z-s*x+c*z,cfg);
    const sx=(ground(.6,0)-ground(-.6,0))/1.2,sz=(ground(0,.7)-ground(0,-.7))/1.4;
    let lift=.025;
    for(let j=0;j<12;j++){const a=j/12*Math.PI*2,x=Math.cos(a)*1.4,z=Math.sin(a)*1.55;lift=Math.max(lift,ground(x,z)-(floor+sx*x+sz*z)+.025)}
    const support=floor+lift;
    let y=Math.max(support,waterY);
    for(const c of corals)if(Math.hypot(p.x-c.model.position.x,p.z-c.model.position.z)<c.radius+1.55)y=Math.max(y,c.top+.13);
    p.y=y;model.position.copy(p);
    const grounded=THREE.MathUtils.clamp(1-(waterY-support)/.20,0,1);
    model.rotation.set(-Math.atan(sz)*grounded,headingAngle,Math.atan(sx)*grounded,'YXZ');
    const swimming=support<waterY-.10;
    const swimAmount=THREE.MathUtils.clamp((waterY-support-.25)/.6,0,1);
    for(const f of flippers){const wave=Math.sin(phase+(f.side===1?.25:0)+(f.front?0:1.6));f.pivot.rotation.z=((.5+.5*wave)*(state==='basking'?.012:.07)*(1-swimAmount)+wave*.40*swimAmount)*f.side;f.pivot.rotation.y=Math.cos(phase+(f.side===1?Math.PI:0))*(swimming?.17:state==='basking'?.008:.20)}
    head.rotation.y=state==='basking'?Math.sin(time*.32)*.065:Math.sin(phase*.5)*.035;
    body.scale.y=1+Math.sin(time*1.5)*.007;
    if(radius<1.4){
      model.updateMatrixWorld(true);let correction=-Infinity;
      for(const entry of contacts)for(const point of entry.points){contact.copy(point).applyMatrix4(entry.mesh.matrixWorld);correction=Math.max(correction,seabedHeight(contact.x,contact.z,cfg)+.02-contact.y)}
      model.position.y=Math.max(waterY,model.position.y+correction);
    }
  }
  place();
  return {model,type:'turtle',get state(){return state},get angle(){return angle},get destination(){return destination},
    interact(){
      if(state!=='basking')return false;
      direction=random()<.5?-1:1;destination=angle+direction*(.65+random()*.65);state='leaving';return true;
    },
    update(dt){
      if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(dt,.1);time+=dt;phase+=dt*(state==='basking'?.6:state==='swimming'?3.2:4.2);
      const cfg=getConfig(),coast=coastPoint(angle,1,cfg).length();
      if(state==='leaving'){radius=Math.min(1.75,radius+dt*.85/coast);if(radius===1.75)state='swimming'}
      else if(state==='swimming'){
        const here=coastPoint(angle,radius,cfg),next=coastPoint(angle+direction*.002,radius,cfg),perRadian=here.distanceTo(next)/.002;
        const remaining=Math.abs(destination-angle),step=Math.min(remaining,dt*1.25/perRadian);angle+=direction*step;
        if(remaining<=step+.000001){angle=destination;state='landing'}
      }else if(state==='landing'){radius=Math.max(1.035,radius-dt*.75/coast);if(radius===1.035)state='basking'}
      place(dt);
    },resize(){place()},dispose(){model.removeFromParent()}
  };
}
