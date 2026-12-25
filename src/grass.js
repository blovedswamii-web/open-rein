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
