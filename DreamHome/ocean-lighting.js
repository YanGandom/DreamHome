// Shared illumination for the sea floor, instanced coral and animated animals.
export function installOceanLighting(materials,uniforms){
 for(const material of materials){
  if(!material.isMeshStandardMaterial)continue;
  material.onBeforeCompile=shader=>{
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
    float oceanCaustic(vec2 p){
     p=p*1.15+vec2(sin(p.y*.91+oceanTime*.32),cos(p.x*.73-oceanTime*.27))*.45;
     vec2 cell=floor(p),f=fract(p);float nearest=8.0,second=8.0;
     for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 g=vec2(float(x),float(y)),id=cell+g;
      vec2 h=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5453);
      vec2 offset=.5+.32*sin(oceanTime*.42+6.28318*h);
      float d=length(g+offset-f);
      if(d<nearest){second=nearest;nearest=d;}else second=min(second,d);
     }
     return (1.0-smoothstep(.015,.12,second-nearest))*.48;
    }
   `+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float oceanDepth=max(0.0,-.88-oceanWorldPosition.y);
    float submerged=smoothstep(0.0,.18,oceanDepth);
    outgoingLight*=mix(vec3(1.0),exp(-oceanDepth*vec3(.080,.025,.018)),submerged);
    float caustic=oceanCaustic(oceanWorldPosition.xz+oceanWorldPosition.y*.13);
    outgoingLight+=diffuseColor.rgb*vec3(.30,.43,.38)*caustic*exp(-oceanDepth*.14)*submerged*oceanDaylight;
    outgoingLight=mix(outgoingLight,vec3(.025,.16,.20)*mix(.22,1.0,oceanDaylight),(1.0-exp(-oceanDepth*.045))*submerged);
    float wet=(1.0-smoothstep(-.78,-.55,oceanWorldPosition.y))*(1.0-submerged);
    outgoingLight*=1.0-wet*.15;
    #include <opaque_fragment>
   `);
  };
  material.customProgramCacheKey=()=> 'ocean-underwater-light-v1';material.needsUpdate=true;
 }
}
