import {kits,drawHead,chestMark} from './kits.js'
import {preferences} from './controls.js'
import {pose,mix} from './motion.js'
// Posed in metres relative to the player's feet, then projected into court space.
export function player(c,project,a,time,far=false,skinIndex=preferences.skins[far?1:0],preview=false){
  const kit=kits[skinIndex]
  const dir=far?-1:1
  const map=([x,y,z=0])=>project(a.x+x*dir,y+a.jump,a.z+dir*z)
  const s=Math.abs(map([1,1])[0]-map([0,1])[0])
  const {hip,shift,hipYaw,roll,pivot,rotation,left,right,elbow,freeHand,freeElbow,hand:wrist,tip,lean}=pose(a,time)
  const shoulder=pivot[1]
  // Relaxed, front-facing locker-room stance for comparing the three kits.
  if(preview){
    for(const [i,start,joint,hand] of [[-1,left,freeElbow,freeHand],[1,right,elbow,wrist]]){
      start[1]-=.051
      joint.splice(0,3,i*.24,shoulder-.313,-.095)
      hand.splice(0,3,i*.225,shoulder-.608,-.158)
    }
  }
  const front=far!== (Math.cos(rotation)<0)
  const {skin:flesh,color:shirt,shade,trim}=kit
  const whiteBack=kit.afc&&!front
  const skin=flesh[1],light=flesh[2]
  c.save()
  c.lineCap='round'
  function oval(point,w,h,color,angle=0){
    c.fillStyle=color;c.beginPath();c.ellipse(...point,w*s,h*s,angle,0,7);c.fill()
  }
  function bone(start,end,r,b,colors,sleeve=false){
    const [x,y]=map(start),[u,v]=map(end)
    const len=Math.hypot(x-u,y-v)
    c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
    const g=c.createLinearGradient(0,-r*s,0,r*s)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    c.fillStyle=g
    c.beginPath()
    c.arc(0,0,r*s,Math.PI/2,Math.PI*1.5)
    if(sleeve){
      c.lineTo(len,-b*s)
      c.quadraticCurveTo(len+.025*s,0,len,b*s)
    }else c.arc(len,0,b*s,-Math.PI/2,Math.PI/2)
    c.fill();c.restore()
  }
  function line(points,width,color){
    c.strokeStyle=color;c.lineWidth=width*s;c.beginPath()
    for(const p of points)c.lineTo(...map(p))
    c.stroke()
  }
  function panel(points,colors){
    const coords=points.map(map)
    const xs=coords.map(p=>p[0])
    const g=c.createLinearGradient(Math.min(...xs),0,Math.max(...xs),0)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    c.beginPath()
    for(const p of coords)c.lineTo(...p)
    c.closePath();c.fillStyle=g;c.fill()
  }
  const shorts=['#08090e','#222530','#14161c','#080a0e']
  const fabric=[shade,shirt,kit.light,shirt,shade]
  const shoes=['#7192ae','#fff','#f4fbff']
  oval(project(a.x,0,a.z),.41,.088,'#051b3236')
  const feet=a.feet||[-1,1].map(i=>({i,x:a.x+i*.27*dir,z:a.z+i*.08*dir,lift:0}))
  // A planted ankle is a world-space constraint. Solve the knee from the
  // hip and shoe rather than rotating the foot with the pelvis.
  for(const f of [...feet].sort((a,b)=>a.z-b.z)){
    const {i,lift}=f
    const yaw=f.yaw??i*.32
    const x=dir*(f.x-a.x),z=dir*(f.z-a.z)
    const ankle=[x,.096+lift,z]
    const thigh=[shift+i*.096*Math.cos(hipYaw),hip,i*.096*Math.sin(hipYaw)]
    const knee=mix(thigh,ankle,.505)
    const delta=ankle.map((v,j)=>v-thigh[j])
    const extension=Math.max(.001,Math.hypot(...delta))
    const pole=[Math.sin(yaw),0,-Math.cos(yaw)]
    const projection=pole.reduce((sum,v,j)=>sum+v*delta[j],0)/extension**2
    const axis=pole.map((v,j)=>v-projection*delta[j])
    const bend=Math.sqrt(Math.max(.0006,.414**2-extension**2/4))/Math.max(.01,Math.hypot(...axis))
    for(let j=0;j<3;j++)knee[j]+=bend*axis[j]
    const shadow=Math.max(.24,1-(lift+a.jump)*3.5)
    oval(project(f.x,0,f.z),.128,.045,'rgba(0,32,53,'+(.34*shadow)+')',yaw*.35)
    bone(knee,ankle,.049,.033,flesh)
    bone(knee,mix(knee,ankle,.34),.051,.061,flesh)
    bone(mix(knee,ankle,kit.blue?.86:.48),ankle,.051,.039,shoes)
    const sock=mix(knee,ankle,.53)
    if(!kit.blue)line([[sock[0]-.044,sock[1],sock[2]],[sock[0]+.044,sock[1],sock[2]]],.011,trim)
    bone(thigh,knee,.084,.058,flesh)
    const hem=mix(thigh,knee,kit.glasses?.52:.65)
    panel([[thigh[0]-.093,hip+.06,thigh[2]],[thigh[0]+.093,hip+.06,thigh[2]],
      [hem[0]+.093,hem[1],hem[2]],[hem[0]-.093,hem[1],hem[2]]],shorts)
    line([[thigh[0]+i*.083,hip+.02,thigh[2]],[hem[0]+i*.082,hem[1]+.02,hem[2]]],.009,kit.glasses?"#e5ebed":"#2c323b")
    const heel=[x,.068+lift,z+.026]
    const toe=[x+.182*Math.sin(yaw),.041+lift-.20*lift,z-.182*Math.cos(yaw)]
    bone(heel,toe,.06,.054,shoes)
    line([[x,.018+lift,z+.04],[toe[0],toe[1]-.03,toe[2]]],.022,'#c1c8cd')
    line([heel,mix(toe,heel,.39)],.038,trim)
  }
  bone([shift-.087,hip,0],[shift+.087,hip,0],.087,.087,shorts)
  function arm(start,joint,hand){
    bone(start,joint,.061,.043,flesh)
    bone(joint,hand,.048,.031,flesh)
    const sleeve=kit.glasses&&start===right?['#730819','#ec242f','#ff4b40','#991428']:
      whiteBack?['#111932','#23365b','#111837']:fabric
    bone(start,mix(start,joint,.59),.067,.071,sleeve,true)
    if(whiteBack)bone(start,mix(start,joint,.21),.068,.07,['#8d9cb6','#fff','#ced6df'],true)
    bone(joint,mix(joint,hand,.31),.048,.052,flesh)
    oval(map(hand),.041,.049,skin)
    if(hand===wrist&&!preview)racket()
  }
  function racket(){
    line([wrist,tip],.016,'#101931')
    const [tx,ty]=map(tip),[wx,wy]=map(wrist)
    c.save();c.translate(tx,ty);c.rotate(Math.atan2(ty-wy,tx-wx)+Math.PI/2)
    c.scale(s,s)
    const slice=a.stroke===2?(a.approach?.weight||a.swing/(a.duration||.34)):0
    c.beginPath();c.ellipse(0,0,.094*(1-.48*slice),.134,0,0,7)
    c.fillStyle='#dfffff33';c.fill();c.strokeStyle='#102443';c.lineWidth=.023;c.stroke()
    c.strokeStyle='#dcff70';c.lineWidth=.011;c.stroke();c.clip()
    c.lineWidth=.004;c.strokeStyle='#ffffffc9'
    for(let i=-.12;i<.14;i+=.024){c.beginPath();c.moveTo(i,-.14);c.lineTo(i,.14);c.moveTo(-.12,i);c.lineTo(.12,i);c.stroke()}
    c.restore()
    oval(map(wrist),.04,.047,light)
  }
  const armBehind=(start,hand)=>preview||dir*(start[2]*.62+hand[2]*.38-pivot[2])<-.025
  const hideLeft=armBehind(left,freeHand),hideRight=armBehind(right,wrist)
  if(hideLeft)arm(left,freeElbow,freeHand)
  if(hideRight)arm(right,elbow,wrist)
  const neck=[lean*1.04,shoulder+.113,pivot[2]-.047]
  bone(pivot,neck,.075,.059,flesh)

  // Each cross-section is an ellipse with its own twist, width and depth.
  // Project its silhouette to round the chest as the hips and shoulders turn.
  const rings=[
    [0,.172,.12],[.2,.161,.112],[.39,.15,.107],[.64,.169,.126],
    [.82,.188,.132],[.95,.195,.117],[1.025,.17,.094],[1.09,.08,.071]
  ].map(([t,w,d])=>{
    const yaw=hipYaw+(rotation-hipYaw)*Math.min(1,t)
    const cx=shift+(lean-shift)*t
    const cy=hip+.002+(shoulder-hip)*t
    const cz=pivot[2]*t*t
    const cos=Math.cos(yaw),sin=Math.sin(yaw)
    const radius=Math.hypot(w*cos,d*sin)
    const z=(w*w-d*d)*sin*cos/radius
    const edge=i=>map([cx+i*radius*kit.width,cy+i*roll*t*.31,cz+i*z])
    return {center:[cx,cy,cz],l:edge(-1),r:edge(1)}
  })
  const belt=rings[0],chest=rings[4],collar=rings[7]
  function curve(points){
    for(let i=1;i<points.length-1;i++){
      c.quadraticCurveTo(...points[i],...mix(points[i],points[i+1],.5))
    }
    c.lineTo(...points.at(-1))
  }
  c.save()
  const fabricLight=c.createLinearGradient(...chest.l,...chest.r)
  ;(whiteBack?['#132040','#cad4dd','#fff','#e5edf1','#1c2b4d']:fabric).forEach((col,i)=>fabricLight.addColorStop(i/4,col))
  c.beginPath()
  c.moveTo(...belt.l)
  curve(rings.map(row=>row.l))
  const neckline=map(collar.center)
  c.quadraticCurveTo(neckline[0],neckline[1]+s*(front?.106:.053),...collar.r)
  curve(rings.map(row=>row.r).reverse())
  const bottom=map(belt.center)
  c.quadraticCurveTo(bottom[0],bottom[1]+s*.046,...belt.l)
  c.fillStyle=fabricLight;c.fill();c.clip()
  const fold=c.createLinearGradient(...bottom,...neckline)
  fold.addColorStop(0,'#04071155');fold.addColorStop(.29,'#04071108');fold.addColorStop(1,'#d3e9ff21')
  c.fillStyle=fold;c.fill()
  const crease=dir*Math.sin(rotation-hipYaw)
  for(let i=0;i<3;i++){
    const height=hip+.055+i*.066
    const side=i===1?1:-1
    const edge=shift+side*.166
    c.beginPath();c.moveTo(...map([edge,height,0]))
    c.quadraticCurveTo(...map([shift+side*.11,height+.016,0]),...map([lean*.4,height+side*crease*.11,0]))
    c.strokeStyle='#00091929';c.lineWidth=.008*s;c.stroke()
  }
  const badge=map(mix(pivot,rings[2].center,.33))
  chestMark(c,kit,...badge,s,dir*(Math.atan2(lean-shift,shoulder-hip)-roll*.42),Math.abs(Math.cos(rotation)),front)
  c.restore()
  if(!hideLeft)arm(left,freeElbow,freeHand)
  if(!hideRight)arm(right,elbow,wrist)
  const head=map([neck[0],shoulder+.181,pivot[2]-.082])
  // Keep the gaze steadier than the pumping shoulders through a recovery.
  const gaze=dir*((lean-shift)*.46-roll*.16-.018*a.vx)
  drawHead(c,kit,head,s,front,gaze,Math.sin(rotation)*.78)
  c.restore()
}
