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
  if(h<WATER+.25)return [.52,.5,.42];
  if(h<8&&s<.3)return mixc([.30*m,.47*m,.17*m],[.40*m,.5*m,.2*m],(.5+.5*vnoise(x/38+4,z/38))*.6);
  const tl=690+60*vnoise(x/260,z/260),sl=1350+160*vnoise(x/330+7,z/330)-(z>0?220:0),tf=sm((h-tl)/90);
  let c=mixc([.11,.2,.1],[.34,.41,.21],tf);c=mixc(c,[.3,.42,.2],sm((.5-s)/.3)*.7*(1-tf));
  c=mixc(c,[.4+.05*vnoise(x/90,z/90),.39,.37],Math.max(sm((s-.85)/.5),sm((h-tl-180)/220)*.75));
  c=[c[0]*m,c[1]*m,c[2]*m];
  return mixc(c,[.84,.88,.94],sm((h-sl)/70)*(1-sm((s-1.25)/.45)*.8));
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
scene.fog=new THREE.FogExp2(0xb2c6d6,.0001);let mirrorRT=null,waterU=null;const mirrorMat=new THREE.Matrix4();
const cam=new THREE.PerspectiveCamera(60,1,.25,12000);
function resize(){const w=stage.clientWidth||innerWidth,h=stage.clientHeight||innerHeight;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();

function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t}
const L=(o)=>new THREE.MeshLambertMaterial(o);
// sky, clouds, image-based light for coat and water sheen
{const t=canvasTex(8,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#2f6db3');gr.addColorStop(.36,'#7fb0d8');gr.addColorStop(.5,'#c3d6e4');gr.addColorStop(1,'#c3d6e4');g.fillStyle=gr;g.fillRect(0,0,w,h)});
 const sky=new THREE.Mesh(new THREE.SphereGeometry(8500,24,16),new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,fog:false}));
 try{const es=new THREE.Scene(),sk2=sky.clone();sk2.material=sky.material.clone();sk2.material.color.setHex(0x565656);es.add(sk2);const gd=new THREE.Mesh(new THREE.CircleGeometry(8000,16),new THREE.MeshBasicMaterial({color:0x1c2a14,side:THREE.DoubleSide}));gd.rotation.x=-Math.PI/2;gd.position.y=-2;es.add(gd);
   const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,.03,1,10000).texture;pm.dispose()}catch(e){}
}
scene.add(new THREE.HemisphereLight(0xcfe3f5,0x5d6b3c,0.6));
const sun=new THREE.DirectionalLight(0xfff0d2,1.15);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:1,far:170});sun.shadow.bias=-0.0006;scene.add(sun,sun.target);
const SUN=new THREE.Vector3(-0.5,0.72,0.48).normalize();
// sky: graded blue with a sun glow and drifting cumulus, painted on a dome that travels with the camera
const skyU={uSun:{value:SUN},uTime:{value:0},uFog:{value:scene.fog.color}};
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(5000,40,20),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,
 vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform vec3 uSun,uFog;uniform float uTime;varying vec3 vD;
 float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float a=0.,m=.5;for(int i=0;i<6;i++){a+=vn(p)*m;p=p*2.03+vec2(1.7,9.2);m*=.5;}return a;}
 void main(){vec3 d=normalize(vD);float y=d.y,sd=max(dot(d,normalize(uSun)),0.);
  vec3 zen=vec3(.2,.43,.76),col=mix(uFog,zen,pow(clamp(y,0.,1.),.5));
  col+=vec3(1.,.86,.62)*(pow(sd,6.)*.18+pow(sd,90.)*.5);col=mix(col,vec3(1.,.98,.92),smoothstep(.99955,.9998,sd));
  if(y>0.){vec2 p=d.xz/(y+.07)*.9+vec2(uTime*.006,uTime*.0025);float n=fb(p*1.3),c=smoothstep(.5,.78,n),sh=fb(p*1.3+normalize(uSun.xz)*.06);
   vec3 cc=mix(vec3(.62,.66,.72),vec3(1.,.99,.96),clamp(.55+(n-sh)*4.,0.,1.))+vec3(1.,.8,.55)*pow(sd,10.)*.4;col=mix(col,cc,c*smoothstep(0.,.12,y)*.92);}
  col=mix(col,uFog,smoothstep(.06,-.01,y));gl_FragColor=vec4(col,1.);}`}));
skyDome.renderOrder=-10;skyDome.frustumCulled=false;scene.add(skyDome);


// ground
{const geo=new THREE.PlaneGeometry(GW,GD,GX,GZ);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,col=new Float32Array(p.count*3),at=(ix,iz)=>HF[clamp(iz,0,GZ)*(GX+1)+clamp(ix,0,GX)];
 for(let iz=0;iz<=GZ;iz++)for(let ix=0;ix<=GX;ix++){const i=iz*(GX+1)+ix,x=p.getX(i),z=p.getZ(i),h=HF[i];p.setY(i,h);
   const s=Math.hypot(at(ix+1,iz)-at(ix-1,iz),at(ix,iz+1)-at(ix,iz-1))/(2*GDX);
   const n=.5+.5*Math.sin(x*.06+Math.sin(z*.05)*2)*Math.cos(z*.055+x*.02),m=.86+.24*n+.08*rnd(),pn=.5+.5*vnoise(x/38+4,z/38);let c;
   c=groundCol(x,z,h,s,m);
   if(TM[i]>0)c=mixc(c,[.42*m,.34*m,.23*m],sm((TM[i]-.5)/.35)*(Math.hypot(x-SUMMIT[0],z-SUMMIT[1])<16?.45:1));
   col.set(c,i*3)}
 geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
 const tex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#d8d8d0';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){const l=62+rnd()*36;g.fillStyle=`hsl(${70+rnd()*40},${10+rnd()*25}%,${l}%)`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*2,2+rnd()*4)}});
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(340,290);tex.anisotropy=8;
 const m=new THREE.Mesh(geo,L({map:tex,vertexColors:true}));m.receiveShadow=true;scene.add(m);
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
  const dt2=canvasTex(256,256,(q,w,h)=>{q.fillStyle='#d6d6d6';q.fillRect(0,0,w,h);for(let i=0;i<2600;i++){const v=150+Math.random()*105,x=Math.random()*w,y=Math.random()*h,r=1.5+Math.random()*4;q.fillStyle='rgb('+v+','+v+','+v+')';for(const ox of [0,-w,w])for(const oy of [0,-h,h]){q.beginPath();q.arc(x+ox,y+oy,r,0,7);q.fill()}}});
  dt2.wrapS=dt2.wrapT=THREE.RepeatWrapping;dt2.anisotropy=8;scene.add(new THREE.Mesh(g,L({vertexColors:true,map:dt2})));
  // forest on the far slopes along the lakes, so the woods run on past the edge of the near ground
  {const N=9000,im=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,5),L({color:0xffffff}),N),o=new THREE.Object3D(),c=new THREE.Color();let n=0;
   for(let t=0;t<120000&&n<N;t++){const x=(Math.random()-.5)*7000,z=(Math.random()-.5)*4600;if(Math.abs(x)<GW/2-20&&Math.abs(z)<GD/2-20)continue;const fx=(x+FS/2)/FD,fz=(z+FS/2)/FD,ix=Math.floor(fx),iz=Math.floor(fz),h=FH[iz*(FN+1)+ix];
     if(h<6||h>700||Math.random()<sm((h-560)/140))continue;const hh=14+Math.random()*14;o.position.set(x,h+hh*.45,z);o.scale.set(3+Math.random()*2,hh,3+Math.random()*2);o.rotation.y=Math.random()*6;o.updateMatrix();im.setMatrixAt(n,o.matrix);c.setHSL(.33+Math.random()*.06,.32+Math.random()*.14,.1+Math.random()*.06);im.setColorAt(n,c);n++}
   im.count=n;scene.add(im)}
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
#include <encodings_fragment>
#include <fog_fragment>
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
 flatPlane(852,3.4,gm(280,1),4,78);flatPlane(3.4,147,gm(1,48),-75,4.5);flatPlane(3.4,147,gm(1,48),175,4.5);
 const at=canvasTex(64,64,(g,w,h)=>{g.fillStyle='#74767a';g.fillRect(0,0,w,h);for(let i=0;i<500;i++){g.fillStyle=`hsl(220,4%,${38+rnd()*22}%)`;g.fillRect(rnd()*w,rnd()*h,2,2)}});at.wrapS=at.wrapT=THREE.RepeatWrapping;at.repeat.set(200,2);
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
  flatPlane(852,3.4,(()=>{const t=canvasTex(64,64,(g,w,h)=>{g.fillStyle='#b8ab8f';g.fillRect(0,0,w,h);for(let i=0;i<700;i++){g.fillStyle=`hsl(38,${12+rnd()*14}%,${52+rnd()*28}%)`;g.fillRect(rnd()*w,rnd()*h,2,2)}});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(280,1);return L({map:t})})(),4,-192)}
}
// post-and-rail paddock with cattle
const PAD={x0:-215,x1:-125,z0:12,z1:62};
{const wood=L({color:0x8a6b4a});function rail(ax,az,bx,bz){const l=Math.hypot(bx-ax,bz-az),ry=-Math.atan2(bz-az,bx-ax);[.55,1.05].forEach(y=>{const m=new THREE.Mesh(new THREE.BoxGeometry(l,.1,.05),wood);m.position.set((ax+bx)/2,y,(az+bz)/2);m.rotation.y=ry;m.castShadow=true;scene.add(m)});
   for(let d=0;d<=l;d+=3){const p=new THREE.Mesh(new THREE.BoxGeometry(.12,1.25,.12),wood);p.position.set(ax+(bx-ax)*d/l,.62,az+(bz-az)*d/l);p.castShadow=true;scene.add(p)}walls.push({ax,az,bx,bz})}
 rail(PAD.x0,PAD.z0,PAD.x1,PAD.z0);rail(PAD.x1,PAD.z0,PAD.x1,PAD.z1);rail(PAD.x1,PAD.z1,PAD.x0,PAD.z1);rail(PAD.x0,PAD.z1,PAD.x0,PAD.z0);
 // the farm west of the paddock: a fenced yard with an open-fronted stable, a hay rack and a water trough
 {const fx0=-324,fx1=-250,fz0=2,fz1=66;rail(fx0,fz0,fx1,fz0);rail(fx1,fz0,fx1,fz1);rail(fx0,fz1,fx0,fz0);rail(fx0,fz1,-291,fz1);rail(-281,fz1,fx1,fz1);
  flatPlane(3.4,13,L({color:0x7d7258}),-286,72);flatPlane(30,22,L({color:0x6e6248}),-290,36);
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
  function person(x,z,rot,shirt,o){o=o||{};const G=new THREE.Group(),sk=L({color:[0xe0b090,0xc68c6a,0x8d5a3c,0xf0c8a8][Math.floor(rnd()*4)]}),pt=L({color:[0x2a3140,0x4a3b2a,0x3c4a3a,0x1d1d22][Math.floor(rnd()*4)]}),sh=L({color:shirt});
    const add=(geo,m,px,py,pz,rx,rz)=>{const q=new THREE.Mesh(geo,m);q.position.set(px,py,pz);if(rx)q.rotation.x=rx;if(rz)q.rotation.z=rz;q.castShadow=true;G.add(q);return q},seat=!!o.seated,hy=seat?.5:.92;
    [-1,1].forEach(s=>{if(seat){add(new THREE.CylinderGeometry(.075,.07,.46,6),pt,.2,.47,s*.11,0,Math.PI/2);add(new THREE.CylinderGeometry(.065,.055,.48,6),pt,.42,.23,s*.11)}else add(new THREE.CylinderGeometry(.075,.06,.9,6),pt,0,.45,s*.11)});
    add(new THREE.CylinderGeometry(.19,.17,.62,8),sh,0,hy+.3,0);add(new THREE.SphereGeometry(.19,8,6),sh,0,hy+.58,0).scale.set(1,.45,1.2);
    [-1,1].forEach(s=>add(new THREE.CylinderGeometry(.055,.045,.6,6),sh,o.work&&s>0?.22:.05,hy+.32,s*.24,0,o.work&&s>0?-1.1:.08));
    add(new THREE.SphereGeometry(.11,10,8),sk,0,hy+.8,0);add(new THREE.SphereGeometry(.115,10,6,0,TAU,0,Math.PI/2),L({color:o.hair||[0x3a2618,0x15110e,0x8a6a3a,0xb8b0a0][Math.floor(rnd()*4)]}),-.01,hy+.83,0);
    if(o.hat){add(new THREE.CylinderGeometry(.2,.2,.02,10),L({color:o.hat}),0,hy+.9,0);add(new THREE.CylinderGeometry(.12,.12,.12,10),L({color:o.hat}),0,hy+.96,0)}
    G.position.set(x,(o.y!==undefined?o.y:at(x,z)),z);G.rotation.y=rot;(o.parent||scene).add(G);if(!o.parent&&!seat)townPosts.push({x,z});return G}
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
   flatPlane(68,18,L({color:0x8f8268}),324,33.5);flatPlane(3.4,93,L({color:0x8f8268}),300,-22);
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
    flatPlane(3.4,50,L({color:0x8f8268}),-30,-106);place('Mühle',-30,-128,8,'The old mill on the river, its wheel still turning.')}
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
 // leaf mass: a lumpy faceted clump, shaded darker underneath; nine to a crown
 const blobG=new THREE.IcosahedronGeometry(1,1);{const p=blobG.attributes.position,cc=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.2*Math.sin(x*7.1+y*3.3)*Math.cos(z*6.3+x*2.1)+.13*Math.sin(y*11+z*9+x*5);p.setXYZ(i,x*k,y*k*.82,z*k);const sh=.5+.55*sm((y+.9)/1.5);cc[i*3]=sh;cc[i*3+1]=sh;cc[i*3+2]=sh*.92}
   blobG.setAttribute('color',new THREE.BufferAttribute(cc,3));blobG.computeVertexNormals()}
 const NB=9,N=bl.length,barkT=canvasTex(64,128,(g,w,h)=>{g.fillStyle='#6a5a4a';g.fillRect(0,0,w,h);for(let i=0;i<260;i++){g.fillStyle=`rgba(${rnd()<.5?30:150},${rnd()<.5?24:130},${rnd()<.5?18:105},.35)`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*2,6+rnd()*22)}});
 const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.55,1,1,9),L({map:barkT}),N*4),fol=new THREE.InstancedMesh(blobG,new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}),N*NB),yUp=new THREE.Vector3(0,1,0),dir=new THREE.Vector3();
 const limbAt=(k,ax,ay,az,bx2,by2,bz2,r)=>{dir.set(bx2-ax,by2-ay,bz2-az);const l=dir.length();d.position.set((ax+bx2)/2,(ay+by2)/2,(az+bz2)/2);d.quaternion.setFromUnitVectors(yUp,dir.multiplyScalar(1/l));d.scale.set(r,l,r);d.updateMatrix();trunk.setMatrixAt(k,d.matrix)};
 bl.forEach((q,i)=>{const x=q[0],z=q[1],kind=q[2],y=terrainH(x,z)-.2,tall=kind===2,th=(kind===1?4.2:3)+rnd()*1.6,cr=tall?1.9+rnd()*.6:(kind===1?4+rnd():3.2+rnd()*2),chh=tall?9+rnd()*4:cr*(1.25+rnd()*.3),tr=.26+cr*.035,hue=tall?.27:(kind===1?.24:.22+rnd()*.07);
   limbAt(i*4,x,y,z,x+(rnd()-.5)*.5,y+th+chh*.45,z+(rnd()-.5)*.5,tr);
   for(let b=0;b<3;b++){const a=rnd()*TAU,o=cr*(.45+rnd()*.3);limbAt(i*4+1+b,x,y+th*(.75+b*.12),z,x+Math.cos(a)*o,y+th+chh*(.3+rnd()*.3),z+Math.sin(a)*o,tr*.42)}
   for(let k=0;k<NB;k++){const a=k/NB*TAU*1.9+rnd(),lv=k===0?.5:(k%3)/2*.8+.1+rnd()*.12,rad=k===0?0:cr*(tall?.3:.62)*(1-Math.abs(lv-.45)*.9),sz=cr*(tall?.62:.58)*(k===0?1.15:.75+rnd()*.35)*(1-lv*.25);
     d.position.set(x+Math.cos(a)*rad,y+th+chh*lv,z+Math.sin(a)*rad);d.scale.set(sz,sz*(tall?1.5:.95),sz);d.rotation.set(rnd()*.5,rnd()*6,rnd()*.5);d.updateMatrix();fol.setMatrixAt(i*NB+k,d.matrix);
     c.setHSL(hue+rnd()*.035,.38+rnd()*.17,.2+lv*.1+rnd()*.06);fol.setColorAt(i*NB+k,c)}
   trees.push({x,z})});
 trunk.castShadow=fol.castShadow=true;scene.add(trunk,fol);
 // spruce on both valley walls: drooping tiers of boughs round a straight stem
 const tierG=new THREE.BufferGeometry();{const P=[],C=[],n=9;for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+.5)/n*TAU,a2=(i+1)/n*TAU,t0=[Math.cos(a0),0,Math.sin(a0)],t2=[Math.cos(a2),0,Math.sin(a2)],m=[Math.cos(a1)*.58,.2,Math.sin(a1)*.58];
     P.push(0,1,0,...m,...t0, 0,1,0,...t2,...m);for(let k=0;k<2;k++){C.push(.5,.5,.5, .72,.72,.72, 1.15,1.2,1.05)}}
   tierG.setAttribute('position',new THREE.Float32BufferAttribute(P,3));tierG.setAttribute('color',new THREE.Float32BufferAttribute([].concat(...[...Array(n)].map(()=>[.5,.5,.5,.72,.72,.72,1.15,1.2,1.05,.5,.5,.5,1.15,1.2,1.05,.72,.72,.72])),3));tierG.computeVertexNormals()}
 const S=7000,NT=4,st=new THREE.InstancedMesh(new THREE.CylinderGeometry(.1,.3,1,5),L({color:0x4a3a2c}),S),sc=new THREE.InstancedMesh(tierG,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),S*NT);let n=0,guard=0;
 while(n<S&&guard++<60000){const x=(rnd()-.5)*1540,z=(rnd()-.5)*1300,y=terrainH(x,z);if(y<2.5||y>680||rnd()<sm((y-540)/140)||onTrail(x,z)>.03||nearFall(x,z,7)||Math.hypot(x-SUMMIT[0],z-SUMMIT[1])<22)continue;
   const hh=10+rnd()*10,r=1.7+rnd()*1.1+hh*.05;d.rotation.set(0,0,0);d.position.set(x,y+hh*.45,z);d.scale.set(1,hh*.9,1);d.updateMatrix();st.setMatrixAt(n,d.matrix);
   c.setHSL(.34+rnd()*.06,.34+rnd()*.14,.13+rnd()*.06);
   for(let k=0;k<NT;k++){const f=k/(NT-1);d.rotation.set(0,rnd()*6,0);d.position.set(x,y+hh*(.14+.2*k),z);d.scale.set(r*(1-.68*f),hh*(k===NT-1?.3:.34),r*(1-.68*f));d.updateMatrix();sc.setMatrixAt(n*NT+k,d.matrix);sc.setColorAt(n*NT+k,c)}
   if(y<16||(x>-95&&x<305&&z<-186&&z>-535))trees.push({x,z});n++}
 st.count=n;sc.count=n*NT;scene.add(st,sc);
 const T=9000,tuft=new THREE.InstancedMesh(new THREE.ConeGeometry(.16,.42,4),L({color:0xffffff}),T),fl=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.06,0),new THREE.MeshBasicMaterial({color:0xffffff}),T);let j=0,jf=0;
 const fc=[0xf7e25a,0xffffff,0xb48be0,0xf4a3c0];
 for(let k=0;k<T*2;k++){const x=-440+rnd()*890,z=-226+rnd()*446,y=terrainH(x,z);if(y<WATER+.2||y>6||!clearOf(x,z,-3)||inArena(x,z))continue;
   if(k%2&&j<T){d.position.set(x,y+.15,z);d.scale.set(.4+rnd()*.5,.3+rnd()*.7,.4+rnd()*.5);d.rotation.set(0,rnd()*6,0);d.updateMatrix();tuft.setMatrixAt(j,d.matrix);c.setHSL(.2+rnd()*.1,.45,.26+rnd()*.14);tuft.setColorAt(j,c);j++}
   else if(jf<T){d.position.set(x,y+.2+rnd()*.15,z);d.scale.set(1,1,1);d.updateMatrix();fl.setMatrixAt(jf,d.matrix);c.setHex(fc[Math.floor(rnd()*4)]);fl.setColorAt(jf,c);jf++}}
 tuft.count=j;fl.count=jf;fl.layers.set(1);scene.add(fl)}
// paragliders drifting down from the northern ridge
const gliders=[];for(let i=0;i<6;i++){const g=new THREE.Group(),w=new THREE.Mesh(new THREE.TorusGeometry(6,.45,4,12,Math.PI*.7),new THREE.MeshBasicMaterial({color:[0xe8432e,0xf2b632,0x2d7fd3,0xe8432e,0x35b36b,0xf2f2f2][i]}));w.rotation.z=Math.PI*.15;w.scale.set(1,1,3.2);w.position.y=-1;g.add(w);
  const pl=new THREE.Mesh(new THREE.BoxGeometry(.5,1.2,.5),new THREE.MeshBasicMaterial({color:0x222222}));pl.position.y=-1.5;g.add(pl);scene.add(g);gliders.push({g,cx:-300+i*130,cz:-150+rnd()*120,r:60+rnd()*70,y:150+rnd()*170,a:rnd()*6,w:.05+rnd()*.05})}

/* ---------- horse ---------- */
const lin=h=>{const c=new THREE.Color(h).convertSRGBToLinear();return [c.r,c.g,c.b]};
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
//@@rig.js
// cattle in the paddock
{const cm=[0x8c7a64,0x9a8a74,0x7b6a58].map(c=>new THREE.MeshLambertMaterial({color:c})),pale=new THREE.MeshLambertMaterial({color:0xd8cfc0});
 const CB=S6([[-1.05,.05,.05,.04],[-.95,.33,.3,.24],[-.5,.36,.38,.33],[0,.33,.42,.36],[.5,.36,.4,.3],[.85,.33,.3,.2],[.98,.1,.1,.08]]),CN=S6([[-.1,.05],[0,.2,.22,.14],[.6,.14,.15,.1],[.75,.14,.16,.12],[.95,.09,.1,.085],[1,.02]]);
 for(let i=0;i<9;i++){const g=new THREE.Group(),m=cm[i%3],x=PAD.x0+8+rnd()*(PAD.x1-PAD.x0-16),z=PAD.z0+6+rnd()*(PAD.z1-PAD.z0-12),graze=rnd()<.6;
   g.position.set(x,0,z);g.rotation.y=rnd()*TAU;scene.add(g);
   tube(g,resample(CB,18),12,.9,m).update([[-1.05,1.02,0],[.98,1.02,0]],true);
   tube(g,resample(CN,12),10,1,m).update([[.75,1.12,0],graze?[1.35,.2,0]:[1.5,1.25,0]],true);
   const hx=graze?1.33:1.47,hy=graze?.24:1.24;ball(g,.085,pale,hx,hy,0,1,1,1.1);[-1,1].forEach(q=>{ball(g,.05,m,graze?1.12:1.2,graze?.62:1.36,q*.15,.6,.5,1.4)});
   [[.62,.2],[.62,-.2],[-.7,.2],[-.7,-.2]].forEach(q=>seg(limb(g,.075,.05,m),q[0],.8,q[1],q[0],0,q[1]));
   ball(g,.05,steelM,.9,graze?.72:.82,0);solids.push({x,z,r:1})}}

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
  for(const c of locals){const dd=Math.hypot(c.H.x-cam.position.x,c.H.z-cam.position.z);if(dd>230&&!c.cart)continue;use(c);if(sim)aiStep(c,dt);if(dd<260)pose(dt);else{horse.position.set(H.x,terrainH(H.x,H.z),H.z);horse.rotation.set(0,-H.th,0)}if(c.cart)cartTick(c,dt)}use(PC)}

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
function drawFrame(){skyDome.position.copy(cam.position);renderMirror();renderer.render(scene,cam)}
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
function spawnLocal(bn,x,z,th,o){newSkeleton();PL=false;H=mkState(x,z,th);buildHorse(BREEDS[BREEDS.findIndex(b=>b.name===bn)]);const c=grab();Object.assign(c,o||{});use(PC);return c}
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
/* ---------- grass: a patch of real blades that travels with you, swaying in the wind and parting round the horse ---------- */
const GRN=22000,GRT=64,grU={uTime:{value:0},uHorse:{value:new THREE.Vector3()}};let grass=null,grBase=null,grCell=null,grLast=[1e9,1e9];
{const P=[],C=[],Nn=[];for(let b=0;b<4;b++){const a=b*1.7+.4,ca=Math.cos(a),sa=Math.sin(a),ox=(b%2-.5)*.14,oz=(b>1?.5:-.5)*.12,w=.028,ln=.22*(b%2?1:-1),hh=.75+.25*((b*37)%3)/2;
   const v=(s,y,l)=>[ox+ca*s*w+sa*l,y*hh,oz+sa*s*w-ca*l],q=[v(-1,0,0),v(1,0,0),v(-.65,.5,ln*.3),v(.65,.5,ln*.3),v(0,1,ln)],cs=[.45,.45,.8,.8,1.2];
   [[0,1,2],[1,3,2],[2,3,4]].forEach(t=>t.forEach(k=>{P.push(...q[k]);C.push(cs[k]*.9,cs[k],cs[k]*.75);Nn.push(0,1,0)}))}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));
 const m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
 m.onBeforeCompile=sh=>{sh.uniforms.uTime=grU.uTime;sh.uniforms.uHorse=grU.uHorse;sh.vertexShader='uniform float uTime;uniform vec3 uHorse;\n'+sh.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=vec3(position);
#ifdef USE_INSTANCING
 vec3 ip=vec3(instanceMatrix[3].x,instanceMatrix[3].y,instanceMatrix[3].z);float hg=position.y,ph=ip.x*.37+ip.z*.29;
 transformed.x+=(sin(uTime*1.6+ph)*.1+sin(uTime*3.7+ph*2.3)*.04)*hg*hg;transformed.z+=cos(uTime*1.3+ph*1.3)*.07*hg*hg;
 vec2 dh=ip.xz-uHorse.xz;float dd=length(dh),pr=1.-smoothstep(.35,1.4,dd);transformed.xz+=normalize(dh+vec2(.0001))*pr*.55*hg;transformed.y*=(1.-pr*.6)*(1.-smoothstep(24.,31.,dd));
#endif`)};
 grass=new THREE.InstancedMesh(g,m,GRN);grass.frustumCulled=false;grass.receiveShadow=true;grass.layers.set(1);scene.add(grass);grBase=new Float32Array(GRN*4);grCell=new Int16Array(GRN*2).fill(-30000);
 for(let i=0;i<GRN;i++){grBase[i*4]=Math.random()*GRT;grBase[i*4+1]=Math.random()*GRT;grBase[i*4+2]=.3+Math.random()*.4;grBase[i*4+3]=Math.random()}}
