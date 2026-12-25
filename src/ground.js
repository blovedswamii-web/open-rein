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
