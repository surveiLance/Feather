import {best,botServe,chargeTime,receiverSpot,serveNote,servicePath,serverSpot} from './service.js'
import {levels,scorePoint,pointWinner} from './modes.js'
import {athlete,intercept,leapAt,settle,stretched,track} from './opponent.js'
import {restTime,walkTime,readyTime,seconds,cheer,grounded,hurry,react,stand,strollTo,holdFor,lastCall,skipTime,wrapUp} from './celebrate.js'
import {advanceFeet,hand,recoveryVelocity,turnBack,turnTo} from './footwork.js'
import {recordImpact,recordMiss} from './motion.js'
import {Routine} from './warmup.js'
import {dt,plan,shots,netHeight,trajectory,aimWidth,outside,fatigueLimit,smashLimit,smashDepth,cleanness,clearDepth,dropDepth,deepest} from './physics.js'
import {Pro} from './pro.js'
import {Legs} from './legs.js'
import {Attack} from './attack.js'
import {level0,tuneBot} from './stats.js'

export const aimKeys=['aimLeft','aimCenter','aimRight']
export const driveCost=7
export const keys={j:2,k:1,l:3,i:0}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const feeds=[[.52,4.7],[2.25,5.85],[-1.65,4.35],[1.6,2.95],[-1.9,6.25],[.4,3.6]]
const origin={x:0,y:2.2,z:-4.8}
// As far as an arm and a racket go from the shoulder.
function outstretched(a,{x,y,z}){
  // One that drops right onto the body is played in front of it, not through it.
  const close=Math.max(0,1-Math.hypot(x-a.x,z-a.z)/.6)
  x+=.3*hand(a)*close
  z-=.45*close
  const from=a.x+.1*hand(a),dx=x-from,dy=y-a.jump-1.1,dz=Math.min(z-a.z,.12),most=Math.min(1,1.02/Math.max(.01,Math.hypot(dx,dy,dz)))
  return {x:from+dx*most,y:Math.max(.5,a.jump+1.1+dy*most),z:a.z+dz*most}
}
const axis=(input,a,b)=>Number(input.has(a))-Number(input.has(b))

