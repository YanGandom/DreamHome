// Rolling frame intervals include slow frames and editing, unlike adaptation samples.
export function createFrameMeter(){
 let last=null;const samples=[];
 return{reset(){last=null;samples.length=0},tick(time){
  if(last!==null&&time>last)samples.push({end:time,dt:time-last});last=time;
  while(samples.length&&samples[0].end<time-5000)samples.shift();
  const recent=samples.filter(s=>s.end>=time-1000);
  const mean=list=>list.length?list.reduce((n,s)=>n+s.dt,0)/list.length:0;
  const ms=mean(recent),average=mean(samples);
  return{fps:ms?1000/ms:0,averageFps:average?1000/average:0,frameMs:ms};
 }};
}
// Rendering work is scheduled independently from animation. UI stays at CSS resolution.
export function createRenderPerformance({renderer,system,now=()=>performance.now(),mobile=globalThis.matchMedia?.('(pointer: coarse)').matches||false}){
 const maximum=Math.min(globalThis.devicePixelRatio||1,1.7),minimum=Math.min(maximum,1.3);
 let ratio=maximum,dirty=true,lastShadow=-Infinity,lastChange=now(),sampleStart=now(),total=0,count=0,lastFrame=null;
 const stats={shadowUpdates:0,resolutionChanges:0,pixelRatio:ratio,averageFrameMs:0};
 const meter=createFrameMeter();let lastDisplay=-Infinity;
 const hud=globalThis.document?.createElement?.('div');
 if(hud){hud.id='frame-monitor';hud.textContent='FPS — · AVG — · — ms';hud.title='FPS：最近1秒；AVG：最近5秒；ms：帧间隔（含卡顿）';hud.setAttribute('aria-label','实时帧率监控');hud.style.cssText='position:fixed;top:calc(env(safe-area-inset-top, 0px) + 78px);left:50%;transform:translateX(-50%);z-index:10000;pointer-events:none;padding:5px 9px;border-radius:8px;background:rgba(20,35,30,.78);color:#f1ffe8;font:11px/1.3 ui-monospace,monospace;font-variant-numeric:tabular-nums;white-space:nowrap;contain:content';globalThis.document.body?.appendChild(hud)}
 renderer.shadowMap.autoUpdate=false;
 const invalidate=()=>{dirty=true};const unsubscribe=system?.subscribe(invalidate);
 function update(time,{dynamicShadows=true,busy=false}={}){
  const frame=meter.tick(time);Object.assign(stats,frame);
  if(hud&&time-lastDisplay>=500){lastDisplay=time;hud.textContent=frame.fps?`FPS ${frame.fps.toFixed(0)} · AVG ${frame.averageFps.toFixed(0)} · ${frame.frameMs.toFixed(1)} ms`:'FPS — · AVG — · — ms'}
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
 return{update,invalidate,stats,resetTiming(){lastFrame=null;total=count=0;sampleStart=now();meter.reset();lastDisplay=-Infinity;if(hud)hud.textContent='FPS — · AVG — · — ms'},dispose(){unsubscribe?.();hud?.remove?.()}};
}
