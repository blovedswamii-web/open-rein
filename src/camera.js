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
