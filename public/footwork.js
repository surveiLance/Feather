import {stepCheer} from './celebrate.js'
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const lerp=(x,y,t)=>x+(y-x)*t

// Everybody is posed and animated as a right-hander. A left-hander is the mirror
// image of one: +1 or -1 for which side the racket is on.
export const hand=a=>a.lefty?-1:1
const turnFoot=f=>{
  f.i=-f.i;f.x=-f.x
  if(f.yaw!==undefined)f.yaw=-f.yaw
}
// What is kept of the feet when a player is copied for a picture. The step they
// are on belongs to the footwork alone.
export const shoes=feet=>feet?.map(({x,z,i,lift,yaw,drawYaw,strideX,strideZ})=>({x,z,i,lift,yaw,drawYaw,strideX,strideZ}))
// A copy of a left-hander to pose as a right-hander.
export function rightHanded(a){
  if(!a.lefty)return a
  const m={...a,lefty:false,x:-a.x,vx:-a.vx,facing:-(a.facing||0),mate:-(a.mate||0)}
  if(a.sway)m.sway={...a.sway,x:-a.sway.x}
  if(a.hitOffset)m.hitOffset=[-a.hitOffset[0],a.hitOffset[1],a.hitOffset[2]]
  if(a.approach){
    const {point:p,offset:o}=a.approach
    m.approach={...a.approach,point:p&&{...p,x:-p.x}}
    if(o)m.approach.offset=[-o[0],o[1],o[2]]
  }
  if(a.sense)m.sense={...a.sense,point:{...a.sense.point,x:-a.sense.point.x}}
  if(a.feet)m.feet=a.feet.map(f=>{const g={...f};turnFoot(g);return g}).reverse()
  return m
}
// The same on the spot, for the footwork. Doing it twice changes nothing.
function mirrorBody(a){
  a.x=-a.x;a.vx=-a.vx
  if(a.sway)for(const k of ['x','dx','vx'])a.sway[k]=-a.sway[k]
  if(!a.feet)return
  for(const f of a.feet){
    turnFoot(f)
    if(f.splitting){f.splitting.x=-f.splitting.x;f.splitting.yaw=-f.splitting.yaw}
    const s=f.step
    if(s){
      for(const k of ['x','yaw','outward','x0','yaw0'])s[k]=-s[k]
      if(s.aim)s.aim.dx=-s.aim.dx
    }
  }
  a.feet.reverse()
}

// Measured relative to the other player's contact, in simulation seconds.
export function splitPose(t){
  const air=Math.sin(Math.PI*clamp((t+.083)/.175))
  const spread=smooth((t+.083)/.175)*(1-smooth((t-.16)/.17))
  const load=Math.sin(Math.PI*clamp((t-.085)/.195))
  return {air,spread,load}
}

// A backhand from the back is hit with the back to the net. This is how far into
// that turn somebody is.
export const turnedBack=a=>Math.max(0,a.turn||0)*(a.back||0)
// How far round somebody is drawn. A backhand that was only tapped is the same
// shot, but the body stays facing the net. Letting go unwinds it.
export function facing(a){
  const t=smooth(a.backhandBlend??1)
  return {turn:(a.turn||0)*t,back:(a.back||0)*t}
}
// Where the racket is on its way to. `approach` is the hit that is coming. Before
// a shot is picked the racket already follows the shuttle in, and a late shot goes
// on from there.
export function racketGoal({approach:to,sense:from}){
  if(!from)return to
  if(!to)return {point:from.point,weight:from.weight,window:.22,hold:true}
  const point={...to.point},t=smooth(to.weight)
  for(const k of ['x','y','z'])point[k]=lerp(from.point[k],point[k],t)
  return {...to,point,weight:to.weight+(1-to.weight)*from.weight}
}
// On the run the chest points where they are going. The rest of the turn comes
// with the last step and settles in time for the hit, `left` seconds from now.
export function turnBack(a,left,dt){
  a.due=left
  turnTo(a,left<.5?1:.72,clamp(4/Math.max(.05,left),8,22),dt)
}
// A spring without any bounce, so a turn neither starts nor stops suddenly.
export function turnTo(a,goal,w,dt){
  a.turning=(a.turning||0)+((goal-a.turn)*w*w-(a.turning||0)*2*w)*dt
  a.turn=clamp(a.turn+a.turning*dt,-1,1)
}

