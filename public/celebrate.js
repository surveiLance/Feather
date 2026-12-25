// Between points: time to react, a choice of celebrations, then an unhurried
// walk to the serving positions so nobody is moved mid-animation.
import {athlete} from './opponent.js'

export const restTime=2.7,walkTime=1.15,readyTime=1,cheerTime=1.55
export const cheers={c:{id:'pump',name:'Fist pump'},v:{id:'roar',name:'Roar'},b:{id:'ear',name:'Louder!'}}
const kinds=Object.values(cheers).map(c=>c.id)
export const poses=[...kinds,'slump']

export function cheer(a,kind,delay=0){
  if(!poses.includes(kind)||a.cheer&&a.cheer.t<.45&&!delay)return false
  a.cheer={kind,t:-delay}
  if(kind==='roar'&&!delay&&!a.jump)a.vy=2.25
  return true
}
// Called once per simulation step for every athlete on court.
export function stepCheer(a,dt){
  const c=a.cheer
  if(!c)return
  const before=c.t
  c.t+=dt
  if(before<0&&c.t>=0&&c.kind==='roar'&&!a.jump)a.vy=2.25
  if(c.t>=cheerTime)a.cheer=null
}
// Bots show how they feel about it too.
export function react(a,won,roll=Math.random()){
  a.cheer=null
  if(won)cheer(a,kinds[Math.floor(roll*kinds.length)]||kinds[0],.22+roll*.3)
  else cheer(a,'slump',.12+roll*.2)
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
