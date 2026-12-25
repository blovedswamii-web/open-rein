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
