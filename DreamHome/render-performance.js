// Rendering work is scheduled independently from animation. UI stays at CSS resolution.
export function createRenderPerformance({renderer,system,now=()=>performance.now(),mobile=globalThis.matchMedia?.('(pointer: coarse)').matches||false}){
 const maximum=Math.min(globalThis.devicePixelRatio||1,1.7),minimum=Math.min(maximum,1.3);
 let ratio=maximum,dirty=true,lastShadow=-Infinity,lastChange=now(),sampleStart=now(),total=0,count=0,lastFrame=null;
 const stats={shadowUpdates:0,resolutionChanges:0,pixelRatio:ratio,averageFrameMs:0};
 renderer.shadowMap.autoUpdate=false;
 const invalidate=()=>{dirty=true};const unsubscribe=system?.subscribe(invalidate);
 function update(time,{dynamicShadows=true,busy=false}={}){
  // Editing refreshes within one frame; slow animal motion uses a 12 Hz shadow map.
  if(dirty||(dynamicShadows&&time-lastShadow>=1000/12)){
   renderer.shadowMap.needsUpdate=true;dirty=false;lastShadow=time;stats.shadowUpdates++;
  }
  if(lastFrame!==null){const dt=time-lastFrame;if(dt>0&&dt<120&&!busy){total+=dt;count++}}
  lastFrame=time;
  if(!mobile||time-sampleStart<2500)return;
  const average=count?total/count:0;stats.averageFrameMs=average;total=0;count=0;sampleStart=time;
  if(time-lastChange<8000||!average)return;
  const next=average>25?Math.max(minimum,ratio-.2):average<18?Math.min(maximum,ratio+.1):ratio;
  if(Math.abs(next-ratio)>.01){ratio=Number(next.toFixed(2));renderer.setPixelRatio(ratio);stats.pixelRatio=ratio;stats.resolutionChanges++;lastChange=time}
 }
 return{update,invalidate,stats,resetTiming(){lastFrame=null;total=count=0;sampleStart=now()},dispose(){unsubscribe?.()}};
}
