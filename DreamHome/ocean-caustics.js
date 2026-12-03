import * as THREE from './vendor/three.module.js';
let texture;
// Tileable Voronoi light lines, generated once rather than nine cells per screen pixel.
export function getCausticTexture(){
 if(texture)return texture;
 const size=128,cells=8,data=new Uint8Array(size*size*4),sites=[];
 for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){
  const seed=Math.sin(x*127.1+y*311.7)*43758.5453,seed2=Math.sin(x*269.5+y*183.3)*43758.5453;
  sites.push([.2+.6*(seed-Math.floor(seed)),.2+.6*(seed2-Math.floor(seed2))]);
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const px=x/size*cells,py=y/size*cells,cx=Math.floor(px),cy=Math.floor(py);let a=10,b=10;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const s=sites[((cy+j+cells)%cells)*cells+(cx+i+cells)%cells],d=Math.hypot(cx+i+s[0]-px,cy+j+s[1]-py);
   if(d<a){b=a;a=d}else b=Math.min(b,d);
  }
  const v=Math.round(255*(1-THREE.MathUtils.smoothstep(b-a,.015,.12))*.48),k=(y*size+x)*4;
  data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;
 }
 texture=new THREE.DataTexture(data,size,size);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
}