// The racket leg trails in overhead preparation. The non-racket foot
// catches the falling body first and the racket leg swings through.
// A shuttle can still be metres away when the arm starts to go for it. It only
// ever stretches as far as it reaches.
function inReach([x,y,z]){
  const t=Math.min(1,1.95/Math.max(.01,Math.hypot(x,y-1.2,z)))
  return [x*t,1.2+(y-1.2)*t,z*t]
}
export function strokePhase(a){
  const offset=a.swing?a.hitOffset:a.approach&&(a.approach.offset||inReach([
    a.approach.point.x-a.x,a.approach.point.y-a.jump,a.approach.point.z-a.z]))
  const seconds=a.swing?a.duration-a.swing:a.approach?-(1-a.approach.weight)*(a.approach.window||.19):-1
  const high=offset?smooth((offset[1]-1.78)/.5):0
  const strength=a.stroke===3?1:a.stroke===0?.78:a.stroke===2?.66:0
  const exchange=high*strength*(1-a.back)*(1-Math.abs(a.turn))
  const side=offset&&offset[0]<0?-1:1
  // A drive is punched, not blocked, however fast the shuttle came.
  const guard=((a.swing?a.strokeGuard:a.guard)||0)*(a.stroke===1?.35:1)
  // Reaching forward at the net is one long last step, however high it is met.
  const net=1-smooth((a.z-2.3)/.8),down=1-smooth((a.jump||0)/.1)
  const front=offset?net*smooth((-offset[2]-.4)/.28)*(1-high)*down:0
  // A smash to the side is met with a wide step that way. See stepFeet.
  const wide=offset?(1-net)*guard*smooth((Math.abs(offset[0])-.34)/.2)*(1-high)*down:0
  // One close by is blocked standing up, with bent knees. Only a low, short or
  // wide one takes a lunge.
  const block=guard*(1-net)
  const reach=offset?clamp(.23*guard*net*a.back+lerp((1.62-offset[1])*.84,(1.05-offset[1])*.9,block)+Math.max(0,Math.hypot(offset[0],offset[2])-.83)*.75+.42*front+.25*wide):0
  // Both are held for a moment before pushing back, and over before the swing is.
  const whole=a.swing?a.duration:.34,hold=Math.min(.055+.075*front+.11*wide,Math.max(.055,whole-.17))
  const lunge=(a.swing?a.served?0:reach*(a.effort??1):reach*smooth((a.approach?.weight||0)*2.2))*smooth((seconds+.20)/.16)*(1-smooth((seconds-hold)/Math.min(.30,whole-hold)))
  const transfer=smooth((seconds+.11)/.30)
  const land=Math.sin(Math.PI*clamp((seconds-.083)/.235))*exchange
  // Over the head on the other side: the body leans that way and the racket leg
  // kicks out for balance.
  const above=offset?clamp((.2-offset[0])/.26)*high*(1-a.back)*(1-Math.abs(a.turn)):0
  return {offset,seconds,high,exchange,reach,lunge,side,transfer,land,front,wide,hold,above,guard}
}

