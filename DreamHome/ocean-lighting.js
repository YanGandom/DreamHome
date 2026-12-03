import {getCausticTexture} from './ocean-caustics.js';
// Shared illumination for the sea floor, instanced coral and animated animals.
export function installOceanLighting(materials,uniforms){
 for(const material of materials){
  if(!material.isMeshStandardMaterial)continue;
  material.onBeforeCompile=shader=>{
   shader.uniforms.oceanCaustics={value:getCausticTexture()};
   shader.uniforms.oceanTime=uniforms.time;shader.uniforms.oceanDaylight=uniforms.daylight;
   shader.vertexShader='varying vec3 oceanWorldPosition;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 oceanPosition=vec4(transformed,1.0);
    #ifdef USE_INSTANCING
      oceanPosition=instanceMatrix*oceanPosition;
    #endif
    oceanWorldPosition=(modelMatrix*oceanPosition).xyz;
   `);
   shader.fragmentShader=`
    uniform float oceanTime;uniform float oceanDaylight;varying vec3 oceanWorldPosition;
    uniform sampler2D oceanCaustics;
    float oceanCaustic(vec2 p){
     vec2 uv=p*.14375;
     vec2 warp=vec2(sin(p.y*.7+oceanTime*.32),cos(p.x*.8-oceanTime*.27))*.035;
     float a=texture2D(oceanCaustics,uv+warp+vec2(oceanTime*.008,-oceanTime*.005)).r;
     float b=texture2D(oceanCaustics,uv.yx*1.13-warp+vec2(-oceanTime*.006,oceanTime*.009)).r;
     return a*.65+b*.35;
    }
   `+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float oceanDepth=max(0.0,-.88-oceanWorldPosition.y);
    float submerged=smoothstep(0.0,.18,oceanDepth);
    if(oceanDepth>0.0){
    outgoingLight*=mix(vec3(1.0),exp(-oceanDepth*vec3(.080,.025,.018)),submerged);
    float caustic=oceanCaustic(oceanWorldPosition.xz+oceanWorldPosition.y*.13);
    outgoingLight+=diffuseColor.rgb*vec3(.30,.43,.38)*caustic*exp(-oceanDepth*.14)*submerged*oceanDaylight;
    outgoingLight=mix(outgoingLight,vec3(.025,.16,.20)*mix(.22,1.0,oceanDaylight),(1.0-exp(-oceanDepth*.045))*submerged);
    }
    float wet=(1.0-smoothstep(-.78,-.55,oceanWorldPosition.y))*(1.0-submerged);
    outgoingLight*=1.0-wet*.15;
    #include <opaque_fragment>
   `);
   if(material.userData.rayWingTime){
    shader.uniforms.rayWingTime=material.userData.rayWingTime;
    shader.vertexShader='uniform float rayWingTime;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float wingU=max(0.0,(abs(position.x)-.22)/1.65);
     transformed.y+=sin(rayWingTime-wingU*2.2)*wingU*wingU*.40;`);
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
     float normalU=max(0.0,(abs(position.x)-.22)/1.65);
     float slope=(2.0*normalU*sin(rayWingTime-normalU*2.2)-2.2*normalU*normalU*cos(rayWingTime-normalU*2.2))*.40/1.65*sign(position.x);
     objectNormal=normalize(vec3(objectNormal.x-slope*objectNormal.y,objectNormal.yz));`);
   }
  };
  material.customProgramCacheKey=()=> 'ocean-underwater-light-v2'+(material.userData.rayWingTime?'-wing':'');material.needsUpdate=true;
 }
}
