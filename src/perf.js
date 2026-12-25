/* ---------- drawing only what can be seen ---------- */
// The view is tested as a wedge on the ground plane, so one answer serves the main view and the lake reflection.
const VIEW={x:0,z:0,dx:1,dz:0,s:1,c:0,all:false},CULL=[],_vd=new THREE.Vector3();let packAt=null;
function setView(){cam.updateMatrixWorld();cam.getWorldDirection(_vd);const f=Math.tan(cam.fov*Math.PI/360),cp=Math.hypot(_vd.x,_vd.z),sp=Math.abs(_vd.y),w=cp-sp*f,h=Math.atan(f*cam.aspect/Math.max(w,.05))+.12;VIEW.all=w<.25||h>1.5;VIEW.x=cam.position.x;VIEW.z=cam.position.z;VIEW.dx=_vd.x/(cp||1);VIEW.dz=_vd.z/(cp||1);VIEW.s=Math.sin(h);VIEW.c=Math.cos(h)}
function inView(x,z,r){if(VIEW.all)return true;const a=x-VIEW.x,b=z-VIEW.z,f=a*VIEW.dx+b*VIEW.dz,l=Math.abs(b*VIEW.dx-a*VIEW.dz);return f*VIEW.s-l*VIEW.c>-r}
// o: r = reach of one item, min/max = distances it is drawn between, from = first item that `min` applies to
function cullable(m,o){const n=m.count,q={m,n,r:o.r,min:o.min||0,max:o.max||1e9,from:o.from||0,cast:m.castShadow,src:[]};const add=(a,sz)=>{if(a){a.usage=THREE.DynamicDrawUsage;q.src.push({a,sz,d:a.array.slice()})}};add(m.instanceMatrix,16);add(m.instanceColor,3);for(const k in m.geometry.attributes){const a=m.geometry.attributes[k];if(a.isInstancedBufferAttribute)add(a,a.itemSize)}CULL.push(q);return m}
function packItems(q,wide){const M=q.src[0].d;let k=0;for(let i=0;i<q.n;i++){const x=M[i*16+12],z=M[i*16+14],dc=Math.hypot(x-VIEW.x,z-VIEW.z),dh=q.cast?Math.hypot(x-H.x,z-H.z):1e9;
   const seen=dc<q.max&&(i>=q.from||dc>=q.min)&&inView(x,z,q.r+6);if(!seen&&!(dh<48)&&!(wide&&dh<215))continue;for(const s of q.src)for(let j=0,a=i*s.sz,b=k*s.sz;j<s.sz;j++)s.a.array[b+j]=s.d[a+j];k++}
  m_(q,k)}
function m_(q,k){q.m.count=k;q.m.visible=k>0;for(const s of q.src){s.a.updateRange.offset=0;s.a.updateRange.count=Math.max(1,k*s.sz);s.a.needsUpdate=true}}
// grass: blades are sorted into cells of their repeating tile, and whole cells are skipped
function grassCells(l){const K=l.K,a=l.g.attributes.aOff,n=l.n,src=a.array,c=new Int32Array(n),st=new Int32Array(K*K+1);for(let i=0;i<n;i++){c[i]=Math.min(K-1,Math.floor(src[i*4]*K))+K*Math.min(K-1,Math.floor(src[i*4+1]*K));st[c[i]+1]++}for(let i=0;i<K*K;i++)st[i+1]+=st[i];const at=st.slice(),d=new Float32Array(n*4);for(let i=0;i<n;i++)d.set(src.subarray(i*4,i*4+4),4*at[c[i]]++);l.d=d;l.st=st;a.usage=THREE.DynamicDrawUsage}
let grassK=1;
function packGrass(l){const K=l.K,T=l.T,w=T/K,rad=w*.71+l.pad,a=l.g.attributes.aOff,fx=fieldU.uFocus.value.x,fz=fieldU.uFocus.value.y;let k=0;for(let j=0;j<K;j++)for(let i=0;i<K;i++){let x=(i+.5)*w,z=(j+.5)*w;x+=T*Math.floor((fx-x)/T+.5);z+=T*Math.floor((fz-z)/T+.5);const x2=x>fx?x-T:x+T,z2=z>fz?z-T:z+T,ok=(x,z)=>{const r=Math.hypot(x-fx,z-fz);return r<l.out+rad&&r>l.in-rad&&inView(x,z,rad)};if(!(ok(x,z)||ok(x2,z)||ok(x,z2)||ok(x2,z2)))continue;const s=l.st[j*K+i],e=s+Math.round((l.st[j*K+i+1]-s)*grassK);a.array.set(l.d.subarray(s*4,e*4),k*4);k+=e-s}
  l.g.instanceCount=k;l.mesh.visible=k>0;a.updateRange.offset=0;a.updateRange.count=Math.max(1,k*4);a.needsUpdate=true}
