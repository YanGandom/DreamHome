import * as THREE from './vendor/three.module.js';

// A clipped mirror pass captures the actual coast and buildings above the waterline.
export function createOceanReflection(scene,water,material){
 const target=new THREE.WebGLRenderTarget(384,384,{depthBuffer:true}),mirror=new THREE.PerspectiveCamera();
 const clip=new THREE.Plane(new THREE.Vector3(0,1,0),.90),look=new THREE.Vector3(),matrix=new THREE.Matrix4();
 const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 let ready=false,lastRender=-Infinity;const previous=new THREE.Vector3(Infinity,Infinity,Infinity),direction=new THREE.Vector3(),forward=new THREE.Vector3();
 const stats={renders:0,skipped:0};
 material.uniforms.reflectionMap={value:target.texture};material.uniforms.reflectionMatrix={value:new THREE.Matrix4()};material.uniforms.reflectionReady={value:0};
 function render(renderer,camera,time=performance.now()){
  if(!renderer.setRenderTarget||camera.position.y<=water.position.y)return;
  camera.getWorldDirection(forward);
  const moving=previous.distanceToSquared(camera.position)>=.002||direction.distanceToSquared(forward)>=.00001;
  if(ready&&time-lastRender<(moving?1000/12:1000/6)){stats.skipped++;return}
  mirror.copy(camera);mirror.position.y=2*water.position.y-camera.position.y;
  look.copy(camera.position).add(forward);look.y=2*water.position.y-look.y;
  mirror.up.copy(camera.up);mirror.up.y*=-1;mirror.lookAt(look);mirror.updateMatrixWorld(true);
  matrix.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);material.uniforms.reflectionMatrix.value.copy(matrix);
  const saved={target:renderer.getRenderTarget(),clipping:renderer.clippingPlanes,shadow:renderer.shadowMap.autoUpdate,shadowDirty:renderer.shadowMap.needsUpdate,visible:water.visible,xr:renderer.xr.enabled};
  const hidden=[];
  // Submerged life and editor handles cannot contribute useful reflected detail.
  scene.traverse(o=>{if(o.visible&&(o.userData.editorHelper||o.userData.seaActor?.type==='fish'||o.userData.seaActor?.type==='ray')){hidden.push(o);o.visible=false}});
  try{water.visible=false;renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;renderer.clippingPlanes=[clip];renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);ready=true;lastRender=time;previous.copy(camera.position);direction.copy(forward);stats.renders++;material.uniforms.reflectionReady.value=1}
  finally{for(const o of hidden)o.visible=true;water.visible=saved.visible;renderer.clippingPlanes=saved.clipping;renderer.shadowMap.autoUpdate=saved.shadow;renderer.shadowMap.needsUpdate=saved.shadowDirty;renderer.xr.enabled=saved.xr;renderer.setRenderTarget(saved.target)}
 }
 return{render,stats,dispose:()=>target.dispose()};
}
