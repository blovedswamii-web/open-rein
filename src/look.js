const lin=h=>{const c=new THREE.Color(h).convertSRGBToLinear();return [c.r,c.g,c.b]};
function decodeMesh(m){const s=atob(m.d),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);const n=m.nv,B=u.buffer;let o=0;
  const q=new Uint16Array(B.slice(o,o+=n*6)),oc=new Int8Array(B.slice(o,o+=n*2)),info=new Uint8Array(B.slice(o,o+=n*m.na));let si=null,sw=null;if(m.skin){si=new Uint8Array(B.slice(o,o+=n*4));sw=new Uint8Array(B.slice(o,o+=n*4))}
  const idx=new Uint16Array(B.slice(o,o+=m.nt*6)),pos=new Float32Array(n*3),nor=new Float32Array(n*3);for(let i=0;i<n*3;i++)pos[i]=m.lo[i%3]+q[i]*m.sc[i%3];
  for(let i=0;i<n;i++){let x=oc[i*2]/127,y=oc[i*2+1]/127,z=1-Math.abs(x)-Math.abs(y);if(z<0){const a=(1-Math.abs(y))*(x>=0?1:-1);y=(1-Math.abs(x))*(y>=0?1:-1);x=a}const l=Math.hypot(x,y,z)||1;nor[i*3]=x/l;nor[i*3+1]=y/l;nor[i*3+2]=z/l}
  return {n,pos,nor,info,na:m.na,si,sw,idx}}
const NOISE_GLSL=`
float h31(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.5+n3(p*2.1+3.1)*.28+n3(p*4.3+7.7)*.15+n3(p*9.1)*.07;}
vec2 cell(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),o=vec3(h31(i+g),h31(i+g+31.7),h31(i+g+67.3));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
const vS=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],vN=a=>{const l=Math.hypot(a[0],a[1],a[2])||1e-6;return [a[0]/l,a[1]/l,a[2]/l]},vX=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],vD=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],vA=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
/* ---------- light: low sun down the western lake, one atmosphere shared by sky, haze and reflections ---------- */
const SUN=new THREE.Vector3(-.74,.50,.46).normalize(),SV=`vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)})`;
const ATM_GLSL=`
vec3 atm(vec3 d){float y=max(d.y,0.),s=max(dot(d,${SV}),0.);
 vec3 c=mix(vec3(.62,.72,.82),mix(vec3(.20,.42,.82),vec3(.055,.165,.50),smoothstep(.12,.85,y)),1.-exp(-y*5.2));
 float low=exp(-y*3.4);c+=vec3(1.,.66,.34)*(pow(s,5.)*.30*low+pow(s,24.)*.40);c=mix(c,c*vec3(1.06,.99,.90),low*.6);return c*1.08;}
`;
{const C=THREE.ShaderChunk;
 C.common+='\nvec3 camPosV_(){return -(viewMatrix[3].xyz*mat3(viewMatrix));}\n#define cameraPosition camPosV_()\n';
 C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';C.fog_vertex='#ifdef USE_FOG\nvFogW=mvPosition.xyz*mat3(viewMatrix);\n#endif';
 C.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogW;\n#ifndef ATM_IN\n#define ATM_IN\n'+ATM_GLSL+`#endif
