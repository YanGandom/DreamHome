import * as THREE from './vendor/three.module.js';
import {WATER_LEVEL,coastPoint,seaRadius,seabedHeight,seededRandom} from './marine-habitat.js';

const TAU=Math.PI*2,clamp=THREE.MathUtils.clamp;
const angleDelta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const approach=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));
const headings=[0,.38,-.38,.78,-.78,1.3,-1.3,1.95,-1.95,Math.PI];

// Autonomous, local steering. Targets are independent; no angular orbit or shared path clock.
export function createMarineBehavior({animals,corals,getConfig,random=Math.random}) {
  let config={...getConfig()};
  const hosts=corals.filter(c=>c.style==='anemone');
  const stats={decisions:0,relocations:0};
  for(const [index,a]of animals.entries()) {
    const rng=seededRandom((random()*0xffffffff)^Math.imul(index+1,91271));
    const isRay=a.type==='ray',scale=a.model.scale.x;
    a.nav={rng,state:isRay?'cruise':'forage',remaining:1+rng()*4,steerIn:rng()*.2,
      target:new THREE.Vector3(),velocity:new THREE.Vector3(),heading:rng()*TAU,
      desiredHeading:0,speed:0,desiredSpeed:0,verticalSpeed:0,
      cruiseSpeed:isRay?.65+rng()*.38:.33+rng()*.22,
      turnRate:isRay?.65+rng()*.24:1.7+rng()*.8,
      radius:(isRay?2.7:.90)*scale,halfHeight:(isRay?.70:.62)*scale,
      home:isRay?null:hosts[(index-3)%hosts.length],animationTime:rng()*20,
      animationRate:.86+rng()*.3,stalled:0,visits:0,states:new Set()};
  }

  function column(a,x,z) {
    const n=a.nav,r=seaRadius(x,z,config);
    if(r>2.32||Math.abs(x)>78||Math.abs(z)>78)return null;
    let floor=seabedHeight(x,z,config);
    // Full disc/fin clearance on the irregular, sloping shore, not just the centre point.
    for(let j=0;j<8;j++) {
      const t=j/8*TAU;
      floor=Math.max(floor,seabedHeight(x+Math.cos(t)*n.radius,z+Math.sin(t)*n.radius,config));
    }
    for(const c of corals) {
      if(Math.hypot(x-c.model.position.x,z-c.model.position.z)<n.radius+c.radius+.14)
        floor=Math.max(floor,c.top);
    }
    const low=floor+n.halfHeight+.14,high=WATER_LEVEL-n.halfHeight-.16;
    return low<=high?{low,high}:null;
  }

  function separate(a,p,margin=0) {
    for(const other of animals) {
      if(other===a||!other.nav?.placed)continue;
      if(Math.abs(p.y-other.model.position.y)>a.nav.halfHeight+other.nav.halfHeight+.2)continue;
      if(Math.hypot(p.x-other.model.position.x,p.z-other.model.position.z)<a.nav.radius+other.nav.radius+margin)return false;
    }
    return true;
  }

  function safeTarget(a,p,depthHint) {
    const range=column(a,p.x,p.z);
    if(!range)return null;
    p.y=clamp(depthHint??(range.low+.32+a.nav.rng()*.75),range.low,range.high);
    return separate(a,p,.25)?p:null;
  }

  function nearby(a,{origin=a.model.position,min=1,max=5,heading=null,depth=null}={}) {
    const rng=a.nav.rng;
    for(let attempt=0;attempt<60;attempt++) {
      const theta=heading===null?rng()*TAU:heading+(rng()-.5)*(attempt<20?1.8:TAU);
      const distance=min+rng()*(max-min);
      const p=new THREE.Vector3(origin.x-Math.sin(theta)*distance,0,origin.z-Math.cos(theta)*distance);
      const candidate=safeTarget(a,p,depth);
      if(candidate)return candidate;
    }
    return null;
  }

  function relocate(a) {
    const n=a.nav;
    let p=null;
    if(a.type==='fish') {
      for(const host of [n.home,...hosts.filter(c=>c!==n.home)]) {
        for(const reach of [4,6,8]) {
          p=nearby(a,{origin:host.model.position,min:host.radius+.75,max:reach});
          if(p){n.home=host;break}
        }
        if(p)break;
      }
    }
    // Used at creation, or when an island resize puts an animal inside newly raised land.
    for(let i=0;!p&&i<300;i++) {
      p=safeTarget(a,coastPoint(n.rng()*TAU,1.48+n.rng()*.48,config),-2-n.rng()*1.5);
    }
    if(!p)throw new Error('No safe marine habitat for '+a.model.name);
    a.model.position.copy(p);n.target.copy(p);n.placed=true;n.stalled=0;stats.relocations++;
  }

  function choose(a,forced) {
    const n=a.nav,rng=n.rng,p=a.model.position;
    let state=forced,target;
    if(!state) {
      const roll=rng();
      state=a.type==='ray'?(roll<.3?'glide':'cruise'):
        (Math.hypot(p.x-n.home.model.position.x,p.z-n.home.model.position.z)>7?'return':roll<.26?'hover':roll<.83?'forage':'visit');
    }
    if(state==='flee') {
      const direction=Math.atan2(-(p.x-n.threat.x),-(p.z-n.threat.z));
      target=nearby(a,{min:a.type==='ray'?5:2,max:a.type==='ray'?9:4,heading:direction,depth:p.y-.35});
      n.remaining=3;
    } else if(a.type==='ray') {
      target=nearby(a,{min:4,max:state==='glide'?8:13,heading:state==='glide'?n.heading:null,depth:-1.8-rng()*1.8});
      n.remaining=state==='glide'?3+rng()*4:8+rng()*8;
    } else if(state==='hover') {
      target=nearby(a,{min:.1,max:.55,depth:p.y+(rng()-.5)*.22});
      n.remaining=.8+rng()*1.8;
    } else {
      let origin=n.home.model.position;
      if(state==='visit') {
        const neighbors=corals.filter(c=>c!==n.home&&c.patch===n.home.patch);
        origin=neighbors[Math.floor(rng()*neighbors.length)]?.model.position||origin;n.visits++;
      }
      target=nearby(a,{origin,min:n.home.radius+.7,max:state==='return'?5.4:5.2});
      n.remaining=state==='return'?7:state==='visit'?5+rng()*4:3+rng()*4;
    }
    n.target.copy(target||p);n.state=state;n.states.add(state);n.steerIn=0;
    stats.decisions++;
  }

  function steer(a) {
    const n=a.nav,p=a.model.position;
    let dx=n.target.x-p.x,dz=n.target.z-p.z;
    const distance=Math.hypot(dx,dz);
    if(distance>.001){dx/=distance;dz/=distance}
    // Separation is local and depth-aware. A ray passing below a fish need not chase it.
    for(const b of animals) {
      if(a===b||Math.abs(p.y-b.model.position.y)>n.halfHeight+b.nav.halfHeight+.6)continue;
      const x=p.x-b.model.position.x,z=p.z-b.model.position.z,d=Math.hypot(x,z),safe=n.radius+b.nav.radius+1.2;
      if(d<safe&&d>.001){const force=(safe-d)/safe*3.5;dx+=x/d*force;dz+=z/d*force}
    }
    const goal=Math.atan2(-dx,-dz);
    let best=null;
    const pace=n.cruiseSpeed*(n.state==='flee'?2.7:n.state==='hover'?.17:n.state==='glide'?.7:1);
    const lookAhead=.7+pace*1.3;
    for(const offset of headings) {
      const heading=goal+offset,x=-Math.sin(heading),z=-Math.cos(heading);
      let valid=true,requiredY=-Infinity;
      for(const t of [.45,1]) {
        const col=column(a,p.x+x*lookAhead*t,p.z+z*lookAhead*t);
        if(!col||col.low>p.y+.48||col.high<p.y-.35){valid=false;break}
        requiredY=Math.max(requiredY,col.low);
      }
      if(!valid)continue;
      const score=Math.abs(offset)+Math.abs(angleDelta(heading,n.heading))*.28+Math.max(0,requiredY-p.y)*1.7;
      if(!best||score<best.score)best={heading,score,y:requiredY};
    }
    n.desiredHeading=best?.heading??n.heading+.7;
    const turn=Math.abs(angleDelta(n.desiredHeading,n.heading));
    n.desiredSpeed=best?pace*clamp(1-turn/2.4,.12,1):0;
    n.desiredY=best?Math.max(best.y,n.target.y):p.y+.15;
    // Distant fish choose steering less often, but integrate motion and collision every frame.
    n.steerIn=n.far?.45+n.rng()*.15:.16+n.rng()*.11;
  }

  function step(dt) {
    for(const a of animals) {
      const n=a.nav,p=a.model.position;
      a.react=Math.max(0,a.react-dt);n.remaining-=dt;n.steerIn-=dt;
      if(n.state==='flee'&&a.react===0)choose(a,a.type==='fish'?'return':'glide');
      else if(n.state!=='flee'&&(n.remaining<=0||(n.state!=='hover'&&p.distanceTo(n.target)<.6)))choose(a);
      if(n.steerIn<=0)steer(a);
      const maxTurn=n.turnRate*(n.state==='flee'?1.4:1)*dt;
      const turn=clamp(angleDelta(n.desiredHeading,n.heading),-maxTurn,maxTurn);
      n.heading+=turn;n.speed=approach(n.speed,n.desiredSpeed,2.4,dt);
      const next=p.clone();next.x-=Math.sin(n.heading)*n.speed*dt;next.z-=Math.cos(n.heading)*n.speed*dt;
      const col=column(a,next.x,next.z),climb=(a.type==='ray'?.48:.65)*dt;
      if(col&&col.low<=p.y+climb&&col.high>=p.y-climb) {
        next.y=clamp(p.y+clamp((n.desiredY??p.y)-p.y,-climb,climb),col.low,col.high);
        if(separate(a,next,.04)){n.velocity.copy(next).sub(p).divideScalar(dt);p.copy(next);n.stalled=0}
        else{n.speed*=.85;n.steerIn=0;n.stalled+=dt;n.velocity.multiplyScalar(.8)}
      } else {
        n.speed*=.8;n.steerIn=0;n.stalled+=dt;n.velocity.multiplyScalar(.8);
        const here=column(a,p.x,p.z);
        if(here){next.copy(p);next.y=clamp(p.y+climb,here.low,here.high);if(separate(a,next,.04))p.copy(next)}
      }
      if(n.stalled>1.2){choose(a,a.type==='ray'?'cruise':'return');n.stalled=0}
      a.model.rotation.set(approach(a.model.rotation.x,clamp(n.velocity.y*.32,-.18,.18),3,dt),n.heading,
        approach(a.model.rotation.z,clamp(-turn/dt*.13,-.14,.14),3,dt));
      n.animationTime+=dt*n.animationRate*(n.state==='flee'?1.85:n.state==='hover'?.65:n.state==='glide'?.72:1);
    }
  }

  for(const a of animals){relocate(a);choose(a);a.model.rotation.y=a.nav.heading}
  return {
    stats,column,
    update(dt) {
      if(!Number.isFinite(dt)||dt<=0)return;
      let remaining=Math.min(dt,.1);
      while(remaining>1e-6){const stepTime=Math.min(remaining,.025);step(stepTime);remaining-=stepTime}
    },
    react(a,threat) {
      a.react=3;a.nav.threat=threat.clone();choose(a,'flee');
    },
    resize() {
      config={...getConfig()};
      for(const a of animals) {
        const p=a.model.position,col=column(a,p.x,p.z);
        if(!col||p.y<col.low||p.y>col.high)relocate(a);
        choose(a,a.type==='ray'?'cruise':'return');
      }
    }
  };
}
