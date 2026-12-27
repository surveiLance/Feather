// The last stand, a finish for the winners: down on the knees, visor off, and a
// beam across the whole room. ceremony.js puts it together.
import {stand} from './emotes.js'
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const ease=t=>t*t*(3-2*t)
const rise=(t,from,time)=>ease(clamp((t-from)/time))
const calm=matchMedia('(prefers-reduced-motion:reduce)')
const {blast,fade,done}=stand

// Where the beam points across the room: straight on, then to both walls.
const sweep=[[0,0],[.15,0],[.55,-1],[1.2,1],[1.5,.15],[1.7,0]]
function aimAt(t){
  const s=t-blast,i=sweep.findIndex(p=>p[0]>s)
  if(i<=0)return i?sweep.at(-1)[1]:0
  const [a,from]=sweep[i-1],[b,to]=sweep[i]
  return from+(to-from)*ease((s-a)/(b-a))
}
const sheet=document.createElement('canvas'),brush=sheet.getContext('2d')
function layer(w,h){
  if(sheet.width<w)sheet.width=w
  if(sheet.height<h)sheet.height=h
  brush.setTransform(1,0,0,1,0,0)
  brush.globalAlpha=1;brush.globalCompositeOperation='source-over'
  brush.clearRect(0,0,w,h)
  return brush
}
function glow(c,x,y,r,...colors){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill()
}
// Layers of light from a soft red haze to a white-hot core.
const light=[[3.6,'255,22,8',.13],[2.2,'255,30,12',.30],[1.3,'255,62,30',.72],[.62,'255,214,190',.95],[.30,'255,255,250',1]]
function beam(c,[x,y],[u,v],from,to,power,t){
  const angle=Math.atan2(v-y,u-x),nx=-Math.sin(angle),ny=Math.cos(angle)
  c.save()
  c.globalCompositeOperation='lighter'
  light.forEach(([size,color,alpha],i)=>{
    const k=size*power*(1+.05*Math.sin(t*61+i*2)),a=from*k,b=to*k
    c.fillStyle='rgba('+color+','+alpha*power+')'
    c.beginPath();c.moveTo(x+nx*a,y+ny*a)
    c.quadraticCurveTo(x+(u-x)*.10+nx*(a+(b-a)*.30),y+(v-y)*.10+ny*(a+(b-a)*.30),u+nx*b,v+ny*b)
    c.lineTo(u-nx*b,v-ny*b)
    c.quadraticCurveTo(x+(u-x)*.10-nx*(a+(b-a)*.30),y+(v-y)*.10-ny*(a+(b-a)*.30),x-nx*a,y-ny*a)
    c.closePath();c.fill()
  })
  glow(c,x,y,from*7*power,'rgba(255,235,220,.95)','rgba(255,60,30,.5)','rgba(255,20,0,0)')
  c.restore()
}
function embers(c,x,y,spread,height,size,t,count,seed=0){
  c.save();c.globalCompositeOperation='lighter'
  for(let i=0;i<count;i++){
    const n=Math.sin((i+seed)*127.1)*43758.5453,r=n-Math.floor(n),k=(t*(.45+.5*r)+r*7)%1
    c.fillStyle='rgba(255,'+Math.round(90+110*r)+',40,'+(1-k)*.9+')'
    c.beginPath();c.arc(x+spread*(2*((r*13.7)%1)-1)+spread*.18*Math.sin(t*5+i),y-height*k,size*(.5+r)*(1-.6*k),0,7);c.fill()
  }
  c.restore()
}
export function smoke(c,x,y,width,height,size,t,strength,seed=0){
  for(let i=0;i<5;i++){
    const k=(t*.55+i/5+Math.abs(seed)*.37)%1
    c.fillStyle='rgba(38,34,40,'+.42*strength*Math.sin(Math.PI*k)+')'
    c.beginPath();c.arc(x+width*(i/4-.5)+size*.8*Math.sin(t*1.7+i*2+seed),y-height*k,size*(.45+.9*k),0,7);c.fill()
  }
}

// Straight out at whoever is watching.
export function glare(c,head,s,t,w,h){
  const fire=rise(t,blast-.02,.12)*(1-rise(t,fade,done-fade))
  if(fire<=.01)return
  const aim=aimAt(t)
  beam(c,[head[0],head[1]-s*.004],[w/2+aim*w*.8,h*1.25],s*.05,s*.36,fire,t)
}
// Going over like a burnt tree, with a small bounce at the end.
export const topple=t=>{const drop=clamp(t/.36),bounce=clamp((t-.36)/.2);return 1.5*drop*drop-.12*Math.sin(Math.PI*bounce)}
// Someone covered in soot: two eyes blinking out of it, smoke, and the last embers.
export function charred(c,who,paint,{at:[x,y],s,age,clock,side=1,fall=0}){
  const burn=.94,w=Math.ceil(s*3.4),h=Math.ceil(s*2.75),left=x-w/2,top=y-h+s*.28,b=layer(w,h)
  b.save();b.translate(-left,-top)
  const drawn=paint(b,who)
  b.restore()
  b.globalCompositeOperation='source-atop'
  b.fillStyle='rgba(17,13,17,'+burn+')';b.fillRect(0,0,w,h)
  // Edges still glowing, then ash.
  const heat=Math.exp(-age*2.6)
  if(heat>.03){const g=b.createLinearGradient(0,h,0,0);g.addColorStop(0,'rgba(255,60,10,0)');g.addColorStop(.6,'rgba(255,70,20,'+.75*heat+')');g.addColorStop(1,'rgba(255,190,110,'+.9*heat+')');b.fillStyle=g;b.fillRect(0,0,w,h)}
  b.globalCompositeOperation='source-over'
  // Two eyes blinking out of the soot.
  if(drawn?.front&&age>.25){
    const [hx,hy]=[drawn.head[0]-left,drawn.head[1]-top],shut=age%.62<.10
    for(const i of [-1,1]){
      b.fillStyle='#fff';b.beginPath();b.ellipse(hx+i*s*.052,hy+s*.004,s*.031,shut?s*.004:s*.031,0,0,7);b.fill()
      if(!shut){b.fillStyle='#0b0b10';b.beginPath();b.arc(hx+i*s*.052,hy+s*.008,s*.011,0,7);b.fill()}
    }
  }
  const jolt=calm.matches?0:s*.025*Math.sin(clock*90)*Math.exp(-age*6)
  c.save()
  c.translate(x+jolt,y);c.rotate(fall);c.translate(-x,-y)
  c.drawImage(sheet,0,0,w,h,left,top,w,h)
  c.restore()
  const lie=Math.abs(fall)/1.5
  smoke(c,x+side*lie*s*.8,y-s*(1.35-1.15*lie),s*(.3+1.2*lie),s*1.25,s*.17,clock,burn*rise(age,.15,.4),who.x)
  if(age<1.1)embers(c,x,y-s*.5,s*.5,s*1.4,s*.022,clock,10,who.x*7)
}