const _gm=new THREE.Matrix4(),_gc=new THREE.Color();
function grassUpdate(px,pz,force){if(!force&&Math.hypot(px-grLast[0],pz-grLast[1])<1.5)return;grLast=[px,pz];let ch=false;
  for(let i=0;i<GRN;i++){const ox=grBase[i*4],oz=grBase[i*4+1],cx=Math.floor((px-ox)/GRT+.5),cz=Math.floor((pz-oz)/GRT+.5);if(grCell[i*2]===cx&&grCell[i*2+1]===cz)continue;grCell[i*2]=cx;grCell[i*2+1]=cz;ch=true;
    const x=ox+cx*GRT,z=oz+cz*GRT,y=gridAt(HF,x,z),r=grBase[i*4+3];let s=grBase[i*4+2]*(z>95?1.25:1);
    if(y<WATER+.06||surfaceAt(x,z)!==1||onTrail(x,z)>.35||solids.some(q=>q.b&&Math.hypot(q.x-x,q.z-z)<q.r-2.5))s=0;else if(y>8)s*=.8;
    _gm.makeScale(r<.5?1:-1,s,1);_gm.setPosition(x,y-.02,z);grass.setMatrixAt(i,_gm);_gc.setHSL(.2+r*.09,.42+r*.2,.27+((r*7)%1)*.15);grass.setColorAt(i,_gc)}
  if(ch){grass.instanceMatrix.needsUpdate=true;if(grass.instanceColor)grass.instanceColor.needsUpdate=true}}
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
//@@effects.js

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

