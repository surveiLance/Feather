// The crowd in the Feather stadium. Everybody in the stands is drawn in code, like
// the players: two dozen people, each in a few poses, kept as one small picture.
// Seats stand in court space, so the rows line up from every camera.
import {surprise} from './own.js'
import {dressUp} from './parts.js'
import {drawFront} from './originals.js'

// ---- The seats ----
export const rows=12
export const front={z:-10.55,y:.12,deep:.8,rise:.46}
const gap=.64,half=33,aisles=[-15.4,-5.1,5.1,15.4]
// The same crowd for everybody, every time.
const scatter=seed=>()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
export const looks=24
export const seats=(()=>{
  const random=scatter(56),all=[]
  for(let row=rows-1;row>=0;row--)for(let i=-half;i<=half;i++){
    const x=(i+(row%2)/2)*gap
    if(aisles.some(a=>Math.abs(a-x)<.56))continue
    // Fuller near the court, with a few empty seats further up.
    if(random()<.04+.016*row)continue
    const beside=all.at(-1)
    let look=Math.floor(random()*looks)
    if(beside&&beside.look%(looks/2)===look%(looks/2))look=(look+5)%looks
    all.push({row,x:x+(random()-.5)*.07,y:front.y+row*front.rise,z:front.z-row*front.deep,look,
      // How easily they join in, how soon, how fast they clap, and how they shout.
      keen:random(),late:random(),pace:3+1.5*random(),way:random(),size:.95+.1*random(),turn:random()})
  }
  return all
})()

// ---- What they are doing ----
export const poses={sit:0,fold:1,up:2,call:3,open:4,shut:5,high:6,highShut:7}
const shouted={at:-1e9,level:0},clapped={at:-1e9,level:0}
const clock=()=>performance.now()
const join=(o,level,now)=>{
  if(!(level>0))return
  // A smaller moment never cuts a bigger one short.
  const left=o.level*Math.max(0,1-(now-o.at)/1400)
  if(level<left)return
  o.at=now;o.level=Math.min(1,level)
}
export const stirred={
  shout:(level,now=clock())=>join(shouted,level,now),
  clap:(level,now=clock())=>join(clapped,level,now),
  settle(){shouted.at=clapped.at=-1e9}
}
const shoutLength=level=>620+720*level,clapLength=level=>1500+2300*level
export const busy=(now=clock())=>now-shouted.at<shoutLength(1)+500||now-clapped.at<clapLength(1)+850
// The pose of one person, and how far they are out of their seat, in metres.
export function pose(s,now=clock(),calm=false){
  const since=now-shouted.at-s.late*190,level=shouted.level
  if(s.keen<.3+.75*level&&since>=0&&since<shoutLength(level)*(.75+.35*s.way)){
    const t=since/1000,stand=Math.min(1,t/.13)
    return {pose:s.way<.62?poses.up:poses.call,lift:(level>.5?.17:.07)*stand+(calm?0:.05*level*Math.abs(Math.sin(t*(8+3*s.way))))}
  }
  const clapping=now-clapped.at-s.late*420,loud=clapped.level
  if(s.keen<.34+.72*loud&&clapping>=0&&clapping<clapLength(loud)*(.6+.5*s.way)){
    const over=loud>.55&&s.way>.62,shut=calm||(clapping/1000*s.pace+s.turn)%1<.42
    return {pose:over?shut?poses.highShut:poses.high:shut?poses.shut:poses.open,lift:loud>.7&&s.keen<.5?.15:0}
  }
  // Now and then somebody moves in their seat.
  return {pose:(Math.floor(now/(5200+4000*s.turn)+s.late*9)*7+s.look)%3===0?poses.fold:poses.sit,lift:0}
}