let wideWas=false;
function cullTick(){setView();const wide=sunFar.shadow.needsUpdate,p=packAt,turned=!p||p.dx*VIEW.dx+p.dz*VIEW.dz<.9965||Math.abs(p.s-VIEW.s)>.04||p.all!==VIEW.all;
  if(turned||wide||wideWas||Math.hypot(p.x-VIEW.x,p.z-VIEW.z)>4||Math.hypot(p.hx-H.x,p.hz-H.z)>4){for(const q of CULL)packItems(q,wide);packAt=Object.assign({hx:H.x,hz:H.z},VIEW);wideWas=wide}
  for(const l of GQ){if(!l.d)grassCells(l);if(turned||l.dirty||Math.hypot(l.x-VIEW.x,l.z-VIEW.z)>l.pad*.8){packGrass(l);l.x=VIEW.x;l.z=VIEW.z;l.dirty=false}}}
// a big height mesh cut into tiles the camera can skip
function tiles(geo,nx,nz,k,mat,shadow,skip){const P=geo.attributes.position;for(let tz=0;tz<nz;tz+=k)for(let tx=0;tx<nx;tx+=k){const ix=[],bb=new THREE.Box3(),v=new THREE.Vector3(),ex=Math.min(nx,tx+k),ez=Math.min(nz,tz+k);for(let z=tz;z<ez;z++)for(let x=tx;x<ex;x++){const a=z*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;if(skip&&skip(P,a)&&skip(P,d))continue;ix.push(a,c,b,b,c,d);for(const i of [a,b,c,d])bb.expandByPoint(v.fromBufferAttribute(P,i))}
   if(!ix.length)continue;const g=new THREE.BufferGeometry();for(const n in geo.attributes)g.setAttribute(n,geo.attributes[n]);g.setIndex(ix);g.boundingBox=bb;g.boundingSphere=bb.getBoundingSphere(new THREE.Sphere());const m=new THREE.Mesh(g,mat);m.receiveShadow=shadow;m.matrixAutoUpdate=false;scene.add(m)}}
// is any water in front of the camera, and how close is it?
let waterPts=null;
function waterNear(){if(!waterPts){waterPts=[];for(let x=-760;x<=760;x+=20)for(let z=-640;z<=640;z+=20)if(terrainH(x,z)<WATER)waterPts.push(x,z);for(let x=-440;x<=450;x+=10)waterPts.push(x,riverZ(x))}let b=1e9;for(let i=0;i<waterPts.length;i+=2){const x=waterPts[i],z=waterPts[i+1],d=Math.hypot(x-VIEW.x,z-VIEW.z);if(d<b&&inView(x,z,16))b=d}return b}
/* ---------- picture quality: the canvas always runs at the display's own resolution; only the 3D frame behind it scales ---------- */
const QL=[{s:1.7,g:1,m:.5,ms:1},{s:1.4,g:.85,m:.42,ms:1},{s:1.2,g:.65,m:.36,ms:1},{s:1.05,g:.62,m:.3,ms:1},{s:1,g:.52,m:.25,ms:0}],QM=[['Auto',-1],['Sharp',0],['Balanced',2],['Fast',4]];
let qi=1,qMode=0,qCeil=0,qT=0,qN=0,qSum=0,qBad=0,qGood=0,qAge=0,qFps=0,qUpAt=-99;
function setQuality(i){qi=clamp(i,0,QL.length-1);const q=QL[qi];mirrorQ=q.m;grassK=q.g;for(const l of GQ)l.dirty=true;POST.want=!!q.ms;POST.scale=Math.min(1,q.s/renderer.getPixelRatio())}
function setMode(i){qMode=((i%QM.length)+QM.length)%QM.length;qCeil=0;qBad=qGood=0;setQuality(QM[qMode][1]<0?1:QM[qMode][1]);qLabel();try{localStorage.setItem('openrein.picture',QM[qMode][0])}catch(e){}}
function qLabel(){const e=document.getElementById('picBtn');if(e)e.textContent='Picture: '+QM[qMode][0]+(qFps?' · '+qFps+' fps':'')}
function perfTick(raw){qAge+=raw;if(raw>1.5||document.hidden||qAge<2.5){qT=qN=qSum=0;return}qT+=raw;qN++;qSum+=raw;if(qT<1.5)return;const ms=qSum/qN*1000;qT=qN=qSum=0;qFps=Math.round(1000/ms);qLabel();if(QM[qMode][1]>=0)return;
  if(ms>20.5){qGood=0;if(++qBad>=2||ms>32){qBad=0;if(qAge-qUpAt<12)qCeil=qi+1;if(qi<QL.length-1)setQuality(qi+(ms>32?2:1))}}else{qBad=0;if(ms<17.8&&qi>qCeil&&++qGood>=4){qGood=0;qUpAt=qAge;setQuality(qi-1)}}}