//@@pose.js
//@@camera.js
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
  pose(dt);herdTick(dt,running);effectsTick(dt);clodTick(dt);camera(dt,false);grU.uTime.value+=dt;grU.uHorse.value.set(H.x,0,H.z);grassUpdate(H.x,H.z);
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
castStatue();grassUpdate(H.x,H.z,true);pose(0.016);camera(0.016,true);hudUpdate();
requestAnimationFrame(frame);
window.__sim={dbg:()=>({rig,horse,cam,scene,renderer,PC,THREE}),PLACES,locals,SUMMIT,th:terrainH,trick,cueJump,setBreed,view:(y,p,z)=>{camYaw=y;camPitch=p;camZoom=z},H,key,press,addHorse,herd,setHerd:m=>{herdMode=m},step:(n,dt)=>{for(let i=0;i<n;i++){tSim+=dt;step(dt);pose(dt);herdTick(dt,true)}grU.uHorse.value.set(H.x,0,H.z);grassUpdate(H.x,H.z);effectsTick(.016);camera(.016,true);hudUpdate();skyU.uTime.value+=n*dt;if(waterU)waterU.uTime.value=skyU.uTime.value;sceneryTick(n*dt,skyU.uTime.value);drawFrame()},setCam:m=>{camMode=m},fences};
})();
