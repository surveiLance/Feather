// Online play without waiting for the network. Every player runs their own
// athlete, serve and contact on their own device. Only finished strokes and
// misses cross the network. The shuttle can only be hit by one side at a time,
// so its flight away from you quietly stretches to hide the round trip.
import {Practice,keys,aimKeys,replay} from './practice.js'
import {dt} from './physics.js'
import {advanceFeet,facing,racketGoal} from './footwork.js'
import {athlete} from './opponent.js'
import {level0} from './stats.js'
import {Foresight,describe} from './foresight.js'
import {poses,cheerTime,walkTime,restTime,stand,holdFor} from './celebrate.js'

export {describe}
export const ticksPerMs=.102
// How many steps early a hit is told to somebody this far away, as a round trip.
// Seven steps are less than a tenth of a second, too short to change your mind in.
const most=7
export const early=(ms,pace=1)=>clamp(Math.floor((ms||0)/2*ticksPerMs*pace),0,most)
// How many steps the shuttle has to win on its way over, so that the reply to it is
// back in time. Both hits are known early, which takes most of the wait away.
export const spare=(ms,pace=1,skip=0,ahead=0)=>Math.max(0,(ms||0)*ticksPerMs*pace-skip-ahead-early(ms,pace))
// Both devices have to speak the same way. Raise this when the messages change.
export const edition=8
// How fast an online match runs. The host picks one for everybody.
export const paces=[.85,1]
export const readPace=v=>paces.includes(v)?v:1
export const moves=['w','a','s','d','shift']
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const mix=(a,b,t)=>a+(b-a)*t
const round=v=>Math.round(v*1000)/1000
const controls=new Set([...aimKeys,...Object.keys(keys),'w','a','s','d',' ','shift'])
export const mirror=p=>({...p,x:-p.x,z:-p.z,vx:-p.vx,vz:-p.vz})
const finite=(v,limit=20)=>Number.isFinite(v)&&Math.abs(v)<=limit
const triple=v=>Array.isArray(v)&&v.length===3&&v.every(n=>finite(n))?v.slice():null