function swingFoot(f,x,z,yaw,duration,lift,outward=0){
  f.step={x,z,yaw,duration,lift,outward,t:0,x0:f.x,z0:f.z,y0:f.lift,yaw0:f.yaw,carryX:f.strideX||0,carryZ:f.strideZ||0}
}
function travel(f,dt){
  const s=f.step
  if(!s)return
  // A long stride lands where the body is going now, not where it was headed.
  if(s.aim){
    const lead=Math.max(0,s.duration-s.t-dt)+s.aim.ahead,{body}=s.aim
    s.x=body.x+s.aim.dx+body.vx*lead
    s.z=body.z+s.aim.dz+body.vz*lead
  }
  s.t=Math.min(s.duration,s.t+dt)
  const phase=s.t/s.duration,b=smooth(phase)
  const arc=Math.sin(Math.PI*phase)
  f.x=lerp(s.x0,s.x,b)+s.outward*arc**2*b*1.7
  f.z=lerp(s.z0,s.z,b)
  f.yaw=lerp(s.yaw0,s.yaw,b)
  f.lift=s.y0*(1-b)+s.lift*arc
  if(phase>=1){
    f.planted=true
    f.lift=0
    f.step=null
  }
}

// The body trails its own legs. Push off and the chest dives into the run,
// stop and it carries on for a moment before settling. A springy follower
// of the acceleration gives both without any scripted poses.
function carryWeight(a,dt){
  const b=a.sway||(a.sway={x:0,z:0,dx:0,dz:0,vx:a.vx,vz:a.vz,stride:0})
  // Arms swing with the legs but do not jolt when a shoe lands.
  const [left,right]=a.feet?.map(f=>f.lift)||[0,0]
  b.stride+=(clamp((right-left)*6,-1,1)-b.stride)*.2
  for(const [k,d,v] of [['x','dx','vx'],['z','dz','vz']]){
    const push=clamp((a[v]-b[v])/dt/32,-1,1)
    b[v]=a[v]
    b[d]+=((push-b[k])*210-b[d]*17)*dt
    b[k]=clamp(b[k]+b[d]*dt,-1.1,1.1)
  }
}
// No leg is longer than this, so a foot that is left behind is dragged along.
// It never snaps in from far away.
function stay(f,a,most){
  const span=Math.hypot(f.x-a.x,f.z-a.z)
  if(span<=most)return
  const to=Math.max(most,span-.06)/span
  f.x=a.x+(f.x-a.x)*to
  f.z=a.z+(f.z-a.z)*to
}
export function advanceFeet(a,dt){
  if(a.backhandHeld===undefined)return stepSide(a,dt)
  const on=!a.spun||a.backhandHeld,last=a.backhandBlend??1,{turn,back}=a
  a.backhandBlend=last+clamp(Number(on)-last,-dt*7,dt*12)
  Object.assign(a,facing(a))
  stepSide(a,dt)
  Object.assign(a,{turn,back})
}
function stepSide(a,dt){
  if(!a.lefty)return stepFeet(a,dt)
  const {approach,hitOffset}=a,m=rightHanded({lefty:true,x:0,vx:0,approach,hitOffset})
  a.approach=m.approach
  a.hitOffset=m.hitOffset
  mirrorBody(a)
  stepFeet(a,dt)
  mirrorBody(a)
  a.approach=approach
  a.hitOffset=hitOffset
}
function stepFeet(a,dt){
  if(!a.leap)a.takeoffLoad=undefined
  else if(a.takeoffLoad===undefined)a.takeoffLoad=smooth(a.wind/.32)
  // Save the previous estimate before the next shuttle forecast. A drive
  // may suddenly be in range but still several ticks from being struck.
  a.driveReach=a.stroke===1&&!a.swing&&a.approach?
    Math.min(a.approach.weight,(a.driveReach||0)+dt*15):0
  // Nobody is following the shuttle any more, so the racket comes down again.
  if(a.sense){
    const {sense}=a
    if(sense.seen)a.sense=sense.weight>.05?{...sense,weight:sense.weight-.05}:null
    else sense.seen=true
  }
  carryWeight(a,dt)
  stepCheer(a,dt)
  // Into the stance for a serve, and out of it the moment the shuttle is hit.
  a.await=(a.await||0)+(Number(!!a.poised)-(a.await||0))*(a.poised?.07:.05)
  const speed=Math.hypot(a.vx,a.vz)
  const run=clamp(speed/5.6)
  if(!a.feet){
    a.feet=[-1,1].map(i=>({i,x:a.x+i*.275,z:a.z+i*.075,yaw:i*.31,lift:0}))
    a.next=1
    a.cadence=0
  }
  const phase=strokePhase(a)
  const split=splitPose(a.split)
  // A new split may interrupt a loaded landing. Keep the chest and hips
  // moving smoothly even when the incoming shot resets the split clock.
  const old=a.splitBlend||split
  a.splitBlend={air:old.air+clamp(split.air-old.air,-.15,.15),
    load:old.load+clamp(split.load-old.load,-.13,.13)}
  const {seconds,exchange,transfer,lunge,side,above}=phase
  const retreat=smooth((a.vz-.3)/3.5)
  const prep=Math.max(a.wind,.75*(a.raise||0))*(1-a.back)*(1-a.low)
  const twist=(1-smooth((seconds+.13)/.18))*prep
  // The feet go side-on with the body for overheads: racket foot behind.
  const sideOn=a.stroke===1?0:Math.min(twist,a.wind)*smooth((a.wind-.3)/.4)
  // Once a turned backhand is hit, the feet already head for where they face the net.
  const pivot=-(a.swing&&a.back>.5&&seconds>.12?0:a.turn)*2.12
  const rear=turnedBack(a)
  const backhand=phase.offset&&side<0&&Math.abs(a.turn)<.35?a.back:0
  a.cadence-=dt
  // Stop the outside foot, then let the trailing foot gather. Use the
  // intended direction at the first push instead of a fixed left-right cycle.
  if(speed>.2&&!(a.wasRunning)){
    a.next=Math.abs(a.vx)>Math.abs(a.vz)?Math.sign(a.vx):Math.sign(a.vz)
    a.cadence=0
    a.strides=0
  }
  // A leg that is nearly fully stretched has to come through next.
  if(!a.jump)for(const f of a.feet){
    if(!f.step&&!f.lift&&Math.hypot(f.x+a.vx*.03-a.x-a.vx*.06,f.z-a.z-a.vz*.03)>.56&&a.feet.every(o=>!o.step||o.step.t>o.step.duration*.6)){
      a.next=f.i
      a.cadence=0
    }
  }
  a.wasRunning=speed>.2
  // Running sideways, the legs pass each other. Slower shuffles stay in order.
  const across=smooth((Math.abs(a.vx)-2.6)/1.6)*(a.jump?0:1)
  a.cross=(a.cross||0)+(across-(a.cross||0))*.12
  for(const f of a.feet){
    const i=f.i
    const oldX=f.x
    f.planted=false
    const width=.27-.073*run+.048*twist-.085*sideOn+.056*(a.brakeLoad||0)
    const fore=.065+.173*twist+.075*sideOn+.112*retreat-.19*a.back*a.wind
    let dx=i*(width*Math.cos(pivot)-fore*Math.sin(pivot))
    let dz=i*(fore*Math.cos(pivot)+width*Math.sin(pivot))
    let yaw=pivot+i*(.30-.18*a.cross)+.50*retreat+(.10+.07*a.cross)*a.vx+.31*twist+.38*sideOn
    if(a.cross&&!a.back)dx*=1-.45*a.cross

    if(a.jump){
      f.step=null
      f.splitting=null
      f.switching=false
      f.reaching=false
      // Over the head, the racket leg swings out to the side instead of forward.
      const kick=above*exchange*transfer
      // The legs swing there, however suddenly the feet left the floor.
      const swing=(from,to)=>from+clamp(to-from,-.05,.05)
      f.x=a.x+swing(f.x-a.x+a.vx*dt,dx+(i===1?.36:-.10)*kick)
      f.z=a.z+swing(f.z-a.z+a.vz*dt,lerp(dz,-i*.36,exchange*transfer*(1-.6*above)))
      // Long legs, with one trailing until they swap for the landing.
      f.lift=swing(f.lift,a.jump*(i===1?.10+.36*transfer:.34-.24*transfer)+(i===1?.13*kick:0))
      f.yaw=yaw
      continue
    }

    // Keep both shoes pinned once the split lands. The two feet load at
    // slightly different times. No forced delay is applied to keyboard input.
    if(a.split>=-.083 && a.split<.105 && (!a.swing||seconds>.215)){
      // A new split can begin during the last one. It starts from where the shoe is.
      if(!f.splitting||a.split<f.splitting.now){
        f.splitting={x:f.x,z:f.z,yaw:f.yaw,start:a.split,lift:f.lift}
        f.step=null
      }
      f.splitting.now=a.split
      const u=smooth((a.split-f.splitting.start)/Math.max(f.free?.12:.045,(i===1?.099:.078)-f.splitting.start))
      f.x=lerp(f.splitting.x,a.x+i*.43,u)
      f.z=lerp(f.splitting.z,a.z+i*.039,u)
      f.yaw=lerp(f.splitting.yaw,i*.4,u)
      f.lift=.067*split.air+f.splitting.lift*(1-u)
      a.cadence=.059
      continue
    }
    if(f.splitting){
      f.splitting=null
      f.lift=0
    }

    // Short airborne leg exchange on a high attack. Land and hold, without
    // rotating grounded feet every frame as the torso uncoils.
    const landing=i===1?.196:.094
    if(exchange>.15 && seconds>=-.095 && seconds<.201 && !(a.swing&&a.jumpedAtHit) && speed<2.5){
      if(!f.switching){
        if(seconds>=landing)continue
        f.switching=true
        const finishX=a.x+i*(.236+.15*exchange+(i===1?.2:.04)*above)
        const finishZ=a.z-i*(.1+.21*exchange)
        swingFoot(f,finishX,finishZ,i*.4,landing-seconds,(i===1?.30:.12)*exchange,
          i===1?.205*exchange:0)
      }
      travel(f,dt)
      a.next=-1
      continue
    }
    f.switching=false

    // A low reach plants the racket foot toward the shuttle, even on the
    // backhand. The second leg and free arm counterbalance the lunge.
    if(rear<=.45&&!(a.swing&&a.served)&&phase.reach>.27&&seconds>=-.175&&seconds<phase.hold+.06&&speed<(phase.front>.3?7.2:4.9)){
      if(!f.reaching){
        // Commit the final step before the body sinks. Aim the shoe down
        // the line of the lunge and keep it there while the knee loads.
        f.reaching=true
        const lead=clamp(-seconds,.052,.16)
        const length=i===1?.37+.235*phase.reach:side<0?-.515:lerp(-.31,-.5,phase.front)
        const angle=clamp(phase.offset[0]*(.91+.45*((a.swing?a.strokeGuard:a.guard)||0)),-.83,.83)
        // Keep the back leg behind the hips. Crossing it fully behind a
        // backhand reads as a kneel instead of a lunge.
        const line=i===-1&&side<0?angle*.36:angle
        // To the side of a smash the near foot steps out and the far leg stretches.
        const out=i===side?.60:-.44,w=phase.wide
        const toX=lerp(Math.sin(line)*length-(i===1?0:.09),side*out,w)
        const toZ=lerp(-Math.cos(line)*length,i===side?-.16:.10,w)
        const targetX=a.x+a.vx*lead+toX,targetZ=a.z+a.vz*lead+toZ
        const near=i===(w>.5?side:1)
        if(near||f.step||Math.hypot(targetX-f.x,targetZ-f.z)>.27){
          // However late it starts, a leg takes its time to get there.
          const least=Math.hypot(targetX-f.x,targetZ-f.z)/9
          swingFoot(f,targetX,targetZ,lerp(i===1?angle:side<0?-.30:-.85,i===side?side*.85:i*.35,w),Math.max(near?lead:lead*.81,least),near?.113:.049)
          // It lands under a body that is still sliding on into the lunge.
          f.step.aim={body:a,dx:toX,dz:toZ,ahead:.05}
        }
      }
      // Waiting in the lunge, the leg that was left behind steps in under the body.
      else if(!f.step&&i===-1&&Math.hypot(f.x-a.x,f.z-a.z)>.56){
        const away=Math.hypot(f.x-a.x,f.z-a.z)
        swingFoot(f,f.x,f.z,f.yaw,.13,.035)
        f.step.aim={body:a,dx:(f.x-a.x)/away*.46,dz:(f.z-a.z)/away*.46,ahead:0}
      }
      travel(f,dt)
      a.next=1
      continue
    }
    f.reaching=false

    // Back to the net, the racket foot crosses over the other one and lands
    // toward the corner with the hit. The other foot stays behind and pivots.
    if(rear>.45&&(a.swing?seconds<.13:(a.due??(rear>.9?.2:1))<.24)&&speed<5.6){
      if(!f.crossing){
        f.crossing=f.free=true
        const until=a.swing?.07:clamp((a.due??.2)-.04,.10,.18),cx=-.86,cz=.51
        // The body runs past the back foot, so that one lands well on the way.
        const long=i===1?.50:-.33,carry=until*(i===1?.48:.66)
        swingFoot(f,a.x+a.vx*carry+cx*long+(i===1?0:.05),a.z+a.vz*carry+cz*long,
          i===1?-2.25:-1.62,i===1?until:Math.min(until,.11),i===1?.15:.04)
      }
      // Down together with the hit, even one that comes a little sooner.
      if(f.step&&a.swing)f.step.duration=Math.min(f.step.duration,f.step.t+.035)
      travel(f,dt)
      a.next=1
      continue
    }

    // A forehand drive is punched off a step of the racket foot towards the shuttle.
    if(a.stroke===1&&phase.offset&&side>0&&phase.reach<=.27&&!a.back&&seconds>=-.17&&seconds<.13&&speed<4.9){
      if(!f.crossing){
        f.crossing=true
        const lead=i===1?clamp(-seconds,.08,.16):clamp(-seconds*.6,.05,.10)
        swingFoot(f,a.x+a.vx*lead*.58+(i===1?.36:-.24),a.z+a.vz*lead*.58+(i===1?-.33:.21),i===1?.42:-.42,lead,i===1?.10:.03)
      }
      travel(f,dt)
      a.next=1
      continue
    }

    // An upright backhand is hit off the racket leg. It crosses toward the
    // shuttle and lands with the contact while the other foot pivots, so the
    // hips stay under the shoulders instead of the body tipping sideways.
    if(backhand>.5&&(phase.guard<.5||phase.reach>.12)&&phase.reach<=.27&&seconds>=-.2&&seconds<.15&&speed<4.9){
      if(!f.crossing){
        f.crossing=true
        f.free=true
        const lead=i===1?clamp(-seconds,.09,.18):clamp(-seconds*.62,.06,.11)
        swingFoot(f,a.x+a.vx*lead*.58+(i===1?-.35:.15),
          a.z+a.vz*lead*.58+(i===1?lerp(-.17,.02,phase.high):lerp(.10,.05,phase.high)),
          i===1?lerp(-1.12,-1.4,phase.high):lerp(-.72,-.98,phase.high),lead,i===1?.10:.03)
      }
      travel(f,dt)
      a.next=1
      continue
    }
    // Push back off the racket leg first when the stroke is done.
    if(f.crossing){f.crossing=false;a.cadence=Math.min(a.cadence,0)}
    if(lunge>.015){
      const direction=clamp(phase.offset[0],-.8,.8)
      const wide=side<0?-.24:.46
      dx=lerp(dx,i===1?wide:-wide,lunge)
      dz=lerp(dz,i===1?-.54:.38,lunge)
      yaw=lerp(yaw,i===1?direction:i*1.26,lunge)
    }
    // Waiting for a serve the other foot leads and the racket foot is behind, ready
    // to push off. A server leads with the racket foot and both stay down.
    const set=a.poised?smooth(a.await/.5)*(1-run):0
    if(set>.01){
      dx=lerp(dx,i*(a.serviceSide?.15:.19),set)
      dz=lerp(dz,i*(a.serviceSide?-.23:.33),set)
      yaw=lerp(yaw,a.serviceSide?i===1?.12:-.80:i===1?.95:.06,set)
    }
    const error=Math.hypot(f.x-a.x-dx,f.z-a.z-dz)
    if(!f.step && a.cadence<=0&&a.next===i){
      const settling=speed<.2
      // Few, long strides. A foot stays down until the body has moved past it.
      const behind=Math.hypot(a.x+dx+a.vx*.1-f.x,a.z+dz+a.vz*.1-f.z)
      if((settling?error>.11:behind>.16)||f.lift>.001||Math.abs(yaw-f.yaw)>.6){
        // Two quick steps to get going, then full strides.
        const quick=(a.strides=(a.strides||0)+1)<3?.62:1
        const every=lerp(.21,.18,run)*quick
        const duration=lerp(.17,.205,run)*(f.free?1.1:1)*(quick<1?.7:1)
        const ahead=Math.max(0,every*2-duration)*.5*run*(1-.6*(a.brakeLoad||0))
        const lead=duration+ahead
        swingFoot(f,a.x+dx+a.vx*lead,a.z+dz+a.vz*lead,yaw,duration,.05+.10*run)
        f.step.aim={body:a,dx,dz,ahead}
        a.cadence=every
      }
      a.next=-i
    }
    travel(f,dt)
    // Uncross through the air. Never drag a planted shoe across the floor.
    if(f.free&&!f.step&&(f.x-a.x)*i>=.06)f.free=false
    // Bound a planted leg during a reversal, including a turn into a late clear.
    if(!f.free&&Math.abs(a.turn)<.2&&lunge<.1){
      const target=a.x+i*clamp((f.x-a.x)*i,lerp(.06,-.5,Math.max(a.cross,a.recovery!=null?a.back:0)),.655)
      // Let a crossed stance unwind through a step, without an abrupt
      // sideways snap when the torso turns back toward the net.
      if((oldX-a.x)*i>=0||f.step)f.x=clamp(target,oldX-.097,oldX+.097)
    }
  }
  // Whatever the legs were doing, they are still attached.
  if(!a.jump)for(const f of a.feet)stay(f,a,.64)
  // Only the drawing follows these curves. Keep the plant events and
  // target positions used for stride scheduling exactly as they were.
  for(const f of a.feet){
    const last=f.drawYaw??f.yaw
    f.drawYaw=last+clamp(f.yaw-last,-.12,.12)
    f.strideX=f.strideZ=0
    const s=f.step
    if(s){
      // A long sprint step carries the foot at almost constant speed
      // through mid-stride. Round the ends to enter and leave at rest.
      const t=s.t/s.duration,u=Math.min(t,1-t),r=.1
      const p=(u<r?u*u/(2*r):u-r/2)/(1-r)
      const progress=s.aim?.ahead>0||s.duration<=.1?(t<.5?p:1-p):smooth(t)
      const gain=progress-smooth(t)
      // A lunge may take over before the running foot lands.
      f.strideX=(s.x-s.x0)*gain+s.carryX*(1-progress)
      f.strideZ=(s.z-s.z0)*gain+s.carryZ*(1-progress)
    }
  }
}

// Released controls allow one small recovery shuffle. Any manual movement
// immediately overrides it and the next feed never moves the player.
export function recoveryVelocity(a){
  const t=a.recovery
  if(!(t>=0&&t<.62))return [0,0]
  const delay=a.jump?.24:a.stroke===1?.065:.135
  const u=clamp((t-delay)/(.62-delay))
  const dx=-a.x,dz=(a.home??3.47)-a.z
  const d=Math.hypot(dx,dz)
  const v=Math.min(d*5,a.push||2.6)*Math.sin(Math.PI*u)/Math.max(d,.001)
  return [v*dx,v*dz]
}
