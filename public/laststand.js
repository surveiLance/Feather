// The last stand: down on the knees, visor off, and a beam across the whole
// room. Anyone can join in, and beams from both sides meet over the net.
// Everything here follows from the players' emotes alone, so every screen in an
// online match shows the same thing without extra messages.
import {stands} from './celebrate.js'
import {stand} from './emotes.js'
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const ease=t=>t*t*(3-2*t)
const rise=(t,from,time)=>ease(clamp((t-from)/time))
const mix=(a,b,k)=>a+(b-a)*k
const calm=matchMedia('(prefers-reduced-motion:reduce)')
const {blast,fade,done,up}=stand

// Where the beam points across the room: straight on, then to both walls.
const sweep=[[0,0],[.15,0],[.55,-1],[1.2,1],[1.5,.15],[1.7,0]]
export function aimAt(t){
  const s=t-blast,i=sweep.findIndex(p=>p[0]>s)
  if(i<=0)return i?sweep.at(-1)[1]:0
  const [a,from]=sweep[i-1],[b,to]=sweep[i]
  return from+(to-from)*ease((s-a)/(b-a))
}
// The far end of the beam. It crosses the net from our side, or comes at us.
// `dir` mirrors the sweep, so partners firing together cover both walls.
const target=(near,t,dir=1)=>near?{x:6.6*dir*aimAt(t),y:2.3+.45*Math.sin(t*2.6),z:-9.6}:{x:4.6*dir*aimAt(t),y:.75,z:8.4}
// When the beam reaches someone, not counting anything before `after`.
export function struckAt(hero,who,dir=1,after=0){
  const near=hero.z>0,ahead=near?hero.z-who.z:who.z-hero.z
  if(ahead>.8)for(let t=Math.max(blast+.06,after);t<fade-.2;t+=.03){
    const to=target(near,t,dir),k=ahead/Math.abs(to.z-hero.z)
    if(Math.abs(hero.x+(to.x-hero.x)*k-who.x)<.42)return t
  }
  // Nobody is out of reach for long.
  return after>blast?Infinity:Math.min(fade-.2,blast+.7+.1*Math.abs(who.x-hero.x))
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

// A small taste of it for the menus: straight out at whoever is choosing.
export function glare(c,head,s,t,w,h){
  const fire=rise(t,blast-.02,.12)*(1-rise(t,fade,done-fade))
  if(fire<=.01)return
  const aim=aimAt(t)
  beam(c,[head[0],head[1]-s*.004],[w/2+aim*w*.8,h*1.25],s*.05,s*.36,fire,t)
}
// Going over like a burnt tree, with a small bounce at the end.
export const topple=t=>{const drop=clamp(t/.36),bounce=clamp((t-.36)/.2);return 1.5*drop*drop-.12*Math.sin(Math.PI*bounce)}
// Someone covered in soot: two eyes blinking out of it, smoke, and the last embers.
export function charred(c,who,paint,{at:[x,y],s,age,burn=.94,back=0,seated=false,clock,side=1,fall=0}){
  const w=Math.ceil(s*3.4),h=Math.ceil(s*(seated?3.2:2.75)),left=x-w/2,top=y-h+s*.28,b=layer(w,h)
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
    b.globalAlpha=1-back
    for(const i of [-1,1]){
      b.fillStyle='#fff';b.beginPath();b.ellipse(hx+i*s*.052,hy+s*.004,s*.031,shut?s*.004:s*.031,0,0,7);b.fill()
      if(!shut){b.fillStyle='#0b0b10';b.beginPath();b.arc(hx+i*s*.052,hy+s*.008,s*.011,0,7);b.fill()}
    }
    b.globalAlpha=1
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
// What has happened so far: who is down, who just got up, and what is burnt.
const down=new Map(),safe=new Map()
let trail=[],before=0
function forget(){down.clear();safe.clear();trail=[]}
// Set up one picture. Returns null when nobody is making a last stand.
export function lastStandScene({people,project,W,H,scale,clock}){
  const firing=new Set(stands(people.map(p=>p.a)))
  if(!firing.size||clock<before||clock>before+1)forget()
  before=clock
  if(!firing.size)return null
  const heroes=people.filter(p=>firing.has(p.a)).map(({a,id})=>{
    const {t}=a.cheer,near=a.z>0
    return {a,id,t,near,fire:rise(t,blast-.02,.08)*(1-rise(t,fade,done-fade)),
      dir:people.some(p=>p.a!==a&&p.a.z>0===near&&p.a.x>a.x+.05)?1:-1}
  })
  const last=heroes.reduce((a,b)=>b.t<a.t?b:a),still=calm.matches
  const most=near=>Math.max(0,...heroes.filter(h=>h.near===near).map(h=>h.fire))
  const force=near=>heroes.reduce((n,h)=>n+(h.near===near?h.fire:0),0)
  const all=Math.min(1.5,force(true)+force(false))
  // Both sides at once: the beams lock over the net, and more people push harder.
  const clash=ease(Math.min(most(true),most(false)))
  const knot={x:.75*Math.sin(clock*2.3)+.2*Math.sin(clock*7.1),y:1.8+.14*Math.sin(clock*3.7),z:clamp((force(false)-force(true))*1.5,-2.2,2.2)+.4*Math.sin(clock*3.1)}
  const dark=Math.max(...heroes.map(h=>rise(h.t,.05,.45)),down.size?1:0)*(1-rise(last.t,up-.1,.7))
  const metre=(x,z)=>Math.abs(project(x+1,0,z)[0]-project(x,0,z)[0])
  const aim=h=>{
    const to=target(h.near,h.t,h.dir)
    return {x:mix(to.x,knot.x,clash),y:mix(to.y,knot.y,clash),z:mix(to.z,knot.z,clash)}
  }
  for(const h of heroes){
    safe.set(h.id,clock)
    if(!h.near||h.fire<.5||clash>.2)continue
    const p=aim(h),old=trail.at(-1)
    if(trail.length<70&&(!old||Math.hypot(p.x-old.x,p.y-old.y)>.3))trail.push({...p,at:clock})
  }
  // Someone caught by a beam goes down once, and up again when it is over.
  function fallen(id,who){
    let f=down.get(id)
    if(!f){
      const since=clock-(safe.get(id)??-99)
      const hit=clash>.85||heroes.some(h=>h.t<fade&&h.t>=struckAt(h.a,who,h.dir,Math.max(0,h.t-since)))
      if(!hit)return null
      down.set(id,f={at:clock,up:null})
    }
    if(f.up===null&&last.t>=up)f.up=clock
    return f
  }
  function shine(c,h){
    if(h.fire<=.01)return
    const {a,near,fire,t}=h,to=aim(h),s=metre(a.x,a.z)
    const from=project(a.x,1.23,a.z+(near?-.12:.12))
    let end=project(to.x,to.y,to.z),wide=metre(to.x,to.z)*mix(.42,.30,clash)
    // Coming at us, it carries on past the edge of the picture.
    if(!near){
      const far=1+.9*(1-clash)
      end=[from[0]+(end[0]-from[0])*far,from[1]+(end[1]-from[1])*far]
      wide*=far
    }
    beam(c,from,end,s*.055,wide,fire,t)
    if(near&&clash<.5){
      c.save();c.globalCompositeOperation='lighter'
      glow(c,...end,wide*4.6*fire,'rgba(255,240,225,.95)','rgba(255,96,48,.6)','rgba(255,24,0,.2)','rgba(255,0,0,0)')
      c.restore()
      embers(c,end[0],end[1]+wide,wide*4,wide*6,scale*.004,t,16)
    }
  }
  // Where the beams meet: a white-hot knot, throwing sparks.
  function meet(c){
    if(clash<=.02)return
    const [x,y]=project(knot.x,knot.y,knot.z),s=metre(knot.x,knot.z),r=s*(.95+.35*all)*clash*(1+.07*Math.sin(clock*47))
    c.save();c.globalCompositeOperation='lighter'
    glow(c,x,y,r*2.6,'rgba(255,60,26,.55)','rgba(255,24,0,.16)','rgba(255,0,0,0)')
    c.fillStyle='rgba(255,196,160,'+.55*clash+')'
    for(let i=0;i<14;i++){
      const n=Math.sin(i*78.2)*9341.3,k=n-Math.floor(n),a=i/14*Math.PI*2+(still?0:clock*(k>.5?1.6:-1.3)),long=r*(1.1+1.5*k*(.6+.4*Math.sin(clock*23+i*3)))
      c.beginPath();c.moveTo(x+Math.cos(a)*long,y+Math.sin(a)*long)
      for(const q of [-.10,.10])c.lineTo(x+Math.cos(a+q)*r*.3,y+Math.sin(a+q)*r*.3)
      c.closePath();c.fill()
    }
    glow(c,x,y,r,'rgba(255,255,252,1)','rgba(255,226,200,.95)','rgba(255,88,44,.6)','rgba(255,20,0,0)')
    c.restore()
    embers(c,x,y+s*.6,s*1.7,s*2.4,s*.035,clock,26)
  }
  return {
    // Nobody is left standing to hold the shuttle.
    dropped:(down.size>0||heroes.some(h=>h.t>blast+.2))&&last.t<up+.4,
    fires:id=>heroes.some(h=>h.id===id),
    shake(c){
      if(still)return
      const crack=heroes.reduce((n,h)=>n+(h.t>blast?Math.exp((blast-h.t)*7):0),0)
      const k=scale*(.0052*all+.0045*clash+.010*Math.min(1.5,crack)+.0010*Math.max(...heroes.map(h=>h.t<blast?rise(h.t,.3,.5):0)))
      // Pushing in a little keeps the shaking edges out of view.
      const zoom=1+.032*Math.min(1,all)
      c.translate(W/2,H/2);c.scale(zoom,zoom);c.translate(k*Math.sin(clock*83)-W/2,k*Math.cos(clock*71)-H/2)
    },
    // The lights go down. What the beam has touched keeps glowing.
    room(c){
      c.fillStyle='rgba(7,3,10,'+.58*dark+')';c.fillRect(-W,-H,3*W,3*H)
      const cool=1-rise(last.t,done,.7),size=metre(0,-9.6)
      for(const p of trail){
        const [x,y]=project(p.x,p.y,p.z),heat=Math.exp((p.at-clock)*1.7)
        c.fillStyle='rgba(5,2,5,'+.42*cool+')';c.beginPath();c.ellipse(x,y,size*.62,size*.36,0,0,7);c.fill()
        c.save();c.globalCompositeOperation='lighter'
        glow(c,x,y,size*.55,'rgba(255,'+Math.round(60+130*heat)+',30,'+(.10+.5*heat)*cool+')','rgba(255,30,0,0)')
        c.restore()
      }
      for(const [i,p] of trail.entries()){
        if(i%8!==4)continue
        const [x,y]=project(p.x,p.y,p.z)
        smoke(c,x,y,size*.6,size*2.4,size*.34,clock,cool*rise(clock,p.at,.4),i)
      }
      // Red light spilling over the floor under each beam.
      for(const h of heroes){
        if(h.fire<=.01)continue
        const to=aim(h),z=clamp(to.z,-6.7,7),a=metre(h.a.x,h.a.z)*.5,b=metre(to.x,z)*mix(1.1,.8,clash)
        const [x,y]=project(h.a.x,0,h.a.z),[u,v]=project(to.x,0,z)
        c.save();c.globalCompositeOperation='lighter'
        for(const k of [1.15,.95,.75,.55,.35,.18]){
          c.fillStyle='rgba(255,34,10,'+.045*h.fire+')'
          c.beginPath();c.moveTo(x-a*k,y);c.lineTo(u-b*k,v);c.lineTo(u+b*k,v);c.lineTo(x+a*k,y);c.closePath();c.fill()
        }
        c.restore()
      }
      if(clash>.02){
        const [x,y]=project(knot.x,0,knot.z),r=metre(knot.x,knot.z)*2.6
        c.save();c.globalCompositeOperation='lighter';c.translate(x,y);c.scale(1,.36)
        glow(c,0,0,r,'rgba(255,110,60,'+.5*clash+')','rgba(255,30,8,'+.2*clash+')','rgba(255,20,0,0)')
        c.restore()
      }
    },
    // Draws someone, and shows what is left of them once a beam has passed.
    cast(c,who,paint,seated=false,id=who.id){
      const hero=heroes.find(h=>h.id===id),s=metre(who.x,who.z)
      const stood=hero&&down.has(id)?rise(hero.t,0,.3):null
      // Getting back up to fire back.
      if(stood!==null&&stood>=1)down.delete(id)
      const f=hero?down.get(id):fallen(id,who)
      const back=hero?stood??1:f?.up!=null?rise(clock-f.up,0,.4):0
      if(f&&back>=1){down.delete(id);safe.set(id,clock)}
      if(!f||back>=1){
        if(hero?.near)shine(c,hero)
        const drawn=paint(c,who)
        if(hero&&hero.t<blast){
          // Pressure building behind the visor.
          const power=rise(hero.t,.2,.65),[x,y]=drawn?.head||project(who.x,1.23,who.z)
          c.save();c.globalCompositeOperation='lighter'
          glow(c,x,y,s*(.22+.42*power),'rgba(255,96,64,'+.75*power+')','rgba(255,28,8,'+.32*power+')','rgba(255,20,0,0)')
          c.restore()
          embers(c,...project(who.x,0,who.z),s*.55,s*1.5,s*.022,hero.t+who.x,Math.round(12*power),who.x*7)
        }
        return
      }
      const age=clock-f.at,burn=.94*rise(age,0,.12)*(1-back)
      const side=f.side??=who.x>=(heroes.find(h=>h.id!==id)??last).a.x?1:-1
      // A moment upright, then over like a burnt tree.
      charred(c,{...who,jump:0,cheer:{kind:'zapped',t:age,ends:f.up===null&&!hero?age+1:age+.4*(1-back)}},paint,
        {at:project(who.x,0,who.z),s,age,burn,back,seated,clock,side,fall:seated?0:side*topple(age-.45)*(1-back)})
    },
    // Aimed our way, a beam goes over everything on court.
    front(c){
      for(const h of heroes)if(!h.near)shine(c,h)
      meet(c)
      if(all>.01){
        c.save();c.globalCompositeOperation='lighter'
        c.fillStyle='rgba(255,18,4,'+.07*Math.min(1,all)+')';c.fillRect(-W,-H,3*W,3*H)
        c.restore()
      }
    }
  }
}
