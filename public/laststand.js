// The last stand: one player drops to their knees, tears off the visor and
// lets it all out. Everything here follows from that one player's emote, so
// every screen in an online match shows the same thing without extra messages.
import {lastStand,seconds} from './celebrate.js'
import {stand} from './emotes.js'
import {kits} from './kits.js'
import {player} from './player.js'
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const ease=t=>t*t*(3-2*t)
const rise=(t,from,time)=>ease(clamp((t-from)/time))
const calm=matchMedia('(prefers-reduced-motion:reduce)')
const {blast,fade,done,off}=stand
const cutIn=.85,cutOut=blast+.1,up=5.2

// Where the beam points across the room: straight on, then to both walls.
const sweep=[[0,0],[.30,0],[.85,-1],[1.75,1],[2.25,.15],[2.8,0]]
export function aimAt(t){
  const s=t-blast,i=sweep.findIndex(p=>p[0]>s)
  if(i<=0)return i?sweep.at(-1)[1]:0
  const [a,from]=sweep[i-1],[b,to]=sweep[i]
  return from+(to-from)*ease((s-a)/(b-a))
}
// The far end of the beam. It crosses the net from our side, or comes at us.
const target=(near,t)=>near?{x:6.6*aimAt(t),y:2.3+.45*Math.sin(t*2.6),z:-9.6}:{x:4.6*aimAt(t),y:.75,z:8.4}
// When the beam reaches someone. Nobody is out of reach for long.
export function struckAt(hero,who){
  const near=hero.z>0,ahead=near?hero.z-who.z:who.z-hero.z
  if(ahead>.8)for(let t=blast+.08;t<fade-.3;t+=.04){
    const to=target(near,t),k=ahead/Math.abs(to.z-hero.z)
    if(Math.abs(hero.x+(to.x-hero.x)*k-who.x)<.42)return t
  }
  return blast+1.05+.12*Math.abs(who.x-hero.x)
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
function smoke(c,x,y,width,height,size,t,strength,seed=0){
  for(let i=0;i<5;i++){
    const k=(t*.55+i/5+seed*.37)%1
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
// Set up one picture. Returns null when nobody is making a last stand.
export function lastStandScene({people,project,W,H,scale,clock}){
  const hero=lastStand(people.map(p=>p.a))
  if(!hero)return null
  const lead=people.find(p=>p.a===hero),t=hero.cheer.t,near=hero.z>0
  const fire=rise(t,blast-.02,.10)*(1-rise(t,fade,done-fade))
  const dark=rise(t,.2,.7)*(1-rise(t,up-.1,seconds.laser-up+.1))
  const metre=(x,z)=>Math.abs(project(x+1,0,z)[0]-project(x,0,z)[0])
  const eyes=[hero.x,1.23,hero.z+(near?-.12:.12)],still=calm.matches
  const hits=new Map(),name=lead.r.name||kits[lead.skin].name.split(' · ')[0]
  function shine(c){
    if(fire<=.01)return
    const to=target(near,t),from=project(...eyes),s=metre(hero.x,hero.z)
    let end=project(to.x,to.y,to.z),wide=metre(to.x,to.z)*.42
    // Coming at us, it carries on past the edge of the picture.
    if(!near){end=[from[0]+(end[0]-from[0])*1.9,from[1]+(end[1]-from[1])*1.9];wide*=1.9}
    beam(c,from,end,s*.055,wide,fire,t)
    if(near){
      c.save();c.globalCompositeOperation='lighter'
      glow(c,...end,wide*4.6*fire,'rgba(255,240,225,.95)','rgba(255,96,48,.6)','rgba(255,24,0,.2)','rgba(255,0,0,0)')
      c.restore()
      embers(c,end[0],end[1]+wide,wide*4,wide*6,scale*.004,t,16)
    }
  }
  return {
    hero,t,
    // Nobody is left standing to hold the shuttle.
    dropped:t>blast+.3&&t<up+.45,
    shake(c){
      if(still)return
      const k=scale*(.0065*fire+.012*Math.exp(-Math.max(0,t-blast)*7)*(t>blast?1:0)+.0012*rise(t,1.2,.9)*(t<blast?1:0))
      // Pushing in a little keeps the shaking edges out of view.
      const zoom=1+.035*fire
      c.translate(W/2,H/2);c.scale(zoom,zoom);c.translate(k*Math.sin(t*83)-W/2,k*Math.cos(t*71)-H/2)
    },
    // The lights go down. What the beam has touched keeps glowing.
    room(c){
      c.fillStyle='rgba(7,3,10,'+.62*dark+')';c.fillRect(-W,-H,3*W,3*H)
      if(t<blast)return
      const cool=1-rise(t,done,.8)
      if(near){
        const size=metre(0,-9.6)
        for(let at=blast+.05;at<Math.min(t,fade);at+=.06){
          const p=target(true,at),[x,y]=project(p.x,p.y,p.z),heat=Math.exp(-(t-at)*1.5)
          c.fillStyle='rgba(5,2,5,'+.42*cool+')';c.beginPath();c.ellipse(x,y,size*.62,size*.36,0,0,7);c.fill()
          c.save();c.globalCompositeOperation='lighter'
          glow(c,x,y,size*.55,'rgba(255,'+Math.round(60+130*heat)+',30,'+(.10+.5*heat)*cool+')','rgba(255,30,0,0)')
          c.restore()
        }
        for(let i=0;i<5;i++){
          const at=blast+.5+i*.38
          if(t<at)continue
          const p=target(true,at),[x,y]=project(p.x,p.y,p.z)
          smoke(c,x,y,size*.6,size*2.4,size*.34,t,cool*rise(t,at,.4),i)
        }
      }
      if(fire>.01){
        // Red light spilling over the floor under the beam.
        const to=target(near,t),a=metre(hero.x,hero.z)*.5,b=metre(to.x,near?-6.7:7)*1.1
        const [x,y]=project(hero.x,0,hero.z),[u,v]=project(to.x,0,near?-6.7:7)
        c.save();c.globalCompositeOperation='lighter'
        for(const k of [1.15,.95,.75,.55,.35,.18]){
          c.fillStyle='rgba(255,34,10,'+.045*fire+')'
          c.beginPath();c.moveTo(x-a*k,y);c.lineTo(u-b*k,v);c.lineTo(u+b*k,v);c.lineTo(x+a*k,y);c.closePath();c.fill()
        }
        c.restore()
      }
    },
    // Draws someone, and shows what is left of them once the beam has passed.
    cast(c,who,paint,seated=false){
      if(who===hero){
        if(near)shine(c)
        paint(c,who)
        return
      }
      if(!hits.has(who))hits.set(who,struckAt(hero,who))
      const age=t-hits.get(who)
      const back=rise(t,up,.45),burn=.94*rise(age,0,.12)*(1-back)
      if(age<=0||back>=1){paint(c,who);return}
      const s=metre(who.x,who.z),[x,y]=project(who.x,0,who.z),side=who.x>=hero.x?1:-1
      const w=Math.ceil(s*3.4),h=Math.ceil(s*(seated?3.2:2.75)),left=x-w/2,top=y-h+s*.28
      const b=layer(w,h)
      b.save();b.translate(-left,-top)
      const drawn=paint(b,{...who,jump:0,cheer:{kind:'zapped',t:age,ends:up+.45-t+age}})
      b.restore()
      b.globalCompositeOperation='source-atop'
      b.fillStyle='rgba(17,13,17,'+burn+')';b.fillRect(0,0,w,h)
      // Edges still glowing, then ash.
      const heat=Math.exp(-age*2.2)
      if(heat>.03){const g=b.createLinearGradient(0,h,0,0);g.addColorStop(0,'rgba(255,60,10,0)');g.addColorStop(.6,'rgba(255,70,20,'+.75*heat+')');g.addColorStop(1,'rgba(255,190,110,'+.9*heat+')');b.fillStyle=g;b.fillRect(0,0,w,h)}
      b.globalCompositeOperation='source-over'
      // Two eyes blinking out of the soot.
      if(drawn?.front&&age>.3){
        const [hx,hy]=[drawn.head[0]-left,drawn.head[1]-top],shut=age%.62<.10||t>up-.1&&t<up+.05
        b.globalAlpha=1-back
        for(const i of [-1,1]){
          b.fillStyle='#fff';b.beginPath();b.ellipse(hx+i*s*.052,hy+s*.004,s*.031,shut?s*.004:s*.031,0,0,7);b.fill()
          if(!shut){b.fillStyle='#0b0b10';b.beginPath();b.arc(hx+i*s*.052,hy+s*.008,s*.011,0,7);b.fill()}
        }
        b.globalAlpha=1
      }
      // A moment upright, then over like a burnt tree.
      const drop=clamp((age-.85)/.42),bounce=clamp((age-1.27)/.22)
      const fall=seated?0:side*(1.5*drop*drop-.12*Math.sin(Math.PI*bounce))*(1-back)
      const jolt=still?0:s*.025*Math.sin(t*90)*Math.exp(-age*6)
      c.save()
      c.translate(x+jolt,y);c.rotate(fall);c.translate(-x,-y)
      c.drawImage(sheet,0,0,w,h,left,top,w,h)
      c.restore()
      const lie=Math.abs(fall)/1.5
      smoke(c,x+side*lie*s*.8,y-s*(1.35-1.15*lie),s*(.3+1.2*lie),s*1.25,s*.17,t,burn*rise(age,.15,.4),who.x)
      if(age<1.3)embers(c,x,y-s*.5,s*.5,s*1.4,s*.022,t,10,who.x*7)
    },
    // Aimed our way, the beam goes over everything on court.
    front(c){
      if(!near)shine(c)
      if(fire>.01){
        c.save();c.globalCompositeOperation='lighter'
        c.fillStyle='rgba(255,18,4,'+.075*fire+')';c.fillRect(-W,-H,3*W,3*H)
        c.restore()
      }
    },
    // The close-up: visor on, pressure building, visor off.
    closeUp(c){
      if(t>=cutOut){
        const flash=1-rise(t,cutOut,.32)
        if(flash>.01){c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle='rgba(255,'+Math.round(60+120*flash)+','+Math.round(40+110*flash)+','+.85*flash+')';c.fillRect(0,0,W,H);c.restore()}
        return
      }
      const show=rise(t,cutIn,.14)
      if(!show)return
      const build=rise(t,cutIn,off-cutIn),power=rise(t,.9,1),out=rise(t,off,.16)
      const s=Math.min(H*.66,W*.95)*(1+.10*build+.04*out),x=W/2,floor=H*.44+1.2*s
      const jolt=still?0:s*.0035*(build*build+2*out)
      c.save();c.setTransform(1,0,0,1,0,0)
      c.globalAlpha=show
      c.fillStyle='#07050b';c.fillRect(0,0,W,H)
      const eye=[x,H*.44-s*.02]
      glow(c,...eye,Math.max(W,H)*.75,'rgba(176,22,16,'+(.28+.5*power)+')','rgba(84,8,16,'+(.28+.3*power)+')','rgba(7,5,11,0)')
      // Lines of force, turning slowly around the head.
      c.fillStyle='rgba(255,52,34,'+(.05+.10*power)+')'
      for(let i=0;i<26;i++){
        const n=Math.sin(i*91.7)*9341.3,r=n-Math.floor(n),a=i/26*Math.PI*2+(still?0:t*.06)+r*.14,from=s*(.42+.28*r),d=.006+.016*r
        c.beginPath();c.moveTo(eye[0]+Math.cos(a)*from,eye[1]+Math.sin(a)*from)
        for(const q of [-d,d])c.lineTo(eye[0]+Math.cos(a+q)*(W+H),eye[1]+Math.sin(a+q)*(W+H))
        c.closePath();c.fill()
      }
      embers(c,x,H,W*.5,H*.95,s*.007,t,34)
      const b=layer(W,H)
      const pose={...hero,x:0,z:0,jump:0,vx:0,vz:0,feet:undefined,cheer:{kind:'laser',t}}
      const move=[jolt*Math.sin(t*97),jolt*Math.cos(t*79)]
      const {head}=player(b,(u,v)=>[x+u*s+move[0],floor-v*s+move[1]],pose,clock,true,lead.skin,false,lead.racket)
      b.globalCompositeOperation='source-atop'
      b.fillStyle='rgba(9,5,16,'+(.46-.12*power)+')';b.fillRect(0,0,W,H)
      const lit=b.createRadialGradient(head[0],head[1],s*.04,head[0],head[1],s*.95)
      lit.addColorStop(0,'rgba(255,60,34,'+(.10+.30*power)+')');lit.addColorStop(.45,'rgba(255,34,20,'+.26*power+')');lit.addColorStop(1,'rgba(120,8,12,0)')
      b.fillStyle=lit;b.fillRect(0,0,W,H)
      c.drawImage(sheet,0,0,W,H,0,0,W,H)
      c.globalCompositeOperation='lighter'
      if(t<off)glow(c,head[0],head[1]-s*.004,s*(.20+.16*power),'rgba(255,70,40,'+.42*power+')','rgba(255,20,0,0)')
      else{
        for(const i of [-1,1])glow(c,head[0]+i*s*.050,head[1]-s*.004,s*(.045+.16*out),'rgba(255,255,250,1)','rgba(255,96,60,.85)','rgba(255,20,0,0)')
        const burst=rise(t,off+.09,cutOut-off-.09)
        if(burst)glow(c,head[0],head[1],Math.hypot(W,H)*1.1*burst*burst+s*.1,'rgba(255,250,240,1)','rgba(255,120,80,.95)','rgba(255,30,10,'+.8*burst+')','rgba(255,20,0,0)')
      }
      c.globalCompositeOperation='source-over'
      // Film bars, and whose moment this is.
      const bar=H*(W>H?.085:.12)*rise(t,cutIn,.3)
      c.fillStyle='#07050b';c.fillRect(0,0,W,bar);c.fillRect(0,H-bar,W,bar+1)
      const slide=rise(t,cutIn+.08,.3),size=Math.min(H*.052,W*.062),words=name+(name.endsWith('s')?'’':'’s')+' last stand'
      c.font=size+'px Title';c.textBaseline='middle';c.textAlign='left'
      const wide=c.measureText(words).width+size*1.5,y=H-bar-size*1.7
      c.translate(-(1-slide)*wide*1.2,0)
      c.fillStyle='#d92d26';c.beginPath();c.moveTo(0,y-size*.85);c.lineTo(wide+size*.45,y-size*.85);c.lineTo(wide,y+size*.85);c.lineTo(0,y+size*.85);c.closePath();c.fill()
      c.fillStyle='#fff';c.fillText(words,size*.7,y+size*.05)
      c.restore()
    }
  }
}
