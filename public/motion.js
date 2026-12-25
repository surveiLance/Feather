import {reach as racketLength} from './rackets.js'
import {splitPose,strokePhase} from './footwork.js'
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const ease=t=>t*t*(3-2*t)
export const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

// Arm lengths stay fixed during the backswing. At full extension the
// shoulder leads the elbow, and the racket head arrives last.
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0)
function unit(v){
  const length=Math.hypot(...v)||1
  return v.map(x=>x/length)
}
function hinge(start,end,pole,length){
  const d=sub(end,start),axis=unit(d)
  // At a folded elbow the bend plane is ambiguous. Gradually relax the
  // projection as the hand nears the shoulder to avoid flipping the elbow.
  const projection=dot(axis,pole)*ease(clamp(Math.hypot(...d)/.32))*.92
  const normal=unit(pole.map((v,i)=>v-axis[i]*projection))
  const bend=Math.sqrt(Math.max(0,length*length-dot(d,d)*.25))
  return mix(start,end,.5).map((x,i)=>x+bend*normal[i])
}

// For an overhead the upper arm and forearm extend while the racket
// is angled forward. Solve the wrist on the circle that preserves both
// the intended reach and the distance from the grip to the strings.
function impactDirection(shoulder,target,reach,amount){
  const delta=sub(target,shoulder)
  const d=Math.max(.001,Math.hypot(...delta))
  const fold=ease(clamp((.97-d)/.6))
  // Scoop from below the tape with the grip above the shuttle. This also
  // keeps a very close defensive contact from inverting the racket.
  const under=1-ease(clamp((target[1]-.92)/.67))
  const compact=unit(mix([delta[0]-.04*fold,delta[1]+.24*fold,delta[2]+.31*fold],
    [clamp(target[0],-.65,.65),-.81,-.45],under))
  if(amount<=0)return compact
  const axis=unit(delta)
  const forward=unit([axis[2]*axis[0],axis[2]*axis[1],axis[2]**2-1])
  const cos=clamp((d*d+racketLength**2-reach**2)/(2*d*racketLength),-1,1)
  const sin=Math.sqrt(1-cos*cos)
  const extended=axis.map((v,j)=>v*cos+forward[j]*sin)
  return unit(mix(compact,extended,amount))
}

// Follow through from the grip at contact even after the body has moved.
// Low serve: the racket is held level at waist height across the body, with
// the strings behind the cork. The free hand always holds the shuttle.
function serveGrip(wind=0){
  const hand=[.20,1.0,-.40+.5*wind]
  const axis=unit(sub([-.29,1.05-.1*wind,-.385+.8*wind],hand))
  return {hand,axis,tip:hand.map((v,j)=>v+racketLength*axis[j])}
}
export function recordImpact(a,time,service=false){
  if(service){a.strikeAxis=serveGrip().axis;return}
  a.strikeAxis=null
  const {tip,hand}=pose(a,time)
  a.strikeAxis=unit(sub(tip,hand))
}

