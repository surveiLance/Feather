// Between points: time to react, a choice of celebrations, then an unhurried
// walk to the serving positions so nobody is moved mid-animation.
import {athlete} from './opponent.js'
import {emotes,emoteIds} from './emotes.js'

export const restTime=3.7,walkTime=1.15,readyTime=1
// How bots feel about a point they won, and one they lost.
export const glad=['pump','roar','aegyo','siu','griddy','floss','robot','guitar','dab','bow','small','nap','chicken','heart']
export const sad=['throw','cry','slump','faint']
export const seconds={slump:1.55,...Object.fromEntries(emoteIds.map(id=>[id,emotes[id].seconds]))}
export const poses=Object.keys(seconds)
export const cheerTime=Math.max(...Object.values(seconds))
// Nobody walks off while on their knees, dancing or without a racket. These
// few are quick enough to do on the move.
const moving=new Set(['pump','roar','aegyo','shrug','slump'])
export const grounded=a=>a.cheer?.t>0&&!moving.has(a.cheer.kind)

// A last stand takes over the whole room, and the next serve waits for it.
export function lastStand(athletes){
  let hero=null
  for(const a of athletes)if(a?.cheer?.kind==='laser'&&a.cheer.t>=0&&!(hero?.cheer.t>=a.cheer.t))hero=a
  return hero
}
// Two people cannot blow up the same room. The first one gets it.
export function takeStage(athletes){
  const hero=lastStand(athletes)
  if(hero)for(const a of athletes)if(a!==hero&&a.cheer?.kind==='laser')a.cheer=null
  return hero
}
export const holdFor=(hero,wait)=>hero?Math.max(wait,seconds.laser-hero.cheer.t+walkTime):wait

export function cheer(a,kind,delay=0){
  if(!poses.includes(kind)||a.cheer&&!delay&&(a.cheer.t<.45||a.cheer.kind==='laser'))return false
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
  c.t+=c.rush?dt*3:dt
  leap(a,c.kind,before,c.t)
  if(c.t>=seconds[c.kind])a.cheer=null
}
// Finish sooner when the walk to the next serve is about to start.
export function hurry(a,left){
  if(a.cheer)a.cheer.rush=seconds[a.cheer.kind]-a.cheer.t>left-walkTime
}
// Bots show how they feel about it too. Shrugging needs a partner to blame.
export function react(a,won,partner=false,roll=Math.random()){
  a.cheer=null
  // Now and then a bot that won the point goes all the way.
  const kinds=won?[...glad,...(Math.random()<.45?['laser']:[])]:partner?[...sad,'shrug']:sad
  cheer(a,kinds[Math.min(kinds.length-1,Math.floor(roll*kinds.length))],.12+Math.random()*.2)
}
// Start a serve where the player already stands, without resetting their feet.
export function stand(previous,x,z){
  const a=athlete(x,z)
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