// ---- Bodies ----
const numbers=['x','z','vx','vz','jump','vy','back','low','wind','turn','guard','brakeLoad','raise','split']
export function share(a){
  const out={lefty:!!a.lefty,receiving:!!a.receiving,stroke:a.stroke,serviceSide:a.serviceSide||0}
  for(const k of numbers)out[k]=round(a[k]||0)
  // Somebody who stands still is not heading anywhere.
  if(a.vx||a.vz){out.wx=round(a.wx??a.vx);out.wz=round(a.wz??a.vz)}
  // What is seen of a backhand and of the racket, so that nobody else has to know
  // which keys are down.
  if(a.backhandBlend<1){const {turn,back}=facing(a);out.turn=round(turn);out.back=round(back)}
  const to=racketGoal(a)
  if(to){
    const {x,y,z}=to.point
    out.approach={point:{x:round(x),y:round(y),z:round(z)},weight:round(to.weight),window:round(to.window||.2),hit:to.hit,left:to.left,hold:to.hold}
  }
  if(a.cheer)out.cheer={kind:a.cheer.kind,t:a.cheer.t}
  return out
}
// Everything from another device is checked before it can move a body here.
function readBody(raw){
  if(!raw||!finite(raw.x,4)||!finite(raw.z,8))return null
  const t={age:0,lefty:raw.lefty===true,receiving:raw.receiving===true,stroke:[0,1,2,3].includes(raw.stroke)?raw.stroke:0,
    serviceSide:[-1,1].includes(raw.serviceSide)?raw.serviceSide:0}
  for(const k of numbers)t[k]=finite(raw[k],['split'].includes(k)?1e6:12)?raw[k]:0
  t.wx=finite(raw.wx,30)?raw.wx:0
  t.wz=finite(raw.wz,30)?raw.wz:0
  const p=raw.approach?.point
  if(p&&finite(p.x)&&finite(p.y)&&finite(p.z)&&finite(raw.approach.weight,1.01))
{
    t.approach={point:{x:p.x,y:p.y,z:p.z},weight:raw.approach.weight,window:clamp(raw.approach.window||.2,.1,.4)}
    if(raw.approach.hold===true)t.approach.hold=true
    const {hit,left}=raw.approach
    if(Number.isInteger(hit)&&hit>0&&hit<3000&&Number.isInteger(left)&&left>=0&&left<60)Object.assign(t.approach,{hit,left})
  }
  if(poses.includes(raw.cheer?.kind)&&finite(raw.cheer.t,cheerTime))t.cheer={kind:raw.cheer.kind,t:raw.cheer.t}
  return t
}
// Updates take turns being quick and slow on the way. Each one says at which step it
// was made, so that compared to the quickest one its real age is known, in steps.
export class Clock{
  constructor(){this.list=[]}
  late(sent,now){
    if(!Number.isInteger(sent)||!Number.isFinite(now))return 0
    this.list.push(now-sent)
    if(this.list.length>24)this.list.shift()
    return Math.min(16,this.list.at(-1)-Math.min(...this.list))
  }
}
// How a body carries on from an update: its legs push towards where it is heading,
// and in the air it just flies.
function carryOn(t){
  const flying=t.jump>0||t.vy>0,push=(flying?.76:30)*dt,held=t.age<.3
  t.vx+=clamp((held?t.wx:0)-t.vx,-push,push)
  t.vz+=clamp((held?t.wz:0)-t.vz,-push,push)
  t.x=clamp(t.x+t.vx*dt,-3.2,3.2)
  t.z=clamp(t.z+t.vz*dt,.45,6.95)
  if(flying){
    t.jump=Math.max(0,t.jump+t.vy*dt)
    t.vy=t.jump?t.vy-9.81*dt:0
  }
  t.age+=dt
}
// A remote body moves the way its owner's does, from the last update on. What is
// drawn here stays with it on a soft spring, so that a wrong guess never shows as
// a jolt. Feet are always animated locally.
const veer=2,soft=13,eased=['wind','back','low','turn','guard','brakeLoad','raise']
// A change of direction is worth telling at once, and the rest can wait its turn.
export class Heading{
  constructor(){this.x=this.z=0;this.air=false}
  get(a){return [a.vx||a.vz?a.wx||0:0,a.vx||a.vz?a.wz||0:0,a.jump>0||a.vy>0]}
  turned(a){const [x,z,air]=this.get(a);return air!==this.air||Math.hypot(x-this.x,z-this.z)>veer}
  sent(a){[this.x,this.z,this.air]=this.get(a)}
}
export class Puppet{
  constructor(a){this.a=a;this.target=null;this.ease={}}
  place(a){this.a=a;this.target=null;this.ease={}}
  aim(raw,late=0){
    const t=readBody(raw)
    if(!t)return
    const {a}=this
    a.lefty=t.lefty
    if(t.split<.12&&a.split>t.split+.15)a.split=t.split
    if(t.cheer&&(a.cheer?.kind!==t.cheer.kind||t.cheer.t<a.cheer.t-.35))a.cheer={...t.cheer}
    // Its owner is moving on, so what is left here goes by quickly.
    else if(a.cheer&&(!t.cheer&&a.cheer.t>.7||t.cheer?.t>a.cheer.t+.35))a.cheer.rush='skip'
    for(let i=0;i<Math.round(late);i++)carryOn(t)
    if(!this.target||Math.hypot(t.x-a.x,t.z-a.z)>1.9){
      if(Math.hypot(t.x-a.x,t.z-a.z)>.8)Object.assign(a,{x:t.x,z:t.z,feet:undefined})
    }
    this.target=t
  }
  step(){
    const {a,target:t,ease}=this
    if(t){
      carryOn(t)
      a.vx=clamp(a.vx+((t.vx-a.vx)*2*soft+(t.x-a.x)*soft*soft)*dt,-9,9)
      a.vz=clamp(a.vz+((t.vz-a.vz)*2*soft+(t.z-a.z)*soft*soft)*dt,-9,9)
      a.jump+=(t.jump-a.jump)*.4
      if(a.jump<.004)a.jump=0
      for(const k of eased){
        ease[k]=mix(ease[k]??(a[k]||0),t[k],.3)
        a[k]=mix(a[k]||0,ease[k],.3)
      }
      a.receiving=t.receiving
      a.serviceSide=t.serviceSide
    }else{
      a.vx*=.8
      a.vz*=.8
    }
    a.x=clamp(a.x+a.vx*dt,-3.2,3.2)
    a.z=clamp(a.z+a.vz*dt,.45,6.95)
    a.split+=dt
    a.swing=Math.max(0,a.swing-dt)
    if(!a.swing&&t){
      a.stroke=t.stroke
      const g=t.approach
      a.approach=g&&t.age<.3?{...g,weight:g.hold?g.weight:Math.min(1,g.weight+t.age/g.window)}:null
    }
    advanceFeet(a,dt)
  }
  // Where on the shuttle's path its owner is about to hit it, and in how many
  // ticks. Their stroke takes as long to get here as this did.
  get coming(){
    const t=this.target,g=t?.approach
    return g?.hit&&t.age<.3&&!this.a.swing?{hit:g.hit,left:g.left-t.age/dt}:null
  }
  strike(s,p){
    const {a}=this
    // Meet the real shuttle even if the drawn body is a few centimetres off.
    const reach=[p.x-a.x,p.y-a.jump,p.z-a.z]
    const off=Math.hypot(reach[0]-s.hitOffset[0],reach[2]-s.hitOffset[2])
    Object.assign(a,{stroke:s.stroke,duration:s.duration,swing:s.duration,strokeGuard:s.guard,strikeAxis:s.axis,
      hitOffset:off<.35?reach:s.hitOffset,jumpedAtHit:s.jumped,served:!!s.service,serviceSide:0,approach:null})
    if(this.target){this.target.approach=null;this.target.serviceSide=0}
  }
}

