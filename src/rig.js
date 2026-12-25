/* ---------- horse and rider: sculpted skins over a skeleton ---------- */
const HA_=ASSETS.horse,RA_=ASSETS.rider;
function decodeMesh(m){const s=atob(m.d),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);const n=m.nv,B=u.buffer;let o=0;
  const q=new Uint16Array(B.slice(o,o+=n*6)),oc=new Int8Array(B.slice(o,o+=n*2)),info=new Uint8Array(B.slice(o,o+=n*m.na));let si=null,sw=null;if(m.skin){si=new Uint8Array(B.slice(o,o+=n*4));sw=new Uint8Array(B.slice(o,o+=n*4))}
  const idx=new Uint16Array(B.slice(o,o+=m.nt*6)),pos=new Float32Array(n*3),nor=new Float32Array(n*3);for(let i=0;i<n*3;i++)pos[i]=m.lo[i%3]+q[i]*m.sc[i%3];
  for(let i=0;i<n;i++){let x=oc[i*2]/127,y=oc[i*2+1]/127,z=1-Math.abs(x)-Math.abs(y);if(z<0){const a=(1-Math.abs(y))*(x>=0?1:-1);y=(1-Math.abs(x))*(y>=0?1:-1);x=a}const l=Math.hypot(x,y,z)||1;nor[i*3]=x/l;nor[i*3+1]=y/l;nor[i*3+2]=z/l}
  return {n,pos,nor,info,na:m.na,si,sw,idx}}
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
const vS=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],vN=a=>{const l=Math.hypot(a[0],a[1],a[2])||1e-6;return [a[0]/l,a[1]/l,a[2]/l]},vX=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],vD=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],vA=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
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
const NOISE_GLSL=`
float h31(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.5+n3(p*2.1+3.1)*.28+n3(p*4.3+7.7)*.15+n3(p*9.1)*.07;}
vec2 cell(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),o=vec3(h31(i+g),h31(i+g+31.7),h31(i+g+67.3));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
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
 if(uPat.x>.5&&uPat.x<1.5){vec2 c=cell(R*15.);float d=smoothstep(.05,.45,c.y-c.x);coat=mix(cDark*.9,cLight,mix(.45,d*.75+.2,smoothstep(.75,.95,R.y)*(1.-inH*.8)));coat=mix(coat,cPoint,leg*.75);coat=mix(coat,cMuz,m*.9);coat*=.93+.14*nf;}
 if(uPat.x>1.5){float bl=smoothstep(-.02,-.22,R.x+(nz-.5)*.28)*smoothstep(.98,1.12,R.y+(nz-.5)*.2);vec2 c=cell(R*13.);float sp=smoothstep(.40,.33,c.x+.16*n3(R*5.));vec2 c2=cell(R*24.+5.);sp=max(sp,smoothstep(.30,.24,c2.x)*.9);coat=mix(coat,vec3(.80,.77,.71),bl*(1.-sp));coat=mix(coat,vec3(.80,.77,.71),smoothstep(.62,.70,n3(R*42.))*smoothstep(.25,-.1,R.x)*.35*(1.-bl));}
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
 vec3 V=normalize(vViewPosition),T=normalize(vFlow+normal*(str-.5)*.35),Ld=directionalLights[0].direction,Hh=normalize(Ld+V);float shd=dot(reflectedLight.directDiffuse,vec3(.3333))/max(1e-4,dot(material.diffuseColor*directionalLights[0].color,vec3(.3333)));
 float th=dot(T,Hh),k1=pow(sqrt(max(0.,1.-th*th)),90.),k2=pow(sqrt(max(0.,1.-pow(dot(normalize(T+normal*.18),Hh),2.))),22.);float nh=pow(max(dot(normal,Hh),0.),6.);float g=(uGloss+uWet.x*.35)*hair;
 reflectedLight.directSpecular+=directionalLights[0].color*shd*g*(k1*vec3(.34,.33,.31)+k2*(material.diffuseColor*1.1+.018)*1.0)*nh;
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
  for(let i=0;i<520;i++){const x0=8+r()*240,x1=x0+(r()-.5)*46,l=.45+.55*Math.pow(r(),.6),v=Math.round(110+r()*145),w=.8+r()*2.2,gr=g.createLinearGradient(0,0,0,512*l);gr.addColorStop(0,`rgba(${v},${v},${v},1)`);gr.addColorStop(.72,`rgba(${v},${v},${v},1)`);gr.addColorStop(1,`rgba(${v},${v},${v},0)`);g.strokeStyle=gr;g.lineWidth=w;g.beginPath();g.moveTo(x0,0);g.bezierCurveTo(x0+(r()-.5)*16,512*l*.33,x1+(r()-.5)*22,512*l*.66,x1,512*l);g.stroke()}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;t.generateMipmaps=true;return t})();
function hairMaterial(skin){const U={uSway:{value:new THREE.Vector4()},uTime:{value:0},uMip:{value:1}};const m=new THREE.MeshStandardMaterial({map:strandT,color:0x130e0b,vertexColors:true,roughness:.6,envMapIntensity:.35,side:THREE.DoubleSide,alphaTest:.32,skinning:skin});m.userData.u=U;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);if(skin)s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aFlex;uniform vec4 uSway;uniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
 {float f=aFlex*aFlex,q=position.x*7.+position.y*4.;float w=sin(uTime*(2.2+uSway.x*7.)+q)*.5+sin(uTime*(3.7+uSway.x*9.)+q*2.3)*.3;transformed.x-=f*(uSway.x*.13+.012*w);transformed.y+=f*(uSway.x*(.10+.045*w)+uSway.y);transformed.z+=f*(uSway.z+w*(.012+.03*uSway.x));}`);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','vec4 tx=texture2D(map,vUv);float cov=tx.a*(1.+clamp(length(fwidth(vUv*vec2(256.,512.)))*.22,0.,1.6));diffuseColor.a*=cov;diffuseColor.rgb*=mix(.45,1.35,tx.r)*mix(.55,1.,smoothstep(0.,.35,vUv.y));').replace('#include <normal_fragment_maps>','normal=normalize(normal*(gl_FrontFacing?1.:1.));')
      .replace('#include <aomap_fragment>',`
 #if NUM_DIR_LIGHTS > 0
 {vec3 V=normalize(vViewPosition),T=normalize((viewMatrix*vec4(-.25,-1.,0.,0.)).xyz+normal*(tx.r-.5)*.5),Hh=normalize(directionalLights[0].direction+V);float th=dot(T,Hh),s1=pow(sqrt(max(0.,1.-th*th)),70.);float shd=dot(reflectedLight.directDiffuse,vec3(.3333))/max(1e-4,dot(material.diffuseColor*directionalLights[0].color,vec3(.3333)));reflectedLight.directSpecular=directionalLights[0].color*shd*s1*(material.diffuseColor*1.5+.05);reflectedLight.directDiffuse*=.85;}
 #endif`)};m.customProgramCacheKey=()=>'hair'+(skin?1:0);return m}