export function pose(a,time){
  const speed=clamp(Math.hypot(a.vx,a.vz)/5.6)
  const remaining=clamp(a.swing/(a.duration||.34))
  const t=1-remaining
  const weight=a.approach?.weight||0
  const back=a.back||0, wind=a.wind
  const drop=a.stroke===2, smash=a.stroke===3, drive=a.stroke===1
  const escape0=Math.abs(a.turn||0)
  const release=remaining?1-ease(t):ease(weight)
  const follow=Math.sin(Math.PI*t)
  const {offset:extension,lunge,side,exchange,land,seconds}=strokePhase(a)
  const stretch=extension?clamp((Math.abs(extension[0])-.6)*1.28)*release:0
  const low=extension?clamp(1.55-extension[1])*release:0
  const defense=((a.swing?a.strokeGuard:a.guard)||0)*(remaining?1-ease(t):1)
  const cross=defense*back
  // Weight on the racket leg through an upright backhand.
  const plant=back*release*(1-lunge)*(1-escape0)*(1-defense)
  const hop=exchange*Math.sin(Math.PI*clamp((seconds+.092)/.198))*(a.jump?0:1)
  const [leftLift,rightLift]=a.feet?.map(f=>f.lift)||[0,0]
  const lift=Math.max(leftLift,rightLift)
  // Celebrations and disappointment between points.
  const mood=a.cheer&&a.cheer.t>0?a.cheer:null
  const show=mood?ease(clamp(mood.t/.2))*(1-ease(clamp((mood.t-1.2)/.35))):0
  const is=kind=>mood?.kind===kind?show:0
  const pump=is('pump'),roar=is('roar'),ear=is('ear'),slump=is('slump')
  const beat=mood?Math.abs(Math.sin(mood.t*6.6)):0
  const brake=(a.brakeLoad||0)*(1-release)*(1-lunge)
  const driveStep=clamp(-a.vz/6,-1,1)*(1-wind)*(1-release)*(1-lunge)
  const stride=(a.sway?.stride??clamp((rightLift-leftLift)*6,-1,1))*speed*(1-wind)*(1-release)
  const travel=clamp(a.vx/5.6,-1,1)*(1-wind)*(1-release)*(1-lunge)
  const push=stride*(1-.55*Math.abs(travel))
  const kick=exchange*Math.sin(Math.PI*clamp((seconds+.044)/.23))
  const split=splitPose(a.split)
  // Free movement between shots. Fades out as a stroke or a guard begins.
  const loose=(1-wind)*(1-release)*(1-lunge)*(1-escape0)*(1-.6*defense)
  const swayX=(a.sway?.x||0)*loose,swayZ=(a.sway?.z||0)*loose
  const sprint=ease(clamp((speed-.35)/.55))*loose
  // Players open their racket side to run back, and square up going forward.
  // The same turn, racket up and free arm pointing, comes early for any overhead.
  const raise=(a.raise||0)*(1-wind)*(1-release)*(1-lunge)*(1-escape0)
  const open=Math.max(ease(clamp((a.vz-.9)/3.6))*loose,.9*raise*(1-back))
  const turn=a.turn||0, escape=Math.abs(turn)
  const hip=.808-.068*defense+.035*split.air-.118*split.load+.009*Math.sin(time*4.5)+.22*lift
    -.069*speed-.061*brake-.10*low-.055*stretch-.181*lunge+.044*wind-.042*follow
    +.031*hop-.073*land-(.05+.05*beat)*pump-.045*slump
  // The pelvis initiates the stroke. The rib cage follows as the racket
  // accelerates, rolls over contact, and folds forward through the finish.
  const power=(drop?.49:drive?.69:smash?1.12:.94)*(1-.68*defense)
  const load=wind*(1-ease(clamp((weight-.1)/.88)))*(remaining?0:1)
  const prep=load*(drive?.67:1)
  const reach=release*(1-.7*low)
  const unwind=power*follow*(1-2*back)
  const hipPrep=wind*(1-ease(clamp(weight/.76)))*(remaining?0:1)
  const hipYaw=(.06-.31*cross+.41*hipPrep*(1-2*back)-.38*unwind-.51*back*reach-.38*plant+.50*open+.42*(a.cross||0)*travel-.27*push*(1-.5*open)-.18*travel-.085*driveStep-.22*kick)*(1-escape)-turn*1.98
  const rotation=(.14-.38*cross+.98*prep*(1-2*back)-1.40*back*reach-1.04*unwind+.74*open+.39*push*(1-.6*open)-.24*travel+.10*driveStep-.32*kick-.45*pump-.35*ear)*(1-escape)-2.52*turn
  const shift=.086*prep*(1-2*back)-.068*unwind+.084*side*lunge-.105*plant+.011*a.vx-.045*swayX-.05*land-.062*kick-.036*push
  const roll=(.204*reach-.145*prep-.178*unwind)*(1-.54*back)+.108*kick+.078*push-.085*travel
  const flex=.146+.064*defense+.085*speed+.07*sprint*clamp(-a.vz/5)-.09*swayZ-.05*open+.048*driveStep+.045*brake+.105*split.load+(.17-.15*back)*lunge+(.08-.05*back)*low-.22*prep+.191*power*follow+.13*pump+.17*slump-.10*roar
  const lean=shift+.11*cross+side*lunge*.11+a.vx*.02+.085*swayX+(.16*stretch+.154*back*release*(1-.62*plant)+.07*prep)*(1-2*back)-.105*unwind-.057*reach*(1-back)-.135*kick
  const depth=-flex*Math.cos(turn*2.52)
  const shoulder=hip+Math.sqrt(Math.max(.08,.534**2-depth**2-(lean-shift)**2))+.031*reach
  const pivot=[lean,shoulder,depth]
  const arm=i=>[lean+i*.179*Math.cos(rotation),shoulder+i*roll*.39,depth+i*.179*Math.sin(rotation)]
  const right=arm(1),left=arm(-1)

  // Waiting: elbow relaxed, hand at the waist and the racket head by the hip.
  // It comes up in front of the body once a smash is on its way.
  const ready=[lean+.47-.57*cross,hip+.03+.30*defense,-.76+.205*push-.18*defense]
  // Racket arm: carried lower at speed, pumps against the stride, and the
  // light racket head arrives late whenever the body changes direction.
  const bounce=(lift-.05)*sprint
  ready[0]+=-.20*swayX+.05*push+.10*open
  ready[1]+=-.05*sprint+.10*push+.5*bounce-.05*Math.abs(swayX)
  ready[2]+=-.15*swayZ+.16*open
  const base=1-(a.low||0)
  const overhead=extension?base+(clamp((extension[1]-1.48)/.62)-base)*ease(clamp(weight*2)):base
  const highTip=mix([.55,shoulder+.62,.35],[-.37,shoulder+.435,-.45],back)
  const sideTip=mix([.87,shoulder-.02,.10],[-.68+.19*cross,shoulder+.135-.38*cross,-.48-.36*cross],back)
  const pickup=[-.59*turn,shoulder+.04,.69]
  const takeback=mix(mix(sideTip,highTip,overhead),pickup,escape)
  const lifted=Math.max(wind,.8*raise)
  let tip=mix(ready,takeback,lifted)
  // Guide the grip through the stroke independently of the string bed.
  // In particular, the wrist stays in front as the head crosses the body.
  const guard=[lean+.33-.29*cross,hip+.17+.09*defense,depth*.55-.27+.17*push-.17*defense]
  guard[0]+=-.045*swayX+.03*push
  guard[1]+=.085*push+.3*bounce
  guard[2]+=-.05*swayZ+.10*open
  const highWrist=mix([.395,shoulder+.152,.095],[-.29,shoulder+.045,-.445],back)
  const sideWrist=mix([.45,shoulder-.17,-.17],[-.305+.255*cross,shoulder-.16,-.415-.31*cross],back)
  const coil=mix(mix(sideWrist,highWrist,overhead),[-.34*turn,shoulder-.135,.455],escape)
  let hand=mix(guard,coil,lifted)
  if(extension){
    const extend=ease(clamp((extension[1]-1.78)/.48))*(1-escape)*(1-.12*back)
    const normal=impactDirection(right,extension,drop?.528:.607,extend)
    const receive=unit([side*.89,clamp((extension[1]-.86)*1.4,-.68,.44),-.18])
    const axis=remaining&&a.strikeAxis||unit(mix(normal,receive,defense))
    const impact=extension.map((v,j)=>v-racketLength*axis[j])
    if(remaining){
      // A soft slice has a short checking action; a smash carries across
      // the trunk. A net pickup starts below the hand and follows upward.
      const fore=drop?[.19,shoulder+.18,-.88]:drive?[-.25,shoulder-.07,-.92]:[-.62,shoulder-(smash?.56:.31),-.92]
      const backFinish=drop?[-.55,shoulder+.14,-.72]:[-.84,shoulder+(drive?-.17:.16),-.49]
      const touch=[side*.46,shoulder+(drop?-.11:.24),-.92]
      const finish=mix(mix(mix(fore,backFinish,back),touch,low),[.63*turn,shoulder+.72,.14],escape)
      const u=clamp(t/(drop?.38:drive?.45:.52))
      const sweep=u*(1.55-.55*u)
      const recover=ease(clamp((t-.46)/.54))
      const palm=mix([lean+(drop?.19:-.10),shoulder-(smash?.245:drive?.105:.082),depth-.415],
        [lean-.365,shoulder-.13,depth-.285],back)
      const check=mix(mix(palm,[side*.285,shoulder-.19,depth-.35],low),[.34*turn,shoulder+.28,.25],escape)
      const ahead=unit([.12*(1-2*back),low*.22-.04,-1+1.29*escape])
      const end=unit(sub(finish,check))
      const through=axis.map((v,j)=>v*(1-sweep)**2+2*ahead[j]*sweep*(1-sweep)+end[j]*sweep**2)
      const settle=unit(sub(ready,guard))
      const path=mix(unit(through),settle,recover)
      path[2]-=.72*Math.sin(Math.PI*recover)
      hand=mix(mix(impact,check,sweep),guard,recover)
      hand[2]-=.135*Math.sin(Math.PI*sweep)*(1-escape)
      // A receiving block absorbs the pace in front of the chest. A lift
      // carries the wrist up and through from the same low preparation.
      if(defense&&(drop||a.stroke===0)){
        const block=[impact[0]+side*.075,impact[1]+.018,impact[2]-.1]
        const lift=[side*.32,shoulder+.18,depth-.445]
        hand=mix(hand,drop?block:lift,defense*sweep)
        const face=drop?[side*.88,.12,-.44]:[side*.43,.78,-.47]
        for(let j=0;j<3;j++)path[j]+=(face[j]-path[j])*defense*sweep
      }
      tip=hand.map((v,j)=>v+path[j])
      if(t===0)tip=extension
    }else{
      const u=weight
      // Elbow comes through before the racket snaps forward. The leading
      // edge of the drop opens more gradually than the clear or smash.
      const lag=Math.sin(Math.PI*u)
      const snap=u**(drop?1.34:drive?1.55:2.5)
      hand=mix(hand,impact,u**(drop?1.1:1.45))
      hand[1]+=lag*.103*overhead
      hand[2]-=lag*.181*overhead*(1-escape)
      hand[0]+=lag*.109*(1-2*back)
      tip=mix(tip,extension,snap)
      tip[0]-=(1-2*back)*lag*.235*overhead
      tip[1]+=lag*(overhead*(drop?.09:.24)-.23*low)
      tip[2]+=lag*(.24*overhead+.075)
      tip[2]-=.1*low*lag
    }
  }
  if(show){
    const to=(point,target,k)=>point.forEach((v,j)=>{point[j]+=(target[j]-v)*k})
    const bob=.05*Math.sin(time*13)
    // Fist pump: racket low, the other fist driving down in front.
    to(hand,[lean+.33,shoulder-.40,depth-.20],pump)
    to(tip,[lean+.62,shoulder-.52,depth-.62],pump)
    // Roar: both arms thrown up and open.
    to(hand,[lean+.40,shoulder+.36+bob,depth+.02],roar)
    to(tip,[lean+.62,shoulder+.86+bob,depth-.06],roar)
    // Louder: hand to the ear, racket pointing at the stands.
    to(hand,[lean+.47,shoulder+.10+bob,depth-.10],ear)
    to(tip,[lean+.88,shoulder+.44+bob,depth-.14],ear)
    // Lost it: arms hang and the racket drops.
    to(hand,[lean+.25,shoulder-.50,depth-.16],slump)
    to(tip,[lean+.34,shoulder-.95,depth-.42],slump)
  }
  if(a.serviceSide){
    // Keep the cork in the free hand and draw the strings back from it.
    ;({hand,tip}=serveGrip(wind))
  }
  // Hold a fixed length from grip to the string bed as the forearm turns.
  const shaft=unit(sub(tip,hand))
  if(!remaining||t>0)tip=hand.map((v,j)=>v+racketLength*shaft[j])
  // Reaching up, the elbow points back and lifts beside the ear instead of
  // hanging, so the arm reads as one long line through contact.
  const reachUp=ease(clamp((hand[1]-shoulder-.12)/.34))*(1-back)*(1-escape)
  // Between strokes the elbows hang close to the ribs.
  const relaxed=(1-lifted)*(1-weight)*(1-ease(clamp(remaining*4)))*(1-show)
  const elbow=hinge(right,hand,[.86-.76*back-.66*reachUp-.42*relaxed*(1-back),-.72+.74*reachUp,.56-.6*back+.4*reachUp],.319)
  const freeHand=mix([lean-.31,hip+.19+.06*defense,depth*.55-.29],[-.21,shoulder+.385-.49*(a.low||0),-.57],Math.max(prep,.8*raise)*(1-back))
  freeHand[0]+=.67*cross-.12*brake-.065*Math.abs(travel)
  freeHand[2]+=.29*cross
  freeHand[2]+=.96*escape+.25*follow+.48*lunge-.23*push+.31*kick
  freeHand[0]-=.22*lunge+.12*land+.21*kick
  freeHand[1]+=.15*land+.14*lunge+.13*brake+.07*push
  freeHand[0]-=.14*back
  freeHand[1]-=.095*back
  // After an overhead the free arm folds in at the stomach as the racket
  // comes across. It never trails out beside it.
  const tuck=follow*(1-back)*(1-(a.low||0))*(1-escape)*.85
  ;[lean-.13,hip+.27,depth*.6-.30].forEach((v,j)=>{freeHand[j]+=(v-freeHand[j])*tuck})
  // The free arm swings opposite the racket and flies out for balance.
  freeHand[0]-=.10*Math.abs(swayX)+.08*swayX+.06*open
  freeHand[1]+=-.10*push+.10*Math.abs(swayX)-.05*sprint
  freeHand[2]-=.16*push*sprint+.10*open
  if(show){
    const to=(target,k)=>freeHand.forEach((v,j)=>{freeHand[j]+=(target[j]-v)*k})
    to([lean-.27,shoulder+.10-.27*beat,depth-.33],pump)
    to([lean-.42,shoulder+.40+.05*Math.sin(time*13),depth+.02],roar)
    to([lean-.17,shoulder+.19,depth-.05],ear)
    to([lean-.24,shoulder-.52,depth-.14],slump)
  }
  if(a.serviceSide)freeHand.splice(0,3,-.29,1.12,-.41)
  const freeElbow=hinge(left,freeHand,[-.8+.38*relaxed,-.7,.35],.308)
  return {hip,shift,hipYaw,roll,pivot,rotation,left,right,elbow,freeHand,freeElbow,hand,tip,lean,speed,lunge,side,mood:{slump,roar,ear}}
}
