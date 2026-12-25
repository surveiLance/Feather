// Between points: time to react, a choice of celebrations, then an unhurried
// walk to the serving positions so nobody is moved mid-animation.
import {athlete} from './opponent.js'

export const restTime=3.7,walkTime=1.15,readyTime=1
// Shown to whoever won the point, and to whoever lost it.
export const cheers={c:{id:'pump',name:'Fist pump'},v:{id:'roar',name:'Roar'},b:{id:'ear',name:'Louder!'},n:{id:'aegyo',name:'Aegyo'}}
export const sorrows={c:{id:'throw',name:'Throw racket'},v:{id:'cry',name:'Cry'},b:{id:'shrug',name:'Shrug'}}
export const seconds={pump:1.55,roar:1.55,ear:1.55,aegyo:2.3,slump:1.55,throw:2.4,cry:2.4,shrug:1.8}
export const poses=Object.keys(seconds)
export const cheerTime=Math.max(...Object.values(seconds))
const ids=set=>Object.values(set).map(c=>c.id)
// Nobody runs on their knees or while their racket is on the floor.
export const grounded=a=>a.cheer?.t>0&&(a.cheer.kind==='cry'||a.cheer.kind==='throw')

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
  c.t+=c.rush?dt*3:dt
  if(before<0&&c.t>=0&&c.kind==='roar'&&!a.jump)a.vy=2.25
  if(c.t>=seconds[c.kind])a.cheer=null
}
// Finish sooner when the walk to the next serve is about to start.
export function hurry(a,left){
  if(a.cheer)a.cheer.rush=seconds[a.cheer.kind]-a.cheer.t>left-walkTime
}
// Bots show how they feel about it too. Shrugging needs a partner to blame.
export function react(a,won,partner=false,roll=Math.random()){
  a.cheer=null
  const kinds=won?ids(cheers):partner?[...ids(sorrows),'slump']:['throw','cry','slump']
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
