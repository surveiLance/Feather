import {chance} from './scoreboard.js'
import {preferences,aidDefaults} from './controls.js'
import {kitReady} from './kits.js'
import {faceCourt,athlete} from './opponent.js'
import {player} from './player.js'
import {drawOfficials} from './officials.js'
import {shuttleAt,tossBody,tosserOf,drawLying,drawPointer} from './toss.js'
import {PerspectiveCamera,Vector3} from '/three.js'
import {netHeight,aimWidth,clearDepth,dropDepth,deepest} from './physics.js'
import {best,perfect,serveSpot} from './service.js'
import {drawVenue,venueOf} from './venues.js'
import {otherEnd} from './replay.js'
import {perform,filmed,suffer} from './finale.js'
import {ceremony} from './ceremony.js'
import {drawStands,busy} from './fans.js'
// The Feather shuttle, as on the walls and the browser tab.
const shuttle=new Path2D('M10.6 22.5L12.8 12.3 16 14.8 12.3 23.8zM13.2 10.5L14.8 3.2Q17.6 0.6 20.1 2.6Q21.4 4.4 19.3 6.7L16.7 13.2zM12.7 24.1L16.9 15.5 20 17.9 14.4 25.5zM17.6 14L21.3 6.5Q24.1 4 26.6 6Q27.9 7.8 25.8 10.1L21 16.6zM14.8 25.8L20.8 18.5 23.9 20.9 16.5 27.1zM21.8 17.2L26.9 10.9Q29.8 8.4 32.3 10.4Q33.6 12.2 31.5 14.5L25.1 19.8zM16.9 27.4L24.8 21.6 28 24.1 18.6 28.7zM26.1 20.6L31.8 16.4Q34.6 13.9 37.1 15.9Q38.4 17.7 36.3 20L29.6 23.3zM9.4 23.5L18 30.2 16.8 31.7C12.3 37.4 3.7 30.7 8.2 24.9z')
// A font that fails to arrive only changes the lettering. The game still opens.
const font=name=>document.fonts.load(name).catch(()=>{})
export const ready=Promise.all([kitReady,font('36px Title'),font('500 15px Text'),font('700 15px Text')])
const camera=new PerspectiveCamera()
const vector=new Vector3()
let W,H,base,mesh,scale,pad
// The still court is drawn a little larger, so it stays sharp up close.
const sharp=1.2
export function project(x,y,z){
  vector.set(x,y,z).project(camera)
  return [(1+vector.x)*W/2,(1-vector.y)*H/2]
}
let venue=venueOf()
// Change the place without touching the match.
export function setVenue(id,canvas){
  if(venueOf(id)===venue)return false
  venue=venueOf(id)
  resize(canvas)
  return true
}
// The far wall in metres, measured once the normal view is set.
const wall={z:-10,h:1,panel:1}
// How tall the boards in front of the stands are, as a part of the picture.
const board=.047
// Where the match is watched from. The real courts are seen from
// higher up, through a slightly wider lens so the place still shows.
const seat={arena:{height:8.4,tilt:.458,lens:3.72},place:{height:9.4,tilt:.49,lens:3.6}}
function aimCamera(){
  camera.zoom=1
  const {height,tilt,lens}=venue.id==='arena'?seat.arena:seat.place
  camera.fov=360/Math.PI*Math.atan(H/(lens*scale))
  camera.position.set(0,height,18.3)
  camera.rotation.set(-tilt,0,0)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
function layer(){
  const el=document.createElement('canvas')
  el.width=Math.round(W*sharp);el.height=Math.round((H+pad)*sharp)
  const ctx=el.getContext('2d')
  ctx.scale(sharp,sharp)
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
// How sharp the match is drawn, as a part of the best this screen can do.
let detail=1
export function sharpness(share,canvas){detail=share;resize(canvas)}
export function resize(canvas){
  // Never so soft that it looks blurry.
  const best=Math.min(devicePixelRatio,2,2400/innerWidth),ratio=Math.max(Math.min(best,.8),best*detail)
  W=canvas.width=Math.round(canvas.clientWidth*ratio)
  H=canvas.height=Math.round(canvas.clientHeight*ratio)
  pad=Math.ceil(H*.2)
  scale=Math.min(H,W*.85)
  camera.aspect=W/H
  aimCamera()
  const c=base=layer()
  if(venue.id!=='arena'){
    stage(c,venue)
    finish(c,-pad)
    return
  }
  const foot=project(0,0,-10)[1]
  const top=foot-board*scale
  const metre=project(1,0,wall.z)[0]-project(0,0,wall.z)[0]
  wall.h=board*scale/(foot-project(0,1,wall.z)[1])
  wall.panel=.284*scale/metre
  brink=top
  paintStands()
  // Perimeter advertising ribbon, pre-rendered with the static stands.
  const panel=scale*.284
  for(let i=-Math.ceil(W/panel/2);i<=Math.ceil(W/panel/2);i++){
    c.save()
    c.translate(W/2+i*panel,top)
    c.fillStyle=['#1d2a55','#b3261f','#10182f'][Math.abs(i)%3]
    c.fillRect(-panel/2,0,panel+1,foot-top+2)
    c.fillStyle='#fff'
    c.textAlign='center';c.textBaseline='middle'
    c.font=scale*.022+'px Title'
    if(i%2===0){
      c.fillText('Feather',scale*.016,scale*board/2)
      c.translate(-scale*.063,scale*.0085)
      c.scale(scale*.00062,scale*.00062)
      c.fillStyle='#fff'
      c.fill(shuttle)
    }else{
      c.font=scale*.018+'px Text'
      c.fillText('Badminton',0,scale*board/2)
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
  court(strip,green)
  finish(c,foot)
}
// Light, floor grain, net and its shadow go on top of every still court.
function finish(c,foot){
  // Pool of overhead light and subtle matte floor grain.
  const real=venue.id!=='arena'
  c.fillStyle=gradient(c.createRadialGradient(W/2,H*.54,0,W/2,H*.54,real?Math.max(W,H)*.72:scale*.89),...(real?['#ffffff12','#0000','#00081433','#00081488']:['#cdfff312','#001d3205','#00112470','#001124aa']))
  c.fillRect(0,foot,W,H-foot)
  const floorTop=Math.floor((foot+pad)*sharp)
  const pixels=c.getImageData(0,floorTop,c.canvas.width,c.canvas.height-floorTop)
  for(let i=0;i<pixels.data.length;i+=4){
    const n=(Math.random()-.5)*7
    for(let j=0;j<3;j++)pixels.data[i+j]+=n
  }
  c.putImageData(pixels,0,floorTop)
  fitCourt()
  mesh=layer()
  drawNet(mesh)
  for(const side of [-1,1]){
    const [a,b]=project(3.08*side,0,0)
    line(c,[[a,b],[a+side*.15*scale,b+scale*.035]],'#0015284d',scale*.009)
  }
}
function court(strip,green,white='#f2fff2'){
  if(green){
    strip(-3.38,-7.05,3.38,7.05,green)
    for(let k=-3;k<=3;k++)strip(k-.49,-7.03,k+.49,7.03,k%2?'#ffffff04':'#00000004')
  }
  for(const i of [-1,1]){
    for(const x of [3.03,2.57])strip(i*x-.02,-6.7,i*x+.02,6.7,white)
    for(const z of [1.98,5.94,6.68])strip(-3.05,i*z-.02,3.05,i*z+.02,white)
    strip(-.02,i*1.98,.02,i*6.68,white)
  }
}
function drawNet(mesh,size=scale){
  const N=(x,h=0)=>project(x,netHeight(x)-h,0)
  const row=h=>Array.from({length:61},(_,i)=>N((i-30)*.102,h))
  line(mesh,[...row(0),...row(.76).reverse()],'#041f2c3d',0,true)
  for(let i=0;i<=24;i++) line(mesh,row(i*.0316),'#02243999',size*.00085)
  for(let i=-100;i<=100;i++)line(mesh,[N(i*.0305),N(i*.0305,.76)],'#022439aa',size*.00085)
  line(mesh,row(0),'#faffff',size*.005)
  line(mesh,row(.76),'#e6ffffac',size*.0016)
  for(const side of [-1,1]){
    const x=3.08*side
    const [a,b]=project(x,0,0)
    line(mesh,[[a,b],project(x,1.59,0)],'#172841',size*.009)
    line(mesh,[[a,b],project(x,1.59,0)],'#ffcf48',size*.005)
    mesh.fillStyle='#101f32';mesh.fillRect(a-.022*size,b-.014*size,.044*size,.02*size)
    mesh.fillStyle='#f6cd54';mesh.fillRect(a-.022*size,b-.014*size,.044*size,.004*size)
  }
}
// Lessons point at the one place to stand, and say so on the floor.
function spotlight(c,{x,z,walk},a){
  const now=performance.now()/1000,far=Math.hypot(x-a.x,z-a.z),here=far<.34
  const color=here?'#8dff9b':'#5fe37a',r=.62
  const [u,v]=project(x,0,z),w=project(x+r,0,z)[0]-u
  const pulse=here?0:(now*1.1)%1
  c.save()
  c.beginPath();c.ellipse(u,v,w,w*.42,0,0,7)
  c.fillStyle=here?'#5fe37a90':'#3fd05e66';c.fill()
  c.lineWidth=scale*.006;c.strokeStyle='#06182799';c.stroke()
  c.lineWidth=scale*.004;c.strokeStyle=color;c.stroke()
  c.globalAlpha=1-pulse
  c.beginPath();c.ellipse(u,v,w*(1+pulse*.45),w*.42*(1+pulse*.45),0,0,7);c.stroke()
  c.globalAlpha=1
  if(!here&&far>.75){
    // A dashed trail along the floor from their feet to the circle.
    const from=project(a.x+(x-a.x)*.42/far,0,a.z+(z-a.z)*.42/far),to=project(x-(x-a.x)*.72/far,0,z-(z-a.z)*.72/far)
    const angle=Math.atan2(to[1]-from[1],to[0]-from[0]),h=scale*.022
    c.lineCap='round'
    c.setLineDash([scale*.014,scale*.014]);c.lineDashOffset=-now*scale*.05
    line(c,[from,to],'#fff',scale*.007)
    c.setLineDash([])
    line(c,[-1,0,1].map(i=>i?[to[0]-Math.cos(angle+i*.6)*h,to[1]-Math.sin(angle+i*.6)*h]:to),'#fff',scale*.007)
  }
  const text=here?'Perfect. Stay here':walk?'Stand here':'Best spot to hit from'
  c.font=Math.max(12,scale*.023)+'px Title'
  c.textAlign='center';c.textBaseline='middle'
  const width=c.measureText(text).width+scale*.03,height=Math.max(18,scale*.036)
  const top=v+w*.42+scale*.014
  c.fillStyle=color;c.beginPath();c.roundRect(u-width/2,top,width,height,height*.3);c.fill()
  c.fillStyle='#0f1523';c.fillText(text,u,top+height*.54)
  c.restore()
}
// The best landing spot for the serve in hand, and where it would land now.
function serveMarks(c,game){
  const side=game.player.serviceSide,{serviceKey:key,serveAim:aim=0,charge=0,doubles}=game
  if(!side||game.server)return
  const keys=key?[key]:game.beginner?[doubles?'j':'i']:['i','j']
  for(const k of keys){
    const spot=perfect(k,aim,side,doubles)
    for(const r of [.44,.4,.36])ring(c,spot.x,-spot.depth,'#9dffa6',r)
  }
  if(!key||game.beginner)return
  const now=serveSpot(key,charge,aim,side,doubles)
  const good=charge>=best[key][0]&&charge<=best[key][1]
  ring(c,now.x,-now.depth,good?'#ffffff':now.fault?'#ff6a5e':'#ffda6d',.2)
}
export function ring(c,x,z,color,r){
  const [a,b]=project(x,0,z)
  const width=project(x+r,0,z)[0]-a
  c.beginPath();c.ellipse(a,b,width,width*.36,0,0,7)
  // Light concrete needs a dark edge under the colour.
  const pale=venue.id==='ateneo'
  c.fillStyle=color+(pale?'70':'30');c.fill()
  if(pale){c.strokeStyle='#0a1a2ab0';c.lineWidth=scale*.0062;c.stroke()}
  c.strokeStyle=color;c.lineWidth=scale*(pale?.003:.002);c.stroke()
}
// ---- Match camera ----
// As close as the whole court allows, drifting after you and the shuttle.
const lens={k:1,x:0,y:0,at:0}
const still=matchMedia('(prefers-reduced-motion:reduce)')
let fit={k:1,y:0}
function fitCourt(){
  const real=venue.id!=='arena'
  const top=project(0,0,-6.9)[1],low=project(0,0,7.05)[1],wide=project(3.38,0,7.05)[0]-project(-3.38,0,7.05)[0]
  const touch=document.body.classList.contains('touch')
  const from=H*(real?.25:touch?.18:.205),to=H*(touch?.935:.875)
  const k=Math.max(1,Math.min(real?1.06:1.13,(to-from)/(low-top),W*.97/wide))
  // Keep the near baseline just above the buttons.
  fit={k,y:k===1?H/2:Math.min(H-H/2/k,low-(to-H/2)/k)}
  lens.at=0
}
function follow(c,game,p){
  const now=performance.now(),{k}=fit
  let x=W/2,y=fit.y
  if(k>1&&preferences.aids.camera!==false&&!still.matches&&!game.tutorial){
    const at=project(game.player.x,0,game.player.z)[0]-W/2,ball=project(p.x,0,p.z)[0]-W/2
    const room=W/2*(1-1/k)
    x+=Math.max(-room,Math.min(room,at*.3+ball*.12))
    // Ease up toward the net when the play is there.
    y-=H*.012*Math.max(0,Math.min(1,(3.4-game.player.z)/2))
  }
  const first=!lens.at||now-lens.at>400,t=first?1:1-Math.exp(-(now-lens.at)/260)
  lens.x+=(x-lens.x)*t;lens.y+=(y-lens.y)*t
  lens.at=now
  c.translate(W/2,H/2);c.scale(k,k);c.translate(-lens.x,-lens.y)
}
// ---- Replay camera ----
// Replays are filmed from a camera on the court. Nothing can be prepared for
// it in advance, so the hall and net are drawn again for every picture.
let film=null
const near=.6
const depth=(x,y,z)=>-vector.set(x,y,z).applyMatrix4(camera.matrixWorldInverse).z
const mixed=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
// Keep the part of a shape that is in front of the camera.
function cut(points){
  const out=[]
  points.forEach((a,i)=>{
    const b=points[(i+1)%points.length],da=depth(...a)-near,db=depth(...b)-near
    if(da>=0)out.push(a)
    if(da*db<0)out.push(mixed(a,b,da/(da-db)))
  })
  return out.map(p=>project(...p))
}
function shape(c,points,color){
  const seen=cut(points)
  if(seen.length>2)line(c,seen,color,0,true)
}
// Hang a flat picture on the far wall, x and y in metres.
function hang(c,x,y,w,h,width,height,paint){
  if(depth(x,y,wall.z)<1||depth(x+w,y,wall.z)<1||depth(x,y+h,wall.z)<1||depth(x+w,y+h,wall.z)<1)return
  const o=project(x,y+h,wall.z),a=project(x+w,y+h,wall.z),b=project(x,y,wall.z),d=project(x+w,y,wall.z)
  // Split the difference between the near and far edges.
  const across=[(a[0]-o[0]+d[0]-b[0])/2,(a[1]-o[1]+d[1]-b[1])/2]
  if(Math.max(o[0],a[0],b[0],d[0])<0||Math.min(o[0],a[0],b[0],d[0])>W)return
  c.save()
  c.transform(across[0]/width,across[1]/width,(b[0]-o[0])/height,(b[1]-o[1])/height,o[0],o[1])
  paint()
  c.restore()
}
// ---- Real places ----
// Simple 3D drawing tools for venues.js. From the match seat only the lower
// part of a hall fits the picture, so tall things are pulled down into view.
function tools(c,real){
  const back=-11,seen=camera.position.y-(camera.position.z-back)*Math.tan(-camera.rotation.x-camera.fov*Math.PI/360)
  const squeeze=real?1:Math.max(.3,Math.min(1,(seen-2.8)/6.4))
  const up=y=>y>2.8?2.8+(y-2.8)*squeeze:y
  const lens=()=>H/2*camera.projectionMatrix.elements[5]
  const quad=(points,color)=>shape(c,points.map(([x,y,z])=>[x,up(y),z]),color)
  // Stretch a picture between two points on the ground, y up to y+h.
  const strip=(a,b,y,h,img,sx,sw)=>{
    const p=[[a,y+h],[b,y+h],[a,y],[b,y]].map(([[x,z],v])=>[x,up(v),z])
    if(p.some(q=>depth(...q)<near))return
    const [o,r,l,d]=p.map(q=>project(...q))
    if(Math.max(o[0],r[0],l[0],d[0])<0||Math.min(o[0],r[0],l[0],d[0])>W)return
    c.save()
    c.transform((r[0]-o[0]+d[0]-l[0])/2/sw,(r[1]-o[1]+d[1]-l[1])/2/sw,(l[0]-o[0])/img.height,(l[1]-o[1])/img.height,o[0],o[1])
    c.drawImage(img,sx,0,sw,img.height,0,0,sw+Math.min(1,sw*.01),img.height)
    c.restore()
  }
  const oval=(x,y,z,a,b,flat)=>Array.from({length:20},(_,i)=>{const t=i*Math.PI/10;return flat?[x+Math.cos(t)*a,y,z+Math.sin(t)*b]:[x+Math.cos(t)*a,y+Math.sin(t)*b,z]})
  const wash=(x,y,z,a,b,color,flat)=>{
    c.globalAlpha=.14
    for(let i=1;i<13;i++)quad(oval(x,y,z,a*i/12,b*i/12,flat),color)
    c.globalAlpha=1
  }
  const panel=(x,y,w,h,z,color)=>quad([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],color)
  return {
    // Roofs and near beams would hang in front of the match, so they stay out of it.
    low:squeeze<.7,
    quad,panel,wash,
    sky(color){c.fillStyle=color;c.fillRect(0,-pad,W,H+pad)},
    floor(x,z,a,b,color){shape(c,[[x,0,z],[a,0,z],[a,0,b],[x,0,b]],color)},
    glow(x,z,a,b,color){wash(x,0,z,a,b,color,true)},
    shade(x,z,a,b){for(const k of [1,.7])shape(c,oval(x,0,z,a*k,b*k,true),'#00101c30')},
    mural(a,b,y,h,img,parts){
      for(let i=0;i<parts;i++)strip(mixed(a,b,i/parts),mixed(a,b,(i+1)/parts),y,h,img,img.width*i/parts,img.width/parts)
    },
    photo(x,y,w,h,z,img){strip([x,z],[x+w,z],y,h,img,0,img.width)},
    box(x,y,z,w,h,d,color,dark){
      const v=y+h,cx=camera.position.x
      const side=cx<x?x:cx>x+w?x+w:null
      if(side!==null){
        const face=[[side,y,z],[side,y,z+d],[side,v,z+d],[side,v,z]]
        quad(face,color);quad(face,dark||'#0003')
      }
      panel(x,y,w,h,z+d,color)
      if(dark)panel(x,y,w,h,z+d,dark)
      if(camera.position.y>v)quad([[x,v,z],[x+w,v,z],[x+w,v,z+d],[x,v,z+d]],color)
    },
    line(points,color,w){
      const p=points.map(([x,y,z])=>[x,up(y),z])
      c.strokeStyle=color;c.lineCap='butt';c.lineJoin='round'
      const k=lens(),far=p.map(q=>depth(...q))
      if(far.every(d=>d>near)){
        c.lineWidth=Math.max(.6,w*k*far.length/far.reduce((a,b)=>a+b))
        c.beginPath();for(const q of p)c.lineTo(...project(...q));c.stroke()
        return
      }
      for(let i=1;i<p.length;i++){
        let [a,b]=[p[i-1],p[i]],[m,n]=[far[i-1],far[i]]
        if(m<near&&n<near)continue
        if(m<near){a=mixed(a,b,(near-m)/(n-m));m=near}
        if(n<near){b=mixed(b,a,(near-n)/(m-n));n=near}
        c.lineWidth=w*k*2/(m+n)
        c.beginPath();c.moveTo(...project(...a));c.lineTo(...project(...b));c.stroke()
      }
    }
  }
}
function stage(c,place,real){
  drawVenue(place.id,tools(c,real))
  court((x,z,a,b,color)=>shape(c,[[x,0,z],[a,0,z],[a,0,b],[x,0,b]],color),place.mat,place.line)
}
// A picture of any court for the menus, seen from the back of the court.
export function drawPlace(canvas,id,dim=0){
  const keep=[W,H,pad,scale,venue],c=canvas.getContext('2d')
  W=canvas.width;H=canvas.height;pad=0;scale=Math.min(H,W*.85)
  venue=venueOf(id)
  camera.aspect=W/H
  camera.fov=42
  camera.zoom=1
  camera.position.set(0,2.5,12.6)
  camera.lookAt(0,1.7,0)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  hall(c)
  drawNet(c,H*.62)
  if(dim){c.fillStyle='rgba(4,18,32,'+dim+')';c.fillRect(0,0,W,H)}
  ;[W,H,pad,scale,venue]=keep
  if(!W)return
  camera.aspect=W/H
  aimCamera()
}
// How the stands find their place in the picture, whatever the camera.
function sight(c){
  const k=camera.projectionMatrix.elements[5]*H/2
  return {W,H,at:project,metre:(x,y,z)=>k/Math.max(near,depth(x,y,z)),shape:(points,color)=>shape(c,points,color)}
}
// From the usual seat the crowd is part of the still court. It is painted again
// only when somebody in it moves: often during a shout, hardly ever in between.
let brink=0,painted=0
function paintStands(now=performance.now()){
  const c=base
  painted=now
  c.save()
  c.beginPath();c.rect(0,-pad,W,brink+pad);c.clip()
  drawStands(c,sight(c),now,still.matches)
  c.restore()
}
function hall(c){
  if(venue.id!=='arena'){
    stage(c,venue,true)
    c.fillStyle=gradient(c.createRadialGradient(W/2,H*.55,0,W/2,H*.55,Math.max(W,H)*.75),'#0000','#0000','#00081466')
    c.fillRect(0,0,W,H)
    return
  }
  c.fillStyle='#050f1c';c.fillRect(0,0,W,H)
  const {h,panel}=wall,tall=board*1000
  drawStands(c,sight(c),performance.now(),still.matches)
  shape(c,[[-60,0,wall.z],[60,0,wall.z],[60,0,40],[-60,0,40]],'#1a4c70')
  for(let i=-9;i<=9;i++)hang(c,(i-.5)*panel,0,panel+.02,h,284,tall,()=>{
    c.fillStyle=['#1d2a55','#b3261f','#10182f'][Math.abs(i)%3];c.fillRect(0,0,285,tall+1)
    c.translate(142,0)
    c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle'
    if(i%2===0){
      c.font='22px Title';c.fillText('Feather',16,tall/2)
      c.translate(-63,8.5);c.scale(.62,.62);c.fillStyle='#fff'
      c.fill(shuttle)
    }else{c.font='18px Text';c.fillText('Badminton',0,tall/2)}
  })
  court((x,z,a,b,color)=>shape(c,[[x,0,z],[a,0,z],[a,0,b],[x,0,b]],color),'#07917c')
  c.fillStyle=gradient(c.createRadialGradient(W/2,H*.6,0,W/2,H*.6,Math.max(W,H)*.75),'#cdfff30a','#00112400','#00112488')
  c.fillRect(0,0,W,H)
}
// Where the camera stands and what it watches. It stays far enough back to
// show both ends for the whole replay. Once the shot before the winner is on
// its way, it drifts a little lower and closer, never up against the hitter.
export function filmAt({hitter,land,contact,setup=contact-900,from,end},time,p){
  const side=hitter.x>0?-1:1
  const first=Math.min(setup+150,contact-450)
  const push=ease((time-first)/Math.max(1,contact-first)),after=ease((time-contact)/Math.max(1,end-contact))
  const at=mixed([side*4.4,4.6,13.2],[side*(3.5-.7*after),3.9+.5*after,12.1],push)
  const watch=[p.x*.35,1+Math.min(3,p.y)*.25,p.z*.2-.6]
  const point=[(hitter.x+land.x)*.22,1.05,(hitter.z+land.z)*.2-.4]
  return {at,look:mixed(watch,point,push*.8),zoom:.98+.16*push}
}
// Zoom out just enough to keep everybody, the shuttle and its landing in view.
function fitted(zoom,game,land){
  let edge=0
  const show=(x,y,z)=>{
    vector.set(x,y,z).project(camera)
    edge=Math.max(edge,Math.abs(vector.x),Math.abs(vector.y))
  }
  for(const a of [game.player,game.partner?.player])if(a){show(a.x,0,a.z);show(a.x,1.9+a.jump,a.z)}
  for(const a of [game.bot,game.rival?.player])if(a){show(-a.x,0,-a.z);show(-a.x,1.9+a.jump,-a.z)}
  show(land.x,0,land.z)
  show(game.p.x,Math.min(game.p.y,6),game.p.z)
  return Math.max(.6,Math.min(1,.93/edge))*zoom
}
export function drawReplay(c,game,view,calm=false,behind=false){
  let {clip,time}=view
  if(behind){
    const turn=({x,z})=>({x:-x,z:-z})
    game=otherEnd(game,preferences.skins,preferences.rackets)
    clip={...clip,hitter:turn(clip.hitter),land:turn(clip.land)}
  }
  if(calm){draw(c,game);return}
  const {at,look,zoom}=filmAt(clip,time,game.p)
  camera.position.set(...at)
  camera.lookAt(...look)
  camera.zoom=zoom
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  camera.zoom=fitted(zoom,game,clip.land)
  camera.updateProjectionMatrix()
  film=clip.hitter
  try{draw(c,game)}finally{film=null;aimCamera()}
}
// Everyone's clothes and racket, whichever side of the net they are on.
function outfit(game,id){
  const i=id==='bot'||id==='rival'?1:0
  const own=id==='player'?game.watching||game.school?game:{}:id==='bot'?{skin:game.friendSkin,racket:game.friendRacket}:game[id]||{}
  return [own.skin??preferences.skins[i],own.racket??preferences.rackets[i]]
}
// The end of a match: the winners up close, in front of the net and the stands,
// with the losing side behind them. `view` comes from finale.js.
const distance=5.4
export function drawFinale(c,game,view,calm=false){
  const {since,out,cut}=view,many=view.winners.length>1,wide=W/H
  const {near:close,low,turn}=calm?{near:1,low:.2,turn:0}:filmed(view)
  // Come in from further back, then keep creeping closer.
  const arrive=calm?1:ease(since/1.1),frame=close*(1.5-.5*arrive)*(calm?1:1-.03*Math.min(1,since/12))
  let tall=Math.max(2.75,(many?3.2:2.1)/wide)*frame,angle=turn+(calm?0:.16*(1-arrive)),look=[0,1.05+.06*low,3],up=1.75-1.25*low
  // The losers stand a little behind, as far out as still fits.
  const room=Math.min(1,tall/frame*wide/2*(distance+2.2)/distance*.64/1.9)
  const losers=view.losers.map((id,i)=>{const g=suffer(view,i);return {id,g:{...g,x:g.x*room}}})
  if(cut>=0){
    // One shot for them alone, before the score. Follow the last of them.
    const {g}=losers.at(-1),runs=!!g.fire
    tall=Math.max(runs?2.9:2.35,(runs?3.4:2.1)/wide)*(calm?1:1-.05*Math.min(1,cut/2.4))
    const down=g.kind==='splat'?1:g.topple>0?ease(g.topple/.5):0
    look=[runs?0:g.x+.5*g.tumble*down,.95-.3*down,.8];angle=calm?0:-.10;up=.75
  }
  camera.fov=360/Math.PI*Math.atan(tall/2/distance)
  camera.zoom=1
  camera.position.set(look[0]+distance*Math.sin(angle),up,look[2]+distance*Math.cos(angle))
  camera.lookAt(...look)
  // Make room for the score: beside them, or below on an upright screen.
  if(out>=0){
    const k=calm?1:ease(out/.7)
    camera.setViewOffset(W,H,wide>1?.19*W*k:0,wide>1?0:.20*H*k,W,H)
  }
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const lights=ceremony({view:{...view,spot:cut>=0?[look[0],.8]:[0,3]},W,H,project,calm}),heads=[]
  const person=(to,id,a)=>{const [skin,racket]=outfit(game,id);return player(to,project,a,since,true,skin,false,racket)}
  const lefty=id=>!!(id==='player'||id==='bot'?game[id]:game[id]?.player)?.lefty
  const dressed=(id,{x,z,jump=0,facing=0,tumble,kind,at,ends})=>({...athlete(x,z),lefty:lefty(id),jump,facing,tumble,cheer:{kind,t:Math.max(.001,at),ends}})
  c.save()
  try{
    lights.shake(c)
    hall(c)
    drawOfficials(c,project,game,venue.chair,o=>depth(o.x,1,o.z)>5.6)
    drawNet(c,10.8*H*distance/tall/Math.max(near,depth(0,1,0)))
    lights.behind(c)
    for(const {id,g} of losers)lights.loser(c,dressed(id,g),g,(to,a)=>person(to,id,a))
    const cast=cut>=0?[]:view.winners.map((id,i)=>({id,i,p:perform(view,i)})).sort((a,b)=>a.p.z-b.p.z)
    for(const {id,i,p} of cast){
      const {head,s}=person(c,id,dressed(id,p))
      heads.push([head,s,many&&i?1:-1])
    }
    lights.front(c,heads)
  }finally{
    c.restore()
    camera.clearViewOffset()
    aimCamera()
  }
}
export function draw(c,game){
  const {clock,phase,path,tick,toss}=game
  // How much bigger things look than from the usual seat, by distance.
  const closer=(x,y,z)=>20.1*camera.zoom/Math.max(near,depth(x,y,z))
  // Nobody but the hitter may stand in front of the lens.
  const seen=a=>!film||depth(a.x,1,a.z)>(Math.hypot(a.x-film.x,a.z-film.z)<.9?1.7:3.6)
  const net=()=>{
    if(!film)c.drawImage(mesh.canvas,0,-pad,W,H+pad)
    else if(depth(0,1,0)>near+.4&&depth(3.1,1,0)>near&&depth(-3.1,1,0)>near)drawNet(c,scale*closer(0,1,0))
  }
  const p=toss?shuttleAt(toss,tosserOf(game)):game.p
  // Whoever clears the shuttle to decide the serve swings for real.
  const body=(a,who)=>toss?.by===who?tossBody(a,toss.t):a
  const aids=game.replay?{trail:true}:game.tutorial?aidDefaults:preferences.aids
  const flying=phase==='incoming'||phase==='outgoing'
  const trail=!aids.trail||phase==='rest'||phase==='over'?[]:path.slice(Math.max(0,tick-9),tick+1)
  // Smoothly follow the top of a high clear without changing the court projection.
  const py=project(p.x,p.y,p.z)[1]
  const t=Math.max(0,Math.min(1,(.22*H-py)/(.27*H)))
  // Everyone on court, in the places they are drawn. `mate` is which side a
  // teammate stands on, for a shrug in their direction.
  const beside=(pair,r)=>{const other=pair.find(o=>o!==r);return other?other.player.x-r.player.x:0}
  const called=game.names||{}
  const rivals=[{player:body(game.bot,'bot'),skin:game.friendSkin,racket:game.friendRacket,name:called.bot,id:'bot'}]
  if(game.rival)rivals.push({...game.rival,name:called.rival,id:'rival'})
  const ours=[{id:'player',player:body(game.player,'player'),...(game.watching?{skin:game.skin,racket:game.racket,name:called.player}:{skin:game.school&&game.skin,name:game.online&&preferences.name})}]
  if(game.partner){
    ours.push({...game.partner,player:body(game.partner.player,'partner'),name:called.partner,id:'partner'})
    ours.sort((a,b)=>a.player.z-b.player.z)
  }
  const people=[...rivals.sort((a,b)=>b.player.z-a.player.z).map(r=>({r,a:{...faceCourt(r.player),mate:beside(rivals,r)},far:true})),
    ...ours.map(r=>({r,a:{...r.player,mate:beside(ours,r)},far:false}))]
  for(const p of people)Object.assign(p,{id:p.r.id,skin:p.r.skin??preferences.skins[p.far?1:0],racket:p.r.racket??preferences.rackets[p.far?1:0]})
  const person=({a,far,skin,racket})=>player(c,project,a,clock,far,skin,false,racket)
  c.save()
  if(film)hall(c)
  else{
    c.translate(0,Math.round(pad*.73*t*t*(3-2*t)))
    const now=performance.now()
    if(venue.id==='arena'&&now-painted>(busy(now)?still.matches?400:62:900))paintStands(now)
    follow(c,game,p)
    c.drawImage(base.canvas,0,-pad,W,H+pad)
  }
  const area=(x,z,u,v,color)=>film?shape(c,[[x,0,z],[u,0,z],[u,0,v],[x,0,v]],color):line(c,[[x,z],[u,z],[u,v],[x,v]].map(([x,z])=>project(x,0,z)),color,0,true)
  // Singles ignores the side lanes, so shade everything that counts as out.
  if(!game.doubles)for(const i of [-1,1])area(i*2.6,-6.7,i*3.05,6.7,venue.id==='arena'?'#04243a8c':'#0424384d')
  if(phase==='serve'&&game.player.serviceSide&&!game.server)
    area(0,-1.98,-game.player.serviceSide*(game.doubles?3.05:2.59),game.doubles?-5.94:-6.7,venue.id==='ateneo'?'#ffd95c99':'#fff5c84d')
  if(phase==='serve'&&aids.aim&&!game.replay)serveMarks(c,game)
  const [a,b]=project(p.x,0,p.z)
  const [x,y]=project(p.x,p.y,p.z)
  if(game.match&&!game.tutorial)drawOfficials(c,project,toss?Object.create(game,{p:{value:p}}):game,venue.chair,film&&(o=>depth(o.x,1,o.z)>7))
  for(const p of people)if(p.far&&seen(p.a))person(p)
  if(game.lessonTarget){
    spotlight(c,{...game.lessonTarget,walk:true},game.player)
  }
  if((phase==='incoming'||game.doubles&&phase==='cover')&&!game.fault&&!game.replay){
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
    if((!game.doubles||game.claim&&game.partner?.bot)&&aids.stance){
      if(game.tutorial)spotlight(c,{...game.guide,walk:!game.beginner},game.player)
      else ring(c,game.guide.x,game.guide.z,'#7dff8a',game.beginner?.42:.31)
    }
    if(game.aimDrill){
      const side=game.aimDrill===-1?-1:1
      const z=side<0?-dropDepth(1,false):-clearDepth(1,false)
      const start=project(0,.05,z+1),end=project(side*2.28,.05,z)
      const r=scale*.014
      line(c,[start,end],'#ffda6d',scale*.004)
      line(c,[[end[0]-side*r*1.4,end[1]-r*.65],end,[end[0]-side*r,end[1]+r]],'#ffda6d',scale*.004)
      ring(c,side*2.28,z,'#ffda6d',.38)
    }
    if(aids.aim&&(game.shot!==null||game.beginner&&!game.aimDrill)){
      const targetX=game.aim.x?game.aim.x*aimWidth(game.doubles):game.beginner?0:(game.spot?.x??game.guide.x)
      const targetZ=game.netOnly&&game.shot===2?.78:game.shot===null?3.4:[clearDepth(1,false),5.2,dropDepth(1,false),4.2][game.shot]
      const depth=Math.max(.58,Math.min(deepest,targetZ+game.aim.z*(game.shot===2?.45:1.15)))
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
  if(!p.lying){c.fillStyle='#00182d66';c.beginPath();c.ellipse(a,b,scale*.014*(film?closer(p.x,0,p.z):1),scale*.005*(film?closer(p.x,0,p.z):1),0,0,7);c.fill()}
  if(p.z>=0)net()
  for(const o of people)if(!o.far&&seen(o.a)&&p.z>=o.a.z)person(o)
  if(trail.length>1){
    const path=trail.map(t=>project(t.x,t.y,t.z))
    const g=gradient(c.createLinearGradient(...path[0],x,y),chance(game)?'#ff9a3c00':'#fffffa00',chance(game)?'#ffb13c':'#fffffaca')
    line(c,path,g,scale*(film?.0035*closer(p.x,p.y,p.z):chance(game)?.007:.003))
  }
  if(p.lying)drawLying(c,project,p,scale)
  else{
  c.save();c.translate(x,y)
  const [u,v]=project(p.x+p.vx*.005,p.y+p.vy*.005,p.z+p.vz*.005)
  c.rotate(p.vx||p.vy?Math.atan2(v-y,u-x)-Math.PI/2:-.54)
  const size=scale*.00122*(film?closer(p.x,p.y,p.z):18.3/(18.3-p.z))
  c.scale(size,size)
  c.shadowColor='#001325aa';c.shadowBlur=4
  line(c,[[-9,-13],[-4,3],[4,3],[9,-13],[5,-11],[3,-14],[0,-12],[-3,-14],[-5,-11]],'#fff',0,true)
  c.shadowBlur=0
  for(const i of [-1,0,1])line(c,[[i*4,-12],[i*2,2]],'#b5c9d0',.8)
  c.fillStyle='white';c.beginPath();c.arc(0,5,4,0,7);c.fill()
  c.fillStyle='#182438';c.fillRect(-4,2,8,2)
  c.restore()
  }
  if(p.z<0)net()
  for(const o of people)if(!o.far&&seen(o.a)&&p.z<o.a.z)person(o)
  // Names float above everyone else in an online match.
  const tag=(name,x,y,z)=>{
    if(!name||name==='Bot')return
    const [u,v]=project(x,y,z)
    c.save()
    c.font='700 '+Math.max(11,scale*.017)+'px Text'
    c.textAlign='center';c.textBaseline='bottom'
    c.lineWidth=4;c.lineJoin='round';c.strokeStyle='#0f1523e6';c.strokeText(name,u,v)
    c.fillStyle='#fff';c.fillText(name,u,v)
    c.restore()
  }
  if(game.names&&!film){
    for(const {r,a,far} of people)if(far)tag(r.name,a.x,a.jump+1.86,a.z)
    if(game.watching)tag(called.player,game.player.x,game.player.jump+1.99,game.player.z)
    if(game.partner)tag(game.names.partner,game.partner.player.x,game.partner.player.jump+1.99,game.partner.player.z)
  }
  // Last, so the net never hides who you are.
  if(game.partner&&!film&&!game.watching){
    const [mx,my]=project(game.player.x,game.player.jump+1.99,game.player.z)
    const d=scale*.012
    line(c,[[mx-d,my-d],[mx+d,my-d],[mx,my+d*.55]],'#fff',0,true)
    c.font='700 '+Math.max(11,scale*.019)+'px Text'
    c.textAlign='center';c.textBaseline='bottom'
    c.fillStyle='#fff'
    c.fillText('You',mx,my-d*1.5)
    c.textAlign='start'
  }
  if(aids.meters&&flying){
    const size=Math.max(12,scale*.018)
    c.font=size+'px Text'
    const label=Math.max(0,p.y).toFixed(1)+' m'
    const width=c.measureText(label).width+size
    const left=x+size*1.6+width<W?x+size*1.6:x-size*1.6-width
    c.fillStyle='#0f1523e6'
    c.beginPath()
    c.roundRect(left,y-size*.8,width,size*1.6,size*.4)
    c.fill()
    c.fillStyle='#fff'
    c.textBaseline='middle'
    c.fillText(label,left+size*.5,y)
  }
  c.restore()
}