vec3 haze(vec3 c){float dist=length(vFogW);vec3 d=vFogW/max(dist,.001);float hs=420.,dy=vFogW.y/hs,k=abs(dy)>.001?(1.-exp(-dy))/dy:1.;float t=dist*exp(-max(cameraPosition.y,0.)/hs)*k;vec3 ext=exp(-t*fogDensity*vec3(.72,1.,1.55));vec3 hd=normalize(vec3(d.x,max(d.y,.0)*.35+.015,d.z));return c*ext+atm(hd)*(1.-ext);}
#endif`;
 C.fog_fragment='';C.tonemapping_fragment='#ifdef USE_FOG\ngl_FragColor.rgb=haze(gl_FragColor.rgb);\n#endif\n'+C.tonemapping_fragment;
 // sun shadow: a sharp map round the horse, a wide one for the valley, and cloud shadows drifting over both
 C.shadowmap_pars_fragment=C.shadowmap_pars_fragment+`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
float cn_h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float cn_n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cn_h(i),cn_h(i+vec2(1,0)),f.x),mix(cn_h(i+vec2(0,1)),cn_h(i+vec2(1,1)),f.x),f.y);}
#ifdef QUICK_SHADOW
float qsh(sampler2D m,vec2 sz,float b,vec4 c){vec2 o=.75/sz;float z=c.z+b;return c.z>1.||min(min(c.x,c.y),min(1.-c.x,1.-c.y))<0.?1.:(texture2DCompare(m,c.xy+o*vec2(-1.,-.4),z)+texture2DCompare(m,c.xy+o*vec2(.4,-1.),z)+texture2DCompare(m,c.xy+o*vec2(1.,.4),z)+texture2DCompare(m,c.xy+o*vec2(-.4,1.),z))*.25;}
#define getShadow(m,s,b,r,c) qsh(m,s,b,c)
#endif
float sunShadow(){vec3 c=vDirectionalShadowCoord[0].xyz;vec2 e=min(c.xy,1.-c.xy);float n=smoothstep(.0,.06,min(e.x,e.y))*step(c.z,1.),s0=1.,s1=1.;
 if(n>0.)s0=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
 if(n<1.)s1=getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]);
 float s=mix(s1,s0,n);
 #ifdef USE_FOG
 vec3 w=cameraPosition+vFogW;vec2 q=(w.xz-w.y*vec2(${(SUN.x/SUN.y).toFixed(3)},${(SUN.z/SUN.y).toFixed(3)}))*.0021+fogColor.r*vec2(.011,.005);float cl=cn_n(q)*.6+cn_n(q*2.3+4.)*.3+cn_n(q*5.1)*.1;s*=1.-.62*smoothstep(.52,.70,cl);
 #endif
 return s;}
#else
float sunShadow(){return 1.;}
#endif
`;
 C.shadowmask_pars_fragment='float getShadowMask(){\n#ifdef USE_SHADOWMAP\nreturn receiveShadow?sunShadow():1.;\n#else\nreturn 1.;\n#endif\n}';
 const a=C.lights_fragment_begin,i=a.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),j=a.indexOf('#pragma unroll_loop_end',i),k=a.indexOf('#endif',j)+6;
 C.lights_fragment_begin=a.slice(0,i)+`#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 DirectionalLight directionalLight=directionalLights[0];getDirectionalDirectLightIrradiance(directionalLight,geometry,directLight);
 #ifdef USE_SHADOWMAP
 directLight.color*=receiveShadow?sunShadow():1.;
 #endif
 RE_Direct(directLight,geometry,material,reflectedLight);
#endif`+a.slice(k);
 // fog varyings have to exist before the shadow code reads them
 for(const n of ['meshlambert','meshphysical','meshphong']){const s=THREE.ShaderLib[n]||0;const f=THREE.ShaderChunk[n+'_frag'];if(f&&f.indexOf('#include <fog_pars_fragment>')>f.indexOf('#include <shadowmap_pars_fragment>')){const g=f.replace('#include <fog_pars_fragment>','').replace('#include <shadowmap_pars_fragment>','#include <fog_pars_fragment>\n#include <shadowmap_pars_fragment>');THREE.ShaderChunk[n+'_frag']=g}}
 for(const [l,n] of [['lambert','meshlambert'],['physical','meshphysical'],['standard','meshphysical'],['phong','meshphong']])if(THREE.ShaderLib[l])THREE.ShaderLib[l].fragmentShader=THREE.ShaderChunk[n+'_frag'];
}
scene.fog=new THREE.FogExp2(0x000000,.000155);
const L=o=>{const p=Object.assign({},o);delete p.flatShading;if(typeof p.color==='number')p.color=new THREE.Color(p.color).convertSRGBToLinear();return new THREE.MeshLambertMaterial(p)};
scene.add(new THREE.HemisphereLight(new THREE.Color(.44,.60,.90),new THREE.Color(.26,.25,.13),.95));
const sun=new THREE.DirectionalLight(new THREE.Color(1,.83,.60),3.3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:170});sun.shadow.bias=-.0004;sun.shadow.normalBias=.018;sun.shadow.radius=1.6;scene.add(sun,sun.target);
const sunFar=new THREE.DirectionalLight(0x000000,0);sunFar.castShadow=true;sunFar.shadow.mapSize.set(2048,2048);Object.assign(sunFar.shadow.camera,{left:-190,right:190,top:190,bottom:-190,near:10,far:900});sunFar.shadow.bias=-.0012;sunFar.shadow.normalBias=.25;sunFar.shadow.autoUpdate=false;scene.add(sunFar,sunFar.target);let sfAt=[1e9,0];
function farShadow(x,y,z){if(Math.hypot(x-sfAt[0],z-sfAt[1])<45)return;sfAt=[x,z];sunFar.target.position.set(x,y,z);sunFar.position.set(x+SUN.x*430,y+SUN.y*430,z+SUN.z*430);sunFar.shadow.needsUpdate=true}
const skyU={uTime:{value:0}};
const SKY_F=`uniform float uTime;varying vec3 vD;
 float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float a=0.,m=.5;for(int i=0;i<6;i++){a+=vn(p)*m;p=mat2(.8,.6,-.6,.8)*p*2.03+vec2(1.7,9.2);m*=.5;}return a;}`+ATM_GLSL+`
 void main(){vec3 d=normalize(vD);float y=d.y,s=max(dot(d,${SV}),0.);vec3 col=atm(normalize(vec3(d.x,max(y,.0),d.z)));
  if(y>0.){vec2 p=d.xz/(y+.055),w=vec2(uTime*.0045,uTime*.002);
   // high cirrus
   float ci=fb(p*vec2(.55,1.9)+w*.6+3.);col=mix(col,vec3(1.05,1.02,.98)+vec3(.5,.3,.12)*pow(s,8.),smoothstep(.50,.86,ci)*.42*smoothstep(.02,.25,y));
   // cumulus, lit from the side of the sun
   vec2 q=p*.62+w;float n=fb(q),c=smoothstep(.52,.70,n);vec2 l=normalize(${SV}.xz)*.09;float sh=clamp((fb(q+l)-n)*3.4+.42+(n-.6)*1.1,0.,1.);
   vec3 lit=vec3(1.75,1.55,1.28)+vec3(1.4,.9,.4)*pow(s,10.),drk=vec3(.42,.50,.64);vec3 cc=mix(lit,drk,sh);cc=mix(col*1.05,cc,smoothstep(.0,.30,y+.06));col=mix(col,cc,c*smoothstep(.0,.10,y));col+=vec3(1.3,.85,.45)*pow(s,40.)*(1.-c)*.5;}
  col+=vec3(26.,20.,13.)*smoothstep(.99965,.99990,s);
  gl_FragColor=vec4(col,1.);
#include <encodings_fragment>
}`;
const skyMat=new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,fog:false,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999995;}',fragmentShader:SKY_F});
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(5000,40,20),skyMat);skyDome.renderOrder=10;skyDome.frustumCulled=false;scene.add(skyDome);
try{const es=new THREE.Scene(),d=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,vertexShader:skyMat.vertexShader,fragmentShader:SKY_F.replace('col+=vec3(26.,20.,13.)','col+=vec3(0.)')}));es.add(d);const gd=new THREE.Mesh(new THREE.CircleGeometry(800,24),new THREE.MeshBasicMaterial({color:new THREE.Color(.13,.15,.055),side:THREE.DoubleSide,fog:false}));gd.rotation.x=-Math.PI/2;gd.position.y=-2;es.add(gd);
  const pm=new THREE.PMREMGenerator(renderer),en=renderer.outputEncoding;scene.environment=pm.fromScene(es,.02,1,2000).texture;renderer.outputEncoding=en;pm.dispose()}catch(e){console.log('env',e.message)}