// ---- Strokes ----
const text=v=>typeof v==='string'?v.slice(0,40):''
export function readStroke(raw){
  const {launch,stroke}=raw||{}
  const offset=triple(raw?.hitOffset)
  if(!Array.isArray(launch)||launch.length!==7||!launch.every(v=>finite(v,150)))return null
  const [x,y,z,,,vz,rate]=launch
  if(Math.abs(x)>4.5||y<.1||y>4||z<0||z>8.5||vz>=0||rate<.3||rate>4)return null
  if(![0,1,2,3].includes(stroke)||!offset||!finite(raw.duration,1)||raw.duration<=0)return null
  return {launch:launch.slice(),service:raw.service===true,short:raw.short===true,fault:text(raw.fault),
    stroke,duration:raw.duration,hitOffset:offset,axis:triple(raw.axis),guard:finite(raw.guard,1)?raw.guard:0,
    jumped:raw.jumped===true,quality:raw.service===true&&finite(raw.quality,1)?raw.quality:0,
    skip:Number.isInteger(raw.skip)?clamp(raw.skip,0,12):0,at:Number.isInteger(raw.at)?clamp(raw.at,0,3000):0,in:Number.isInteger(raw.in)?clamp(raw.in,0,most):0,label:text(raw.label),shot:text(raw.shot),
    speed:finite(raw.speed,900)?raw.speed:'–',feedback:text(raw.feedback)}
}
// What the host says your character is good at. Never more than the game allows.
export const readEdge=raw=>Object.fromEntries(Object.keys(level0).map(k=>[k,finite(raw?.[k],1.4)?raw[k]:0]))
export const strokeSound=s=>['hit',s.service?(s.short?.32:.62):Math.min(1,.16+(Number(s.speed)||0)/170)]

// What a guest works out alone is left out, so that an update fits in a single
// packet. `known` is the turn the guest has already seen the flight of.
const own=['trail','landing','spot','guide','smashIncoming','netOnly','pushable','reversible','floats','serviceKey','charge','serveAim','serveNote','fault',
  'shot','aim','locked','moving','putaway','loose','sits','stroke','lastShot','speed','clock']
export function slim(state,known){
  const out={...state}
  for(const k of own)delete out[k]
  for(const k in out)if(out[k]===null||out[k]===undefined||out[k]===false&&k!=='beginner'&&k!=='stamina')delete out[k]
  out.p={x:state.p.x,y:state.p.y,z:state.p.z}
  if(out.flight&&known===state.turn){delete out.flight;out.kept=true}
  return out
}

