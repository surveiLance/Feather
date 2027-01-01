import {levels} from './modes.js'
import {advanceFeet,hand} from './footwork.js'
import {dt} from './physics.js'

export function athlete(x,z){
  return {x,z,level:levels.Normal,vx:0,vz:0,jump:0,vy:0,back:0,low:0,wind:0,swing:0,split:1,turn:0}
}

// Opponent moves in its own local coordinates so it uses the player's footwork.
// With `hop` it leaves the floor and meets a high one earlier.
export const takeoff=.25,hopHeight=.3
// What getting up to speed costs, in seconds. See `track`.
const ramp=.03
export function intercept(path,bot,attack=false,hop=false){
  if(path.at(-1).net)return null
  const up=hop?hopHeight:0,ideal=attack?2.36+up:1.82
  let best=null
  for(let i=1;i<path.length;i++){
    const p=path[i]
    if(p.z>(p.y<1.4?-.2:-.4)||p.y<.44||p.y>2.42+up||p.vy>0||hop&&p.y<2.3+up)continue
    for(const reach of [-.49,.49]){
      const side=reach*hand(bot)
      // A low one at the net is met at the end of a long last step.
      const low=p.z>-2.3&&p.y<1.5,x=-p.x-side,z=-p.z+(low?.58:.31)
      const distance=Math.hypot(x-bot.x,z-bot.z)
      const {reaction,run,reach:far}=bot.level
      const stretch=Math.max(0,distance-Math.max(0,i*dt-reaction-ramp-(hop?takeoff:0))*run)
      if(stretch>far-(low?.16:0))continue
      const cost=stretch*2+Math.abs(p.y-ideal)*.36+distance*.055
      // Step around a high one to hit it overhead on the racket side.
      const choice=cost+(reach<0&&p.y>1.85?.45:0)
      if(!best||choice<best.choice)best={x,z,cost,choice,stretch,i,point:{x:-p.x,y:p.y,z:-p.z},side,smash:attack&&p.y>1.9,hop}
    }
  }
  return best
}
// Pushing off to one side and taking a high one on the way past, sooner than anybody
// could by running under it. This is how fast it carries a bot, in metres a second.
export const leapSpeed=4.3
const furthest=leapSpeed*takeoff
// The first place a leap can meet a high one from `a`, or nothing if it is not worth
// it: too far, or so close that a plain jump does. `path` comes towards +z here.
export function leapTo(path,a,{wait=0,run}){
  for(let i=Math.round(takeoff/dt)+1;i<path.length;i++){
    const p=path[i]
    if(p.vy>=0||p.y>2.42+hopHeight||p.z<2.4||p.z>6.3)continue
    if(p.y<2.3+hopHeight)return null
    // On the racket side it is met at full stretch, on the other side over the head.
    const side=(p.x-a.x)*hand(a)>.1?.5:-.06,x=p.x-side*hand(a),z=p.z+.22
    const dx=x-a.x,dz=z-a.z
    if(Math.abs(dx)<.6)return null
    // The run is for getting back, the leap for getting across.
    const across=Math.max(-furthest,Math.min(furthest,dx)),back=Math.max(-.3,Math.min(.3,dz))*Math.sqrt(1-(across/furthest)**2)
    const from={x:x-across,z:z-back},left=i*dt-wait-takeoff
    if(left<0||Math.hypot(from.x-a.x,from.z-a.z)>left*run)continue
    return {i,x,z,side:side*hand(a),p,from}
  }
  return null
}
export function pushOff(a,{x,z},seconds){
  const dx=x-a.x,dz=z-a.z,v=Math.min(1/Math.max(.05,seconds),leapSpeed*1.1/Math.max(.01,Math.hypot(dx,dz)))
  a.vx=dx*v;a.vz=dz*v;a.vy=2.48
  a.leap=true
}
// The same from the far end, as something for the bot to go and do.
export function leapAt(path,bot){
  if(path.at(-1).net)return null
  const {reaction,run}=bot.level
  const at=leapTo(path.map(p=>({...p,x:-p.x,z:-p.z})),bot,{wait:reaction+ramp,run})
  return at&&{x:at.x,z:at.z,i:at.i,side:at.side,point:{x:at.p.x,y:at.p.y,z:at.p.z},from:at.from,cost:0,choice:0,stretch:.25,smash:true,hop:true,leap:true}
}
// Where the racket gets to on one that is too far away.
export function stretched(bot,{x,y,z}){
  const dx=x-bot.x,dz=z-bot.z,short=Math.min(1,1.02/Math.max(.01,Math.hypot(dx,dz)))
  return {x:bot.x+dx*short,y:Math.max(.3,y),z:bot.z+dz*short}
}
export function track(bot,goal,tick,ready,feed=null){
  const seconds=goal?(goal.i-tick)*dt:Infinity
  const prepare=seconds<.38||ready
  // A leap starts from a step away. Once in the air there is nothing left to steer.
  const spot=goal?.leap?goal.from:goal,flying=bot.leap&&(bot.jump>0||bot.vy>0)
  const x=spot?.x??(ready?-.5:bot.homeX??0),z=spot?.z??(ready?5.1:bot.home??3.72)
  const dx=x-bot.x,dz=z-bot.z
  const chase=goal||ready
  // Straight in behind its own drop, at an easy pace otherwise.
  // With time in hand the run is paced to get there just before the hit,
  // instead of sprinting over and standing around.
  // Into a leap it runs without a stop, so the last step is the push off.
  const pace=goal?.leap?Math.min(bot.level.run,1.05*Math.hypot(dx,dz)/Math.max(.03,seconds-takeoff)):goal?Math.min(bot.level.run,Math.max(1.3,1.2*Math.hypot(dx,dz)/Math.max(.05,seconds-.16))):4.5
  const speed=chase?pace:bot.follow?4.7:3.1
  const factor=bot.swing>.24||bot.split<(bot.level?.reaction||.155)*.5?0:Math.min(chase?13:5,speed/Math.max(.01,Math.hypot(dx,dz)))
  // Speed builds over the first steps. Stopping is sharper.
  const most=Math.hypot(dx,dz)*factor>Math.hypot(bot.vx,bot.vz)&&dx*bot.vx+dz*bot.vz>=0?.25:.31
  const accel=v=>Math.max(-most,Math.min(most,v))
  if(!flying){
    bot.vx+=accel(dx*factor-bot.vx)
    bot.vz+=accel(dz*factor-bot.vz)
  }else if(bot.swing){bot.vx*=.984;bot.vz*=.984}
  if(goal?.hop&&!bot.jump&&!bot.vy&&seconds<=takeoff&&seconds>takeoff-.05){
    if(goal.leap)pushOff(bot,goal,seconds)
    else bot.vy=2.48
  }
  bot.x+=bot.vx*dt;bot.z+=bot.vz*dt
  if(bot.leap){bot.x=Math.max(-3.1,Math.min(3.1,bot.x));bot.z=Math.min(6.85,bot.z)}
  bot.jump=Math.max(0,bot.jump+bot.vy*dt)
  bot.vy=bot.jump?bot.vy-9.81*dt:0
  if(!bot.jump)bot.leap=false
  bot.swing=Math.max(0,bot.swing-dt)
  // Finish the swing before raising the racket again.
  bot.wind+=((ready?bot.swing?0:.65:prepare?1:0)-bot.wind)*.12
  const above=!!goal&&goal.point.y>1.7&&!bot.swing
  bot.raise=(bot.raise||0)+(Number(above)-(bot.raise||0))*(above?.085:.14)
  bot.split+=dt
  if(!bot.swing){
    bot.low+=((goal?.point.y<1.85?1:0)-bot.low)*.13
    // Too late to step around, a smash still goes around the head.
    // So does anything high from the back of the court.
    const over=goal&&(goal.smash||goal.point.z>3.4&&goal.point.y>1.6)
    bot.back+=((goal?.side*hand(bot)<0&&!over?1:0)-bot.back)*.13
    if(goal?.smash)bot.stroke=3
  }
  bot.approach=seconds<.225?{point:goal.miss?stretched(bot,goal.point):goal.point,weight:1-seconds/.225,window:.225}:null
  if(feed&&!bot.swing){
    bot.stroke=0
    const until=Math.max(0,feed.in,(Math.hypot(dx,dz)-.1)/speed)
    if(until<.22)bot.approach={point:feed.point,weight:1-until/.22,window:.22}
  }
  advanceFeet(bot,dt)
}
// Ease to a stop and stay put, for a player on their knees.
export function settle(a){
  a.vx*=.82;a.vz*=.82
  a.x+=a.vx*dt;a.z+=a.vz*dt
  a.jump=Math.max(0,a.jump+a.vy*dt)
  a.vy=a.jump?a.vy-9.81*dt:0
  a.swing=Math.max(0,a.swing-dt)
  a.wind*=.88
  a.approach=null
  advanceFeet(a,dt)
}
export function faceCourt(bot){
  // The renderer turns local offsets through 180 degrees. Only absolute
  // court positions (body and planted shoes) need mirroring here.
  const approach=bot.approach
  return {...bot,x:-bot.x,z:-bot.z,feet:bot.feet?.map(f=>({...f,x:-f.x,z:-f.z})),
    approach:approach&&{...approach,offset:[approach.point.x-bot.x,approach.point.y-(bot.jump||0),approach.point.z-bot.z]}}
}
