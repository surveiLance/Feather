// Between points: time to react, a choice of celebrations, then an unhurried
// walk to the serving positions so nobody is moved mid-animation.
import {athlete} from './opponent.js'
import {emotes,emoteIds} from './emotes.js'

// Short, so the next point is never far away. An emote somebody picks makes its
// own time. Anyone in a hurry can go straight to the next serve, which leaves
// `skipTime` to walk over.
export const restTime=3,walkTime=1.15,skipTime=walkTime+.3,readyTime=1
// How bots feel about a point they won, and one they lost.
export const glad=['pump','roar','aegyo','siu','griddy','floss','robot','guitar','dab','bow','sixseven','small','nap','chicken','heart']
export const sad=['throw','cry','slump','faint']
export const seconds={slump:1.55,...Object.fromEntries(emoteIds.map(id=>[id,emotes[id].seconds]))}
export const poses=Object.keys(seconds)
export const cheerTime=Math.max(...Object.values(seconds))
// Nobody walks off while on their knees, dancing or without a racket. These
// few are quick enough to do on the move.
const moving=new Set(['pump','roar','aegyo','shrug','slump'])
export const grounded=a=>a.cheer?.t>0&&!moving.has(a.cheer.kind)

// An emote somebody picked gets to finish as well, even when choosing took a
// while. `people` are the athletes with a person behind them.
export function holdFor(wait,people){
  let left=0
  for(const {cheer:c} of people)if(c?.t>=0)left=Math.max(left,seconds[c.kind]-c.t+.02)
  return left?Math.max(wait,left+walkTime):wait
}
// The latest anyone can start one, counted from the end of the point.
export const lastCall=restTime

export function cheer(a,kind,delay=0){
  if(!poses.includes(kind)||a.cheer&&!delay&&a.cheer.t<.45)return false
  a.cheer={kind,t:-delay}
  if(!delay)leap(a,kind,-1,0)
  return true
}
function leap(a,kind,before,now){
  const [at,speed]=emotes[kind]?.leap||[]
  if(before<at&&now>=at&&!a.jump)a.vy=speed
}
// Called once per simulation step for every athlete on court.
export function stepCheer(a,dt){
  const c=a.cheer
  if(!c)return
  const before=c.t
  c.t+=dt*(c.rush==='skip'?8:c.rush||1)
  leap(a,c.kind,before,c.t)
  if(c.t>=seconds[c.kind])a.cheer=null
}
// Go just fast enough to be done when the walk to the next serve starts.
export function hurry(a,left){
  if(a.cheer&&a.cheer.rush!=='skip'){
    const need=(seconds[a.cheer.kind]-a.cheer.t)/Math.max(.05,left-walkTime)
    a.cheer.rush=need>1?Math.min(3,need):0
  }
}
// Somebody wants to play on: run the rest of it off quickly.
export function wrapUp(a){if(a.cheer)a.cheer.rush='skip'}
// Bots show how they feel about it too. Shrugging needs a partner to blame.
export function react(a,won,partner=false,roll=Math.random()){
  a.cheer=null
  const kinds=won?glad:partner?[...sad,'shrug']:sad
  cheer(a,kinds[Math.min(kinds.length-1,Math.floor(roll*kinds.length))],.12+Math.random()*.2)
}
// Start a serve where the player already stands, without resetting their feet.
export function stand(previous,x,z){
  const a=athlete(x,z)
  a.lefty=!!previous?.lefty
  if(previous?.feet&&Math.hypot(previous.x-x,previous.z-z)<.4)
    for(const k of ['feet','next','cadence','sway','guard','wasRunning'])a[k]=previous[k]
  return a
}
// Velocity that brings someone to a spot by the end of the walk.
export function strollTo(a,spot,left){
  const dx=spot.x-a.x,dz=spot.z-a.z,d=Math.hypot(dx,dz)
  if(d<.02)return [0,0]
  const speed=Math.min(5.4,Math.max(1.6,d/Math.max(.12,left-.25)),d*9)
  return [dx/d*speed,dz/d*speed]
}