// ---- Shuttle on its way to another device ----
// A stroke is already old when it gets here. The shuttle starts a little way
// along its path and slides onto it, so that the one who hit it waits less.
export function headStart(path,ms,pace=1){
  const most=Math.min(12,path.length>>3,Math.floor(Math.max(0,ms)*ticksPerMs*pace)),a=path[0]
  let k=0
  while(k<most&&Math.hypot(path[k+1].x-a.x,path[k+1].y-a.y,path[k+1].z-a.z)<2.2)k++
  return k
}
const meeting=path=>{
  const i=path.findIndex(p=>p.z<-.7&&p.vy<0&&p.y<1.9)
  return i<0?path.length-1:i
}
const hang=14
export class Flight{
  // `wait` is how many ticks later the reply will reach this device.
  constructor(path,wait=0){
    this.path=path
    this.end=path.length-1
    this.at=0
    this.time=0
    this.pace=1
    // At least one tick, for a low shot hit down from the far side.
    const reach=Math.max(1,meeting(path))
    // Leaves the racket at full speed and eases off towards the far player.
    this.ease=wait>0?2*wait/(reach+wait)**2:0
    this.least=clamp(reach/(reach+wait)-.3,.25,1)
  }
  hurry(){this.rushed=true}
  // The far player is about to hit it. Be at that point of the path just as the
  // stroke gets here, so that the shuttle turns around at the racket.
  meet(coming){
    if(!coming||coming.hit<this.at-9||coming.hit>this.end)return
    this.target=coming.hit
    this.left=coming.left
  }
  get done(){return this.at>=this.end}
  step(){
    this.time++
    let pace=this.rushed?1.5:Math.max(this.least,1-this.ease*this.time)
    if(this.target!==undefined&&!this.rushed){
      const gap=this.target-this.at
      // Overdue it hangs on for a moment. A swing that missed never comes.
      if(this.left>-hang)pace=clamp(gap/Math.max(1,this.left),.1,1.9)
      else this.target=undefined
      this.left--
    }
    this.pace+=(pace-this.pace)*.5
    this.at=Math.min(this.end,this.at+this.pace)
  }
  get tick(){return Math.floor(this.at)}
  get p(){
    const i=this.tick,a=this.path[i],b=this.path[i+1],t=this.at-i
    if(!b||!t)return a
    return {...a,x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)}
  }
}
// A stroke that arrives late starts where the shuttle was drawn and slides
// onto its true path within a few frames.
export class Skew{
  constructor(){this.x=this.y=this.z=0}
  set(from,to){
    const d=[from.x-to.x,from.y-to.y,from.z-to.z]
    const ok=Math.hypot(...d)<3.4
    ;[this.x,this.y,this.z]=ok?d:[0,0,0]
  }
  step(){for(const k of ['x','y','z'])this[k]*=.9}
  apply(p){return {...p,x:p.x+this.x,y:Math.max(0,p.y+this.y),z:p.z+this.z}}
}

// Round trips vary. Plan for a slow one so replies rarely arrive late.
export class Delay{
  constructor(){this.list=[]}
  add(ms){
    if(!Number.isFinite(ms)||ms<0||ms>3000)return
    this.list.push(ms)
    if(this.list.length>24)this.list.shift()
  }
  // A new route has its own timing.
  clear(){this.list.length=0}
  get ms(){
    if(!this.list.length)return 120
    const s=[...this.list].sort((a,b)=>a-b)
    return Math.min(450,s[Math.floor((s.length-1)*.75)]+12)
  }
}

