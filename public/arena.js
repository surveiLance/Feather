import {chance} from './scoreboard.js'
import {preferences,aidDefaults} from './controls.js'
import {kitReady} from './kits.js'
import {faceCourt} from './opponent.js'
import {player} from './player.js'
import {drawOfficials} from './officials.js'
import {shuttleAt,tossBody,tosserOf,drawLying,drawPointer} from './toss.js'
import {PerspectiveCamera,Vector3} from '/three.js'
import {netHeight,aimWidth} from './physics.js'
const bg=new Image()
bg.src='/stands.png'
export const ready=Promise.all([kitReady,bg.decode(),document.fonts.load('36px Sport'),document.fonts.load('15px Grotesk')])
const camera=new PerspectiveCamera()
const vector=new Vector3()
let W,H,base,mesh,scale,pad
export function project(x,y,z){
  vector.set(x,y,z).project(camera)
  return [(1+vector.x)*W/2,(1-vector.y)*H/2]
}
function layer(){
  const el=document.createElement('canvas')
  el.width=W;el.height=H+pad
  const ctx=el.getContext('2d')
  ctx.translate(0,pad)
  return ctx
}
function line(c,points,col,width,fill=false){
  c.beginPath()
  for(const p of points)c.lineTo(...p)
  if(fill){c.fillStyle=col;c.fill()}
  else{c.lineWidth=width;c.strokeStyle=col;c.stroke()}
}
function gradient(g,...colors){
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
export function resize(canvas){
  const ratio=Math.min(devicePixelRatio,2,2400/innerWidth)
  W=canvas.width=Math.round(canvas.clientWidth*ratio)
  H=canvas.height=Math.round(canvas.clientHeight*ratio)
  pad=Math.ceil(H*.2)
  scale=Math.min(H,W*.85)
  camera.aspect=W/H
  camera.position.set(0,8.4,18.3)
  camera.rotation.x=-.458
  camera.fov=360/Math.PI*Math.atan(H/(3.72*scale))
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const c=base=layer()
  const foot=project(0,0,-10)[1]
  const top=foot-.062*scale
  const sw=Math.max(W,(top+pad)*3)
  c.drawImage(bg,(W-sw)/2,top-sw/3,sw,sw/3)
  c.fillStyle=gradient(c.createLinearGradient(0,0,0,foot),'#04132855','#07182a22','#08162288')
  c.fillRect(0,-pad,W,foot+pad)
  // Perimeter advertising ribbon, pre-rendered with the static stands.
  const panel=scale*.284
  for(let i=-Math.ceil(W/panel/2);i<=Math.ceil(W/panel/2);i++){
    c.save()
    c.translate(W/2+i*panel,top)
    c.fillStyle=['#0b2846','#083d53','#102541'][Math.abs(i)%3]
    c.fillRect(-panel/2,0,panel+1,foot-top+2)
    c.fillStyle='#bcd6dc'
    c.textAlign='center';c.textBaseline='middle'
    c.font=scale*.029+'px Sport'
    if(i%2===0){
      c.fillText('FEATHER',scale*.018,scale*.031)
      c.translate(-scale*.063,scale*.015)
      c.scale(scale*.00072,scale*.00072)
      c.fillStyle='#caff53'
      c.fill(new Path2D(document.querySelector('.brand path').getAttribute('d')))
    }else{
      c.font=scale*.019+'px Grotesk'
      c.fillText('◈   C O U R T   0 1',0,scale*.031)
    }
    c.restore()
  }
  c.fillStyle='#7596ab';c.fillRect(0,top,W,1)
  const floor=gradient(c.createLinearGradient(0,foot,0,H),'#122f4a','#246086','#195077','#103658','#06172c')
  c.fillStyle=floor;c.fillRect(0,foot,W,H-foot)
  function strip(x,z,a,b,color){
    line(c,[[x,z],[a,z],[a,b],[x,b]].map(([u,v])=>project(u,0,v)),color,0,true)
  }
  const green=gradient(c.createLinearGradient(0,foot,0,H),'#05736f','#04957e','#05987c','#087365','#00594f')
  strip(-3.38,-7.05,3.38,7.05,green)
  for(let k=-3;k<=3;k++)strip(k-.49,-7.03,k+.49,7.03,k%2?'#ffffff04':'#00000004')
  const white='#f2fff2'
  for(const i of [-1,1]){
    for(const x of [3.03,2.57])strip(i*x-.02,-6.7,i*x+.02,6.7,white)
    for(const z of [1.98,5.94,6.68])strip(-3.05,i*z-.02,3.05,i*z+.02,white)
    strip(-.02,i*1.98,.02,i*6.68,white)
  }
  // Pool of overhead light and subtle matte floor grain.
  c.fillStyle=gradient(c.createRadialGradient(W/2,H*.54,0,W/2,H*.54,scale*.89),'#cdfff312','#001d3205','#00112470','#001124aa')
  c.fillRect(0,foot,W,H-foot)
  const pixels=c.getImageData(0,Math.floor(foot)+pad,W,H-Math.floor(foot))
  for(let i=0;i<pixels.data.length;i+=4){
    const n=(Math.random()-.5)*7
    for(let j=0;j<3;j++)pixels.data[i+j]+=n
  }
  c.putImageData(pixels,0,Math.floor(foot)+pad)
  mesh=layer()
  const N=(x,h=0)=>project(x,netHeight(x)-h,0)
  const row=h=>Array.from({length:61},(_,i)=>N((i-30)*.102,h))
  line(mesh,[...row(0),...row(.76).reverse()],'#041f2c3d',0,true)
  for(let i=0;i<=24;i++) line(mesh,row(i*.0316),'#02243999',scale*.00085)
  for(let i=-100;i<=100;i++)line(mesh,[N(i*.0305),N(i*.0305,.76)],'#022439aa',scale*.00085)
  line(mesh,row(0),'#faffff',scale*.005)
  line(mesh,row(.76),'#e6ffffac',scale*.0016)
  for(const side of [-1,1]){
    const x=3.08*side
    const [a,b]=project(x,0,0)
    line(c,[[a,b],[a+side*.15*scale,b+scale*.035]],'#0015284d',scale*.009)
    line(mesh,[[a,b],project(x,1.59,0)],'#172841',scale*.009)
    line(mesh,[[a,b],project(x,1.59,0)],'#ffcf48',scale*.005)
    mesh.fillStyle='#101f32';mesh.fillRect(a-.022*scale,b-.014*scale,.044*scale,.02*scale)
    mesh.fillStyle='#f6cd54';mesh.fillRect(a-.022*scale,b-.014*scale,.044*scale,.004*scale)
  }
}
export function ring(c,x,z,color,r){
  const [a,b]=project(x,0,z)
  const width=project(x+r,0,z)[0]-a
  c.beginPath();c.ellipse(a,b,width,width*.36,0,0,7)
  c.fillStyle=color+'30';c.fill()
  c.strokeStyle=color;c.lineWidth=scale*.002;c.stroke()
}
export function draw(c,game){
  const {clock,phase,path,tick,toss}=game
  const p=toss?shuttleAt(toss,tosserOf(game)):game.p
  // Whoever clears the shuttle to decide the serve swings for real.
  const body=(a,who)=>toss?.by===who?tossBody(a,toss.t):a
  const aids=game.tutorial?aidDefaults:preferences.aids
  const flying=phase==='incoming'||phase==='outgoing'
  const trail=!aids.trail||phase==='rest'||phase==='over'?[]:path.slice(Math.max(0,tick-9),tick+1)
  // Smoothly follow the top of a high clear without changing the court projection.
  const py=project(p.x,p.y,p.z)[1]
  const t=Math.max(0,Math.min(1,(.22*H-py)/(.27*H)))
  c.save()
  c.translate(0,Math.round(pad*.73*t*t*(3-2*t)))
  c.drawImage(base.canvas,0,-pad)
  const area=(x,z,u,v,color)=>line(c,[[x,z],[u,z],[u,v],[x,v]].map(([x,z])=>project(x,0,z)),color,0,true)
  // Singles ignores the side lanes, so shade everything that counts as out.
  if(!game.doubles)for(const i of [-1,1])area(i*2.6,-6.7,i*3.05,6.7,'#04243a8c')
  if(phase==='serve'&&game.player.serviceSide&&!game.server)
    area(0,-1.98,-game.player.serviceSide*(game.doubles?3.05:2.59),game.doubles?-5.94:-6.7,'#dcff6142')
  const [a,b]=project(p.x,0,p.z)
  const [x,y]=project(p.x,p.y,p.z)
  if(game.match&&!game.tutorial)drawOfficials(c,project,toss?{...game,p}:game)
  // Which side a teammate stands on, for a shrug in their direction.
  const beside=(pair,r)=>{const other=pair.find(o=>o!==r);return other?other.player.x-r.player.x:0}
  const rivals=[{player:body(game.bot,'bot'),skin:game.friendSkin,racket:game.friendRacket}]
  if(game.rival)rivals.push(game.rival)
  for(const r of rivals.sort((a,b)=>b.player.z-a.player.z))player(c,project,{...faceCourt(r.player),mate:beside(rivals,r)},clock,true,r.skin,false,r.racket)
  const near=[{player:body(game.player,'player')}]
  if(game.partner){
    near.push({...game.partner,player:body(game.partner.player,'partner')})
    near.sort((a,b)=>a.player.z-b.player.z)
  }
  if(game.lessonTarget){
    const {x,z}=game.lessonTarget
    ring(c,x,z,'#dcff61',.36)
    ring(c,x,z,'#dcff61',.12)
  }
  if((phase==='incoming'||game.doubles&&phase==='cover')&&!game.fault){
    if(game.doubles||aids.landing){
      const end=game.landing||!game.teamGame&&!game.online&&path.at(-1)
      if(end&&!end.net){
        const [u,v]=project(end.x,0,end.z)
        const r=scale*.009
        ring(c,end.x,end.z,'#64deff',.22)
        line(c,[[u-r,v],[u+r,v]],'#9aeaff',scale*.0025)
        line(c,[[u,v-r],[u,v+r]],'#9aeaff',scale*.0025)
      }
    }
    if((!game.doubles||game.claim&&game.partner?.bot)&&aids.stance)ring(c,game.guide.x,game.guide.z,'#dcff61',.31)
    if(game.aimDrill){
      const side=game.aimDrill===-1?-1:1
      const z=side<0?-1.67:-5.9
      const start=project(0,.05,z+1),end=project(side*2.28,.05,z)
      const r=scale*.014
      line(c,[start,end],'#ffda6d',scale*.004)
      line(c,[[end[0]-side*r*1.4,end[1]-r*.65],end,[end[0]-side*r,end[1]+r]],'#ffda6d',scale*.004)
      ring(c,side*2.28,z,'#ffda6d',.38)
    }
    if(aids.aim&&(game.shot!==null||game.beginner&&!game.aimDrill)){
      const targetX=game.aim.x?game.aim.x*aimWidth(game.doubles):game.beginner?0:(game.spot?.x??game.guide.x)
      const targetZ=game.netOnly&&game.shot===2?.78:game.shot===null?3.4:[5.9,5.2,1.65,4.2][game.shot]
      const depth=Math.max(.58,Math.min(6.48,targetZ+game.aim.z*(game.shot===2?.45:1.15)))
      ring(c,targetX,-depth,'#ffda6d',.31)
      ring(c,targetX,-depth,'#ffda6d',.09)
    }
  }
  if(aids.height&&flying&&p.y>.26){
    c.save()
    c.setLineDash([scale*.004,scale*.007])
    line(c,[[a,b],[x,y]],'#fff9',scale*.0016)
    c.restore()
    ring(c,p.x,p.z,'#ffffff',.108)
  }
  if(toss)drawPointer(c,project,p,toss)
  if(!p.lying){c.fillStyle='#00182d66';c.beginPath();c.ellipse(a,b,scale*.014,scale*.005,0,0,7);c.fill()}
  if(p.z>=0)c.drawImage(mesh.canvas,0,-pad)
  for(const r of near)if(p.z>=r.player.z)player(c,project,{...r.player,mate:beside(near,r)},clock,false,r.skin,false,r.racket)
  if(trail.length>1){
    const path=trail.map(t=>project(t.x,t.y,t.z))
    const g=gradient(c.createLinearGradient(...path[0],x,y),chance(game)?'#ff9a3c00':'#fffffa00',chance(game)?'#ffb13c':'#fffffaca')
    line(c,path,g,scale*(chance(game)?.007:.003))
  }
  if(p.lying)drawLying(c,project,p,scale)
  else{
  c.save();c.translate(x,y)
  const [u,v]=project(p.x+p.vx*.005,p.y+p.vy*.005,p.z+p.vz*.005)
  c.rotate(p.vx||p.vy?Math.atan2(v-y,u-x)-Math.PI/2:-.54)
  const size=scale*.00122*18.3/(18.3-p.z)
  c.scale(size,size)
  c.shadowColor='#001325aa';c.shadowBlur=4
  line(c,[[-9,-13],[-4,3],[4,3],[9,-13],[5,-11],[3,-14],[0,-12],[-3,-14],[-5,-11]],'#fff',0,true)
  c.shadowBlur=0
  for(const i of [-1,0,1])line(c,[[i*4,-12],[i*2,2]],'#b5c9d0',.8)
  c.fillStyle='white';c.beginPath();c.arc(0,5,4,0,7);c.fill()
  c.fillStyle='#182438';c.fillRect(-4,2,8,2)
  c.restore()
  }
  if(p.z<0)c.drawImage(mesh.canvas,0,-pad)
  for(const r of near)if(p.z<r.player.z)player(c,project,{...r.player,mate:beside(near,r)},clock,false,r.skin,false,r.racket)
  // Names float above everyone else in an online match.
  const tag=(name,x,y,z)=>{
    if(!name||name==='Bot')return
    const [u,v]=project(x,y,z)
    c.save()
    c.font='bold '+Math.max(11,scale*.017)+'px Grotesk'
    c.textAlign='center';c.textBaseline='bottom'
    c.lineWidth=4;c.lineJoin='round';c.strokeStyle='#061525d9';c.strokeText(name,u,v)
    c.fillStyle='#fff';c.fillText(name,u,v)
    c.restore()
  }
  if(game.names){
    for(const [r,name] of [[rivals.find(r=>r!==game.rival),game.names.bot],[game.rival,game.names.rival]]){
      if(r){const a=faceCourt(r.player);tag(name,a.x,a.jump+1.86,a.z)}
    }
    if(game.partner)tag(game.names.partner,game.partner.player.x,game.partner.player.jump+1.99,game.partner.player.z)
  }
  // Last, so the net never hides who you are.
  if(game.partner){
    const [mx,my]=project(game.player.x,game.player.jump+1.99,game.player.z)
    const d=scale*.012
    line(c,[[mx-d,my-d],[mx+d,my-d],[mx,my+d*.55]],'#72f5ff',0,true)
    c.font='bold '+Math.max(11,scale*.019)+'px Grotesk'
    c.textAlign='center';c.textBaseline='bottom'
    c.fillStyle='#72f5ff'
    c.fillText('YOU',mx,my-d*1.5)
    c.textAlign='start'
  }
  if(aids.meters&&flying){
    const size=Math.max(12,scale*.018)
    c.font=size+'px Grotesk'
    const label=Math.max(0,p.y).toFixed(1)+' m'
    const width=c.measureText(label).width+size
    const left=x+size*1.6+width<W?x+size*1.6:x-size*1.6-width
    c.fillStyle='#061827dd'
    c.beginPath()
    c.roundRect(left,y-size*.8,width,size*1.6,size*.4)
    c.fill()
    c.fillStyle='#fff'
    c.textBaseline='middle'
    c.fillText(label,left+size*.5,y)
  }
  c.restore()
}
