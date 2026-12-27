import {hand} from './footwork.js'
// Before an online match someone clears the shuttle straight up. It lands on
// its side, spins, and the cork points at whoever serves first. The host picks
// the side, and every screen replays the same toss from the time alone.
export const hitAt=.5
export const landAt=2.1
export const pointAt=3
export const tossTime=3.9
export const countTime=1.7
const ground=.05,spot={x:-1.5,z:1.35},contact=[.42,1.02,-.40]
export const flip=()=>globalThis.crypto.getRandomValues(new Uint8Array(1))[0]%2
// Seconds since the toss began, from how long is left before the first serve.
export const elapsed=wait=>tossTime+countTime-wait

// Shared by one-on-one and team matches. `first` is the team that serves.
export function beginToss(match,first){
  match.first=first
  match.server=match.teams?match.teams[first][0]:first
  match.wait=tossTime+countTime
}
export const counting=match=>match.rally||match.first!==undefined&&match.wait>countTime?0:Math.ceil(match.wait/.85)
// The toss as seat `i` sees it. Seat 0 always hits the shuttle.
export function tossFor(match,i){
  if(match.rally||match.first===undefined)return undefined
  return {t:elapsed(match.wait),first:Number(i%2!==match.first),by:i===0?'player':i===2?'partner':'bot'}
}
// The match plays these sounds once, as the clock passes them.
export function tossSounds(before,after){
  const passed=t=>before<t&&after>=t
  if(passed(hitAt))return ['hit',.5]
  if(passed(landAt))return ['step',.35]
  return null
}
// Where the shuttle is, in the viewer's own court.
export function shuttleAt(toss,tosser){
  const {t}=toss,far=toss.by==='bot'
  const from={x:tosser.x+contact[0]*hand(tosser),y:contact[1],z:tosser.z+contact[2]}
  const k=Math.max(0,Math.min(1,(t-hitAt)/(landAt-hitAt)))
  const arc=k=>({x:from.x+(spot.x-from.x)*k,y:from.y+(ground-from.y)*k+4*4.1*k*(1-k),z:from.z+(spot.z-from.z)*k})
  const here=arc(k),next=arc(Math.min(1,k+.01)),turn=far?-1:1
  // A small hop, then the spin settles on the serving side.
  const after=t-landAt,hop=after>0&&after<.34?.5*Math.sin(after/.34*Math.PI)*.5:0
  const rest=Math.max(0,1-Math.max(0,after)/(pointAt-landAt))
  return {x:turn*here.x,y:here.y+hop,z:turn*here.z,vx:turn*(next.x-here.x)*100,vy:(next.y-here.y)*100,vz:turn*(next.z-here.z)*100,
    lying:after>0,heading:(toss.first?Math.PI:0)+rest*rest*Math.PI*7}
}
// The same body with the racket arm playing an underhand clear.
export function tossBody(a,t){
  const [x,y,z]=contact,at=[x*hand(a),y,z]
  const swing=.55,since=t-hitAt
  if(since<0)return {...a,stroke:0,swing:0,receiving:true,approach:{point:{x:a.x+at[0],y,z:a.z+z},weight:Math.max(0,Math.min(1,1+since/.45)),window:.3}}
  if(since<swing)return {...a,stroke:0,receiving:true,duration:swing,swing:swing-since,hitOffset:at,strokeGuard:0,approach:null}
  return a
}
export function drawLying(c,project,p,scale){
  const cos=Math.cos(p.heading),sin=Math.sin(p.heading)
  const size=1.05
  // Drawn larger than life, or nobody could read which way it points.
  const at=(side,along,up=0)=>project(p.x+(side*cos+along*sin)*size,p.y+up,p.z+(along*cos-side*sin)*size)
  const shape=(points,color)=>{c.fillStyle=color;c.beginPath();for(const q of points)c.lineTo(...at(...q));c.closePath();c.fill()}
  c.save()
  c.lineJoin='round'
  c.fillStyle='#00182d66';c.beginPath();c.ellipse(...project(p.x,.01,p.z),.05*scale,.021*scale,0,0,7);c.fill()
  const skirt=[[-.36,-.55,.10],[-.13,.22],[.13,.22],[.36,-.55,.10],[.18,-.47,.14],[0,-.58,.16],[-.18,-.47,.14]]
  c.strokeStyle='#0a1422';c.lineWidth=scale*.004
  c.beginPath();for(const q of skirt)c.lineTo(...at(...q));c.closePath();c.stroke()
  shape(skirt,'#fff')
  c.strokeStyle='#9fb6c0';c.lineWidth=scale*.0014
  for(const i of [-1,0,1]){c.beginPath();c.moveTo(...at(i*.2,-.48,.12));c.lineTo(...at(i*.08,.2));c.stroke()}
  const [x,y]=at(0,.34)
  c.fillStyle='#0a1422';c.beginPath();c.arc(x,y,scale*.021,0,7);c.fill()
  c.fillStyle='#ffd35c';c.beginPath();c.arc(x,y,scale*.0175,0,7);c.fill()
  c.restore()
}
// A floor arrow from the shuttle to the serving side.
export function drawPointer(c,project,p,toss){
  const grow=Math.min(1,(toss.t-pointAt)/.35),end=toss.first?-1:1
  if(grow<=0)return
  const z0=p.z+end*.75,z1=z0+end*1.7*grow,z2=z1+end*.62
  c.save()
  c.fillStyle=toss.first?'#ff6a5e':'#fff';c.strokeStyle='#0a1422cc';c.lineWidth=3;c.lineJoin='round'
  c.beginPath()
  for(const [x,z] of [[-.16,z0],[-.16,z1],[-.44,z1],[0,z2],[.44,z1],[.16,z1],[.16,z0]])c.lineTo(...project(p.x+x,.01,z))
  c.closePath();c.stroke();c.fill()
  c.restore()
}
export const tosserOf=game=>game.toss.by==='player'?game.player:game.toss.by==='partner'?game.partner.player:game.bot