/* ---------- lens: HDR frame, bloom, sun shafts, filmic tone curve, grade ---------- */
const POST={on:false,scale:1,rt:null,b:[],exposure:.92};
{const gl=renderer.getContext(),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),sc=new THREE.Scene(),oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);q.frustumCulled=false;sc.add(q);POST.ok=renderer.capabilities.isWebGL2&&!!gl.getExtension('EXT_color_buffer_float');
 const V='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',M=(u,f)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:V,fragmentShader:'varying vec2 vUv;\n'+f,depthTest:false,depthWrite:false,fog:false});
 const down=M({t:{value:null},px:{value:new THREE.Vector2()},th:{value:0}},`uniform sampler2D t;uniform vec2 px;uniform float th;vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(24.));}void main(){vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.6,l);}gl_FragColor=vec4(c,1.);}`);
 const upm=M({t:{value:null},u:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t,u;uniform vec2 px;vec3 s(vec2 o){return texture2D(t,vUv+o*px).rgb;}void main(){vec3 c=(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*.125;gl_FragColor=vec4(texture2D(u,vUv).rgb+c*.85,1.);}`);
 const shm=M({b:{value:null},sp:{value:new THREE.Vector3()}},`uniform sampler2D b;uniform vec3 sp;void main(){vec3 r=vec3(0.);vec2 d=(sp.xy-vUv)/22.,q=vUv;float w=1.;for(int i=0;i<22;i++){q+=d;r+=min(texture2D(b,q).rgb,vec3(3.))*w;w*=.93;}gl_FragColor=vec4(r,1.);}`);
 const fin=M({sh:{value:null},t:{value:null},b:{value:null},ex:{value:1},sp:{value:new THREE.Vector3()},time:{value:0},asp:{value:1},px:{value:new THREE.Vector2()},spd:{value:0}},`uniform sampler2D t,b,sh;uniform float ex,time,asp,spd;uniform vec3 sp;uniform vec2 px;
 vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,d=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/d),0.,1.);}
 void main(){vec2 c=vUv-.5;vec3 e1=texture2D(t,vUv+vec2(px.x,0.)).rgb,e2=texture2D(t,vUv-vec2(px.x,0.)).rgb,e3=texture2D(t,vUv+vec2(0.,px.y)).rgb,e4=texture2D(t,vUv-vec2(0.,px.y)).rgb,e0=texture2D(t,vUv).rgb,bl=(e1+e2+e3+e4)*.25;
  // sharp upscale to the display: Catmull-Rom, held within the neighbouring colours so edges do not ring
  vec2 sp_=vUv/px,t1=floor(sp_-.5)+.5,f=sp_-t1,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,p0=(t1-1.)*px,p3=(t1+2.)*px,p12=(t1+w2/w12)*px;
  vec3 col=(texture2D(t,vec2(p12.x,p0.y)).rgb*w12.x*w0.y+texture2D(t,vec2(p0.x,p12.y)).rgb*w0.x*w12.y+texture2D(t,p12).rgb*w12.x*w12.y+texture2D(t,vec2(p3.x,p12.y)).rgb*w3.x*w12.y+texture2D(t,vec2(p12.x,p3.y)).rgb*w12.x*w3.y)/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y);
  vec3 lo=min(e0,min(min(e1,e2),min(e3,e4))),hi=max(e0,max(max(e1,e2),max(e3,e4)));col=clamp(col,lo,hi);col=max(col+(col-min(bl,vec3(6.)))*.28,0.);
  col+=texture2D(b,vUv).rgb*.055;
  if(sp.z>0.)col+=texture2D(sh,vUv).rgb*.0052*sp.z*vec3(1.,.86,.66);
  col*=ex*(1.-dot(c*vec2(1.,.85),c)*.62);col=aces(col);
  // grade: warm lights, cooler shadows, a little more colour in the mids
  float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,1.12);col=mix(col*vec3(.955,.99,1.055),col*vec3(1.035,1.005,.95),smoothstep(.05,.65,l));
  col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));float g=fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(12.9898,78.233)))*43758.5453)-.5;col+=g*.018*(1.-l*.6);gl_FragColor=vec4(col,1.);}`);
 const sz=new THREE.Vector2(),sv=new THREE.Vector3();const run=(m,rt)=>{q.material=m;renderer.setRenderTarget(rt);renderer.render(sc,oc)};
 POST.render=(scene,cam,time)=>{renderer.getDrawingBufferSize(sz);if(!POST.ok){renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;renderer.setRenderTarget(null);renderer.render(scene,cam);return}
  sz.x=Math.max(16,Math.round(sz.x*POST.scale));sz.y=Math.max(16,Math.round(sz.y*POST.scale));
  if(!POST.rt||POST.rt.width!==sz.x||POST.rt.height!==sz.y||POST.ms!==POST.want){if(POST.rt)POST.rt.dispose();POST.b.forEach(r=>r.dispose());POST.ms=POST.want;const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type:THREE.HalfFloatType};POST.rt=POST.want?new THREE.WebGLMultisampleRenderTarget(sz.x,sz.y,o):new THREE.WebGLRenderTarget(sz.x,sz.y,o);if(POST.want)POST.rt.samples=4;POST.b=[];let w=sz.x,h=sz.y;for(let i=0;i<6;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);POST.b.push(new THREE.WebGLRenderTarget(w,h,Object.assign({depthBuffer:false},o)));if(i<5)POST.b.push(new THREE.WebGLRenderTarget(w,h,Object.assign({depthBuffer:false},o)))}}
  const en=renderer.outputEncoding;renderer.setRenderTarget(POST.rt);renderer.clear();renderer.render(scene,cam);renderer.outputEncoding=THREE.LinearEncoding;const au=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;const D=i=>POST.b[i*2],U=i=>POST.b[i*2+1];
  for(let i=0;i<6;i++){const s=i?D(i-1):POST.rt;down.uniforms.t.value=s.texture;down.uniforms.px.value.set(1/s.width,1/s.height);down.uniforms.th.value=i?0:.95;run(down,D(i))}
  for(let i=4;i>=0;i--){const s=i===4?D(5):U(i+1);upm.uniforms.t.value=s.texture;upm.uniforms.u.value=D(i).texture;upm.uniforms.px.value.set(1/s.width,1/s.height);run(upm,U(i))}
  sv.copy(SUN).multiplyScalar(3000).add(cam.position).project(cam);const f=sv.z<1?clamp(1.25-Math.max(Math.abs(sv.x),Math.abs(sv.y))*.75,0,1):0,u=fin.uniforms;u.sp.value.set(sv.x*.5+.5,sv.y*.5+.5,f);u.t.value=POST.rt.texture;u.b.value=U(0).texture;if(f>0){shm.uniforms.b.value=U(1).texture;shm.uniforms.sp.value.copy(u.sp.value);if(!POST.sh||POST.sh.width!==D(1).width||POST.sh.height!==D(1).height){if(POST.sh)POST.sh.dispose();POST.sh=D(1).clone()}run(shm,POST.sh);u.sh.value=POST.sh.texture}u.ex.value=POST.exposure;u.time.value=time%50;u.px.value.set(1/sz.x,1/sz.y);run(fin,null);renderer.outputEncoding=en;renderer.shadowMap.autoUpdate=au};POST.want=true}