// ---- The guest's own court ----
export class GuestMatch{
  constructor(){
    this.held=new Set()
    this.turn=-1
    this.act=null
    this.events=[]
    this.others={}
    this.skew=new Skew()
    this.delay=new Delay()
    this.frozen=false
    this.pace=1
    this.tossTime=null
    this.ticks=0
    this.clock=new Clock()
    this.g=new Practice(false,(kind,power,far,shot,x,y,jump)=>this.events.push([kind,power,false,shot,x,y,jump]))
    this.g.duel=this.g.online=true
    this.fore=new Foresight(this.g)
    this.soon=null
  }
  freeze(on){
    if(on&&!this.frozen){
      this.held.clear()
      // A half-charged serve waits for the match to come back.
      if(this.g.phase==='serve'){this.g.serviceKey=null;this.g.charge=0}
    }
    this.frozen=on
  }
  receive(s){
    const {g}=this
    const first=!this.state,late=this.clock.late(s.k,this.ticks)
    this.state=s
    this.pace=readPace(s.pace)
    // Keep the opening toss smooth between updates.
    if(!s.toss)this.tossTime=null
    else if(this.tossTime===null||Math.abs(s.toss.t-this.tossTime)>.4)this.tossTime=s.toss.t
    else this.tossTime+=Math.max(0,s.toss.t-this.tossTime)*.3
    if(first){
      g.stamina=s.stamina
      g.beginner=s.beginner
      g.doubles=!!s.doubles
      g.edge=readEdge(s.edge)
      g.energy=s.energy
      g.player=Object.assign(athlete(s.player.x,s.player.z),{lefty:s.player.lefty===true})
    }
    for(const [k,raw] of [['bot',s.bot],['partner',s.partner?.player],['rival',s.rival?.player]]){
      if(!raw)continue
      if(!this.others[k])this.others[k]=new Puppet(athlete(raw.x,raw.z))
      this.others[k].aim(raw,late)
    }
    if(Array.isArray(s.events))this.events.push(...s.events.filter(e=>{
      // The sound of a hit that was shown early has been played already.
      if(!(this.heardHit>0)||e[0]!=='hit')return true
      this.heardHit=0
      return false
    }))
    this.expect(s.next,s.turn)
    // A flight that was left out belongs to a turn this court should know. If it
    // does not, the host hears so from the next packet and sends it again.
    // An update from just before a hit that is already playing here is old news, and
    // a stroke of your own happens here first.
    const old=s.turn===this.turn-1&&this.ahead===this.turn,mine=this.fore.sure&&s.turn===this.turn+1&&s.flight?.by===s.seat
    if(s.turn!==this.turn&&!s.kept&&!old&&!mine)this.adopt(s)
    this.ending=!old&&(s.phase==='rest'||s.phase==='over')?s.phase:null
  }
  // Steps a message needs to get here.
  get trip(){return this.delay.ms/2*ticksPerMs*this.pace}
  // Somebody is about to hit it. Show that when it happens, not when it is old.
  expect(next,turn){
    const f=next&&this.turn===turn&&!this.act&&!this.soon&&!this.fore.sure&&readStroke(next)
    if(!f||f.service||![0,1,2,3].includes(next.by))return
    this.soon={turn:turn+1,by:next.by,flight:next,at:f.at,left:Math.max(0,f.in-this.trip)}
  }
  arrive(){
    const {soon,g}=this
    if(!soon)return
    if(soon.turn!==this.turn+1||this.act){this.soon=null;return}
    this.flight?.meet({hit:soon.at,left:soon.left})
    if(soon.left-->0&&(this.flight?.at??g.tick)<soon.at-.5)return
    this.soon=null
    const {state}=this,{by}=soon,ours=by%2===state.seat%2,far=soon.flight
    this.adopt({...state,turn:soon.turn,phase:ours?'outgoing':'incoming',flight:far})
    this.ahead=this.turn
    this.ending=null
    const [x,y]=far.launch,[kind,power]=strokeSound(far)
    this.events.push([kind,power,!ours,far.stroke,ours?x:-x,y,far.jumped===true])
    this.heardHit=60
  }
  adopt(s){
    const {g}=this,f=s.flight&&readStroke(s.flight)
    this.fore.drop()
    this.soon=null
    // The host confirmed a stroke that is already playing here.
    const mine=this.act?.kind==='hit'&&this.act.turn===s.turn-1&&s.flight?.by===s.seat
    this.turn=s.turn
    this.act=null
    if(mine)return
    this.missed=false
    g.fault=''
    if(s.phase==='serve'||s.phase==='receive'||s.phase==='ready'){
      this.flight=null
      this.skew.x=this.skew.y=this.skew.z=0
      if(s.phase==='serve'){
        g.server=0
        g.score=s.score
        g.serve()
      }else{
        g.player=stand(g.player,s.player.x,s.player.z)
        g.shot=g.serviceKey=null
        g.jumpRequested=g.netOnly=false
        g.stroke=''
        g.speed='–'
        g.feedback=s.feedback
        g.path=[s.p]
        g.p=s.p
        g.tick=0
        g.phase=s.phase
      }
      for(const [k,o] of Object.entries(this.others)){
        const raw=k==='bot'?s.bot:s[k]?.player
        if(raw){o.place(stand(o.a,raw.x,raw.z));o.aim(raw)}
      }
      return
    }
    if(!f){g.phase=s.phase;return}
    const by=s.flight.by,ours=by%2===s.seat%2
    const path=replay(f.launch)
    const shown=this.flight||g.phase==='incoming'?this.skew.apply(this.flight?.p||g.p):null
    const skip=ours||s.phase==='cover'?0:Math.min(f.skip,path.length-2)
    g.path=ours?path:path.map(mirror)
    g.p=g.path[skip]
    g.tick=skip
    if(shown)this.skew.set(shown,g.p)
    const who=Object.keys(s.who||{}).find(k=>s.who[k]===by)
    this.others[who]?.strike(f,path[0])
    g.shot=null
    g.jumpRequested=false
    g.player.approach=null
    g.player.serviceSide=0
    g.fault=f.fault
    g.stroke=f.label
    g.lastShot=f.shot
    g.speed=f.speed
    g.feedback=s.feedback
    g.netOnly=false
    if(ours)g.phase='outgoing'
    else{
      const defend=f.service?f.short:f.stroke!==0
      g.phase=s.phase==='cover'?'cover':'incoming'
      g.bot=this.others[who]?.a||g.bot
      g.player.split=0
      g.player.recovery=null
      g.player.receiving=defend
      g.findGuide(f.service)
      if(f.service&&defend)g.netOnly=true
      g.guarded=f.service&&!defend&&f.quality>=1&&!(who==='bot'?false:s[who]?.bot)
    }
    this.flight=g.phase==='incoming'?null:new Flight(g.path,ours?this.wait(s,f.skip):0)
  }
  // Ticks until the reply to a shuttle that leaves here now.
  wait(s=this.state,skip=0,ahead=0){return spare(this.delay.ms+(s.lag||0),this.pace,skip,ahead)}
  press(key,down){
    if(!controls.has(key)||this.frozen)return
    const {g,held}=this
    if(!down){
      if(!held.delete(key)||this.fore.sure)return
      const serving=g.phase==='serve'
      g.release(key)
      if(serving&&g.phase==='outgoing')this.answer(true)
      return
    }
    if(held.has(key))return
    held.add(key)
    if(this.fore.press(key))return
    if(['incoming','outgoing','serve'].includes(g.phase)&&!g.fault&&!this.missed)g.press(key)
  }
  cheer(kind){
    if(!this.frozen&&this.g.cheer(kind))this.urgent=true
  }
  answer(service=false,ahead=0){
    const {g}=this,far=(this.delay.ms+(this.state.lag||0))/2
    this.act={turn:this.turn,kind:'hit',...describe(g,service)}
    this.flight=new Flight(g.path,this.wait(this.state,headStart(g.path,far-ahead/ticksPerMs/this.pace,this.pace),ahead))
    // Otherwise this has been said already.
    if(!ahead)this.urgent=true
  }
  step(){
    const {g,held}=this
    if(this.frozen||!this.state)return
    this.ticks++
    if(this.heardHit>0)this.heardHit--
    this.arrive()
    this.skew.step()
    const before=g.phase==='serve'||g.phase==='receive'
    for(const {a} of [{a:g.player},...Object.values(this.others)])a.poised=before
    for(const o of Object.values(this.others))o.step()
    if(this.tossTime!==null)this.tossTime+=dt
    const {phase}=g
    if(phase==='rest'||phase==='over'){
      g.played=this.state.score[0]+this.state.score[1]
      if(phase==='rest'){
        // The host holds the next serve while a replay is asked for.
        this.left-=dt
        if(this.state.poll)this.left=Math.max(this.left,this.state.wait)
        const people=[g.player,...Object.entries(this.others).filter(([who])=>!this.state[who]?.bot).map(([,o])=>o.a)]
        if(!this.state.skipping)this.left=holdFor(this.left,people)
        else if(!g.skipping){g.skipping=true;g.hasten();this.left=Math.min(this.left,Math.max(.4,this.state.wait))}
        g.afterPoint(held,this.state.spots,Math.max(.12,this.left))
      }else g.afterPoint(held)
      return
    }
    // The serve clock ran out before anyone hit the shuttle.
    if(this.ending&&(phase==='serve'&&!g.serviceKey||phase==='receive')){g.drop();this.settle();return}
    if(phase==='serve'){
      g.chargeServe()
      if(g.phase==='outgoing')this.answer(true)
      return
    }
    if(phase==='receive'||phase==='ready'){
      g.clock+=dt
      g.recoverEnergy()
      g.player.split+=dt
      advanceFeet(g.player,dt)
      return
    }
    if(phase==='incoming'&&!this.missed){
      const {fore}=this
      if(fore.look(held,early(this.delay.ms+(this.state.lag||0),this.pace)))this.urgent=true
      g.step(fore.keys||held)
      const ahead=fore.settle()
      if(ahead!==undefined)this.answer(false,ahead)
      else if(g.phase==='rest'){
        // The host has the final word on the point. Keep the shuttle down.
        g.phase='incoming'
        g.p=g.path.at(-1)
        this.missed=true
        this.act={turn:this.turn,kind:'miss'}
        this.urgent=true
      }
    }else{
      g.clock+=dt
      g.move(held)
      g.player.approach=null
      if(this.flight){
        if(this.ending)this.flight.hurry()
        else if(g.phase==='outgoing')for(const who of ['bot','rival'])this.flight.meet(this.others[who]?.coming)
        this.flight.step()
        g.tick=this.flight.tick
        g.p=this.flight.p
      }
    }
    // Let the shuttle land before the score changes.
    if(this.ending&&!(this.act?.kind==='hit')&&(this.missed||this.flight?.done||!this.flight&&g.phase!=='incoming')){
      this.settle()
    }
  }
  settle(){
    const {g}=this
    g.skipping=false
    g.phase=this.ending
    this.left=Number.isFinite(this.state.wait)?Math.min(restTime,this.state.wait):restTime
    g.feedback=this.state.feedback
    g.shot=g.serviceKey=null
    g.jumpRequested=false
    g.player.serviceSide=0
    g.player.approach=null
  }
  packet(){
    const {g}=this
    return {turn:this.turn,act:this.act||this.fore.news&&{turn:this.turn,kind:'hit',...this.fore.news},k:this.ticks,me:share(g.player),shot:g.shot,energy:Math.round(g.energy)}
  }
  view(){
    const {g,state:s,others:o}=this
    if(!s)return null
    const settled=g.phase==='rest'||g.phase==='over'||g.phase==='serve'||g.phase==='receive'||g.phase==='ready'
    const score=settled?s.score:this.shownScore||s.score
    const server=settled?s.server:this.shownServer??s.server
    if(settled){this.shownScore=s.score;this.shownServer=s.server}
    const covering=g.phase==='outgoing'
    return {...s,score,server,toss:s.toss&&{...s.toss,t:this.tossTime},player:g.player,bot:o.bot.a,clock:g.clock,phase:g.phase,p:this.skew.apply(g.p),
      partner:s.partner?{...s.partner,player:o.partner.a}:s.partner,rival:s.rival?{...s.rival,player:o.rival.a}:s.rival,
      trail:g.path.slice(Math.max(0,g.tick-9),g.tick+1).map(({x,y,z})=>[x,y,z]),
      landing:g.phase==='incoming'||g.phase==='cover'?g.path.at(-1):undefined,
      claim:!covering&&s.claim,partnerClaim:!covering&&s.partnerClaim,
      spot:g.spot,guide:g.guide,smashIncoming:g.smashIncoming,netOnly:g.netOnly,pushable:g.pushable,reversible:g.reversible,floats:g.floats,serviceKey:g.serviceKey,charge:g.charge,serveAim:g.serveAim,serveNote:g.serveNote,
      serveLeft:g.phase==='serve'?g.serveLeft:s.serveLeft,
      fault:g.fault,energy:g.energy,shot:g.shot,aim:g.aim||{x:0,z:0},locked:g.locked,moving:g.moving,putaway:g.putaway,loose:g.loose,sits:g.sits,
      stroke:g.stroke,lastShot:g.lastShot,feedback:g.feedback,speed:g.speed,events:this.events.splice(0)}
  }
}

// ---- The host's side of a remote player ----
export class Remote{
  constructor(g){
    this.g=g
    this.puppet=new Puppet(g.player)
    this.delay=new Delay()
    this.clock=new Clock()
  }
  place(){this.puppet.place(this.g.player)}
  load(s){
    const {g}=this
    g.path=replay(s.launch)
    g.p=g.path[0]
    g.tick=0
    g.fault=s.fault
    g.serviceShort=s.short
    if(s.service)g.quality=s.quality
    g.stroke=s.label
    g.lastShot=s.shot
    g.speed=s.speed
    g.feedback=s.feedback
    g.phase='outgoing'
    g.shot=g.serviceKey=null
    this.puppet.strike(s,g.p)
  }
}
