(function(){
'use strict';
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, frac=x=>x-Math.floor(x);
const sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const TAU=Math.PI*2, G=9.81;
let seed=20261116;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

const mixc=(a,b,t)=>{t=clamp(t,0,1);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
/* ---------- world: a flat valley floor between two lakes, after the Bödeli at Interlaken ---------- */
const ARENA={x0:-30,x1:30,z0:-10,z1:10},WATER=-.35;
const riverZ=x=>-158+13*Math.sin(x*.011);
const BRX=100,deckY=z=>.2+1.55*Math.sin(Math.PI*clamp((z+170)/44,0,1));
function vnoise(x,z){const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf),h=(a,b)=>{const t=Math.sin(a*127.1+b*311.7)*43758.5453;return t-Math.floor(t)};
  return lerp(lerp(h(xi,zi),h(xi+1,zi),u),lerp(h(xi,zi+1),h(xi+1,zi+1),u),v)*2-1}
const fbm=(x,z)=>vnoise(x/190,z/190)*26+vnoise(x/70+9,z/70+3)*10+vnoise(x/24+5,z/24+7)*3.2;
// sharp-crested noise for alpine ridges and arêtes
function ridged(x,z){let a=0,amp=.55,f=1,w=1;for(let o=0;o<5;o++){let n=1-Math.abs(vnoise(x*f,z*f));n*=n;a+=n*amp*w;w=clamp(n*1.8,0,1);amp*=.5;f*=2.07}return a}
const wallR=d=>d<=0?0:1250*(1-Math.exp(-d/1250));
// the big three seen south through the gap: Jungfrau in the middle, Mönch and Eiger to the east, and a western shoulder
const PEAKS=[[95,3500,2900,1750],[1000,3250,2700,1500],[1850,3000,2750,1450],[-950,3800,2350,1500]];
// the landscape: flat valley floor, river, two long lakes, and walls that climb into ridged, snow-capped ranges
function groundH(x,z){
  let h=(2.3+1.5*Math.sin(x*.021+1.3)*Math.cos(z*.026)+.6*Math.sin(x*.05+z*.04))*sm((z-95)/45);
  const ax=Math.abs(x),wid=Math.max(0,ax-600)*.2;
  const dn=-z-(222+wid+18*Math.sin(x*.007)+vnoise(x/120,3.3)*12);
  if(dn>0)h+=wallR(dn)*(.9+.2*Math.sin(x*.004+.5))*(.8+.2*sm(dn/120))+fbm(x,z)*sm(dn/80);
  const ds=z-(225+wid+26*Math.sin(x*.006+1)+vnoise(x/110,8.1)*12),gap=1-.93*Math.exp(-Math.pow((x-95)/(115+Math.max(0,ds)*.3),2));
  if(ds>0)h+=(wallR(ds)*(.66+.2*Math.sin(x*.005))*(.75+.25*sm(ds/120))+fbm(x+500,z)*sm(ds/80))*gap;
  const ew=ax-(5200+300*vnoise(z/700,1.7));if(ew>0)h+=wallR(ew)*.9+fbm(x,z+900)*sm(ew/80);
  const dm=Math.max(dn,ds,ew);
  if(dm>150){const k=sm((dm-150)/1700)*(.55+.45*(vnoise(x/1600+3,z/1600)*.5+.5));h+=1500*k*ridged(x/950,z/950)*(dm===ds?gap:1)}
  if(z>1500)for(const P of PEAKS){const r=Math.hypot(x-P[0],z-P[1])/P[3];if(r<1)h+=P[2]*Math.pow(1-r,1.25)*(.78+.32*ridged(x/420+P[0]*.01,z/420))}
  const dr=Math.abs(z-riverZ(x));if(dr<16)h-=2.4*(1-sm(dr/16));
  const dw=-x-(445+28*Math.sin(z*.011));if(dw>0)h-=Math.min(7,dw*.07);
  const de=x-(455+28*Math.sin(z*.013));if(de>0)h-=Math.min(7,de*.07);
  return h;
}
// shared colouring: valley grass, then forest to the treeline, alpine meadow, rock on steep ground, snow above the snowline
function groundCol(x,z,h,s,m){
  if(h<WATER+.25)return [.26,.235,.18];
  if(h<8&&s<.3)return mixc([.100*m,.158*m,.034*m],[.150*m,.176*m,.046*m],(.5+.5*vnoise(x/38+4,z/38))*.6);
  const tl=690+60*vnoise(x/260,z/260),sl=1350+160*vnoise(x/330+7,z/330)-(z>0?220:0),tf=sm((h-tl)/90);
  let c=mixc([.038,.062,.024],[.150,.170,.062],tf);c=mixc(c,[.105,.145,.040],sm((.5-s)/.3)*.7*(1-tf));
  c=mixc(c,[.25+.03*vnoise(x/90,z/90),.235,.215],Math.max(sm((s-.85)/.5),sm((h-tl-180)/220)*.75));
  c=[c[0]*m,c[1]*m,c[2]*m];
  return mixc(c,[.80,.84,.90],sm((h-sl)/70)*(1-sm((s-1.25)/.45)*.8));
}
// height field shared by the rendered ground and the riding physics, so hooves always meet the ground you see
const GX=300,GZ=254,GW=1560,GD=1320,GDX=GW/GX,GDZ=GD/GZ,HF=new Float32Array((GX+1)*(GZ+1)),TM=new Float32Array((GX+1)*(GZ+1));
const TRAIL=[];let SUMMIT=[150,-498,0];
{// switchback trail up the north wall
 const W=[[100,-193],[62,-212],[-40,-242],[250,-272],[264,-287],[250,-302],[-40,-332],[-54,-347],[-40,-362],[250,-392],[264,-407],[250,-422],[-40,-452],[-54,-467],[-40,-482],[110,-494],[150,-498]];
 let raw=[];for(let i=0;i<W.length-1;i++){const a=W[i],b=W[i+1],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);for(let k=0;k<n;k++)raw.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}raw.push(W[W.length-1]);
 for(let i=0;i<raw.length;i++){let sx=0,sz=0,c=0;for(let k=-5;k<=5;k++){const q=raw[clamp(i+k,0,raw.length-1)];sx+=q[0];sz+=q[1];c++}TRAIL.push([sx/c,sz/c,0])}
 const nat=TRAIL.map(q=>groundH(q[0],q[1]));
 for(let i=0;i<TRAIL.length;i++){let s=0,c=0;for(let k=-14;k<=14;k++){s+=nat[clamp(i+k,0,TRAIL.length-1)];c++}const avg=s/c;
   TRAIL[i][2]=i?clamp(avg,TRAIL[i-1][2]+.02,TRAIL[i-1][2]+.17*Math.hypot(TRAIL[i][0]-TRAIL[i-1][0],TRAIL[i][1]-TRAIL[i-1][1])):0}
 const last=TRAIL[TRAIL.length-1];SUMMIT=[last[0],last[1],last[2]];
 for(let iz=0;iz<=GZ;iz++)for(let ix=0;ix<=GX;ix++){const x=-GW/2+ix*GDX,z=-GD/2+iz*GDZ;let h=groundH(x,z),w=0;
   if(x>-90&&x<300&&z>-530&&z<-186){let bd=1e9,bh=0;for(let k=0;k<TRAIL.length;k+=2){const q=TRAIL[k],d=(q[0]-x)*(q[0]-x)+(q[1]-z)*(q[1]-z);if(d<bd){bd=d;bh=q[2]}}
     bd=Math.sqrt(bd);const ds=Math.hypot(x-SUMMIT[0],z-SUMMIT[1]);if(ds<24){bd=Math.min(bd,Math.max(0,ds-11));if(ds<20)bh=SUMMIT[2]}
     w=1-sm((bd-4.5)/9);h=lerp(h,bh,w)}
   HF[iz*(GX+1)+ix]=h;TM[iz*(GX+1)+ix]=w}}
function gridAt(A,x,z){const fx=clamp((x+GW/2)/GDX,0,GX-.001),fz=clamp((z+GD/2)/GDZ,0,GZ-.001),ix=Math.floor(fx),iz=Math.floor(fz),u=fx-ix,v=fz-iz,i=iz*(GX+1)+ix,a=A[i],d=A[i+1],b=A[i+GX+1],c=A[i+GX+2];
  return u+v<=1?a+u*(d-a)+v*(b-a):c+(1-u)*(b-c)+(1-v)*(d-c)}
function terrainH(x,z){const h=gridAt(HF,x,z);return Math.abs(x-BRX)<2.9&&z>-170&&z<-126?Math.max(h,deckY(z)):h}
const onTrail=(x,z)=>gridAt(TM,x,z);
const tooSteep=(x,z)=>onTrail(x,z)<.2&&Math.hypot(gridAt(HF,x+2,z)-gridAt(HF,x-2,z),gridAt(HF,x,z+2)-gridAt(HF,x,z-2))/4>.6;
const FARM={hay:[-285,50],water:[-268,46],stall:[-300,17]};const PLACES=[],SPOTS=[],FPS=[],SPIN=[];let PERSON=null;
// a waterfall down the north wall, west of the trail, that runs on as a stream into the river
const FALL=[];let FALLB=null,FALLBB=[0,0,0,0];
{let x=-262,z=-300;for(let zz=-232;zz>-640;zz-=2)if(gridAt(HF,x,zz)>205){z=zz;break}
 FALL.push([x,z]);for(let g=0;g<700;g++){const h=gridAt(HF,x,z);let dx=0,dz=1;
   if(h>6){const gx=(gridAt(HF,x+1.5,z)-gridAt(HF,x-1.5,z))/3,gz=(gridAt(HF,x,z+1.5)-gridAt(HF,x,z-1.5))/3,gl=Math.hypot(gx,gz);if(gl>.05){dx=-gx/gl;dz=Math.max(-gz/gl,.45);const l=Math.hypot(dx,dz);dx/=l;dz/=l}}
   else if(!FALLB)FALLB=[x,z];
   x+=dx*2;z+=dz*2;FALL.push([x,z]);if(Math.abs(z-riverZ(x))<5)break}
 if(!FALLB)FALLB=FALL[FALL.length-1].slice();FALLBB=[Math.min(...FALL.map(q=>q[0]))-10,Math.max(...FALL.map(q=>q[0]))+10,Math.min(...FALL.map(q=>q[1]))-10,Math.max(...FALL.map(q=>q[1]))+10]}
function nearFall(x,z,r){if(x<FALLBB[0]||x>FALLBB[1]||z<FALLBB[2]||z>FALLBB[3])return false;for(let i=0;i<FALL.length;i++){const q=FALL[i];if((q[0]-x)*(q[0]-x)+(q[1]-z)*(q[1]-z)<r*r)return true}return false}

const inArena=(x,z)=>x>ARENA.x0&&x<ARENA.x1&&z>ARENA.z0&&z<ARENA.z1;
const onGravel=(x,z)=>x>-422&&x<430&&(Math.abs(z-78)<1.7||((Math.abs(x+75)<1.7||Math.abs(x-175)<1.7)&&z>-69&&z<78)||(Math.abs(x+286)<1.7&&z>66&&z<78)||(Math.abs(x-300)<1.7&&z>-69&&z<25)||(Math.abs(x+30)<1.7&&z>-131&&z<-76)||Math.abs(z+192)<1.7||(Math.abs(x-100)<1.8&&z<-77&&z>-193));
// 0 sand, 1 grass, 2 road, 3 gravel, 4 water
function surfaceAt(x,z){if(inArena(x,z))return 0;if(x>308&&x<352&&z>-1&&z<21)return 0;if(x>290&&x<358&&z>24.5&&z<42.5)return 3;if(z<-186&&onTrail(x,z)>.5)return 3;if(x>-308&&x<-274&&z>13&&z<48)return 3;if(Math.abs(z+72)<3.6&&x>-422&&x<430)return 2;if(x>135&&x<195&&z>-118.5&&z<-77.8)return 2;if(Math.abs(x-100)<2.9&&z>-170&&z<-126)return 2;if(onGravel(x,z))return 3;const th=terrainH(x,z);return th<WATER||(th<8&&nearFall(x,z,1.3))?4:1}

const stage=$('stage');
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const scene=new THREE.Scene();let waterN=null;
let mirrorRT=null,waterU=null;const mirrorMat=new THREE.Matrix4();
const cam=new THREE.PerspectiveCamera(60,1,.25,12000);
function resize(){const w=stage.clientWidth||innerWidth,h=stage.clientHeight||innerHeight;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();

function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t}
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
const skyMat=new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:SKY_F});
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(5000,40,20),skyMat);skyDome.renderOrder=-10;skyDome.frustumCulled=false;scene.add(skyDome);
try{const es=new THREE.Scene(),d=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,vertexShader:skyMat.vertexShader,fragmentShader:SKY_F.replace('col+=vec3(26.,20.,13.)','col+=vec3(0.)')}));es.add(d);const gd=new THREE.Mesh(new THREE.CircleGeometry(800,24),new THREE.MeshBasicMaterial({color:new THREE.Color(.13,.15,.055),side:THREE.DoubleSide,fog:false}));gd.rotation.x=-Math.PI/2;gd.position.y=-2;es.add(gd);
  const pm=new THREE.PMREMGenerator(renderer),en=renderer.outputEncoding;scene.environment=pm.fromScene(es,.02,1,2000).texture;renderer.outputEncoding=en;pm.dispose()}catch(e){console.log('env',e.message)}
/* ---------- lens: HDR frame, bloom, sun shafts, filmic tone curve, grade ---------- */
const POST={on:false,rt:null,b:[],exposure:.92};
{const gl=renderer.getContext(),q=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),sc=new THREE.Scene(),oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);q.frustumCulled=false;sc.add(q);POST.ok=renderer.capabilities.isWebGL2&&!!gl.getExtension('EXT_color_buffer_float');
 const V='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',M=(u,f)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:V,fragmentShader:'varying vec2 vUv;\n'+f,depthTest:false,depthWrite:false,fog:false});
 const down=M({t:{value:null},px:{value:new THREE.Vector2()},th:{value:0}},`uniform sampler2D t;uniform vec2 px;uniform float th;vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(24.));}void main(){vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.6,l);}gl_FragColor=vec4(c,1.);}`);
 const upm=M({t:{value:null},u:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t,u;uniform vec2 px;vec3 s(vec2 o){return texture2D(t,vUv+o*px).rgb;}void main(){vec3 c=(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*.125;gl_FragColor=vec4(texture2D(u,vUv).rgb+c*.85,1.);}`);
 const fin=M({t:{value:null},b:{value:null},ex:{value:1},sp:{value:new THREE.Vector3()},time:{value:0},asp:{value:1},px:{value:new THREE.Vector2()},spd:{value:0}},`uniform sampler2D t,b;uniform float ex,time,asp,spd;uniform vec3 sp;uniform vec2 px;
 vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,d=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/d),0.,1.);}
 void main(){vec2 c=vUv-.5;vec3 col=texture2D(t,vUv).rgb;vec3 bl=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*.25;col=max(col+(col-min(bl,vec3(6.)))*.28,0.);
  col+=texture2D(b,vUv).rgb*.055;
  if(sp.z>0.){vec3 r=vec3(0.);vec2 d=(sp.xy-vUv)/22.,q=vUv;float w=1.;for(int i=0;i<22;i++){q+=d;r+=min(texture2D(b,q).rgb,vec3(3.))*w;w*=.93;}col+=r*.0052*sp.z*vec3(1.,.86,.66);}
  col*=ex*(1.-dot(c*vec2(1.,.85),c)*.62);col=aces(col);
  // grade: warm lights, cooler shadows, a little more colour in the mids
  float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,1.12);col=mix(col*vec3(.955,.99,1.055),col*vec3(1.035,1.005,.95),smoothstep(.05,.65,l));
  col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));float g=fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(12.9898,78.233)))*43758.5453)-.5;col+=g*.018*(1.-l*.6);gl_FragColor=vec4(col,1.);}`);
 const sz=new THREE.Vector2(),sv=new THREE.Vector3();const run=(m,rt)=>{q.material=m;renderer.setRenderTarget(rt);renderer.render(sc,oc)};
 POST.render=(scene,cam,time)=>{renderer.getDrawingBufferSize(sz);if(!POST.ok){renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;renderer.setRenderTarget(null);renderer.render(scene,cam);return}
  if(!POST.rt||POST.rt.width!==sz.x||POST.rt.height!==sz.y||POST.ms!==POST.want){if(POST.rt)POST.rt.dispose();POST.b.forEach(r=>r.dispose());POST.ms=POST.want;const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type:THREE.HalfFloatType};POST.rt=POST.want?new THREE.WebGLMultisampleRenderTarget(sz.x,sz.y,o):new THREE.WebGLRenderTarget(sz.x,sz.y,o);if(POST.want)POST.rt.samples=4;POST.b=[];let w=sz.x,h=sz.y;for(let i=0;i<6;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);POST.b.push(new THREE.WebGLRenderTarget(w,h,Object.assign({depthBuffer:false},o)));if(i<5)POST.b.push(new THREE.WebGLRenderTarget(w,h,Object.assign({depthBuffer:false},o)))}}
  const en=renderer.outputEncoding;renderer.setRenderTarget(POST.rt);renderer.clear();renderer.render(scene,cam);renderer.outputEncoding=THREE.LinearEncoding;const au=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;const D=i=>POST.b[i*2],U=i=>POST.b[i*2+1];
  for(let i=0;i<6;i++){const s=i?D(i-1):POST.rt;down.uniforms.t.value=s.texture;down.uniforms.px.value.set(1/s.width,1/s.height);down.uniforms.th.value=i?0:.95;run(down,D(i))}
  for(let i=4;i>=0;i--){const s=i===4?D(5):U(i+1);upm.uniforms.t.value=s.texture;upm.uniforms.u.value=D(i).texture;upm.uniforms.px.value.set(1/s.width,1/s.height);run(upm,U(i))}
  sv.copy(SUN).multiplyScalar(3000).add(cam.position).project(cam);const f=sv.z<1?clamp(1.25-Math.max(Math.abs(sv.x),Math.abs(sv.y))*.75,0,1):0,u=fin.uniforms;u.sp.value.set(sv.x*.5+.5,sv.y*.5+.5,f);u.t.value=POST.rt.texture;u.b.value=U(0).texture;u.ex.value=POST.exposure;u.time.value=time%50;u.px.value.set(1/sz.x,1/sz.y);run(fin,null);renderer.outputEncoding=en;renderer.shadowMap.autoUpdate=au};POST.want=true}

/* ---------- ground: painted masks, tiling close-up detail, soft-edged paths ---------- */
const W1=()=>{const t=new THREE.DataTexture(new Uint8Array([0,255,0,255]),1,1,THREE.RGBAFormat);t.needsUpdate=true;return t};
const fieldU={tMask:{value:W1()},tMacro:{value:W1()},tDet:{value:null},tH:{value:null},uWind:{value:0},uHorse:{value:new THREE.Vector4()},uFocus:{value:new THREE.Vector2()}};
const MW=2048,MH=Math.round(2048*GD/GW),TERR_GLSL=`const vec4 GR=vec4(${(-GW/2).toFixed(1)},${(-GD/2).toFixed(1)},${GW.toFixed(1)},${GD.toFixed(1)});`;
// close-up detail: r = grass seen from above, g = pebbles and grit, b = soil clods, a = broad mottling
fieldU.tDet.value=(()=>{const S=512,ch=[0,1,2].map(k=>{const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');let sd=11+k*97;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;g.fillStyle=['#5a5a5a','#808080','#6c6c6c'][k];g.fillRect(0,0,S,S);const wrap=(x,y,q,f)=>{for(const ox of [0,-S,S])for(const oy of [0,-S,S])if(x+ox>-q&&x+ox<S+q&&y+oy>-q&&y+oy<S+q){g.save();g.translate(x+ox,y+oy);f();g.restore()}};
   if(k===0)for(let i=0;i<9000;i++){const v=Math.round(40+Math.pow(r(),.8)*200*(.35+.65*i/9000)),a=r()*TAU,l=7+r()*20,w=1+r()*1.7;wrap(r()*S,r()*S,30,()=>{g.rotate(a);g.strokeStyle=`rgba(${v},${v},${v},.8)`;g.lineWidth=w;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.5,(r()-.5)*7,l,(r()-.5)*9);g.stroke()})}
   else if(k===1)for(let i=0;i<3400;i++){const q=1.5+Math.pow(r(),3)*11,v=Math.round(80+r()*150),x=r()*S,y=r()*S,a=r()*3,e=.6+r()*.4;wrap(x,y,16,()=>{g.rotate(a);g.fillStyle='rgba(20,20,20,.45)';g.beginPath();g.ellipse(1.2,1.6,q,q*e,0,0,7);g.fill();g.fillStyle=`rgb(${v},${v},${v})`;g.beginPath();g.ellipse(0,0,q,q*e,0,0,7);g.fill();g.fillStyle='rgba(255,255,255,.16)';g.beginPath();g.ellipse(-q*.25,-q*.25,q*.5,q*e*.4,0,0,7);g.fill()})}
   else for(let i=0;i<2600;i++){const q=2+r()*r()*26,v=Math.round(60+r()*130);wrap(r()*S,r()*S,30,()=>{g.fillStyle=`rgba(${v},${v},${v},.28)`;g.beginPath();g.ellipse(0,0,q,q*(.5+r()*.5),r()*3,0,7);g.fill()})}
   return g.getImageData(0,0,S,S).data});const d=new Uint8Array(S*S*4);for(let i=0;i<S*S;i++){d[i*4]=ch[0][i*4];d[i*4+1]=ch[1][i*4];d[i*4+2]=ch[2][i*4];d[i*4+3]=255}
 const t=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t})();
{const h=new THREE.DataTexture(HF,GX+1,GZ+1,THREE.RedFormat,THREE.FloatType);h.magFilter=h.minFilter=THREE.NearestFilter;h.needsUpdate=true;fieldU.tH.value=h}
const HAT_GLSL=`uniform sampler2D tH;float hv(ivec2 i){return texelFetch(tH,i,0).r;}
float hAt(vec2 p){vec2 f=clamp((p-vec2(${(-GW/2).toFixed(1)},${(-GD/2).toFixed(1)}))/vec2(${GDX.toFixed(6)},${GDZ.toFixed(6)}),vec2(0.),vec2(${GX}.,${GZ}.)-.001);ivec2 i=ivec2(f);vec2 q=f-vec2(i);float a=hv(i),d=hv(i+ivec2(1,0)),b=hv(i+ivec2(0,1)),c=hv(i+ivec2(1,1));return q.x+q.y<=1.?a+q.x*(d-a)+q.y*(b-a):c+(1.-q.x)*(b-c)+(1.-q.y)*(d-c);}
`;
function groundMaterial(near){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97,metalness:0,envMapIntensity:.55});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,fieldU);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp,vWn;').replace('#include <begin_vertex>','#include <begin_vertex>\n vWp=position;vWn=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp,vWn;uniform sampler2D tMask,tDet;'+TERR_GLSL+NOISE2_GLSL).replace('#include <color_fragment>',`
 vec2 P=vWp.xz;float D=length(vWp-cameraPosition),nearK=1.-smoothstep(18.,140.,D),slope=1.-normalize(vWn).y;
 vec4 t1=texture2D(tDet,P*.42),t2=texture2D(tDet,mat2(.8,.6,-.6,.8)*P*.117+.3),t3=texture2D(tDet,P*.013+.7);
 float n1=n2(P*.05),n2_=n2(P*.21+9.),n3_=n2(P*.9);
 vec3 c=vColor;float lum=dot(c,vec3(.33));float snow=smoothstep(.42,.60,min(c.r,c.b));float gb=clamp((c.g-max(c.r,c.b))/max(c.g,.001)*4.,0.,1.);
 vec3 grass=c*mix(1.,(.42+1.25*mix(t2.r,t1.r,.55*nearK+.2)),1.-snow);grass*=.80+.42*n1;grass=mix(grass,grass*vec3(1.35,1.10,.62),smoothstep(.52,.86,n2_*.6+n1*.5)*.55*gb);
 vec3 cc=grass;float rough_=.97;
 // rock: strata and cracks on the steep faces
 float rk=(1.-gb)*(1.-snow)*step(8.,vWp.y);vec3 q=vWp*vec3(.05,.16,.05);float st=n2(vec2(q.x+q.z*1.3,q.y*2.4))*.6+n2(vec2(q.x*5.+q.z*4.,q.y*9.))*.4;st=mix(st,n2(vWp.xz*.011+vWp.y*.013)*.7+n2(vWp.xz*.031)*.3,smoothstep(120.,900.,D));cc=mix(cc,cc*(.45+1.05*st)*mix(.7+.6*t2.g,1.,smoothstep(80.,500.,D)),rk*.9);
 `+(near?`
 vec4 mk=texture2D(tMask,(P-GR.xy)/GR.zw);
 float fr=(t1.g*.6+t2.b*.5-.55)+(n3_-.5)*.30;float path=smoothstep(.34,.66,mk.r+fr*.42);
 vec3 grav=mix(vec3(.235,.190,.128),vec3(.33,.285,.215),t1.g)*(.62+.75*mix(t2.g,t1.g,.5+.5*nearK))*(.82+.36*n2_);float wear=smoothstep(.10,.55,mk.r+fr*.5)*(1.-path);cc=mix(cc,vec3(.155,.118,.066)*(.6+.8*t1.b),wear*.75);cc=mix(cc,grav,path);
 float wetE=smoothstep(.55,.0,vWp.y-(${(-.35).toFixed(2)}))*step(vWp.y,1.);cc=mix(cc,vec3(.20,.17,.125)*(.55+.8*t1.g),wetE*.9);cc*=1.-.45*smoothstep(.18,.0,abs(vWp.y+.35)+.02);
 float bare=smoothstep(.75,.35,mk.g)*(1.-path)*step(vWp.y,8.);cc*=mix(1.,.92,bare);`:'')+`
 diffuseColor.rgb=cc;`).replace('#include <normal_fragment_maps>',`
 {float hgt=mix(t1.r*.6+t1.g*.4,t1.g,.5);vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float hx=dFdx(hgt)*.030*nearK,hy=dFdy(hgt)*.030*nearK;vec3 qa=cross(dy,normal),qb=cross(normal,dx);float dt=dot(dx,qa);normal=normalize(abs(dt)*normal-sign(dt)*(hx*qa+hy*qb));
  if(rk>.01){float b1=n2(vWp.xz*.33+vWp.y*.4)-.5,b2=n2(vWp.zx*.31+vWp.y*.9+7.)-.5;normal=normalize(normal+(viewMatrix*vec4(b1,0.,b2,0.)).xyz*rk*.95*(1.-smoothstep(150.,900.,D)));}}`)};
  m.customProgramCacheKey=()=>'ground'+(near?1:0);return m}
const NOISE2_GLSL=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
// paint where paths run, where the grass is mown, trodden or left to grow, once the town is laid out
function paintMasks(){const mk=(bg)=>{const c=document.createElement('canvas');c.width=MW;c.height=MH;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,MW,MH);g.setTransform(MW/GW,0,0,MH/GD,MW/2,MH/2);return g},A=mk('#000'),B=mk('#fff'),line=(g,w,col,p)=>{g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.stroke()},rect=(g,x,z,w,d,col,rot)=>{g.save();g.translate(x,z);if(rot)g.rotate(-rot);g.fillStyle=col;g.fillRect(-w/2,-d/2,w,d);g.restore()};
  const paths=[[3.2,[[-422,78],[430,78]]],[3.2,[[-75,-69],[-75,78]]],[3.2,[[175,-67],[175,78]]],[3.4,[[-422,-192],[430,-192]]],[3.2,[[-286,78],[-286,47]]],[3.4,[[300,-67],[300,34]]],[3.4,[[-30,-79],[-30,-131]]],[3.0,[[100,-126],[100,-128]]],[3.6,[[100,-192.5],[100,-169]]]];
  for(const [w,p] of paths){line(A,w+1.6,'#555',p);line(A,w-.4,'#fff',p)}line(A,8,'#777',TRAIL);line(A,5,'#fff',TRAIL);rect(A,324,33.5,66,17,'#fff');rect(A,-290,36,28,20,'#fff');
  // B: grass height; 1 = left to grow
  B.fillStyle='#fff';B.fillRect(-GW/2,-GD/2,GW,GD);const G_=v=>{const k=Math.round(v*255);return `rgb(${k},${k},${k})`};
  B.filter='blur(6px)';B.fillStyle=G_(.62);B.fillRect(-440,-150,885,232);B.fillStyle=G_(.8);B.fillRect(-440,60,885,16);B.fillStyle=G_(.46);B.fillRect(36,-46,120,92);B.fillRect(-46,-34,92,66);B.fillStyle=G_(.50);B.fillRect(PAD.x0,PAD.z0,PAD.x1-PAD.x0,PAD.z1-PAD.z0);B.fillStyle=G_(.40);B.fillRect(360,26,55,46);B.fillRect(-324,2,74,64);B.filter='none';
  for(const [w,p] of paths)line(B,w-.2,'#000',p);line(B,5.2,'#000',TRAIL);rect(B,0,0,62.4,22.4,'#000');rect(B,4,-72,860,8.2,'#000');rect(B,4,-67.2,860,2.2,'#000');rect(B,4,-76.8,860,2.2,'#000');rect(B,165,-98.2,60.6,41.2,'#000');rect(B,100,-102,3.8,50,'#000');rect(B,100,-148,6.6,47,'#000');rect(B,330,10,45,23,'#000');rect(B,324,33.5,68,18,'#000');rect(B,-290,36,30,22,'#000');rect(B,-240,-111.25,374,3.6,'#000');rect(B,-300,16.6,16,8,'#000');
  for(const f of FPS)rect(B,f.x,f.z,f.w+.7,f.d+.7,'#000',f.rot);
  const a=A.getImageData(0,0,MW,MH).data,b=B.getImageData(0,0,MW,MH).data,o=new Uint8Array(MW*MH*4);for(let i=0;i<MW*MH;i++){o[i*4]=a[i*4];o[i*4+1]=b[i*4];o[i*4+3]=255}
  for(let iz=0;iz<MH;iz++)for(let ix=0;ix<MW;ix++){const x=(ix+.5)/MW*GW-GW/2,z=(iz+.5)/MH*GD-GD/2,i=(iz*MW+ix)*4;if(!o[i+1])continue;const h=gridAt(HF,x,z);if(h<WATER+.14){o[i+1]=0;continue}if(h>8){const s=Math.hypot(gridAt(HF,x+2,z)-gridAt(HF,x-2,z),gridAt(HF,x,z+2)-gridAt(HF,x,z-2))/4;o[i+1]*=s>1.05?0:s>.8?.45:.8}
    if(o[i+1]>1){const w=vnoise(x/23+5,z/23)*.5+vnoise(x/7,z/7+3)*.3;o[i+2]=clamp(.5+w,0,1)*255*(o[i+1]>90?1:.25)}}
  const t=new THREE.DataTexture(o,MW,MH,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;fieldU.tMask.value=t}

/* ---------- townspeople and cattle ---------- */
const PG={};function propGeo(k){if(PG[k])return PG[k];const m=decodeMesh(ASSETS.props[k]),g=new THREE.BufferGeometry(),A=(a,n,z)=>new THREE.BufferAttribute(a,n,z);g.setAttribute('position',A(m.pos,3));g.setAttribute('normal',A(m.nor,3));g.setAttribute('aInfo',A(m.info,3,true));g.setIndex(A(m.idx,1));return PG[k]=g}
function propMat(cow){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85,envMapIntensity:.7});m.onBeforeCompile=s=>{s.uniforms.uWind=fieldU.uWind;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aInfo,iA,iB,iC,iD;varying vec3 vInfo,vP,vA,vB,vC,vDd;uniform float uWind;').replace('#include <begin_vertex>',`#include <begin_vertex>
 vInfo=aInfo;vP=position;vA=iA;vB=iB;vC=iC;vDd=iD;{float ph=instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7;`+(cow?`float b=sin(uWind*1.5+ph)*.006;transformed+=normal*b*step(.6,position.y);`:`float h=max(position.y-.4,0.);transformed.x+=sin(uWind*.55+ph)*.014*h;transformed.z+=sin(uWind*.37+ph*2.)*.020*h;`)+'}');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vInfo,vP,vA,vB,vC,vDd;'+NOISE_GLSL).replace('#include <color_fragment>',cow?`
 float id=floor(vInfo.y*255.+.5),nz=f3(vP*5.),nf=f3(vP*40.);vec3 c;if(id<.5){c=vA*(.72+.5*nz);c=mix(c,vA*.42,smoothstep(.62,.40,vP.y)*.8+smoothstep(.55,1.05,vP.x)*.45);c=mix(c,vA*1.35+.02,smoothstep(.9,.62,vP.y)*smoothstep(.55,.62,vP.y)*.6);float m=vInfo.z;if(m>.45&&m<.65)c=vec3(.55,.47,.36);if(m>.7&&m<.9)c=vec3(.035,.028,.026);if(m>.95)c=vec3(.05,.04,.03);c*=.88+.24*nf;}else if(id<1.5)c=mix(vec3(.42,.36,.26),vec3(.04),smoothstep(.2,.3,abs(vP.z)));else c=vec3(.35,.24,.08);c*=mix(.4,1.,vInfo.x);diffuseColor.rgb=c;`:`
 float id=floor(vInfo.y*255.+.5),nz=f3(vP*9.);vec3 c=vA;float rg=.9;if(id<.5)c=vA*(.8+.4*nz);else if(id<1.5)c=vB*(.8+.4*nz);else if(id<2.5){c=vec3(.022,.016,.012);rg=.4;}else if(id<5.5){c=vC*(.92+.16*nz);rg=.6;if(vInfo.z>.3&&vInfo.z<.75)c=mix(c,vec3(.42,.12,.10),.6);if(vInfo.z>.75)c=mix(c,vDd*.6,.8);vec2 e=vec2(abs(vP.z)-.0325,vP.y-(vP.y<1.3?1.2165:1.6365));if(vP.x>.07&&length(e*vec2(.7,1.4))<.0075)c=vec3(.02,.015,.012);}else c=vDd*(.7+.6*f3(vP*60.));c*=mix(.42,1.,vInfo.x);diffuseColor.rgb=c;`).replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mix(.5,1.,vInfo.x);')};m.customProgramCacheKey=()=>'prop'+(cow?1:0);return m}
const manM=propMat(false),cowM=propMat(true),CROWD={};
function mkProps(kind,list,mat,parent){const n=list.length,b=propGeo(kind),g=new THREE.BufferGeometry();for(const k of ['position','normal','aInfo'])g.setAttribute(k,b.attributes[k]);g.setIndex(b.index);const A=[0,1,2,3].map(()=>new Float32Array(n*3)),im=new THREE.InstancedMesh(g,mat,n),o=new THREE.Object3D();list.forEach((q,i)=>{o.position.set(q.x,q.y,q.z);o.rotation.set(0,q.rot,0);o.scale.setScalar(q.s||1);o.updateMatrix();im.setMatrixAt(i,o.matrix);q.c.forEach((c,k)=>A[k].set(c,i*3))});['iA','iB','iC','iD'].forEach((k,i)=>g.setAttribute(k,new THREE.InstancedBufferAttribute(A[i],3)));im.castShadow=im.receiveShadow=true;im.frustumCulled=false;(parent||scene).add(im);return im}
const SKINS=[0xc98f70,0xb67a58,0x7a4a30,0xd8a585,0x9a6243].map(lin),HAIRS=[0x2c1a10,0x120d0a,0x6a4a26,0x8a857c,0x3f2616,0xa07a40].map(lin),TROUS=[0x2a3448,0x3a3026,0x23262a,0x5a5344,0x1f2d3a].map(lin),FROCKS=[0x7a2f3a,0x2f4a5a,0x5a5a3a,0x3a2a4a].map(lin);
function addPerson(x,z,rot,shirt,o,y){const pick=a=>a[Math.floor(rnd()*a.length)],kind=o.seated?'sit':o.work?'work':rnd()<.42?'woman':rnd()<.5?'man':'man2',q={x,y,z,rot,s:.95+rnd()*.10,c:[lin(shirt).map(v=>v*.75),pick(kind==='woman'?FROCKS:TROUS),pick(SKINS),o.hair?lin(o.hair):pick(HAIRS)]};if(o.parent)return mkProps(kind,[q],manM,o.parent);(CROWD[kind]=CROWD[kind]||[]).push(q);return null}
function flushCrowd(){for(const k in CROWD)mkProps(k,CROWD[k],manM)}

const farTrees=[];
// ground
{const geo=new THREE.PlaneGeometry(GW,GD,GX,GZ);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,col=new Float32Array(p.count*3),at=(ix,iz)=>HF[clamp(iz,0,GZ)*(GX+1)+clamp(ix,0,GX)];
 for(let iz=0;iz<=GZ;iz++)for(let ix=0;ix<=GX;ix++){const i=iz*(GX+1)+ix,x=p.getX(i),z=p.getZ(i),h=HF[i];p.setY(i,h);
   const s=Math.hypot(at(ix+1,iz)-at(ix-1,iz),at(ix,iz+1)-at(ix,iz-1))/(2*GDX);
   const n=.5+.5*Math.sin(x*.06+Math.sin(z*.05)*2)*Math.cos(z*.055+x*.02),m=.86+.24*n+.08*rnd(),pn=.5+.5*vnoise(x/38+4,z/38);let c;
   c=groundCol(x,z,h,s,m);
   if(TM[i]>0)c=mixc(c,[.15*m,.125*m,.07*m],sm((TM[i]-.5)/.35)*(Math.hypot(x-SUMMIT[0],z-SUMMIT[1])<16?.45:1));
   col.set(c,i*3)}
 geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
 {const q=new Uint8Array((GX+1)*(GZ+1)*4);for(let i=0;i<p.count;i++)for(let k=0;k<3;k++){q[i*4+k]=Math.round(Math.sqrt(clamp(col[i*3+k],0,1))*255);q[i*4+3]=255}const t=new THREE.DataTexture(q,GX+1,GZ+1,THREE.RGBAFormat);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;fieldU.tMacro.value=t}
 const m=new THREE.Mesh(geo,groundMaterial(true));m.receiveShadow=true;scene.add(m);
 // distant ranges: one far mesh round the valley, sharing the same height function, so ridgelines run on into real peaks
 const FN=440,FS=15600,FD=FS/FN,FH=new Float32Array((FN+1)*(FN+1));let farTex;
 {const pos=new Float32Array((FN+1)*(FN+1)*3),col=new Float32Array(pos.length),idx=[];
  for(let iz=0;iz<=FN;iz++)for(let ix=0;ix<=FN;ix++){const x=-FS/2+ix*FD,z=-FS/2+iz*FD;FH[iz*(FN+1)+ix]=groundH(x,z)}
  const fa=(ix,iz)=>FH[clamp(iz,0,FN)*(FN+1)+clamp(ix,0,FN)];
  for(let iz=0;iz<=FN;iz++)for(let ix=0;ix<=FN;ix++){const i=iz*(FN+1)+ix,x=-FS/2+ix*FD,z=-FS/2+iz*FD,h=FH[i],ex=Math.min(x+GW/2,GW/2-x,z+GD/2,GD/2-z);
    const s=Math.hypot(fa(ix+1,iz)-fa(ix-1,iz),fa(ix,iz+1)-fa(ix,iz-1))/(2*FD),m=.9+.2*(.5+.5*vnoise(x/140,z/140));
    pos[i*3]=x;pos[i*3+1]=ex>0?h-(ex>2*FD?60:5):h;pos[i*3+2]=z;const c=groundCol(x,z,h,s,m);col[i*3]=c[0]*.86;col[i*3+1]=c[1]*.86;col[i*3+2]=c[2]*.86;
    if(ix<FN&&iz<FN){const a=i,b=i+1,c2=i+FN+1,d=i+FN+2;idx.push(a,c2,b,b,c2,d)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  const uv=new Float32Array((FN+1)*(FN+1)*2);for(let i=0;i<uv.length/2;i++){uv[i*2]=pos[i*3]/70;uv[i*2+1]=pos[i*3+2]/70}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  scene.add(new THREE.Mesh(g,groundMaterial(false)));
  // forest on the far slopes along the lakes, so the woods run on past the edge of the near ground
  for(let t=0;t<200000&&farTrees.length<15000;t++){const x=(Math.random()-.5)*7600,z=(Math.random()-.5)*4800;if(Math.abs(x)<GW/2-20&&Math.abs(z)<GD/2-20)continue;const fx=(x+FS/2)/FD,fz=(z+FS/2)/FD,ix=Math.floor(fx),iz=Math.floor(fz),h=FH[iz*(FN+1)+ix];if(h<6||h>700||Math.random()<sm((h-560)/140)||vnoise(x/140,z/140)<-.35)continue;farTrees.push([x,h,z])}
  const td=new Uint8Array((FN+1)*(FN+1)*4);for(let i=0;i<FH.length;i++)td[i*4]=clamp((WATER-FH[i])/8,0,1)*255;farTex=new THREE.DataTexture(td,FN+1,FN+1,THREE.RGBAFormat);farTex.magFilter=farTex.minFilter=THREE.LinearFilter;farTex.needsUpdate=true}
 // water: mirror reflections, Fresnel, sun glitter, glacial turquoise shading by depth, and a foam line at the shore
 const WV=[[1,2,1,0],[3,-1,.6,1],[-2,5,.42,2],[7,3,.26,.5],[-5,-8,.2,3],[11,6,.13,1.2],[-13,9,.1,2.2]];
 waterN=canvasTex(256,256,(g,w,h)=>{const im=g.createImageData(w,h),Hh=(x,y)=>{let v=0;for(const q of WV)v+=q[2]*Math.sin((x*q[0]+y*q[1])*TAU/256+q[3]);return v};
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=(Hh(x+1,y)-Hh(x-1,y))*2.4,dy=(Hh(x,y+1)-Hh(x,y-1))*2.4,l=Math.hypot(dx,dy,1),o=(y*w+x)*4;im.data[o]=(-dx/l*.5+.5)*255;im.data[o+1]=(-dy/l*.5+.5)*255;im.data[o+2]=(1/l*.5+.5)*255;im.data[o+3]=255}g.putImageData(im,0,0)});
 waterN.encoding=THREE.LinearEncoding;waterN.wrapS=waterN.wrapT=THREE.RepeatWrapping;
 {const td=new Uint8Array((GX+1)*(GZ+1)*4);for(let i=0;i<HF.length;i++)td[i*4]=clamp((WATER-HF[i])/8,0,1)*255;const nearTex=new THREE.DataTexture(td,GX+1,GZ+1,THREE.RGBAFormat);nearTex.magFilter=nearTex.minFilter=THREE.LinearFilter;nearTex.needsUpdate=true;
  mirrorRT=new THREE.WebGLRenderTarget(256,256,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat});mirrorRT.texture.encoding=THREE.sRGBEncoding;mirrorRT.texture.generateMipmaps=false;
  waterU=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{tRefl:{value:mirrorRT.texture},tNear:{value:nearTex},tFar:{value:farTex},tNorm:{value:waterN},uTime:{value:0},uSun:{value:SUN},tMat:{value:mirrorMat},
    nRect:{value:new THREE.Vector4(-GW/2,-GD/2,GDX,GDZ)},fRect:{value:new THREE.Vector4(-FS/2,-FS/2,FD,FD)},nDim:{value:new THREE.Vector2(GX+1,GZ+1)},fDim:{value:new THREE.Vector2(FN+1,FN+1)}});
  const wm=new THREE.ShaderMaterial({uniforms:waterU,fog:true,transparent:true,
   vertexShader:`uniform mat4 tMat;varying vec4 vM;varying vec3 vW;
#include <fog_pars_vertex>
void main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vM=tMat*wp;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
   fragmentShader:`uniform sampler2D tRefl,tNear,tFar,tNorm;uniform float uTime;uniform vec3 uSun;uniform vec4 nRect,fRect;uniform vec2 nDim,fDim;varying vec4 vM;varying vec3 vW;
#include <fog_pars_fragment>
float depthAt(vec2 p){vec2 g=(p-nRect.xy)/nRect.zw;if(g.x>0.&&g.y>0.&&g.x<nDim.x-1.&&g.y<nDim.y-1.)return texture2D(tNear,(g+.5)/nDim).r*8.;vec2 f=(p-fRect.xy)/fRect.zw;return texture2D(tFar,(f+.5)/fDim).r*8.;}
void main(){vec3 E=cameraPosition-vW;float dist=length(E);vec3 V=E/dist;
 vec3 a=texture2D(tNorm,vW.xz*.083+uTime*vec2(.021,.013)).xyz*2.-1.,b=texture2D(tNorm,vW.xz*.019-uTime*vec2(.006,.011)).xyz*2.-1.,c=texture2D(tNorm,vW.xz*.31+uTime*vec2(-.05,.04)).xyz*2.-1.;
 float st=mix(.6,.1,smoothstep(60.,2500.,dist));vec3 n=normalize(vec3((a.x+b.x+c.x*.5)*st,1.,(a.y+b.y+c.y*.5)*st));
 float fr=.02+.98*pow(1.-max(dot(V,n),0.),5.);
 vec4 mc=vM;mc.xy+=n.xz*.045*mc.w;vec3 refl=sRGBToLinear(texture2DProj(tRefl,mc)).rgb;
 float dp=depthAt(vW.xz);vec3 body=mix(vec3(.24,.56,.47),vec3(.035,.29,.31),smoothstep(0.,1.6,dp));body=mix(body,vec3(.012,.085,.12),smoothstep(1.6,7.5,dp));body*=.75+.25*max(uSun.y,0.);
 vec3 col=mix(body,refl,clamp(fr,0.,1.));
 vec3 R=reflect(-normalize(uSun),n);float rv=max(dot(R,V),0.);col+=vec3(1.,.93,.8)*(pow(rv,900.)*2.2+pow(rv,80.)*.1);
 float fn=texture2D(tNorm,vW.xz*.23+vec2(uTime*.03,0.)).r,fo=(1.-smoothstep(.02,.13,dp))*smoothstep(.45,.62,fn*(.75+.25*sin(uTime*1.4+vW.x*.4+vW.z*.3)));col=mix(col,vec3(.9,.93,.92),fo*.7);
 float al=clamp(mix(.18,1.,smoothstep(0.,1.2,dp))+fr*.7+fo*.6,0.,1.);
 gl_FragColor=vec4(col,al);
gl_FragColor.rgb=haze(gl_FragColor.rgb);
#include <encodings_fragment>
}`});
  const w1=new THREE.Mesh(new THREE.PlaneGeometry(FS,FS,64,64),wm);w1.rotation.x=-Math.PI/2;w1.position.y=WATER;w1.layers.set(2);w1.frustumCulled=false;scene.add(w1)}
}


// surfaces
const white=L({color:0xf4f1ea});
function flatPlane(w,d,mat,x,z,rot){mat.polygonOffset=true;mat.polygonOffsetFactor=-2;mat.polygonOffsetUnits=-4;const s=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat);s.rotation.x=-Math.PI/2;s.rotation.z=rot||0;s.position.set(x,.04,z);s.receiveShadow=true;scene.add(s);return s}
{const tex=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#d9c69c';g.fillRect(0,0,w,h);for(let i=0;i<3000;i++){g.fillStyle=`hsl(40,${30+rnd()*15}%,${62+rnd()*18}%)`;g.fillRect(rnd()*w,rnd()*h,2,2)}});
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(24,8);flatPlane(61,21,L({map:tex}),0,0);
 const gt=canvasTex(64,64,(g,w,h)=>{g.fillStyle='#b8ab8f';g.fillRect(0,0,w,h);for(let i=0;i<700;i++){g.fillStyle=`hsl(38,${12+rnd()*14}%,${52+rnd()*28}%)`;g.fillRect(rnd()*w,rnd()*h,2,2)}});gt.wrapS=gt.wrapT=THREE.RepeatWrapping;
 const gm=(rx,ry)=>{const t=gt.clone();t.needsUpdate=true;t.repeat.set(rx,ry);return L({map:t})};

 const at=canvasTex(512,512,(g,w,h)=>{g.fillStyle='#5d5f61';g.fillRect(0,0,w,h);for(let i=0;i<26000;i++){const v=58+rnd()*80;g.fillStyle=`rgba(${v},${v},${v+2},.7)`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2)}for(let i=0;i<14;i++){g.fillStyle=`rgba(40,42,44,${.05+rnd()*.08})`;g.beginPath();g.ellipse(rnd()*w,rnd()*h,20+rnd()*60,14+rnd()*30,rnd()*3,0,7);g.fill()}g.strokeStyle='rgba(28,29,30,.55)';g.lineWidth=1.6;for(let i=0;i<4;i++){let x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);for(let k=0;k<14;k++)g.lineTo(x+=(rnd()-.4)*34,y+=(rnd()-.5)*34);g.stroke()}});at.wrapS=at.wrapT=THREE.RepeatWrapping;at.anisotropy=8;at.repeat.set(852/3.6,2);
 flatPlane(852,7.2,L({map:at}),4,-72);flatPlane(852,1.6,L({color:0xcfc8b8}),4,-67.2);flatPlane(852,1.6,L({color:0xcfc8b8}),4,-76.8)}
const walls=[]; // collision segments {ax,az,bx,bz}
function board(ax,az,bx,bz){const l=Math.hypot(bx-ax,bz-az);const m=new THREE.Mesh(new THREE.BoxGeometry(l,.32,.05),white);m.position.set((ax+bx)/2,.2,(az+bz)/2);m.rotation.y=-Math.atan2(bz-az,bx-ax);m.castShadow=true;scene.add(m);walls.push({ax,az,bx,bz})}
board(-30,-10,30,-10);board(-30,10,30,10);board(-30,-10,-30,-2.5);board(-30,2.5,-30,10);board(30,-10,30,-2.5);board(30,2.5,30,10);
function label(txt,x,y,z,s,bg,fg){const t=canvasTex(128,128,(g)=>{g.fillStyle=bg;g.fillRect(0,0,128,128);g.fillStyle=fg;g.font='700 96px "Barlow Condensed",Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,64,70)});
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t}));sp.scale.set(s,s,1);sp.position.set(x,y,z);scene.add(sp);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,y,6),white);post.position.set(x,y/2,z);scene.add(post)}
[['A',-31.2,0],['C',31.2,0],['E',0,-11.2],['B',0,11.2],['K',-24,-11.2],['H',24,-11.2],['F',-24,11.2],['M',24,11.2]].forEach(l=>label(l[0],l[1],1.0,l[2],.7,'#f4f1ea','#14201a'));

// fences
const fences=[];
const railCols=[0xd9483b,0x2f6fb5,0xe8b64a,0x2e8b57,0x7b3fa0,0xd9483b];
function stripeMat(c){const t=canvasTex(64,8,(g)=>{for(let i=0;i<8;i++){g.fillStyle=i%2?'#f4f1ea':'#'+c.toString(16).padStart(6,'0');g.fillRect(i*8,0,8,8)}});return L({map:t})}
function addFence(n,x,z,ang,h,kind,spread){
  const g=new THREE.Group();g.position.set(x,terrainH(x,z),z);g.rotation.y=-ang;scene.add(g);
  const w=3.6,f={n,x,z,ang,h,w,spread:spread||0,top:[],down:false,kind,cleared:false};
  if(kind==='log'){const m=new THREE.Mesh(new THREE.CylinderGeometry(h/2,h/2*1.08,w+.6,12),L({color:0x6a4a2e}));m.rotation.x=Math.PI/2;m.position.y=h/2;m.castShadow=true;g.add(m)}
  else{
    const mat=stripeMat(railCols[(n-1)%6]);
    const rows=spread?[-spread/2,spread/2]:[0];
    rows.forEach((dx,ri)=>{
      [-1,1].forEach(s=>{const st=new THREE.Mesh(new THREE.BoxGeometry(.1,h+.5,.1),white);st.position.set(dx,(h+.5)/2,s*(w/2+.05));st.castShadow=true;g.add(st)});
      const hs=kind==='cross'?[h]:(h>.75?[h,h-.32,h-.64]:[h,h-.3]);
      hs.forEach((y,k)=>{const r=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,w,8),mat);r.rotation.x=Math.PI/2;r.position.set(dx,y-.05,0);r.castShadow=true;
        if(kind==='cross'){r.rotation.x=Math.PI/2+.22;const r2=r.clone();r2.rotation.x=Math.PI/2-.22;g.add(r2)}
        g.add(r);if(k===0&&(ri===rows.length-1))f.top.push(r)});
    });
    const gp=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,w,8),white);gp.rotation.x=Math.PI/2;gp.position.set(-.35-(spread||0)/2,.05,0);g.add(gp);
    const c=Math.cos(ang),s=Math.sin(ang);label(String(n),x-s*(w/2+.6),.75,z+c*(w/2+.6),.5,'#14201a','#f2efe6');
  }
  const tx=-Math.sin(ang),tz=Math.cos(ang);f.seg={ax:x-tx*w/2,az:z-tz*w/2,bx:x+tx*w/2,bz:z+tz*w/2};
  fences.push(f);
}
addFence(1,62,-26,0,.5,'cross');addFence(2,92,-26,0,.8,'vert');addFence(3,128,-4,Math.PI/2,.9,'vert');
addFence(4,112,28,Math.PI,.95,'oxer',.9);addFence(5,80,28,Math.PI,1.0,'vert');addFence(6,54,6,-Math.PI/2,1.1,'oxer',1.0);
addFence(0,-300,150,.4,.65,'log');addFence(0,-130,185,2.0,.7,'log');addFence(0,250,165,1.1,.7,'log');addFence(0,330,130,-.3,.75,'log');

// buildings
const solids=[],townPosts=[]; // footprints, for keeping trees and tufts out
function footprint(x,z,w,d,rot){const c=Math.cos(rot),s=Math.sin(rot),hw=w/2+.3,hd=d/2+.3,P=[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(q=>[x+q[0]*c+q[1]*s,z-q[0]*s+q[1]*c]);
  for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4];walls.push({ax:a[0],az:a[1],bx:b[0],bz:b[1]})}solids.push({x,z,r:Math.hypot(w,d)/2+3,b:Math.max(w,d)/Math.min(w,d)<2?1:0});FPS.push({x,z,w,d,rot})}
const woodT=canvasTex(256,128,(g,w,h)=>{g.fillStyle='#6b4326';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=8){g.fillStyle=`rgba(0,0,0,${.08+rnd()*.14})`;g.fillRect(0,y,w,1.5)}
  for(let i=0;i<4;i++){const x=22+i*60;g.fillStyle='#2f5d3a';g.fillRect(x-9,34,9,46);g.fillRect(x+30,34,9,46);g.fillStyle='#efe9da';g.fillRect(x,32,30,50);g.fillStyle='#27323d';g.fillRect(x+3,35,11,44);g.fillRect(x+16,35,11,44);
    g.fillStyle='#3e2715';g.fillRect(x-4,84,38,7);for(let k=0;k<9;k++){g.fillStyle=k%3?'#d5252b':'#e9537a';g.beginPath();g.arc(x-2+k*4.3,83,3,0,7);g.fill()}}});
const plasterT=canvasTex(256,128,(g,w,h)=>{g.fillStyle='#ece6d6';g.fillRect(0,0,w,h);g.fillStyle='#8c8778';g.fillRect(0,h-16,w,16);for(let i=0;i<4;i++){const x=20+i*62;if(i===1){g.fillStyle='#4b2f1a';g.fillRect(x,48,30,64)}else{g.fillStyle='#2f5d3a';g.fillRect(x-8,40,8,44);g.fillRect(x+28,40,8,44);g.fillStyle='#27323d';g.fillRect(x,40,28,44);g.fillStyle='#ece6d6';g.fillRect(x+13,40,2,44)}}});
const roofM=L({color:0x4a3a30}),woodM=L({map:woodT}),plasterM=L({map:plasterT}),darkWood=L({color:0x4a2e19}),slate=L({color:0x5b6570});
function gable(w,h,d,capM,sideM){const sh=new THREE.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(0,h);sh.lineTo(-w/2,0);const g=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);const m=new THREE.Mesh(g,[capM,sideM]);m.castShadow=true;return m}
function chalet(x,z,rot,w,d,barn){const g=new THREE.Group();g.position.set(x,terrainH(x,z)-.3,z);g.rotation.y=rot;scene.add(g);
  const add=(geo,mat,px,py,pz)=>{const m=new THREE.Mesh(geo,mat);m.position.set(px,py,pz);m.castShadow=true;m.receiveShadow=true;g.add(m);return m};
  add(new THREE.BoxGeometry(w,3,d),barn?darkWood:plasterM,0,1.5,0);add(new THREE.BoxGeometry(w+.5,2.7,d+.5),barn?darkWood:woodM,0,4.3,0);
  const r=gable(w+3.4,barn?2.2:2.9,d+3,barn?darkWood:woodM,roofM);r.position.y=5.6;g.add(r);
  if(!barn){add(new THREE.BoxGeometry(w+.9,.85,1),darkWood,0,3.3,d/2+.6);add(new THREE.BoxGeometry(w+.9,.2,.3),L({color:0xd5252b}),0,3.82,d/2+1.05);add(new THREE.BoxGeometry(.7,1.6,.7),L({color:0x9a958a}),w*.25,7.6,-d*.2)}
  footprint(x,z,w,d,rot)}
{// village along the north side of the promenade, grand hotel facing the meadow, church to the east
 [[-250,150,.5],[-60,172,-.3],[205,190,2.9],[365,150,.2]].forEach(q=>{chalet(q[0],q[1],q[2],9,8);chalet(q[0]+15,q[1]+9,q[2]+1.4,7,6,true)});
 const facade=canvasTex(512,128,(g,w,h)=>{g.fillStyle='#f1ede2';g.fillRect(0,0,w,h);for(let r=0;r<4;r++)for(let c=0;c<18;c++){const x=10+c*28,y=10+r*30;g.fillStyle='#2b3440';g.fillRect(x,y,12,19);g.fillStyle='#cfc8b6';g.fillRect(x-3,y+19,18,2)}g.fillStyle='#c9c2b0';for(let r=1;r<4;r++)g.fillRect(0,r*30+2,w,1.5)});
 const fm=L({map:facade}),G=new THREE.Group();G.position.set(43,0,-103);scene.add(G);
 const add=(geo,mat,px,py,pz,ry)=>{const m=new THREE.Mesh(geo,mat);m.position.set(px,py,pz);if(ry)m.rotation.y=ry;m.castShadow=true;m.receiveShadow=true;G.add(m);return m};
 add(new THREE.BoxGeometry(70,15,14),fm,0,7.5,0);add(new THREE.BoxGeometry(68,3.2,12),slate,0,16.6,0);
 const ft2=facade.clone();ft2.needsUpdate=true;ft2.repeat.set(.2,1);const pm2=L({map:ft2});
 [-31,31].forEach(px=>{add(new THREE.BoxGeometry(11,18,16),pm2,px,9,0);add(new THREE.ConeGeometry(9.5,6,4),slate,px,21,0,Math.PI/4)});
 add(new THREE.BoxGeometry(13,21,17),pm2,0,10.5,0);const dome=add(new THREE.SphereGeometry(7.2,16,10,0,TAU,0,Math.PI/2),slate,0,21,0);dome.scale.y=1.25;add(new THREE.CylinderGeometry(.15,.5,6,6),slate,0,32,0);
 footprint(43,-103,74,17,0);
 const flagT=canvasTex(64,64,g=>{g.fillStyle='#d5252b';g.fillRect(0,0,64,64);g.fillStyle='#fff';g.fillRect(26,12,12,40);g.fillRect(12,26,40,12)});
 [14,72].forEach(px=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,10,6),white);p.position.set(px,5,-86);scene.add(p);const f=new THREE.Mesh(new THREE.PlaneGeometry(2.2,2.2),new THREE.MeshLambertMaterial({map:flagT,side:THREE.DoubleSide}));f.position.set(px+1.2,8.8,-86);f.rotation.y=.4;scene.add(f)});
 const C=new THREE.Group();C.position.set(236,0,-104);scene.add(C);const addC=(geo,mat,px,py,pz,ry)=>{const m=new THREE.Mesh(geo,mat);m.position.set(px,py,pz);if(ry)m.rotation.y=ry;m.castShadow=true;C.add(m)};
 addC(new THREE.BoxGeometry(10,8,20),white,0,4,0);const cr=gable(11.5,5,21.5,white,roofM);cr.position.y=8;C.add(cr);addC(new THREE.BoxGeometry(5,19,5),white,0,9.5,12);addC(new THREE.ConeGeometry(4.2,11,4),roofM,0,24.5,12,Math.PI/4);
 footprint(236,-100,10,26,0);
 // old town: a cobbled square open to the promenade, terraced townhouses, a clock tower, a fountain, and a stone bridge over the river
 {const cob=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#8a857c';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=11)for(let x=(y/11%2)*8;x<w+16;x+=16){g.fillStyle=`hsl(35,${5+rnd()*8}%,${44+rnd()*20}%)`;g.beginPath();g.ellipse(x%w,y+5,7,4.6,0,0,7);g.fill()}});cob.wrapS=cob.wrapT=THREE.RepeatWrapping;
  const cm=(rx,ry)=>{const t=cob.clone();t.needsUpdate=true;t.repeat.set(rx,ry);return L({map:t})};
  flatPlane(60,40.6,cm(34,23),165,-98.2);flatPlane(3.6,49,cm(2,28),100,-102);flatPlane(3.6,23,cm(2,13),100,-181);
  const tile=canvasTex(64,64,(g,w,h)=>{g.fillStyle='#8e4a34';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=6){for(let x=0;x<w;x+=5){g.fillStyle=`hsl(${12+rnd()*10},${40+rnd()*15}%,${28+rnd()*14}%)`;g.fillRect(x+(y/6%2)*2.5,y,4.4,5.2)}}});tile.wrapS=tile.wrapT=THREE.RepeatWrapping;tile.repeat.set(.5,.5);
  const tileM=L({map:tile}),SH=['#3f6b4c','#7a2f2a','#2f4f72','#5a4632','#c9c2b0'];
  const facade=(base,cols,floors,shop,timber)=>canvasTex(256,256,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);const fh=h/floors,cw=w/cols,sc=SH[Math.floor(rnd()*SH.length)];
    for(let i=0;i<500;i++){g.fillStyle=`rgba(${rnd()<.5?0:255},${rnd()<.5?0:255},${rnd()<.5?0:240},.03)`;g.fillRect(rnd()*w,rnd()*h,6+rnd()*20,3+rnd()*8)}
    for(let f=0;f<floors;f++){const y0=f*fh,ground=f===floors-1;
      if(timber&&!ground){g.fillStyle='#3a2a1c';g.fillRect(0,y0,w,5);for(let c=0;c<=cols;c++){g.fillRect(c*cw-3,y0,6,fh);if(c<cols&&(c+f)%2===0){g.save();g.translate(c*cw,y0+fh);g.rotate(-Math.atan2(fh,cw*.28));g.fillRect(0,-3,Math.hypot(fh,cw*.28),5);g.restore()}}}
      for(let c=0;c<cols;c++){const cx=(c+.5)*cw,ww=cw*.4,wh=fh*.56,wy=y0+fh*.2;
        if(ground&&shop){if(c===Math.floor(cols/2)){g.fillStyle='#3d2a1c';g.fillRect(cx-ww*.5,y0+fh*.22,ww,fh*.78)}else{g.fillStyle='#1f2a33';g.fillRect(cx-cw*.38,y0+fh*.3,cw*.76,fh*.5);g.fillStyle='#d9d2c0';g.fillRect(cx-cw*.38,y0+fh*.8,cw*.76,3)}}
        else{g.fillStyle=sc;g.fillRect(cx-ww*.5-ww*.42,wy,ww*.4,wh);g.fillRect(cx+ww*.5+ww*.02,wy,ww*.4,wh);g.fillStyle='#ebe6d8';g.fillRect(cx-ww*.5-2,wy-2,ww+4,wh+4);g.fillStyle='#26323c';g.fillRect(cx-ww*.5,wy,ww,wh);g.fillStyle='#ebe6d8';g.fillRect(cx-1,wy,2,wh);g.fillRect(cx-ww*.5,wy+wh*.45,ww,2);
          g.fillStyle='#b9b2a2';g.fillRect(cx-ww*.6,wy+wh+2,ww*1.2,3);if(rnd()<.6){g.fillStyle='#4a3524';g.fillRect(cx-ww*.55,wy+wh-3,ww*1.1,5);for(let k=0;k<7;k++){g.fillStyle=['#d5252b','#e9537a','#f0c23a','#ffffff'][Math.floor(rnd()*4)];g.beginPath();g.arc(cx-ww*.5+k*ww/6,wy+wh-5,2.6,0,7);g.fill()}}}}
      if(ground&&shop){for(let x=0;x<w;x+=16){g.fillStyle=(x/16)%2?'#f1ece0':sc;g.fillRect(x,y0+fh*.08,16,fh*.16)}}}
    g.fillStyle='rgba(60,50,40,.25)';g.fillRect(0,h-10,w,10)});
  function townhouse(x,z,rot,w,d,floors,base,opt){const h=floors*3.1,g=new THREE.Group();g.position.set(x,-.1,z);g.rotation.y=rot;scene.add(g);opt=opt||{};
    const wallM=L({map:facade(base,Math.max(2,Math.round(w/2.6)),floors,opt.shop,opt.timber)}),plain=L({color:new THREE.Color(base).convertSRGBToLinear()});
    const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wallM);b.position.y=h/2;b.castShadow=b.receiveShadow=true;g.add(b);
    let r;if(opt.eaves){r=gable(d+.9,d*.52,w+.3,plain,tileM);r.rotation.y=Math.PI/2}else r=gable(w+.5,w*.62,d+.9,plain,tileM);r.position.y=h;g.add(r);
    const ch=new THREE.Mesh(new THREE.BoxGeometry(.8,2.2,.8),L({color:0x8a7f72}));ch.position.set(w*.22,h+(opt.eaves?d*.3:w*.36),-d*.15);ch.castShadow=true;g.add(ch);footprint(x,z,w,d,rot)}
  const PAL=['#e8d9b0','#d9b99a','#c9d2c0','#e3c9a0','#d8a48a','#efe7d2','#c7b8a0','#b9c7cf','#e2cf8f','#d5c1b4'];let pi=0;const pal=()=>PAL[(pi++*3+Math.floor(rnd()*2))%PAL.length];
  // north terrace with the clock tower in the middle, west and east terraces
  let x=139;while(x<191){let w=5.5+rnd()*3;if(x<162&&x+w>161.5)w=162-x;if(x>=162&&x<168){const T=new THREE.Group();T.position.set(165,0,-121.5);scene.add(T);const tw=L({map:facade('#e9e0c8',2,6,false,false)});
      const tb=new THREE.Mesh(new THREE.BoxGeometry(6,22,7),tw);tb.position.y=11;tb.castShadow=true;T.add(tb);const ct=canvasTex(128,128,g=>{g.fillStyle='#22303f';g.beginPath();g.arc(64,64,62,0,7);g.fill();g.strokeStyle='#e7c65a';g.lineWidth=6;g.beginPath();g.arc(64,64,56,0,7);g.stroke();for(let i=0;i<12;i++){const a=i/12*6.283;g.fillStyle='#e7c65a';g.fillRect(64+Math.cos(a)*46-2,64+Math.sin(a)*46-2,5,5)}g.lineWidth=5;g.beginPath();g.moveTo(64,64);g.lineTo(64,24);g.moveTo(64,64);g.lineTo(90,76);g.stroke()});
      const cf=new THREE.Mesh(new THREE.CircleGeometry(2.1,24),new THREE.MeshLambertMaterial({map:ct,transparent:true}));cf.position.set(0,17.5,3.56);T.add(cf);const rf=new THREE.Mesh(new THREE.ConeGeometry(5.4,9,4),tileM);rf.position.y=26.5;rf.rotation.y=Math.PI/4;rf.castShadow=true;T.add(rf);
      const sp=new THREE.Mesh(new THREE.CylinderGeometry(.06,.25,4,6),slate);sp.position.y=32.5;T.add(sp);const ar=new THREE.Mesh(new THREE.BoxGeometry(2.6,3.6,.3),L({color:0x2a2018}));ar.position.set(0,1.8,3.45);T.add(ar);footprint(165,-121.5,6,7,0);x=168;continue}
    if(x+w>191)w=191-x;if(w<3){x+=w;continue}townhouse(x+w/2,-122,0,w,8,3+Math.floor(rnd()*2),pal(),{shop:rnd()<.7,timber:rnd()<.3,eaves:rnd()<.35});x+=w}
  for(const sd of [-1,1]){let z=-116;while(z<-84){let w=5.5+rnd()*3;if(z+w>-84)w=-84-z;if(w<3)break;townhouse(165+sd*30,z+w/2,sd<0?Math.PI/2:-Math.PI/2,w,8,3+Math.floor(rnd()*2),pal(),{shop:rnd()<.6,timber:rnd()<.35,eaves:rnd()<.5});z+=w}}
  // fountain
  {const st=L({color:0xa9a396}),F=new THREE.Group();F.position.set(165,0,-96);scene.add(F);const add=(geo,mat,y)=>{const m=new THREE.Mesh(geo,mat);m.position.y=y;m.castShadow=true;F.add(m);return m};
   add(new THREE.CylinderGeometry(2.3,2.5,.75,10),st,.37);add(new THREE.CylinderGeometry(2.05,2.05,.1,10),new THREE.MeshStandardMaterial({color:0x2f9aa0,roughness:.15}),.72);add(new THREE.BoxGeometry(2.6,1.5,1.3),st,1.1);add(new THREE.BoxGeometry(2.9,.15,1.55),st,1.9);
   for(let i=0;i<6;i++){const a=i/6*TAU;townPosts.push({x:165+Math.cos(a)*1.5,z:-96+Math.sin(a)*1.5})}solids.push({x:165,z:-98,r:34},{x:100,z:-130,r:9},{x:100,z:-180,r:6})}
  // market stalls
  [[150,-104,0xd5252b],[178,-106,0x2f6fb5],[180,-90,0xe8b64a]].forEach(q=>{const S=new THREE.Group();S.position.set(q[0],0,q[1]);S.rotation.y=rnd()*.6;scene.add(S);const tb=new THREE.Mesh(new THREE.BoxGeometry(3,.9,1.4),L({color:0x6b4a2e}));tb.position.y=.45;tb.castShadow=true;S.add(tb);
    const aw=new THREE.Mesh(new THREE.BoxGeometry(3.4,.08,2.2),L({map:stripeMat(q[2]).map}));aw.position.y=2.4;aw.rotation.x=.18;aw.castShadow=true;S.add(aw);[-1.5,1.5].forEach(px=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,2.4,5),white);p.position.set(px,1.2,-.6);S.add(p)});townPosts.push({x:q[0],z:q[1]})});
  // street lamps along the promenade
  {const pts=[];for(let lx=-410;lx<420;lx+=38){pts.push([lx,-66.4],[lx+19,-77.6])}const post=new THREE.InstancedMesh(new THREE.CylinderGeometry(.06,.1,4.2,6),L({color:0x1d2320}),pts.length),lan=new THREE.InstancedMesh(new THREE.SphereGeometry(.24,8,6),new THREE.MeshBasicMaterial({color:0xfff2c4}),pts.length),o=new THREE.Object3D();
   pts.forEach((q,i)=>{o.position.set(q[0],2.1,q[1]);o.updateMatrix();post.setMatrixAt(i,o.matrix);o.position.y=4.35;o.updateMatrix();lan.setMatrixAt(i,o.matrix)});post.castShadow=true;scene.add(post,lan)}
  // stone bridge
  {const st=L({color:0x9a9488}),n=12;for(let i=0;i<n;i++){const z0=-170+i*44/n,z1=z0+44/n,y0=deckY(z0),y1=deckY(z1),len=Math.hypot(44/n,y1-y0),ang=Math.atan2(y1-y0,44/n);
     const dk=new THREE.Mesh(new THREE.BoxGeometry(5.6,.5,len+.05),st);dk.position.set(BRX,(y0+y1)/2-.27,(z0+z1)/2);dk.rotation.x=-ang;dk.castShadow=dk.receiveShadow=true;scene.add(dk);
     [-1,1].forEach(s=>{const pp=new THREE.Mesh(new THREE.BoxGeometry(.35,1,len+.05),st);pp.position.set(BRX+s*2.75,(y0+y1)/2+.45,(z0+z1)/2);pp.rotation.x=-ang;pp.castShadow=true;scene.add(pp)})}
   [-157,-136].forEach(pz=>{const pr=new THREE.Mesh(new THREE.BoxGeometry(5.2,4,1.6),st);pr.position.set(BRX,-.9,pz);scene.add(pr)});
   [-1,1].forEach(s=>walls.push({ax:BRX+s*2.9,az:-170,bx:BRX+s*2.9,bz:-126}))}
}
}
// post-and-rail paddock with cattle
const PAD={x0:-215,x1:-125,z0:12,z1:62};
{const wood=L({color:0x8a6b4a});function rail(ax,az,bx,bz){const l=Math.hypot(bx-ax,bz-az),ry=-Math.atan2(bz-az,bx-ax);[.55,1.05].forEach(y=>{const m=new THREE.Mesh(new THREE.BoxGeometry(l,.1,.05),wood);m.position.set((ax+bx)/2,y,(az+bz)/2);m.rotation.y=ry;m.castShadow=true;scene.add(m)});
   for(let d=0;d<=l;d+=3){const p=new THREE.Mesh(new THREE.BoxGeometry(.12,1.25,.12),wood);p.position.set(ax+(bx-ax)*d/l,.62,az+(bz-az)*d/l);p.castShadow=true;scene.add(p)}walls.push({ax,az,bx,bz})}
 rail(PAD.x0,PAD.z0,PAD.x1,PAD.z0);rail(PAD.x1,PAD.z0,PAD.x1,PAD.z1);rail(PAD.x1,PAD.z1,PAD.x0,PAD.z1);rail(PAD.x0,PAD.z1,PAD.x0,PAD.z0);
 // the farm west of the paddock: a fenced yard with an open-fronted stable, a hay rack and a water trough
 {const fx0=-324,fx1=-250,fz0=2,fz1=66;rail(fx0,fz0,fx1,fz0);rail(fx1,fz0,fx1,fz1);rail(fx0,fz1,fx0,fz0);rail(fx0,fz1,-291,fz1);rail(-281,fz1,fx1,fz1);
  
  const add=(geo,mat,x,y,z,ry)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(ry)m.rotation.y=ry;m.castShadow=m.receiveShadow=true;scene.add(m);return m},plank=L({color:0x6b4a2e}),straw=L({color:0x9a8236}),stone=L({color:0x9a958a});
  // stable: three stalls, open to the yard on the south side
  add(new THREE.BoxGeometry(15,3,.25),plank,-300,1.5,13);[-307.5,-292.5].forEach(x=>add(new THREE.BoxGeometry(.25,3,7),plank,x,1.5,16.5));[-302.5,-297.5].forEach(x=>add(new THREE.BoxGeometry(.15,1.5,6),plank,x,.75,16.2));
  const rf=add(new THREE.BoxGeometry(16.4,.22,9.2),roofM,-300,3.55,17);rf.rotation.x=.16;[-307.4,-302.5,-297.5,-292.6].forEach(x=>add(new THREE.BoxGeometry(.2,2.6,.2),plank,x,1.3,20));
  flatPlane(14.6,6.6,straw,-300,16.6);walls.push({ax:-307.5,az:13,bx:-292.5,bz:13},{ax:-307.5,az:13,bx:-307.5,bz:20},{ax:-292.5,az:13,bx:-292.5,bz:20});
  // hay rack with a round bale, a stack of bales, the trough
  const bale=add(new THREE.CylinderGeometry(.85,.85,1.3,14),straw,FARM.hay[0],.95,FARM.hay[1]);bale.rotation.z=Math.PI/2;
  [[-1,-.8],[1,-.8],[-1,.8],[1,.8]].forEach(q=>add(new THREE.BoxGeometry(.1,1.5,.1),plank,FARM.hay[0]+q[0]*.8,.75,FARM.hay[1]+q[1]*1.1));add(new THREE.BoxGeometry(1.8,.08,2.3),plank,FARM.hay[0],.12,FARM.hay[1]);
  [[0,0,0],[1.25,0,0],[.6,.62,0],[0,0,.75]].forEach(q=>add(new THREE.BoxGeometry(1.2,.6,.7),straw,-316+q[0],.3+q[1],24+q[2]));
  add(new THREE.BoxGeometry(2.6,.75,.95),stone,FARM.water[0],.37,FARM.water[1]);add(new THREE.BoxGeometry(2.3,.05,.68),new THREE.MeshStandardMaterial({color:0x2f9aa0,roughness:.1}),FARM.water[0],.72,FARM.water[1]);
  townPosts.push({x:FARM.hay[0],z:FARM.hay[1]},{x:FARM.water[0]-.7,z:FARM.water[1]},{x:FARM.water[0]+.7,z:FARM.water[1]},{x:-316,z:24});
  solids.push({x:-287,z:34,r:50})}
 chalet(-262,16,0,9,8);
 /* ---- the horse town: places to ride to ---- */
 {const woodPost=L({color:0x6b4a2e}),signBoard=L({color:0xb38a5a}),stone=L({color:0xa9a396}),brick=L({color:0x8a4a36}),iron=new THREE.MeshStandardMaterial({color:0x2b2b2e,roughness:.5,metalness:.7});
  const gold=new THREE.MeshStandardMaterial({color:0xc9a227,roughness:.3,metalness:.85});
  const tx=(lines,bg,fg,w,h,font,icon)=>canvasTex(w||256,h||64,(g,W,Hh)=>{if(bg){g.fillStyle=bg;g.fillRect(0,0,W,Hh)}if(icon)icon(g,W,Hh);g.fillStyle=fg;g.font=font||'600 34px "Barlow Condensed",Arial';g.textAlign='center';g.textBaseline='middle';lines.forEach((t,i)=>g.fillText(t,W/2,Hh*(i+.5)/lines.length+2))});
  const two=(tex,w,h)=>{const G=new THREE.Group();[0,Math.PI].forEach(r=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({map:tex,transparent:true}));m.rotation.y=r;m.position.z=r?-.03:.03;G.add(m)});return G};
  const shoeIcon=(cx,cy,R,col)=>g=>{g.strokeStyle=col;g.lineWidth=R*.38;g.lineCap='round';g.beginPath();g.arc(cx,cy,R,Math.PI*.82,Math.PI*2.18,false);g.stroke();g.fillStyle='rgba(0,0,0,.45)';for(let k=0;k<6;k++){const a=Math.PI*(.95+k*.22);g.beginPath();g.arc(cx+Math.cos(a)*R,cy+Math.sin(a)*R,R*.07,0,7);g.fill()}};
  const place=(name,x,z,r,blurb)=>PLACES.push({name,x,z,r,blurb,seen:false});
  const at=(x,z)=>terrainH(x,z);
  function signpost(x,z,dests){const y0=at(x,z),P=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,3,6),woodPost);P.position.set(x,y0+1.5,z);P.castShadow=true;scene.add(P);townPosts.push({x,z});
    dests.forEach((d,i)=>{const G=new THREE.Group(),dist=Math.round(Math.hypot(d[1]-x,d[2]-z)/10)*10,t=tx([d[0]+'   '+(dist>=1000?(dist/1000).toFixed(1)+' km':dist+' m')],null,'#2a1c10',512,64,'600 40px "Barlow Condensed",Arial');
      const b=new THREE.Mesh(new THREE.BoxGeometry(1.9,.3,.05),signBoard);b.castShadow=true;G.add(b);const tp=new THREE.Mesh(new THREE.BoxGeometry(.21,.21,.05),signBoard);tp.rotation.z=Math.PI/4;tp.position.x=.95;G.add(tp);G.add(two(t,1.8,.26));
      G.position.set(x,y0+2.65-i*.38,z);G.rotation.y=-Math.atan2(d[2]-z,d[1]-x);G.translateX(1.02);scene.add(G)})}
  function hitch(x,z,rot,l){const G=new THREE.Group();G.position.set(x,at(x,z),z);G.rotation.y=rot;scene.add(G);[-l/2,l/2].forEach(px=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,1.1,6),woodPost);p.position.set(px,.55,0);p.castShadow=true;G.add(p)});
    const r=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,l,6),woodPost);r.rotation.z=Math.PI/2;r.position.y=1.02;G.add(r);[-.3,.4].forEach(px=>{const ri=new THREE.Mesh(new THREE.TorusGeometry(.06,.012,5,10),iron);ri.position.set(px,.95,.06);G.add(ri)});
    const c=Math.cos(rot),s=Math.sin(rot);walls.push({ax:x-c*l/2,az:z+s*l/2,bx:x+c*l/2,bz:z-s*l/2})}
  function trough(x,z,rot){const G=new THREE.Group();G.position.set(x,at(x,z),z);G.rotation.y=rot;scene.add(G);const b=new THREE.Mesh(new THREE.BoxGeometry(2.4,.7,.9),stone);b.position.y=.35;b.castShadow=true;G.add(b);
    const w=new THREE.Mesh(new THREE.BoxGeometry(2.15,.04,.66),new THREE.MeshStandardMaterial({color:0x2f8f94,roughness:.1}));w.position.y=.66;G.add(w);const c=Math.cos(rot),s=Math.sin(rot);walls.push({ax:x-c*1.2,az:z+s*1.2,bx:x+c*1.2,bz:z-s*1.2})}
  function person(x,z,rot,shirt,o){o=o||{};const y=o.y!==undefined?o.y:at(x,z);if(!o.parent&&!o.seated)townPosts.push({x,z});return addPerson(x,z,rot,shirt,o,y)}
  PERSON=person;const SHIRTS=[0x9b2f2f,0x2f5d8a,0xe0d6c0,0x3f6b3f,0x7a5a8a,0xc98a2f,0x444444,0xf2efe6];const shirt=()=>SHIRTS[Math.floor(rnd()*SHIRTS.length)];

  // the farrier's forge against the west terrace of the square
  {const G=new THREE.Group();G.position.set(140.2,at(141,-104),-104);scene.add(G);const add=(geo,m,x,y,z,ry)=>{const q=new THREE.Mesh(geo,m);q.position.set(x,y,z);if(ry)q.rotation.y=ry;q.castShadow=true;q.receiveShadow=true;G.add(q);return q};
   add(new THREE.BoxGeometry(1.2,.95,1.5),brick,.6,.47,0);add(new THREE.BoxGeometry(.9,.06,1.1),new THREE.MeshBasicMaterial({color:0xff6a1a}),.62,.96,0);add(new THREE.BoxGeometry(.5,.2,.8),new THREE.MeshBasicMaterial({color:0xffb347}),.62,1,0);
   const hood=add(new THREE.ConeGeometry(.95,1.1,4),brick,.55,1.95,0,Math.PI/4);add(new THREE.BoxGeometry(.4,2.2,.4),brick,.35,3.3,0);
   const roof=add(new THREE.BoxGeometry(4.2,.1,5),L({color:0x5a4232}),2.1,2.75,0);roof.rotation.z=-.22;[[4,-2.3],[4,2.3]].forEach(q=>add(new THREE.CylinderGeometry(.08,.08,2.4,6),woodPost,q[0],1.2,q[1]));
   add(new THREE.CylinderGeometry(.28,.32,.62,10),L({color:0x5a3a22}),2.4,.31,-.6);const an=new THREE.Group();an.position.set(2.4,.62,-.6);G.add(an);
   [[.62,.16,.22,0,.18],[.3,.14,.18,-.05,.05],[.36,.1,.12,.35,.1]].forEach(q=>{const m=new THREE.Mesh(new THREE.BoxGeometry(q[0],q[1],q[2]),iron);m.position.set(q[3],q[4],0);m.castShadow=true;an.add(m)});
   add(new THREE.CylinderGeometry(.35,.32,.5,12),L({color:0x5a3a22}),1.2,.25,1.3);
   for(let k=0;k<6;k++){const s=new THREE.Mesh(new THREE.TorusGeometry(.085,.016,5,12,Math.PI*1.45),iron);s.position.set(.03,1.5+(k%2)*.25,-1.4+k*.32);s.rotation.set(0,Math.PI/2,Math.PI*.78);G.add(s)}
   const sg=new THREE.Group();sg.position.set(.05,3.6,1.9);G.add(sg);const br=new THREE.Mesh(new THREE.BoxGeometry(1.1,.05,.05),iron);br.position.x=.55;sg.add(br);
   const bd=two(tx(['HUFSCHMIED'],'#2a2420','#e7d6b0',256,256,'700 40px "Barlow Condensed",Arial',g=>{shoeIcon(128,108,52,'#c9a227')(g);g.translate(0,58)}),.85,.85);bd.position.set(.75,-.5,0);bd.rotation.y=Math.PI/2;sg.add(bd);
   trough(144,-109,Math.PI/2);person(142.6,-103.5,Math.PI*.5,0x3a2a1e,{work:1,hat:0x2a2018});walls.push({ax:140.2,az:-105.6,bx:141.4,bz:-105.6})}
  // the saddlery on the east terrace
  {const G=new THREE.Group();G.position.set(190.8,at(190,-100),-100);scene.add(G);const add=(geo,m,x,y,z)=>{const q=new THREE.Mesh(geo,m);q.position.set(x,y,z);q.castShadow=true;G.add(q);return q};
   const lea=[0x5a3018,0x2e1c10,0x7a4a22];for(let k=0;k<2;k++){const z=-1.3+k*2.4;[-.35,.35].forEach(dz=>{add(new THREE.BoxGeometry(.06,.9,.06),woodPost,-1.2,.45,z+dz);add(new THREE.BoxGeometry(.06,.9,.06),woodPost,-.6,.45,z+dz)});add(new THREE.BoxGeometry(.9,.08,.12),woodPost,-.9,.92,z);
     const sd=add(new THREE.SphereGeometry(.33,14,8,0,TAU,0,Math.PI/2),L({color:lea[k]}),-.9,.93,z);sd.scale.set(1.45,.55,1.05);add(new THREE.BoxGeometry(.22,.4,.03),L({color:lea[k]}),-.9,.7,z+.3).rotation.x=.2;add(new THREE.BoxGeometry(.22,.4,.03),L({color:lea[k]}),-.9,.7,z-.3).rotation.x=-.2}
   for(let k=0;k<4;k++)add(new THREE.TorusGeometry(.16,.012,4,14),L({color:lea[k%3]}),-.05,1.7,-1.2+k*.5).rotation.y=Math.PI/2;
   const aw=add(new THREE.BoxGeometry(1.4,.06,4.6),L({map:stripeMat(0x2e5a3a).map}),-.7,2.6,0);aw.rotation.z=.3;
   const sg=new THREE.Group();sg.position.set(-.05,3.6,2.4);G.add(sg);const br=new THREE.Mesh(new THREE.BoxGeometry(1.1,.05,.05),iron);br.position.x=-.55;sg.add(br);
   const bd=two(tx(['SATTLEREI'],'#24382c','#efe6cc',256,256,'700 40px "Barlow Condensed",Arial',g=>{g.fillStyle='#c98a4a';g.beginPath();g.ellipse(128,108,62,26,0,Math.PI,0);g.fill();g.fillRect(70,100,116,12);g.fillStyle='#8a5a2a';g.fillRect(118,118,20,46);g.translate(0,58)}),.85,.85);bd.position.set(-.75,-.5,0);bd.rotation.y=-Math.PI/2;sg.add(bd);
   person(189,-98.5,Math.PI,0xe0d6c0,{hair:0xb8b0a0});walls.push({ax:189.4,az:-101.7,bx:190.6,bz:-101.7},{ax:189.4,az:-98.3,bx:190.6,bz:-98.3})}
  // the inn on the north side, with tables out on the cobbles
  {const sg=two(tx(['GASTHOF','ZUM GOLDENEN HUFEISEN'],'#3a1e16','#e9c766',512,192,'700 44px "Barlow Condensed",Arial',g=>{shoeIcon(256,96,40,'rgba(233,199,102,.25)')(g)}),5.2,1.9);sg.position.set(151,4.2,-117.85);scene.add(sg);
   [[146,-112.5],[151,-111.8],[156.2,-112.6]].forEach((q,k)=>{const G=new THREE.Group();G.position.set(q[0],at(q[0],q[1]),q[1]);scene.add(G);
     const tb=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.05,12),woodPost);tb.position.y=.75;tb.castShadow=true;G.add(tb);const lg=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,.75,6),iron);lg.position.y=.37;G.add(lg);
     const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,2.5,6),white);pole.position.y=1.25;G.add(pole);const um=new THREE.Mesh(new THREE.ConeGeometry(1.4,.55,10,1,true),L({color:[0xb8322a,0xf1ece0,0x2e5a3a][k],side:THREE.DoubleSide}));um.position.y=2.45;um.castShadow=true;G.add(um);
     [-1,1].forEach(s=>{if(rnd()<.7)person(q[0]+s*.8,q[1],s>0?Math.PI:0,shirt(),{seated:1})});townPosts.push({x:q[0],z:q[1]})});
   hitch(160,-111.6,0,3.4);trough(155.6,-108.6,0)}
  // a bronze horse will rear over the fountain; a banner for the horse fair hangs across the square
  {const b=two(tx(['PFERDEMARKT  ·  JEDEN SAMSTAG'],'#8e2a22','#f4ead2',1024,64,'700 42px "Barlow Condensed",Arial'),26,1.5);b.position.set(165,6.4,-84.6);scene.add(b);
   const fl=[0xd5252b,0xffffff,0xe8b64a,0x2f6fb5];const N=60,im=new THREE.InstancedMesh(new THREE.ConeGeometry(.22,.45,3),L({color:0xffffff,side:THREE.DoubleSide}),N*3),o=new THREE.Object3D(),c=new THREE.Color();let n=0;
   [[139,-90,191,-110],[139,-110,191,-90],[139,-100,191,-100]].forEach(L2=>{for(let i=0;i<N;i++){const t=(i+.5)/N;o.position.set(lerp(L2[0],L2[2],t),6.2-1.6*Math.sin(Math.PI*t)-.25,lerp(L2[1],L2[3],t));o.rotation.set(Math.PI,Math.atan2(L2[3]-L2[1],L2[2]-L2[0]),0);o.scale.set(1,1,.12);o.updateMatrix();im.setMatrixAt(n,o.matrix);c.setHex(fl[i%4]);im.setColorAt(n,c);n++}});scene.add(im)}
  // people in the square
  [[148,-101.5,1.2],[152,-102,3.6],[176.5,-104,1.6],[180.6,-108,-.3],[178.5,-88.2,.6],[168,-92,2.4],[161.5,-94,-1.2],[171,-100.5,3]].forEach(q=>person(q[0],q[1],q[2],shirt()));
  hitch(137,-80.5,0,3.2);hitch(193,-80.5,0,3.2);
  place('Marktplatz',165,-98,15,'The market square, with a bronze stallion over the fountain and the horse fair every Saturday.');
  place('Hufschmiede',142.5,-103,5,'The farrier\'s forge. Halt here and press F to have him shod.');
  place('Sattlerei',188.5,-100,5,'The saddlery. Halt here and press F to try a different saddle cloth and bridle.');
  place('Gasthof zum Goldenen Hufeisen',157,-110,5,'The inn. Halt at the rail and press F to tie him up and rest.');
  SPOTS.push({k:'shoe',x:142.5,z:-103,r:3.6,hint:'Press F to have the farrier shoe him.'},{k:'tack',x:188.5,z:-100,r:3.6,hint:'Press F to try a different saddle cloth and bridle.'},
    {k:'rest',x:161.2,z:-109.4,r:2.8,hint:'Press F to tie him up at the inn and rest.',msg:'You tie him to the rail outside the Goldenes Hufeisen and go in for coffee and Apfelstrudel. He dozes in the sun. Press F to mount again.'},
    {k:'trough',x:155.6,z:-107.2,r:2.6,hint:'Press F to let him drink at the trough.'},{k:'trough',x:145.6,z:-109,r:2.6,hint:'Press F to let him drink at the trough.'});

  // the riding centre on the east meadow: indoor school, livery stables, yard and paddock
  {const hw=L({color:0x8a6a48}),plank=L({color:0x6b4a2e}),cx=330,cz=10;
   const st=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#d9c69c';g.fillRect(0,0,w,h);for(let i=0;i<3000;i++){g.fillStyle=`hsl(40,${30+rnd()*15}%,${60+rnd()*18}%)`;g.fillRect(rnd()*w,rnd()*h,2,2)}});st.wrapS=st.wrapT=THREE.RepeatWrapping;st.repeat.set(16,8);flatPlane(44,22,L({map:st}),cx,cz);
   const kb=(ax,az,bx,bz)=>{const l=Math.hypot(bx-ax,bz-az),m=new THREE.Mesh(new THREE.BoxGeometry(l,1.4,.12),plank);m.position.set((ax+bx)/2,.7,(az+bz)/2);m.rotation.y=-Math.atan2(bz-az,bx-ax);m.castShadow=m.receiveShadow=true;scene.add(m);walls.push({ax,az,bx,bz})};
   kb(308,-1,352,-1);kb(308,21,352,21);kb(352,-1,352,21);kb(308,-1,308,7);kb(308,13,308,21);
   for(let x=308;x<=352;x+=4)for(const z of [-1,21]){const p=new THREE.Mesh(new THREE.BoxGeometry(.3,6,.3),hw);p.position.set(x,3,z);p.castShadow=true;scene.add(p)}
   for(const x of [308,352])for(let z=3;z<21;z+=4){if(x===308&&z>6&&z<14)continue;const p=new THREE.Mesh(new THREE.BoxGeometry(.3,6,.3),hw);p.position.set(x,3,z);scene.add(p)}
   const r=gable(24.5,4.2,46,hw,roofM);r.rotation.y=Math.PI/2;r.position.set(cx,6,cz);scene.add(r);
   const ts=two(tx(['REITHALLE'],'#2a2018','#f1e6c8',512,96,'700 64px "Barlow Condensed",Arial'),5,.95);ts.position.set(307.75,7.1,cz);ts.rotation.y=Math.PI/2;scene.add(ts);
   for(let k=0;k<5;k++){const m=new THREE.Mesh(new THREE.BoxGeometry(.6,.6,.04),L({color:0xf4f1ea}));m.position.set(312+k*9.5,1.7,20.9);scene.add(m)}
   [[320,4],[340,15]].forEach(q=>{const G=new THREE.Group();G.position.set(q[0],0,q[1]);scene.add(G);[-1,1].forEach(s=>{const w=new THREE.Mesh(new THREE.BoxGeometry(.1,1.1,.1),white);w.position.set(0,.55,s*1.7);G.add(w)});const pl=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,3.4,8),stripeMat(0x2f6fb5));pl.rotation.x=Math.PI/2;pl.position.y=.6;G.add(pl)});
   solids.push({x:cx,z:cz,r:30});
   // livery stables facing the yard
   const sx=330,sz=50,door=canvasTex(512,64,(g,w,h)=>{g.fillStyle='#7a5638';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=6){g.fillStyle='rgba(0,0,0,.12)';g.fillRect(0,y,w,1)}for(let k=0;k<8;k++){const x=16+k*62;g.fillStyle='#1c140e';g.fillRect(x,8,40,22);g.fillStyle='#3e6b45';g.fillRect(x,30,40,30);g.strokeStyle='#e9e2cf';g.lineWidth=2;g.beginPath();g.moveTo(x,30);g.lineTo(x+40,60);g.moveTo(x+40,30);g.lineTo(x,60);g.stroke()}});
   const bm=[L({color:0x7a5638}),L({color:0x7a5638}),L({color:0x7a5638}),L({color:0x7a5638}),L({map:door}),L({color:0x7a5638})];const bb=new THREE.Mesh(new THREE.BoxGeometry(34,3,8),bm);bb.rotation.y=Math.PI;bb.position.set(sx,1.5,sz);bb.castShadow=bb.receiveShadow=true;scene.add(bb);
   const sr=gable(11,2.6,35,hw,roofM);sr.rotation.y=Math.PI/2;sr.position.set(sx,3,sz);scene.add(sr);footprint(sx,sz,34,8,0);
   const ss=two(tx(['REITSTALL HÖHEMATTE'],'#2a2018','#f1e6c8',512,64,'700 44px "Barlow Condensed",Arial'),5,.62);ss.position.set(sx,3.4,sz-4.1);scene.add(ss);
   
   [[312,62,0],[313.3,62,0],[312.6,62,.62]].forEach(q=>{const b=new THREE.Mesh(new THREE.BoxGeometry(1.2,.6,.7),L({color:0x9a8236}));b.position.set(q[0],.3+q[2],q[1]-6);b.castShadow=true;scene.add(b)});townPosts.push({x:312.6,z:56});
   hitch(305,40,Math.PI/2,3);trough(352,40.5,0);person(322,38,2.2,0x2f5d8a,{hat:0x15110e});person(345,30,-.4,0x9b2f2f);
   rail(360,26,415,26);rail(415,26,415,72);rail(415,72,360,72);rail(360,72,360,52);rail(360,46,360,26);
   place('Reitzentrum',330,30,26,'The riding centre: the indoor school, the livery stables and the paddock with the resident horses.');
   SPOTS.push({k:'rest',x:330,z:44.2,r:6,hint:'Press F to put him in a stable to rest.',msg:'You untack him and put him in a box with deep straw and a full haynet. Press F to tack up again.'},{k:'trough',x:352,z:39,r:2.8,hint:'Press F to let him drink.'})}
  // the grandstand, judge's box and bunting at the arena
  {const G=new THREE.Group();G.position.set(0,0,-16);scene.add(G);const wd=L({color:0x6b4a2e}),seats=[0xb8322a,0x2f5d8a,0xf1ece0];
   for(let k=0;k<4;k++){const s=new THREE.Mesh(new THREE.BoxGeometry(30,.45*(k+1),.85),wd);s.position.set(0,.225*(k+1),2-k*.85);s.castShadow=s.receiveShadow=true;G.add(s);const c=new THREE.Mesh(new THREE.BoxGeometry(29.6,.06,.35),L({color:seats[k%3]}));c.position.set(0,.45*(k+1)+.03,2.1-k*.85);G.add(c)}
   const rf=new THREE.Mesh(new THREE.BoxGeometry(31,.12,4.6),L({color:0x3b4a5a}));rf.position.set(0,4.4,.6);rf.rotation.x=-.12;rf.castShadow=true;G.add(rf);for(let x=-15;x<=15;x+=5){const p=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,4.4,6),white);p.position.set(x,2.2,-1.1);G.add(p)}
   for(let i=0;i<14;i++){const k=Math.floor(rnd()*4),px=-13.5+rnd()*27;person(px,-16+2-k*.85-.15,-Math.PI/2,shirt(),{seated:1,y:.45*(k+1)-.02})}footprint(0,-16,30,4.2,0);
   const jb=new THREE.Group();jb.position.set(36,0,0);scene.add(jb);const jw=new THREE.Mesh(new THREE.BoxGeometry(2.4,2.3,2.4),L({color:0xf1ece0}));jw.position.y=1.15;jw.castShadow=true;jb.add(jw);
   const jwn=new THREE.Mesh(new THREE.BoxGeometry(.05,.6,1.8),L({color:0x26323c}));jwn.position.set(-1.21,1.5,0);jb.add(jwn);const jr=new THREE.Mesh(new THREE.ConeGeometry(2.1,1,4),roofM);jr.position.y=2.8;jr.rotation.y=Math.PI/4;jb.add(jr);footprint(36,0,2.4,2.4,0);person(35.6,0,Math.PI,0x1c2a44,{seated:1,y:.3,hat:0x15110e});
   const fl=[0xd5252b,0xffffff,0xe8b64a,0x2f6fb5,0x2e8b57];const N=50,im=new THREE.InstancedMesh(new THREE.ConeGeometry(.16,.34,3),L({color:0xffffff,side:THREE.DoubleSide}),N*4),o=new THREE.Object3D(),c=new THREE.Color();let n=0;
   [[-30,-10.4,30,-10.4],[-30,10.4,30,10.4]].forEach(q=>{for(const x of [q[0],0,q[2]]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,2.6,5),white);p.position.set(x,1.3,q[1]);scene.add(p)}
     for(let i=0;i<N*2;i++){const t=(i+.5)/(N*2),seg=t<.5?t*2:(t-.5)*2;o.position.set(lerp(q[0],q[2],t),2.5-.55*Math.sin(Math.PI*seg)-.17,q[1]);o.rotation.set(Math.PI,0,0);o.scale.set(1,1,.12);o.updateMatrix();im.setMatrixAt(n,o.matrix);c.setHex(fl[i%5]);im.setColorAt(n,c);n++}});scene.add(im);
   place('Höhematte arena',0,0,28,'The dressage arena, the grandstand and the show-jumping course.')}
  place('Bauernhof',-290,36,30,'The farm: hay, a water trough and a stall where he can rest.');
  place('Steinbrücke',100,-148,12,'The old stone bridge over the river.');
  place('Wasserfall',FALLB[0],FALLB[1],22,'The waterfall coming down off the north wall.');
  place('Aussichtspunkt',SUMMIT[0],SUMMIT[1],12,'The viewpoint at the top of the trail.');
  /* ---- a smaller, more varied town along the promenade ---- */
  {const tileR=L({color:0x9a4a32}),slateR=L({color:0x4f5862}),copper=L({color:0x5f9a84}),dkw=L({color:0x3a2a1e}),steel=new THREE.MeshStandardMaterial({color:0xb8bcc0,roughness:.35,metalness:.8});
   const fac=o=>canvasTex(512,256,(g,W,Hh)=>{g.fillStyle=o.base;g.fillRect(0,0,W,Hh);for(let i=0;i<900;i++){g.fillStyle=`rgba(${rnd()<.5?0:255},${rnd()<.5?0:255},${rnd()<.5?0:255},.03)`;g.fillRect(rnd()*W,rnd()*Hh,8+rnd()*24,4+rnd()*10)}
     const F=o.floors,fh=Hh/F,cw=W/o.cols;if(o.plinth){g.fillStyle=o.plinth;g.fillRect(0,Hh-fh*.3,W,fh*.3)}
     for(let f=0;f<F;f++){const y0=f*fh,gr=f===F-1;
       if(o.timber&&!gr){g.fillStyle='#3a2a1c';g.fillRect(0,y0,W,5);for(let c=0;c<=o.cols;c++){g.fillRect(c*cw-3,y0,6,fh);if(c<o.cols&&(c+f)%2===0){g.save();g.translate(c*cw,y0+fh);g.rotate(-Math.atan2(fh,cw*.3));g.fillRect(0,-3,Math.hypot(fh,cw*.3),5);g.restore()}}}
       for(let c=0;c<o.cols;c++){const cx=(c+.5)*cw;
         if(gr&&c===o.door){const dw=Math.min(cw*.5,o.wide?cw*.8:60),dh=fh*(o.wide?.82:.7);g.fillStyle=o.doorC||'#4a2e19';g.fillRect(cx-dw/2,Hh-dh,dw,dh);if(o.wide||o.arch){g.beginPath();g.arc(cx,Hh-dh,dw/2,Math.PI,0);g.fill()}g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=2;g.strokeRect(cx-dw/2,Hh-dh,dw,dh);continue}
         if(gr&&o.shop){g.fillStyle='#e9e2cf';g.fillRect(cx-cw*.4,y0+fh*.22,cw*.8,fh*.62);g.fillStyle='#22303a';g.fillRect(cx-cw*.36,y0+fh*.26,cw*.72,fh*.54);continue}
         const ww=cw*.4,wh=fh*.52,wy=y0+fh*.22;if(o.shut){g.fillStyle=o.shut;g.fillRect(cx-ww*.95,wy,ww*.42,wh);g.fillRect(cx+ww*.53,wy,ww*.42,wh)}
         g.fillStyle=o.frame||'#efe9da';g.fillRect(cx-ww/2-3,wy-3,ww+6,wh+6);if(o.arch){g.beginPath();g.arc(cx,wy,ww/2+3,Math.PI,0);g.fill()}
         g.fillStyle='#26323c';g.fillRect(cx-ww/2,wy,ww,wh);if(o.arch){g.beginPath();g.arc(cx,wy,ww/2,Math.PI,0);g.fill()}g.fillStyle=o.frame||'#efe9da';g.fillRect(cx-1,wy,2,wh);g.fillRect(cx-ww/2,wy+wh*.45,ww,2);
         if(o.boxes&&rnd()<.7){g.fillStyle='#4a3524';g.fillRect(cx-ww*.55,wy+wh-2,ww*1.1,5);for(let k=0;k<7;k++){g.fillStyle=['#d5252b','#e9537a','#f0c23a','#ffffff'][Math.floor(rnd()*4)];g.beginPath();g.arc(cx-ww*.5+k*ww/6,wy+wh-4,2.6,0,7);g.fill()}}}}
     if(o.band){g.fillStyle=o.band;g.fillRect(0,Hh-fh-6,W,6)}
     if(o.sign){const sy=F>1?Hh-fh-fh*.24:8;g.fillStyle=o.signBg||'#2a2018';g.fillRect(W*.18,sy,W*.64,fh*.2);g.fillStyle=o.signFg||'#efe2b8';g.font=`700 ${Math.round(fh*.15)}px "Barlow Condensed",Arial`;g.textAlign='center';g.textBaseline='middle';g.fillText(o.sign,W/2,sy+fh*.1+1)}});
   function building(x,z,rot,o){const G=new THREE.Group();G.position.set(x,at(x,z)-.2,z);G.rotation.y=rot;scene.add(G);
     const front=L({map:fac(o)}),back=L({map:fac(Object.assign({},o,{door:-1,sign:null,shop:false}))}),side=L({map:fac(Object.assign({},o,{cols:Math.max(1,Math.round(o.d/3.4)),door:-1,sign:null,shop:false}))}),cap=L({color:new THREE.Color(o.base).convertSRGBToLinear()});
     const b=new THREE.Mesh(new THREE.BoxGeometry(o.w,o.h,o.d),[side,side,cap,cap,front,back]);b.position.y=o.h/2;b.castShadow=b.receiveShadow=true;G.add(b);
     const rm=o.roofM||tileR,rh=o.rh||o.w*.3;let r;
     if(o.roof==='gx'){r=gable(o.d+1.2,rh,o.w+.8,cap,rm);r.rotation.y=Math.PI/2;r.position.y=o.h;G.add(r)}
     else if(o.roof==='gz'){r=gable(o.w+1.2,rh,o.d+.8,cap,rm);r.position.y=o.h;G.add(r)}
     else if(o.roof==='hip'||o.roof==='mans'){const R=new THREE.Group();R.position.y=o.h+(o.roof==='mans'?rh*.3:rh/2);R.scale.set((o.w+.8)/1.414,o.roof==='mans'?rh*.6:rh,(o.d+.8)/1.414);G.add(R);
       const c=new THREE.Mesh(o.roof==='mans'?new THREE.CylinderGeometry(.62,1,1,4):new THREE.ConeGeometry(1,1,4),rm);c.rotation.y=Math.PI/4;c.castShadow=true;R.add(c);
       if(o.roof==='mans'){const t=new THREE.Mesh(new THREE.ConeGeometry(.62,.5,4),rm);t.rotation.y=Math.PI/4;t.position.y=.75;R.add(t)}}
     else{r=new THREE.Mesh(new THREE.BoxGeometry(o.w+.3,.3,o.d+.3),L({color:0x6a6a66}));r.position.y=o.h+.15;r.castShadow=true;G.add(r)}
     if(o.eave){const e=new THREE.Mesh(new THREE.BoxGeometry(o.w+.9,.18,1.4),rm);e.position.set(0,o.h*(o.eave),o.d/2+.6);e.rotation.x=.25;e.castShadow=true;G.add(e)}
     footprint(x,z,o.w,o.d,rot);return G}
   const add=(G,geo,m,x,y,z,ry)=>{const q=new THREE.Mesh(geo,m);q.position.set(x,y,z);if(ry)q.rotation.y=ry;q.castShadow=true;G.add(q);return q};
   const hang=(x,y,z,ry,tex,s)=>{const G=new THREE.Group();G.position.set(x,y,z);G.rotation.y=ry;scene.add(G);const br=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,1.1),L({color:0x222222}));br.position.z=.55;G.add(br);const bd=two(tex,s||.8,s||.8);bd.position.set(0,-.48,.75);bd.rotation.y=Math.PI/2;G.add(bd);return G};

   // the railway station, its platform, a train waiting and the line running west
   {const G=building(-200,-95,0,{w:30,d:10,h:6.5,floors:2,cols:9,door:4,base:'#e7dcc0',plinth:'#a89f8c',arch:1,frame:'#f4efe2',roof:'hip',roofM:slateR,rh:3.2,sign:'BAHNHOF HÖHEMATTE',signBg:'#1f3550',signFg:'#f4efe2',band:'#a89f8c'});
    const T=new THREE.Group();G.add(T);add(T,new THREE.BoxGeometry(3.4,13,3.4),L({color:0xe7dcc0}),0,6.5,1.5);const ct=canvasTex(128,128,g=>{g.fillStyle='#f4efe2';g.beginPath();g.arc(64,64,62,0,7);g.fill();g.strokeStyle='#111';g.lineWidth=5;g.beginPath();g.arc(64,64,58,0,7);g.stroke();for(let i=0;i<12;i++){const a=i/12*6.283;g.fillStyle='#111';g.fillRect(64+Math.cos(a)*46-3,64+Math.sin(a)*46-3,6,6)}g.lineWidth=6;g.beginPath();g.moveTo(64,64);g.lineTo(64,22);g.moveTo(64,64);g.lineTo(94,70);g.stroke();g.fillStyle='#c22';g.beginPath();g.arc(64,22,6,0,7);g.fill()});
    const cf=new THREE.Mesh(new THREE.CircleGeometry(1.3,24),new THREE.MeshLambertMaterial({map:ct,transparent:true}));cf.position.set(0,11,3.22);T.add(cf);const tr=add(T,new THREE.ConeGeometry(2.7,3,4),slateR,0,14.5,1.5);tr.rotation.y=Math.PI/4;
    const cn=add(G,new THREE.BoxGeometry(14,.2,3.4),slateR,0,3.6,6.6);cn.rotation.x=-.1;for(const px of [-6.6,-2.2,2.2,6.6])add(G,new THREE.CylinderGeometry(.09,.09,3.5,6),L({color:0x2a3a2a}),px,1.75,8.1);
    const pl=new THREE.Mesh(new THREE.BoxGeometry(70,.55,4),L({color:0x9a958a}));pl.position.set(-200,.27,-106.5);pl.receiveShadow=true;scene.add(pl);footprint(-200,-106.5,70,4,0);
    for(let px=-228;px<=-172;px+=8){const p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,3.4,6),L({color:0x2a3a2a}));p.position.set(px,2.25,-105.6);scene.add(p)}const pc=new THREE.Mesh(new THREE.BoxGeometry(60,.18,3.2),slateR);pc.position.set(-200,4,-106.5);pc.castShadow=true;scene.add(pc);
    const rail=L({color:0x5a5650}),sl=new THREE.InstancedMesh(new THREE.BoxGeometry(.25,.12,2.4),L({color:0x5a4632}),600),o=new THREE.Object3D();let n=0;for(let x=-425;x<-55&&n<600;x+=.7){o.position.set(x,at(x,-111.25)+.06,-111.25);o.updateMatrix();sl.setMatrixAt(n++,o.matrix)}sl.count=n;scene.add(sl);
    for(const rz of [-110.53,-111.97]){const r=new THREE.Mesh(new THREE.BoxGeometry(370,.14,.08),rail);r.position.set(-240,.18,rz);scene.add(r)}flatPlane(370,3.2,L({color:0x7d776c}),-240,-111.25);
    const car=(x,loco)=>{const C=new THREE.Group();C.position.set(x,.35,-111.25);scene.add(C);const wt=canvasTex(512,64,g=>{g.fillStyle='#b8222a';g.fillRect(0,0,512,64);g.fillStyle='#efe6cf';g.fillRect(0,8,512,26);for(let k=0;k<(loco?2:9);k++){g.fillStyle='#1d2730';g.fillRect(loco?40+k*380:18+k*55,11,loco?60:40,20)}g.fillStyle='#8a181e';g.fillRect(0,48,512,16)});
      const bm=L({map:wt}),bc=L({color:0xb8222a});const bx=new THREE.Mesh(new THREE.BoxGeometry(loco?15:19,2.9,2.9),[bc,bc,bc,bc,bm,bm]);bx.position.y=2;bx.castShadow=true;C.add(bx);const rf=new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.45,loco?15:19,12,1,false,0,Math.PI),L({color:0x5a5a5a}));rf.rotation.z=Math.PI/2;rf.rotation.y=Math.PI/2;rf.scale.set(1,.25,1);rf.position.y=3.45;C.add(rf);
      for(const bxp of [-(loco?5:7),(loco?5:7)]){const bg=new THREE.Mesh(new THREE.BoxGeometry(2.8,.7,2.2),L({color:0x222222}));bg.position.set(bxp,.25,0);C.add(bg)}if(loco){const pg=new THREE.Mesh(new THREE.BoxGeometry(.1,1.6,1.6),L({color:0x333333}));pg.position.set(-1,4.2,0);C.add(pg)}footprint(x,-111.25,loco?15:19,2.9,0)};
    car(-226,true);car(-208);car(-188.5);
    [[-205,-88,.3],[-196,-89,2.9],[-188,-106.2,-1.5]].forEach(q=>person(q[0],q[1],q[2],shirt()));
    place('Bahnhof',-200,-85,9,'The railway station. The local train waits at the platform.')}
   // the bakery, half-timbered, with a pretzel over the door
   {const G=building(-300,-91,0,{w:9,d:8,h:6.2,floors:2,cols:3,door:1,base:'#efe1c0',timber:1,shop:1,boxes:1,shut:'#7a2f2a',roof:'gz',roofM:tileR,rh:4.4,eave:.42,sign:'BÄCKEREI',signBg:'#5a2e1a'});
    hang(-297,3.8,-86.9,0,canvasTex(256,256,g=>{g.strokeStyle='#c98a3a';g.lineWidth=26;g.lineCap='round';g.beginPath();g.moveTo(50,190);g.bezierCurveTo(10,40,150,20,128,130);g.bezierCurveTo(106,20,246,40,206,190);g.moveTo(70,170);g.lineTo(186,120);g.moveTo(186,170);g.lineTo(70,120);g.stroke();g.fillStyle='#fff';for(let i=0;i<30;i++){g.fillRect(40+Math.random()*176,40+Math.random()*150,4,3)}}),.9);
    const t=new THREE.Group();t.position.set(-304,at(-304,-84.5),-84.5);scene.add(t);add(t,new THREE.BoxGeometry(1.6,.06,.8),L({color:0x6b4a2e}),0,.75,0);add(t,new THREE.BoxGeometry(.08,.75,.08),L({color:0x222222}),0,.37,0);person(-305.2,-84.5,0,0xe0d6c0,{seated:1});
    person(-298.5,-86.6,Math.PI/2,0xf2efe6,{hat:0xf2efe6});townPosts.push({x:-304,z:-84.5});
    place('Bäckerei',-300,-85,6,'The bakery. Halt here and press F: you get a pretzel, he gets a carrot.');SPOTS.push({k:'treat',x:-300,z:-85,r:3.6,hint:'Press F to buy a pretzel and a carrot for him.'})}
   // the post office, yellow under a mansard roof
   building(-132,-93,0,{w:12,d:10,h:7.5,floors:2,cols:4,door:1,base:'#e3c35a',plinth:'#8f8676',frame:'#f6efe0',roof:'mans',roofM:slateR,rh:4,sign:'POSTAMT',signBg:'#22303a',signFg:'#f3d36a'});
   // the equine vet: low, white and modern, with a horse trailer at the door
   {building(-76,-94,0,{w:15,d:10,h:4.6,floors:1,cols:5,door:2,base:'#f2f0ea',frame:'#7a8a96',shop:1,roof:'flat',sign:'TIERARZTPRAXIS · PFERDEKLINIK',signBg:'#2e6b4a',signFg:'#ffffff'});
    const T=new THREE.Group();T.position.set(-82,at(-82,-84),-84);T.rotation.y=0;scene.add(T);const tw=L({color:0xe9ecef}),tg=L({color:0x8a9aa6});
    const bx=add(T,new THREE.BoxGeometry(4.6,2.2,1.9),tw,0,1.55,0);add(T,new THREE.BoxGeometry(4.6,.25,1.95),tg,0,.55,0);const rp=add(T,new THREE.BoxGeometry(.1,1.6,1.7),tg,-2.9,.5,0);rp.rotation.z=1.05;
    for(const s of [-1,1]){const w=add(T,new THREE.CylinderGeometry(.36,.36,.25,14),L({color:0x1a1a1a}),.3,.36,s*1.05);w.rotation.x=Math.PI/2}add(T,new THREE.BoxGeometry(1.4,.1,.1),tg,3,.5,0);footprint(-82,-84,5.5,2,0);
    person(-72,-87.5,-2.4,0x2f6b8a,{});place('Tierarztpraxis',-76,-86,6,'The equine vet. Halt here and press F for a check-up.');SPOTS.push({k:'vet',x:-74,z:-86.5,r:3.8,hint:'Press F to have the vet check him over.'})}
   // the mill on the river bank, with a water wheel turning in the current
   {const G=building(-30,-136,0,{w:10,d:9,h:7,floors:2,cols:3,door:1,base:'#b9ad98',plinth:'#8a7f6e',timber:1,roof:'gx',roofM:tileR,rh:3.6,sign:'MÜHLE',signBg:'#3a2a1e'});
    const W=new THREE.Group();W.position.set(-30,1.4,-143.6);scene.add(W);const wd=L({color:0x5a4030});for(const s of [-.6,.6]){const r=new THREE.Mesh(new THREE.TorusGeometry(2.9,.1,6,28),wd);r.position.x=s;r.rotation.y=Math.PI/2;W.add(r)}
    for(let k=0;k<14;k++){const a=k/14*TAU,p=new THREE.Mesh(new THREE.BoxGeometry(1.3,.08,.6),wd);p.position.set(0,Math.sin(a)*2.9,Math.cos(a)*2.9);p.rotation.x=-a;p.castShadow=true;W.add(p);if(k%2===0){const sp=new THREE.Mesh(new THREE.BoxGeometry(.08,.08,5.6),wd);sp.rotation.x=a;W.add(sp)}}
    const ax=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,1.8,8),L({color:0x2a2a2a}));ax.rotation.z=Math.PI/2;W.add(ax);SPIN.push({o:W,ax:'x',s:.55});
    const fl=new THREE.Mesh(new THREE.BoxGeometry(1.6,.5,8),L({color:0x5a4030}));fl.position.set(-30,2.9,-145);fl.rotation.x=-.18;scene.add(fl);
    [[-25,-128,1.2],[-37,-130,4]].forEach(q=>{const sk=new THREE.Mesh(new THREE.BoxGeometry(.6,.5,.4),L({color:0xd8cba8}));sk.position.set(q[0],.25,q[1]);sk.rotation.y=q[2];scene.add(sk)});
    place('Mühle',-30,-128,8,'The old mill on the river, its wheel still turning.')}
   // the cheese dairy, with wheels of cheese and milk churns on the bench outside
   {building(116,-93,0,{w:12,d:9,h:6.5,floors:2,cols:4,door:1,base:'#f1e8d2',shut:'#2f5d3a',boxes:1,roof:'gz',roofM:L({color:0x6a4a34}),rh:3.4,eave:.95,sign:'KÄSEREI',signBg:'#2f5d3a'});
    const B=new THREE.Group();B.position.set(121,at(121,-87.6),-87.6);scene.add(B);add(B,new THREE.BoxGeometry(2.6,.08,.7),L({color:0x6b4a2e}),0,.6,0);for(const px of [-1.1,1.1])add(B,new THREE.BoxGeometry(.08,.6,.6),L({color:0x6b4a2e}),px,.3,0);
    const ch=L({color:0xe8b64a});for(let k=0;k<5;k++){const c=add(B,new THREE.CylinderGeometry(.3,.3,.13,16),ch,-.8+(k%3)*.6,.7+Math.floor(k/3)*.14,0)}
    for(let k=0;k<3;k++){add(B,new THREE.CylinderGeometry(.18,.21,.62,12),steel,-1.6-k*.45,.31,.2)}person(118.5,-87.4,Math.PI*.6,0xf2efe6,{});
    place('Käserei',116,-86,6,'The cheese dairy, where the alpine milk is made into cheese.')}
   // a bandstand in a little park between the square and the church
   {const G=new THREE.Group();G.position.set(213,at(213,-97),-97);scene.add(G);add(G,new THREE.CylinderGeometry(4.2,4.4,.6,8),L({color:0xd8d2c4}),0,.3,0);for(let k=0;k<8;k++){const a=k/8*TAU+Math.PI/8;add(G,new THREE.CylinderGeometry(.1,.12,3.2,6),L({color:0xf1ece0}),Math.cos(a)*3.8,2.2,Math.sin(a)*3.8)}
    add(G,new THREE.ConeGeometry(4.9,2.4,8),copper,0,4.9,0);add(G,new THREE.SphereGeometry(.25,8,6),copper,0,6.2,0);footprint(213,-97,8,8,Math.PI/8);
    for(const [px,pz,r] of [[205,-88,.2],[221,-88,-.2]]){const b=new THREE.Group();b.position.set(px,at(px,pz),pz);b.rotation.y=r;scene.add(b);add(b,new THREE.BoxGeometry(1.8,.08,.5),L({color:0x6b4a2e}),0,.45,0);add(b,new THREE.BoxGeometry(1.8,.5,.06),L({color:0x6b4a2e}),0,.8,-.22);townPosts.push({x:px,z:pz})}}
   // the school, pink under a long roof with a bell turret
   {const G=building(286,-99,0,{w:20,d:11,h:8,floors:2,cols:7,door:3,base:'#e2b6a6',plinth:'#9a8a7a',frame:'#f4efe2',roof:'gx',roofM:tileR,rh:4.2,sign:'SCHULHAUS',band:'#c69a8a'});
    const T=new THREE.Group();T.position.y=12.2;G.add(T);add(T,new THREE.BoxGeometry(1.6,1.8,1.6),L({color:0xf1ece0}),0,0,0);add(T,new THREE.ConeGeometry(1.4,2.2,4),copper,0,2,0,Math.PI/4);add(T,new THREE.SphereGeometry(.35,8,6),L({color:0xb8902a}),0,.1,0)}
   // the carriage works, a dark timber barn with tall arched doors and a wagon outside
   {building(342,-96,0,{w:16,d:12,h:6,floors:1,cols:3,door:1,wide:1,doorC:'#2a1a10',base:'#6b4a2e',timber:0,roof:'gx',roofM:L({color:0x3a3a36}),rh:5,sign:'KUTSCHEREI · WAGNEREI',signBg:'#1d1510'});
    const C=new THREE.Group();C.position.set(333,at(333,-86),-86);C.rotation.y=.4;scene.add(C);add(C,new THREE.BoxGeometry(2.6,.5,1.4),L({color:0x8a2a1e}),0,1,0);add(C,new THREE.BoxGeometry(2.6,.06,1.4),L({color:0x6b4a2e}),0,1.28,0);
    for(const s of [-1,1]){const w=new THREE.Mesh(new THREE.TorusGeometry(.6,.05,6,20),L({color:0x2a1a10}));w.position.set(0,.62,s*.82);C.add(w);for(let k=0;k<6;k++){const sp=new THREE.Mesh(new THREE.BoxGeometry(.03,1.2,.03),L({color:0xb8902a}));sp.position.set(0,.62,s*.82);sp.rotation.z=k/6*Math.PI;C.add(sp)}}
    const sh=add(C,new THREE.CylinderGeometry(.04,.04,2.6,6),L({color:0x6b4a2e}),2.2,.7,0);sh.rotation.z=Math.PI/2+.35;footprint(333,-86,2.8,1.8,.4);person(337,-87.5,2.6,0x5a4632,{hat:0x2a2018});
    place('Kutscherei',342,-88,8,'The carriage works, where wagons and carriages are built and mended.')}
   // a handful of chalets, spaced out with room around them
   [[-390,-94,.05,10,8],[-345,-128,-.1,9,8],[-262,-128,.08,8,7],[60,-131,-.05,10,8],[300,-131,.06,9,8],[392,-95,-.04,10,8]].forEach(q=>chalet(q[0],q[1],q[2],q[3],q[4]))}
  // signposts at the junctions
  signpost(-200,-65.4,[['Bahnhof',-200,-85],['Bäckerei',-300,-85],['Tierarztpraxis',-76,-86],['Mühle',-30,-128]]);
  signpost(177.5,-65.4,[['Marktplatz',165,-98],['Reitzentrum',330,30],['Höhematte arena',0,0],['Steinbrücke',100,-148]]);
  signpost(102.6,-79.5,[['Wasserfall',FALLB[0],FALLB[1]],['Aussichtspunkt',SUMMIT[0],SUMMIT[1]],['Marktplatz',165,-98]]);
  signpost(-283.4,74.6,[['Bauernhof',-290,36],['Seesteg',-450,40],['Höhematte arena',0,0]]);
  signpost(297.5,-65.4,[['Reitzentrum',330,30],['Marktplatz',165,-98],['Höhematte arena',0,0]]);
  signpost(103,-188.5,[['Aussichtspunkt',SUMMIT[0],SUMMIT[1]],['Wasserfall',FALLB[0],FALLB[1]],['Steinbrücke',100,-148]])}

 {const sx=SUMMIT[0]-8,sz=SUMMIT[1]-5,sy=SUMMIT[2],G2=new THREE.Group();G2.position.set(sx,sy-.1,sz);scene.add(G2);const a2=(geo,mat,x,y,z,ry)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(ry)m.rotation.y=ry;m.castShadow=true;G2.add(m);return m};
  a2(new THREE.BoxGeometry(6,3,5),L({color:0xe9e0c8}),0,1.5,0);a2(new THREE.ConeGeometry(5.6,2.6,4),L({color:0xa8322a}),0,4.3,0,Math.PI/4);a2(new THREE.ConeGeometry(2.2,1.6,4),L({color:0xa8322a}),0,6,0,Math.PI/4);
  a2(new THREE.BoxGeometry(2.4,.12,.5),L({color:0x6b4a2e}),9,.55,9);a2(new THREE.CylinderGeometry(.06,.09,8,6),white,14,4,2);a2(new THREE.BoxGeometry(.05,1.6,2.2),L({color:0xd5252b}),14,7,3.1);footprint(sx,sz,6,5,0)}
}

// trees, meadow
const trees=[];townPosts.forEach(q=>trees.push(q));
{const clearOf=(x,z,m)=>!(x>-36-m&&x<36+m&&z>-15-m&&z<15+m)&&!(x>40-m&&x<150+m&&z>-42-m&&z<44+m)&&!(x>PAD.x0-m&&x<PAD.x1+m&&z>PAD.z0-m&&z<PAD.z1+m)&&!(Math.abs(z+72)<5)&&!onGravel(x,z)&&!solids.some(s=>Math.hypot(s.x-x,s.z-z)<s.r+m)&&!fences.some(f=>Math.hypot(f.x-x,f.z-z)<16)&&!nearFall(x,z,5);
 const d=new THREE.Object3D(),c=new THREE.Color();
 // broadleaves on the valley floor: promenade avenue, river bank, scattered
 const bl=[];for(let x=-415;x<425;x+=34){bl.push([x,-65.2,1]);if(!(x+6>128&&x+6<202)&&Math.abs(x+6-100)>7&&rnd()<.55)bl.push([x+17,-78.8,1])}
 for(let i=0;i<46;i++){const x=-420+rnd()*850,z=-216+rnd()*42;if(clearOf(x,z,5)&&terrainH(x,z)>.0&&terrainH(x,z)<3)bl.push([x,z,rnd()<.3?2:0])}
 for(let x=-430;x<440;x+=15+rnd()*10)bl.push([x,riverZ(x)+19+rnd()*5,rnd()<.5?2:0]);
 for(let i=0;i<110;i++){const x=-420+rnd()*850,z=90+rnd()*130;if(clearOf(x,z,4))bl.push([x,z,rnd()<.18?2:0])}
 for(let i=0;i<26;i++){const x=-420+rnd()*850,z=-55+rnd()*120;if(clearOf(x,z,14))bl.push([x,z,0])}
 // ---- foliage: leaf sprays on real boughs ----
 const leafT=canvasTex(512,512,(g,W,Hh)=>{g.clearRect(0,0,W,Hh);g.strokeStyle='#4a3b28';g.lineCap='round';const tw=[];for(let i=0;i<9;i++){const a=-Math.PI/2+(i/8-.5)*2.9,l=120+Math.random()*100;g.lineWidth=4;g.beginPath();g.moveTo(256,300);const x=256+Math.cos(a)*l,y=290+Math.sin(a)*l*.95;g.quadraticCurveTo(256+Math.cos(a)*l*.5+(Math.random()-.5)*30,290+Math.sin(a)*l*.5,x,y);g.stroke();for(let k=2;k<8;k++){const t=k/7;tw.push([256+(x-256)*t,295+(y-295)*t,a])}}for(let i=0;i<20;i++){const a=Math.random()*TAU,r=Math.random()*150;tw.push([256+Math.cos(a)*r,260+Math.sin(a)*r,a])}
   tw.sort(()=>Math.random()-.5);const N=230;for(let i=0;i<N;i++){const q=tw[i%tw.length],a=q[2]+(Math.random()-.5)*2.6,x=q[0]+(Math.random()-.5)*52,y=q[1]+(Math.random()-.5)*52,l=26+Math.random()*22,v=.55+.45*(i/N)*(.6+.4*Math.random());g.save();g.translate(x,y);g.rotate(a);const c=(k)=>`rgb(${Math.round(150*v*k)},${Math.round(178*v*k)},${Math.round(84*v*k)})`;g.fillStyle=c(1);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*.25,-l*.42,l*.75,-l*.34,l,0);g.bezierCurveTo(l*.75,l*.34,l*.25,l*.42,0,0);g.fill();g.fillStyle=c(.82);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*.25,l*.42,l*.75,l*.34,l,0);g.lineTo(0,0);g.fill();g.strokeStyle=c(1.25);g.lineWidth=1.1;g.beginPath();g.moveTo(0,0);g.lineTo(l*.92,0);g.stroke();g.restore()}});leafT.anisotropy=4;
 const barkT=canvasTex(128,256,(g,w,h)=>{g.fillStyle='#5a4c3d';g.fillRect(0,0,w,h);for(let i=0;i<700;i++){const d=rnd()<.5;g.strokeStyle=d?`rgba(28,22,16,${.2+rnd()*.4})`:`rgba(150,132,108,${.12+rnd()*.25})`;g.lineWidth=1+rnd()*3;const x=rnd()*w,y=rnd()*h,l=14+rnd()*46;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+(rnd()-.5)*10,y+l/2,x+(rnd()-.5)*8,y+l);g.stroke()}for(let i=0;i<30;i++){g.fillStyle=`rgba(104,120,70,${rnd()*.22})`;g.beginPath();g.ellipse(rnd()*w,rnd()*h,6+rnd()*14,10+rnd()*26,0,0,7);g.fill()}});barkT.wrapS=barkT.wrapT=THREE.RepeatWrapping;
 const buf=()=>({p:[],n:[],u:[],c:[],i:[]}),toGeo=b=>{const g=new THREE.BufferGeometry(),A=(a,n)=>new THREE.Float32BufferAttribute(a,n);g.setAttribute('position',A(b.p,3));g.setAttribute('normal',A(b.n,3));g.setAttribute('uv',A(b.u,2));if(b.c.length)g.setAttribute('color',A(b.c,3));g.setIndex(b.i);return g};
 const bough=(b,pts,r0,r1,sides)=>{const m=pts.length,o=b.p.length/3;let v=0;for(let k=0;k<m;k++){const a=pts[Math.max(0,k-1)],e=pts[Math.min(m-1,k+1)],d=vN(vS(e,a)),x=vN(vX(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),y=vX(x,d),r=lerp(r0,r1,Math.pow(k/(m-1),.8));if(k)v+=Math.hypot(...vS(pts[k],pts[k-1]));for(let s=0;s<=sides;s++){const t=s/sides*TAU,c=Math.cos(t),q=Math.sin(t),nn=[x[0]*c+y[0]*q,x[1]*c+y[1]*q,x[2]*c+y[2]*q];b.p.push(pts[k][0]+nn[0]*r,pts[k][1]+nn[1]*r,pts[k][2]+nn[2]*r);b.n.push(...nn);b.u.push(s/sides*Math.max(1,Math.round(r0*6)),v*.5);if(k&&s){const w=sides+1,i=o+(k-1)*w+s-1;b.i.push(i,i+w,i+1,i+1,i+w,i+w+1)}}}};
 const treeProto=(seedN,o)=>{const T=buf(),F=buf(),R=rnd,h=o.h,r=o.r,tr=[];for(let k=0;k<=6;k++)tr.push([(R()-.5)*.10*k,k/6*h*o.fork*1.25,(R()-.5)*.10*k]);bough(T,[[0,-.5,0],[0,.25,0],...tr.slice(1)],o.t*1.55,o.t*.42,9);
   const cl=[];const nb=o.nb;for(let k=0;k<nb;k++){const a=k*2.4+R()*.6,y0=h*o.fork*(.55+.62*k/nb),e=(o.up+(1-o.up)*(k/nb))*h*.42+h*.06,R0=r*(o.tall?(.55+.4*Math.sin(Math.PI*(k+.5)/nb)):(1-.55*Math.pow(k/nb,2))),i=Math.min(6,Math.max(1,Math.round(y0/(h*o.fork*1.25)*6))),b0=tr[i],p1=[b0[0]+Math.cos(a)*R0*.45,b0[1]+e*.42,b0[2]+Math.sin(a)*R0*.45],p2=[b0[0]+Math.cos(a+.25)*R0*.86,b0[1]+e,b0[2]+Math.sin(a+.25)*R0*.86];bough(T,[b0,p1,p2],o.t*.36,o.t*.07,5);cl.push([p2,R0*.52],[[(p1[0]+p2[0])/2,(p1[1]+p2[1])/2+r*.10,(p1[2]+p2[2])/2],R0*.46])}
   cl.push([[0,h*(o.tall?.90:.84),0],r*.55],[[r*.2,h*.68,-r*.15],r*.62],[[-r*.25,h*.62,r*.2],r*.6]);const cy=h*(o.tall?.58:.60),n=o.leaves;
   for(let k=0;k<n;k++){const q=cl[k%cl.length],a=R()*TAU,z=R()*2-1,s=Math.sqrt(1-z*z),rr=q[1]*(.55+.5*Math.pow(R(),.5)),d=[Math.cos(a)*s,z*.82,Math.sin(a)*s],c=[q[0][0]+d[0]*rr,q[0][1]+d[1]*rr,q[0][2]+d[2]*rr];if(c[1]<h*o.fork*.62)c[1]=h*o.fork*(.62+R()*.2);const out=vN([c[0],(c[1]-cy)*.9+r*.25,c[2]]),face=vN([d[0]+(R()-.5)*1.3,d[1]*.6+(R()-.3)*1.1,d[2]+(R()-.5)*1.3]),x=vN(vX(face,[R()-.5,1,R()-.5])),y=vX(face,x),w=o.ls*(.75+.5*R()),ro=R()*TAU,cx=Math.cos(ro),sx=Math.sin(ro),X=[0,1,2].map(e=>x[e]*cx+y[e]*sx),Y=[0,1,2].map(e=>-x[e]*sx+y[e]*cx),b=F.p.length/3,dep=clamp(Math.hypot(c[0],(c[1]-cy)*.85,c[2])/r,0,1.15),ao=clamp(.20+.55*dep*dep+.38*(c[1]-h*o.fork)/(h*(1-o.fork)),.16,1.05)*(.85+.3*R());
     for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){F.p.push(c[0]+(X[0]*u+Y[0]*v)*w,c[1]+(X[1]*u+Y[1]*v)*w,c[2]+(X[2]*u+Y[2]*v)*w);const nn=vN([out[0]+(X[0]*u+Y[0]*v)*.35,out[1]+.28+(X[1]*u+Y[1]*v)*.35,out[2]+(X[2]*u+Y[2]*v)*.35]);F.n.push(...nn);F.u.push((u+1)/2,(v+1)/2);F.c.push(ao,ao,ao)}F.i.push(b,b+1,b+2,b+1,b+3,b+2)}
   return {T:toGeo(T),F:toGeo(F)}};
 const swayV=(amp,bark)=>s=>{s.uniforms.uWind=fieldU.uWind;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uWind;').replace('#include <begin_vertex>',`#include <begin_vertex>
 #ifdef USE_INSTANCING
 {float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17,hy=max(position.y,0.);float g=sin(uWind*.55+ph)*.5+sin(uWind*1.3+ph*2.1)*.25+.45;transformed.x+=g*hy*hy*${(amp*.0011).toFixed(5)};transformed.z+=g*hy*hy*${(amp*.0006).toFixed(5)};${bark?'':'float f=sin(uWind*3.1+position.x*2.3+position.z*1.9+ph*9.)*.5+sin(uWind*5.3+position.y*3.1)*.3;transformed+=normal*f*'+(amp*.035).toFixed(4)+';'}}
 #endif`)};
 const leafMat=(map,at,amp,key)=>{const m=new THREE.MeshLambertMaterial({map,alphaTest:at,side:THREE.DoubleSide,vertexColors:true});m.onBeforeCompile=s=>{swayV(amp)(s);s.fragmentShader=frontLit(s.fragmentShader,'vec3(1.15,1.2,.42)*.75').replace('#include <map_fragment>','vec4 texelColor=texture2D(map,vUv);texelColor=mapTexelToLinear(texelColor);diffuseColor.rgb*=texelColor.rgb;diffuseColor.a*=texelColor.a*(1.+clamp(length(fwidth(vUv*512.))*.12,0.,1.4));')};m.customProgramCacheKey=()=>'leaf'+key;return m},barkMat=new THREE.MeshLambertMaterial({map:barkT});barkMat.onBeforeCompile=swayV(1,true);barkMat.customProgramCacheKey=()=>'bark';
 const depthMat=(map,at)=>new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:at,side:THREE.DoubleSide});
 const lm=leafMat(leafT,.36,1,'b'),ld=depthMat(leafT,.36),protos=[treeProto(1,{h:11,r:4.6,t:.34,fork:.34,nb:9,up:.35,leaves:620,ls:.80}),treeProto(2,{h:13,r:5.2,t:.40,fork:.30,nb:10,up:.45,leaves:720,ls:.86}),treeProto(3,{h:15,r:2.7,t:.27,fork:.26,nb:12,up:.8,leaves:520,ls:.66,tall:1}),treeProto(4,{h:8.5,r:3.6,t:.25,fork:.28,nb:8,up:.25,leaves:460,ls:.70})];
 {const by_=[[],[],[],[]];bl.forEach(q=>{const k=q[2]===2?2:q[2]===1?1:rnd()<.45?0:rnd()<.5?1:3;by_[k].push(q);trees.push({x:q[0],z:q[1]})});
  by_.forEach((a,k)=>{if(!a.length)return;const P=protos[k],T=new THREE.InstancedMesh(P.T,barkMat,a.length),F=new THREE.InstancedMesh(P.F,lm,a.length);F.customDepthMaterial=ld;a.forEach((q,i)=>{const s=.80+rnd()*.42;d.position.set(q[0],terrainH(q[0],q[1])-.12,q[1]);d.rotation.set((rnd()-.5)*.05,rnd()*TAU,(rnd()-.5)*.05);d.scale.set(s*(.92+rnd()*.16),s*(.92+rnd()*.18),s*(.92+rnd()*.16));d.updateMatrix();T.setMatrixAt(i,d.matrix);F.setMatrixAt(i,d.matrix);const w=rnd();c.setRGB(.72+.42*w,.98+.16*w*rnd(),.44+.10*rnd());F.setColorAt(i,c)});T.castShadow=F.castShadow=T.receiveShadow=F.receiveShadow=true;T.frustumCulled=F.frustumCulled=false;scene.add(T,F)})}
 // ---- spruce: full boughs near the rides, painted cards up on the walls ----
 const sprigT=canvasTex(512,256,(g,W,Hh)=>{g.clearRect(0,0,W,Hh);g.lineCap='round';const nd=(x0,y0,x1,y1,l,k)=>{const n=Math.round(Math.hypot(x1-x0,y1-y0)/2.4),a=Math.atan2(y1-y0,x1-x0);for(let i=0;i<n;i++){const t=i/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;for(const s of [-1,1]){const b=a+s*(.75+Math.random()*.35),q=l*(1-.45*t)*(.7+.5*Math.random()),v=(.55+.45*Math.random())*k;g.strokeStyle=`rgb(${Math.round(92*v)},${Math.round(128*v)},${Math.round(82*v)})`;g.lineWidth=1.7;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(b)*q,y+Math.sin(b)*q);g.stroke()}}};
   g.strokeStyle='#4d3d2b';g.lineWidth=5;g.beginPath();g.moveTo(0,128);g.quadraticCurveTo(250,118,500,128);g.stroke();for(let i=0;i<13;i++){const x=14+i*36,l=(1-Math.pow(i/13,1.4))*104+18;for(const s of [-1,1])nd(x,126,x+l*.62,126+s*l,17,.75+.25*(i/13))}nd(0,126,500,128,20,1)});sprigT.anisotropy=4;
 const spruceProto=()=>{const T=buf(),F=buf(),h=16;bough(T,[[0,-.6,0],[0,h*.4,0],[0,h*.97,0]],.27,.03,7);const W_=27;for(let k=0;k<W_;k++){const t=k/(W_-1),y=1.2+t*(h-1.7),len=(3.05*Math.pow(1-t,.82)+.35),n=Math.max(4,Math.round(9-4.5*t));for(let j=0;j<n;j++){const a=(j+(k%2)*.5+rnd()*.3)/n*TAU,L_=len*(.82+.32*rnd()),dr=-(.62-.95*t)*L_*.55-.1,w=L_*.40+.24,b=F.p.length/3,cs=Math.cos(a),sn=Math.sin(a),ao=.38+.30*t;
     for(let e=0;e<3;e++){const u=e/2,x=u*L_,yy=y+(rnd()-.5)*.05+dr*Math.sin(u*1.7)+.16*u*u*L_;for(const s of [-1,1]){F.p.push(cs*x-sn*w*s,yy-w*.42*(.25+u*.5),sn*x+cs*w*s);const nn=vN([cs*(.35+.5*u)-sn*s*.25,.85,sn*(.35+.5*u)+cs*s*.25]);F.n.push(...nn);F.u.push(u,(s+1)/2);const q=ao+.55*u;F.c.push(q,q,q)}}F.i.push(b,b+2,b+1,b+1,b+2,b+3,b+2,b+4,b+3,b+3,b+4,b+5)}}return {T:toGeo(T),F:toGeo(F)}};
 const spT=canvasTex(256,512,(g,W,Hh)=>{g.clearRect(0,0,W,Hh);g.fillStyle='#3c2f22';g.fillRect(124,430,8,82);const R=30;for(let k=0;k<R;k++){const t=k/(R-1),y=10+t*456,w=(3+Math.pow(t,.92)*114)*(.78+.34*Math.random());for(const s of [-1,1]){const m=Math.round(3+t*6);for(let i=0;i<m;i++){const e=(i+1)/m,x1=128+s*w*e*(.8+.3*Math.random()),y1=y+w*e*(.20+.24*t)+Math.random()*12,n=Math.round(10+w*e*.30);for(let q=0;q<n;q++){const u=q/n,px=128+(x1-128)*u,py=y+(y1-y)*Math.pow(u,1.25),v=(.34+.34*Math.random()+.34*u*(1-.3*Math.random()))*(.8+.25*(1-t));g.strokeStyle=`rgb(${Math.round(98*v)},${Math.round(130*v)},${Math.round(86*v)})`;g.lineWidth=1.8;g.beginPath();g.moveTo(px,py);g.lineTo(px+s*(3+Math.random()*7),py+4+Math.random()*9);g.stroke()}}}g.fillStyle='rgba(8,14,8,.13)';g.beginPath();g.ellipse(128,y+14,w*.42,8,0,0,7);g.fill()}});
 const cardGeo=(n)=>{const b=buf();for(let k=0;k<n;k++){const a=k/n*Math.PI,c=Math.cos(a),s=Math.sin(a),o=b.p.length/3;for(const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]){b.p.push(c*u*.5,v,s*u*.5);const nn=vN([c*u*.75-s*.35,.55,s*u*.75+c*.35]);b.n.push(...nn);b.u.push((u+1)/2,v);const q=.62+.42*v;b.c.push(q,q,q)}b.i.push(o,o+1,o+2,o+1,o+3,o+2)}return toGeo(b)};
 const sm_=leafMat(sprigT,.30,.8,'s'),sd_=depthMat(sprigT,.3),cm_=leafMat(spT,.34,0,'c');
 {const SP=spruceProto(),near=[],far=[];let guard=0;while(near.length+far.length<11000&&guard++<120000){const x=(rnd()-.5)*1540,z=(rnd()-.5)*1300,y=terrainH(x,z);if(y<2.5||y>680||rnd()<sm((y-540)/140)||onTrail(x,z)>.03||nearFall(x,z,7)||Math.hypot(x-SUMMIT[0],z-SUMMIT[1])<22)continue;const st=Math.hypot(terrainH(x+3,z)-terrainH(x-3,z),terrainH(x,z+3)-terrainH(x,z-3))/6;if(st>1.25&&rnd()<.8)continue;if(vnoise(x/60+7,z/60)<-.30&&rnd()<.85)continue;
     const close=(y<20&&Math.abs(x)<470)||(x>-95&&x<305&&z<-186&&z>-535&&rnd()<.5);if(close&&near.length<950){near.push([x,y,z]);trees.push({x,z})}else{far.push([x,y,z]);if(y<16||(x>-95&&x<305&&z<-186&&z>-535))trees.push({x,z})}}
  const tint=()=>{const w=rnd();c.setRGB(.78+.30*w,.95+.22*w,.72+.12*rnd());return c},T=new THREE.InstancedMesh(SP.T,barkMat,near.length),F=new THREE.InstancedMesh(SP.F,sm_,near.length);F.customDepthMaterial=sd_;near.forEach((q,i)=>{const s=.62+rnd()*.72;d.position.set(q[0],q[1]-.15,q[2]);d.rotation.set(0,rnd()*TAU,0);d.scale.set(s*(.9+rnd()*.2),s,s*(.9+rnd()*.2));d.updateMatrix();T.setMatrixAt(i,d.matrix);F.setMatrixAt(i,d.matrix);F.setColorAt(i,tint())});T.castShadow=F.castShadow=F.receiveShadow=true;T.frustumCulled=F.frustumCulled=false;scene.add(T,F);
  const all=far.map(q=>[...q,1]).concat(farTrees.map(q=>[...q,1.35])),C2=new THREE.InstancedMesh(cardGeo(2),cm_,all.length);all.forEach((q,i)=>{const hh=(11+rnd()*10)*q[3];d.position.set(q[0],q[1]-.6,q[2]);d.rotation.set(0,rnd()*TAU,0);d.scale.set(hh*.46,hh,hh*.46);d.updateMatrix();C2.setMatrixAt(i,d.matrix);C2.setColorAt(i,tint())});C2.frustumCulled=false;scene.add(C2)}}


// paragliders drifting down from the northern ridge
const gliders=[];for(let i=0;i<6;i++){const g=new THREE.Group(),w=new THREE.Mesh(new THREE.TorusGeometry(6,.45,4,12,Math.PI*.7),new THREE.MeshBasicMaterial({color:[0xe8432e,0xf2b632,0x2d7fd3,0xe8432e,0x35b36b,0xf2f2f2][i]}));w.rotation.z=Math.PI*.15;w.scale.set(1,1,3.2);w.position.y=-1;g.add(w);
  const pl=new THREE.Mesh(new THREE.BoxGeometry(.5,1.2,.5),new THREE.MeshBasicMaterial({color:0x222222}));pl.position.y=-1.5;g.add(pl);g.position.y=300;scene.add(g);gliders.push({g,cx:-300+i*130,cz:-150+rnd()*120,r:60+rnd()*70,y:150+rnd()*170,a:rnd()*6,w:.05+rnd()*.05})}

/* ---------- horse ---------- */
const C_BAY=lin(0x74401f),C_BAYD=lin(0x4a2511),C_BAYL=lin(0x8f5a30),C_BLK=lin(0x17120f),C_WHT=lin(0xe9e3d6),C_HOOF=lin(0x2b2420),C_HORN=lin(0xb9a88c),C_MUZ=lin(0x2a201c),
  C_NAVY=lin(0x1c2a44),C_CREAM=lin(0xe6dfcc),C_BOOT=lin(0x111111),C_SKIN=lin(0xd3a183),C_GLOVE=lin(0x2e1c10);
const dark=new THREE.MeshStandardMaterial({color:0x17110d,roughness:.7});
const tackM=new THREE.MeshStandardMaterial({color:0x2e1c10,roughness:.45}),padM=new THREE.MeshStandardMaterial({color:0xf2efe6,roughness:.95,envMapIntensity:.4});
const steelM=new THREE.MeshStandardMaterial({color:0xc9ccd0,roughness:.25,metalness:.9});
const _up=new THREE.Vector3(0,1,0),_d=new THREE.Vector3();
function seg(m,ax,ay,az,bx,by,bz){_d.set(bx-ax,by-ay,bz-az);const L=_d.length()||1e-4;m.position.set((ax+bx)/2,(ay+by)/2,(az+bz)/2);m.scale.y=L;m.quaternion.setFromUnitVectors(_up,_d.multiplyScalar(1/L))}
function limb(parent,rA,rB,mat,sx,sz){const g=new THREE.CylinderGeometry(rB,rA,1,10);if(sx)g.scale(sx,1,sz);const m=new THREE.Mesh(g,mat);m.castShadow=true;parent.add(m);return m}
function ball(parent,r,mat,x,y,z,sx,sy,sz){const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),mat);m.position.set(x,y,z);if(sx)m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m}
const sgp=(v,e)=>v<0?-Math.pow(-v,e):Math.pow(v,e);
// stations: [u, radius toward N, radius away from N, lateral radius, offset along N, top narrowing]
function resample(st,n,ua,ub){const out=[],u0=ua===undefined?st[0][0]:ua,u1=ub===undefined?st[st.length-1][0]:ub;let k=0;
  for(let i=0;i<n;i++){const u=u0+(u1-u0)*i/(n-1);while(k<st.length-2&&u>st[k+1][0])k++;
    const A=st[Math.max(k-1,0)],B=st[k],C=st[k+1],D=st[Math.min(k+2,st.length-1)],h=C[0]-B[0],t=(u-B[0])/h,t2=t*t,t3=t2*t,r=[u];
    for(let j=1;j<6;j++){const m1=(C[j]-A[j])/(C[0]-A[0])*h,m2=(D[j]-B[j])/(D[0]-B[0])*h;r[j]=(2*t3-3*t2+1)*B[j]+(t3-2*t2+t)*m1+(-2*t3+3*t2)*C[j]+(t3-t2)*m2}
    for(let j=1;j<4;j++)r[j]=Math.max(r[j],.002);r[5]=clamp(r[5],.05,1);out.push(r)}
  return out}
const S6=a=>a.map(r=>[r[0],r[1],r[2]===undefined?r[1]:r[2],r[3]===undefined?r[1]:r[3],r[4]||0,r[5]===undefined?1:r[5]]);
function tube(parent,st,M,e,mat,colFn){const n=st.length,pos=new Float32Array(n*M*3+6),col=new Float32Array(n*M*3+6),idx=[],cs=[],sn=[];
  for(let j=0;j<M;j++){const a=j/M*TAU;cs.push(sgp(Math.cos(a),e));sn.push(Math.sin(a))}
  for(let i=0;i<n;i++)for(let j=0;j<M;j++){if(colFn)col.set(colFn(st[i][0],sn[j],Math.cos(j/M*TAU)),(i*M+j)*3);
    if(i<n-1){const a=i*M+j,b=i*M+(j+1)%M,c=a+M,d=b+M;idx.push(a,c,b,b,c,d)}}
  for(let j=0;j<M;j++){const j2=(j+1)%M;idx.push(n*M,j,j2,n*M+1,(n-1)*M+j2,(n-1)*M+j)}if(colFn){col.copyWithin(n*M*3,0,3);col.copyWithin(n*M*3+3,(n-1)*M*3,(n-1)*M*3+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));if(colFn)g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(idx);
  {const uv=new Float32Array(n*M*2+4);uv[n*M*2]=st[0][0];uv[n*M*2+1]=.5;uv[n*M*2+2]=st[n-1][0];uv[n*M*2+3]=.5;for(let i=0;i<n;i++)for(let j=0;j<M;j++){uv[(i*M+j)*2]=st[i][0];uv[(i*M+j)*2+1]=1-Math.abs(2*j/M-1)}g.setAttribute('uv',new THREE.BufferAttribute(uv,2))}
  const mesh=new THREE.Mesh(g,mat);mesh.castShadow=true;mesh.frustumCulled=false;if(parent)parent.add(mesh);
  const dirs=[];
  return {mesh,g,pos,st,update(path,linear){const K=path.length;
    for(let k=0;k<K-1;k++){const a=path[k],b=path[k+1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1e-5;dirs[k]=[dx/l,dy/l,dz/l]}
    const u0=st[0][0],us=st[n-1][0]-u0;let o=0;
    for(let i=0;i<n;i++){const s=st[i];let k,t;if(linear){k=0;t=(s[0]-u0)/us}else{k=clamp(Math.floor(s[0]),0,K-2);t=s[0]-k}
      const a=path[k],b=path[k+1],px=a[0]+(b[0]-a[0])*t,py=a[1]+(b[1]-a[1])*t,pz=a[2]+(b[2]-a[2])*t;
      let tx=dirs[k][0],ty=dirs[k][1],tz=dirs[k][2];
      if(!linear){let q=null,w=0;if(t<.3&&k>0){q=dirs[k-1];w=.5*(1-Math.max(t,0)/.3)}else if(t>.7&&k<K-2){q=dirs[k+1];w=.5*(Math.min(t,1)-.7)/.3}
        if(q){tx+=(q[0]-tx)*w;ty+=(q[1]-ty)*w;tz+=(q[2]-tz)*w;const l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l}}
      let bx=-tz*tx,by=-tz*ty,bz=1-tz*tz;const bl=Math.hypot(bx,by,bz)||1;bx/=bl;by/=bl;bz/=bl;
      const nx=by*tz-bz*ty,ny=bz*tx-bx*tz,nz=bx*ty-by*tx;
      for(let j=0;j<M;j++){const sv=sn[j],nn=(sv>0?s[1]:s[2])*sgp(sv,e)+s[4],bb=s[3]*cs[j]*(sv>0?1-(1-s[5])*sv*sv:1);
        pos[o++]=px+nx*nn+bx*bb;pos[o++]=py+ny*nn+by*bb;pos[o++]=pz+nz*nn+bz*bb}const ci=i===0?n*M*3:i===n-1?n*M*3+3:-1;if(ci>=0){const mo=s[4]+(s[1]-s[2])*.25;pos[ci]=px+nx*mo;pos[ci+1]=py+ny*mo;pos[ci+2]=pz+nz*mo}}
    g.attributes.position.needsUpdate=true;g.computeVertexNormals()}}}

const bx=x=>x,by=y=>y;
// breeds: conformation, colour and way of going taken from the real breed standards
const BREEDS=[
 {name:'Thoroughbred',note:'16.1 hh · England · fast, sensitive, bold over fences',s:1,wK:1,dK:1,bone:1,neckK:1,crest:0,headK:1,dish:0,hq:1,feather:0,mane:1,tailLen:1,tailUp:0,tailFull:1,neckSet:0,
  coat:0x74401f,dark:0x4a2511,light:0x8f5a30,points:0x17120f,hair:0x130e0b,muzzle:0x2a201c,blaze:.3,socks:[0],sockTop:2.45,sheen:[.4,.02],vg:1.08,stam:1,hot:1.15,calm:.72,maxJump:1.3,action:1,acc:1.1},
 {name:'Arabian',note:'15 hh · Arabian Peninsula · dished face, high tail, endless stamina',s:.92,wK:.93,dK:.96,bone:.86,neckK:.88,crest:.02,headK:.93,dish:-.017,hq:.97,feather:0,mane:1.1,tailLen:1.05,tailUp:.6,tailFull:1,neckSet:.1,
  coat:0xbdbab2,dark:0x8a8781,light:0xdcd9d1,points:0x55514d,hair:0xd8d4cb,muzzle:0x35302e,blaze:0,socks:[],sockTop:2.45,pattern:'dapple',sheen:[.42,.02],vg:.95,stam:.5,hot:1.25,calm:.68,maxJump:1.1,action:1.12,acc:1},
 {name:'Friesian',note:'16 hh · Netherlands · jet black, feathered, high knee action',s:1,wK:1.06,dK:1.02,bone:1.18,neckK:1.25,crest:.035,headK:1.03,dish:0,hq:1.04,feather:.6,mane:1.9,tailLen:1.2,tailUp:.1,tailFull:1.35,neckSet:.16,
  coat:0x1a1613,dark:0x0e0c0a,light:0x2a2420,points:0x0e0c0a,hair:0x0c0a09,muzzle:0x0e0c0a,blaze:0,socks:[],sockTop:2.45,sheen:[.3,.05],vg:.76,stam:1.15,hot:.8,calm:.8,maxJump:1,action:1.55,acc:.95},
 {name:'Haflinger',note:'14.1 hh · Tyrol · chestnut with a flaxen mane, sure-footed and steady',s:.88,wK:1.1,dK:1.03,bone:1.12,neckK:1.15,crest:.015,headK:.98,dish:-.005,hq:1.05,feather:.12,mane:1.45,tailLen:1.05,tailUp:0,tailFull:1.2,neckSet:0,
  coat:0xb5702f,dark:0x8f5320,light:0xd09a58,points:0xa3642a,hair:0xeadcb2,muzzle:0x6a4a36,blaze:.45,socks:[],sockTop:2.45,sheen:[.45,.02],vg:.7,stam:.85,hot:.6,calm:.86,maxJump:.95,action:1,acc:1},
 {name:'Freiberger',note:'15.2 hh · Swiss Jura · the last Swiss breed, a calm light draught',s:.95,wK:1.08,dK:1.03,bone:1.15,neckK:1.12,crest:.012,headK:1.02,dish:0,hq:1.06,feather:.1,mane:1.1,tailLen:1,tailUp:0,tailFull:1.1,neckSet:0,
  coat:0x5e3219,dark:0x3c1e0e,light:0x774524,points:0x15100d,hair:0x120d0a,muzzle:0x241a16,blaze:.18,socks:[2],sockTop:2.6,sheen:[.42,.02],vg:.78,stam:.85,hot:.55,calm:.88,maxJump:1.05,action:1,acc:1},
 {name:'Shire',note:'18 hh · England · a ton of gentle draught horse on feathered legs',s:1.12,wK:1.2,dK:1.08,bone:1.5,neckK:1.3,crest:.03,headK:1.12,dish:.014,hq:1.1,feather:1.3,mane:1.2,tailLen:1,tailUp:0,tailFull:1.15,neckSet:.04,
  coat:0x2e1f15,dark:0x1c130d,light:0x44301f,points:0x120e0b,hair:0x100c0a,muzzle:0x1a1411,blaze:.5,socks:[0,1,2,3],sockTop:2.15,sheen:[.45,.02],vg:.64,stam:1.4,hot:.35,calm:.92,maxJump:.75,action:1.15,acc:.8},
 {name:'Appaloosa',note:'15 hh · American Northwest · spotted blanket, quick off the mark',s:.94,wK:1.08,dK:1,bone:1.02,neckK:1.05,crest:0,headK:1,dish:0,hq:1.13,feather:0,mane:.45,tailLen:.85,tailUp:0,tailFull:.6,neckSet:-.03,
  coat:0x7a4428,dark:0x4c2815,light:0x935c38,points:0x3a2217,hair:0x2a1b13,muzzle:0x4a3a33,blaze:.22,socks:[0,2],sockTop:2.5,pattern:'blanket',sheen:[.45,.02],vg:.98,stam:.9,hot:.7,calm:.82,maxJump:1.05,action:1,acc:1.3},
 {name:'Akhal-Teke',note:'15.3 hh · Turkmenistan · lean desert racer with a metallic golden coat',s:.98,wK:.86,dK:.93,bone:.88,neckK:.8,crest:0,headK:.97,dish:.004,hq:.95,feather:0,mane:.3,tailLen:.95,tailUp:.12,tailFull:.7,neckSet:.15,
  coat:0xc79a4e,dark:0x9c7430,light:0xe6c887,points:0x1a1512,hair:0x1a1512,muzzle:0x2a211c,blaze:.14,socks:[],sockTop:2.45,sheen:[.26,.38],vg:1,stam:.55,hot:1.1,calm:.7,maxJump:1.15,action:1.05,acc:1.05}];
/* ---------- horse and rider: sculpted skins over a skeleton ---------- */
const HA_=ASSETS.horse,RA_=ASSETS.rider;
const GEO={hi:decodeMesh(HA_.horse),lo:decodeMesh(HA_.horseLo),tack:decodeMesh(HA_.tack),rider:decodeMesh(RA_.rider)};
// ---- bind pose joints (metres, horse 1.65 m at the withers) ----
const HO=[1.075,1.90],HANG=-55*Math.PI/180,HDX=Math.cos(HANG),HDY=Math.sin(HANG),PLO=[-.30,1.45,0],PCH=[.05,1.35,0],NK=[[.50,1.36,0],[.73,1.615,0],[.92,1.772,0],[HO[0],HO[1],0]],Z0=.162;
const headPt=(u,v,w)=>[HO[0]+HDX*u-HDY*v,HO[1]+HDY*u+HDX*v,w];
const LB={f:{top:[.36,1.55],a:[.41,1.0],k:[.462,.55],f:[.468,.235],c:[.522,.112],x0:.545},h:{top:[-.62,1.28],a:[-.47,1.0],k:[-.790,.60],f:[-.762,.24],c:[-.708,.112],x0:-.685}};
for(const k in LB){const l=LB[k],d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);l.l1=d(l.a,l.k);l.l2=d(l.k,l.f);l.lp=[l.f[0]-l.c[0],l.f[1]-l.c[1]];l.lc=[l.c[0]-l.x0,l.c[1]]}
// ---- tiny matrix kit: column-major 4x4 in plain arrays ----
const mI=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mMul(o,a,b){const r=mMul.t;for(let c=0;c<4;c++)for(let i=0;i<4;i++)r[c*4+i]=a[i]*b[c*4]+a[4+i]*b[c*4+1]+a[8+i]*b[c*4+2]+a[12+i]*b[c*4+3];o.set(r);return o}mMul.t=new Float32Array(16);
function mRotAt(o,p,rx,ry,rz,tx,ty,tz){// T(p) Ry Rz Rx T(-p) then + t
  const cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
  const m00=cy*cz,m01=-cy*sz*cx+sy*sx,m02=cy*sz*sx+sy*cx,m10=sz,m11=cz*cx,m12=-cz*sx,m20=-sy*cz,m21=sy*sz*cx+cy*sx,m22=-sy*sz*sx+cy*cx;
  o[0]=m00;o[1]=m10;o[2]=m20;o[3]=0;o[4]=m01;o[5]=m11;o[6]=m21;o[7]=0;o[8]=m02;o[9]=m12;o[10]=m22;o[11]=0;
  o[12]=p[0]-(m00*p[0]+m01*p[1]+m02*p[2])+(tx||0);o[13]=p[1]-(m10*p[0]+m11*p[1]+m12*p[2])+(ty||0);o[14]=p[2]-(m20*p[0]+m21*p[1]+m22*p[2])+(tz||0);o[15]=1;return o}
const mPt=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
function basis(a,b,ref){const x=vN(vS(b,a)),k=vD(ref,x),z=vN([ref[0]-x[0]*k,ref[1]-x[1]*k,ref[2]-x[2]*k]);return [x,vX(z,x),z]}
// rigid map taking the bind segment a0-b0 onto the current segment a1-b1; r0/r1 fix the roll
function segM(o,a0,b0,a1,b1,r0,r1){const E=basis(a0,b0,r0||[0,0,1]),F=basis(a1,b1,r1||[0,0,1]);for(let c=0;c<3;c++)for(let i=0;i<3;i++)o[c*4+i]=F[0][i]*E[0][c]+F[1][i]*E[1][c]+F[2][i]*E[2][c];
  o[3]=o[7]=o[11]=0;o[15]=1;for(let i=0;i<3;i++)o[12+i]=a1[i]-(o[i]*a0[0]+o[4+i]*a0[1]+o[8+i]*a0[2]);return o}
// ---- a skeleton whose matrices we write ourselves ----
function mkSkel(n){const bones=[],inv=[];for(let i=0;i<n;i++){bones.push(new THREE.Bone());inv.push(new THREE.Matrix4())}const s=new THREE.Skeleton(bones,inv);let z=Math.sqrt(n*4);z=Math.max(4,THREE.MathUtils.ceilPowerOfTwo(z));const d=new Float32Array(z*z*4);for(let i=0;i<n;i++)d.set(mI(),i*16);
  s.boneMatrices=d;s.boneTexture=new THREE.DataTexture(d,z,z,THREE.RGBAFormat,THREE.FloatType);s.boneTextureSize=z;s.update=function(){this.boneTexture.needsUpdate=true};s.m=[];for(let i=0;i<n;i++)s.m.push(d.subarray(i*16,i*16+16));return s}
function skinned(geo,mat,sk){const m=new THREE.SkinnedMesh(geo,mat);m.bindMode='detached';m.skeleton=sk;m.bindMatrix.identity();m.bindMatrixInverse.identity();m.frustumCulled=false;m.castShadow=m.receiveShadow=true;return m}
const BI={};HA_.bones.forEach((b,i)=>BI[b]=i);const LEGB=['thighL','scapL','thighR','scapR'].map(k=>BI[k]);
// ---- conformation: reshape the sculpted thoroughbred into another breed, bone by bone ----
function deformer(B){const nk=B.neckK,a=vN([HO[0]-.5,HO[1]-1.36,0]),bL=Math.pow(B.bone,.55),K=[];
  return (p,i,o)=>{let [x,y,z]=p;const s=z<0?-1:1,az=Math.abs(z);
    if(i<3){const hq=i===0?B.hq:1;z*=B.wK*hq;if(y<1.32)y=1.32+(y-1.32)*(1+(B.dK-1)*1.6);else if(i===0)y=1.32+(y-1.32)*(1+(hq-1)*.35)}
    else if(i<6){const dx=x-.5,dy=y-1.36,t=dx*a[0]+dy*a[1],q=-dx*a[1]+dy*a[0],f=i===3?.45:1,kq=1+(Math.pow(nk,.8)-1)*f,cr=q>0?B.crest*Math.sin(Math.PI*clamp(t/.8,0,1)):0,q2=q*kq+cr;x=.5+a[0]*t-a[1]*q2;y=1.36+a[1]*t+a[0]*q2;z*=i===3?lerp(B.wK,nk,.4):nk}
    else if(i<9){let dx=x-HO[0],dy=y-HO[1],u=dx*HDX+dy*HDY,v=-dx*HDY+dy*HDX;if(i===6)v+=B.dish*1.3*Math.sin(Math.PI*clamp((u-.16)/.40,0,1))*sm((v+.02)/.06);const k=B.headK;x=HO[0]+(HDX*u-HDY*v)*k;y=HO[1]+(HDY*u+HDX*v)*k;z*=k*(B.bone>1.3?1.05:1)}
    else{const h=i>=19,l=h?LB.h:LB.f,j=(i-9)%5,zc=Z0*B.wK;if(j===0)z*=B.wK*(h?B.hq:1);else{const A=[null,l.a,l.k,l.f,[l.x0,.0]][j],C=[null,l.k,l.f,l.c,[l.x0,.1]][j],k=j===1?bL:j===4?Math.pow(B.bone,.7):B.bone,d=vN([C[0]-A[0],C[1]-A[1],0]),dx=x-A[0],dy=y-A[1],t=dx*d[0]+dy*d[1],q=(-dx*d[1]+dy*d[0])*k;x=A[0]+d[0]*t-d[1]*q;y=A[1]+d[1]*t+d[0]*q;if(j===4)y=p[1];z=s*(zc+(az-Z0)*k)}}
    o[0]=x;o[1]=y;o[2]=z}}
function shapeGeo(src,B){const f=deformer(B),n=src.n,pos=new Float32Array(n*3),nor=new Float32Array(src.nor),o=[0,0,0];
  for(let i=0;i<n;i++){let X=0,Y=0,Z=0;const p=[src.pos[i*3],src.pos[i*3+1],src.pos[i*3+2]];for(let k=0;k<4;k++){const w=src.sw[i*4+k]/255;if(!w)continue;f(p,src.si[i*4+k],o);X+=o[0]*w;Y+=o[1]*w;Z+=o[2]*w}pos[i*3]=X;pos[i*3+1]=Y;pos[i*3+2]=Z;
    const sc=clamp(Math.abs(Z)/Math.max(Math.abs(p[2]),.02),.6,1.6);nor[i*3+2]/=sc;const l=Math.hypot(nor[i*3],nor[i*3+1],nor[i*3+2])||1;nor[i*3]/=l;nor[i*3+1]/=l;nor[i*3+2]/=l}
  const g=new THREE.BufferGeometry(),A=(a,s,nz)=>new THREE.BufferAttribute(a,s,nz);g.setAttribute('position',A(pos,3));g.setAttribute('normal',A(nor,3));g.setAttribute('aRest',A(src.pos,3));g.setAttribute('aInfo',A(src.info,3,true));g.setAttribute('skinIndex',A(src.si,4));g.setAttribute('skinWeight',A(src.sw,4,true));g.setIndex(A(src.idx,1));return g}
// ---- coat: colour, markings and lie of the hair worked out per pixel on the resting body ----
const COAT_V_PARS=`attribute vec3 aRest,aInfo;varying vec3 vRest,vInfo,vFlow;uniform vec4 uBody;
vec3 flowAt(vec3 p){float hu=dot(p.xy-vec2(${HO[0]},${HO[1].toFixed(2)}),vec2(${HDX.toFixed(4)},${HDY.toFixed(4)})),inH=smoothstep(-.05,.06,hu)*step(1.2,p.y);vec3 b=mix(vec3(-1.,-.42,0.),vec3(-.6,-.85,0.),smoothstep(.40,.75,p.x));b=mix(b,vec3(-.35,-1.,0.),smoothstep(-.45,-.8,p.x)*.8);b=mix(b,vec3(-.06,-1.,0.),1.-smoothstep(.80,1.12,p.y));return normalize(mix(b,vec3(${HDX.toFixed(4)},${HDY.toFixed(4)},0.),inH));}
`;
const COAT_F_PARS=`varying vec3 vRest,vInfo,vFlow;uniform vec3 cCoat,cDark,cLight,cPoint,cMuz;uniform vec4 uSock,uPat,uWet;uniform float uBlaze,uGloss,uFine;
`+NOISE_GLSL;
const COAT_COLOR=`
 vec3 R=vRest;float s0=R.z<0.?-1.:1.;vec2 hq=R.xy-vec2(${HO[0]},${HO[1].toFixed(2)});float hu=dot(hq,vec2(${HDX.toFixed(4)},${HDY.toFixed(4)})),hv=dot(hq,vec2(${(-HDY).toFixed(4)},${HDX.toFixed(4)}));
 float inH=smoothstep(-.06,.02,hu)*step(1.25,R.y),nz=f3(R*7.),nf=f3(R*34.);
 float up=clamp((R.y-1.0)/.62,0.,1.);
 vec3 coat=mix(cLight,cCoat,smoothstep(.02,.45,up+nz*.35-.12));coat=mix(coat,cDark,smoothstep(.72,1.05,up+(nz-.5)*.5)*.75*(1.-inH));coat*=.90+.22*nz;
 coat=mix(coat,cLight,smoothstep(.12,.0,abs(R.x+.30))*smoothstep(1.35,1.05,R.y)*smoothstep(.85,1.,R.y)*.45);
 // black points climb the legs in a ragged edge
 float hind=step(R.x,-.12),pt=hind>.5?.74:.70;float leg=smoothstep(pt+.13,pt-.10,R.y+(nz-.5)*.16);coat=mix(coat,cPoint,leg);
 float m=smoothstep(.36,.54,hu+(nz-.5)*.10)*inH;coat=mix(coat,cMuz,m*.92);
 float ear=step(1.96,R.y)*smoothstep(-.09,.05,-hu);coat=mix(coat,cPoint,ear*smoothstep(2.02,2.10,R.y)*.8);
 vec3 ey=vec3(1.2005,1.773,.0835*s0);float ed=length(R-ey);coat=mix(coat,cMuz*.55,smoothstep(.040,.027,ed));
 if(uPat.x>.5&&uPat.x<1.5){vec2 c=cell(R*15.);float d=smoothstep(.0,.62,(c.y-c.x)+(nf-.5)*.35);float dz=smoothstep(.75,1.0,R.y)*(1.-inH*.85)*mix(.35,1.,smoothstep(.35,.7,nz));coat=mix(mix(cDark,cLight,.62+.3*(nz-.5)),mix(cDark,cLight,.35+.6*d),dz*.8);coat=mix(coat,cPoint,leg*.75);coat=mix(coat,cMuz,m*.9);coat*=.93+.14*nf;}
 if(uPat.x>1.5){float bl=smoothstep(-.02,-.22,R.x+(nz-.5)*.28)*smoothstep(.98,1.12,R.y+(nz-.5)*.2);vec2 c=cell(R*13.);float sp=smoothstep(.40,.33,c.x+.16*n3(R*5.));vec2 c2=cell(R*24.+5.);sp=max(sp,smoothstep(.30,.24,c2.x)*.9);coat=mix(coat,vec3(.80,.77,.71),bl*(1.-sp));coat=mix(coat,vec3(.80,.77,.71),smoothstep(.60,.74,n3(R*60.))*smoothstep(.2,-.1,R.x)*smoothstep(.95,1.15,R.y)*.30*(1.-bl));}
 // white markings
 float lz=R.x<0.?(R.z<0.?uSock.x:uSock.z):(R.z<0.?uSock.y:uSock.w);float sk=smoothstep(.012,-.012,R.y-lz+(nz-.5)*.07+(nf-.5)*.03)*step(.01,lz);coat=mix(coat,vec3(.80,.77,.71),sk);
 float bw=uBlaze*(hu<.2?mix(.060,.034,smoothstep(.08,.2,hu)):hu<.42?.028:mix(.028,.045,smoothstep(.42,.52,hu)));float bz=smoothstep(.007,-.007,abs(R.z+(nz-.5)*.012)-bw+(nf-.5)*.010)*smoothstep(.03,.06,hv+.0)*smoothstep(.055,.085,hu)*smoothstep(.585,.55,hu)*step(.01,uBlaze);
 coat=mix(coat,mix(vec3(.80,.77,.71),vec3(.62,.40,.34),smoothstep(.46,.54,hu)*.7),bz*step(1.2,R.y));
 // hoof horn with growth rings
 float hf=smoothstep(.092,.084,R.y);vec3 horn=mix(cPoint*1.4+vec3(.018,.015,.012),vec3(.42,.34,.25),step(.05,lz)*.85);horn*=.75+.35*n3(vec3(R.x*160.,R.y*9.,R.z*160.))+.12*sin(R.y*420.);coat=mix(coat,horn,hf);
 // inside of ears and nostrils, creases, wet and mud
 coat=mix(coat,cMuz*.8+vec3(.035,.02,.016),vInfo.z*.85);vec3 no=vec3(${headPt(.553,.010,.060).slice(0,2).map(v=>v.toFixed(4)).join(',')},.060);float nd=length(vec3(R.xy,abs(R.z))-no);coat=mix(coat,vec3(.045,.018,.015),smoothstep(.022,.012,nd));
 coat*=mix(.72,1.08,smoothstep(.25,.62,vInfo.y));
 float sweat=uWet.x*smoothstep(.35,.75,nz*.5+.55*(smoothstep(.35,.6,R.x)*(1.-inH)+smoothstep(.12,.0,abs(R.x+.38))*.8));coat*=1.-.38*sweat;
 float mud=uWet.y*smoothstep(.55,.12,R.y+nz*.4);coat=mix(coat,vec3(.085,.062,.042),mud*.85*smoothstep(.3,.6,nf+mud*.4));
 float hair=1.-hf;float str=n3(vec3(dot(R,vec3(.3,1.,.2))*70.,R.z*900.,R.x*900.+R.y*300.));coat*=1.+(str-.5)*.20*uFine*hair;
 diffuseColor.rgb=coat;
`;
const COAT_NORMAL=`
 {vec3 T=normalize(vFlow-normal*dot(vFlow,normal)),Bn=cross(normal,T);float fd=uFine*clamp(1.6-vViewPosition.z*.28,0.,1.)*hair;float a=n3(vec3(R.x*620.+R.y*160.,R.y*620.-R.x*160.,R.z*620.))-.5,b2=f3(R*46.)-.5;normal=normalize(normal+Bn*(a*.34*fd+b2*.10)+T*b2*.05);}
`;
const COAT_END=`
 {float ao=mix(.38,1.,vInfo.x);ao=mix(ao,1.,.15);reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(.72,1.,vInfo.x);reflectedLight.directSpecular*=vInfo.x*.35;
 #if NUM_DIR_LIGHTS > 0
 vec3 V=normalize(vViewPosition),T=normalize(vFlow+normal*(str-.5)*.30*clamp(1.5-vViewPosition.z*.35,0.,1.)),Ld=directionalLights[0].direction,Hh=normalize(Ld+V);float shd=dot(reflectedLight.directDiffuse,vec3(.3333))/max(1e-4,dot(material.diffuseColor*directionalLights[0].color,vec3(.3333)));
 float th=dot(T,Hh),k1=pow(sqrt(max(0.,1.-th*th)),90.),k2=pow(sqrt(max(0.,1.-pow(dot(normalize(T+normal*.18),Hh),2.))),22.);float nh=pow(max(dot(normal,Hh),0.),6.);float g=(uGloss+uWet.x*.35)*hair;
 reflectedLight.directSpecular+=directionalLights[0].color*shd*g*(k1*vec3(.13,.125,.115)+k2*(material.diffuseColor*.8+.012))*nh;
 float rim=pow(1.-max(dot(normal,V),0.),3.5);reflectedLight.indirectDiffuse+=rim*(material.diffuseColor*1.2+.02)*ao*.55*hair;
 #endif
 }`;
let coatCache=0;
function coatMaterial(lo){const U={cCoat:{value:new THREE.Color()},cDark:{value:new THREE.Color()},cLight:{value:new THREE.Color()},cPoint:{value:new THREE.Color()},cMuz:{value:new THREE.Color()},uSock:{value:new THREE.Vector4()},uPat:{value:new THREE.Vector4()},uWet:{value:new THREE.Vector4()},uBlaze:{value:0},uGloss:{value:1},uFine:{value:lo?.6:1},uBody:{value:new THREE.Vector4()}};
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.62,metalness:0,skinning:true,envMapIntensity:.75});m.userData.u=U;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+COAT_V_PARS)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
 vRest=aRest;vInfo=aInfo;{float rb=smoothstep(-.52,-.15,aRest.x)*smoothstep(.36,.05,aRest.x)*smoothstep(.10,.22,abs(aRest.z))*smoothstep(.85,1.0,aRest.y);transformed+=objectNormal*uBody.x*rb;vec3 no=vec3(${headPt(.550,.012,.055).slice(0,2).map(v=>v.toFixed(4)).join(',')},.055);transformed.z+=sign(aRest.z)*uBody.y*smoothstep(.045,.0,length(vec3(aRest.xy,abs(aRest.z))-no));}`)
      .replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\n vFlow=normalMatrix*(skinMatrix*vec4(flowAt(aRest),0.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+COAT_F_PARS).replace('#include <color_fragment>',COAT_COLOR).replace('#include <normal_fragment_maps>',COAT_NORMAL).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness-.22*sweat,.42,hf);').replace('#include <aomap_fragment>',COAT_END)};
  m.customProgramCacheKey=()=>'coat';return m}
const setC=(u,hex,k)=>{u.value.setHex(hex).convertSRGBToLinear();if(k)u.value.multiplyScalar(k)};
const SOCKH=st=>st<2.3?.52:.34;
function paintCoat(m,B){const u=m.userData.u;setC(u.cCoat,B.coat);setC(u.cDark,B.dark);setC(u.cLight,B.light);setC(u.cPoint,B.points);setC(u.cMuz,B.muzzle);const s=[0,1,2,3].map((i,k)=>B.socks.includes(i)?SOCKH(B.sockTop)*(1+.22*((i*7)%3-1)):0);u.uSock.value.set(s[0],s[1],s[2],s[3]);u.uPat.value.x=B.pattern==='dapple'?1:B.pattern==='blanket'?2:0;u.uBlaze.value=B.blaze*2.4;
  u.uGloss.value={Friesian:1.25,'Akhal-Teke':2.6,Thoroughbred:1.25,Arabian:.8,Shire:.75,Haflinger:.8}[B.name]||1;m.roughness=B.name==='Akhal-Teke'?.45:.62;m.metalness=B.name==='Akhal-Teke'?.32:0}
// ---- hair: strands painted on cards ----
const strandT=(()=>{const c=document.createElement('canvas');c.width=256;c.height=512;const g=c.getContext('2d');let sd=7;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let i=0;i<300;i++){const x0=14+r()*228,x1=clamp(x0+(r()-.5)*70,4,252),l=.40+.60*Math.pow(r(),.55),v=Math.round(60+Math.pow(r(),1.3)*195),w=.7+r()*1.9,gr=g.createLinearGradient(0,0,0,512*l);gr.addColorStop(0,`rgba(${v},${v},${v},1)`);gr.addColorStop(.72,`rgba(${v},${v},${v},1)`);gr.addColorStop(1,`rgba(${v},${v},${v},0)`);g.strokeStyle=gr;g.lineWidth=w;g.beginPath();g.moveTo(x0,0);g.bezierCurveTo(x0+(r()-.5)*16,512*l*.33,x1+(r()-.5)*22,512*l*.66,x1,512*l);g.stroke()}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;t.generateMipmaps=true;return t})();
function hairMaterial(skin){const U={uSway:{value:new THREE.Vector4()},uTime:{value:0},uMip:{value:1}};const m=new THREE.MeshStandardMaterial({map:strandT,color:0x130e0b,vertexColors:true,roughness:.52,envMapIntensity:.7,side:THREE.DoubleSide,alphaTest:.32,skinning:skin});m.userData.u=U;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);if(skin)s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aFlex;uniform vec4 uSway;uniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
 {float f=aFlex*aFlex,q=position.x*7.+position.y*4.;float w=sin(uTime*(2.2+uSway.x*7.)+q)*.5+sin(uTime*(3.7+uSway.x*9.)+q*2.3)*.3;transformed.x-=f*(uSway.x*.13+.012*w);transformed.y+=f*(uSway.x*(.10+.045*w)+uSway.y);transformed.z+=f*(uSway.z+w*(.012+.03*uSway.x));}`);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','vec4 tx=texture2D(map,vUv);float cov=tx.a*(1.+clamp(length(fwidth(vUv*vec2(256.,512.)))*.075,0.,.7));diffuseColor.a*=cov;diffuseColor.rgb*=mix(.35,2.1,tx.r)*mix(.45,1.,smoothstep(0.,.30,vUv.y));diffuseColor.rgb+=.011*tx.r*tx.r;').replace('#include <normal_fragment_maps>','normal=normalize(normal*(gl_FrontFacing?1.:1.));')
      .replace('#include <aomap_fragment>',`
 #if NUM_DIR_LIGHTS > 0
 {vec3 V=normalize(vViewPosition),T=normalize((viewMatrix*vec4(-.25,-1.,0.,0.)).xyz+normal*(tx.r-.5)*.5),Hh=normalize(directionalLights[0].direction+V);float th=dot(T,Hh),s1=pow(sqrt(max(0.,1.-th*th)),46.);float shd=dot(reflectedLight.directDiffuse,vec3(.3333))/max(1e-4,dot(material.diffuseColor*directionalLights[0].color,vec3(.3333)));reflectedLight.directSpecular=directionalLights[0].color*shd*s1*(material.diffuseColor*1.4+.13)*(.2+1.3*tx.r);reflectedLight.directDiffuse*=.85;}
 #endif`)};m.customProgramCacheKey=()=>'hair'+(skin?1:0);return m}
const HWHITE=lin(0xe0d8c8);
function buildHair(B,src,geoPos,hi){const P=[],N=[],U=[],C=[],F=[],SI=[],SW=[],I=[],hc=lin(B.hair),near=(x,y,z,cond)=>{let b=0,bd=9;for(let i=0;i<src.n;i+=1){const dx=src.pos[i*3]-x;if(dx>.05||dx<-.05)continue;const dy=src.pos[i*3+1]-y,dz=src.pos[i*3+2]-z,d=dx*dx+dy*dy+dz*dz;if(d<bd){bd=d;b=i}}return b};
  const f=deformer(B),o=[0,0,0],map=(x,y,z,vi)=>{let X=0,Y=0,Z=0;for(let k=0;k<4;k++){const w=src.sw[vi*4+k]/255;if(w){f([x,y,z],src.si[vi*4+k],o);X+=o[0]*w;Y+=o[1]*w;Z+=o[2]*w}}return [X,Y,Z]};
  const card=(pts,wv,vi,nrm,col,u0,u1,flex)=>{const b=P.length/3,m=pts.length;for(let i=0;i<m;i++){const t=i/(m-1),q=pts[i],w=typeof wv==='function'?wv(t):wv;for(const s of [-1,1]){const a=map(q[0]+w[0]*s,q[1]+w[1]*s,q[2]+w[2]*s,vi);P.push(...a);const n=nrm(t,s);N.push(...n);U.push(s<0?u0:u1,t*.985);C.push(col[0],col[1],col[2]);F.push(t*flex);for(let k=0;k<4;k++){SI.push(src.si[vi*4+k]);SW.push(src.sw[vi*4+k])}}if(i){const c=b+(i-1)*2;I.push(c,c+2,c+1,c+1,c+2,c+3)}}};
  const cr=HA_.crest,L=B.mane,roach=L<.6,at=x=>{let k=0;while(k<cr.length-2&&x>cr[k+1][0])k++;const t=(x-cr[k][0])/(cr[k+1][0]-cr[k][0]);return lerp(cr[k][1],cr[k+1][1],t)};
  const nC=Math.round((hi?92:36)*(roach?.8:1)*Math.min(1.5,.75+L*.4)),NW=[[.42,.165,.255],[.52,.158,.235],[.65,.122,.205],[.79,.100,.183],[.92,.086,.156],[1.03,.074,.125],[1.1,.074,.12]],zAt=(x,dr)=>{let k=0;while(k<NW.length-2&&x>NW[k+1][0])k++;const a=NW[k],b=NW[k+1],t=clamp((x-a[0])/(b[0]-a[0]),0,1),rl=lerp(a[1],b[1],t),rd=lerp(a[2],b[2],t),q=clamp(1-dr*.80/rd,0,1);return rl*Math.sqrt(Math.max(0,1-Math.pow(q,1.6)))};
  for(let layer=0;layer<(roach?1:2);layer++)for(let i=0;i<nC;i++){const x=.415+(i+Math.random()*.7)/nC*.64,y=at(x),vi=near(x,y-.004,0),len=(roach?.085+L*.10:.105+.125*L)*(.75+.5*Math.random())*(x<.5?.65:1),w=.021+.013*Math.random(),u0=Math.random()*.6,side=1,nx=-.66,ny=.75,j=(Math.random()-.5)*.03,lift=.004+layer*.006,th=.055+(1.075-x)*.11;
    if(roach){card([[x,y-.012,0],[x-.012+j*.2,y+len*.45,.004],[x-.030+j,y+len*.95,.014*(Math.random()-.3)]],[w*.8,w*.7,0],vi,()=>[nx*.6,ny,.3],hc,u0,u0+.35,.25);card([[x,y-.012,.004],[x-.005,y+len*.3,.022],[x-.02+j,y+len*.35,.045]],[w*.7,w*.6,0],vi,()=>[0,.6,.8],hc,u0,u0+.35,.2)}
    else{const zs=side*(.026+lift);card([[x,y-.010,-.012*side],[x+nx*.010,y+.012,.008*side],[x-.012+j*.3,y-.012,side*(zAt(x,.022)+lift+.012)],[x-.030+j*.6,y-.035-len*.30,side*(zAt(x-.03,.045+len*.30)+lift+.014)],[x-.048+j,y-.04-len*.66,side*(zAt(x-.05,.06+len*.66)+lift+.013)],[x-.062+j*1.4,y-.045-len,side*(zAt(x-.06,.07+len)+lift+.012)]],t=>[w*(1-.25*t),w*.55*(1-.25*t),0],vi,t=>[-.1,t<.25?.75:.28,side],hc,u0,u0+.38,1);
      if(layer===0&&i%2===0)card([[x,y-.008,0],[x-.008,y+.010,-.012],[x-.02,y-.02,-.030]],[w,w*.6,0],vi,()=>[0,.7,-.7],hc,u0,u0+.38,.4)}}
  // forelock
  const vh=near(...headPt(.03,.08,0));for(let i=0;i<(roach?7:hi?26:10);i++){const s=(Math.random()-.5)*2,l=(.13+.07*L)*(.7+.5*Math.random()),q=(u,v,w)=>headPt(u,v,w),w=.009+.008*Math.random(),u0=Math.random()*.6;card([q(-.030,.062,s*.012),q(-.012,.100,s*.016),q(.03,.106,s*.022),q(.03+l*.5,.106+Math.random()*.006,s*.034),q(.03+l,.098,s*.042)],[0,0,w],vh,()=>[-HDY,HDX,s*.3],hc,u0,u0+.38,.55)}
  // feather on the lower legs
  if(B.feather>.05)for(const h of [0,1])for(const s of [-1,1]){const l=h?LB.h:LB.f,li=h?(s<0?0:2):(s<0?1:3),wh=B.socks.includes(li),col=wh?HWHITE:lin(B.points),nF=Math.round((hi?46:22)*Math.min(1.4,.35+B.feather));for(let i=0;i<nF;i++){const a=Math.PI*(1+(Math.random()-.5)*(B.feather>.4?1.75:.9)),yy=B.feather>.4?.20+Math.random()*(.10+.14*B.feather):.21+Math.random()*.05,cx=lerp(l.f[0],l.k[0],clamp((yy-.235)/.3,0,1)),r=.030,dx=Math.cos(a),dz=Math.sin(a),vi=near(cx+dx*r,yy,s*Z0+dz*r),len=(.08+.10*Math.min(1,B.feather))*(.7+.6*Math.random()),x0=cx+dx*r,z0=s*Z0+dz*r,fl=.5+.5*B.feather,w=.016,u0=Math.random()*.6;
      card([[x0,yy,z0],[x0+dx*.022*fl,yy-len*.35,z0+dz*.020*fl],[x0+dx*.036*fl+.012,yy-len*.72,z0+dz*.034*fl],[x0+dx*.040*fl+.026,Math.max(.012,yy-len),z0+dz*.040*fl]],[-dz*w,0,dx*w],vi,()=>[dx,.35,dz],col,u0,u0+.35,.35)}}
  const g=new THREE.BufferGeometry(),A=(a,n)=>new THREE.Float32BufferAttribute(a,n);g.setAttribute('position',A(P,3));g.setAttribute('normal',A(N,3));g.setAttribute('uv',A(U,2));g.setAttribute('color',A(C,3));g.setAttribute('aFlex',A(F,1));g.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(SI,4));g.setAttribute('skinWeight',new THREE.Uint8BufferAttribute(SW,4,true));g.setIndex(I);return g}
function buildTail(B,hi){const n=Math.round((hi?54:24)*B.tailFull),S=9,c=[],hc=lin(B.hair),P=new Float32Array(n*S*6),N=new Float32Array(n*S*6),U=[],C=[],I=[];
  for(let k=0;k<n;k++){const a=Math.random()*TAU,r=Math.sqrt(Math.random()),u0=Math.random()*.6;c.push({st:Math.random()*.30,len:.72+.28*Math.random(),ox:Math.cos(a)*r,oz:Math.sin(a)*r,wa:Math.random()*Math.PI,ph:Math.random()*6});for(let i=0;i<S;i++){U.push(u0,i/(S-1)*.985,u0+.36,i/(S-1)*.985);for(let q=0;q<2;q++)C.push(hc[0],hc[1],hc[2]);if(i){const b=(k*S+i-1)*2;I.push(b,b+2,b+1,b+1,b+2,b+3)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);return {g,c,P,N,S,pt:null}}
// ---- rider and tack ----
const RCOL=[0x18233a,0xd9d2c0,0x0b0b0c,0x2a1a10,0xe9e7e0,0xc99476,0xe8e4dc,0,0x3a2212,0x0c0d10,0x0d0d0e].map(h=>new THREE.Color(h).convertSRGBToLinear()),RROU=[.82,.78,.28,.5,.8,.52,.12,.1,.6,.34,.55];
const TACKU={uLeather:{value:new THREE.Color()},uPad:{value:new THREE.Color()}};
function clothMaterial(kind){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.7,skinning:true,envMapIntensity:.7});
  m.onBeforeCompile=s=>{s.uniforms.uCol={value:RCOL};s.uniforms.uRou={value:RROU};Object.assign(s.uniforms,TACKU);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aRest,aInfo;varying vec3 vRest,vInfo;').replace('#include <begin_vertex>','#include <begin_vertex>\n vRest=aRest;vInfo=aInfo;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRest,vInfo;uniform vec3 uCol[11];uniform float uRou[11];uniform vec3 uLeather,uPad;\n'+NOISE_GLSL).replace('#include <color_fragment>',kind==='tack'?`
 float id=floor(vInfo.y*255.+.5);vec3 R=vRest;float nz=f3(R*26.),nf=n3(R*260.);vec3 c;float rg=.42,mt=0.,bmp=0.;
 if(id<.5){c=uLeather*(.62+.75*nz);float e=min(vInfo.z,1.-vInfo.z);c*=vInfo.z>0.?mix(1.35,1.,smoothstep(.0,.12,e)):1.;rg=.36+.22*nf;bmp=.10;}else if(id<1.5){c=uPad*(.86+.2*nz);vec2 q=vec2((R.x+R.y)*18.,(R.x-R.y)*18.),w=abs(fract(q)-.5);c*=.84+.16*smoothstep(.0,.05,min(w.x,w.y));rg=.95;bmp=.18;}else{c=vec3(.62,.63,.64);mt=1.;rg=.22;}
 c*=mix(.55,1.,vInfo.x);diffuseColor.rgb=c;`:`
 float id=floor(vInfo.y*255.+.5);int k=int(id);vec3 R=vRest;float nz=f3(R*22.),nf=n3(R*420.);vec3 c=vec3(0.);float rg=.7,mt=0.,bmp=0.;for(int i=0;i<11;i++)if(i==k){c=uCol[i];rg=uRou[i];}
 if(id<1.5){c*=.86+.28*nz;c*=.93+.14*n3(vec3(R.x*900.,R.y*900.,R.z*900.));bmp=.16;if(id<.5&&abs(R.z)<.010&&R.x>.03&&R.y>1.80&&R.y<2.16){float b=length(vec2(R.z,fract((R.y-1.80)*13.)/13.-.038));if(b<.0068){c=vec3(.42,.33,.13);mt=.85;rg=.32;}}if(id<.5&&abs(R.z)<.0025&&R.x>0.)c*=.45;}
 else if(id<2.5){c*=.8+.5*nz;bmp=.03;}else if(id<3.5){c*=.7+.6*nz;bmp=.08;}
 else if(id>4.5&&id<5.5){c=mix(c,vec3(.55,.20,.15),.16*nz+.10*smoothstep(.030,.012,length(vec2(abs(R.z)-.047,R.y-2.398))));if(vInfo.z>.3&&vInfo.z<.75)c=mix(c,vec3(.42,.13,.11),.75);if(vInfo.z>.75)c=mix(c,vec3(.10,.055,.03),.82);bmp=.05;}
 else if(id>5.5&&id<6.5){float t=vInfo.z;c=vec3(.72,.69,.66);if(t<.185)c=mix(vec3(.10,.17,.15),vec3(.03,.05,.05),smoothstep(.13,.185,t));if(t<.075)c=vec3(.004);}
 else if(id>7.5&&id<8.5){c*=.55+.9*n3(vec3(R.x*40.,R.y*330.,R.z*330.));bmp=.2;}
 c*=mix(.5,1.,vInfo.x);diffuseColor.rgb=c;`).replace('#include <normal_fragment_maps>','normal=normalize(normal+(vec3(n3(R*520.),n3(R*520.+9.),n3(R*520.+19.))-.5)*bmp*clamp(1.5-vViewPosition.z*.2,0.,1.));').replace('#include <roughnessmap_fragment>','float roughnessFactor=rg;').replace('#include <metalnessmap_fragment>','float metalnessFactor=mt;')
      .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mix(.4,1.,vInfo.x);reflectedLight.indirectSpecular*=vInfo.x;'+(kind==='tack'?'':`
 if(id>4.5&&id<5.5)reflectedLight.indirectDiffuse+=vec3(.10,.025,.015)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);if(id<1.5)reflectedLight.indirectDiffuse+=diffuseColor.rgb*.5*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);`))};
  m.customProgramCacheKey=()=>'cloth'+kind;return m}
let horse=null,body=null,headF=null,rig=null,BR=BREEDS[0],HS=1,WK=1,RW=1,PL=true,H=null;
const legs=[0,1,2,3].map(i=>({front:i%2===1,side:i<2?-1:1}));
const eyeM=new THREE.MeshStandardMaterial({color:new THREE.Color(.012,.006,.003),roughness:.06,metalness:0,envMapIntensity:1.5});
function newSkeleton(){horse=new THREE.Group();horse.rotation.order='YZX';scene.add(horse);body=new THREE.Group();body.matrixAutoUpdate=false;headF=new THREE.Group();headF.matrixAutoUpdate=false;horse.add(body,headF);
  rig={sk:mkSkel(HA_.bones.length),coat:null,hair:null,tail:null,down:[true,true,true,true],nv:0,na:0,nod:0,blink:2+Math.random()*4,bl:0,breath:Math.random()*6,wet:0,mud:0,ph0:0,ks:[0,0,0,0],tk:null,rd:null}}
function buildHorse(B){BR=B;HS=B.s;WK=B.wK;RW=clamp(B.wK*B.s,.85,1.3);horse.scale.setScalar(HS);const g=rig;if(g.meshes)g.meshes.forEach(m=>{m.parent&&m.parent.remove(m);m.geometry.dispose()});g.meshes=[];const src=PL?GEO.hi:GEO.lo;
  if(!g.coat){g.coat=coatMaterial(!PL);g.hair=hairMaterial(true);g.tailM=hairMaterial(false)}paintCoat(g.coat,B);
  const geo=shapeGeo(src,B),skin=skinned(geo,g.coat,g.sk);horse.add(skin);g.meshes.push(skin);
  const hg=buildHair(B,src,geo,PL),hm=skinned(hg,g.hair,g.sk);g.hair.color.setHex(0xffffff);g.tailM.color.setHex(0xffffff);horse.add(hm);g.meshes.push(hm);
  const pt=g.tail&&g.tail.pt;g.tail=buildTail(B,PL);g.tail.pt=pt||null;const tm=new THREE.Mesh(g.tail.g,g.tailM);tm.frustumCulled=false;tm.castShadow=true;horse.add(tm);g.meshes.push(tm);
  while(headF.children.length)headF.remove(headF.children[0]);const k=B.headK;for(const s of [-1,1]){const e=headPt(.176,.030,.0808),X=q=>[HO[0]+(q[0]-HO[0])*k,HO[1]+(q[1]-HO[1])*k,q[2]*k*(B.bone>1.3?1.05:1)*s],c=X(e);const ey=new THREE.Mesh(new THREE.SphereGeometry(.0246*k,20,14),eyeM);ey.position.set(...c);headF.add(ey);
    const lid=new THREE.Mesh(new THREE.SphereGeometry(.0256*k,18,8,0,TAU,0,Math.PI*.5),g.lidM||(g.lidM=new THREE.MeshStandardMaterial({roughness:.8})));lid.position.set(...c);headF.add(lid);g['lid'+(s<0?0:1)]=lid}g.lidM.color.setHex(B.muzzle).convertSRGBToLinear();
  if(PL){if(!g.rk){g.rk=mkSkel(RA_.bones.length);g.tackM=clothMaterial('tack');g.clothM=clothMaterial('rider')}
    const tk=skinned(shapeGeo(GEO.tack,B),g.tackM,g.sk);horse.add(tk);g.meshes.push(tk);g.tk=tk;
    if(!g.rider){const s=GEO.rider,G=new THREE.BufferGeometry(),A=(a,n,z)=>new THREE.BufferAttribute(a,n,z);G.setAttribute('position',A(s.pos,3));G.setAttribute('normal',A(s.nor,3));G.setAttribute('aRest',A(s.pos,3));G.setAttribute('aInfo',A(s.info,3,true));G.setAttribute('skinIndex',A(s.si,4));G.setAttribute('skinWeight',A(s.sw,4,true));G.setIndex(A(s.idx,1));g.rider=skinned(G,g.clothM,g.rk);horse.add(g.rider);
      g.reins=mkReins();horse.add(g.reins.m);g.iron=[0,1].map(()=>{const q=mkIron();horse.add(q);return q})}
    const bb=$('breedBtn');if(bb)bb.textContent=B.name+' ▸';document.querySelectorAll('.br').forEach((e,i)=>e.classList.toggle('on',BREEDS[i]===B));
    for(let q=1;q<=4;q++){const d=GA[q],m=q===4?B.vg:Math.sqrt(HS)*(.9+.1*B.vg);d.vmin=d.b[0]*m;d.v0=d.b[1]*m;d.vmax=d.b[2]*m}}
  if(H)H.relax=B.calm}
const leatherM=new THREE.MeshStandardMaterial({color:0x140b06,roughness:.75,envMapIntensity:.25,side:THREE.DoubleSide});
function mkReins(){const n=15,P=new Float32Array(n*2*2*2*3),I=[];for(let s=0;s<2;s++)for(let c=0;c<2;c++){const b=(s*2+c)*n*2;for(let i=1;i<n;i++){const k=b+(i-1)*2;I.push(k,k+2,k+1,k+1,k+2,k+3)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(P.length).map((v,i)=>i%3===1?1:0),3));g.setIndex(I);const m=new THREE.Mesh(g,leatherM);m.frustumCulled=false;m.castShadow=true;return {m,P,n}}
function mkIron(){const G=new THREE.Group(),st=new THREE.MeshStandardMaterial({color:0xb9bcc0,roughness:.2,metalness:1});const a=new THREE.Mesh(new THREE.TorusGeometry(.062,.0065,8,20,Math.PI),st);a.rotation.y=Math.PI/2;a.position.y=.035;G.add(a);for(const s of [-1,1]){const l=new THREE.Mesh(new THREE.CylinderGeometry(.0065,.0065,.045,8),st);l.position.set(0,.013,s*.062);G.add(l)}const t=new THREE.Mesh(new THREE.BoxGeometry(.045,.010,.124),st);t.position.y=-.012;G.add(t);G.children.forEach(m=>m.castShadow=true);
  const lt=new THREE.Mesh(new THREE.BoxGeometry(.026,1,.005),leatherM);lt.castShadow=true;G.lt=lt;G.add(lt);return G}

// cattle in the paddock
{const L0=[],L1=[],CC=[0x8a7660,0x9c8a74,0x6f5c49,0x7d6a55].map(lin);for(let i=0;i<11;i++){const x=PAD.x0+8+rnd()*(PAD.x1-PAD.x0-16),z=PAD.z0+6+rnd()*(PAD.z1-PAD.z0-12);if(L0.concat(L1).some(q=>Math.hypot(q.x-x,q.z-z)<4))continue;const c=CC[i%4];(rnd()<.6?L1:L0).push({x,z,y:terrainH(x,z)-.01,rot:rnd()*TAU,s:.94+rnd()*.12,c:[c,c,c,c]});solids.push({x,z,r:1})}mkProps('cow0',L0,cowM);mkProps('cow1',L1,cowM)}
/* ---------- companions: loose horses that share the same gaits and body ---------- */
let PC=null,herdMode=0;const herd=[];
const grab=()=>({horse,body,headF,rig,BR,HS,WK,RW,H,PL});
function use(c){({horse,body,headF,rig,BR,HS,WK,RW,H,PL}=c)}
const angd=(a,b)=>{let d=a-b;d-=Math.round(d/TAU)*TAU;return d};
function mkState(x,z,th){return {x,z,th,vd:th,jy:0,v:0,gait:0,goal:0,lead:Math.random()<.5?-1:1,phi:Math.random(),pace:0,off:[0,.25,.5,.75],duty:.62,w:[1,0,0,0,0],relax:.8,trust:.6,energy:1,hr:40,steer:0,look:0,bend:0,om:0,pitch:0,jump:null,diag:1,two:0,listen:0,pat:0,toss:0,rest:0,idle:0,refuse:0,trick:null,piaffe:false,spanish:false,graze:0,
  ai:{tx:x,tz:z,wait:3+Math.random()*5,gt:0,play:false,grazeOK:false}}}
function herdLabel(){const a=$('herdM');if(a)a.textContent=herdMode?'Turned out':'Following';const n=$('herdN');if(n)n.textContent=herd.length?herd.length+' with you':'Riding alone'}
function addHorse(){if(herd.length>=5){say('Five companions is as many as the meadow will hold.',3);return}
  let bi;do{bi=Math.floor(Math.random()*BREEDS.length)}while(BREEDS[bi]===PC.BR||herd.some(c=>c.BR===BREEDS[bi])&&herd.length<BREEDS.length-1);
  const P=PC.H,a=P.th+Math.PI+(Math.random()-.5)*1.4,r=5+herd.length*1.5;newSkeleton();PL=false;H=mkState(P.x+Math.cos(a)*r,P.z+Math.sin(a)*r,P.th);buildHorse(BREEDS[bi]);const c=grab();c.slot=herd.length;herd.push(c);use(PC);
  snort(.14,.45);herdLabel();say('A '+BREEDS[bi].name+' joins you. G switches the others between following you and grazing loose.',4.5,2)}
function removeHorse(){const c=herd.pop();if(!c)return;scene.remove(c.horse);c.horse.traverse(o=>{if(o.geometry&&o.isSkinnedMesh)o.geometry.dispose()});[c.rig.coat,c.rig.hair,c.rig.tailM].forEach(m=>m.dispose());herdLabel();say('One horse goes back to the yard.',2)}
function aiStep(c,dt){const P=PC.H,A=H.ai,av=Math.abs(H.v),s=Math.sqrt(HS);let tx,tz,face=null,vWant;
  if(c.route){const q=c.route[c.ri];tx=q[0];tz=q[1];if(Math.hypot(tx-H.x,tz-H.z)<5)c.ri=(c.ri+1)%c.route.length;vWant=c.speed;A.grazeOK=false}
  else if(c.home){const R=c.home;A.wait-=dt;if(A.wait<=0){A.tx=R[0]+Math.random()*(R[1]-R[0]);A.tz=R[2]+Math.random()*(R[3]-R[2]);A.wait=12+Math.random()*25;A.play=Math.random()<.1&&R[1]-R[0]>5}tx=A.tx;tz=A.tz;const dist=Math.hypot(tx-H.x,tz-H.z);vWant=dist<1.5?0:A.play?4.5:1.5;if(dist<1.5&&c.face!==undefined)face=c.face;A.grazeOK=dist<1.5}
  else if(herdMode===0){const k=c.slot,side=(k%2?1:-1)*(2+Math.floor(k/2)*1.7),back=2.8+Math.floor(k/2)*3+(k%2)*.9,fx=Math.cos(P.th),fz=Math.sin(P.th);tx=P.x-fx*back-fz*side;tz=P.z-fz*back+fx*side;
    const dist=Math.hypot(tx-H.x,tz-H.z),pv=Math.max(0,P.v);vWant=dist<1.3&&pv<.3?0:clamp(Math.min(pv+Math.min((dist-1)*.7,5),1.2+dist*.9),0,GA[4].b[2]*BR.vg);if(dist<1.3)face=P.th;A.grazeOK=pv<.1&&dist<2.5}
  else{A.wait-=dt;if(A.wait<=0){for(let t=0;t<8;t++){const a=Math.random()*TAU,r=8+Math.random()*28,x=H.x+Math.cos(a)*r,z=H.z+Math.sin(a)*r,h=terrainH(x,z);if(h>WATER+.2&&h<5&&Math.abs(x)<420&&surfaceAt(x,z)===1){A.tx=x;A.tz=z;break}}A.wait=10+Math.random()*22;A.play=Math.random()<.18}
    tx=A.tx;tz=A.tz;const dist=Math.hypot(tx-H.x,tz-H.z);vWant=dist<1.5?0:A.play?6:1.6;A.grazeOK=dist<1.5}
  const dx=tx-H.x,dz=tz-H.z;
  A.gt-=dt;const gw=vWant<.25?0:vWant<2.5*s?1:vWant<5*s?2:vWant<8.6*s?3:4,m=H.gait===4?BR.vg:s*(.9+.1*BR.vg);
  if(gw!==H.gait&&A.gt<=0){if(gw>H.gait){if(H.gait===2)H.lead=H.steer<0?-1:1;H.gait++;A.gt=.55}else{const lo=H.gait-1;if(lo===0?av<.3:av<=GA[lo].b[2]*s+.3){H.gait=lo;A.gt=.6}}}
  const gd=GA[Math.max(H.gait,0)],vt=H.gait<=0?0:gw<H.gait?(gw===0?0:GA[gw].b[1]*s):clamp(vWant,gd.b[0]*m,gd.b[2]*m);
  H.v+=clamp(vt-H.v,-3*dt,2.6*dt*BR.acc);if(H.gait===0&&H.v<.12)H.v=0;
  const want=face!==null?face:Math.atan2(dz,dx),er=angd(want,H.th);if(Math.abs(er)>.7)vWant=Math.min(vWant,3.4);const st=(H.gait>0||Math.abs(er)>.25)?clamp(er*1.6,-1,1):0;{const gw2=vWant<.25?0:vWant<2.5*s?1:2;if(Math.abs(er)>.7&&H.gait>2&&A.gt<=0){H.gait--;A.gt=.5}}
  H.steer+=clamp(st-H.steer,-4*dt,4*dt);H.look+=(st-H.look)*Math.min(1,8*dt);
  const d=GA[H.gait],g=Math.max(H.gait,0),maxOm=Math.min(d.turn,4.2/Math.max(av,.6));
  H.om+=(H.steer*maxOm-H.om)*Math.min(1,[7,6,4.2,2.8,1.9][g]*dt);
  const piv=.5*HS,c0=Math.cos(H.th),s0=Math.sin(H.th);H.th+=H.om*dt;let nx=H.x+(Math.cos(H.th)-c0)*piv,nz=H.z+(Math.sin(H.th)-s0)*piv;
  H.vd+=angd(H.th,H.vd)*Math.min(1,[14,12,9,6.5,4.5][g]*dt);nx+=Math.cos(H.vd)*H.v*dt;nz+=Math.sin(H.vd)*H.v*dt;
  for(const o of herd.concat(locals,PC)){if(o===c)continue;const ex=nx-o.H.x,ez=nz-o.H.z,dd=Math.hypot(ex,ez);if(dd<2&&dd>.01){const k=(2-dd)/dd*.5;nx+=ex*k;nz+=ez*k}}
  const push=(sg)=>{const ex=sg.bx-sg.ax,ez=sg.bz-sg.az,l2=ex*ex+ez*ez,t=clamp(((nx-sg.ax)*ex+(nz-sg.az)*ez)/l2,0,1),qx=nx-(sg.ax+ex*t),qz=nz-(sg.az+ez*t),dd=Math.hypot(qx,qz);if(dd<.8){const k=(.8-dd)/(dd||1);nx+=qx*k;nz+=qz*k}};
  for(const sg of walls)push(sg);for(const f of fences)push(f.seg);
  for(const t of trees){const qx=nx-t.x,qz=nz-t.z,dd=Math.hypot(qx,qz);if(dd<1.1){const k=(1.1-dd)/(dd||1);nx+=qx*k;nz+=qz*k}}
  const nh=terrainH(nx,nz),ch=terrainH(H.x,H.z);if((nh<WATER-.3&&nh<ch)||(tooSteep(nx,nz)&&nh>ch)){nx=H.x;nz=H.z;H.v*=.5;if(herdMode){A.tx=H.x-Math.cos(H.th)*14;A.tz=H.z-Math.sin(H.th)*14;A.wait=9}}
  H.x=nx;H.z=nz;const gh=a=>terrainH(H.x+Math.cos(H.th)*a,H.z+Math.sin(H.th)*a);H.pitch+=(Math.atan2(gh(.8)-gh(-.8),1.6)-H.pitch)*Math.min(1,6*dt);
  const f=SF(d,av),tgt=targetOff(H.gait);for(let i=0;i<4;i++){let e=tgt[i]-H.off[i];e-=Math.round(e);H.off[i]+=clamp(e,-2.6*dt,2.6*dt)}
  H.duty+=clamp(d.duty-H.duty,-1.2*dt,1.2*dt);for(let i=0;i<5;i++)H.w[i]+=clamp((i===g?1:0)-H.w[i],-3*dt,3*dt);
  if(av>.08||H.gait===0&&Math.abs(H.steer)>.15)H.phi=frac(H.phi+f*dt*(av>.08?1:Math.abs(H.steer)));
  H.idle=H.gait===0&&av<.05&&Math.abs(H.steer)<.15?H.idle+dt:0;H.graze+=clamp((A.grazeOK&&H.idle>2.5&&surfaceAt(H.x,H.z)===1?1:0)-H.graze,-2.5*dt,.6*dt);H.rest+=clamp((H.idle>9&&H.graze<.1?1:0)-H.rest,-3*dt,.5*dt);
  H.hr+=((40+g*35)-H.hr)*dt*.1;if(Math.random()<dt*.04)H.listen=.6;H.listen=Math.max(0,H.listen-dt)}
function herdTick(dt,sim){for(const c of herd){use(c);if(sim)aiStep(c,dt);pose(dt)}
  for(const c of locals){const dd=Math.hypot(c.H.x-cam.position.x,c.H.z-cam.position.z);if(dd>230&&!c.cart){c.horse.visible=!!(dd<600&&c.posed);continue}use(c);if(sim)aiStep(c,dt);horse.visible=true;if(dd<260){pose(dt);c.posed=true}else{horse.position.set(H.x,terrainH(H.x,H.z),H.z);horse.rotation.set(0,-H.th,0)}if(c.cart)cartTick(c,dt)}use(PC)}

/* ---------- mirror pass for the water: the scene seen upside down from below the surface ---------- */
let mirrorQ=.5,perfT=0,perfE=.016,perfDone=false;
const mcam=new THREE.PerspectiveCamera();mcam.layers.set(0);cam.layers.enable(1);cam.layers.enable(2);
const _mp=new THREE.Vector3(),_mn=new THREE.Vector3(0,1,0),_mv=new THREE.Vector3(),_mt=new THREE.Vector3(),_mr=new THREE.Matrix4(),_ml=new THREE.Vector3(),_mpl=new THREE.Plane(),_mq=new THREE.Vector4(),_mc=new THREE.Vector4();
function renderMirror(){const sz=renderer.getDrawingBufferSize(new THREE.Vector2()),w=Math.max(64,Math.round(sz.x*mirrorQ)),h=Math.max(64,Math.round(sz.y*mirrorQ));if(mirrorRT.width!==w||mirrorRT.height!==h)mirrorRT.setSize(w,h);
  cam.updateMatrixWorld();_mp.set(0,WATER,0);_mt.setFromMatrixPosition(cam.matrixWorld);if(_mt.y<WATER+.05)return;
  _mv.subVectors(_mp,_mt).reflect(_mn).negate().add(_mp);_mr.extractRotation(cam.matrixWorld);_ml.set(0,0,-1).applyMatrix4(_mr).add(_mt);
  const tg=new THREE.Vector3().subVectors(_mp,_ml).reflect(_mn).negate().add(_mp);
  mcam.position.copy(_mv);mcam.up.set(0,1,0).applyMatrix4(_mr).reflect(_mn);mcam.lookAt(tg);mcam.far=cam.far;mcam.updateMatrixWorld();mcam.projectionMatrix.copy(cam.projectionMatrix);
  mirrorMat.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);mirrorMat.multiply(mcam.projectionMatrix);mirrorMat.multiply(mcam.matrixWorldInverse);
  _mpl.setFromNormalAndCoplanarPoint(_mn,_mp);_mpl.applyMatrix4(mcam.matrixWorldInverse);_mc.set(_mpl.normal.x,_mpl.normal.y,_mpl.normal.z,_mpl.constant);const pm=mcam.projectionMatrix.elements;
  _mq.x=(Math.sign(_mc.x)+pm[8])/pm[0];_mq.y=(Math.sign(_mc.y)+pm[9])/pm[5];_mq.z=-1;_mq.w=(1+pm[10])/pm[14];_mc.multiplyScalar(2/_mc.dot(_mq));pm[2]=_mc.x;pm[6]=_mc.y;pm[10]=_mc.z+1;pm[14]=_mc.w;
  const au=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(mirrorRT);renderer.clear();renderer.render(scene,mcam);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=au}
function drawFrame(){skyDome.position.copy(cam.position);scene.fog.color.r=skyU.uTime.value;farShadow(H.x,terrainH(H.x,H.z),H.z);renderMirror();POST.render(scene,cam,skyU.uTime.value)}
/* ---------- scenery: waterfall, lake life, reeds, boulders ---------- */
const scen={boats:[],swans:[],spray:[],fallTex:null};
{// waterfall ribbon draped down the wall, and the stream it becomes
 const ft=canvasTex(64,256,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='rgba(235,245,250,.5)';g.fillRect(0,0,w,h);for(let i=0;i<260;i++){const x=Math.random()*w,y=Math.random()*h,l=12+Math.random()*50,a=.35+Math.random()*.6;g.fillStyle='rgba(255,255,255,'+a+')';for(const oy of [0,-h,h])g.fillRect(x,y+oy,1+Math.random()*2.5,l)}
   const e=g.createLinearGradient(0,0,w,0);e.addColorStop(0,'rgba(0,0,0,1)');e.addColorStop(.18,'rgba(0,0,0,0)');e.addColorStop(.82,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(0,0,0,1)');g.globalCompositeOperation='destination-out';g.fillStyle=e;g.fillRect(0,0,w,h)});
 ft.wrapT=THREE.RepeatWrapping;scen.fallTex=ft;
 const mk=(pts,color,op,wf)=>{const P=[],U=[],I=[];let v=0;for(let i=0;i<pts.length;i++){const a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)],q=pts[i];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
     const y=gridAt(HF,q[0],q[1]),w=wf(y);if(i){const p=pts[i-1],dy=Math.abs(y-gridAt(HF,p[0],p[1]));v+=Math.hypot(2,dy)/(dy>.8?9:3)}
     P.push(q[0]-tz*w,y+.12,q[1]+tx*w,q[0]+tz*w,y+.12,q[1]-tx*w);U.push(0,v,1,v);if(i)I.push((i-1)*2,i*2,(i-1)*2+1,(i-1)*2+1,i*2,i*2+1)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
   const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:ft,color,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide}));m.renderOrder=2;scene.add(m)};
 const k=FALL.findIndex(q=>gridAt(HF,q[0],q[1])<6);mk(FALL.slice(0,k+2),0xffffff,1,y=>2.4+Math.min(3,y*.015));mk(FALL.slice(k),0xbfe6ea,.75,()=>1.1);
 const st=canvasTex(64,64,g=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.7)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)});
 for(let i=0;i<14;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:st,transparent:true,depthWrite:false,opacity:0}));scene.add(s);scen.spray.push({s,t:Math.random(),j:i})}}
{// boulders on the walls, and a few along the trail
 const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.8+.35*vnoise(x*2.3+5,z*2.3+y*1.7);p.setXYZ(i,x*k,y*k*.7,z*k)}g.computeVertexNormals();
 const N=1700,im=new THREE.InstancedMesh(g,L({color:0xffffff,flatShading:true}),N),d=new THREE.Object3D(),c=new THREE.Color();let n=0;
 const put=(x,z,s,col)=>{const y=gridAt(HF,x,z);d.position.set(x,y+s*.15,z);d.rotation.set(rnd()*.5,rnd()*6,rnd()*.5);d.scale.set(s*(.8+rnd()*.5),s,s*(.8+rnd()*.5));d.updateMatrix();im.setMatrixAt(n,d.matrix);c.setHSL(.09+rnd()*.05,.04+rnd()*.06,.32+rnd()*.16);im.setColorAt(n,c);n++;if(col)trees.push({x,z})};
 for(let i=0;i<120&&n<N;i++){const q=TRAIL[Math.floor(rnd()*TRAIL.length)],a=rnd()*TAU,r=7.5+rnd()*4,x=q[0]+Math.cos(a)*r,z=q[1]+Math.sin(a)*r;if(onTrail(x,z)<.05)put(x,z,.4+rnd()*1.1,true)}
 for(let t=0;t<40000&&n<N;t++){const x=(rnd()-.5)*GW*.98,z=(rnd()-.5)*GD*.98,h=gridAt(HF,x,z);if(h<10||h>620||onTrail(x,z)>.02||nearFall(x,z,6))continue;
   const s=Math.hypot(gridAt(HF,x+3,z)-gridAt(HF,x-3,z),gridAt(HF,x,z+3)-gridAt(HF,x,z-3))/6;if(s<.35||rnd()>.3+s*.4)continue;put(x,z,.5+rnd()*rnd()*4,h<16)}
 im.count=n;im.castShadow=true;im.receiveShadow=true;scene.add(im)}
{// reeds in clumps along the lake shores and the river
 const g=new THREE.ConeGeometry(.025,1,3);g.translate(0,.5,0);const N=4200,im=new THREE.InstancedMesh(g,L({color:0xffffff}),N),d=new THREE.Object3D(),c=new THREE.Color();let n=0;
 for(let t=0;t<90000&&n<N;t++){const x=(rnd()-.5)*GW,z=(rnd()-.5)*GD,h=gridAt(HF,x,z),dp=WATER-h;if(dp<-.12||dp>.45||z<-260||z>260)continue;if(vnoise(x/9+3,z/9)<.15)continue;if(Math.abs(x-BRX)<8&&z>-175&&z<-120)continue;
   for(let k=0;k<5&&n<N;k++){const px=x+(rnd()-.5)*1.4,pz=z+(rnd()-.5)*1.4;d.position.set(px,Math.min(gridAt(HF,px,pz),WATER)-.05,pz);d.rotation.set((rnd()-.5)*.25,rnd()*6,(rnd()-.5)*.25);const s=1.1+rnd()*1.1;d.scale.set(1,s,1);d.updateMatrix();im.setMatrixAt(n,d.matrix);c.setHSL(.15+rnd()*.08,.35+rnd()*.2,.25+rnd()*.15);im.setColorAt(n,c);n++}}
 im.count=n;scene.add(im)}
{// a wooden jetty on the western shore with a rowing boat tied up
 let xs=-430;for(let x=-420;x>-700;x-=1)if(gridAt(HF,x,40)<WATER){xs=x;break}
 const wood=L({color:0x7a5a3c}),x0=xs+5,x1=xs-26,y=WATER+.62;
 const dk=new THREE.Mesh(new THREE.BoxGeometry(x0-x1,.12,2.4),wood);dk.position.set((x0+x1)/2,y,40);dk.castShadow=dk.receiveShadow=true;scene.add(dk);
 for(let x=x1;x<=x0;x+=3)for(const s of [-1,1]){const by=gridAt(HF,x,40+s*1.1)-.3,p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,y-by),wood);p.position.set(x,(y+by)/2,40+s*1.1);scene.add(p)}
 walls.push({ax:x1,az:38.6,bx:x0,bz:38.6},{ax:x1,az:41.4,bx:x0,bz:41.4},{ax:x1,az:38.6,bx:x1,bz:41.4});
 const rb=new THREE.Group(),hull=new THREE.Mesh(new THREE.SphereGeometry(1,14,8,0,TAU,Math.PI/2,Math.PI/2),L({color:0x2f5d7a,side:THREE.DoubleSide}));hull.scale.set(2,.45,.65);rb.add(hull);
 const seat=new THREE.Mesh(new THREE.BoxGeometry(.2,.05,1.1),wood);seat.position.y=-.12;rb.add(seat);rb.position.set(x1+5,WATER+.08,42.8);scene.add(rb);scen.boats.push({g:rb,moored:true,x:rb.position.x,z:rb.position.z,a:0,ph:1})}
{// sailing boats out on both lakes
 const sail=new THREE.MeshLambertMaterial({color:0xf6f3ea,side:THREE.DoubleSide});
 const tri=(a,b,c)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c],3));g.computeVertexNormals();return new THREE.Mesh(g,sail)};
 [[-1300,-60],[-2100,140],[-2900,-150],[-3700,60],[1400,90],[2300,-110],[3300,40]].forEach((q,i)=>{const g=new THREE.Group(),hull=new THREE.Mesh(new THREE.SphereGeometry(1,16,8,0,TAU,Math.PI/2,Math.PI/2),L({color:i%3?0xf2f0ea:0x1d3a5c,side:THREE.DoubleSide}));hull.scale.set(4,.9,1.3);g.add(hull);
   const m=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,9,6),L({color:0xdddddd}));m.position.set(.6,4.5,0);g.add(m);g.add(tri([.7,.9,0],[.7,8.8,0],[-2.9,1,0]));g.add(tri([.9,8.2,0],[3.8,.8,0],[.9,.8,0]));
   g.position.set(q[0],WATER,q[1]);scene.add(g);scen.boats.push({g,x:q[0],z:q[1],a:rnd()*TAU,r:200+rnd()*250,w:.004+rnd()*.004,ph:rnd()*6})})}
{// swans near the jetty
 const wm=L({color:0xf4f2ec}),bk=L({color:0xd8612a}),blk=L({color:0x111111});
 for(let i=0;i<4;i++){const g=new THREE.Group(),b=new THREE.Mesh(new THREE.SphereGeometry(.42,14,10),wm);b.scale.set(1.25,.55,.7);b.position.y=.12;g.add(b);
   const tl=new THREE.Mesh(new THREE.ConeGeometry(.16,.4,8),wm);tl.rotation.z=Math.PI/2+.5;tl.position.set(-.55,.28,0);g.add(tl);
   const cv=new THREE.CatmullRomCurve3([new THREE.Vector3(.35,.2,0),new THREE.Vector3(.5,.5,0),new THREE.Vector3(.38,.82,0),new THREE.Vector3(.5,.98,0)]);g.add(new THREE.Mesh(new THREE.TubeGeometry(cv,12,.055,6),wm));
   const hd=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),wm);hd.scale.set(1.3,1,1);hd.position.set(.55,.99,0);g.add(hd);const bkm=new THREE.Mesh(new THREE.ConeGeometry(.04,.17,6),bk);bkm.rotation.z=-Math.PI/2-.35;bkm.position.set(.69,.96,0);g.add(bkm);
   [-1,1].forEach(s=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.014,6,4),blk);e.position.set(.6,1.01,s*.06);g.add(e)});
   g.position.set(-520-i*14,WATER,25+i*9);scene.add(g);scen.swans.push({g,cx:-540-i*10,cz:30+i*8,r:10+i*4,a:rnd()*TAU,w:(.035+rnd()*.02)*(i%2?1:-1)})}}
function sceneryTick(dt,t){if(scen.fallTex)scen.fallTex.offset.y+=dt*1.6;
  for(const b of scen.boats){if(b.moored){b.g.rotation.z=Math.sin(t*.9+b.ph)*.03;b.g.position.y=WATER+.08+Math.sin(t*1.1)*.03;continue}
    b.a+=b.w*dt;const x=b.x+Math.cos(b.a)*b.r,z=b.z+Math.sin(b.a)*b.r*.4;b.g.position.set(x,WATER+Math.sin(t*.8+b.ph)*.06,z);b.g.rotation.set(Math.sin(t*.6+b.ph)*.06,-Math.atan2(Math.cos(b.a)*b.r*.4,-Math.sin(b.a)*b.r),.12)}
  for(const s of scen.swans){s.a+=s.w*dt;const x=s.cx+Math.cos(s.a)*s.r,z=s.cz+Math.sin(s.a)*s.r;s.g.position.set(x,WATER+Math.sin(t*1.3+s.r)*.02,z);s.g.rotation.y=-s.a-(s.w>0?Math.PI/2:-Math.PI/2)}
  for(const q of scen.spray){q.t+=dt*.35;if(q.t>1){q.t-=1}const sc=2+q.t*7;q.s.scale.set(sc,sc,1);q.s.position.set(FALLB[0]+Math.sin(q.j*2.1)*3,gridAt(HF,FALLB[0],FALLB[1])+1+q.t*4,FALLB[1]+Math.cos(q.j*1.3)*3-2);q.s.material.opacity=.45*Math.sin(Math.PI*q.t)}}
/* ---------- gaits ---------- */
const GA={
 '-1':{name:'Rein-back',sub:'2-beat · diagonal pairs',f:()=>.8,off:[0,.5,.5,0],duty:.6,lift:.07,turn:.4},
 0:{name:'Halt',sub:'Standing square',f:()=>.9,off:[0,.25,.5,.75],duty:.62,lift:.06,turn:.55,v0:0,vmin:0,vmax:0},
 1:{name:'walk',sub:'4-beat · lateral sequence',f:v=>.78+.14*v,off:[0,.25,.5,.75],duty:.60,lift:.09,turn:1.25,vmin:1.25,v0:1.75,vmax:2.15},
 2:{name:'trot',sub:'2-beat · diagonal pairs',f:v=>1.06+.10*v,off:[0,.5,.5,0],duty:.37,lift:.15,turn:.95,vmin:2.7,v0:3.7,vmax:5.3},
 3:{name:'canter',sub:'3-beat · then suspension',f:v=>1.28+.06*v,offL:[.28,.5,0,.28],offR:[0,.28,.28,.5],duty:.285,lift:.2,turn:.68,vmin:4.4,v0:6.1,vmax:8.2},
 4:{name:'gallop',sub:'4-beat · long suspension',f:v=>1.86+.032*v,offL:[.12,.55,0,.42],offR:[0,.42,.12,.55],duty:.19,lift:.24,turn:.36,vmin:9,v0:12,vmax:15.5}
};
H={vd:0,look:0,bend:0,graze:0,x:-27,z:0,th:0,jy:0,v:0,gait:0,goal:0,react:0,stepT:0,lead:-1,pref:-1,phi:0,pace:0,off:[0,.25,.5,.75],duty:.62,w:[1,0,0,0,0],
  relax:.72,trust:.55,energy:1,hr:36,secure:1,steer:0,om:0,pitch:0,jump:null,diag:1,two:0,listen:0,pat:0,patCd:0,bolt:false,shy:0,spookT:40,
  conflictT:0,idle:0,rest:0,feed:null,trick:null,piaffe:false,spanish:false,ccT:0,changeAsk:0,sHold:0,breath:0,clear:0,rails:0,refuse:0,toss:0,fallen:false,tiredSaid:0};
for(let g=1;g<=4;g++)GA[g].b=[GA[g].vmin,GA[g].v0,GA[g].vmax];
const SF=(d,v)=>d.f(v/Math.sqrt(HS))/Math.sqrt(HS);
const key={};let running=false,camMode=0,camYaw=0,camPitch=0,camZoom=1,camDrag=null,breedI=0;
newSkeleton();buildHorse(BREEDS[0]);PC=grab();
/* ---------- the town's own horses: residents in the paddock, two tied up in the square, a carriage on the promenade, and the bronze ---------- */
const locals=[];let destI=0;
function spawnLocal(bn,x,z,th,o){newSkeleton();horse.visible=false;PL=false;H=mkState(x,z,th);buildHorse(BREEDS[BREEDS.findIndex(b=>b.name===bn)]);const c=grab();Object.assign(c,o||{});use(PC);return c}
[['Haflinger',380,40],['Arabian',398,58],['Appaloosa',372,64]].forEach(q=>locals.push(spawnLocal(q[0],q[1],q[2],rnd()*6,{home:[364,411,30,68]})));
locals.push(spawnLocal('Freiberger',158.8,-110.1,-1.57,{home:[158.6,159,-110.3,-109.9],face:-1.57}),spawnLocal('Shire',145.6,-100.4,3.14,{home:[145.4,145.8,-100.6,-100.2],face:3.14}));
function mkCart(){const G=new THREE.Group(),lac=new THREE.MeshStandardMaterial({color:0x1d3b2a,roughness:.3,metalness:.2}),blk=L({color:0x161310}),yel=L({color:0xb8902a}),red=L({color:0x6e1f2a}),wheels=[];
  const add=(geo,m,x,y,z)=>{const q=new THREE.Mesh(geo,m);q.position.set(x,y,z);q.castShadow=true;G.add(q);return q};
  add(new THREE.BoxGeometry(2.1,.7,1.35),lac,-.35,1.05,0);add(new THREE.BoxGeometry(.6,.12,1.2),red,-.75,1.47,0);add(new THREE.BoxGeometry(.12,.55,1.2),red,-1.3,1.72,0);add(new THREE.BoxGeometry(.6,.12,1.2),red,.25,1.47,0);
  add(new THREE.BoxGeometry(.75,.55,1.3),lac,.95,1.35,0);add(new THREE.BoxGeometry(.5,.1,1.2),red,.95,1.67,0);add(new THREE.BoxGeometry(.12,.45,1.2),lac,.66,1.9,0);
  const hood=add(new THREE.CylinderGeometry(.7,.7,1.38,12,1,true,0,Math.PI),new THREE.MeshLambertMaterial({color:0x15110e,side:THREE.DoubleSide}),-1.25,1.45,0);hood.rotation.x=Math.PI/2;hood.rotation.z=Math.PI/2+.5;
  for(const [x,r] of [[.95,.45],[-.95,.62]])for(const s of [-1,1]){const w=new THREE.Group();w.position.set(x,r,s*.78);G.add(w);const t=new THREE.Mesh(new THREE.TorusGeometry(r,.035,6,24),blk);w.add(t);
    for(let k=0;k<10;k++){const sp=new THREE.Mesh(new THREE.BoxGeometry(.03,r*2,.03),yel);sp.rotation.z=k/10*Math.PI;w.add(sp)}const hb=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.14,8),yel);hb.rotation.x=Math.PI/2;w.add(hb);wheels.push({w,r})}
  for(const s of [-1,1]){const sh=add(new THREE.CylinderGeometry(.03,.035,2.6,6),lac,2.4,1.02,s*.5);sh.rotation.z=Math.PI/2+.06;add(new THREE.BoxGeometry(.12,.2,.12),L({color:0xf2e7b0}),1.3,1.75,s*.66)}
  PERSON(1.05,0,0,0x1c2a44,{seated:1,y:1.2,hat:0x15110e,parent:G});scene.add(G);return {G,wheels,px:0,pz:0,init:false}}
{const R=[];for(let x=-380;x<=380;x+=40)R.push([x,-70.5]);R.push([398,-70],[402,-72.6],[392,-75.4]);for(let x=380;x>=-380;x-=40)R.push([x,-73.8]);R.push([-398,-74.6],[-402,-72],[-392,-69.6]);
 const c=spawnLocal('Freiberger',-360,-70.5,0,{route:R,ri:1,speed:3.1});c.cart=mkCart();
 const col=new THREE.Mesh(new THREE.TorusGeometry(.27,.07,8,16),L({color:0x2a1a10}));col.position.set(bx(.62),by(1.48),0);col.rotation.y=Math.PI/2;col.rotation.x=-.5;col.scale.set(1,1.25,1);c.body.add(col);
 const bh=new THREE.Mesh(new THREE.TorusGeometry(.33,.03,5,20,Math.PI),L({color:0x2a1a10}));bh.position.set(bx(-.78),by(1.2),0);bh.rotation.set(0,Math.PI/2,-Math.PI/2);c.body.add(bh);locals.push(c)}
function cartTick(c,dt){const H=c.H,K=c.cart,hx=H.x-Math.cos(H.th)*1.1*c.HS,hz=H.z-Math.sin(H.th)*1.1*c.HS;if(!K.init){K.px=hx-Math.cos(H.th)*2.6;K.pz=hz-Math.sin(H.th)*2.6;K.init=true}
  let dx=hx-K.px,dz=hz-K.pz;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const nx=hx-dx*2.6,nz=hz-dz*2.6,mv=Math.hypot(nx-K.px,nz-K.pz);K.px=nx;K.pz=nz;
  K.G.position.set(nx,terrainH(nx,nz),nz);K.G.rotation.y=-Math.atan2(dz,dx);for(const w of K.wheels)w.w.rotation.z-=mv/w.r}
// the bronze stallion on the fountain plinth, cast from a real pose
function castStatue(){const s=spawnLocal('Friesian',165,-96.4,.35);use(s);H.trick={k:'rear',t:1.5};for(let i=0;i<60;i++)pose(.033);horse.scale.multiplyScalar(1.2);horse.updateMatrixWorld(true);{const S=rig.sk.m,hoof=s=>{const p=mPt(S[BI['hoofH'+s]],[LB.h.x0,0,(s==='L'?-1:1)*Z0*WK]);return new THREE.Vector3(...p).applyMatrix4(horse.matrixWorld)},a=hoof('L'),b=hoof('R');horse.position.x+=165.4-(a.x+b.x)/2;horse.position.z+=-96-(a.z+b.z)/2;horse.position.y+=1.98-Math.min(a.y,b.y)}
 const bronze=new THREE.MeshStandardMaterial({color:0x6a5434,roughness:.36,metalness:.8,envMapIntensity:1.2});const bz=bronze.clone();bz.skinning=true;horse.traverse(o=>{if(o.isMesh)o.material=o.isSkinnedMesh?bz:bronze});rig.meshes.forEach(m=>{if(m.material.alphaTest)m.material.alphaTest=0});use(PC)}


/* ---------- audio ---------- */
let AC=null,master=null,noiseBuf=null,windG=null,muted=false;
function audioInit(){if(AC)return;try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  master=AC.createGain();master.gain.value=.9;master.connect(AC.destination);
  noiseBuf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const w=AC.createBufferSource();w.buffer=noiseBuf;w.loop=true;const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=480;bp.Q.value=.5;windG=AC.createGain();windG.gain.value=0;w.connect(bp);bp.connect(windG);windG.connect(master);w.start();
  const w2=AC.createBufferSource();w2.buffer=noiseBuf;w2.loop=true;const lp=AC.createBiquadFilter();lp.type='bandpass';lp.frequency.value=900;lp.Q.value=.4;waterG=AC.createGain();waterG.gain.value=0;w2.connect(lp);lp.connect(waterG);waterG.connect(master);w2.start(0,.7);
  setTimeout(bird,3000)}
function burst(freq,q,type,vol,att,dec,when){if(!AC)return;const t=AC.currentTime+(when||0),s=AC.createBufferSource();s.buffer=noiseBuf;const f=AC.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
  const g=AC.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+att);g.gain.exponentialRampToValueAtTime(0.0001,t+att+dec);s.connect(f);f.connect(g);g.connect(master);s.start(t,Math.random()*1.5,att+dec+.05)}
function thump(f0,vol,dec){if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f0*.5,t+dec);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dec);o.connect(g);g.connect(master);o.start(t);o.stop(t+dec+.02)}
function hoofSound(vol,sf){if(sf===0){burst(420,.7,'lowpass',vol*.5,.004,.09);thump(70,vol*.45,.07)}
  else if(sf===2){burst(2400,2.2,'bandpass',vol*1.3,.001,.035);burst(900,1.5,'bandpass',vol*.7,.001,.05);thump(150,vol*.35,.04)}
  else if(sf===3){burst(1600,.7,'bandpass',vol*.6,.003,.08);thump(90,vol*.5,.07)}
  else if(sf===4){burst(1800,.5,'highpass',vol*.7,.01,.22);thump(80,vol*.3,.08)}
  else{burst(650,.8,'lowpass',vol*.55,.003,.06);thump(95,vol*.7,.08)}}
let waterG=null;
function bell(vol){if(!AC||vol<.004)return;const t=AC.currentTime;[640,1010,1530].forEach((f,i)=>{const o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.value=f*(1+Math.random()*.01);g.gain.setValueAtTime(vol/(i+1),t);g.gain.exponentialRampToValueAtTime(0.0001,t+.5);o.connect(g);g.connect(master);o.start(t);o.stop(t+.55)})}
function clang(){if(!AC)return;for(let i=0;i<4;i++){const t=AC.currentTime+i*.42;[1180,2650,4100].forEach((f,k)=>{const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f*(1+Math.random()*.02);g.gain.setValueAtTime(.07/(k+1),t);g.gain.exponentialRampToValueAtTime(.0001,t+.6);o.connect(g);g.connect(master);o.start(t);o.stop(t+.65)})}}
function snort(vol,len){burst(1100,.9,'bandpass',vol,.04,len||.22)}
function bird(){if(AC&&!muted&&running){const t=AC.currentTime,n=2+Math.floor(Math.random()*4),f=2600+Math.random()*1800;for(let i=0;i<n;i++){const o=AC.createOscillator(),g=AC.createGain(),s=t+i*.13;o.frequency.setValueAtTime(f,s);o.frequency.linearRampToValueAtTime(f*(1.1+Math.random()*.3),s+.07);g.gain.setValueAtTime(0.0001,s);g.gain.linearRampToValueAtTime(.025,s+.02);g.gain.exponentialRampToValueAtTime(0.0001,s+.1);o.connect(g);g.connect(master);o.start(s);o.stop(s+.12)}}
  setTimeout(bird,3500+Math.random()*8000)}

/* ---------- messages ---------- */
let sayT=0,sayP=0;const coach=$('coach');
function say(t,dur,pri){pri=pri||1;if(sayT>0&&pri<sayP)return;coach.textContent=t;coach.classList.add('on');sayT=dur||3.5;sayP=pri}

/* ---------- dust ---------- */
flushCrowd();paintMasks();
/* ---------- grass: every blade placed, bent and lit on the graphics card ---------- */
const GRASS_V=`
attribute vec4 aOff;uniform sampler2D tMask,tMacro,tDet;uniform vec2 uFocus;uniform vec4 uHorse;uniform float uWind,uTile,uIn,uOut,uWid,uHgt;varying vec3 vCol;varying float vTip,vTr;
`+TERR_GLSL+HAT_GLSL;
const GRASS_BEGIN=`
 vec2 gb=aOff.xy*uTile;gb+=uTile*floor((uFocus-gb)/uTile+.5);vec2 guv=(gb-GR.xy)/GR.zw;vec4 gm=texture2D(tMask,guv);float gd=length(gb-cameraPosition.xz),gk=position.y,gs=position.x;
 float keep=step(aOff.z*.35+uIn*.0,1.)*smoothstep(uOut,uOut*.72,gd+aOff.w*uOut*.12)*smoothstep(uIn-.01,uIn*1.7+.02,gd+aOff.w*uIn*.5)*smoothstep(.04,.14,gm.g);
 vec4 mot=texture2D(tDet,gb*.021+.13),mot2=texture2D(tDet,gb*.0061);float clump=.62+.85*smoothstep(.25,.75,mot.b);
 float GHt=uHgt*(.10+.90*gm.g)*(.55+.75*aOff.z)*clump*mix(1.,1.35,gm.b*step(.6,gm.g))*keep;
 float ga=aOff.w*6.2832*3.,gc=cos(ga),gz=sin(ga);vec2 gdir=vec2(gc,gz),gper=vec2(-gz,gc);gb+=gper*position.z*uWid*7.+gdir*position.z*uWid*3.;float gy=hAt(gb);
 // gusts roll across the field as travelling bands
 float gu=texture2D(tDet,gb*.0085-uWind*vec2(.030,.016)).b,gv=texture2D(tDet,gb*.031-uWind*vec2(.085,.05)).b;float gust=smoothstep(.30,.72,gu)*.75+gv*.45;
 vec2 wd=normalize(vec2(.86,.42));float flut=sin(uWind*(3.2+aOff.z*2.4)+ga+gb.x*.7)*.10;vec2 bend=gper*(.22+.55*aOff.z)*(aOff.w>.5?1.:-1.)+wd*(gust*.95+flut)*(.4+.6*gm.g);
 vec2 hd=gb-uHorse.xy;float hr=length(hd),press=(1.-smoothstep(.25,1.05,hr))*uHorse.w;bend=mix(bend,hd/max(hr,.05)*2.2,press);
 float bl=length(bend),lie=1./sqrt(1.+bl*bl*gk*gk*.55);float gw=uWid*(1.-pow(gk,1.6)*.94)*(.75+.5*aOff.z)*(1.+gd*.010);
 vec3 gp=vec3(gb.x,gy-.012,gb.y)+vec3(gdir.x*gw*gs,GHt*gk*lie*(1.-press*.55),gdir.y*gw*gs)+vec3(bend.x,0.,bend.y)*GHt*gk*gk*.62;if(GHt<.008)gp=vec3(0.,-999.,0.);
 vec3 objectNormal=normalize(vec3(-bend.x*.22+gdir.x*gs*.35,1.,-bend.y*.22+gdir.y*gs*.35));
 vec3 mc=texture2D(tMacro,(gb-GR.xy)/GR.zw).rgb;mc*=mc;float dry=smoothstep(.62,.92,mot2.b*.7+aOff.z*.45);vec3 gcol=mix(mc,mc*vec3(1.55,1.12,.62)+vec3(.018,.012,.0),dry*.55);gcol*=.72+.55*fract(aOff.w*7.31);
 vCol=gcol*mix(.30,2.05,smoothstep(.0,.95,gk))*(1.+gust*.22*gk);vTip=gk;vTr=gk;
`;
const GQ=[];
function grassLayer(n,tile,rin,rout,wid,hgt,blade,cast){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(blade.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(blade.p.map((v,i)=>i%3===1?1:0),3));g.setIndex(blade.i);const o=new Float32Array(n*4);const q=Math.ceil(Math.sqrt(n));for(let i=0;i<n;i++){const k=Math.floor(Math.random()*q*q);o[i*4]=(k%q+Math.random())/q;o[i*4+1]=(Math.floor(k/q)+Math.random())/q;o[i*4+2]=Math.random();o[i*4+3]=Math.random()}
  g.setAttribute('aOff',new THREE.InstancedBufferAttribute(o,4));g.instanceCount=n;const m=new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,fieldU,{uTile:{value:tile},uIn:{value:rin},uOut:{value:rout},uWid:{value:wid},uHgt:{value:hgt}});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+GRASS_V).replace('#include <beginnormal_vertex>',GRASS_BEGIN).replace('#include <begin_vertex>','vec3 transformed=gp;');
    s.fragmentShader=frontLit(s.fragmentShader,'vec3(1.25,1.35,.45)*(.25+.75*vTr)*1.05').replace('#include <common>','#include <common>\nvarying vec3 vCol;varying float vTip,vTr;').replace('#include <color_fragment>','diffuseColor.rgb=vCol;')};
  m.customProgramCacheKey=()=>'grass'+tile;const M=new THREE.Mesh(g,m);M.frustumCulled=false;M.receiveShadow=true;M.layers.set(1);scene.add(M);GQ.push({g,n});return M}
// leaves glow when the sun is behind them: add part of the light that lands on the far side
function frontLit(f,tr){return f.replace(/\( gl_FrontFacing \) \? vLightFront : vLightBack/g,'vLightFront').replace(/\( gl_FrontFacing \) \? vIndirectFront : vIndirectBack/g,'vIndirectFront').replace('vec3 outgoingLight =','{vec3 vd=normalize(vFogW);float bk=pow(max(dot(vd,'+SV+'),0.),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*'+tr+'*bk*vLightFront*getShadowMask()*1.9;}\n vec3 outgoingLight =')}
if(renderer.capabilities.isWebGL2){
  const blade=(k)=>{const p=[],i=[];for(let y=0;y<k;y++){const t=y/k;p.push(-1,t,0,1,t,0)}p.push(0,1,0);for(let y=0;y<k-1;y++){const b=y*2;i.push(b,b+1,b+2,b+1,b+3,b+2)}const b=(k-1)*2;i.push(b,b+1,b+2);return {p,i}},multi=(k,m)=>{const a={p:[],i:[]};for(let j=0;j<m;j++){const b=blade(k),o=a.p.length/3;for(let q=0;q<b.p.length;q+=3)a.p.push(b.p[q],b.p[q+1]*(1-.22*j),j-(m-1)/2);b.i.forEach(v=>a.i.push(v+o))}return a};
  grassLayer(70000,24,0,11.5,.0050,.46,blade(3));grassLayer(60000,64,6.5,31,.0125,.48,multi(2,3));grassLayer(46000,190,22,93,.040,.52,multi(2,3))}
/* wildflowers and seed heads, in drifts */
const FLT=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');const stem=(x,h,col)=>{g.strokeStyle=col;g.lineWidth=5;g.beginPath();g.moveTo(x,512);g.quadraticCurveTo(x+10,h+140,x,h);g.stroke()},leaf=(x,y,a,l)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle='#4c7a26';g.beginPath();g.ellipse(l/2,0,l/2,l*.13,0,0,7);g.fill();g.restore()};
  // daisy, buttercup, red clover, bellflower, grass head, dandelion clock
  stem(85,110,'#5b8a2e');leaf(85,430,-2.5,90);leaf(85,400,-.6,80);for(let i=0;i<20;i++){g.save();g.translate(85,96);g.scale(1,.72);g.rotate(i/20*TAU);g.fillStyle=i%2?'#fbfaf4':'#e6e6e2';g.beginPath();g.ellipse(40,0,28,8,0,0,7);g.fill();g.restore()}g.fillStyle='#f0b51c';g.beginPath();g.ellipse(85,96,18,13,0,0,7);g.fill();
  stem(256,130,'#55852c');leaf(256,420,-2.4,80);leaf(256,380,-.5,95);for(let i=0;i<5;i++){g.save();g.translate(256,112);g.scale(1,.75);g.rotate(i/5*TAU+.3);g.fillStyle=i%2?'#f7d21a':'#ffe23c';g.beginPath();g.ellipse(27,0,25,20,0,0,7);g.fill();g.restore()}g.fillStyle='#c88f0c';g.beginPath();g.arc(256,112,8,0,7);g.fill();
  stem(426,150,'#4f7d2c');for(const a of [-2.7,-1.57,-.45])leaf(426,300,a,75);for(let i=0;i<120;i++){const a=Math.random()*TAU,r=Math.sqrt(Math.random())*36;g.fillStyle=['#b0487f','#c9609a','#8f3566','#dd8cb8'][i%4];g.beginPath();g.ellipse(426+Math.cos(a)*r,128+Math.sin(a)*r*.95,4,10,a+1.57,0,7);g.fill()}
  stem(597,70,'#55802f');for(let i=0;i<6;i++){const y=90+i*48,s=i%2?1:-1;g.fillStyle=i%2?'#6a5bc0':'#5548a8';g.beginPath();g.moveTo(597,y);g.quadraticCurveTo(597+s*10,y+4,597+s*18,y+20);g.lineTo(597+s*46,y+52);g.lineTo(597+s*32,y+44);g.lineTo(597+s*24,y+60);g.lineTo(597+s*12,y+46);g.closePath();g.fill()}
  g.strokeStyle='#a89a58';g.lineWidth=4;g.beginPath();g.moveTo(768,512);g.quadraticCurveTo(772,250,792,60);g.stroke();g.lineCap='round';for(let i=0;i<34;i++){const t=i/33,y=34+t*170,x=794-t*13,s=i%2?1:-1,l=(6+26*Math.sin(Math.PI*Math.pow(t,.8)))*(.7+.5*Math.random());g.strokeStyle=['#b39c5c','#c9b87a','#9c8a50'][i%3];g.lineWidth=1.6;g.beginPath();g.moveTo(x,y+14);g.lineTo(x+s*l,y);g.stroke();for(let k=1;k<4;k++){g.save();g.translate(x+s*l*k/3,y+14-14*k/3);g.rotate(s*.9);g.fillStyle=g.strokeStyle;g.beginPath();g.ellipse(0,-3,2.2,6,0,0,7);g.fill();g.restore()}}
  stem(938,110,'#6a8f3e');leaf(938,470,-2.8,70);leaf(938,470,-.4,70);g.fillStyle='rgba(245,245,240,.55)';g.beginPath();g.arc(938,96,44,0,7);g.fill();for(let i=0;i<70;i++){const a=Math.random()*TAU,r=30+Math.random()*18;g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=1.6;g.beginPath();g.moveTo(938,96);g.lineTo(938+Math.cos(a)*r,96+Math.sin(a)*r);g.stroke()}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t})();
if(renderer.capabilities.isWebGL2){const n=9000,g=new THREE.InstancedBufferGeometry(),p=[],uv=[],ix=[];for(let k=0;k<2;k++){const b=k*4;p.push(-1,0,k,1,0,k,-1,1,k,1,1,k);uv.push(0,0,1,0,0,1,1,1);ix.push(b,b+1,b+2,b+1,b+3,b+2)}g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(p.map((v,i)=>i%3===1?1:0),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
  const o=new Float32Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<4;k++)o[i*4+k]=Math.random();g.setAttribute('aOff',new THREE.InstancedBufferAttribute(o,4));g.instanceCount=n;const m=new THREE.MeshLambertMaterial({map:FLT,side:THREE.DoubleSide,alphaTest:.38});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,fieldU,{uTile:{value:84}});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aOff;uniform sampler2D tMask,tDet;uniform vec2 uFocus;uniform vec4 uHorse;uniform float uWind,uTile;varying float vTr;'+TERR_GLSL+HAT_GLSL).replace('#include <uv_vertex>','vUv=uv;').replace('#include <beginnormal_vertex>',`
 vec2 gb=aOff.xy*uTile;gb+=uTile*floor((uFocus-gb)/uTile+.5);vec4 gm=texture2D(tMask,(gb-GR.xy)/GR.zw);float gd=length(gb-cameraPosition.xz),pt=texture2D(tDet,gb*.0075+.4).b,kind;
 float dr=texture2D(tDet,gb*.0047+.77).b;kind=aOff.w>.72?4.:floor(clamp((dr-.30)*2.6+(aOff.z-.5)*.35,0.,.999)*4.);if(aOff.w>.955)kind=5.;
 float dn=kind>3.5&&kind<4.5?smoothstep(.45,.75,gm.g):smoothstep(.40,.62,pt+gm.g*.18);float on=step(aOff.w*.97,dn)*smoothstep(41.,34.,gd)*step(.20,gm.g);
 float gh=(kind>3.5&&kind<4.5?.52:kind>2.5?.36:.25)*(.45+.65*gm.g)*(.75+.5*aOff.z)*on;float a=aOff.w*40.+position.z*1.5708;vec2 gdir=vec2(cos(a),sin(a));float gy=hAt(gb);float gu=texture2D(tDet,gb*.0085-uWind*vec2(.030,.016)).b;
 vec2 hd=gb-uHorse.xy;float hr=length(hd),press=(1.-smoothstep(.25,1.,hr))*uHorse.w;vec2 bend=vec2(.86,.42)*(smoothstep(.3,.72,gu)*.35+sin(uWind*2.6+aOff.w*50.)*.05)+hd/max(hr,.05)*press*1.6;
 vec3 gp=vec3(gb.x+gdir.x*position.x*gh*.34,gy+position.y*gh*(1.-press*.7),gb.y+gdir.y*position.x*gh*.34)+vec3(bend.x,0.,bend.y)*position.y*position.y*gh;if(gh<.02)gp=vec3(0.,-999.,0.);vTr=position.y;vec3 objectNormal=vec3(0.,1.,0.);`).replace('#include <begin_vertex>','vec3 transformed=gp;vUv=vec2((kind+.04+uv.x*.92)/6.,uv.y);');
    s.fragmentShader=frontLit(s.fragmentShader,'vec3(.8)').replace('#include <common>','#include <common>\nvarying float vTr;')};m.customProgramCacheKey=()=>'flowers';const M=new THREE.Mesh(g,m);M.frustumCulled=false;M.receiveShadow=true;M.layers.set(1);scene.add(M);GQ.push({g,n})}
const grU=fieldU;function grassUpdate(){fieldU.uHorse.value.set(H.x,H.z,0,H.jy>.25?0:1);fieldU.uFocus.value.set(cam.position.x,cam.position.z)}

const rip=[];{const g=new THREE.RingGeometry(.82,1,28);g.rotateX(-Math.PI/2);for(let i=0;i<16;i++){const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));m.visible=false;m.layers.set(1);scene.add(m);rip.push({m,t:1})}}
let ripI=0;function ripple(x,z){const q=rip[ripI=(ripI+1)%rip.length];q.t=0;q.m.position.set(x,WATER+.02,z);q.m.visible=true}
/* ---------- feeding and resting ---------- */
let spotMsg=null,tackI=0;const TACK=[[0xf2efe6,0x2e1c10,'a white saddle cloth and dark havana leather'],[0x1c2a44,0x15100c,'a navy saddle cloth and black leather'],[0x6e1f2a,0x5a3018,'a burgundy cloth and conker-brown leather'],[0x2f5d3a,0x2e1c10,'a hunter-green cloth and havana leather'],[0x18181a,0x0d0b0a,'an all-black outfit'],[0xd9c7a0,0x7a4a22,'a sand cloth and light tan leather']];
function feedSpot(){spotMsg=null;for(const q of SPOTS)if(Math.hypot(H.x-q.x,H.z-q.z)<q.r){spotMsg=q.msg||null;return q.k}const d=p=>Math.hypot(H.x-p[0],H.z-p[1]);if(d(FARM.stall)<3.6&&H.z<20.5)return 'rest';if(d(FARM.hay)<3.8)return 'hay';if(d(FARM.water)<3.6)return 'trough';if(terrainH(H.x,H.z)<WATER+.12)return 'water';return surfaceAt(H.x,H.z)===1?'graze':null}
const FEEDMSG={rest:'You slip off and let him stand in the straw. He rests a hind leg and dozes. Press F to mount again.',hay:'He pulls at the hay. Let him eat: his wind comes back while he does.',trough:'He drinks at the trough in long, slow swallows.',water:'He lowers his head and drinks from the shallows.',graze:'You give him the rein and he drops his head to graze.'};
function cueFeed(){if(H.fallen)return;if(H.feed){H.feed=null;say('You gather the reins and he lifts his head.',2.5);return}
  if(H.gait!==0||Math.abs(H.v)>.1||H.trick||H.jump){say('Halt first, then give him the rein with F.',2.5);return}const k=feedSpot();
  if(k==='shoe'){if(H.shod){say('The farrier lifts each foot and checks the clenches. The shoes are still tight.',3.5);return}H.shod=true;H.trust=Math.min(1,H.trust+.03);clang();say('The farrier pulls the old shoes, trims and rasps each hoof, and nails on four new shoes. He moves off a little sounder and saves his energy on hard ground.',6,2);return}
  if(k==='treat'){H.trust=Math.min(1,H.trust+.05);H.relax=Math.min(1,H.relax+.06);burst(520,1.2,'bandpass',.07,.02,.12);say('You buy a warm pretzel for yourself and a bag of carrots for him. He crunches one and nudges you for more.',4.5,2);return}
  if(k==='vet'){H.energy=Math.max(H.energy,.85);H.relax=Math.min(1,H.relax+.04);say('The vet listens to his heart, checks his teeth and runs a hand down each leg. Sound and healthy. Heart rate '+Math.round(H.hr)+' bpm.',5,2);return}
  if(k==='tack'){tackI=(tackI+1)%TACK.length;const q=TACK[tackI];padM.color.setHex(q[0]);tackM.color.setHex(q[1]);say('The saddler fits him out in '+q[2]+'. Press F again to try another.',4,2);return}
  if(!k){say('Nothing for him here. Try the grass, the edge of the water, or the farm west of the cattle paddock.',4);return}
  H.feed={k,t:0};H.piaffe=false;say(spotMsg||FEEDMSG[k],5,2)}
function feedTick(dt){
  if(H.feed){const k=H.feed.k;H.feed.t+=dt;if(H.gait!==0)H.feed=null;else{H.energy=Math.min(1,H.energy+{rest:.05,hay:.03,trough:.022,water:.022,graze:.012}[k]*dt);H.relax=Math.min(1,H.relax+(k==='rest'?.03:.016)*dt);H.trust=Math.min(1,H.trust+(k==='rest'?.004:.002)*dt);H.hr+=(36-H.hr)*dt*(k==='hay'||k==='graze'?.03:.08);
    H.munch=(H.munch||0)-dt;if(H.munch<=0&&k!=='rest'){const eat=k==='hay'||k==='graze';H.munch=eat?.62:1.1;if(eat)burst(520,1.2,'bandpass',.06,.02,.12);else burst(300,.8,'lowpass',.05,.05,.3)}}}
  const k=H.feed?H.feed.k:'';H.graze+=clamp((k&&k!=='rest'?(k==='hay'||k==='trough'?.62:1):0)-H.graze,-2.5*dt,.7*dt);
  if(!H.feed&&H.gait===0&&Math.abs(H.v)<.05){H.hintT=(H.hintT||0)-dt;if(H.hintT<=0){H.hintT=1;const d=p=>Math.hypot(H.x-p[0],H.z-p[1]),sp=SPOTS.find(q=>d([q.x,q.z])<q.r);if(sp)say(sp.hint,1.6);else if(d(FARM.hay)<3.8||d(FARM.water)<3.6||d(FARM.stall)<3.6&&H.z<20.5)say('Press F to let him '+(d(FARM.stall)<3.6&&H.z<20.5?'rest in the stall':d(FARM.hay)<3.8?'eat hay':'drink')+'.',1.6)}}
  visitTick();
  if(!H.sumSaid&&Math.hypot(H.x-SUMMIT[0],H.z-SUMMIT[1])<10){H.sumSaid=1;H.trust=Math.min(1,H.trust+.05);say('The top of the trail. The valley, both lakes and the town are all below you.',6,3)}}
/* ---------- dust, spray and hoofprints ---------- */
const softT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');for(let i=0;i<60;i++){const a=Math.random()*TAU,r=Math.random()*34,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r,q=12+Math.random()*24,h=g.createRadialGradient(x,y,0,x,y,q);h.addColorStop(0,'rgba(255,255,255,.10)');h.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=h;g.fillRect(0,0,128,128)}return new THREE.CanvasTexture(c)})();
const dust=[];for(let i=0;i<70;i++){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:softT,color:0xffffff,transparent:true,opacity:0,depthWrite:false,rotation:Math.random()*TAU}));m.visible=false;m.layers.set(1);scene.add(m);dust.push({m,t:1,vx:0,vz:0})}
let dustI=0;const DUSTC=[[.62,.52,.36],[.20,.20,.10],[.42,.40,.37],[.52,.46,.36],[.86,.95,.96]];
function puff(x,y,z,sf,amt){const n=sf===4?4:sf===1?1:2;for(let k=0;k<n;k++){const d=dust[dustI=(dustI+1)%dust.length],c=DUSTC[sf]||DUSTC[0];d.w=sf===4;d.m.position.set(x+(Math.random()-.5)*.2,y+.06,z+(Math.random()-.5)*.2);d.t=0;d.s=amt*(.7+Math.random()*.6)*(sf===1?.55:1);d.m.material.color.setRGB(c[0],c[1],c[2]);d.vx=(Math.random()-.5)*(sf===4?1.8:.7);d.vz=(Math.random()-.5)*(sf===4?1.8:.7);d.m.visible=true}
  if(sf===1&&amt>.4)clod(x,y,z)}
// turf and dirt thrown up behind the hooves at speed
const CLN=48,clodM=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.022,0),new THREE.MeshLambertMaterial({color:0x2c2114}),CLN),clods=[];clodM.frustumCulled=false;clodM.layers.set(1);clodM.castShadow=true;scene.add(clodM);for(let i=0;i<CLN;i++)clods.push({t:9,p:[0,-9,0],v:[0,0,0],s:1});let clodI=0;const _cm=new THREE.Matrix4();
function clod(x,y,z){const c=Math.cos(H.th),s=Math.sin(H.th),v=Math.abs(H.v);for(let k=0;k<3;k++){const q=clods[clodI=(clodI+1)%CLN];q.t=0;q.p=[x,y+.03,z];const b=-(.10+Math.random()*.16)*v,l=(Math.random()-.5)*1.4;q.v=[c*b-s*l,1.2+Math.random()*.14*v,s*b+c*l];q.s=.5+Math.random()*1.3}}
function clodTick(dt){for(let i=0;i<CLN;i++){const q=clods[i];if(q.t<1.6){q.t+=dt;q.v[1]-=9.8*dt;for(let k=0;k<3;k++)q.p[k]+=q.v[k]*dt;const g=terrainH(q.p[0],q.p[2]);if(q.p[1]<g){q.p[1]=g;q.v=[0,0,0]}}else q.p[1]=-99;_cm.makeScale(q.s,q.s*.7,q.s);_cm.setPosition(q.p[0],q.p[1],q.p[2]);clodM.setMatrixAt(i,_cm)}clodM.instanceMatrix.needsUpdate=true}
// prints pressed into sand, gravel edges and soft turf
const HPN=260,hpT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.filter='blur(1.5px)';g.strokeStyle='rgba(0,0,0,.95)';g.lineWidth=9;g.beginPath();g.arc(32,30,20,Math.PI*.80,Math.PI*2.20);g.stroke();g.fillStyle='rgba(0,0,0,.42)';g.beginPath();g.arc(32,31,19,0,7);g.fill();return new THREE.CanvasTexture(c)})();
const hpG=new THREE.PlaneGeometry(.17,.17);hpG.rotateX(-Math.PI/2);hpG.rotateY(-Math.PI/2);const hpM=new THREE.InstancedMesh(hpG,new THREE.MeshBasicMaterial({map:hpT,transparent:true,opacity:.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-8}),HPN);hpM.count=0;hpM.frustumCulled=false;hpM.layers.set(1);scene.add(hpM);let hpI=0;const _he=new THREE.Euler(),_hq=new THREE.Quaternion(),_hp=new THREE.Vector3(),_hs=new THREE.Vector3();
function hoofprint(x,z,th,sf){if(sf===2)return;const y=terrainH(x,z),e=.12,k=sf===0?1:sf===3?.85:.75;_he.set(0,-th,0);_hq.setFromEuler(_he);const nx=(terrainH(x-e,z)-terrainH(x+e,z))/(2*e),nz=(terrainH(x,z-e)-terrainH(x,z+e))/(2*e);const q2=new THREE.Quaternion().setFromUnitVectors(_up,_hp.set(nx,1,nz).normalize());_hq.premultiply(q2);_cm.compose(_hp.set(x,y+(sf===0||sf===3?.05:.012),z),_hq,_hs.set(k,1,k));hpM.setMatrixAt(hpI,_cm);hpI=(hpI+1)%HPN;hpM.count=Math.max(hpM.count,hpI||HPN);hpM.instanceMatrix.needsUpdate=true}


/* ---------- aids ---------- */
function listen(){H.listen=.7}
function cueJump(){if(H.jump||H.fallen||H.trick||H.refuse>0)return;if(H.gait<2||H.v<2.8){say('He needs a forward trot or canter to jump from. Ask for more pace first.',3);return}
  const vy=Math.sqrt(2*G*(H.gait===2?.36:.55));H.jump={t:0,T:2*vy/G,vy,f:null,knock:false};listen();say(H.two>.5?'Hup! He jumps off your leg.':'Hup! Fold into two-point (Space) as he takes off.',2)}
function trick(k){if(H.fallen||H.jump||H.trick)return;const need=(t)=>{if(H.trust<t){say('He does not trust you enough for that yet. Ride him quietly, pat him, and try again.',4);return false}if(H.relax<.38){say('He is too tense to listen to that. Settle him first.',3);return false}return true};
  if(k==='piaffe'){if(H.piaffe){H.piaffe=false;say('And halt. Good.',2);return}if(H.gait!==0||Math.abs(H.v)>.1){say('Bring him to a square halt first, then ask for piaffe.',3);return}if(!need(.5))return;H.piaffe=true;say('Piaffe: a cadenced trot on the spot. Press 3 again to finish, or leg on to move off.',4.5);return}
  if(k==='spanish'){if(H.spanish){H.spanish=false;say('Back to an ordinary walk.',2);return}if(H.gait!==1){say('Spanish walk begins from the walk.',3);return}if(!need(.5))return;H.spanish=true;say('Spanish walk: each foreleg lifts and stretches out in front. Press 4 again to finish.',4.5);return}
  if(H.gait!==0||Math.abs(H.v)>.1){say('Bring him to a square halt first.',2.5);return}if(!need(k==='rear'?.5:.45))return;
  H.piaffe=false;H.trick={k,t:0};listen();say(k==='rear'?'Levade: he sits on his hocks and lifts his forehand. Stay forward and still.':'He bows: one foreleg stretched out, the other folded under.',3.5)}
function cueUp(){if(H.fallen||H.jump||H.trick)return;H.piaffe=false;H.feed=null;listen();
  if(H.gait===-1){H.gait=0;H.goal=0;return}
  if(H.bolt){say('He is not listening to your leg right now. Circle him and half-halt.',3);return}
  const base=Math.max(H.goal,H.gait);
  if(base>=4){say('He is already flat out.');return}
  if(H.energy<.1&&base>=2){say('He is blown. Walk him until his heart rate comes down.',4,2);return}
  H.goal=base+1;H.pace=0;H.react=.12+.55*(1-(H.relax+H.trust)/2)}
function cueDown(){if(H.fallen||H.jump||H.trick)return;H.piaffe=false;H.feed=null;listen();
  if(H.bolt){H.relax=Math.min(1,H.relax+.045);say('Half-halt. Keep circling, stay quiet.',2.5);return}
  const base=Math.min(H.goal,H.gait);if(base<=0)return;
  H.goal=base-1;H.pace=0;H.react=.1+.5*(1-(H.relax+H.trust)/2);
  if(H.gait===4&&H.goal<=1){H.relax=Math.max(0,H.relax-.06)}}
function swap(){if(H.gait>=3){H.changeAsk=1.5;listen()}else if(H.gait===2){H.diag^=1;say('Changed posting diagonal: rising with the '+(H.diag?'right':'left')+' fore.',2.5)}}
function pat(){if(H.patCd>0||H.fallen)return;H.patCd=2.2;H.pat=1.1;const q=H.gait<=1?1:.35;H.relax=Math.min(1,H.relax+.1*q);H.trust=Math.min(1,H.trust+.02*q);snort(.05,.35);say(['Good lad.','He likes that.','A pat on the neck, and he softens.'][Math.floor(Math.random()*3)],2)}
function press(a){if(!running)return;
  if(a==='feed')cueFeed();else if(a==='up')cueUp();else if(a==='down')cueDown();else if(a==='swap')swap();else if(a==='pat')pat();
  else if(a==='cam'){camMode=(camMode+1)%3;camYaw=0;camPitch=0;camZoom=1}
  else if(a==='jump')cueJump();else if(a==='rear'||a==='bow'||a==='piaffe'||a==='spanish')trick(a);
  else if(a==='view'){camYaw=0;camPitch=0;camZoom=1}
  else if(a==='dest')nextDest();else if(a==='addh')addHorse();else if(a==='remh')removeHorse();else if(a==='herdm'){herdMode^=1;herdLabel();say(herdMode?'The others are turned out to graze and wander.':'The others fall in behind you.',3)}
  else if(a==='breed'){if(H.jump)return;setBreed(breedI+1)}
  else if(a==='mute'){muted=!muted;if(master)master.gain.value=muted?0:.9;say(muted?'Sound off':'Sound on',1.5)}
  else if(a==='help'){$('keys').hidden=!$('keys').hidden}}
const KM={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyQ:'collect',KeyE:'extend',Space:'two',KeyX:'swap',KeyR:'pat',KeyC:'cam',KeyM:'mute',KeyH:'help',KeyV:'view',KeyB:'breed',KeyF:'feed',KeyP:'dest',KeyN:'addh',Minus:'remh',KeyG:'herdm',KeyJ:'jump',Digit1:'rear',Digit2:'bow',Digit3:'piaffe',Digit4:'spanish'};
addEventListener('keydown',e=>{const a=KM[e.code];if(!a)return;if(running)e.preventDefault();if(!e.repeat&&!key[a]){key[a]=true;press(a)}});
addEventListener('keyup',e=>{const a=KM[e.code];if(a)key[a]=false});
addEventListener('blur',()=>{for(const k in key)key[k]=false});
document.querySelectorAll('.tb').forEach(b=>{const a=b.dataset.k;
  const dn=e=>{e.preventDefault();if(a==='two'){key.two=!key.two;b.classList.toggle('on',key.two);return}key[a]=true;b.classList.add('on');press(a)};
  const upf=e=>{e.preventDefault();if(a==='two')return;key[a]=false;b.classList.remove('on')};
  b.addEventListener('pointerdown',dn);b.addEventListener('pointerup',upf);b.addEventListener('pointercancel',upf);b.addEventListener('pointerleave',upf)});
{const el=renderer.domElement,ptrs=new Map();let pinch0=1,zoom0=1;const span=()=>{const p=[...ptrs.values()];return Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])||1};
 el.addEventListener('pointerdown',e=>{ptrs.set(e.pointerId,[e.clientX,e.clientY]);try{el.setPointerCapture(e.pointerId)}catch(_){ }
   if(ptrs.size===1)camDrag={x:e.clientX,y:e.clientY,yaw:camYaw,pit:camPitch};else if(ptrs.size===2){pinch0=span();zoom0=camZoom;camDrag=null}});
 el.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,[e.clientX,e.clientY]);
   if(ptrs.size===2)camZoom=clamp(zoom0*pinch0/span(),.3,5);else if(camDrag){camYaw=camDrag.yaw+(e.clientX-camDrag.x)*.008;camPitch=clamp(camDrag.pit+(e.clientY-camDrag.y)*.006,-1.3,1.3)}});
 const end=e=>{ptrs.delete(e.pointerId);camDrag=null};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
 el.addEventListener('wheel',e=>{e.preventDefault();camZoom=clamp(camZoom*Math.exp(e.deltaY*.0012),.3,5)},{passive:false})}
function setBreed(i){breedI=(i+BREEDS.length)%BREEDS.length;buildHorse(BREEDS[breedI]);Object.assign(PC,grab());if(running)say(BREEDS[breedI].name+'. '+BREEDS[breedI].note+'.',4.5,2)}

/* ---------- simulation ---------- */
function targetOff(g){const d=GA[g];return d.offL?(H.lead<0?d.offL:d.offR):d.off}
function fall(why){H.fallen=true;running=false;H.v=0;H.gait=0;H.goal=0;H.bolt=false;H.jump=null;H.jy=0;
  $('eyebrow').textContent='Unplanned dismount';$('vTitle').textContent='You came off';$('vText').textContent=why+' He has stopped a few strides away and is looking at you. Nobody is hurt.';$('aids').hidden=true;$('breeds').hidden=true;$('brLab').hidden=true;$('go').textContent='Get back on';$('veil').hidden=false}
function step(dt){
  const steerIn=(key.right?1:0)-(key.left?1:0);
  H.steer+=clamp(steerIn-H.steer,-4.5*dt,4.5*dt);
  H.two+=clamp((key.two?1:0)-H.two,-5*dt,5*dt);
  if(key.collect)H.pace=Math.max(-1,H.pace-.9*dt);if(key.extend)H.pace=Math.min(1,H.pace+.9*dt);
  // conflicting aids
  if(key.up&&key.down){H.conflictT+=dt;H.relax=Math.max(0,H.relax-.22*dt);if(H.conflictT>.4)say('Leg and hand at the same time. He cannot tell what you want, and it winds him up.',3)}else H.conflictT=0;
  // rein-back
  if(key.down&&H.gait===0&&H.v<.05&&!H.bolt){H.sHold+=dt;if(H.sHold>.55){H.gait=-1;H.goal=-1}}else H.sHold=0;
  if(H.gait===-1&&!key.down){H.gait=0;H.goal=0}
  // bolt
  if(H.bolt){H.goal=4;H.react=0;H.relax=Math.min(1,H.relax+(.03+Math.abs(H.steer)*.09)*dt);if(H.relax>.42){H.bolt=false;H.goal=3;say('He is back with you. Bring him down quietly and give him a pat.',4,2)}}
  // tired
  if(H.energy<.04&&H.gait>=3&&!H.bolt){H.goal=Math.min(H.goal,H.gait-1);if(H.tiredSaid<=0){say('He has nothing left and is dropping back by himself. Let him walk.',4,2);H.tiredSaid=8}}
  H.tiredSaid-=dt;
  // transitions
  H.react-=dt;H.stepT-=dt;
  if(H.react<=0&&H.gait>=0&&!H.jump&&H.refuse<=0){
    if(H.goal>H.gait){
      if(H.gait===0){H.gait=1;H.stepT=.6}
      else if(H.stepT<=0&&H.v>=GA[H.gait].vmin*.8){
        if(H.gait===2){H.lead=steerIn<0?-1:steerIn>0?1:H.pref;say((H.lead<0?'Left':'Right')+' lead canter.',2)}
        H.gait++;H.stepT=.9}
    }else if(H.goal<H.gait){
      const lo=H.gait-1;if(lo===0){if(H.v<.12){H.gait=0;H.v=0}}else if(H.v<=GA[lo].vmax+.15)H.gait=lo}
  }
  // speed
  const gh=(a)=>terrainH(H.x+Math.cos(H.th)*a,H.z+Math.sin(H.th)*a);
  const slope=Math.atan2(gh(.8)-gh(-.8),1.6);H.pitch+=(slope-H.pitch)*Math.min(1,6*dt);
  const grade=Math.sin(slope);
  let vt;
  if(H.refuse>0){vt=0;H.refuse-=dt}
  else if(H.gait===-1)vt=-.9;
  else{const tg=Math.min(H.goal,H.gait),d=GA[Math.max(tg,0)];
    if(tg<=0)vt=0;else{const vmax=tg===4?d.vmax*(.62+.38*H.energy):d.vmax;const p=(H.goal===H.gait)?H.pace:0;
      vt=d.v0+(p>0?p*(vmax-d.v0):p*(d.v0-d.vmin));if(H.bolt)vt=vmax;
      vt*=clamp(1-1.4*grade,.6,1.08)*(1+(H.relax<.4?(.4-H.relax)*.35:0));{const dp=WATER-terrainH(H.x,H.z);if(dp>.08)vt=Math.min(vt,Math.max(1.3,3.6-4*dp))}if(H.spanish)vt*=.72;if(H.gait>=3)vt*=1-.2*Math.abs(H.steer)}}
  const acc=H.refuse>0?13:(vt>H.v?BR.acc*(H.gait>=3?3.4:2.4):(H.gait>=3?3.2:2.6));
  if(!H.jump)H.v+=clamp(vt-H.v,-acc*dt,acc*dt);
  // steering
  const d=GA[H.gait],av=Math.abs(H.v);
  // he looks where he is going first, the forehand swings round the quarters, and the line of travel follows the body
  const maxOm=Math.min(d.turn,4.2/Math.max(av,.6)),gi=Math.max(H.gait,0);
  H.look+=(steerIn-H.look)*Math.min(1,9*dt);
  H.om+=((H.jump?0:H.steer*maxOm*(H.gait===-1?-1:1))-H.om)*Math.min(1,[7,6,4.2,2.8,1.9][gi]*dt);
  {const piv=.5*HS,c0=Math.cos(H.th),s0=Math.sin(H.th);H.th+=H.om*dt;if(!H.jump&&H.v>=0){H.x+=(Math.cos(H.th)-c0)*piv;H.z+=(Math.sin(H.th)-s0)*piv}}
  H.vd+=angd(H.th,H.vd)*Math.min(1,[14,12,9,6.5,4.5][gi]*dt);
  // fences
  let phiMul=1;
  if(!H.jump&&H.gait>=2&&H.refuse<=0){
    const fx=Math.cos(H.th),fz=Math.sin(H.th);
    for(const f of fences){const dx=f.x-H.x,dz=f.z-H.z,along=dx*fx+dz*fz;if(along<0||along>14)continue;
      const lat=Math.abs(dx*fz-dz*fx),face=Math.abs(fx*Math.cos(f.ang)+fz*Math.sin(f.ang));if(lat>f.w/2-.25||face<.78)continue;
      const dist=along/face,rise=.3+.6*f.h+f.spread*.08,vy=Math.sqrt(2*G*rise),T=2*vy/G,td=clamp(H.v*T/2,1.5,5.6);
      const L=H.v/SF(d,H.v),rem=(dist-td)/L;
      if(rem>.15&&H.gait>=3){let e=.86-frac(H.phi+rem);e-=Math.round(e);phiMul=1+clamp(e/rem,-.22,.22)}
      if(dist<=td+H.v*dt){
        let p=clamp((.45-H.relax)*1.3,0,.6)+clamp(.4-H.trust,0,.3)+(face<.9?.2:0)+(H.energy<.1?.4:0);if(f.h>BR.maxJump){p=1;say('That fence is bigger than a '+BR.name+' will jump. Try a lower one.',4,3)}
        if(H.gait===2&&f.h>.72)p=1;if(H.v<2.8)p=1;if(f.h>.95&&H.v<4.8)p+=.5;
        if(Math.random()<p){H.refuse=1.1;H.gait=0;H.goal=0;H.trust=Math.max(0,H.trust-.03);H.relax=Math.max(0,H.relax-.08);
          H.secure-=lerp(.6,.3,H.two)*clamp(H.v/6,.5,1.4);snort(.12,.3);
          say(H.v<2.8||H.gait===2&&f.h>.72?'Refusal. He needs more pace for that height: come again in a forward canter.':'Refusal. He lost confidence at the last stride. Settle him, pat him, and ride a straighter approach.',5,2);
          if(H.secure<=0)fall('He stopped dead at the fence and you kept going.')}
        else H.jump={t:0,T,vy,f,knock:Math.random()<(.04+(H.v<4.6?.3:0)+(H.v>9.5?.28:0)+(1-H.two)*.18+(1-H.relax)*.12)&&f.kind!=='log'&&f.kind!=='cross'}
      }
      break}
  }
  if(H.jump){const J=H.jump;J.t+=dt;H.jy=Math.max(0,J.vy*J.t-.5*G*J.t*J.t);
    if(J.knock&&!J.f.down&&J.t>J.T*.5){J.f.down=true;J.f.fallT=0;H.rails++;thump(190,.25,.12);burst(900,1,'bandpass',.2,.002,.1);say('Rail down. Four faults.',3,2)}
    if(J.t>=J.T){H.jy=0;H.jump=null;H.phi=H.lead<0?.5:.5;H.v*=.93;H.hr+=4;hoofSound(.5,1);puff(H.x+Math.cos(H.th)*.6,terrainH(H.x,H.z),H.z+Math.sin(H.th)*.6,1,1.4);
      if(J.f&&!J.knock){H.clear++;H.trust=Math.min(1,H.trust+.025)}
      if(H.two<.5){H.secure-=.34;H.relax=Math.max(0,H.relax-.05);say('You got left behind and landed on his back. Fold into two-point (Space) before take-off.',4.5,2);if(H.secure<=0)fall('You were left behind over the fence and lost your balance on landing.')}
      else if(J.f&&!J.knock)say(['Clear. Lovely.','Clear. He met that right in his stride.','Clear, and he landed cantering.'][Math.floor(Math.random()*3)],2.2)}}
  // spook
  H.spookT-=dt;H.shy*=Math.exp(-5*dt);
  if(H.spookT<=0){H.spookT=30+Math.random()*55;
    if(av>.6&&!H.jump&&!inArena(H.x,H.z)){let best=null,bd=22;for(const t of trees){const dd=Math.hypot(t.x-H.x,t.z-H.z);if(dd<bd){bd=dd;best=t}}
      if(best&&Math.random()<(.3+(1-H.relax)*.6)*BR.hot){const side=((best.x-H.x)*Math.sin(H.th)-(best.z-H.z)*Math.cos(H.th))>0?1:-1; // tree on left -> shy right
        H.shy=side*3.4;H.relax=Math.max(0,H.relax-.3);H.hr+=22;H.secure-=lerp(.4,.22,H.relax);H.v+=H.gait>=1?1.5:0;snort(.22,.3);
        if(H.relax<.22&&H.gait>=2){H.bolt=true;say('Something broke cover and he has bolted. Sit deep, turn him onto a circle and half-halt.',6,3)}
        else say('He shied at something in the trees. Sit still, keep your leg on, tell him he is fine.',4.5,2);
        if(H.secure<=0)fall('He jumped sideways out from under you.')}}}
  // move
  const fx=Math.cos(H.vd),fz=Math.sin(H.vd);
  let nx=H.x+(fx*H.v-fz*H.shy)*dt,nz=H.z+(fz*H.v+fx*H.shy)*dt;
  if(!H.jump){
    const segs=walls.concat(fences.map(f=>f.seg));
    for(const s of segs){const ex=s.bx-s.ax,ez=s.bz-s.az,l2=ex*ex+ez*ez,t=clamp(((nx-s.ax)*ex+(nz-s.az)*ez)/l2,0,1),px=s.ax+ex*t,pz=s.az+ez*t,dx=nx-px,dz=nz-pz,dd=Math.hypot(dx,dz);
      if(dd<.75){const k=(.75-dd)/(dd||1);nx+=dx*k;nz+=dz*k;if(av>1.2){H.v*=Math.pow(.02,dt);if(H.gait>1&&H.refuse<=0){H.goal=Math.min(H.goal,1)}}}}
    for(const t of trees){const dx=nx-t.x,dz=nz-t.z,dd=Math.hypot(dx,dz);if(dd<1.1){const k=(1.1-dd)/(dd||1);nx+=dx*k;nz+=dz*k;H.v*=Math.pow(.05,dt)}}
    const nh=terrainH(nx,nz);if(nh<WATER-.6||tooSteep(nx,nz)){nx=H.x;nz=H.z;H.v*=Math.pow(.01,dt);if(H.gait>1)H.goal=Math.min(H.goal,1);say(nh>=WATER-.6?'Too steep for him here. The trail up the mountain starts across the stone bridge.':'The water is too deep here. He will only wade in the shallows.',2.5)}
  }
  for(const o of herd.concat(locals)){const ex=nx-o.H.x,ez=nz-o.H.z,dd=Math.hypot(ex,ez);if(dd<1.9&&dd>.01){const k=(1.9-dd)/dd;nx+=ex*k;nz+=ez*k}}
  H.x=nx;H.z=nz;
  // physiology
  const g=Math.max(H.gait,0),up=1+7*Math.max(0,grade);
  const drain=[-.012,-.004,.0016,.0042,.0115][g]*(g>=2?up:1)*(g===4?(.7+.5*Math.max(0,H.pace)):1)*(H.two>.5&&g>=3?.85:1)*(g>=2?BR.stam:1)*(H.shod?.88:1);
  H.energy=clamp(H.energy-drain*dt,0,1);
  const hrT=[36,68,112,148,188][g]+(g>=1?18*H.pace:0)+(1-H.relax)*22+Math.max(0,grade)*120+(1-H.energy)*14;
  H.hr+=(hrT-H.hr)*dt/(hrT>H.hr?9:38+30*(1-H.energy));
  const rb=[.014,.011,.005,-.001,-.007][g];H.relax=clamp(H.relax+(rb>0?rb*(BR.calm+.12-H.relax)*2.2:rb*BR.hot)*dt,0,1);
  if(g>=1&&H.relax>.55&&!H.bolt)H.trust=Math.min(1,H.trust+.0012*dt);
  H.secure=Math.min(1,H.secure+.14*dt);
  // counter canter
  if(H.gait>=3&&Math.abs(H.steer)>.6&&Math.sign(H.steer)!==H.lead){H.ccT+=dt;H.relax=Math.max(0,H.relax-.012*dt);if(H.ccT>1.6&&!H.bolt)say('Counter-canter: he is on the '+(H.lead<0?'left':'right')+' lead, turning '+(H.lead<0?'right':'left')+'. Press X for a flying change.',3)}else H.ccT=0;
  // posting diagonal
  if(H.gait===2&&Math.abs(H.steer)>.6){const outside=H.steer<0?1:0;if(H.diag!==outside){H.ccT+=dt;if(H.ccT>2.5)say('You are on the wrong diagonal for this turn. Press X to sit a beat and change.',3)}}
  // stride clock
  const ag=H.piaffe?2:H.gait,f=H.piaffe?.95:SF(d,av),tgt=targetOff(ag);
  for(let i=0;i<4;i++){let e=tgt[i]-H.off[i];e-=Math.round(e);H.off[i]+=clamp(e,-2.6*dt,2.6*dt)}
  H.duty+=clamp(GA[ag].duty-H.duty,-1.2*dt,1.2*dt);
  for(let i=0;i<5;i++)H.w[i]+=clamp((i===(H.piaffe?2:g)?1:0)-H.w[i],-3*dt,3*dt);
  const moving=av>.08||H.piaffe||(H.gait===0&&Math.abs(H.steer)>.15);
  const prev=H.phi;if(moving&&!H.jump)H.phi=frac(H.phi+f*phiMul*dt*(av>.08||H.piaffe?1:Math.abs(H.steer)));
  // flying change in suspension
  if(H.changeAsk>0){H.changeAsk-=dt;if(H.gait>=3&&prev>.85&&H.phi<.2){H.changeAsk=0;if(H.relax<.38&&Math.random()<.55){say('He was too tense and missed the change. Settle the canter first.',3)}else{H.lead=-H.lead;say('Flying change. '+(H.lead<0?'Left':'Right')+' lead.',2.2)}}}
  // breath coupled to stride at canter and gallop
  if(H.gait>=3){if(prev<.55&&H.phi>=.55)snort(.035+.05*(1-H.energy)+(H.gait===4?.03:0),.16)}
  else{H.breath+=dt*(10+(H.hr-36)*.55)/60;if(H.breath>=1){H.breath=0;if(H.hr>95)snort(.02+.04*(1-H.energy),.3)}}
  H.idle=(H.gait===0&&Math.abs(H.steer)<.1&&!H.piaffe&&!H.trick)?H.idle+dt:0;H.rest+=clamp(((H.idle>7&&H.relax>.55&&!H.graze)||(H.feed&&H.feed.k==='rest')?1:0)-H.rest,-3*dt,.6*dt);feedTick(dt);
  if(H.trick){H.trick.t+=dt;if(H.trick.t>3.1){H.trick=null;H.trust=Math.min(1,H.trust+.012);say('Good boy.',1.8)}}
  if(H.spanish&&H.gait!==1)H.spanish=false;if(H.piaffe&&(H.gait!==0||Math.abs(H.steer)>.5))H.piaffe=false;if(H.piaffe)H.energy=Math.max(0,H.energy-.004*dt);
  if(herd.length)H.relax=Math.min(1,H.relax+.004*dt);
  H.patCd-=dt;H.pat=Math.max(0,H.pat-dt);H.listen=Math.max(0,H.listen-dt);
  if(H.relax<.35&&Math.random()<dt*.5)H.toss=.5;H.toss=Math.max(0,H.toss-dt);
}

/* ---------- pose ---------- */
function ik(rx,ry,tx,ty,l1,l2,dir,out){let dx=tx-rx,dy=ty-ry,dd=Math.hypot(dx,dy);const m=l1+l2-.0015;if(dd>m){dx*=m/dd;dy*=m/dd;dd=m}
  const a=Math.acos(clamp((l1*l1+dd*dd-l2*l2)/(2*l1*dd),-1,1)),b=Math.atan2(dy,dx)+dir*a;out.jx=rx+l1*Math.cos(b);out.jy=ry+l1*Math.sin(b);out.fx=rx+dx;out.fy=ry+dy}
function ik3(a,t,l1,l2,pole){let d=vS(t,a),dd=Math.hypot(...d);const m=l1+l2-.002;d=vN(d);if(dd>m){dd=m;t=vA(a,d,m)}const c=clamp((l1*l1+dd*dd-l2*l2)/(2*l1*dd),-1,1),h=l1*Math.sqrt(1-c*c),k=vD(pole,d),n=vN([pole[0]-d[0]*k,pole[1]-d[1]*k,pole[2]-d[2]*k]);return [vA(vA(a,d,l1*c),n,h),t]}
const KF={x:0,y:0,fl:0,k:0},IKO={};
function jumpKey(front,u,x0){let k=1,x,y,fl;
  if(front){const tx=x0+.17,ty=.70,tf=1.45,lx=x0+.30,ly=.34;
    if(u<.12){k=sm(u/.12);x=tx;y=ty;fl=tf}else if(u<.6){x=tx;y=ty;fl=tf}else{const s=sm((u-.6)/.3);x=lerp(tx,lx,s);y=lerp(ty,ly,s);fl=lerp(tf,.05,s);k=u>.93?1-(u-.93)/.07:1}}
  else{const px=x0-.30,py=.27,tx=x0+.06,ty=.66,tf=1.15,lx=x0+.30,ly=.27;
    if(u<.2){k=sm(u/.06);x=px;y=py;fl=0}else if(u<.45){const s=sm((u-.2)/.25);x=lerp(px,tx,s);y=lerp(py,ty,s);fl=tf*s}
    else if(u<.8){x=tx;y=ty;fl=tf}else{const s=sm((u-.8)/.2);x=lerp(tx,lx,s);y=lerp(ty,ly,s);fl=tf*(1-s);k=u>.95?1-(u-.95)/.05:1}}
  KF.x=x;KF.y=y;KF.fl=fl;KF.k=k}
let tSim=0;
const Mb=mI(),Mt=mI(),SEAT=[0,1.655,0],BARn=[.13,1.50],RB={};RA_.bones.forEach((b,i)=>RB[b]=i);const RS=RA_.seg,rl=(a,b)=>Math.hypot(...vS(a,b));
const Rj={hip:RS[RB.thighR][0],knee:RS[RB.thighR][1],ank:RS[RB.shinR][1],ball:RS[RB.footR][1],sho:RS[RB.uarmR][0],elb:RS[RB.uarmR][1],wri:RS[RB.farmR][1],han:RS[RB.handR][1]};
const RLn={th:rl(Rj.hip,Rj.knee),sh:rl(Rj.knee,Rj.ank),ua:rl(Rj.sho,Rj.elb),fa:rl(Rj.elb,Rj.wri),ha:rl(Rj.wri,Rj.han)};
const mir=(p,s)=>[p[0],p[1],p[2]*s];
const mulP=(o,A,p,rx,ry,rz,tx,ty,tz)=>mMul(o,A,mRotAt(Mt,p,rx,ry,rz,tx,ty,tz));
const gp1=new THREE.Vector3(),gp2=new THREE.Vector3(),gInv=new THREE.Matrix4();
function pose(dt){
  const g=rig,S=g.sk.m,av=Math.abs(H.v),gt=Math.max(H.gait,0),d=GA[H.gait],w=H.w,phi=H.phi,amp=Math.max(clamp(av/1.2,0,1),H.piaffe?.75:0),gy=terrainH(H.x,H.z),dty=H.duty;
  // trunk: rise, pitch, roll and the flexing of the back with the stride
  let bob=-.010*Math.cos(2*TAU*phi)*w[1]-.034*Math.cos(2*TAU*(phi-dty/2))*w[2]-.050*Math.cos(TAU*(phi-.42))*w[3]-(.040*Math.cos(TAU*(phi-.32))+.030)*w[4]-.012*(w[2]+w[1]);
  let pit=.010*Math.sin(2*TAU*phi)*w[1]+.070*Math.cos(TAU*(phi-.06))*w[3]+.050*Math.cos(TAU*(phi-.02))*w[4],rol=.022*Math.sin(TAU*(phi+.12))*w[1]+.010*Math.sin(TAU*phi)*w[2]+.014*Math.sin(TAU*phi)*w[3]*H.lead,flex=(.050*Math.cos(TAU*(phi-.05))*w[3]+.13*Math.cos(TAU*(phi-.02))*w[4]-.03*w[4]);
  bob*=amp;pit*=amp;rol*=amp;flex*=amp;
  let jp=0,ju=-1;if(H.jump){const J=H.jump;ju=J.t/J.T;jp=Math.atan2(J.vy-G*J.t,Math.max(H.v,3))*.55;bob*=.2;pit*=.2;flex=.16*Math.sin(Math.PI*ju)-.05}
  let tk=0;const tr=H.trick?H.trick.k:'';if(H.trick){const t=H.trick.t;tk=sm(t/.9)*(1-sm((t-2.2)/.8))}
  const rearA=tr==='rear'?.74*tk:tr==='bow'?-.36*tk:0,glo=x=>-(.64+x)*Math.tan(rearA);let ox=0,oy=.64*Math.sin(rearA);
  if(tr==='rear'){const c=Math.cos(rearA),s=Math.sin(rearA);ox=-.62-(-.62*c-1.28*s);oy=1.28-.2*tk-(-.62*s+1.28*c)}
  horse.position.set(H.x+Math.cos(H.th)*ox*HS,gy+H.jy+oy*HS,H.z+Math.sin(H.th)*ox*HS);
  const lean=Math.atan(H.v*H.om/G)*.75;horse.rotation.set(lean,-H.th,H.pitch+jp+rearA);
  H.bend+=(H.steer*.1*(av>.3||H.gait===0?1:.6)-H.bend)*Math.min(1,5*dt);const bd=H.bend*1.7;
  mRotAt(Mb,[-.05,1.25,0],rol,0,pit,0,bob,0);
  mulP(S[0],Mb,PLO,0,bd*1.1,-flex);mulP(S[1],Mb,PLO,0,bd*.35,-flex*.45);mulP(S[2],Mb,PCH,0,-bd*.8,flex*.35);
  // breathing, wetness, mud
  const rr=(10+(H.hr-36)*.62)/60;g.breath+=dt*rr*TAU;const U=g.coat.userData.u,ex=clamp((H.hr-45)/110,0,1);U.uBody.value.set((.5+.5*Math.sin(g.breath))*lerp(.005,.017,ex),lerp(.0,.009,ex)*(.6+.4*Math.sin(g.breath)),0,0);
  g.wet+=(sm((H.hr-105)/70)-g.wet)*dt*(H.hr>105?.035:.012);const inW=gy<WATER;if(inW)g.mud=Math.max(0,g.mud-dt*.4);else if(running&&av>2)g.mud=Math.min(.75,g.mud+dt*.0022*av*(surfaceAt(H.x,H.z)===2?0:1));U.uWet.value.set(g.wet,g.mud,0,0);
  // ---- limbs ----
  const stride=av/SF(d,av)/HS*(H.v<0?-1:1),Amax=.60;let lift=(GA[1].lift*w[1]+GA[2].lift*w[2]+GA[3].lift*w[3]+GA[4].lift*w[4]+.07*w[0])*(1+.25*Math.max(0,-H.pace));
  lift*=BR.action*Math.max(clamp(av/.5,0,1),H.gait===0?Math.abs(H.steer)*.7:0,H.piaffe?1.2:0);const A=clamp(stride*dty/2,-Amax,Amax),surf=surfaceAt(H.x,H.z),load=.08+.12*w[1]+.26*w[2]+.34*w[3]+.42*w[4];
  for(let i=0;i<4;i++){const front=i%2===1,sd=i<2?-1:1,l=front?LB.f:LB.h,Mx=front?S[2]:S[0],x0=l.x0,Ai=A*(1-.2*H.steer*sd),p=frac(phi-H.off[i]);let gx,gyh=0,psi=0,sink=0,down,F,C;
    if(p<dty||H.gait===0&&lift<.004){const s=H.gait===0&&lift<.004?.5:p/dty;gx=x0+Ai*(1-2*s);sink=load*Math.sin(Math.PI*Math.min(1,s*1.08))*amp;const ro=clamp((s-.80)/.20,0,1);psi=-.72*Math.pow(ro,1.6)*amp;if(s<.08)psi=.10*(1-s/.08)*amp*(front?1:.6);if(psi<0){gx=gx+.07-.07*Math.cos(psi);gyh=-.07*Math.sin(psi)}else gyh=.04*Math.sin(psi);down=true}
    else{const s=(p-dty)/(1-dty),e=s*s*(3-2*s)*.75+.25*s,f=clamp(lift/.11,0,1.35);gx=x0+Ai*(-1+2*e);const h=front?1:.78;gyh=lift*h*Math.pow(Math.sin(Math.PI*Math.pow(s,.82)),1.15)+.046*amp*Math.pow(1-s,3);psi=(-.72*amp*Math.pow(1-s,2.2)-1.35*f*Math.sin(Math.PI*Math.pow(clamp(s*1.12,0,1),.8))*(front?1:.8)+.12*amp*sm((s-.8)/.2));sink=-.30*f*Math.sin(Math.PI*s);down=lift<.015}
    if(H.spanish&&front&&p>=dty){const k=Math.sin(Math.PI*(p-dty)/(1-dty));gyh+=.52*k;gx+=.34*k;psi*=1-.8*k}
    if(i===2&&H.rest>0){gyh+=.045*H.rest;psi=-.62*H.rest;gx+=.05*H.rest}
    const rot=(q,a)=>[q[0]*Math.cos(a)-q[1]*Math.sin(a),q[0]*Math.sin(a)+q[1]*Math.cos(a)];
    let pa=psi*.62+sink,c0=rot(l.lc,psi),Cx=gx+c0[0],Cy=gyh+c0[1],f0=rot(l.lp,pa),fx=Cx+f0[0],fy=Cy+f0[1],ov=false;
    if(tk>0){if(tr==='rear'){if(front){jumpKey(true,.3,l.f[0]);fx=lerp(fx,KF.x,tk);fy=lerp(fy,KF.y-.04,tk);psi=lerp(psi,-KF.fl*1.2+(i===1?.25:0),tk);pa=psi*.6}else{const wx=l.f[0]+.26*tk-ox,wy=l.f[1]-oy,c=Math.cos(rearA),s=Math.sin(rearA);fx=wx*c+wy*s;fy=-wx*s+wy*c;psi=-rearA;pa=-rearA*.55}ov=true}
      else if(front){if(i===1){fx=l.f[0]-.24*tk;fy=l.f[1]+glo(fx)+.02*tk;psi=-1.55*tk;pa=psi*.6}else{fx=l.f[0]+.42*tk;fy=l.f[1]+glo(fx)-.02*tk;psi=-rearA;pa=.12*tk-rearA*.6}ov=true}}
    if(ju>=0){jumpKey(front,ju,l.f[0]);fx=lerp(fx,KF.x+(front?(sd===H.lead?.05:-.03):0),KF.k);fy=lerp(fy,KF.y,KF.k);psi=lerp(psi,-KF.fl*1.25,KF.k);pa=psi*.6;down=false;ov=true}
    const zF=sd*Z0*WK*(1-.12*w[2]*amp-.28*w[3]*amp-.42*w[4]*amp),reach=fx-l.f[0];
    if(front){// shoulder blade swings, elbow follows
      const up=Math.max(0,fy-l.f[1]),E=mPt(Mx,[l.a[0]+reach*.40+up*.10,l.a[1]+up*.22+reach*reach*.20,sd*Z0*WK]),St=mPt(Mx,[l.top[0]-reach*.05,l.top[1],sd*.10*WK]);
      ik(E[0],E[1],fx,fy,l.l1,l.l2,1,IKO);F=[IKO.fx,IKO.fy,zF];const Kn=[IKO.jx,IKO.jy,lerp(E[2],zF,.55)],q=9+(sd>0?5:0),zb=sd*Z0*WK;
      segM(S[q],[l.top[0],l.top[1],sd*.10*WK],[...l.a,zb],St,E);segM(S[q+1],[...l.a,zb],[...l.k,zb],E,Kn);segM(S[q+2],[...l.k,zb],[...l.f,zb],Kn,F)}
    else{const a=reach*.98+Math.max(0,fy-l.f[1])*.85,c=Math.cos(a),s=Math.sin(a),vx=l.a[0]-l.top[0],vy=l.a[1]-l.top[1],zb=sd*Z0*WK,T0=mPt(Mx,[...l.top,sd*.11*WK]),E=mPt(Mx,[l.top[0]+vx*c-vy*s,l.top[1]+vx*s+vy*c,zb*1.04]);
      ik(E[0],E[1],fx,fy,l.l1,l.l2,-1,IKO);F=[IKO.fx,IKO.fy,zF];const Kn=[IKO.jx,IKO.jy,lerp(E[2],zF,.6)],q=19+(sd>0?5:0);
      segM(S[q],[...l.top,sd*.11*WK],[...l.a,zb*1.04],T0,E);segM(S[q+1],[...l.a,zb*1.04],[...l.k,zb],E,Kn);segM(S[q+2],[...l.k,zb],[...l.f,zb],Kn,F)}
    {const q=(front?9:19)+(sd>0?5:0),zb=sd*Z0*WK;if(ov||!down){f0=rot(l.lp,pa);Cx=F[0]-f0[0];Cy=F[1]-f0[1]}C=[Cx,Cy,zF];segM(S[q+3],[...l.f,zb],[...l.c,zb],F,C);const u=rot([0,1],psi);segM(S[q+4],[...l.c,zb],[l.c[0],l.c[1]+1,zb],C,[C[0]+u[0],C[1]+u[1],zF])}
    if(down&&!g.down[i]&&running&&(av>.25||H.piaffe||H.gait===0&&Math.abs(H.steer)>.2)){const vol=clamp(.1+av*.035,.1,.6)*(PL?1:Math.exp(-Math.hypot(H.x-PC.H.x,H.z-PC.H.z)/15)),c=Math.cos(H.th),s2=Math.sin(H.th),hx=H.x+(c*gx-s2*zF)*HS,hz=H.z+(s2*gx+c*zF)*HS;if(vol>.015)hoofSound(vol,surf);if(surf===4)ripple(hx,hz);else hoofprint(hx,hz,H.th,surf,av);if(surf!==1&&surf!==2||H.gait>=3)puff(hx,surf===4?WATER:gy,hz,surf,surf===1?.5:.7+av*.08);if(PL&&H.gait>=3)camKick=Math.min(1,camKick+.10+av*.012)}
    g.down[i]=down;if(PL&&legs[i].hud!==down){legs[i].hud=down;$('h'+i).classList.toggle('down',down)}
  }
  // ---- neck, poll, ears ----
  const tense=1-H.relax,col=Math.max(0,-H.pace),ext=Math.max(0,H.pace);
  let na=.02*w[0]-.10*w[1]+.10*w[2]+.05*w[3]-.27*w[4]+(tense-.25)*.26+col*.18-ext*.10+BR.neckSet*.9-.30*H.rest-1.52*H.graze;if(tk>0)na+=tr==='rear'?-.15*tk:-.80*tk;if(ju>=0)na+=-jp*.8-.22*Math.sin(Math.PI*ju);if(H.toss>0)na+=Math.sin(H.toss*25)*.14;if(H.refuse>0)na+=.25*clamp(H.refuse,0,1);
  if(H.feed&&H.feed.k!=='rest')na+=.025*Math.sin(tSim*8)*H.graze;
  {const k=H.graze>.02?26:70;g.nv+=((na-g.na)*k-g.nv*2*Math.sqrt(k)*.72)*dt;g.na+=g.nv*dt}
  const nod=(.075*Math.sin(2*TAU*phi+1.0)*w[1]-.020*Math.cos(2*TAU*(phi-dty/2))*w[2]-(pit+flex*.35)*1.35*(w[3]+w[4]))*amp-(w[3]+w[4])*.03*amp,nT=g.na+nod;
  const idleLook=H.idle>4&&H.graze<.1&&H.rest<.3?.45*Math.sin(tSim*.21+H.x)*Math.max(0,Math.sin(tSim*.07+H.z)):0;g.yaw=(g.yaw||0)+(-(H.look*.62+H.steer*.10)+idleLook+bd*.0-(g.yaw||0))*Math.min(1,4.5*dt);
  mulP(S[3],S[2],NK[0],0,g.yaw*.34,nT*.48);mulP(S[4],S[3],NK[1],0,g.yaw*.30,nT*.28);mulP(S[5],S[4],NK[2],0,g.yaw*.20,nT*.24);
  const face=-.98-.30*col+.36*w[4]+.10*w[1]+tense*.16-.10*w[2]+(ju>=0?.30:0)-.34*H.graze-.12*H.rest,hz=face-HANG-(pit+flex*.35)-nT;g.hz=(g.hz||0)+(hz-(g.hz||0))*Math.min(1,16*dt);
  mulP(S[6],S[5],NK[3],.05*Math.sin(TAU*phi)*w[1]*amp,g.yaw*.28,g.hz);
  const pin=clamp((.34-H.relax)*5,0,1);for(let s=0;s<2;s++){const sg=s?1:-1,k='e'+s;let e=lerp(-.05,1.05,pin)+.45*H.rest+(av>8?.35:0),ty=sg*(.10+.55*H.rest);if(H.listen>0&&s===1){e=Math.max(e,.45);ty+=1.5}if(pin<.1&&H.listen<=0){const f=Math.sin(tSim*.9+s*2.4+H.x);if(f>.55)ty+=sg*(f-.55)*2.6}
    const q=g[k]||(g[k]=[0,0]);q[0]+=(e-q[0])*Math.min(1,12*dt);q[1]+=(ty-q[1])*Math.min(1,10*dt);mulP(S[7+s],S[6],headPt(-.012,.058,.043*sg*BR.headK),0,-q[1],q[0])}
  body.matrix.fromArray(S[2]);headF.matrix.fromArray(S[6]);
  // eyelids
  g.blink-=dt;if(g.blink<0){g.blink=1.5+Math.random()*6;g.bl=1}g.bl=Math.max(0,g.bl-dt*5.5);const cl=Math.max(Math.sin(Math.PI*g.bl),H.rest*.62,H.graze*.25);for(let s=0;s<2;s++){const L_=g['lid'+s];L_.visible=cl>.03;L_.rotation.set((s?-1:1)*(1.35-cl*1.35)*-1,0,HANG+.15)}
  // hair
  g.hair.userData.u.uTime.value=g.ph0+=dt;g.hair.userData.u.uSway.value.set(clamp(av/11,0,1),clamp(-g.nv*.02,-.05,.05),clamp(-H.om*.05,-.06,.06),0);
  horse.updateMatrixWorld(true);tailTick(g,dt,av,S);
  if(PL)poseRider(dt,{g,S,phi,dty,pit,flex,ju,jp,tk,tr,nT,av});
}
// the tail hangs from a dock and swings as a damped chain
function tailTick(g,dt,av,S){const T=g.tail,n=8,Ln=1.02*BR.tailLen/(n-1)*HS,mw=horse.matrixWorld;const D=mPt(S[0],[-1.0,1.395,0]),D2=mPt(S[0],[-1.0-.30,1.395-.55+BR.tailUp*.95+clamp(av/11,0,1)*.55,0]);gp1.set(...D).applyMatrix4(mw);gp2.set(...D2).applyMatrix4(mw).sub(gp1).normalize();
  if(!T.pt||Math.hypot(T.pt[0][0]-gp1.x,T.pt[0][2]-gp1.z)>4){T.pt=[];for(let i=0;i<n;i++)T.pt.push([gp1.x+gp2.x*Ln*i*.4,gp1.y-Ln*i*.92,gp1.z+gp2.z*Ln*i*.4,gp1.x+gp2.x*Ln*i*.4,gp1.y-Ln*i*.92,gp1.z+gp2.z*Ln*i*.4])}
  const p=T.pt,h=Math.min(dt,.034),c=Math.cos(H.th),s=Math.sin(H.th),tense=1-H.relax;g.sw=(g.sw||0)-dt;if(g.sw<-(3+Math.random()*9))g.sw=.9;const sw=(g.sw>0?Math.sin(g.sw/.9*TAU)*16:0)+(tense>.6?Math.sin(tSim*9)*6*tense:0);
  {const dx=(gp1.x-p[0][0])*.93,dy=(gp1.y-p[0][1])*.6,dz=(gp1.z-p[0][2])*.93;for(let i=1;i<n;i++){const q=p[i];q[0]+=dx;q[1]+=dy;q[2]+=dz;q[3]+=dx;q[4]+=dy;q[5]+=dz}}
  p[0][0]=gp1.x;p[0][1]=gp1.y;p[0][2]=gp1.z;
  for(let i=1;i<n;i++){const q=p[i],dr=.965,vx=(q[0]-q[3])*dr,vy=(q[1]-q[4])*dr,vz=(q[2]-q[5])*dr;q[3]=q[0];q[4]=q[1];q[5]=q[2];const st=i<4?(5-i)*9*(.6+BR.tailUp):0;
    q[0]+=vx+(gp2.x*st-s*sw*i*.25-c*av*.9)*h*h;q[1]+=vy+(-9.8+gp2.y*st+av*.22)*h*h;q[2]+=vz+(gp2.z*st+c*sw*i*.25-s*av*.9)*h*h}
  for(let it=0;it<4;it++)for(let i=1;i<n;i++){const a=p[i-1],b=p[i];let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=Math.hypot(dx,dy,dz)||1e-5,k=(l-Ln)/l;if(i===1){b[0]-=dx*k;b[1]-=dy*k;b[2]-=dz*k}else{a[0]+=dx*k*.4;a[1]+=dy*k*.4;a[2]+=dz*k*.4;b[0]-=dx*k*.6;b[1]-=dy*k*.6;b[2]-=dz*k*.6}
    // stay behind the quarters
    const lx=(b[0]-H.x)*c+(b[2]-H.z)*s,mn=(-.985-.02*i)*HS;if(i>1&&lx>mn&&!H.trick){b[0]-=(lx-mn)*c;b[2]-=(lx-mn)*s}}
  gInv.copy(mw).invert();const L=p.map(q=>{gp2.set(q[0],q[1],q[2]).applyMatrix4(gInv);return [gp2.x,gp2.y,gp2.z]}),P=T.P,N=T.N,Sg=T.S;let o=0;
  for(const q of T.c)for(let k=0;k<Sg;k++){const u=k/(Sg-1),t=(q.st*(1-u)+(q.st+(1-q.st)*q.len)*u)*(n-1),i=Math.min(n-2,Math.floor(t)),f=t-i,a=L[i],b=L[i+1],tt=t/(n-1),sp=.022+.085*Math.sin(Math.min(1,tt*1.25)*Math.PI*.62)*BR.tailFull,w=.020*(1-.45*tt),ws=Math.sin(tSim*1.7+q.ph+tt*3)*.012*tt,x=a[0]+(b[0]-a[0])*f+q.ox*sp*.62,y=a[1]+(b[1]-a[1])*f,z=a[2]+(b[2]-a[2])*f+q.oz*sp+ws,cx=Math.cos(q.wa)*w,cz=Math.sin(q.wa)*w;
    P[o]=x-cx;P[o+1]=y;P[o+2]=z-cz;P[o+3]=x+cx;P[o+4]=y;P[o+5]=z+cz;const nl=Math.hypot(q.ox-.5,.35,q.oz)||1;for(let e=0;e<2;e++){N[o+e*3]=(q.ox-.5)/nl;N[o+e*3+1]=.35/nl;N[o+e*3+2]=q.oz/nl}o+=6}
  T.g.attributes.position.needsUpdate=true;T.g.attributes.normal.needsUpdate=true}
const RT=mI(),RM=[0,1,2].map(mI);
function poseRider(dt,o){const {g,S,phi,dty,pit,flex,ju,jp,tk,tr,nT,av}=o,k=1/HS,M=g.rk.m,Mc=S[1],dm=!!(H.feed&&H.feed.k==='rest');g.rider.visible=!dm;g.reins.m.visible=!dm;g.iron.forEach(q=>q.visible=true);
  leatherM.color.copy(tackM.color).convertSRGBToLinear().multiplyScalar(.7);TACKU.uLeather.value.copy(tackM.color).convertSRGBToLinear();TACKU.uPad.value.copy(padM.color).convertSRGBToLinear();
  g.rider.scale.setScalar(k);const sy=SEAT[1]+(BR.dK-1)*.0;g.rider.position.set(SEAT[0]*(1-k),sy*(1-k),0);
  // trunk motion seen from the rider's own scale
  RT.set(Mc);{const r=mPt(Mc,SEAT);for(let i=0;i<3;i++){const rs=r[i]-Mc[12+i];RT[12+i]=(r[i]-SEAT[i])*HS+SEAT[i]-rs}}
  const toH=p=>[SEAT[0]+(p[0]-SEAT[0])*k,SEAT[1]+(p[1]-SEAT[1])*k,p[2]*k],toR=p=>[SEAT[0]+(p[0]-SEAT[0])*HS,SEAT[1]+(p[1]-SEAT[1])*HS,p[2]*HS];
  let rise=0,ln=.02,tw=H.two;if(H.gait===2&&av>1.5&&tw<.5){const pl=frac(phi-H.off[H.diag?3:1]);rise=.5+.5*Math.cos(TAU*(pl-(1+dty)/2));ln=.13}if(H.gait>=3)ln=.05;if(H.gait===4)ln=.16;ln=lerp(ln,.66+(ju>=0?.22*Math.sin(Math.PI*ju):0),tw);if(ju>=0&&tw<.5)ln=-.22*Math.sin(Math.PI*ju);if(tk>0)ln+=tr==='rear'?.60*tk:-.25*tk;if(H.refuse>0)ln+=.5*clamp(H.refuse,0,1);
  ln+=(pit+flex*.2+H.pitch*.8+jp*.75);ln+=clamp(-(H.v-(g.lv===undefined?H.v:g.lv))/Math.max(dt,.004)*.03,-.12,.12);g.lv=H.v;g.ln=(g.ln||0)+(ln-(g.ln||0))*Math.min(1,14*dt);const L=g.ln;
  // seat absorbs the beat: hips follow late, upper body stays quiet
  g.rs=(g.rs||0)+(rise-(g.rs||0))*Math.min(1,22*dt);const up=lerp(g.rs*.085,.115,tw)+.008*Math.sin(TAU*phi*2)*w01(H.w[1]),fw=lerp(g.rs*.055,-.055,tw),roll=-horse.rotation.x*.35+.03*Math.sin(TAU*(phi+.12))*H.w[1];
  const PB=[-.01,1.70,0];mulP(M[0],RT,PB,roll*.5,0,-L*.42-.10*g.rs,fw,up,0);mulP(M[1],M[0],[-.015,1.90,0],-roll*.5,H.look*-.10,-L*.32+.08*g.rs+.02*Math.sin(TAU*phi*2)*H.w[1]);mulP(M[2],M[1],[-.02,2.06,0],-roll*.3,H.look*-.16,-L*.26);
  const bre=Math.sin(tSim*1.9)*.004;M[2][13]+=bre;g.hy=(g.hy||0)+(-H.look*.62-(g.hy||0))*Math.min(1,6*dt);
  const eye=clamp(L*.80,-.2,.75);mulP(M[3],M[2],RS[3][0],0,g.hy*.4,eye*.45);mulP(M[4],M[3],RS[4][0],roll*.3,g.hy*.6,eye*.55);
  for(let s=0;s<2;s++){const sg=s?1:-1,m=p=>mir(p,sg);
    // arms: hands stay with the horse's mouth
    const Sh=mPt(M[2],m(Rj.sho));let hb=[Rj.han[0]+tw*.17-nT*.10,Rj.han[1]-.03*(1-tw)+tw*.03+nT*.06,Rj.han[2]*sg],Hd=mPt(RT,hb);if(H.feed){Hd=mPt(RT,[Rj.han[0]-.02,Rj.han[1]-.06,.07*sg])}
    if(s===1&&H.pat>0){const q=sm(Math.min(H.pat,1.1-H.pat)*4),t=mPt(S[3],[.66,1.60+Math.sin(tSim*14)*.02,.135]),r=toR(t);Hd=[lerp(Hd[0],r[0],q),lerp(Hd[1],r[1],q),lerp(Hd[2],r[2],q)]}
    const fd=vN([.95,-.16+.1*nT,-.26*sg]),Wr=vA(Hd,fd,-RLn.ha),[El,Wr2]=ik3(Sh,Wr,RLn.ua,RLn.fa,[-.55,-1,.42*sg]),q=5+s*3;
    segM(M[q],m(Rj.sho),m(Rj.elb),Sh,El,[.4,0,1],[.4,0,1]);segM(M[q+1],m(Rj.elb),m(Rj.wri),El,Wr2);segM(M[q+2],m(Rj.wri),m(Rj.han),Wr2,vA(Wr2,fd,RLn.ha));g['hand'+s]=toH(vA(Wr2,fd,RLn.ha*.9));
    // legs: ball of the foot stays in the iron
    const Hp=mPt(M[0],m(Rj.hip)),An=mPt(RT,[Rj.ank[0]-.03*tw+.02*g.rs,Rj.ank[1]-.012*tw,Rj.ank[2]*sg*RW]),[Kn,An2]=ik3(Hp,An,RLn.th,RLn.sh,[1,.12,.40*sg*RW]),b=11+s*3;
    segM(M[b],m(Rj.hip),m(Rj.knee),Hp,Kn,[0,.3,1],[0,.3,1]);segM(M[b+1],m(Rj.knee),m(Rj.ank),Kn,An2);const td=vN([.96,.13+.10*tw,.16*sg]),To=vA(An2,td,.142);segM(M[b+2],m(Rj.ank),m(Rj.ball),An2,To);
    const ir=g.iron[s],ip=toH([To[0]-.012,To[1]-.052,To[2]]),bar=mPt(S[1],[BARn[0],BARn[1],.272*WK*sg]);if(dm){const q=mPt(S[1],[.13,1.12,.31*WK*sg]);ip[0]=q[0];ip[1]=q[1];ip[2]=q[2]}ir.position.set(...ip);ir.scale.setScalar(k);ir.rotation.set(0,sg*-.12,.10);
    const tp=[ip[0],ip[1]+.098*k,ip[2]],dv=vS(bar,tp),ll=Math.hypot(...dv);ir.lt.position.set(0,.098,0).add(gp1.set(...dv).multiplyScalar(.5/k).applyEuler(new THREE.Euler(0,0,0)));ir.lt.scale.y=ll/k;ir.lt.quaternion.setFromUnitVectors(gp2.set(0,1,0),gp1.set(...vN(dv)))}
  // reins: from the bit to the hands with a little weight in them
  {const R_=g.reins,P=R_.P,n=R_.n;for(let s=0;s<2;s++){const sg=s?1:-1,bk=headPt(.510,-.044,.0665*sg),hk=BR.headK,a=mPt(S[6],[HO[0]+(bk[0]-HO[0])*hk,HO[1]+(bk[1]-HO[1])*hk,bk[2]*hk]),b=g['hand'+s],dl=Math.hypot(...vS(a,b)),slack=.018+.05*clamp(1-dl/.95,0,1)+(H.feed?.05:0);
    for(let i=0;i<n;i++){const t=i/(n-1),y=-4*slack*t*(1-t),bow=.035*Math.sin(Math.PI*t)*sg,p=[lerp(a[0],b[0],t),lerp(a[1],b[1],t)+y,lerp(a[2],b[2],t)+bow];for(let c=0;c<2;c++){const o=((s*2+c)*n+i)*6,h=.0068;P[o]=p[0];P[o+1]=p[1]-(c?0:h);P[o+2]=p[2]-(c?h*.35:0);P[o+3]=p[0];P[o+4]=p[1]+(c?0:h);P[o+5]=p[2]+(c?h*.35:0)}}}
    R_.m.geometry.attributes.position.needsUpdate=true}
  const fp=camMode===2;g.fp=(g.fp||0)+((fp?1:0)-(g.fp||0));g.clothM.userData.fp=fp;
  {const e=toH(mPt(M[4],[.095,2.445,0]));g.eye=gp1.set(...e).applyMatrix4(horse.matrixWorld).clone()}
}
const w01=x=>clamp(x,0,1);
function effectsTick(dt){
  for(const f of fences)if(f.down&&f.fallT<1){f.fallT+=dt*2.2;const k=Math.min(1,f.fallT);for(const r of f.top){r.position.y=lerp(f.h-.05,.06,k*k);r.position.x+=dt*.6*(1-k);r.rotation.z=.12*k}}
  for(const q of dust){if(!q.m.visible)continue;q.t+=dt*(q.w?2.2:.85);if(q.t>=1){q.m.visible=false;continue}const s=(.22+q.t*(q.w?.5:1.25))*q.s;q.m.scale.set(s,s,1);q.m.position.x+=q.vx*dt;q.m.position.z+=q.vz*dt;q.m.position.y+=(q.w?1.6*(1-q.t*2.4):.32)*dt;q.m.material.opacity=(q.w?.55:.34)*(1-q.t)*Math.min(1,q.t*8)}}

/* ---------- camera: a rider's eye that moves with the horse, and a chase view with weight ---------- */
const cp=new THREE.Vector3(-36,3.5,4),cl=new THREE.Vector3(-27,1.5,0),tp=new THREE.Vector3(),tl=new THREE.Vector3();let camKick=0,camT=0,camRoll=0,fpY=0,fpP=0,gazeP=0;
function camera(dt,snap){camT+=dt;
  const fx=Math.cos(H.th),fz=Math.sin(H.th),hy=horse.position.y,av=Math.abs(H.v),calm=typeof reduceMotion!=='undefined'&&reduceMotion?0:1;camKick*=Math.exp(-7*dt);
  if(camMode===2){const e=rig.eye||horse.position,k=snap?1:1-Math.exp(-26*dt);tp.copy(e);cam.position.x=tp.x;cam.position.z=tp.z;fpY=snap||Math.abs(fpY-tp.y)>1?tp.y:fpY+(tp.y-fpY)*(calm?k:.3);cam.position.y=fpY;
    const tg=H.pitch*.55-.13-camPitch;gazeP+=(tg-gazeP)*(snap||camDrag?1:Math.min(1,5*dt));const a=H.th+camYaw+H.look*.16,p=clamp(gazeP+camKick*.006*calm,-1.35,1.3),c=Math.cos(p);tl.set(tp.x+Math.cos(a)*c*10,fpY+Math.sin(p)*10,tp.z+Math.sin(a)*c*10);cam.up.set(0,1,0);cam.lookAt(tl);
    const rl=clamp(H.v*H.om/G*.32,-.12,.12)+Math.sin(TAU*H.phi)*.006*H.w[1];camRoll+=(rl-camRoll)*Math.min(1,6*dt);cam.rotateZ(-camRoll*calm);cp.copy(cam.position);cl.copy(tl)}
  else{const a=H.th+(camMode===0?Math.PI+.22:Math.PI/2)+camYaw,e=clamp((camMode===0?.15:.02)+camPitch,-.12,1.5),dist=((camMode===0?5.4:6.2)+av*.13)*camZoom*(.6+.4*HS),ce=Math.cos(e),ty=hy+1.42*HS-H.jy*.4;
    tp.set(H.x+Math.cos(a)*ce*dist,ty+Math.sin(e)*dist,H.z+Math.sin(a)*ce*dist);tp.y=Math.max(terrainH(tp.x,tp.z)+.45,WATER+.35,tp.y);
    const ld=camMode===0&&Math.abs(camYaw)<.6?1.8:.2;tl.set(H.x+fx*ld,ty+.06,H.z+fz*ld);
    const k=snap?1:1-Math.exp(-(camDrag?30:camMode===0?4.2:6)*dt);cp.lerp(tp,k);cl.lerp(tl,snap?1:1-Math.exp(-10*dt));cam.position.copy(cp);
    // hand-held drift, and the ground felt through the lens at speed
    const n=t=>Math.sin(camT*t)+.6*Math.sin(camT*t*2.3+1.7),q=(.006+av*.0011)*calm;cam.position.y+=n(.9)*q+camKick*.010*calm*Math.sin(camT*48);cam.position.x+=n(.7)*q;cam.up.set(0,1,0);cam.lookAt(cl);camRoll+=(clamp(H.v*H.om/G*.10,-.05,.05)-camRoll)*Math.min(1,4*dt);cam.rotateZ(-camRoll*calm)}
  const fov=(camMode===2?74:46)+av*(camMode===2?.7:1.05);if(snap||Math.abs(cam.fov-fov)>.05){cam.fov+=(fov-cam.fov)*(snap?1:Math.min(1,2.6*dt));cam.updateProjectionMatrix()}
  {const st=.6,sx=Math.round((H.x+fx*4)/st)*st,sz=Math.round((H.z+fz*4)/st)*st;sun.target.position.set(sx,hy,sz);sun.position.set(sx+SUN.x*80,hy+SUN.y*80,sz+SUN.z*80)}
}

/* ---------- HUD ---------- */
const hud={};function setT(id,t){if(hud[id]!==t){hud[id]=t;$(id).textContent=t}}
function setBar(id,v,inv){const p=Math.round(clamp(v,0,1)*100);if(hud[id]===p)return;hud[id]=p;const e=$('b'+id);e.style.width=p+'%';e.style.background=p<25?'var(--bad)':p<50?'var(--warn)':'var(--good)';$('v'+id).textContent=p+'%'}
function hudUpdate(){
  const g=H.gait,av=Math.abs(H.v);let n,sub=GA[g].sub;
  if(g<=0)n=GA[g].name;else if(g===4)n=H.bolt?'Bolting':(H.pace<-.35?'Hand gallop':'Gallop');
  else n=(H.pace<-.4?'Collected ':H.pace>.4?'Extended ':(g===1?'Medium ':'Working '))+GA[g].name;
  if(H.feed)n={graze:'Grazing',hay:'Eating hay',trough:'Drinking',water:'Drinking',rest:'Resting'}[H.feed.k];
  if(H.piaffe)n='Piaffe';if(H.spanish&&g===1)n='Spanish walk';if(H.trick)n=H.trick.k==='rear'?'Levade':'Bow';
  if(H.jump)n='In the air';
  if(g>=3)sub+=' · '+(H.lead<0?'left':'right')+' lead';if(g===2)sub+=' · rising on '+(H.diag?'right':'left')+' fore';
  setT('gaitName',n);setT('gaitSub',sub);
  const kmh=(av*3.6).toFixed(1),mm=Math.round(av*60/5)*5,sp=kmh+'|'+mm;
  if(hud.sp!==sp){hud.sp=sp;$('speed').innerHTML=kmh+' <span>km/h</span> · '+mm+' <span>m/min</span>'}
  const hr=Math.round(H.hr);if(hud.hr!==hr){hud.hr=hr;$('hr').firstChild.nodeValue=hr}
  setBar('E',H.energy);setBar('R',H.relax);setBar('T',H.trust);setBar('S',H.secure);
  setT('tally','Fences clear '+H.clear+' · rails '+H.rails);
}

/* ---------- map of the valley, places and the way to the next one ---------- */
const MAP={x0:-480,z0:-520,s:2.5,w:368,h:256},mapC=$('mapC'),mapG=mapC.getContext('2d');let mapBg=null,mapT=0;
{const im=mapG.createImageData(MAP.w,MAP.h);for(let py=0;py<MAP.h;py++)for(let px=0;px<MAP.w;px++){const x=MAP.x0+px*MAP.s,z=MAP.z0+py*MAP.s,h=gridAt(HF,x,z),sf=surfaceAt(x,z);let c;
   if(h<WATER)c=[63,143,163];else if(sf===0)c=[216,196,154];else if(sf===2)c=[150,146,138];else if(sf===3||onTrail(x,z)>.5)c=[196,176,128];
   else if(h>8){const t=clamp((h-8)/600,0,1);c=[Math.round(52+t*70),Math.round(84+t*40),Math.round(48+t*60)]}else c=[122,160,86];
   const o=(py*MAP.w+px)*4;im.data[o]=c[0];im.data[o+1]=c[1];im.data[o+2]=c[2];im.data[o+3]=255}
 mapG.putImageData(im,0,0);mapG.fillStyle='#d8c6aa';mapG.strokeStyle='rgba(60,40,20,.55)';mapG.lineWidth=.6;
 for(const f of FPS){mapG.save();mapG.translate((f.x-MAP.x0)/MAP.s,(f.z-MAP.z0)/MAP.s);mapG.rotate(-f.rot);mapG.fillRect(-f.w/2/MAP.s,-f.d/2/MAP.s,f.w/MAP.s,f.d/MAP.s);mapG.strokeRect(-f.w/2/MAP.s,-f.d/2/MAP.s,f.w/MAP.s,f.d/MAP.s);mapG.restore()}
 mapG.strokeStyle='#6b4a2e';mapG.lineWidth=1;mapG.strokeRect((308-MAP.x0)/MAP.s,(-1-MAP.z0)/MAP.s,44/MAP.s,22/MAP.s);mapBg=mapG.getImageData(0,0,MAP.w,MAP.h)}
function mapTick(dt){mapT-=dt;if(mapT>0)return;mapT=.2;mapG.putImageData(mapBg,0,0);const P=(x,z)=>[(x-MAP.x0)/MAP.s,(z-MAP.z0)/MAP.s];
  PLACES.forEach((q,i)=>{const [x,y]=P(q.x,q.z);mapG.beginPath();mapG.arc(x,y,i===destI?5.5:4,0,7);mapG.fillStyle=q.seen?'#d98a45':'#f2efe6';mapG.fill();mapG.lineWidth=1.5;mapG.strokeStyle='#101a14';mapG.stroke();
    if(i===destI){mapG.beginPath();mapG.arc(x,y,9,0,7);mapG.strokeStyle='#d98a45';mapG.lineWidth=2;mapG.stroke()}});
  for(const c of herd.concat(locals.filter(c=>!c.cart))){const [x,y]=P(c.H.x,c.H.z);mapG.fillStyle='#5a3a22';mapG.fillRect(x-1.5,y-1.5,3,3)}
  {const c=locals.find(c=>c.cart);if(c){const [x,y]=P(c.H.x,c.H.z);mapG.fillStyle='#1d3b2a';mapG.fillRect(x-3,y-2,6,4)}}
  const [hx,hy]=P(H.x,H.z);mapG.save();mapG.translate(hx,hy);mapG.rotate(H.th);mapG.beginPath();mapG.moveTo(9,0);mapG.lineTo(-6,5.5);mapG.lineTo(-3,0);mapG.lineTo(-6,-5.5);mapG.closePath();mapG.fillStyle='#e0564f';mapG.fill();mapG.strokeStyle='#fff';mapG.lineWidth=1.5;mapG.stroke();mapG.restore();
  const D=PLACES[destI],dx=D.x-H.x,dz=D.z-H.z,dist=Math.hypot(dx,dz),a=Math.atan2(dz,dx)-H.th;
  setT('destName',D.name);setT('destDist',dist<15?'here':(dist>=1000?(dist/1000).toFixed(1)+' km':Math.round(dist/10)*10+' m'));$('destArrow').style.transform='rotate('+(a*180/Math.PI).toFixed(0)+'deg)';
  setT('seenN',PLACES.filter(q=>q.seen).length+' of '+PLACES.length+' places visited')}
function visitTick(){for(const q of PLACES)if(!q.seen&&Math.hypot(H.x-q.x,H.z-q.z)<q.r){q.seen=true;H.trust=Math.min(1,H.trust+.01);say(q.name+'. '+q.blurb,6,2);if(PLACES[destI]===q){const n=PLACES.findIndex(p=>!p.seen);if(n>=0)destI=n}}}
function nextDest(){destI=(destI+1)%PLACES.length;say('Heading for '+PLACES[destI].name+'. Follow the arrow on the map.',3);mapT=0}
/* ---------- loop ---------- */
let last=performance.now(),bellT=2;
function frame(now){
  requestAnimationFrame(frame);
  let dt=Math.min(.05,(now-last)/1000);last=now;if(dt<=0)return;
  if(running){tSim+=dt;step(dt);if(sayT>0){sayT-=dt;if(sayT<=0){coach.classList.remove('on');sayP=0}}}
  pose(dt);herdTick(dt,running);effectsTick(dt);clodTick(dt);camera(dt,false);fieldU.uWind.value+=dt;grassUpdate();
  if(waterN){waterN.offset.x+=dt*.011;waterN.offset.y+=dt*.007}for(const q of rip){if(!q.m.visible)continue;q.t+=dt*.8;if(q.t>=1){q.m.visible=false;continue}const sc=.25+q.t*2.3;q.m.scale.set(sc,1,sc);q.m.material.opacity=.5*(1-q.t)}
if(running){hudUpdate();mapTick(dt)}
  if(windG)windG.gain.value=running?clamp(.006+Math.abs(H.v)*.011,0,.2):0;
  if(waterG){const dw=Math.min(Math.abs(H.z-riverZ(H.x)),Math.max(0,H.x+440)+0,Math.max(0,450-H.x),Math.hypot(H.x-FALLB[0],H.z-FALLB[1])*.5);waterG.gain.value=running?.05*Math.exp(-dw/45):0}
  if(running){bellT-=dt;if(bellT<=0){bellT=.5+Math.random()*2.5;bell(.06*Math.exp(-Math.hypot(H.x+170,H.z-37)/70))}}
  for(const q of gliders){q.a+=q.w*dt;q.g.position.set(q.cx+Math.cos(q.a)*q.r,q.y+Math.sin(q.a*.7)*12,q.cz+Math.sin(q.a)*q.r);q.g.rotation.y=-q.a}
  if(!perfDone){perfE+=(dt-perfE)*.05;perfT+=dt;if(perfT>4){perfDone=true;if(perfE>.04){mirrorQ=.3;renderer.setPixelRatio(1);resize()}}}
  for(const q of SPIN)q.o.rotation[q.ax]+=q.s*dt;
  skyU.uTime.value+=dt;if(waterU)waterU.uTime.value=skyU.uTime.value;sceneryTick(dt,skyU.uTime.value);drawFrame();
}
$('go').addEventListener('click',()=>{audioInit();if(AC&&AC.state==='suspended')AC.resume();$('veil').hidden=true;
  if(H.fallen){H.fallen=false;H.secure=1;H.relax=Math.max(H.relax,.5);H.refuse=0;H.shy=0;say('Back in the saddle. Walk on when you are both ready.',4)}
  else say('Squeeze with your leg (W) to walk on. Give him a moment to answer.',6);
  running=true;last=performance.now()});
BREEDS.forEach((b,i)=>{const e=document.createElement('button');e.className='br'+(i?'':' on');e.id='br'+i;e.innerHTML='<b>'+b.name+'</b><span>'+b.note+'</span>';e.addEventListener('click',()=>setBreed(i));$('breeds').appendChild(e)});
$('breedBtn').addEventListener('click',()=>press('breed'));$('destBtn').addEventListener('click',()=>press('dest'));$('addH').addEventListener('click',()=>press('addh'));$('remH').addEventListener('click',()=>press('remh'));$('herdM').addEventListener('click',()=>press('herdm'));
castStatue();pose(0.016);camera(0.016,true);grassUpdate();hudUpdate();
requestAnimationFrame(frame);
window.__sim={dbg:()=>({rig,horse,cam,scene,renderer,PC,THREE}),PLACES,locals,SUMMIT,th:terrainH,trick,cueJump,setBreed,view:(y,p,z)=>{camYaw=y;camPitch=p;camZoom=z},H,key,press,addHorse,herd,setHerd:m=>{herdMode=m},step:(n,dt)=>{for(let i=0;i<n;i++){tSim+=dt;step(dt);pose(dt);herdTick(dt,true)}effectsTick(.016);camera(.016,true);fieldU.uWind.value+=n*dt;grassUpdate();hudUpdate();skyU.uTime.value+=n*dt;if(waterU)waterU.uTime.value=skyU.uTime.value;sceneryTick(n*dt,skyU.uTime.value);drawFrame()},setCam:m=>{camMode=m},draw:()=>drawFrame(),fences};
})();
