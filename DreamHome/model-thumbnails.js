import * as THREE from './vendor/three.module.js';
import {THUMBNAILS} from './thumbnail-manifest.js';

export function thumbnailKey(record){return [record.sourceId||record.id,record.color||'original',record.root.rotation.y.toFixed(3),record.wallMaterial||'',record.railingWidth||'',record.root.scale.toArray().join(',')].join(':')}

export function frameThumbnail(record){
  const model=record.root.clone(true);model.visible=true;model.position.set(0,0,0);model.traverse(o=>{if(o.isLight)o.visible=false});
  const bounds=new THREE.Box3().setFromObject(model),center=bounds.getCenter(new THREE.Vector3());model.position.sub(center);
  const radius=Math.max(bounds.getSize(new THREE.Vector3()).length()/2,.1),camera=new THREE.PerspectiveCamera(32,1,.01,radius*20+10);
  camera.position.set(1.25,.95,1.6).normalize().multiplyScalar(radius/Math.sin(16*Math.PI/180)*1.12);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
  return{model,camera};
}

// One offscreen target on the existing renderer, never one WebGL context per card.
export function createModelThumbnails(renderer,{prebuilt=true}={}){
  const size=240,target=new THREE.WebGLRenderTarget(size,size);target.texture.colorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#ecefe5');
  // Render targets bypass display tone mapping in Three r170. Keep the neutral
  // preview illumination below clipping; its sRGB attachment handles encoding.
  scene.add(new THREE.HemisphereLight('#fff9ea','#778c89',1.5));
  const light=new THREE.DirectionalLight('#fff2d7',1.7);light.position.set(-3,6,5);scene.add(light);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d');
  const pixels=new Uint8Array(size*size*4),cache=new Map(),queue=new Map();
  let pending=false,lastWork=-Infinity;const stats={renders:0,prebuilt:0,asyncReads:0};
  const visible=image=>{if(!image.getBoundingClientRect)return true;if(image.isConnected===false)return false;const r=image.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>-80&&r.left<(globalThis.innerWidth||4096)+80&&r.bottom>0&&r.top<(globalThis.innerHeight||4096)};
  function enqueue(key,record,image,priority){if(!queue.has(key))queue.set(key,{record,images:[]});queue.get(key).images.push(image);if(priority)queue.get(key).priority=true}
  function request(record,image,priority=false){
    const key=thumbnailKey(record);image.decoding='async';image.loading=priority?'eager':'lazy';
    if(cache.has(key)){image.src=cache.get(key);return}
    if(prebuilt&&THUMBNAILS[key]){image.src=THUMBNAILS[key];stats.prebuilt++;image.onerror=()=>{image.onerror=null;enqueue(key,record,image,priority)};return}
    enqueue(key,record,image,priority);
  }
  function update({idle=true,now=performance.now()}={}){
    if(pending)return;
    const entries=[...queue],next=entries.find(([,v])=>v.priority&&v.images.some(visible))||entries.find(([,v])=>v.images.some(visible));if(!next)return;
    if(renderer.readRenderTargetPixelsAsync&&(!idle||now-lastWork<120))return;
    const [key,{record,images}]=next;queue.delete(key);lastWork=now;
    const {model,camera}=frameThumbnail(record);scene.add(model);
    const state={target:renderer.getRenderTarget(),viewport:renderer.getViewport(new THREE.Vector4()),scissor:renderer.getScissor(new THREE.Vector4()),scissorTest:renderer.getScissorTest(),clear:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),autoClear:renderer.autoClear,shadows:renderer.shadowMap.enabled,exposure:renderer.toneMappingExposure};
    function publish(url){cache.set(key,url);if(cache.size>160){const oldest=cache.keys().next().value,oldUrl=cache.get(oldest);if(oldUrl?.startsWith('blob:'))URL.revokeObjectURL(oldUrl);cache.delete(oldest)}for(const image of images)image.src=url}
    function encode(){
      const data=ctx.createImageData(size,size);for(let y=0;y<size;y++)data.data.set(pixels.subarray((size-1-y)*size*4,(size-y)*size*4),y*size*4);ctx.putImageData(data,0,0);
      if(canvas.toBlob)return new Promise(resolve=>canvas.toBlob(blob=>{if(blob)publish(URL.createObjectURL(blob));resolve()},'image/png'));
      publish(canvas.toDataURL('image/png'));
    }
    let read;
    try{
      // Binding the target uses its pixel-sized viewport. setViewport would
      // multiply by the display pixel ratio again and crop high-DPI previews.
      renderer.shadowMap.enabled=false;renderer.toneMappingExposure=1.1;renderer.autoClear=true;renderer.setRenderTarget(target);renderer.render(scene,camera);stats.renders++;
      if(renderer.readRenderTargetPixelsAsync){read=renderer.readRenderTargetPixelsAsync(target,0,0,size,size,pixels);stats.asyncReads++}
      else{renderer.readRenderTargetPixels(target,0,0,size,size,pixels);encode()}
    }finally{
      model.removeFromParent();renderer.setViewport(state.viewport);renderer.setScissor(state.scissor);renderer.setScissorTest(state.scissorTest);renderer.setRenderTarget(state.target);renderer.setClearColor(state.clear,state.alpha);renderer.autoClear=state.autoClear;renderer.shadowMap.enabled=state.shadows;renderer.toneMappingExposure=state.exposure;
    }
    if(read){pending=true;return read.then(encode).catch(()=>{for(const image of images)enqueue(key,record,image,false)}).finally(()=>{pending=false})}
  }
  function clearPending(){for(const [key,value] of queue)if(!value.priority)queue.delete(key)}
  return{request,update,clearPending,stats,dispose(){target.dispose();for(const url of cache.values())if(url.startsWith('blob:'))URL.revokeObjectURL(url);cache.clear();queue.clear()}};
}