const HWHITE=lin(0xe0d8c8);
function buildHair(B,src,geoPos,hi){const P=[],N=[],U=[],C=[],F=[],SI=[],SW=[],I=[],hc=lin(B.hair),near=(x,y,z,cond)=>{let b=0,bd=9;for(let i=0;i<src.n;i+=1){const dx=src.pos[i*3]-x;if(dx>.05||dx<-.05)continue;const dy=src.pos[i*3+1]-y,dz=src.pos[i*3+2]-z,d=dx*dx+dy*dy+dz*dz;if(d<bd){bd=d;b=i}}return b};
  const f=deformer(B),o=[0,0,0],map=(x,y,z,vi)=>{let X=0,Y=0,Z=0;for(let k=0;k<4;k++){const w=src.sw[vi*4+k]/255;if(w){f([x,y,z],src.si[vi*4+k],o);X+=o[0]*w;Y+=o[1]*w;Z+=o[2]*w}}return [X,Y,Z]};
  const card=(pts,wv,vi,nrm,col,u0,u1,flex)=>{const b=P.length/3,m=pts.length;for(let i=0;i<m;i++){const t=i/(m-1),q=pts[i],w=typeof wv==='function'?wv(t):wv;for(const s of [-1,1]){const a=map(q[0]+w[0]*s,q[1]+w[1]*s,q[2]+w[2]*s,vi);P.push(...a);const n=nrm(t,s);N.push(...n);U.push(s<0?u0:u1,t*.985);C.push(col[0],col[1],col[2]);F.push(t*flex);for(let k=0;k<4;k++){SI.push(src.si[vi*4+k]);SW.push(src.sw[vi*4+k])}}if(i){const c=b+(i-1)*2;I.push(c,c+2,c+1,c+1,c+2,c+3)}}};
  const cr=HA_.crest,L=B.mane,roach=L<.6,at=x=>{let k=0;while(k<cr.length-2&&x>cr[k+1][0])k++;const t=(x-cr[k][0])/(cr[k+1][0]-cr[k][0]);return lerp(cr[k][1],cr[k+1][1],t)};
  const nC=Math.round((hi?64:30)*(roach?.8:1)*Math.min(1.5,.75+L*.4));
  for(let layer=0;layer<(roach?1:2);layer++)for(let i=0;i<nC;i++){const x=.415+(i+Math.random()*.7)/nC*.64,y=at(x),vi=near(x,y-.004,0),len=(roach?.085+L*.10:.155+.105*L)*(.75+.5*Math.random())*(x<.5?.65:1),w=.030+.014*Math.random(),u0=Math.random()*.6,side=1,nx=-.66,ny=.75,j=(Math.random()-.5)*.03,lift=.004+layer*.006,th=.055+(1.075-x)*.11;
    if(roach){card([[x,y-.012,0],[x-.012+j*.2,y+len*.45,.004],[x-.030+j,y+len*.95,.014*(Math.random()-.3)]],[w*.8,w*.7,0],vi,()=>[nx*.6,ny,.3],hc,u0,u0+.35,.25);card([[x,y-.012,.004],[x-.005,y+len*.3,.022],[x-.02+j,y+len*.35,.045]],[w*.7,w*.6,0],vi,()=>[0,.6,.8],hc,u0,u0+.35,.2)}
    else{const zs=side*(.026+lift);card([[x,y-.010,-.012*side],[x+nx*.010,y+.012,.008*side],[x-.012+j*.3,y-.012,zs+.012*side],[x-.030+j*.6,y-.035-len*.30,side*(th*.62+lift+.012)],[x-.048+j,y-.04-len*.66,side*(th*.80+lift+.014)],[x-.062+j*1.4,y-.045-len,side*(th*.86+lift+.014)]],t=>[w*(1-.25*t),w*.55*(1-.25*t),0],vi,t=>[-.1,t<.25?.75:.28,side],hc,u0,u0+.38,1);
      if(layer===0&&i%2===0)card([[x,y-.008,0],[x-.008,y+.010,-.012],[x-.02,y-.02,-.030]],[w,w*.6,0],vi,()=>[0,.7,-.7],hc,u0,u0+.38,.4)}}
  // forelock
  const vh=near(...headPt(.03,.08,0));for(let i=0;i<(roach?5:hi?13:7);i++){const s=(Math.random()-.5)*2,l=(.13+.07*L)*(.7+.5*Math.random()),q=(u,v,w)=>headPt(u,v,w),w=.018+.01*Math.random(),u0=Math.random()*.6;card([q(-.030,.062,s*.012),q(-.012,.100,s*.016),q(.03,.106,s*.022),q(.03+l*.5,.106+Math.random()*.006,s*.034),q(.03+l,.098,s*.042)],[0,0,w],vh,()=>[-HDY,HDX,s*.3],hc,u0,u0+.38,.55)}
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
const eyeM=new THREE.MeshStandardMaterial({color:0x150a05,roughness:.04,metalness:0,envMapIntensity:2.6});
function newSkeleton(){horse=new THREE.Group();horse.rotation.order='YZX';scene.add(horse);body=new THREE.Group();body.matrixAutoUpdate=false;headF=new THREE.Group();headF.matrixAutoUpdate=false;horse.add(body,headF);
  rig={sk:mkSkel(HA_.bones.length),coat:null,hair:null,tail:null,down:[true,true,true,true],nv:0,na:0,nod:0,blink:2+Math.random()*4,bl:0,breath:Math.random()*6,wet:0,mud:0,ph0:0,ks:[0,0,0,0],tk:null,rd:null}}
function buildHorse(B){BR=B;HS=B.s;WK=B.wK;RW=clamp(B.wK*B.s,.85,1.3);horse.scale.setScalar(HS);const g=rig;if(g.meshes)g.meshes.forEach(m=>{m.parent&&m.parent.remove(m);m.geometry.dispose()});g.meshes=[];const src=PL?GEO.hi:GEO.lo;
  if(!g.coat){g.coat=coatMaterial(!PL);g.hair=hairMaterial(true);g.tailM=hairMaterial(false)}paintCoat(g.coat,B);
  const geo=shapeGeo(src,B),skin=skinned(geo,g.coat,g.sk);horse.add(skin);g.meshes.push(skin);
  const hg=buildHair(B,src,geo,PL),hm=skinned(hg,g.hair,g.sk);g.hair.color.setHex(0xffffff);g.tailM.color.setHex(0xffffff);horse.add(hm);g.meshes.push(hm);
  const pt=g.tail&&g.tail.pt;g.tail=buildTail(B,PL);g.tail.pt=pt||null;const tm=new THREE.Mesh(g.tail.g,g.tailM);tm.frustumCulled=false;tm.castShadow=true;horse.add(tm);g.meshes.push(tm);
  while(headF.children.length)headF.remove(headF.children[0]);const k=B.headK;for(const s of [-1,1]){const e=headPt(.176,.030,.0835),X=q=>[HO[0]+(q[0]-HO[0])*k,HO[1]+(q[1]-HO[1])*k,q[2]*k*(B.bone>1.3?1.05:1)*s],c=X(e);const ey=new THREE.Mesh(new THREE.SphereGeometry(.0246*k,20,14),eyeM);ey.position.set(...c);headF.add(ey);
    const lid=new THREE.Mesh(new THREE.SphereGeometry(.0256*k,18,8,0,TAU,0,Math.PI*.5),g.lidM||(g.lidM=new THREE.MeshStandardMaterial({roughness:.8})));lid.position.set(...c);headF.add(lid);g['lid'+(s<0?0:1)]=lid}g.lidM.color.setHex(B.muzzle).convertSRGBToLinear();
  if(PL){if(!g.rk){g.rk=mkSkel(RA_.bones.length);g.tackM=clothMaterial('tack');g.clothM=clothMaterial('rider')}
    const tk=skinned(shapeGeo(GEO.tack,B),g.tackM,g.sk);horse.add(tk);g.meshes.push(tk);g.tk=tk;
    if(!g.rider){const s=GEO.rider,G=new THREE.BufferGeometry(),A=(a,n,z)=>new THREE.BufferAttribute(a,n,z);G.setAttribute('position',A(s.pos,3));G.setAttribute('normal',A(s.nor,3));G.setAttribute('aRest',A(s.pos,3));G.setAttribute('aInfo',A(s.info,3,true));G.setAttribute('skinIndex',A(s.si,4));G.setAttribute('skinWeight',A(s.sw,4,true));G.setIndex(A(s.idx,1));g.rider=skinned(G,g.clothM,g.rk);horse.add(g.rider);
      g.reins=mkReins();horse.add(g.reins.m);g.iron=[0,1].map(()=>{const q=mkIron();horse.add(q);return q})}
    const bb=$('breedBtn');if(bb)bb.textContent=B.name+' ▸';document.querySelectorAll('.br').forEach((e,i)=>e.classList.toggle('on',BREEDS[i]===B));
    for(let q=1;q<=4;q++){const d=GA[q],m=q===4?B.vg:Math.sqrt(HS)*(.9+.1*B.vg);d.vmin=d.b[0]*m;d.v0=d.b[1]*m;d.vmax=d.b[2]*m}}
  if(H)H.relax=B.calm}
const leatherM=new THREE.MeshStandardMaterial({color:0x140b06,roughness:.45,side:THREE.DoubleSide});
function mkReins(){const n=15,P=new Float32Array(n*2*2*2*3),I=[];for(let s=0;s<2;s++)for(let c=0;c<2;c++){const b=(s*2+c)*n*2;for(let i=1;i<n;i++){const k=b+(i-1)*2;I.push(k,k+2,k+1,k+1,k+2,k+3)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(P.length).map((v,i)=>i%3===1?1:0),3));g.setIndex(I);const m=new THREE.Mesh(g,leatherM);m.frustumCulled=false;m.castShadow=true;return {m,P,n}}
function mkIron(){const G=new THREE.Group(),st=new THREE.MeshStandardMaterial({color:0xb9bcc0,roughness:.2,metalness:1});const a=new THREE.Mesh(new THREE.TorusGeometry(.062,.0065,8,20,Math.PI),st);a.rotation.y=Math.PI/2;a.position.y=.035;G.add(a);for(const s of [-1,1]){const l=new THREE.Mesh(new THREE.CylinderGeometry(.0065,.0065,.045,8),st);l.position.set(0,.013,s*.062);G.add(l)}const t=new THREE.Mesh(new THREE.BoxGeometry(.045,.010,.124),st);t.position.y=-.012;G.add(t);G.children.forEach(m=>m.castShadow=true);
  const lt=new THREE.Mesh(new THREE.BoxGeometry(.026,1,.005),leatherM);lt.castShadow=true;G.lt=lt;G.add(lt);return G}