// ---- Drawing them once ----
const ink='#0a1422',grain=92,cell={w:1.12,h:1.84,foot:.06}
const cw=Math.round(cell.w*grain),ch=Math.round(cell.h*grain)
// Elbow and hand of the right arm, and of the left when it does something else.
const arms=[
  [[[.27,-.69],[.13,-.47]]],
  [[[.27,-.7],[-.07,-.73]],[[-.27,-.71],[.06,-.67]]],
  [[[.37,-1.06],[.34,-1.40]],[[-.36,-1.09],[-.30,-1.44]]],
  [[[.37,-1.05],[.36,-1.40]],[[-.34,-.84],[-.13,-1.02]]],
  [[[.29,-.74],[.17,-.84]]],
  [[[.26,-.73],[.035,-.86]]],
  [[[.35,-1.13],[.20,-1.50]]],
  [[[.31,-1.15],[.035,-1.55]]]
]
const moods=['calm','calm','shout','shout','joy','joy','joy','joy']
function person(c,kit,k,n){
  const limb=(points,w,color)=>{
    c.beginPath();for(const p of points)c.lineTo(...p)
    c.lineCap=c.lineJoin='round'
    c.strokeStyle=ink;c.lineWidth=w+.034;c.stroke()
    c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  const skin=kit.skin[1],[,pants,lit]=kit.shorts
  for(const i of [-1,1]){
    limb([[i*.15,-.40],[i*.16,-.05]],.13,pants)
    limb([[i*.10,-.50],[i*.15,-.41]],.17,lit)
  }
  // Body, with a softer side away from the lights.
  const cloth=c.createLinearGradient(-.24,0,.24,0)
  cloth.addColorStop(0,kit.shade);cloth.addColorStop(.35,kit.color);cloth.addColorStop(.7,kit.light);cloth.addColorStop(1,kit.color)
  c.beginPath();c.moveTo(-.10,-1.0);c.quadraticCurveTo(-.24,-.98,-.235,-.84);c.lineTo(-.20,-.47);c.quadraticCurveTo(0,-.42,.20,-.47);c.lineTo(.235,-.84);c.quadraticCurveTo(.24,-.98,.10,-1.0);c.closePath()
  c.strokeStyle=ink;c.lineWidth=.034;c.lineJoin='round';c.stroke();c.fillStyle=cloth;c.fill()
  c.save();c.clip();c.fillStyle=kit.art.a
  if(n%4===1)c.fillRect(-.3,-.80,.6,.10)
  else if(n%4===2){c.fillRect(-.3,-.84,.6,.05);c.fillRect(-.3,-.72,.6,.05);c.fillRect(-.3,-.60,.6,.05)}
  else if(n%4===3){c.beginPath();c.moveTo(-.3,-1.05);c.lineTo(-.02,-1.05);c.lineTo(.3,-.5);c.lineTo(.1,-.4);c.closePath();c.fill()}
  c.restore()
  limb([[0,-1.02],[0,-.97]],.10,kit.skin[0])
  const reach=arms[k],pair=[reach[0],reach[1]||reach[0].map(([x,y])=>[-x,y])]
  const arm=([elbow,hand],side)=>{
    const shoulder=[side*.195,-.91],cuff=[shoulder[0]+(elbow[0]-shoulder[0])*.72,shoulder[1]+(elbow[1]-shoulder[1])*.72]
    limb([shoulder,elbow,hand],.082,skin)
    limb([shoulder,cuff],.125,kit.color)
    c.beginPath();c.arc(...hand,.052,0,7);c.strokeStyle=ink;c.lineWidth=.03;c.stroke();c.fillStyle=skin;c.fill()
  }
  const head=()=>{
    c.save();c.translate(0,-1.17);if(k===poses.fold)c.rotate(n%2?.05:-.05)
    c.scale(.33/280,.33/280)
    drawFront(c,{...kit,at:'fan'},moods[k])
    c.restore()
  }
  // Raised arms pass behind the face, the others in front of the body.
  const raised=k===poses.up||k===poses.high||k===poses.highShut
  if(raised){arm(pair[0],1);arm(pair[1],-1);head()}
  else{head();arm(pair[1],-1);arm(pair[0],1)}
  if(k===poses.up&&n%6===0){
    // A scarf in the club's red, held up high.
    c.beginPath();c.moveTo(-.33,-1.50);c.quadraticCurveTo(0,-1.43,.36,-1.47);c.lineTo(.35,-1.34);c.quadraticCurveTo(0,-1.30,-.32,-1.37);c.closePath()
    c.strokeStyle=ink;c.lineWidth=.03;c.stroke();c.fillStyle='#d92d27';c.fill()
    c.fillStyle='#fff';c.fillRect(-.14,-1.425,.28,.045)
  }
}
// Everyday clothes, mostly dark hair, and only now and then a bright shirt.
export function crowd(){
  const random=scatter(21),any=list=>list[Math.floor(random()*list.length)],hair=[3,16,5,17,1,19,13,18,6,22,9,20,4,15,11,21,2,16,12,17,8,14,0,20]
  const shirts=[8,0,9,15,6,13,1,14,15,9,13,8,15,14,5,0,14,7,9,15,13,9,11,2]
  return Array.from({length:looks},(_,i)=>{
    const p=surprise('Fan',random)
    return dressUp({...p,hair:hair[i],hairColor:random()<.85?any([0,0,1,1,2]):any([3,4,6]),skin:any([1,2,2,3,3,4,4,5,6]),shirt:shirts[i],shorts:any([9,15,14,9]),beard:hair[i]<15?p.beard:0,glasses:random()<.72?0:any([1,2,3])},'fan'+i)
  })
}
let sheet=null
export function picture(){
  if(sheet)return sheet
  sheet=document.createElement('canvas')
  sheet.width=cw*looks;sheet.height=ch*moods.length
  const c=sheet.getContext('2d')
  crowd().forEach((kit,n)=>moods.forEach((_,k)=>{
    c.save();c.beginPath();c.rect(n*cw,k*ch,cw,ch);c.clip()
    c.translate((n+.5)*cw,(k+1)*ch-cell.foot*grain);c.scale(grain,grain)
    person(c,kit,k,n)
    c.restore()
  }))
  return sheet
}

// ---- The stands ----
// `see` says where a place in the hall is in the picture: at(x,y,z), how many
// pixels a metre is there, and how to fill a shape.
const back=front.z-rows*front.deep,rim=front.y+rows*front.rise
export function drawStands(c,{W,H,at,metre,shape},now=clock(),calm=false){
  const wide=46,bar=(y,h,z,color)=>shape([[-wide,y,z],[wide,y,z],[wide,y+h,z],[-wide,y+h,z]],color)
  // The dark hall above, with rows of lights under the roof.
  bar(0,24,back-1,'#060d19')
  bar(rim+2.1,4.6,back-.95,'#0a1526')
  // A lit edge along the top of the seats.
  bar(rim,1.15,back-.5,'#0d1930')
  bar(rim+1.15,.42,back-.5,'#7f1d1a')
  bar(rim+1.3,.12,back-.5,'#e5433a')
  const people=picture(),k=c.imageSmoothingQuality
  c.imageSmoothingQuality='medium'
  let n=0
  for(let row=rows-1;row>=0;row--){
    const y=front.y+row*front.rise,z=front.z-row*front.deep,a=at(-wide,y,z),m=metre(0,y,z)
    // The step, and the backs of the seats as one band.
    bar(y-front.rise,front.rise,z+.42,'#0b1629')
    bar(y,.05,z+.42,'#22375a')
    bar(y+.34,.46,z-.12,'#1c3a70');bar(y+.76,.05,z-.12,'#3b62a8')
    for(const x of aisles)shape([[x-.5,y-.3,z-.1],[x+.5,y-.3,z-.1],[x+.5,y+.9,z-.1],[x-.5,y+.9,z-.1]],'#122036')
    for(const x of aisles)shape([[x-.5,y,z+.42],[x+.5,y,z+.42],[x+.5,y+.07,z+.42],[x-.5,y+.07,z+.42]],'#5b7396')
    for(;n<seats.length&&seats[n].row===row;n++){
      const s=seats[n],[u,v]=at(s.x,s.y,s.z),w=cell.w*m*s.size,h=cell.h*m*s.size
      if(u<-w||u>W+w||v<-h||v-h>H*1.3)continue
      const p=pose(s,now,calm)
      c.drawImage(people,s.look*cw,p.pose*ch,cw,ch,u-w/2,v-h+(cell.foot-p.lift)*m,w,h)
    }
  }
  c.imageSmoothingQuality=k
  // The lights are on the court: the further up, the darker.
  const top=at(0,rim+.4,back)[1],low=at(0,front.y+.6,front.z)[1],g=c.createLinearGradient(0,top,0,low)
  g.addColorStop(0,'#050e1ce0');g.addColorStop(.5,'#061324a6');g.addColorStop(1,'#07182a73')
  c.fillStyle=g;c.fillRect(-1,Math.min(-H,top-H),W+2,low-Math.min(-H,top-H)+H*.2)
  for(let x=-30;x<=30;x+=5){
    shape([[x-1.3,rim+5.2,back-.9],[x+1.3,rim+5.2,back-.9],[x+1.3,rim+5.42,back-.9],[x-1.3,rim+5.42,back-.9]],'#c9dcf5')
    shape([[x-1.5,rim+5.05,back-.91],[x+1.5,rim+5.05,back-.91],[x+1.5,rim+5.57,back-.91],[x-1.5,rim+5.57,back-.91]],'#8fb4e633')
  }
}
