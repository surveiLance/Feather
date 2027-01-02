// Full-body players for the menus. They breathe, and they celebrate when picked.
import {player} from './player.js'
import {athlete} from './opponent.js'
import {kitReady} from './kits.js'
import {cheer,stepCheer} from './celebrate.js'
const calm=matchMedia('(prefers-reduced-motion:reduce)')
const live=new Set()
let last=0
function tick(ms){
  const dt=Math.min(.05,(ms-last)/1000)
  last=ms
  for(const f of live){
    if(!f.canvas.isConnected){live.delete(f);continue}
    if(f.canvas.offsetParent)f.step(dt)
  }
  if(live.size)requestAnimationFrame(tick)
}
export class Figure{
  constructor(canvas,far=true){
    this.canvas=canvas
    this.far=far
    this.body=athlete(0,0)
    this.time=Math.random()*3
    kitReady.then(()=>{
      this.ready=true
      this.wake()
      this.draw()
    })
  }
  // Figures that left the page stop moving. They start again when they are back.
  wake(){
    if(!live.size)requestAnimationFrame(tick)
    live.add(this)
  }
  // A skin of -1 is a surprise: a dark shape with a question mark.
  set(skin,racket,kind,lefty=false){
    const same=this.skin===skin&&this.racket===racket&&this.body.lefty===lefty
    this.body.lefty=lefty
    this.skin=skin;this.racket=racket
    if(kind&&!same)this.play(kind)
    if(this.ready){this.wake();this.draw()}
  }
  play(kind){
    if(calm.matches)return
    this.body.cheer=null
    cheer(this.body,kind)
  }
  step(dt){
    if(calm.matches)return
    const a=this.body
    this.time+=dt
    stepCheer(a,dt)
    a.jump=Math.max(0,a.jump+a.vy*dt)
    a.vy=a.jump?a.vy-9.8*dt:0
    this.draw()
  }
  draw(){
    const {canvas}=this,box=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,2)
    if(!box.width)return
    const w=Math.round(box.width*ratio),h=Math.round(box.height*ratio)
    if(canvas.width!==w)canvas.width=w
    if(canvas.height!==h)canvas.height=h
    const c=canvas.getContext('2d'),hidden=this.skin<0
    c.clearRect(0,0,w,h)
    c.save()
    // 2.5 units leave room for a racket held overhead.
    // `close` is a portrait, for choosing a face.
    const s=h/(this.close?.98:2.5),floor=this.close?h*.47+1.5*s:h*.955
    player(c,(x,y,z)=>[w/2+x*s,floor-y*s+z*s*.03],this.body,this.time,this.far,hidden?2:this.skin,false,Math.max(0,this.racket))
    c.restore()
    if(!hidden)return
    c.save()
    c.globalCompositeOperation='source-atop'
    c.fillStyle='#1a2238'
    c.fillRect(0,0,w,h)
    c.restore()
    c.fillStyle='#fff';c.font=Math.round(s*.62)+'px Title';c.textAlign='center';c.textBaseline='middle'
    c.fillText('?',w/2,h*.955-s*1.02)
  }
}
