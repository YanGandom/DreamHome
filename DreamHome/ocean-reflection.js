import * as THREE from './vendor/three.module.js';

// A clipped mirror pass captures the actual coast and buildings above the waterline.
export function createOceanReflection(scene,water,material){
 const target=new THREE.WebGLRenderTarget(384,384,{depthBuffer:true}),mirror=new THREE.PerspectiveCamera();
 const clip=new THREE.Plane(new THREE.Vector3(0,1,0),.90),look=new THREE.Vector3(),matrix=new THREE.Matrix4();
 const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 let frame=0,ready=false;const previous=new THREE.Vector3(Infinity,Infinity,Infinity),direction=new THREE.Vector3();
 material.uniforms.reflectionMap={value:target.texture};material.uniforms.reflectionMatrix={value:new THREE.Matrix4()};material.uniforms.reflectionReady={value:0};
 function render(renderer,camera){
  if(!renderer.setRenderTarget||camera.position.y<=water.position.y)return;
  const forward=camera.getWorldDirection(new THREE.Vector3());
  if(ready&&++frame%5!==0&&previous.distanceToSquared(camera.position)<.002&&direction.distanceToSquared(forward)<.00001)return;
  previous.copy(camera.position);direction.copy(forward);
  mirror.copy(camera);mirror.position.y=2*water.position.y-camera.position.y;
  look.copy(camera.position).add(forward);look.y=2*water.position.y-look.y;
  mirror.up.copy(camera.up);mirror.up.y*=-1;mirror.lookAt(look);mirror.updateMatrixWorld(true);
  matrix.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);material.uniforms.reflectionMatrix.value.copy(matrix);
  const saved={target:renderer.getRenderTarget(),clipping:renderer.clippingPlanes,shadow:renderer.shadowMap.autoUpdate,visible:water.visible,xr:renderer.xr.enabled};
  try{water.visible=false;renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.clippingPlanes=[clip];renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);ready=true;material.uniforms.reflectionReady.value=1}
  finally{water.visible=saved.visible;renderer.clippingPlanes=saved.clipping;renderer.shadowMap.autoUpdate=saved.shadow;renderer.xr.enabled=saved.xr;renderer.setRenderTarget(saved.target)}
 }
 return{render,dispose:()=>target.dispose()};
}
