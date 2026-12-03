import * as THREE from './vendor/three.module.js';
export function coastFactor(a){return 1+.085*Math.sin(3*a+.4)+.055*Math.cos(5*a-1.1)+.035*Math.sin(7*a+.7)}
// Depth follows the terrain shelves. The reef remains readable through the lagoon.
export function createOceanMaterial(width,depth){return new THREE.ShaderMaterial({
 name:'LagoonWater',transparent:true,depthWrite:false,side:THREE.FrontSide,
 uniforms:{time:{value:0},islandSize:{value:new THREE.Vector2(width/2,depth/2)},daylight:{value:1}},
 vertexShader:`
 uniform float time;varying vec3 worldPos;
 void main(){vec4 world=modelMatrix*vec4(position,1.0);
 world.y+=sin(dot(world.xz,vec2(.52,.31))+time*.72)*.024+sin(dot(world.xz,vec2(-.27,.68))-time*.58)*.018;
 worldPos=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}
 `,fragmentShader:`
 uniform float time;uniform vec2 islandSize;uniform float daylight;varying vec3 worldPos;
 uniform sampler2D reflectionMap;uniform mat4 reflectionMatrix;uniform float reflectionReady;
 float coast(float a){return 1.0+.085*sin(3.0*a+.4)+.055*cos(5.0*a-1.1)+.035*sin(7.0*a+.7);}
 float bed(float r){
 if(r<1.1)return mix(.13,-.3,clamp((r-1.0)/.1,0.0,1.0));
 if(r<1.23)return mix(-.3,-1.35,(r-1.1)/.13);
 if(r<1.45)return mix(-1.35,-3.2,(r-1.23)/.22);
 if(r<2.0)return mix(-3.2,-7.5,(r-1.45)/.55);
 return mix(-7.5,-16.0,clamp((r-2.0)/2.0,0.0,1.0));}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){
 vec2 p=worldPos.xz,q=p/islandSize;float r=length(q)/coast(atan(q.y,q.x));
 float depth=max(0.0,worldPos.y-bed(r));if(depth<.005)discard;
 vec2 slope=vec2(.52,.31)*cos(dot(p,vec2(.52,.31))+time*.72)*.024+vec2(-.27,.68)*cos(dot(p,vec2(-.27,.68))-time*.58)*.018;
 vec2 drift=p*1.3+vec2(time*.15,-time*.11);
 slope+=vec2(noise(drift+vec2(.12,0))-noise(drift-vec2(.12,0)),noise(drift+vec2(0,.12))-noise(drift-vec2(0,.12)))*.20;
 vec3 n=normalize(vec3(-slope.x,1.0,-slope.y)),view=normalize(cameraPosition-worldPos);
 float facing=max(dot(n,view),0.0),fresnel=.025+.975*pow(1.0-facing,5.0);
 float opticalDepth=depth/max(.36,facing);
 vec3 color=mix(vec3(.075,.48,.43),vec3(.025,.29,.36),1.0-exp(-depth*.18));
 color=mix(color,vec3(.012,.095,.19),smoothstep(4.0,13.0,depth));color*=.95+.05*noise(p*.22+time*.012);
 float opacity=clamp(.08+(1.0-exp(-opticalDepth*.105))*.85+fresnel*.25,.08,.96);
 vec4 reflected=reflectionMatrix*vec4(worldPos,1.0);vec2 uv=reflected.xy/max(reflected.w,.001)+n.xz*.018;
 float valid=step(0.0,uv.x)*step(uv.x,1.0)*step(0.0,uv.y)*step(uv.y,1.0)*reflectionReady;
 vec3 sky=mix(vec3(.20,.43,.55),vec3(.65,.81,.86),pow(facing,.4));
 vec3 reflection=mix(sky,texture2D(reflectionMap,clamp(uv,vec2(.002),vec2(.998))).rgb,valid);
 color*=mix(.25,1.0,daylight);color=mix(color,reflection,clamp(.06+fresnel*.78,.0,.84));
 vec3 halfway=normalize(normalize(vec3(-.4,1.0,.5))+view);
 float spec=pow(max(dot(n,halfway),0.0),190.0)*.32+pow(max(dot(n,halfway),0.0),34.0)*.025;
 color+=vec3(1.0,.94,.77)*spec*daylight;
 // Broken wash advances shoreward and dissolves instead of outlining the island.
 float wash=fract(time*.115),wash2=fract(time*.115+.5),variation=(noise(p*1.6+time*.04)-.5)*.12;
 float foam=exp(-pow((depth-(.54-wash*.48)+variation)/.065,2.0))*sin(wash*3.14159);
 foam+=exp(-pow((depth-(.54-wash2*.48)+variation)/.055,2.0))*sin(wash2*3.14159)*.5;
 foam*=smoothstep(.22,.75,noise(p*3.7+vec2(time*.06,-time*.04)))*.7;
 color=mix(color,vec3(.79,.91,.85)*mix(.32,1.0,daylight),foam);opacity=max(opacity,foam*.8);
 // Fade into the scene's distant atmosphere before the finite water mesh ends.
 opacity*=1.0-smoothstep(62.0,82.0,length(cameraPosition-worldPos));
 gl_FragColor=vec4(color,opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})}
