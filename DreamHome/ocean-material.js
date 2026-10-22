import * as THREE from './vendor/three.module.js';
export function coastFactor(a){return 1+.085*Math.sin(3*a+.4)+.055*Math.cos(5*a-1.1)+.035*Math.sin(7*a+.7)}
export function createOceanMaterial(width,depth){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:{value:0},islandSize:{value:new THREE.Vector2(width/2,depth/2)},daylight:{value:1}},vertexShader:`
 varying vec3 worldPos;
 void main(){vec4 world=modelMatrix*vec4(position,1.0);worldPos=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}
 `,fragmentShader:`
 uniform float time;uniform vec2 islandSize;uniform float daylight;varying vec3 worldPos;
 uniform sampler2D reflectionMap;uniform mat4 reflectionMatrix;uniform float reflectionReady;
 float coast(float a){return 1.0+.085*sin(3.0*a+.4)+.055*cos(5.0*a-1.1)+.035*sin(7.0*a+.7);}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){
 vec2 q=worldPos.xz/islandSize;float a=atan(q.y,q.x),r=length(q)/coast(a);
 float depthMix=smoothstep(1.18,2.5,r);
 // Warm green shallows give way to a visibly denser blue offshore, like the island reference.
 vec3 shallow=vec3(.20,.48,.30),lagoon=vec3(.025,.30,.40),deep=vec3(.012,.095,.235);
 vec3 color=mix(shallow,lagoon,smoothstep(1.16,1.65,r));color=mix(color,deep,smoothstep(1.55,2.8,r));
 vec2 p=worldPos.xz;float w1=sin(p.x*1.7+p.y*.8+time*1.1),w2=cos(p.x*.7-p.y*2.2-time*.9);
 float ripple1=sin(dot(p,vec2(3.7,1.9))+time*1.7),ripple2=sin(dot(p,vec2(-2.4,4.3))-time*1.3);
 vec3 n=normalize(vec3(-.18*w1-.045*ripple1,1.0,-.17*w2-.045*ripple2));vec3 view=normalize(cameraPosition-worldPos);
 float fresnel=pow(1.0-max(dot(n,view),0.0),4.0);float shine=pow(max(dot(reflect(-normalize(vec3(-.4,1.0,.5)),n),view),0.0),90.0);
 float caustic=pow(max(0.0,sin(p.x*3.1+sin(p.y*2.5+time))+cos(p.y*3.4-time*.7)-1.35),3.0);
 color+=vec3(.13,.22,.17)*caustic*(1.0-depthMix)*.7;color=mix(color,vec3(.65,.86,.90),fresnel*.38);color+=shine*.5;
 // Two soft, broken wave fronts move shoreward rather than drawing a rigid outline.
 float cycle=fract(time*.16),cycle2=fract(time*.16+.5);
 float shore=exp(-pow((r-(1.245-cycle*.075)-sin(a*13.0+time*.4)*.004)*150.0,2.0))*sin(cycle*3.14159);
 shore+=exp(-pow((r-(1.245-cycle2*.075)-sin(a*17.0-time*.3)*.004)*150.0,2.0))*sin(cycle2*3.14159)*.65;
 float lace=.4+.6*smoothstep(-.5,.8,sin(a*48.0+sin(a*19.0)+time*.5));
 color=mix(color,vec3(.79,.90,.82),clamp(shore*lace*.72,0.0,.8));
 // Scattered elongated highlights remain readable even from the game's high camera.
 vec2 waveUV=vec2(p.x*.75+p.y*.22,p.y*1.7)+vec2(time*.09,time*.035);
 vec2 cell=floor(waveUV),local=fract(waveUV)-.5;float seed=hash(cell);
 float streak=exp(-pow(local.x/.32,2.0)-pow((local.y-sin(local.x*5.0+seed*6.28)*.045)/.045,2.0));
 streak*=smoothstep(.72,.92,seed)*(.4+.6*pow(.5+.5*sin(time*1.1+seed*30.0),2.0))*smoothstep(1.25,1.48,r);
 color+=vec3(.18,.28,.29)*streak;
 vec4 reflected=reflectionMatrix*vec4(worldPos,1.0);vec2 reflectionUV=reflected.xy/max(reflected.w,.001)+n.xz*.012;
 float validReflection=step(0.0,reflectionUV.x)*step(reflectionUV.x,1.0)*step(0.0,reflectionUV.y)*step(reflectionUV.y,1.0)*reflectionReady;
 vec3 reflection=texture2D(reflectionMap,clamp(reflectionUV,vec2(.002),vec2(.998))).rgb;
 float reflectance=(.14+fresnel*.55)*validReflection;
 color*=mix(.24,1.0,daylight);color=mix(color,reflection,reflectance);
 float opacity=mix(.64,.995,smoothstep(1.18,2.25,r));opacity=max(opacity,shore*.80);
 gl_FragColor=vec4(color,opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})}