// Deep on the other side nobody runs all the way round the shuttle. They stay on
// the near side of it and hit it above the head, leaning over.
const overHead=(p,side)=>p.z>backLine&&p.x*side<-.35
// `room` is how far off the ideal spacing still counts as perfect.
export function contact(player,p,shot,prep,assist=0,punch=false,room=0){
  const x=(p.x-player.x)*hand(player), ahead=player.z-p.z, h=p.y-player.jump
  const defend=player.receiving&&(shot===0||shot===2)
  const putaway=shot===3&&player.receiving&&p.z<1.35&&h>(player.early?1.52:1.61)
  // A push or a kill at the net is played off the same long last step as a net shot.
  const lunge=(defend||(punch||putaway)&&player.receiving)&&p.z<2.1&&ahead>0
  // Running in to take a net shot early is good play, so the run costs next to
  // nothing and the spacing need not be perfect.
  const dash=lunge&&!!player.early
  if(dash)room=Math.max(room,.12)
  const high=!defend&&(shot===3||shot===0)
  // A late clear allows a turn and a contact behind the usual shoulder line.
  const rescue=!defend&&shot===0&&ahead<-.06
  // A drop from the back can still be played a little behind the head.
  const late=!defend&&shot===2&&assist>0&&p.z>3.4
  const above=!defend&&!player.reverse&&(high||shot===2)&&h>1.8&&x<.19&&overHead(p,hand(player))
  const backhand=x<(above?-.42:-.12),chosen=!!player.reverse&&backhand
  // Leaping at it stretches you out, and nobody is square to it in the air.
  const leap=!!player.leap&&player.jump>0&&!defend
  const reach=Math.hypot(x-(backhand?-.09:.17),ahead-(rescue?-.18:.12),h-1.43)
  if(h<.28||h>(rescue?2.36:2.61)||ahead<(rescue?-1.03:late||leap?-.8:-.44)||reach>(backhand?1.25:1.42)+(lunge?.115:0)+(leap?.36:0)+assist*.15||p.z<=0||p.vy>=0)return 0
  const height=putaway?player.early?clamp(h,1.62,1.95):1.86:defend?player.early?clamp(h,1.02,1.46):1.02:rescue?1.98:high?2.45:shot===1?punch?clamp(h,player.early?1.2:1.67,2.1):1.67:p.z>2.6?2.42:2.14
  const off=above?x+.06:Math.abs(x)-(high?.44:shot===2?.5:.65),spacing=off-clamp(off,-room,room)
  // A long last step at the net reaches further, and that is just as good.
  const front=dash&&!putaway?clamp(ahead,.74,1.12):putaway?.7:defend?.78:rescue?-.18:.34
  const error=Math.hypot(spacing*1.03,(ahead-front)*1.06,(h-height)*.72)
  const penalty=(rescue?chosen?.16:.32:chosen?.06:backhand?(high?leap?.1:.23:shot===2&&p.z>2.6?.2:.14):0)
    +Math.max(0,(dash?.12:.25)-prep)*1.3+Math.hypot(player.vx,player.vz)*(leap?.012:dash?.016:lunge?.032:.059)
    +Math.max(0,-ahead)*(rescue||late||leap?.34:.9)+(above?0:Math.max(0,.26-room-Math.abs(x)))*.82
    +Math.max(0,reach-1.16)*.5
  return clamp(1-error*.77-penalty+(putaway?.29:0)+assist*.25,.04,1)
}
// Behind this, an overhead counts as one from the back of the court.
const backLine=3.4
// Within this many metres of the best spot, a clear or a drop from there is
// as good as it gets, so there is no need to pull anybody onto it.
const backRoom=.34
// Nobody is in the perfect place for one of those, so being a step off costs
// less than elsewhere. Barely touching it is still a poor shot.
export const forgive=q=>q+(1-q)*.3*clamp(q/.3,0,1)
export function placement(p,shot,x,z,q,doubles=false,jumped=false){
  const side=x===0?p.x:x*aimWidth(doubles)
  const near=shot===3?clamp((p.z-1)/2,0,1):1
  const clean=cleanness(q)
  const base=shot===3?smashDepth(p):shot===0?clearDepth(clean,jumped):shots[shot].depth
  const depth=clamp(base+z*(shot===2?.45:.35+.8*near),1.1,deepest)
  // Poor drops float past the tape and drift towards midcourt.
  const loss=clamp((.86-q)/.7,0,1)
  return {x:side*(1-.64*loss),z:-depth-(shot===2?loss*(p.z>backLine?1.5:2.25):0)}
}
// Before a shot is picked, how many steps ahead the racket starts to follow the
// shuttle, and how far it goes.
const noticed=24,sensed=.8
// A warm-up partner wants to keep it going, so they reach almost everything.
const helpful={run:7,reaction:.03,reach:1.25}
// Preserve solved landing positions and net impacts while tuning flight time
// independently of the movement, jump and preparation clocks.
const returnPace=[1.1,1.3,1.2,1.86] // clear, drive, drop, smash
function paced(path,rate){
  const end=path.length-1
  const ticks=Math.round(end/rate)
  const step=end/ticks
  const out=Array.from({length:ticks+1},(_,i)=>{
    const t=Math.min(end,i*step)
    const j=Math.floor(t)
    const a=path[j], b=path[Math.min(j+1,end)]
    const p={...a}
    for(const k of ['x','y','z'])p[k]+=(b[k]-a[k])*(t-j)
    for(const k of ['vx','vy','vz'])p[k]=(a[k]+(b[k]-a[k])*(t-j))*step
    if(i===ticks)return {...path[end],vx:p.vx,vy:p.vy,vz:p.vz}
    return p
  })
  // These seven numbers rebuild the whole flight on another device.
  const {x,y,z,vx,vy,vz}=path[0]
  out.launch=[x,y,z,vx,vy,vz,rate]
  return out
}
export function replay([x,y,z,vx,vy,vz,rate]){return paced(trajectory({x,y,z},{vx,vy,vz}),rate)}
// A smash straight down the line is the fastest. Turning it across the court
// costs pace, so defenders can cover the straight one first.
export const crossPace=(from,to)=>1-.32*clamp((Math.abs(to-from)-.6)/2.6,0,1)
// Solve the outgoing angle against the tape, including crosscourt shots.
// Poor contact floats farther into court, without turning a block into a lob.
function touchShot(start,target,loss,float=.19){
  let lo=-7,hi=14,path
  for(let i=0;i<10;i++){
    const rise=(lo+hi)/2
    const trial=plan({rise},target.x,target.z,1,start)
    const j=trial.findIndex(p=>p.z*start.z<=0)
    if(j<1){lo=rise;continue}
    const a=trial[j-1],b=trial[j],u=a.z/(a.z-b.z)
    const gap=a.y+(b.y-a.y)*u-netHeight(a.x+(b.x-a.x)*u)
    if(gap<.085+float*loss)lo=rise
    else{hi=rise;path=trial}
  }
  return path||plan({rise:hi},target.x,target.z,1,start)
}
// Sample once, before paying for the new smash. A tired player can still
// make clean contact. The host alone changes launch velocity for a mishit.
export function mishitRisk(energy,shot,quality,wide,jump){
  const tired=clamp(1-energy/fatigueLimit,0,1)
  return tired*[.82,1,.74,1.12][shot]*(.05+.11*(1-quality)+(wide?.045:0)+(jump?.03:0))
}
// How likely a reply is to pop up short and high, where it can be smashed.
// Fast smashes and rushed or stretched contact cause it. A well-timed block
// against an ordinary smash almost always stays tight.
export function looseRisk(quality,speed=0,steady=1){
  const pressure=Math.max(0,speed-130)/160
  return clamp((pressure+(speed?.62:.5)-quality*1)*(speed?1.05:1.3),0,.8)*steady
}
function floater(start,x){
  const depth=2.25+Math.random()*1.05
  let rise=Math.sqrt(19.62*Math.max(.8,3.35+Math.random()*.4-start.y))+.7
  let path=plan({rise},x,-depth*Math.sign(start.z),1,start)
  while(path.at(-1).net&&rise<14)path=plan({rise:rise+=.6},x,-depth*Math.sign(start.z),1,start)
  return paced(path,1.06)
}
// A poor shot that still gets somewhere: a low lift into the middle of the
// court. The other side may attack it, but from too far back for an easy kill.
function midcourt(start,x){
  const depth=4.05+Math.random()*.6
  let rise=Math.sqrt(19.62*Math.max(.5,2.75+Math.random()*.35-start.y))+.6
  let path=plan({rise},x,-depth*Math.sign(start.z),1,start)
  while(path.at(-1).net&&rise<14)path=plan({rise:rise+=.5},x,-depth*Math.sign(start.z),1,start)
  return paced(path,1.14)
}
// Only really poor contact hands over a kill every time.
const gone=q=>q<.25||Math.random()<.35
// A high one near the net, driven flat over everybody to the back of the court:
// the flattest line that still clears the tape. It is a finish of its own.
function punchOver(start,x,depth,loss=0){
  let rise=-3,path=plan({rise},x,-depth*Math.sign(start.z),1,start)
  while(path.at(-1).net&&rise<9)path=plan({rise:rise+=.4},x,-depth*Math.sign(start.z),1,start)
  return loss?plan({rise:rise+3*loss},x,-depth*Math.sign(start.z),1-.12*loss,start):path
}
const punchPace=1.5
// A short, high shuttle that the receiving side can hit down on.
export function attackable(path){
  const end=path.at(-1)
  return !end.net&&end.z>.6&&end.z<=3.75&&path.some(f=>f.z>.4&&f.z<3.4&&f.y>=2.15&&f.vy<0)
}
// One over your head that comes down in midcourt instead of at the back. There is
// time to step in, and a smash from there is worth far more than one from deep.
export function sitting(path){
  const end=path.at(-1)
  return !end.net&&end.z>3.75&&end.z<=5.15&&path.some(f=>f.z>.4&&f.y>=2.62)&&path.some(f=>f.z<4.75&&f.y>=2.3&&f.vy<0)
}
// Clears from the back do not always get there. Better hands and fresh legs do it less.
const fallsShort=(steady,strain=0,deep=false)=>Math.random()<.46*steady+.25*strain+(deep?.12:0)
const shortClear=()=>4.15+Math.random()*.8
// How hard to send it up so that it tops out about there. A shuttle slows down
// on the way, so it takes a little more than it would for a ball.
const upTo=(top,y)=>Math.sqrt(19.62*Math.max(.3,top-y))+.55
// A poor clear comes out low and short. Only a clean one goes up high.
const lowTop=3.3
// The most steps a clear or a lift stays up, about two seconds.
const longest=204
// How much more a smash carries from up there. A jump adds its own.
const sitPace=1.22
function mishit(path,shot,side,roll){
  const {x,y,z,vx,vy,vz}=path[0]
  const strength=.8+.4*roll
  if(side&&roll<.38){
    // An open racket face sends the shuttle towards the sideline.
    const angle=side*.096*strength
    return trajectory({x,y,z},{vx:vx*Math.cos(angle)-vz*Math.sin(angle),vy,vz:vz*Math.cos(angle)+vx*Math.sin(angle)})
  }
  if(shot===0||shot===1&&roll>.74){
    // Too much carry on a lift or a flat push.
    const scale=1+.19*strength
    return trajectory({x,y,z},{vx:vx*scale,vy:vy+.8*strength,vz:vz*scale})
  }
  // Lower launch angle. Run this after the normal net-clearance solver.
  return trajectory({x,y,z},{vx,vy:vy-[0,2.7,1.05,2.6][shot]*strength,vz})
}
function returnShot(p,shot,target,q,defend,error,putaway,pace=1,jumped=false,{punch=false,loft=0,flat=0,short=false}={}){
  // A low contact demands a lift. An overhead smash can travel downwards.
  // Off a jump a clear is punched flatter, still well over anyone's reach.
  let rise=[jumped&&!defend?7.8:8.8,1.5,2.35,-3.5][shot]+Math.max(0,2.3-p.y)*2.4
  // In doubles nobody hangs one up in the air. It goes over the player at the net
  // and no higher than that takes.
  if(shot===0)rise-=flat*(2+Math.max(0,2.3-p.y)*.7)
  // Near the net there is room to hit almost straight down.
  if(shot===3)rise+=(1-q)*6-5.5*q*clamp((3-p.z)/2.2,0,1)*clamp((p.y-1.85)/.4,0,1)
  const loss=clamp((.86-q)/.7,0,1)
  if(defend&&shot===0){
    rise=11.1-2.4*flat
    target.z=Math.min(.8*loss-5.3,target.z)
  }
  // The worse the contact, the lower it stays, so it never hangs in the air.
  if(shot===0){
    const low=short?1:clamp(loss*1.5,0,1)
    rise+=(Math.min(rise,upTo(lowTop,p.y))-rise)*low
  }
  const power=defend?1-.09*loss:1-(shot===0?.2:.29)*loss
  let path
  const start={x:p.x,y:p.y,z:p.z}
  if(punch){
    path=punchOver(start,target.x,clamp(-target.z,5.6,6.2),loss)
    return paced(error?mishit(path,shot,error.side,error.roll):path,punchPace*(1-.2*loss)*pace)
  }
  if(shot===2){
    if(p.z<2.15||defend){
      const depth=p.z<2.15?.61:.89
      target.z=-clamp(depth+(Math.abs(target.z)-1.35)*.19,.48,p.z<2.15?.94:1.28)
    }else target.z=Math.min(-.85,target.z-dropDepth(cleanness(q),jumped)+shots[2].depth)
    path=touchShot(start,target,loss+loft,!defend&&p.z>backLine?.09:.19)
    // Off a jump it is the steeper one, not a much faster one.
    return paced(error?mishit(path,shot,error.side,error.roll):path,defend||p.z<=backLine?1.12:jumped?1.23:1.2)
  }
  for(let i=0;i<18;i++){
    path=plan({rise},target.x,target.z,power,start)
    if(!path.at(-1).net||shot!==0&&q<.45)break
    rise+=.65
  }
  if(error)path=mishit(path,shot,error.side,error.roll)
  // Shorter paths need a little extra pace to keep a net kill sharp.
  const boost=putaway?1+putaway*clamp(1-p.z/3.05,0,1):1
  const rate=returnPace[shot]*(jumped&&shot===0&&!defend?1.07:1)*(shot===0?1:1-.23*loss)*boost*pace*(shot===3?crossPace(p.x,target.x):1)
  // One dug out from under the tape has to go steeply up. It still comes down in time.
  return paced(path,shot===0?Math.max(rate,path.length/(flat?longest*.88:longest)):rate)
}
// A beginner's smash from the back of the court, next to a full one.
const deepPace=.6
// A perfect high serve comes down on the back line, where a smash has no bite.
const guardedPace=.8
// Leaving the floor puts the whole body behind a smash.
const jumpPace=1.1
// Against a friend the shuttle also has to travel between the two of you, so a smash
// is a little slower there. A kill at the net loses less of it.
const friendlyPace=putaway=>putaway?.94:.88
// Falling away from it, there is no weight to put into it. `back` is how fast the
// body is going backwards at the hit, in metres a second.
const driftPace=back=>1-.2*clamp((back-.5)/2,0,1)
// How fast a leap can carry you sideways, in metres a second.
const leapSpeed=4
const netBack={}
// The closer to the tape it is played, the closer behind it can land.
const tight=({z})=>clamp(.52-.5*z,.7,1.3)
// What a bot can play from the back: high and deep, flat over your head, tight
// drops to both sides, and a fast one that lands further in.
const backShots=[
  {often:1.8,x:1.65,z:6.25,rise:9,pace:1.08},
  {often:1.5,x:1.7,z:6.05,rise:6.3,pace:1.14},
  {often:1.1,x:1.8,z:5.6,rise:4.9,pace:1.1},
  {often:1.1,x:1.5,z:1.5,rise:4.2,pace:1.04},
  {often:1.1,x:1.6,z:1.45,rise:4.2,pace:1.06,straight:true},
  {often:1,x:1.75,z:2.55,rise:4.2,pace:1.12,straight:true},
  {often:.8,x:1.2,z:2.6,rise:4.2,pace:1.12}
]
const still=new Set()
// Metres a second at a full run.
const runSpeed=5.15
// Going back is quicker, so a clear over your head after a drive can be reached.
const backSpeed=6.1
// The dash in to meet a drop at the tape, before it falls. Nobody runs faster than
// this in any direction.
const dashSpeed=6.6
// Real matches allow 25 seconds between points to be ready to serve.
export const serveLimit=25
// The shot that suits this shuttle. Beginners get it from one button.
export function bestShot(game){
  if(game.warm)return game.warm.shot
  if(game.netOnly||game.smashIncoming)return 2
  if(game.putaway&&(game.energy??100)>8)return 3
  if(game.player.receiving)return 0
  const end=game.landing||game.path.at(-1)
  return game.loose||end.z<5.35&&(game.energy??100)>35?3:0
}
export class Practice{
  constructor(rally=false,sound=()=>{},rules={}){
    this.rules=rules
    this.match=rules.mode==='match'
    this.rate=.85
    this.trainer=rules.mode==='trainer'
    this.score=[0,0]
    this.server=this.match?0:1
    this.stamina=true
    this.energy=100
    this.rested=0
    // How often drops get a net shot back lately, from 0 to 1.
    this.nets=.5
    this.runDistance=0
    this.stillTime=0
    this.shotList=rules.shots?.length?rules.shots:['Drop','Midcourt lift']
    this.level=levels[rules.level]||levels.Normal
    this.gentle=this.level===levels.Easy
    // A tournament opponent has their own way of playing, and a shorter game.
    if(rules.tune)this.level={...this.level,...rules.tune}
    // What the two characters are good at (stats.js). Nobody has an edge by default.
    this.edge=rules.edges?.[0]||level0
    const foe=rules.edges?.[1]||level0
    if(rules.edges)this.level=tuneBot(this.level,foe)
    this.target=rules.target||21
    this.legs=this.match?new Legs(foe.stamina,this.level.tough):null
    this.pro=this.level.pro&&this.match?new Pro(foe,this.legs,this.level.tough):null
    this.attack=new Attack()
    this.player=athlete(0,3.78)
    this.player.lefty=!!rules.lefty
    this.bot=athlete(-.5,5.1)
    this.bot.level=this.level
    this.bot.lefty=!!rules.foeLefty
    this.bot.wind=.65
    this.warm=rules.mode==='warmup'?new Routine(rules.warm):null
    if(this.warm)this.bot.level={...helpful,pace:this.level.pace}
    this.rally=this.match||!!this.warm||(!this.trainer&&rally)
    this.hits=0
    this.best=0
    this.sound=sound
    this.phase='ready'
    this.shot=null
    this.count=0
    this.feedback='Ready'
    this.speed='–'
    this.p=origin
    this.tick=0
    this.path=[origin]
    this.clock=0
  }
  serve(){
    const side=this.score[this.server]%2?-1:1
    const dir=this.server?-1:1
    // Right behind the short service line in doubles, further back in singles.
    const here=serverSpot(side,this.doubles),there=receiverSpot(side,this.doubles),[mine,theirs]=this.server?[there,here]:[here,there]
    this.player=stand(this.player,mine.x,mine.z)
    this.bot=stand(this.bot,theirs.x,theirs.z)
    this.bot.level=this.legs?.slow(this.level)??this.level
    this.hits=0
    this.shot=null
    this.jumpRequested=false
    this.feedback=this.server?'Bot serves':'You serve'
    this.stroke=''
    this.speed='–'
    const start={x:dir*(here.x-.29*hand(this.server?this.bot:this.player)),z:dir*(here.z-.41),y:1.08}
    this.phase='serve'
    const actor=this.server?this.bot:this.player
    actor.serviceSide=side
    actor.low=1
    this.player.poised=this.bot.poised=true
    this.serviceKey=null
    this.charge=this.serveAim=0
    this.serveNote=this.fault=''
    this.skipping=false
    this.serveLeft=serveLimit
    this.netOnly=false
    this.p={...start,vx:0,vy:0,vz:0}
    this.path=[this.p]
    this.tick=0
    this.goal=null
    if(this.server){
      this.serviceKey=[2,4].includes((this.score[1]+this.score[0])%5)?'j':'i'
      const {charge,aim}=botServe(this.serviceKey,this.steady)
      this.charge=charge
      this.serveAim=aim
      // Give the receiver a moment to settle before the bot serves.
      this.phase='receive'
      this.wait=readyTime
    }
  }
  award(winner,reason){
    if(reason){this.smashed=false;this.ended=null}
    this.server=winner
    const won=scorePoint(this.score,winner,this.target)
    this.feedback=(winner?'Bot':'You')+(won?' won the game':' · Point')+reason
    this.phase=won?'over':'rest'
    this.wait=restTime
    this.player.serviceSide=this.bot.serviceSide=0
    this.player.poised=this.bot.poised=false
    this.played=this.score[0]+this.score[1]
    this.chase=null
    this.legs?.rest()
    this.pro?.rest()
    this.pro?.score(this.score[1],this.score[0])
    react(this.bot,winner===1)
  }
  // The shuttle falls from the server's hand when time runs out.
  drop(){
    this.p={...this.p,y:.03,vx:0,vy:0,vz:0}
    this.path=[this.p]
    this.tick=0
  }
  chargeServe(){
    this.clock+=dt
    this.recoverEnergy()
    advanceFeet(this.player,dt)
    if(!this.serviceKey){
      // Counts real seconds at any game speed. Lessons never run out.
      if((this.match||this.duel)&&!this.tutorial)this.serveLeft-=dt/this.rate
      if(this.serveLeft<=0&&!this.duel){this.drop();this.award(1,' · Time')}
      return
    }
    this.charge=Math.min(1,this.charge+dt/chargeTime)
    this.player.wind=.06+.18*this.charge
    const [from,to]=best[this.serviceKey]
    if(this.charge>=(this.easy?(from+to)/2:1))this.launchServe()
  }
  launchServe(){
    const dir=this.server?-1:1,side=this.score[this.server]%2?-1:1
    const short=this.serviceKey==='j'
    const actor=this.server?this.bot:this.player
    actor.serviceSide=0
    actor.hitOffset=[-.29*hand(actor),1.08,-.41]
    actor.stroke=short?2:0
    actor.duration=actor.swing=.33
    actor.served=true
    this.player.poised=this.bot.poised=false
    recordImpact(actor,this.clock,true)
    const {path,fault,quality,early}=servicePath(this.p,dir,side,this.serviceKey,this.charge,touchShot,this.doubles,this.serveAim)
    this.fault=fault
    this.serveNote=fault||this.easy?'':serveNote(quality,early)
    this.sound('hit',short?.32:.62,!!this.server,actor.stroke,this.p.x,this.p.y)
    this.path=paced(path,(this.server?this.level.pace:1)*(short?.9:1.13))
    this.p=this.path[0]
    this.lastShot='Serve'
    this.serviceShort=short
    this.stroke=short?'Short':'High'
    this.quality=quality
    this.feedback=fault?'Fault · '+fault:this.server?'Bot serves':'In play'
    if(this.server){
      this.phase='incoming'
      this.player.receiving=short
      this.player.split=0
      this.findGuide(true)
      this.netOnly=short
    }else{
      this.phase='outgoing'
      this.bot.split=0
      // A high serve that falls short is there to be smashed.
      this.punish=!short&&!fault&&quality<.55&&!this.tutorial&&Math.random()<.45/this.steady
      if(!this.duel&&!fault)this.goal=intercept(this.path,this.bot,this.punish)
    }
  }
  recoverEnergy(distance=0,depth=0){
    const live=this.phase==='incoming'||this.phase==='outgoing'||this.phase==='cover'
    if(this.stamina&&live&&distance>dt*1.25){
      this.stillTime=0
      this.runDistance+=distance
      // Allow a short adjustment before charging for sustained footwork.
      const billable=Math.min(distance,this.runDistance-.4)
      if(billable>0){
        const cost=billable*(.22+.14*Math.abs(depth)/distance)*(1+3*this.long)*this.effort
        this.energy=Math.max(0,this.energy-cost)
        this.rested=Math.min(this.rested,.32)
        return
      }
    }else{
      this.stillTime+=dt
      if(!live||!this.stamina||this.stillTime>.15)this.runDistance=0
    }
    this.rested+=dt
    if(this.rested>.58)this.energy=Math.min(100,this.energy+dt*(this.phase==='rest'?11:live?7*(1-.75*this.long):7)*(1+.12*this.edge.stamina))
  }
  // From 0 to 1 once a rally gets long. From then on every step and every shot
  // costs you more, as it does a bot (legs.js), and you hardly get any back.
  get long(){return (this.match||this.duel)&&!this.cpu&&!this.tutorial?clamp((this.hits-(this.doubles?2:3))/(this.doubles?3:6),0,1):0}
  // How much everything costs this character. Better stamina, less tired.
  get effort(){return 1-.18*this.edge.stamina}
  // Straight on to the next serve. Emotes speed up and nobody starts another.
  hasten(){
    this.restFor=Infinity
    wrapUp(this.player)
  }
  // Against a bot it is up to you.
  next(){
    if(!this.match||this.phase!=='rest'||this.skipping||this.wait<=skipTime)return false
    this.skipping=true
    this.wait=skipTime
    this.hasten()
    wrapUp(this.bot)
    return true
  }
  // `spot` is where this player starts the next rally, `left` the time until then.
  afterPoint(input,spot=null,left=0){
    this.clock+=dt
    this.restLeft=spot?left:Infinity
    this.player.poised=false
    if(this.restOf!==this.played){this.restOf=this.played;this.restFor=0}
    if(!this.choosing)this.restFor+=dt
    if(spot)hurry(this.player,left)
    const down=grounded(this.player)
    this.stroll=down?[0,0]:spot&&left<walkTime?strollTo(this.player,spot,left):null
    this.move(down?still:input)
    this.stroll=null
    this.player.approach=null
  }
  cheer(kind){
    if(this.phase!=='rest'&&this.phase!=='over')return false
    // The next serve is about to start. Before that it makes its own time.
    if(this.restLeft<.6||this.restLeft<Infinity&&this.restFor>lastCall)return false
    return cheer(this.player,kind)
  }
  start(from=origin){
    if(this.match&&from===origin){this.serve();return}
    const opening=from===origin
    if(opening)this.hits=0
    if(this.trainer){
      this.feed=this.shotList[this.count%this.shotList.length]
      if(this.feed==='Net shot'){
        from={x:0,y:1.38,z:-1.15}
        this.bot=athlete(-.42,1.48)
        this.bot.level=this.level
      }
    }
    this.goal=null
    const bot=this.bot
    bot.hitOffset=[-from.x-bot.x,from.y-(bot.jump||0),-from.z-bot.z]
    bot.duration=.34
    bot.swing=bot.duration
    bot.served=false
    bot.missed=false
    bot.approach=null
    this.player.split=0
    this.player.recovery=null
    this.jumpRequested=false

    this.phase='incoming'
    this.fault=''
    const [x,z]=feeds[this.count++%feeds.length]
    const start={x:from.x,y:from.y,z:from.z}
    // Lift from below the tape. When balanced, vary replies based on the
    // space left by the player's last stroke.
    let targetX=this.rally&&opening?.52:x
    let targetZ=this.rally&&opening?4.7:z
    let rise=9+Math.max(0,1.9-from.y)*1.4
    let pace=1.1
    if(!opening&&this.rally){
      const pattern=(this.hits+this.score[0]+2*this.score[1])%5
      if(this.lastShot==='Smash'&&from.y<1.4&&(pattern===3||pattern===1&&this.level.floor<.7)){
        // Take pace off a hard smash and block towards the open forecourt.
        targetZ=1.57
        targetX=(this.player.x>0?-1:1)*(this.level.floor<.7?1.85:1.15)
        pace=1.04
      }else if(from.y<1.2){
        targetZ=6.05
        rise=10.6
        // Up at the net it can also stay short, most of all when you hang back.
        if(from.z>-2.6&&this.match&&!this.gentle&&Math.random()<(this.lately?.[0]===netBack?.12:this.player.z>3.1?.42:.24)){
          targetZ=tight(from);targetX=(Math.random()<.5?1:-1)*(.8+Math.random()*.7);pace=1
          this.lately=[netBack,this.lately?.[0]]
        }
      }else if(this.lastShot==='Serve'){
        targetX=(this.player.x>0?-1:1)*1.35
        targetZ=pattern===2?1.8:5.65
      }else if(this.hits===1&&this.match&&!this.gentle&&targetZ>3){
        // The first clear of a rally goes deep as well.
        targetZ=5.9
      }else if(this.hits>1){
        const openSide=this.player.x>0?-1:1
        if(from.z<-backLine&&from.y>1.6&&this.match&&!this.gentle){
          const play=this.vary(from)
          targetX=(play.straight?Math.sign(from.x)||openSide:openSide)*play.x
          targetZ=play.z;rise=play.rise;pace=play.pace
        }else if(this.player.z>4.35&&this.hits%2===0){
          targetZ=1.55;targetX=openSide*1.4;rise=4.2;pace=1.04
        }else if(this.quality<.56||this.hits%3===0){
          targetX=openSide*1.8;targetZ=5.6;rise=4.9;pace=1.1
        }else{
          targetX=openSide*1.65;targetZ=6.25
        }
        // Someone who loves the net brings you forward more often.
        if(this.level.net&&from.y>1.2&&from.z>=-backLine&&Math.random()<this.level.net){
          targetZ=1.55;targetX=openSide*1.4;rise=4.2;pace=1.04
        }
      }
    }
    let smash=null
    let attack=!opening&&this.rally&&from.y>2.09&&(this.lastShot==='Clear'||this.lastShot==='Lift')&&(this.hunt??this.hits%2===1)||
      !opening&&this.rally&&this.lastShot==='Serve'&&this.punish&&this.level.kill&&from.y>2.09
    if(attack){
      targetX=this.player.x+(this.player.x< -1.25?.8:-.8)
      targetX=clamp(targetX,-2.22,2.22)
      targetZ=5.25
      rise=-2.45
      pace=1.12
      if(this.match&&!this.tutorial)smash=this.pickSmash(from)
    }
    // Good attacks force a mistake. So does a tight net shot, less often.
    const {steady}=this,served=this.lastShot==='Serve'
    // A serve off the bright green cannot be attacked, whoever is over there.
    const safe=served&&this.quality>=1
    if(safe)attack=false
    const worn=this.tutorial?0:this.legs?.tired||0
    const struggle=opening||!this.rally||this.trainer||this.warm||this.tutorial?0:.3*worn+(
      this.lastShot==='Smash'||this.lastShot==='Net kill'?(.2+Math.max(0,this.speed-130)/160)*steady:
      this.lastShot==='Drive'&&this.rushed?.6*steady:
      served?this.quality>=1?.16*steady:0:
      from.y<.95&&this.quality>.8&&(this.lastShot==='Drop'||this.lastShot==='Block')?(this.leapt?.3:.2)*steady:
      // Pinned behind the back line, there is not much left to hit with.
      this.lastShot==='Clear'&&from.z<-5.75?(this.leapt?.26:.16)*steady:0)
    let loose=struggle>0&&Math.random()<struggle
    // The bot takes the same chance when you leave one up.
    const gift=this.level.kill&&!opening&&this.rally&&!this.warm&&!this.trainer&&this.gift&&from.y>1.95
    if(gift){
      attack=true
      targetX=clamp((this.player.x>0?-1:1)*(this.gentle?.7:1.7),-2.2,2.2)
      targetZ=4.7;rise=-2.6;pace=1.24
      if(this.match&&!this.tutorial)smash=this.pickSmash(from)
    }
    if(loose)attack=false
    // Not every kill is a smash. Some get punched flat to the back instead.
    let punch=gift&&!loose&&!this.pro&&from.y>1.6&&from.z>-3.2&&Math.random()<.32
    if(punch){attack=false;targetZ=5.9;rise=2.6;pace=punchPace}
    // Drives come back flat more often than not, and some rallies turn flat.
    const flat=this.lastShot==='Drive'
    // A short serve that floats asks for one.
    const floated=served&&this.serviceShort&&this.quality<.6
    const drives=!opening&&this.rally&&!this.warm&&!this.trainer&&!this.tutorial&&!loose&&!attack&&!punch&&!safe&&from.y>.95&&from.y<2.35&&from.z<(floated?-.3:-1.6)&&
      Math.random()<(flat?.45:floated?.75:served?.1:this.lastShot==='Smash'?.1:.2)*(this.beginner&&!flat?.6:1)*(this.level.kill?1:.55)*(this.level.flat||1)
    if(drives){
      targetX=clamp(this.player.x*.4+(Math.random()-.5)*2.6,-1.9,1.9)
      targetZ=5.2;rise=2.6;pace=floated?1.32:1.22
    }
    let short=targetZ<3&&!opening&&this.rally&&!gift
    if(!drives&&!opening&&this.rally&&this.gentle){
      if(short){targetX*=.66;targetZ=1.93}
      else if(!gift&&((!attack&&this.hits%2===0)||(attack&&this.hunt===undefined&&this.hits%4===3))){
        attack=false
        targetX=.32
        targetZ=4.78
        rise=8.3
      }
    }
    // A Pro looks at where you are and what it can do with the shuttle.
    const arrival=this.arrival
    this.arrival=null
    let wild=!loose&&!opening&&worn>0&&Math.random()<this.legs.slip
    if(this.pro&&!opening&&this.rally&&!this.tutorial){
      const shot=this.pro.reply(from,this.player,arrival,{gift,energy:this.energy,taste:this.level.taste,serve:served?this.quality:0,leap:bot.jump>.045,dive:!!arrival?.leap})
      const {kind}=shot
      loose=arrival?.defence?arrival.loose:struggle>0&&Math.random()<(struggle+.25*(arrival?.stretch||0))*(1-.6*this.pro.tough)
      attack=kind==='smash'&&!loose
      short=(kind==='block'||kind==='net'||kind==='drop'||kind==='fast')&&!loose
      wild=shot.error&&!loose
      punch=kind==='punch'&&!loose
      targetX=shot.x;targetZ=shot.z
      rise={smash:-2.6,drive:2.6,punch:2.6,clear:9.2,flat:6.3,lift:10.4}[kind]??2
      pace={smash:gift?1.28:1.24,drive:1.24,punch:punchPace,clear:1.08,flat:1.16,lift:1.1,fast:1.08}[kind]??1.06
      bot.home=shot.home;bot.homeX=shot.homeX
      smash=attack?this.pickSmash(from):null
    }
    if(smash&&attack){
      targetX=smash.x;targetZ=smash.z
      pace*=smash.pace
      // Near the net, or off the ground, it hits down steeply.
      rise-=4*clamp((3+from.z)/1,0,1)*clamp((from.y-1.85)/.4,0,1)+(bot.jump>.045?1.2:0)
      if(bot.jump>.045)pace*=jumpPace
    }
    if(this.trainer){
      attack=this.feed==='Smash'
      short=this.feed==='Drop'||this.feed==='Net shot'
      const side=Math.floor((this.count-1)/this.shotList.length)%2?1:-1
      const params={
        Clear:[1.3,6.05,9.7],Drive:[1,5.65,3.15],Drop:[1.05,1.87,2],
        Smash:[.94,5.5,-1.85],'Net shot':[.73,1.05,2],'Midcourt lift':[.34,4.82,8.8]
      }[this.feed]
      targetX=side*params[0];targetZ=params[1];rise=params[2]
      pace=this.feed==='Net shot'?.78:1.1
    }
    if(this.warm){
      const drill=this.warm.feed()
      // A smash needs height. After a low return, lift once and reset.
      const feed=drill.feed==='Smash'&&from.y<2.02?'High lift':drill.feed
      attack=feed==='Smash'
      short=feed==='Net shot'
      const wide=(this.count%2?1:-1)*(this.gentle?.45:this.level===levels.Normal?.75:1.1)
      const params={
        Clear:[6,9.4],Drive:[5.6,3.15],Smash:[5.4,-1.85],'Net shot':[1.12,2],'High lift':[5.5,10.2]
      }[feed]
      targetX=wide*(short||feed==='High lift'?.6:1);targetZ=params[0];rise=params[1]
      pace=1.1
      this.player.home=drill.you
      bot.home=drill.bot
    }
    // Now and then a net shot sits up. Better hands and calmer feet do it less.
    const real=this.rally&&!opening&&!this.warm&&!this.trainer&&!this.tutorial
    // From the back of the court it is harder still, so more of those float.
    const high=short&&real&&Math.random()<(from.z<-backLine?.46:.3)*steady+(this.pro?.12:.2)*(arrival?.strain||0)?.8+Math.random()*2:0
    let lifted=false
    if(real&&!attack&&!short&&!loose&&!punch&&!wild&&rise>6&&from.z<-backLine&&from.y>1.5&&
      // Off a serve only a perfect one earns it.
      (!served||this.quality>=1&&Math.random()<.5)&&fallsShort(steady,arrival?.strain,from.z<-5.4)){
      lifted=true;targetX*=.7;targetZ=shortClear();rise=upTo(lowTop+.1+Math.random()*.3,from.y);pace=1.06
    }
    let path=punch?punchOver(start,targetX,targetZ):short?touchShot(start,{x:targetX,z:targetZ},Math.max(high,this.gentle?1.12:.2)):plan({rise},targetX,targetZ,1,start)
    while(path.at(-1).net&&rise<15)path=plan({rise:++rise},targetX,targetZ,1,start)
    // A late pickup close to the tape cannot always be lifted to the baseline.
    // Offer a reachable straight reply instead of forcing a crosscourt winner.
    if(!opening&&this.rally&&path.at(-1).net&&from.z> -1.5){
      targetX=clamp(from.x*.78,-1.9,1.9)
      for(const depth of [3.9,2.7,1.7]){
        path=plan({rise:8.6},targetX,depth,1,start)
        if(!path.at(-1).net)break
      }
      attack=false
      short=path.at(-1).z<3
      rise=8.6
      pace=1.03
      // Good hands keep some of those tight instead of popping them up.
      if(this.match&&!this.gentle&&!loose&&Math.random()<1-.55*steady){
        path=touchShot(start,{x:targetX*.8,z:tight(from)},Math.max(high,.2))
        short=true;pace=1
      }
    }
    if(loose){
      path=(Math.random()<.5?floater:midcourt)(start,clamp(targetX*.5,-1.3,1.3))
      short=false;rise=9
      pace=1
    }
    bot.stroke=attack?3:short?2:rise<6&&!lifted?1:0
    // Every shot takes something out of them, and shows on the next one.
    if(this.legs&&!this.tutorial){
      if(!opening)this.legs.hit({smash:attack,jump:bot.jump>.045,stretch:arrival?.strain??arrival?.stretch})
      bot.level=this.legs.slow(this.level)
    }
    // It follows its own drop in, further the more often you answer with a net shot.
    // That leaves the back of the court open.
    if(this.match&&!this.warm&&!this.trainer&&!this.tutorial){
      const close=from.z<-backLine?3.2-.8*this.nets:2.75
      bot.follow=short&&!this.gentle
      if(!this.pro)bot.home=short&&!this.gentle?close:3.72
      else if(short)bot.home=Math.min(bot.home??close,close)
    }
    this.player.receiving=attack||short||rise<5.5&&!lifted
    recordImpact(bot,this.clock)
    this.sound('hit',bot.stroke===2?.31:.75,true,bot.stroke,from.x,from.y,bot.jump>.045)
    if(loose)pace=1
    else if(this.rally||this.trainer)pace*=this.level.pace*(short?.86:1)
    if(attack)pace*=crossPace(start.x,targetX)
    // Even a Pro finds the net or the wrong side of the line.
    if(wild&&!path.at(-1).net)path=mishit(path,bot.stroke,Math.sign(targetX),Math.random())
    this.path=loose?path:paced(path,pace)
    this.p=this.path[0]
    this.tick=0
    this.shot=null
    this.chase=null
    this.findGuide()
  }
  // From the back of the court there is always more than one good answer. What was
  // just played is less likely to come again.
  vary(){
    const [last,before]=this.lately||[],deep=this.player.z>4.2,up=this.player.z<3.3,net=1+2*(this.level.net||0)
    const list=backShots.map(s=>({s,w:s.often*(s.z<3?net*(deep?1.8:up?.6:1):up?1.8:1)*(s===last?.15:s===before?.6:1)}))
    let roll=Math.random()*list.reduce((a,b)=>a+b.w,0)
    const {s}=list.find(o=>(roll-=o.w)<0)||list[0]
    this.lately=[s,last]
    return s
  }
  pickSmash(from){
    const {x,z,vx}=this.player
    return this.attack.pick({from:{x:from.x,y:from.y,z:-from.z},rivals:[{x,z,vx}],skill:this.level.skill})
  }
  // The bot goes for one it cannot reach: a full stretch, and fresh air.
  whiff(){
    const {bot,chase:{point}}=this
    this.chase=null
    const at=stretched(bot,point)
    bot.hitOffset=[at.x-bot.x,at.y,at.z-bot.z]
    recordImpact(bot,this.clock)
    bot.stroke=0
    bot.duration=bot.swing=.34
    bot.served=false
    bot.missed=true // it never touched it, so a replay must not count it
    bot.approach=null
  }
  // Somebody who picks a shot at the last moment has been watching the shuttle
  // come in. Whichever shot it will be, the racket is already most of the way
  // there. Only the picture uses this, never the hit.
  follow(){
    const a=this.player,old=a.sense,was=old?.weight||0
    a.sense=null
    if(this.phase!=='incoming'||this.cpu||a.swing||this.whiffed||this.fault)return
    // A jump to the side reaches further, so be ready for that as well.
    const who=a.receiving?a:Object.assign(Object.create(a),{leap:true,jump:a.jump||.01})
    let first=-1
    if(this.shot===null)for(let i=0;i<=noticed&&this.path[this.tick+i]&&first<0;i++)
      if([0,2].some(shot=>contact(who,this.path[this.tick+i],shot,1)>0))first=i
    // Once a shot is picked the real forecast takes over from here.
    const want=this.shot!==null?was:first<0?0:sensed*(1-first/noticed)
    const weight=clamp(want,was-.05,was+.07)
    if(weight<.01)return
    const to=this.path[this.tick+Math.max(0,first)],point={x:to.x,y:to.y,z:to.z}
    if(old)for(const k of ['x','y','z'])point[k]=old.point[k]+(point[k]-old.point[k])*.45
    a.sense={point,weight}
  }
  // Too far away, and still going for it: the last step, the arm stretched out, and
  // a swing that never touches it. Only once running flat out cannot save it.
  reachFor(previous){
    const a=this.player,left=this.path.length-1-this.tick,side=hand(a),there=Object.create(a)
    let near=null,saved=false
    for(let i=0;i<=left;i+=i<8?1:3){
      const p=this.path[this.tick+i],t=i*dt
      if(p.y<.2)break
      if(p.vy>=0||p.z<=0)continue
      // Straight under it as fast as anybody can go: is it still in reach by then?
      if(!saved){
        const dx=p.x-.17*side-a.x,dz=p.z+.12-a.z,go=Math.min(1,8.5*t/Math.max(.001,Math.hypot(dx,dz)))
        Object.assign(there,{x:a.x+dx*go,z:a.z+dz*go,jump:Math.max(a.jump,Math.min(.5,p.y-2.4,3*t))})
        saved=contact(there,p,this.shot,1,1)>0
      }
      if(i>26){if(saved)break;continue}
      const gap=Math.hypot(p.x-a.x-a.vx*t,p.y-1.15,p.z-a.z-a.vz*t)
      if(!near||gap<near.gap)near={gap,i,p}
    }
    if(!near||near.gap>3.4)return
    const {i,p}=near,at=outstretched({...a,x:a.x+a.vx*i*dt,z:a.z+a.vz*i*dt},p)
    if(!i&&!saved){
      a.approach=previous
      recordMiss(a,[at.x-a.x,at.y-a.jump,at.z-a.z],this.clock)
      Object.assign(a,{stroke:this.shot,served:false,missed:true,jumpedAtHit:false,strokeGuard:a.guard,recovery:null})
      a.duration=a.swing=.46
      a.approach=null
      this.whiffed=true
      return
    }
    const old=previous?.weight||0,weight=clamp(1-i/26,old-.05,old+(saved?clamp((1-old)/(i+1),.065,.2):.085))
    if(previous)for(const k of ['x','y','z'])at[k]=previous.point[k]+(at[k]-previous.point[k])*Math.max(.3,1/(i+1))
    a.approach={point:at,weight:Math.min(weight,.97),window:26*dt}
  }
  findGuide(service=false){
    this.whiffed=false
    this.hopped=false
    // Stand up to a loose one like any overhead, whatever stroke sent it.
    this.guarded=false
    this.loose=!this.fault&&!this.warm&&attackable(this.path)
    this.sits=!this.loose&&!this.fault&&!this.warm&&sitting(this.path)
    if(this.loose||this.sits)this.player.receiving=false
    this.aim={x:0,z:0}
    this.smashIncoming=this.player.receiving&&this.bot.stroke===3
    this.defenseAssist=0
    this.explicitAim=this.weak=this.deep=false
    // A short landing alone does not make a loose, high return unattackable.
    const short=this.player.receiving&&this.path.at(-1).z<=2.4
    // How far over the tape it passes.
    const cross=this.path.findIndex(f=>f.z>0)
    this.gap=cross>0?this.path[cross].y-netHeight(this.path[cross].x):0
    const popup=short&&this.path.find(f=>f.z>.16&&f.z<1.35&&f.y>=(this.cpu||this.gap<.24?1.85:1.72)&&f.vy<0)
    this.netOnly=short&&!popup
    if(this.netOnly)this.jumpRequested=false
    this.spot=this.path.find(f=>f.z>.7&&f.vy<0&&f.y<2.45)||this.path.at(-1)
    // Nobody has to wait for a drop to fall. Get there and it can be met at the tape.
    // A serve that skims it stays safe.
    const early=this.player.early=this.player.receiving&&!this.cpu&&!this.warm&&!this.trainer&&!this.tutorial&&
      !service&&(short||this.bot.stroke===2&&this.path.at(-1).z<3.6)
    if(this.player.receiving)this.spot=this.path.find(f=>f.z>(early?.36:.48)&&f.vy<0&&f.y<=(early?1.4:1.12))||this.spot
    // Everything here is measured from the racket hand, so left-handers mirror it.
    const side=hand(this.player),left=this.toLeft=this.player.receiving&&(this.spot.x-this.player.x)*side<0
    const above=!this.player.receiving&&this.spot.y>1.9&&overHead(this.spot,side)&&(this.spot.x-this.player.x)*side<.19
    this.guide={x:this.spot.x+(left?.63:above?.06:-.44)*side,z:this.spot.z+(this.player.receiving?.78:.34)}
    this.contactTime=this.path.indexOf(this.spot)*dt
    this.putaway=null
    if(!this.netOnly&&this.player.receiving&&(popup||this.bot.stroke===2)){
      const high=popup||this.path.find(f=>f.z>.16&&f.z<1.35&&f.y>1.64&&f.vy<0)
      if(high)this.putaway={x:high.x-.44*side,z:high.z+.69}
    }
    // Up there it can be met early and punched. Otherwise wait for net height.
    const top=this.punch?2.05:1.67
    const drive=this.path.find(f=>f.z>.45&&f.vy<0&&f.y<top)||this.spot
    this.driveGuide={x:drive.x-.65*side,z:drive.z+.34}
  }
  // Beginners run, choose and time everything by themselves. Bots have their own plans.
  get easy(){return !!this.beginner&&!this.cpu}
  // How often a bot slips up. Lower is better.
  get steady(){return this.level.steady+.5*(this.legs?.tired||0)}
  release(key){
    // A beginner's serve lets go by itself, always at the best moment.
    if(this.phase==='serve'&&this.serviceKey===key){if(!this.easy)this.launchServe();return}
    if(!this.beginner&&this.shot!==null&&keys[key]===this.shot&&this.prep>=.13)this.locked=true
  }
  press(key){
    if(this.beginner&&key==='k'&&!this.warm&&!this.cpu)return
    // One button does it all, unless a shot is already on its way.
    if(this.easy&&key===' '&&!this.fault&&this.shot===null){
      if(this.phase==='ready'){this.start();return}
      if(this.phase==='serve')key=this.doubles?'j':'i'
      else if(this.phase==='incoming')key=['i','k','j','l'][bestShot(this)]
    }
    if(this.phase==='ready' && (key==='enter'||key in keys))this.start()
    if(this.phase==='serve'){
      if(!this.serviceKey&&(key==='j'||key==='i'))this.serviceKey=key
      const side=Math.max(aimKeys.indexOf(key),['a','s','d'].indexOf(key))
      if(side>=0)this.serveAim=side-1
      return
    }
    if(this.fault&&this.phase!=='ready')return
    // A smash always goes down while the shuttle is overhead. For beginners
    // one from the back is slower, so waiting for a short one still pays off.
    // Attacking a shuttle below the net only gets it back softly.
    if(!this.cpu&&this.phase==='incoming'&&key in keys&&!this.warm&&!this.tutorial){
      const low=this.netOnly&&key==='k'&&!this.pushable||key==='l'&&(this.netOnly||this.player.early&&this.pushable)
      const early=this.easy&&key==='l'&&bestShot(this)!==3&&!this.putaway
      this.weak=low||early&&this.player.receiving
      this.deep=early&&!this.weak
      this.tooLow=this.weak&&key==='l'
      if(this.weak)key=low?'j':'i'
    }
    if(this.beginner&&this.phase==='incoming'){
      // Keep a tap even when the pointer is released between simulation steps.
      const button=aimKeys.indexOf(key)
      const direction=['a','s','d'].indexOf(key)
      if(button>=0||direction>=0){
        this.explicitAim=true
        this.aim={x:(button>=0?button:direction)-1,z:0}
      }
    }
    if(this.phase==='incoming'&&this.netOnly&&key!=='j'&&key!=='i'&&!(key==='k'&&this.pushable))return
    if(key===' '&&!this.player.jump&&!this.player.vy)this.jumpRequested=true
    // Jumped before choosing the shot? The jump still counts for it.
    if(this.hopped&&(key==='l'||key==='i')&&this.phase==='incoming'){this.hopped=false;this.jumpRequested=true}
    if(this.phase!=='incoming'||!(key in keys))return
    this.locked=false
    if(this.shot!==keys[key]){
      this.moving=false
      if(this.shot===null){
        const {x,z}=this.player
        this.anchor={x,z,backhand:(this.spot.x-x)*hand(this.player)<-.12}
      }
      this.shot=keys[key]
      if(!this.player.swing)this.player.reverse=false
      // A short defensive tap commits to one lunge. Allow reaction time
      // either side of the ideal contact without extending the flight.
      this.defenseAssist=0
      if(!this.cpu&&this.player.receiving&&(key==='j'||key==='i')){
        const lead=this.contactTime-this.tick*dt
        if(this.netOnly||this.player.early)this.defenseAssist=.7
        else if(this.smashIncoming)this.defenseAssist=clamp(1-Math.max(0,Math.abs(lead-.13)-.15)/.19,0,1)
      }
      if(!this.player.swing)this.player.stroke=this.shot
      this.prep=0
      if(!this.beginner)this.aim={x:0,z:0}
    }
  }
  // Any drop can be pushed deep as well. How fast depends on how high it is met.
  get pushable(){return this.floats||!!this.player.early&&!this.loose&&!this.putaway&&!this.fault}
  // One that floats over can be driven straight past them.
  get floats(){return this.netOnly&&this.gap>.2&&!this.warm&&!this.tutorial}
  // Anything that sits up near the net can be driven past everybody, not only smashed.
  get punch(){return !this.warm&&!this.trainer&&!this.tutorial&&!this.fault&&(!!this.putaway||!!this.loose||this.pushable)}
  // A clear or a drop from the back of the court.
  get fromBack(){return (this.shot===0||this.shot===2)&&!this.player.receiving&&this.spot.y>1.9&&this.spot.z>backLine}
  // Is there time to get to the left of a high shuttle and hit it overhead?
  stepsAround(pointX){
    const a=this.player,left=this.contactTime-this.tick*dt,gap=(a.x-pointX)*hand(a)
    const high=this.shot===3||this.fromBack||this.cpu&&this.shot!==1&&!a.receiving&&this.spot.y>1.9
    if(!high||gap+.2>=Math.max(0,left-.1)*(this.cpu?Math.min(4.6,this.cpu.speed):3.4))return false
    // On your own feet the body only shuffles this far without being steered.
    return !!this.cpu||this.beginner||this.moveAssist||gap<(this.shot===3?.74:.9)
  }
  // Meeting a drop at the tape is best, but only if you can be there in time.
  // Otherwise head for the first spot on its way down that you can reach.
  catchable(){
    const a=this.player,start=Math.max(this.tick+1,Math.round(this.contactTime/dt))
    if(!a.early||a.swing||this.phase!=='incoming'||this.putaway&&this.shot===3)return
    let best=null,least=Infinity
    for(let i=start;i<this.path.length;i+=2){
      const p=this.path[i]
      if(p.y<.5&&best)break
      const x=p.x+(this.toLeft?.63:-.44)*hand(a)-a.x,z=p.z+.78-a.z
      const short=Math.max(0,Math.hypot(x,z)-.55)-(i-this.tick)*dt*(z<0?5.7:runSpeed)
      if(short<least){least=short;best=i}
      if(short<=0)break
    }
    if(best===null||best===start&&best*dt<=this.contactTime+dt)return
    this.spot=this.path[best]
    this.contactTime=best*dt
    this.guide={x:this.spot.x+(this.toLeft?.63:-.44)*hand(a),z:this.spot.z+.78}
  }
  // The best contact still to come if you keep running to where you are headed.
  forecast(help,punch,room){
    const a=this.player,to=this.heading,best={score:0,frames:0}
    if(!to)return best
    let {x,z}=a
    const there=Object.create(a),all=[]
    for(let i=2;i<=48&&this.path[this.tick+i];i+=2){
      const dx=to.x-x,dz=to.z-z,speed=Math.min(5.6,Math.hypot(dx,dz)*(a.reverse?4.4:12)),d=Math.max(.001,Math.hypot(dx,dz))
      x+=dx/d*speed*dt*2;z+=dz/d*speed*dt*2
      Object.assign(there,{x,z,vx:dx/d*speed,vz:dz/d*speed})
      const score=contact(there,this.path[this.tick+i],this.shot,this.prep+i*dt,help,punch,room)
      all.push({i,score})
      if(score>best.score){best.score=score;best.frames=i}
    }
    // The first one that is as good as the best is the one that gets hit.
    best.soon=all.find(o=>o.score>=best.score-.04)?.i
    return best
  }
  // Something high enough, and far enough back, to hit with a backhand on purpose.
  get reversible(){
    return this.phase==='incoming'&&this.shot!==1&&!this.cpu&&!this.tutorial&&!this.player.receiving&&!this.fault&&this.spot.y>1.9&&this.spot.z>2.6
  }
  // Running left (right for a left-hander) with Shift turns you for a backhand, and the shot you pick then
  // is one. So is Shift with a shot. It is always hit off the floor, and never
  // while running right or for a shuttle on that side.
  chooseSide(input){
    const a=this.player,run=axis(input,'d','a')*hand(a),ready=a.primed
    const can=this.reversible&&!a.swing&&!a.jump&&!a.vy
    const wants=can&&input.has('shift')&&(ready||run<=0)&&(this.spot.x-a.x)*hand(a)<(ready?.35:.1)
    // The body only turns its back for as long as the key is really down. A stroke
    // that has started is finished the way it began.
    a.backhandHeld=input.has('shift')||a.swing>0&&!!a.backhandHeld
    a.primed=wants&&this.shot===null&&(run<0||run===0&&!!ready)
    // A tap is enough, and picking another shot takes it back.
    if(this.phase!=='incoming'||this.shot===null)a.reverse=a.swing>0&&a.reverse
    else if(!a.swing&&!a.jump&&!a.vy)a.reverse=can&&(a.reverse||wants)
    if(a.reverse)this.jumpRequested=false
  }
  // Seconds until a shuttle on the backhand side is met. That is later than
  // planned for somebody who is late.
  meeting(){
    const a=this.player
    for(let i=Math.max(this.tick,Math.round(this.contactTime/dt));i<this.path.length;i+=2){
      const p=this.path[i],away=Math.hypot((a.x-p.x)*hand(a)-.5,a.z-p.z)-.6,left=(i-this.tick)*dt
      if(away>left*runSpeed)continue
      return left
    }
    return 9
  }
  move(input){
    const a=this.player,side=hand(a)
    this.chooseSide(input)
    this.catchable()
    let x=axis(input,'d','a'),z=axis(input,'s','w')
    const norm=Math.max(1,Math.hypot(x,z))
    const front=this.phase==='incoming'&&this.netOnly
    const rear=this.cpu?runSpeed:backSpeed
    const dash=this.player.early&&this.phase==='incoming'?dashSpeed:runSpeed
    const chase=(dz,distance)=>{
      const way=dz/Math.max(.01,distance)
      return Math.min(10,(runSpeed+(way<0?(dash-runSpeed)*-way:(rear-runSpeed)*Math.min(1,way)))/Math.max(.01,distance))
    }
    let vx=x*runSpeed/norm,vz=z*(z<0?(front?7:Math.max(5.75,dash)):rear)/norm
    if(front&&z<0&&!input.has('shift')){
      vz=clamp((this.guide.z-a.z)*12,-7,0)
      if(!x)vx=clamp((this.guide.x-a.x)*7,-4.3,4.3)
    }
    if(a.recovery!=null){
      if(this.phase!=='outgoing'||a.recovery>=.62)a.recovery=null
      else if(x||z){
        // Held aim can linger for a few frames. Always obey the movement,
        // but allow a release during landing to resume the shuffle.
        if(a.recovery<.095&&this.aim.x===x&&this.aim.z===-z)a.recovery+=dt
        else a.recovery=null
      }else{
        a.recovery+=dt
        ;[vx,vz]=recoveryVelocity(a)
      }
    }
    if(this.shot!==null){
      this.prep+=dt
      if(this.beginner){
        // A brief direction is enough. Centering the stick keeps the choice.
        if(!this.explicitAim&&x)this.aim.x=x
        this.aim.z=0
      }else if(!this.locked)this.aim={x,z:front&&z<0?0:-z}
      // Run to the shuttle after queueing a shot. In range, soften WASD
      // into small balance steps for aiming. Shift always keeps full speed.
      const guide=this.shot===1?this.driveGuide:this.shot===3&&this.putaway?this.putaway:this.guide
      const pointX=this.shot===1?guide.x+.65*side:guide===this.putaway?guide.x+.44*side:this.spot.x
      const above=!a.reverse&&guide===this.guide&&(this.shot===3||this.fromBack)&&this.spot.y>1.9&&
        overHead(this.spot,side)&&(pointX-a.x)*side<.19
      const back=a.reverse||!above&&(pointX-a.x)*side<-(this.anchor.backhand?.045:.16)&&!this.stepsAround(pointX)
      this.anchor.backhand=back
      this.anchor.above=above
      const stance=pointX+(above?.06:back?(a.receiving?.65:.50):this.shot===1?-.65:-.44)*side
      const distance=Math.hypot(stance-a.x,guide.z-a.z)
      this.heading={x:stance,z:guide.z}
      // Stepping around leaves the direction keys free for aiming.
      const around=!back&&(this.shot===3||this.fromBack)&&(pointX-a.x)*side<-.045
      // Close enough for a clear or a drop from the back is good enough. Nobody
      // gets pulled across the floor to stand on the exact spot.
      const own=(this.fromBack||a.reverse)&&!this.cpu&&!this.easy,room=own?backRoom:0,ease=own?7:10
      const spare=d=>clamp(d,-room,room)
      const running=(x||z)&&(input.has('shift')||distance>(around?1.2:.62))
      this.moving=!!running
      const held=input.has(['i','k','j','l'][this.shot])
      if(a.reverse){
        // The run is taken care of, so the direction keys only aim.
        const speed=Math.min(6,chase(guide.z-a.z,distance))
        vx=(stance-a.x-spare(stance-a.x)*.25)*speed
        vz=(guide.z-a.z-spare(guide.z-a.z)*.6)*speed
        this.anchor.x=a.x
        this.anchor.z=a.z
        this.moving=distance>.62
      }else if(!front&&this.defenseAssist>0&&!input.has('shift')&&distance<=2.15){
        const pace=Math.min(14,5.85/Math.max(.01,distance))
        vx=(stance-a.x)*pace
        vz=(guide.z-a.z)*pace
        this.moving=distance>.55
      }else if(front&&!input.has('shift')){
        // Run through the approach while A/D can already aim across court.
        const goal=this.shot===1?this.driveGuide:this.guide,approach=goal.z-a.z
        vx=clamp((goal.x-a.x)*12,-5.7,5.7)
        vz=clamp(approach*14,-7.6,3)
        this.moving=Math.abs(approach)>.5
      }else if((this.beginner||this.moveAssist&&held)&&!this.locked&&!input.has('shift')){
        // Give the stick to aiming while the player holds the stroke.
        // Keep the same acceleration and running speed as manual movement.
        const speed=Math.min(ease,chase(guide.z-a.z,distance))
        vx=(stance-a.x-spare(stance-a.x))*speed
        vz=(guide.z-a.z-spare(guide.z-a.z))*speed
        this.anchor.x=a.x
        this.anchor.z=a.z
        this.moving=distance>.62
      }else if(held&&this.prep>.1&&!input.has('shift')&&distance<(this.fromBack?1.3:1.15)){
        vx=clamp((stance-a.x-spare(stance-a.x))*ease,-4,4)
        vz=clamp((guide.z-a.z-spare(guide.z-a.z))*ease,-4,this.cpu?4:backSpeed)
        this.moving=false
      }else if(running){
        this.anchor.x=a.x
        this.anchor.z=a.z
      }else{
        const dx=stance-this.anchor.x,dz=guide.z-this.anchor.z
        const f=Math.min(1,(back?.18:around?1.2:this.fromBack?.55:.5)/Math.max(.001,Math.hypot(dx,dz)))
        vx=clamp((this.anchor.x+dx*f+x*.105-a.x)*12,-3,3)
        vz=clamp((this.anchor.z+dz*f+z*.105-a.z)*12,-3,3)
      }
    }
    // Beginners are carried to the best spot before they choose anything, and
    // back to the middle afterwards. The direction keys are only for aiming.
    if(this.easy&&!this.fault){
      const mine=this.phase==='incoming'&&this.yours!==false
      if(mine&&this.shot===null){
        const guide=this.putaway&&bestShot(this)===3?this.putaway:this.guide
        const dx=guide.x-a.x,dz=guide.z-a.z,speed=chase(dz,Math.hypot(dx,dz))
        vx=dx*speed;vz=dz*speed
        this.moving=Math.hypot(dx,dz)>.62
      }else if(!mine&&!x&&!z&&a.recovery==null&&(this.cover||this.phase==='outgoing'&&(this.match||this.duel))){
        const home=this.cover||{x:0,z:4.1}
        vx=clamp((home.x-a.x)*5,-3.6,3.6)
        vz=clamp((home.z-a.z)*5,-3.6,3.6)
      }
    }
    if(this.cpu){
      if(this.cover){
        vx=(this.cover.x-a.x)*5
        vz=(this.cover.z-a.z)*5
      }
      const limit=Math.min(1,this.cpu.speed/Math.max(.01,Math.hypot(vx,vz)))
      vx*=limit;vz*=limit
    }
    else{
      // Quick feet. Everyone else runs at the usual speed.
      const quick=(1+.07*this.edge.speed)*Math.min(1,dashSpeed/Math.max(.01,Math.hypot(vx,vz)))
      vx*=quick;vz*=quick
    }
    if(this.stroll){[vx,vz]=this.stroll}
    // Where the legs are heading, for whoever sees this player on another device.
    a.wx=vx;a.wz=vz
    // A queued overhead takes off just before the projected interception.
    // Space by itself remains an immediate jump. Carry a small amount of
    // momentum through takeoff and allow very little steering in the air.
    const overhead=this.shot===3||this.shot===0||this.shot===2&&this.spot.y>1.9
    if(this.jumpRequested&&!a.jump&&!a.vy){
      const left=this.contactTime-this.tick*dt
      // Close to the hit the jump waits for the shuttle, whatever is pressed first.
      const early=this.shot===null&&!this.cpu&&this.spot.y>1.9
      const timed=(early?left<.8:overhead)&&this.phase==='incoming'&&!a.receiving
      if(!timed||left<=.295){
        this.jumpRequested=false
        this.hopped=early&&!timed&&this.phase==='incoming'&&!a.receiving
        a.vy=2.48
        a.leap=timed&&!this.cpu
        const limit=Math.min(1,1.12/Math.max(.001,Math.hypot(a.vx,a.vz)))
        a.vx*=limit
        a.vz*=limit
        if(timed){
          // Straight up when you are already there. See backRoom.
          const room=a.leap&&this.fromBack?backRoom:0,past=(d,free=room)=>d-clamp(d,-free,free)
          const dx=past(this.spot.x+(this.anchor.above?.06:this.anchor.backhand?.48:-.44)*side-a.x)
          const dz=past(this.spot.z+.19-a.z,room*.3)
          const scale=Math.min(3,1.12/Math.max(.001,Math.hypot(dx,dz)))
          a.vx=dx*scale
          a.vz=dz*scale
          if(a.leap){
            // Push off hard enough to be there when it is, left or right.
            const pace=Math.min(1/clamp(left,.12,.295),leapSpeed/Math.max(.001,Math.hypot(dx,dz)))
            a.vx=dx*pace;a.vz=dz*pace
          }
        }
      }
    }
    const flying=a.jump>0||a.vy>0
    // A run builds up over the first steps, sooner off a split step. Stopping and
    // changing direction stay sharp.
    const building=vx*a.vx+vz*a.vz>=0&&Math.hypot(vx,vz)>Math.hypot(a.vx,a.vz)
    const accel=(flying?.76:building?front?42:a.split>.1&&a.split<.3?34:25:front?51:32)*dt
    // Weight shifts onto the braking leg before a change of direction.
    const braking=clamp(-(vx-a.vx)*a.vx/32-(vz-a.vz)*a.vz/32,0,1)
    a.brakeLoad=(a.brakeLoad||0)+(braking-(a.brakeLoad||0))*.11
    a.vx+=clamp(vx-a.vx,-accel,accel)
    a.vz+=clamp(vz-a.vz,-accel,accel)
    if(flying){
      const limit=Math.min(1,(a.leap?leapSpeed:1.14)/Math.max(.001,Math.hypot(a.vx,a.vz)))
      a.vx*=limit
      a.vz*=limit
    }
    const fromX=a.x,fromZ=a.z
    a.x=clamp(a.x+a.vx*dt,-3.1,3.1)
    a.z=clamp(a.z+a.vz*dt,.55,6.85)

    this.recoverEnergy(flying?0:Math.hypot(a.x-fromX,a.z-fromZ),a.z-fromZ)
    if(Math.abs(a.x)>=3.1)a.vx=0
    if(a.z<=.55||a.z>=6.85)a.vz=0
    const airborne=a.jump>0
    a.split+=dt
    if(a.split>=.092&&a.split<.092+dt&&!airborne)this.sound('step',.76,false,0,a.x)
    a.jump=Math.max(0,a.jump+a.vy*dt)
    a.vy=a.jump?a.vy-9.81*dt:0
    if(airborne&&!a.jump){a.leap=false;this.sound('brake',1,false,0,a.x)}
    advanceFeet(a,dt)
    if(a.feet.some(f=>f.planted)){
      // Louder when running, heaviest when stopping or changing direction.
      const pace=Math.hypot(a.vx,a.vz),brake=a.brakeLoad||0
      if(a.swing&&a.duration-a.swing<.24)this.sound('step',.6,false,0,a.x)
      else if(brake>.42&&pace>.9)this.sound('brake',Math.min(1,.45+.5*brake),false,0,a.x)
      else if(pace>1.6)this.sound('step',.24+.05*pace,false,0,a.x)
    }
    if(a.swing>0&&a.swing<.245&&!a.spun)a.turn*=.925
    // A smash is always struck overhead. Late to the left, it goes around the head.
    // So does a clear or a drop from the back. A backhand there is a choice.
    const overTop=(this.shot===3||this.fromBack)&&!a.reverse&&!(a.approach&&a.approach.point.y-a.jump<1.5)
    const turned=(a.reverse||a.primed)&&!a.swing
    if(turned){
      const left=this.meeting()
      if(a.spun||a.primed||left<.85||a.vx*side<-1.2){a.spun=true;turnBack(a,left,dt)}
    }else if(a.spun){
      // Hold it for a moment, then turn back to the net without hurrying.
      if(!a.swing||a.duration-a.swing>.07)turnTo(a,0,12,dt)
      if(Math.abs(a.turn)<.015)a.spun=false
    }else a.turning=0
    if(!a.swing&&!a.spun){
      const chasing=this.phase==='incoming'&&a.split>.14&&this.spot.z>a.z+.24
      const turning=chasing&&this.shot===0&&!a.receiving&&!this.diving
      const angle=turning?((this.spot.x-a.x)*side<0?0:-1)*Math.min(1,(this.spot.z-a.z)*1.6):chasing&&this.shot===null?((this.spot.x-a.x)*side<0?.37:-.37):0
      a.turn+=(angle-a.turn)*.057
    }
    if(!a.swing){
      if(this.shot!==null)a.stroke=this.shot
      const reading=a.receiving&&this.phase==='incoming'
      a.back+=((a.primed?1:overTop?0:this.shot!==null?Number(this.anchor.backhand):reading&&(this.spot.x-a.x)*side<0?1:0)-a.back)*.14
      a.low+=((reading||this.shot===1?1:0)-a.low)*.13
    }
    // Racket up and side-on as soon as a high shuttle is coming your way.
    const above=this.phase==='incoming'&&!a.receiving&&!a.swing&&this.shot!==1&&this.spot.y>1.7&&
      (this.shot!==null||this.tick*dt>.18&&this.spot.z>a.z-.35)
    a.raise=(a.raise||0)+(Number(above)-(a.raise||0))*(above?.085:.14)
    const defending=a.receiving&&this.phase==='incoming'
    // One stroke ends before the guard for the next one goes up.
    a.guard=(a.guard||0)+((defending&&!a.swing?1:0)-(a.guard||0))*.14
    // An early key press queues intent. Start the full backswing only as
    // the shuttle enters striking distance, keeping the arm free in transit.
    const until=this.contactTime-this.tick*dt
    const load=a.swing?0:this.shot===null?(a.receiving&&this.phase==='incoming'?.44:0):clamp((.49-until)*4.4,.13,1)
    a.wind+=((turned&&a.spun?Math.max(.9,load):load)-a.wind)*.14
    a.swing=Math.max(0,a.swing-dt)
  }
  step(input){
    if(this.phase==='over'){
      if(this.match){
        this.afterPoint(still)
        if(grounded(this.bot))settle(this.bot)
        else track(this.bot,null,0,false)
      }
      return
    }
    if(this.phase==='serve'){
      this.chargeServe()
      if(this.match&&this.phase==='serve')track(this.bot,null,0,false)
      return
    }
    if(this.phase==='receive'){
      this.clock+=dt
      this.recoverEnergy()
      this.player.split+=dt
      advanceFeet(this.player,dt)
      this.bot.wind=.06+.14*Math.max(0,1-this.wait/.5)
      advanceFeet(this.bot,dt)
      if((this.wait-=dt)<=0)this.launchServe()
      return
    }
    if(this.match&&this.phase==='rest'){
      const side=this.score[this.server]%2?-1:1,here=serverSpot(side),there=receiverSpot(side),[mine,theirs]=this.server?[there,here]:[here,there]
      if(!this.skipping)this.wait=holdFor(this.wait,[this.player])
      this.afterPoint(input,mine,this.wait)
      if(this.wait<walkTime){this.bot.homeX=theirs.x;this.bot.home=theirs.z}
      hurry(this.bot,this.wait)
      if(grounded(this.bot))settle(this.bot)
      else track(this.bot,null,0,false)
      // Nobody is hurried while they look at the emote wheel.
      if(!this.choosing||this.wait<walkTime+.3)this.wait-=dt
      if(this.wait<=0)this.serve()
      return
    }
    this.clock+=dt
    this.move(input)
    const previous=this.player.swing?null:this.player.approach
    this.player.approach=null
    if(!this.tutorial)this.legs?.run(Math.hypot(this.bot.vx,this.bot.vz)*dt)
    if(this.pro){
      this.pro.position(this.bot,this.player,this.phase==='incoming',this.loose)
    }
    if(!this.duel)track(this.bot,this.goal||this.chase,this.tick+1,this.phase==='ready'||this.phase==='rest',
      this.phase==='rest'?{in:this.wait,point:{x:-origin.x,y:origin.y,z:-origin.z}}:null)
    if(this.goal&&this.goal.i-this.tick===10)this.player.split=-9*dt
    if(!this.duel){
      const {bot}=this
      if(bot.split>=.092&&bot.split<.092+dt)this.sound('step',.66,true,0,-bot.x)
      else if(bot.feet?.some(f=>f.planted)&&Math.hypot(bot.vx,bot.vz)>1.9)this.sound('step',.36,true,0,-bot.x)
    }
    if(this.phase==='ready')return
    if(this.phase==='rest'){
      if((this.wait-=dt)<=0&&Math.hypot(this.bot.x+.5,this.bot.z-5.1)<.1){
        if(this.trainer)this.player=Object.assign(athlete(0,3.46),{lefty:this.player.lefty})
        this.start()
      }
      return
    }
    this.p=this.path[++this.tick]
    if(this.chase?.i===this.tick)this.whiff()
    if(this.goal?.i===this.tick){
      const reach=Math.hypot(-this.p.x-this.bot.x,-this.p.z-this.bot.z)
      this.arrival=this.goal
      this.goal=null
      if(reach<(this.arrival.defence?1.55:this.p.z>-2.3?1.45:1.35)){this.start(this.p);return}
      // It got the read right, but the racket is not there.
      if(this.arrival.defence){this.chase=this.arrival;this.whiff()}
    }
    this.follow()
    if(this.shot!==null&&!this.whiffed){
      const a=this.player
      const {edge}=this,back=!this.cpu&&this.fromBack,punch=this.shot===1&&this.punch,free=back||this.player.reverse?backRoom:0
      const help=back||this.player.reverse?.15:this.defenseAssist+(a.receiving?.16*edge.defense:0)
      let q=contact(a,this.p,this.shot,this.prep,help,punch,free)
      const next=this.path[this.tick+1]
      const later=next?contact(a,next,this.shot,this.prep+dt,help,punch,free):0
      // Start the shoulder turn before the forearm and wrist accelerate.
      const lead=this.shot===1?18:26
      let peak=0,frames=0
      for(let offset=0;offset<=lead && this.path[this.tick+offset];offset++){
        const point=this.path[this.tick+offset]
        const score=contact(a,point,this.shot,this.prep+offset*dt,help,punch,free)
        if(score>peak){
          peak=score
          frames=offset
        }
      }
      // Running round to a backhand, or in to a net shot, is there a cleaner one a
      // few steps on? Then keep running instead of poking at the first one in reach.
      const ahead=a.reverse||a.early&&a.receiving?this.forecast(help,punch,free):null
      let wait=ahead?.score>q+.04
      if(a.reverse){
        // The arm swings up on the way there, and gets the last few frames it needs
        // to come through, but never so long that the shuttle drops past it.
        if(q<=0)a.held=0
        wait=q>0&&later>.05&&(previous?.weight||0)<.93&&(a.held=(a.held||0)+1)<=8
        if(wait){peak=q;frames=Math.max(1,9-a.held)}
        else if(!peak&&ahead.score>0&&ahead.frames<=lead){peak=ahead.score;frames=ahead.frames}
      }
      // On the run the arm times itself to where the run ends. This only moves the
      // body: when it is hit was settled above.
      let sight=peak
      if(!a.reverse&&ahead?.score>0&&ahead.soon<=lead&&(!peak||wait)){sight=ahead.score;frames=ahead.soon}
      else if(peak&&a.receiving&&!ahead&&Math.hypot(a.vx,a.vz)>1){
        // It is hit at the first point that gets no better by running on.
        let best=q
        for(let offset=1;offset<frames&&this.path[this.tick+offset];offset++){
          const there=Object.assign(Object.create(a),{x:a.x+a.vx*offset*dt,z:a.z+a.vz*offset*dt})
          const score=contact(there,this.path[this.tick+offset],this.shot,this.prep+offset*dt,help,punch,free)
          if(best>0&&score<=best){frames=offset-1;break}
          best=score
        }
      }
      // Late and still on the run, look at where the run is taking you, so the arm
      // is on its way up before you get there.
      if(!sight&&!a.jump)for(let offset=1;offset<=lead&&this.path[this.tick+offset];offset++){
        const there=Object.assign(Object.create(a),{x:a.x+a.vx*offset*dt,z:a.z+a.vz*offset*dt})
        if(contact(there,this.path[this.tick+offset],this.shot,this.prep+offset*dt,help,punch,free)>0){sight=.01;frames=offset;break}
      }
      if(!sight&&a.reverse&&a.due<=lead*dt){
        frames=Math.max(1,Math.round(a.due/dt))
        if(this.path[this.tick+frames])sight=.01
      }
      if(sight>0){
        // The best predicted contact can jump between a normal clear and
        // a rescue as the player runs underneath the shuttle. Ease between
        // forecasts, closing the remaining gap by the real contact frame.
        const old=previous?.weight||0
        const progress=Math.max(1.7/lead,(1-old)/(frames+1))
        const weight=clamp(1-frames/lead,old-.025,old+progress)
        const source=this.path[this.tick+frames]
        const point={x:source.x,y:source.y,z:source.z}
        if(previous){
          const blend=Math.max(.3,1/(frames+1))
          for(const k of ['x','y','z'])point[k]=previous.point[k]+(source[k]-previous.point[k])*blend
        }
        // `hit` is where on its path it will be struck, `left` how many ticks from now.
        a.approach={point,weight,window:lead*dt,hit:this.tick+frames,left:frames}
        if(frames>0&&frames<=10&&this.bot.split>.36)this.bot.split=-frames*dt
      }else if(!q)this.reachFor(previous)
      if(q>0 && q>=later && peak<=q && !wait){
        if(this.defenseAssist&&this.smashIncoming&&q>.16)q=Math.max(q,.58*this.defenseAssist)
        const leap=!!a.leap&&a.jump>0
        if(back||leap||a.reverse)q=forgive(q)
        // Good hands tidy up a contact that was a little off.
        q=clamp(q+(edge.touch>0?(1-q)*.16:q*.12)*edge.touch,0,1)
        const push=punch&&(this.netOnly||this.pushable)
        if(a.early)this.nets+=(Number(this.shot===2)-this.nets)*.3
        // A high shuttle in front of the racket needs only a short finishing stroke.
        const inFront=this.p.z<a.z+(leap?.4:.08)&&Math.abs(this.p.x-a.x)<(leap?1.3:.88)
        const putaway=this.shot===3&&inFront&&q>.24&&this.p.z<=3.05&&
          this.p.y>=(this.p.z<1.35?a.early?1.53:1.8:2.05)
        if(putaway)q=Math.max(q,.9)
        else if(this.shot===3&&inFront&&q>.24&&this.p.y>2.04&&(leap||Math.abs(this.p.x)<1.05))q=Math.max(q,.84)
        this.stroke=a.reverse?'Backhand':this.shot===0&&this.p.z>a.z+.06?'Recovery':(this.p.x-a.x)*hand(a)<-.12?(this.shot===3||this.fromBack)&&a.back<.5?'Around the head':'Backhand':this.p.y-a.jump>2?'Overhead':'Forehand'
        a.hitOffset=[this.p.x-a.x,this.p.y-a.jump,this.p.z-a.z]
        a.duration=a.receiving?(this.shot===2?.26:.34):[.43,.31,this.fromBack?.44:.37,.46][this.shot]
        a.strokeGuard=a.guard
        a.jumpedAtHit=this.leapt=a.jump>.045
        // Meeting it at the top of a jump is worth it for every overhead.
        if(a.jumpedAtHit&&this.shot!==1&&q>.45)q=Math.min(1,q+(this.shot===3?.1:.14))
        this.jumpRequested=false
        a.recovery=0
        a.due=undefined
        // From the back it is a gentle push off, and the rest is up to you.
        a.push=back&&a.back<.5?1.7:2.6
        a.swing=a.duration
        a.served=a.missed=false
        recordImpact(a,this.clock)
        const target=placement(this.p,this.shot,this.aim.x,this.aim.z,q,this.doubles,a.jumpedAtHit)
        // One that sat up in midcourt gets the full weight of the body behind it.
        const sat=!this.cpu&&this.sits&&this.shot===3&&inFront&&this.p.y>2.04
        const falls=this.cpu&&this.shot===0&&!a.receiving&&!this.warm&&this.p.z>backLine&&fallsShort(this.cpu.steady??1)
        if(falls)target.z=-shortClear()
        const risk=this.stamina&&!putaway?mishitRisk(this.energy,this.shot,q,this.aim.x!==0,a.jumpedAtHit):0
        const error=risk>0&&Math.random()<risk?{side:this.aim.x,roll:Math.random()}:null
        if(this.beginner&&this.aim.x===0)target.x=0
        // Bots in a team pick their spot as they hit it.
        const spot=this.shot===3&&this.finish?.(this.p,q>.7)
        if(spot){target.x=spot.x*(1-.64*clamp((.86-q)/.7,0,1));target.z=-spot.z}
        if(this.shot===3&&this.stamina){
          if(!putaway)q*=.84+.16*clamp(this.energy/smashLimit,0,1)
          const cost=putaway?(a.jumpedAtHit?14:8):(a.jumpedAtHit?28:20)
          this.energy=Math.max(0,this.energy-cost*this.effort*(1-.14*edge.power))
          this.rested=0
        }
        if(this.shot===1&&this.stamina){
          // A drive is a cheaper attack, but it is no longer a free one.
          q*=.78+.22*clamp(this.energy/smashLimit,0,1)
          this.energy=Math.max(0,this.energy-driveCost*this.effort)
          this.rested=0
        }
        if(this.stamina&&!putaway&&(this.shot===0||this.shot===2)&&this.long)this.energy=Math.max(0,this.energy-(a.jumpedAtHit?6:4)*this.long*this.effort)
        if(this.deep)q=clamp(q,.8,.88)
        this.quality=q
        const incoming=this.path[0]
        const force=this.smashIncoming?Math.hypot(incoming.vx,incoming.vy,incoming.vz)*3.6:0
        const slack=!error&&!this.warm&&!this.trainer&&!this.tutorial&&(this.duel||this.rally)&&
          (this.shot===2||this.shot===0&&this.smashIncoming)&&
          Math.random()<looseRisk(q,force,this.cpu?.steady??1)*(1-.2*edge.defense)
        const pops=slack&&gone(q),short=slack&&!pops
        const soft=(kind=midcourt)=>kind({x:this.p.x,y:this.p.y,z:this.p.z},clamp(target.x*.45,-1.3,1.3))
        this.path=pops?soft(floater):short||this.weak?soft():returnShot(this.p,this.shot,target,q,a.receiving,error,putaway&&(this.cpu?.3:.4),(this.deep?deepPace:1)*(a.jumpedAtHit&&this.shot===3?jumpPace*driftPace(a.vz):1)*(spot?spot.pace:1)*
          (this.guarded?guardedPace:1)*(this.online&&this.shot===3?friendlyPace(putaway):1)*(a.reverse&&this.shot===3?.86:1)*(sat?a.jumpedAtHit?1.15:sitPace:1)*(push?.82*(.8+.2*clamp((this.p.y-1.05)/.45,0,1)):1)*(1+[.04,.09,0,.13][this.shot]*edge.power),a.jumpedAtHit,
          {punch,loft:this.cpu&&this.shot===2&&Math.random()<.22*this.cpu.steady?.6+Math.random()*1.8:0,flat:!this.doubles?0:this.beginner?.5:1-(this.cpu?.lob||0),short:falls})
        // Reaching it is enough. Only tired mishits still find the net or go out.
        const lost=this.path.at(-1)
        const saved=!this.cpu&&!this.weak&&!error&&!this.tutorial&&!this.warm&&(lost.net||outside(lost,this.doubles))
        if(saved)this.path=soft()
        const weak=this.weak||saved,{deep}=this
        this.weak=this.deep=false
        this.tick=0
        this.phase='outgoing'
        this.p=this.path[0]
        this.speed=Math.round(Math.hypot(this.p.vx,this.p.vy,this.p.vz)*3.6)
        this.hits++
        this.best=Math.max(this.hits,this.best)
        this.sound('hit',Math.min(1,.16+this.speed/170),false,this.shot,this.p.x,this.p.y,a.jumpedAtHit)
        this.bot.split=0
        const landed=this.path.at(-1)
        this.gift=pops
        this.warm?.hit(this.shot,!landed.net&&!outside(landed))
        // Give a bot something high and it often goes for the smash.
        // One that goes over their head to the back line is a poor one to smash.
        const buried=this.shot===0&&!this.tutorial&&landed.z<-6.1
        this.hunt=pops&&!!this.level.kill||this.shot===0&&(this.tutorial?this.hits%2===1:Math.random()<this.level.hunt*(buried?.6:1))
        if(this.rally&&!outside(this.path.at(-1),this.doubles)){
          const eager=this.warm?this.warm.drill.feed==='Smash':this.hunt
          this.goal=eager&&this.match&&!this.tutorial&&Math.random()<this.level.hop?intercept(this.path,this.bot,true,true):null
          // A Pro does not always run under it. At times it leaps across and takes it early.
          if(this.pro&&this.shot===0&&!deep&&Math.random()<(this.level.leap||0)*(1-.8*this.pro.wear))this.goal=leapAt(this.path,this.bot)||this.goal
          this.goal??=intercept(this.path,this.bot,eager)
          // Everyone has time to get under a slower one from the back.
          const flat=punch&&q>.4
          // Pushed past them, there is still time to turn and run it down.
          const passed=push?clamp((3.15-this.bot.z)/.8,0,1):0
          if(this.pro&&(this.shot===3||flat)&&!deep){
            const back=this.goal
            this.goal=this.pro.defend(this.path,this.bot,{speed:this.speed,quality:q})
            if(push&&back&&(!this.goal||this.goal.miss)&&Math.random()>.1+.5*passed)this.goal=back
          }
          else if(this.goal&&this.shot===3&&!this.warm&&!deep){
            // A late, low interception is less viable against a steep
            // smash. Reward pace and placements away from the defender.
            const pressure=clamp((this.speed-95)/75,0,1)
            const stretch=Math.min(.2,this.goal.cost*.23)
            const {floor}=this.level
            const fatigue=Math.min(.26,Math.max(0,this.hits-5)*.017)
            // The closer the finish, the less time anyone has to react.
            const close=putaway?.3*clamp((2.4-this.path[0].z)/1.3,0,1):0
            // A short clear hit well is nearly always the point. Now and then one gets dug out.
            const beaten=sat&&q>.45?Math.random()<(.72+.2*this.level.steady)*Math.min(1,q+.1):this.goal.point.y<.44+pressure*(floor+stretch-.44)+fatigue+close
            if(beaten){this.chase={...this.goal,miss:true};this.goal=null}
          }
          // A drive off a floating serve gives nobody time to get set.
          // Punched off a high one it goes by even faster, most of all into the gap.
          this.rushed=flat
          const gap=clamp((Math.abs(-landed.x-this.bot.x)-.5)/1.7,0,1)
          const low=clamp((this.path[0].y-1.1)/.4,0,1)
          const beaten=push?Math.min(.8,.35*low+.45*passed):(.42+.4*gap+.15*clamp((3-this.path[0].z)/2,0,1))*(.45+.55*low)
          if(flat&&!this.pro&&this.goal&&Math.random()<beaten*(push?this.steady:Math.sqrt(this.steady))){this.chase={...this.goal,miss:true};this.goal=null}
          if(this.goal?.miss){this.chase=this.goal;this.goal=null}
        }
        this.feedback=weak?this.tooLow&&!saved?'Too low to smash':'Weak return':error?'Tired · Mishit':pops?'Loose':short?'Short':q>.84?'Clean':q>.61?'Good':q>.36?'Off balance':'Stretched'
        this.lastShot=this.shot===3&&this.p.z<1.35&&this.p.y>1.61?'Net kill':a.receiving&&this.shot===2?'Block':a.receiving&&this.shot===0?'Lift':shots[this.shot].name
        this.shot=null
        return
      }
    }
    if(!this.p.y){
      const clean=!this.p.net&&!outside(this.p,this.doubles),mine=this.phase!=='incoming'
      // The shot that won it: 0 to 3 as in "shots", or 4 for a serve nobody touched.
      this.ended=!clean?null:this.lastShot==='Serve'&&mine===!this.server?4:(mine?this.player:this.bot).stroke
      this.smashed=this.ended===3
      if(this.phase==='incoming'){
        this.stroke=''
        this.feedback=this.shot===null?'No shot':'Out of reach'
        this.speed='–'
      }else if(this.p.net)this.feedback+=' · Net'
      else if(outside(this.p,this.doubles))this.feedback+=' · Out'
      else this.feedback+=this.rally?' · Winner':' · In'
      this.shot=null
      this.jumpRequested=false
      if(this.match){
        const winner=this.fault?1-this.server:pointWinner(this.phase==='incoming',this.p)
        this.award(winner,this.fault?' · '+this.fault+' serve':this.p.net?' · Net':outside(this.p)?' · Out':'')
      }else{
        this.phase='rest'
        this.wait=.64
      }
    }
  }
}
