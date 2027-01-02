import {reach as racketLength} from './rackets.js'
import {seconds as cheerSeconds} from './celebrate.js'
import {moves} from './emotes.js'
import {rightHanded,splitPose,strokePhase,turnedBack,facing,racketGoal} from './footwork.js'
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
  const projection=dot(axis,pole)*ease(clamp(Math.hypot(...d)/.32))*.52
  const normal=unit(pole.map((v,i)=>v-axis[i]*projection))
  // Round the last few centimetres of extension. A raw square root
  // straightens the elbow almost instantly as the wrist crosses reach.
  const gap=length*length-dot(d,d)*.25
  const bend=Math.sqrt(.5*(gap+Math.hypot(gap,.014)))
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
// Backhand serve: elbow up, the racket head hangs across the body below the hand,
// with the strings behind the cork. The free hand always holds the shuttle.
function serveGrip(wind=0){
  const hand=[.13,1.25,-.36+.35*wind]
  const axis=unit(sub([-.29,1.05-.1*wind,-.385+.8*wind],hand))
  return {hand,axis,tip:hand.map((v,j)=>v+racketLength*axis[j])}
}
export function recordImpact(a,time,service=false){
  a.effort=1
  if(service){a.strikeAxis=serveGrip().axis;return}
  a.strikeAxis=null
  const {tip,hand}=pose(rightHanded(a),time)
  a.strikeAxis=unit(sub(tip,hand))
}

// A miss has no shuttle to meet, so it swings on from wherever the racket is, a
// little way towards `at`.
export function recordMiss(a,at,time){
  const {tip,hand}=pose(rightHanded(a),time),side=a.lefty?-1:1,goal=[at[0]*side,at[1],at[2]]
  const way=sub(goal,tip),far=Math.max(.001,Math.hypot(...way)),[x,y,z]=mix(tip,goal,Math.min(1,.2/far))
  a.hitOffset=[x*side,y,z]
  a.strikeAxis=unit(sub(tip,hand))
  // Hardly on its way yet, it stays a small swing.
  a.effort=ease(clamp(a.approach?.weight||0))
}

// Thigh and shin together. A leg is never drawn longer than this: a shoe that is
// further out is brought in along the floor.
export const legLength=.835
export function within(thigh,[x,y,z],soft=false){
  const limit=legLength-(soft?.003:0)
  y=clamp(y,thigh[1]-limit,thigh[1]+limit)
  const dx=x-thigh[0],dz=z-thigh[2],out=Math.hypot(dx,dz)
  const most=Math.sqrt(Math.max(0,limit**2-(y-thigh[1])**2))
  // Ease into full extension so the knee doesn't lock in a single frame.
  const band=soft?Math.min(.09,most):0
  if(out<=most-band)return [x,y,z]
  const span=out>=most+band?most:most-(most+band-out)**2/(4*band)
  return [thigh[0]+dx/out*span,y,thigh[2]+dz/out*span]
}

export function pose(a,time){
  if((a.backhandBlend??1)<1)a={...a,...facing(a)}
  // Lateral takeoff changes horizontal velocity in one tick. The chest
  // follows the push from the legs over the first few centimetres of rise.
  const vx=a.leap&&a.vy>0?a.vx*ease(clamp(a.jump/.11)):a.vx
  const speed=clamp(Math.hypot(vx,a.vz)/5.6)
  const remaining=clamp(a.swing/(a.duration||.34))
  const t=1-remaining
  if(!remaining&&a.stroke===1&&a.approach&&a.driveReach!==undefined){
    const weight=Math.min(a.approach.weight,a.driveReach+.125)
    if(weight<a.approach.weight)a={...a,approach:{...a.approach,weight}}
  }
  // Waiting with the racket up behind the shuttle, until a shot is picked.
  const waiting=remaining||!a.sense?0:clamp(a.sense.weight*2.5)*(1-ease(a.approach?.weight||0))
  const towards=racketGoal(a)
  if(!remaining&&towards!==a.approach)a={...a,approach:towards}
  // During a late sideways jump the normal forecast can stay at zero
  // until the last two ticks. Carry the preparation into the leap.
  const forecast=a.approach?.weight||0
  // A queued smash already has a backswing. Blend out of it gradually,
  // whereas a late key press starts directly from the ready position.
  const pushOff=1-(a.takeoffLoad||0)*(1-clamp(a.jump/.32))
  const leap=!remaining&&a.leap&&a.approach&&a.stroke===3?
    ease(clamp((a.vy+.4)/.95))*ease(clamp((Math.abs(a.vx)-1.5)/1.7))*clamp(a.jump/.16)*pushOff:0
  const weight=forecast+(1-forecast)*leap
  const back=a.back||0, wind=a.wind
  const drop=a.stroke===2, smash=a.stroke===3, drive=a.stroke===1
  const escape0=Math.abs(a.turn||0)
  const serveSwing=a.served&&remaining?1:0
  const release=serveSwing?0:remaining?(1-ease(t))*(a.effort??1):ease(weight)
  const follow=Math.sin(Math.PI*t)*(.35+.65*(a.effort??1))
  const leaping=clamp(leap*9)*pushOff
  let phase=strokePhase(a)
  if(leap){
    const [x,y,z]=phase.offset
    // Anticipate a high reach while the forecast still points at the
    // descending shuttle. Always use the exact measured offset at contact.
    const lift=(1-forecast**4)*leaping
    const height=Math.min(2.28,y+clamp(a.vy*.49+.16))
    const depth=clamp(.49-(height-1.3)*.68,-.12,.46)
    const offset=[x+(clamp(x,-1.50,1.50)-x)*lift,y+Math.max(0,height-y)*lift,z+(depth-z)*lift]
    phase=strokePhase({...a,approach:{...a.approach,offset,weight}})
  }
  const {offset:extension,lunge,exchange,land,seconds,high,front,wide,above}=phase
  // Across the chest, transfer weight continuously between sides.
  const side=extension?clamp(extension[0]/.21,-1,1):1
  const stretch=extension?clamp((Math.abs(extension[0])-.6)*1.28)*release:0
  // Late to a shuttle on the other side, the body bends under it and the
  // racket goes around the head instead of turning into a backhand.
  const around=above*Math.max(release,.8*follow)
  const low=extension&&!serveSwing?clamp(1.55-extension[1])*release:0
  const driveBlend=!drive?0:!a.guard?1:Math.max(weight,clamp(remaining*3),ease(clamp((wind-.44)/.58)))
  const defense=((a.swing?a.strokeGuard:a.guard)||0)*(1-.65*driveBlend)*(remaining?1-ease(t):1)
  const cross=defense*back
  // Weight on the racket leg through an upright backhand.
  const plant=back*release*(1-lunge)*(1-escape0)*(1-defense)
  // A smash takes the whole body down with it, and it stays down for a moment
  // before the next step. The racket ends low past the other leg.
  const fold=smash&&a.swing?ease(clamp((seconds-.12)/.12))*(1-ease(clamp((seconds-a.duration+.13)/.13)))*(1-defense)*(1-back)*(1-escape0)*high:0
  const hop=exchange*Math.sin(Math.PI*clamp((seconds+.092)/.198))*(a.jump?0:1)
  const [leftLift,rightLift]=a.feet?.map(f=>f.lift)||[0,0]
  const lift=Math.max(leftLift,rightLift)
  // Celebrations and disappointment between points.
  const mood=a.cheer&&a.cheer.t>0?a.cheer:null,length=mood?.ends??cheerSeconds[mood?.kind]
  const show=mood?ease(clamp(mood.t/(mood.kind==='cry'?.42:mood.kind==='zapped'?.05:.24)))*(1-ease(clamp((mood.t-length+.4)/.4))):0
  const is=kind=>mood?.kind===kind?show:0
  // Everything the newer emotes ask for, faded in and out together.
  const act=mood&&moves[mood.kind]?.(mood.t),of=key=>show*(act?.[key]||0)
  const pump=is('pump'),roar=is('roar'),slump=is('slump')
  const aegyo=is('aegyo'),shrug=is('shrug'),cry=is('cry'),toss=is('throw')
  // Both fists rock from cheek to cheek. A sob shakes the whole back.
  const rock=mood?Math.sin(mood.t*10.5):0,sob=mood?Math.sin(mood.t*21)*cry:0
  // The racket is slammed, lies on the floor, then gets picked up again.
  const slam=toss*ease(clamp((mood?.t-.26)/.19||0))
  const stoop=toss*ease(clamp((mood?.t-1.35)/.32||0))
  const look=Math.sign(a.mate||0)*shrug
  const beat=mood?Math.abs(Math.sin(mood.t*6.6)):0
  const brake=(a.brakeLoad||0)*(1-release)*(1-lunge)
  const driveStep=clamp(-a.vz/6,-1,1)*(1-wind)*(1-release)*(1-lunge)
  const stride=(a.sway?.stride??clamp((rightLift-leftLift)*6,-1,1))*speed*(1-wind)*(1-release)
  const travel=clamp(vx/5.6,-1,1)*(1-wind)*(1-release)*(1-lunge)
  const push=stride*(1-.55*Math.abs(travel))
  const kick=exchange*Math.sin(Math.PI*clamp((seconds+.044)/.23))
  const split=a.splitBlend||splitPose(a.split)
  // Free movement between shots. Fades out as a stroke or a guard begins.
  const loose=(1-wind)*(1-release)*(1-lunge)*(1-escape0)*(1-.6*defense)
  const swayX=(a.sway?.x||0)*loose,swayZ=(a.sway?.z||0)*loose
  const sprint=ease(clamp((speed-.35)/.55))*loose
  // Players open their racket side to run back, and square up going forward.
  // The same turn, racket up and free arm pointing, comes early for any overhead.
  const raise=(a.raise||0)*(1-wind)*(1-release)*(1-lunge)*(1-escape0)
  const open=Math.max(ease(clamp((a.vz-.9)/3.6))*loose,.9*raise*(1-back))
  const turn=a.turn||0, escape=Math.abs(turn)
  // Back to the net for a deep backhand. See turnBack.
  const rear=turnedBack(a)
  // Before a serve: the receiver low and side-on with the racket up in front, the
  // server upright behind the shuttle with the racket shoulder forward.
  const set=ease(clamp(a.await||0))*(1-show)*(serveSwing?1-ease(clamp(t/.55)):1-release)
  const serves=a.serviceSide||serveSwing?set:0,waits=set-serves
  // The legs carry the body, they do not drop it to the floor: a low one is
  // reached by leaning and stretching out the arm. Only the very lowest take a
  // deep lunge.
  const deepest=.635+release*((extension?.57+.12*ease(clamp((extension[1]-.35)/.7)):.635)-.635)
  const legs=.808-.068*defense+.035*split.air-.118*split.load+.009*Math.sin(time*4.5)+.22*lift
    -.069*speed-.061*brake-.085*fold-.10*low-.055*stretch-.181*lunge+.044*wind-.042*follow
    +.031*hop-.073*land-.085*waits*(1-speed)-.03*serves-.03*drive*release
  const stance=deepest+Math.log1p(Math.exp((legs-deepest)/.03))*.03-(.05+.05*beat)*pump-.045*slump-.035*(1+Math.abs(rock))*aegyo-.07*slam-.20*stoop-of('low')
  const kneel=cry+of('kneel')
  // Overheads load side-on to the net: racket shoulder back, free arm at the
  // shuttle. The legs sink, stretch tall to meet it, and stay long as the
  // racket leg steps through.
  const sideOn=(1-(a.low||0))*(1-back)*(1-defense)*(1-lunge)*(1-driveBlend)
  const tall=sideOn*(.062*release*Math.max(weight,remaining?1:0)+(smash?.030:.058)*follow+.03*land-.028*wind*(1-weight)*(remaining?0:1))
  // A turned backhand is hit out of a long last step, so the arm reaches up straight.
  const sink=extension?.13*rear*release*ease(clamp((2.62-extension[1])/.24)):0
  // Keep enough vertical clearance for the supporting foot. At full
  // height a small rise would otherwise pull a planted ankle under the hip.
  const height=stance+tall-sink+(.455+.008*sob-stance)*kneel
  const hip=height-.014*Math.log1p(Math.exp((height-.897)/.014))
  // The pelvis initiates the stroke. The rib cage follows as the racket
  // accelerates, rolls over contact, and folds forward through the finish.
  const power=(drop?.49+.16*sideOn:drive?.69:smash?1.12:.94)*(1-.68*defense)*(1-.8*serveSwing)
  const load=wind*(1-ease(clamp((weight-.1)/.88)))*(remaining?0:1)
  const prep=load*(1-.33*driveBlend)*(1-serves)
  const reach=release*(1-.7*low)
  const unwind=power*follow*(1-2*back)
  const hipPrep=wind*(1-serves)*(1-ease(clamp(weight/.76)))*(remaining?0:1)
  // The hips open first, so the shoulders whip through after them.
  // Drops load the same way, which keeps them disguised.
  const coilShoulders=sideOn*prep*(1.26-prep),coilHips=sideOn*.56*hipPrep
  const hipYaw=(.06-.31*cross+.41*hipPrep*(1-2*back)+coilHips-.38*unwind-.51*back*reach-.38*plant+.50*open+.42*(a.cross||0)*travel-.27*push*(1-.5*open)-.18*travel-.085*driveStep-.22*kick+of('hips')+.4*of('twist')+.40*waits-.26*serves)*(1-escape)-turn*1.98
  const rotation=(.14-.38*cross+.98*prep*(1-2*back)+coilShoulders-1.40*back*reach*(1-.32*cross)-1.04*unwind+.74*open+.39*push*(1-.6*open)-.24*travel+.10*driveStep-.32*kick-.45*pump+.14*rock*aegyo+.72*look+of('twist')-.14*(act?show:0)+.34*waits-.36*serves)*(1-escape)-2.52*turn-rear*(.24*prep-.22-.36*follow)
  const shift=.086*prep*(1-2*back)-.068*unwind+.084*side*lunge-.105*plant+.011*vx-.045*swayX-.05*land-.062*kick-.036*push+.05*rock*aegyo+of('sway')-.055*rear*release
  const roll=.19*around+(.204*reach-.145*prep-.178*unwind*(1-.5*above))*(1-.54*back)+.108*kick+.078*push-.085*travel
  const flex=.146+.064*defense+.085*speed+.07*sprint*clamp(-a.vz/5)-.09*swayZ-.05*open+.048*driveStep+.045*brake+.105*split.load+(.17-.11*back+.09*front)*lunge+.17*fold+(.17-.05*back)*low+.05*drive*release-(.22+.09*sideOn)*prep+(.191-(smash?0:.06*sideOn))*power*follow+.13*pump+.17*slump-.10*roar+(.19+.02*sob)*cry+.16*slam+.17*stoop+of('bend')+.13*waits+.04*serves
  // Off the floor the body hangs long and open instead of folding.
  const hang=sideOn*clamp((a.jump||0)/.25)*(1-.6*follow)
  const lean=shift-.20*around+.11*cross+side*lunge*.11+vx*.02+.085*swayX+(1-.45*wide)*(.16*stretch+.154*back*release*(1-.62*plant)*(1-.75*rear)+.07*prep)*(1-2*back)-.105*unwind*(1-.75*above)-.057*reach*(1-back)-.135*kick+of('tilt')
  const depth=-(flex-.075*hang)*Math.cos(turn*2.52)
  const shoulder=height+Math.sqrt(Math.max(.08,.534**2-depth**2-(lean-shift)**2))+.031*reach
  const pivot=[lean,shoulder,depth]
  const arm=i=>[lean+i*.179*Math.cos(rotation),shoulder+i*roll*.39+.05*shrug-.02*cry,depth+i*.179*Math.sin(rotation)]
  const right=arm(1),left=arm(-1)
  // A point beside, above and in front of the chest, wherever it is facing.
  const chest=(side,up,ahead)=>[lean+side*Math.cos(rotation)+ahead*Math.sin(rotation),shoulder+up,depth+side*Math.sin(rotation)-ahead*Math.cos(rotation)]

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
  const reaching=Math.max(leaping,waiting)
  const highTip=mix([.50,shoulder+.80,.30],[-.50,shoulder+.24,.02],back)
  // The racket is laid back behind the shoulder, further for a drive.
  const sideTip=mix(drive?[.80,shoulder+.13,.30]:[.87,shoulder-.02,.10],[-.64+.15*cross,shoulder+.02-.265*cross,.02-.86*cross],back)
  // Turned, the racket is held up across the chest, over the other shoulder.
  const pickup=mix([-.59*turn,shoulder+.04,.69],chest(-.36,.32,.42),rear)
  const takeback=mix(mix(sideTip,highTip,overhead),pickup,escape)
  const lifted=Math.max(wind,.8*raise,.8*reaching)
  let tip=mix(ready,takeback,lifted)
  // Guide the grip through the stroke independently of the string bed.
  // In particular, the wrist stays in front as the head crosses the body.
  const guard=[lean+.33-.29*cross,hip+.17+.09*defense,depth*.55-.27+.17*push-.17*defense]
  guard[0]+=-.045*swayX+.03*push
  guard[1]+=.085*push+.3*bounce
  guard[2]+=-.05*swayZ+.10*open
  const highWrist=mix([.385-.07*coilHips,shoulder+.262,.095+.20*coilHips],[-.20,shoulder+.03,-.33],back)
  const sideWrist=mix(drive?[.47,shoulder-.03,-.06]:[.45,shoulder-.17,-.17],[-.23+.18*cross,shoulder-.10-.06*cross,-.33-.395*cross],back)
  const coil=mix(mix(sideWrist,highWrist,overhead),mix([-.34*turn,shoulder-.135,.455],chest(-.04,-.06,.40),rear),escape)
  let hand=mix(guard,coil,lifted)
  if(extension){
    const extend=ease(clamp((extension[1]-1.78)/.48))*(1-escape)*(1-.12*back)
    const normal=impactDirection(right,extension,drop?.528:.607,extend)
    // Back to the net, the racket carries straight on from the arm.
    if(rear){const line=unit(sub(extension,right));normal.forEach((v,j)=>{normal[j]+=(line[j]-v)*rear})}
    // Beside the body the racket lies across in front of it. Out at the net it
    // carries on from the outstretched arm.
    const receive=unit(mix([side*.89,clamp((extension[1]-.86)*1.4,-.68,.44),-.18],[side*.50,clamp((extension[1]-1.05)*.9,-.5,.2),-.84],front))
    const axis=remaining&&a.strikeAxis||unit(mix(normal,receive,defense))
    const impact=extension.map((v,j)=>v-racketLength*axis[j])
    if(!remaining&&defense){
      // While closing in, the predicted interception can still be well
      // beyond the hand. Keep the wrist close until the last part of reach.
      const line=sub(impact,right)
      const distance=Math.hypot(...line)
      const hold=defense*(1-ease(clamp((weight-.74)/.26)))*clamp(1-.61/distance)
      for(let j=0;j<3;j++)impact[j]-=hold*line[j]
    }
    if(remaining){
      // A soft slice has a short checking action; a smash carries across
      // the trunk. A net pickup starts below the hand and follows upward.
      const slice=drop?high*(1-defense)*(1-low):0
      const fore=drop?[.19-.21*slice,shoulder+.18-.42*slice,-.88-.06*slice]:drive?[.02,shoulder-.06,-1]:smash?[-.70,shoulder-.70,-.72]:[-.62,shoulder-.31,-.92]
      // The forearm turns over: up and forward for a clear, straight on for a drive.
      const backFinish=drop?[-.50,shoulder+.04,-.90]:drive?[-.62,shoulder-.04,-.96]:smash?[-.16,shoulder-.22,-1]:[-.24,shoulder+.62,-.78]
      const touch=[side*.46,shoulder+(drop?-.11:.24),-.92]
      const finish=mix(mix(mix(fore,backFinish,back),touch,low),mix([.63*turn,shoulder+.72,.14],smash?[lean-.52,shoulder+.02,depth-.86]:[lean-.60,shoulder+.60,depth-.62],rear),escape)
      const u=clamp(t/(serveSwing?.72:drop?.38+.16*slice:drive?.45:.52))
      const sweep=serveSwing?u:u*(1.55-.55*u)
      const late=smash&&!escape?.62:.46,recover=ease(clamp((t-late)/(1-late)))
      const palm=mix([lean+(drop?.19:smash?-.17:drive?.25:-.10),shoulder-(smash?.35:drive?.10:.082+.10*slice),depth-.415-.06*slice-.09*drive],
        drop?[lean-.36,shoulder-.09,depth-.40]:drive?[lean-.40,shoulder-.08,depth-.45]:[lean-.27,shoulder+.10,depth-.42],back)
      const check=mix(mix(palm,[side*.285,shoulder-.19,depth-.35],low),mix([.34*turn,shoulder+.28,.25],smash?[lean-.42,shoulder+.09,depth-.20]:[lean-.40,shoulder+.27,depth-.10],rear),escape)
      if(serveSwing){
        // A short push through the shuttle towards the net.
        ;[-.16,shoulder+.14,-1.02].forEach((v,j)=>{finish[j]=v})
        ;[.10,shoulder-.10,depth-.42].forEach((v,j)=>{check[j]=v})
      }
      const ahead=unit(mix([.12*(1-2*back),low*.22-.04,-1+1.29*escape],[-.55,.75,-.25],rear))
      const end=unit(sub(finish,check))
      const through=axis.map((v,j)=>v*(1-sweep)**2+2*ahead[j]*sweep*(1-sweep)+end[j]*sweep**2)
      // Back to where the arm is between shots, which may be up already for the next.
      const rest=hand,settle=unit(sub(tip,hand))
      const path=mix(unit(through),settle,recover)
      path[2]-=.72*Math.sin(Math.PI*recover)
      hand=mix(mix(impact,check,sweep),rest,recover)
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
      const lag=Math.sin(Math.PI*u)*(1-reaching)
      const startGrip=hand
      const snap=u**(drop?1.34:drive?1.55:2.25)
      hand=mix(hand,impact,u**(drop?1.1:1.45))
      hand[1]+=lag*.103*overhead
      hand[2]-=lag*.181*overhead*(1-escape)
      hand[0]+=lag*.109*(1-2*back)
      tip=mix(tip,extension,snap)
      tip[0]-=(1-2*back)*lag*.235*overhead
      tip[1]+=lag*(overhead*(drop?-.02:.09+.15*back)-.23*low)
      tip[2]+=lag*((.24+.07*(1-back))*overhead+.075)
      tip[2]-=.1*low*lag
      // Elbow up, the head of the racket hangs behind it until the forearm turns.
      tip[1]-=.18*lag*rear
      if(reaching){
        // Lead the sideways strike with the shaft above the shoulder,
        // rather than winding up again while already in the air.
        const up=Math.max(leaping,overhead)
        const grip=mix(mix([.32,shoulder-.32,-.28],[.37,shoulder+.15,.04],up),impact,u**1.12)
        hand=mix(hand,grip,reaching)
        const direction=unit(mix(mix([.55,.35,-.75],[.28,.94,.18],up),axis,u**1.12))
        tip=mix(tip,hand.map((v,j)=>v+racketLength*direction[j]),reaching)
      }else if(defense){
        // Interpolate the direction separately: a low guard and raised
        // strings can otherwise cross the grip and flip the shaft.
        const aim=unit(mix(unit(sub(mix(ready,takeback,lifted),startGrip)),axis,snap))
        tip=mix(tip,hand.map((v,j)=>v+racketLength*aim[j]),defense*ease(clamp(u*3)))
      }
    }
  }
  if(waits){
    // Hand in front of the racket shoulder, strings up at head height.
    const grip=chest(.20,-.13,.33),head=unit(sub(chest(.05,.52,.62),grip))
    for(let j=0;j<3;j++){
      hand[j]+=(grip[j]-hand[j])*waits
      tip[j]+=(grip[j]+racketLength*head[j]-tip[j])*waits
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
    // Lost it: arms hang and the racket drops.
    to(hand,[lean+.25,shoulder-.50,depth-.16],slump)
    to(tip,[lean+.34,shoulder-.95,depth-.42],slump)
    // Aegyo: fists at the eyes like a crying baby, rocking side to side.
    to(hand,[lean+.15+.055*rock,shoulder+.19-.03*rock,depth-.23],aegyo)
    to(tip,[lean+.36+.12*rock,shoulder+.62,depth-.16],aegyo)
    // Shrug: palms out, shoulders up.
    const heave=.05*Math.sin(clamp(mood.t/1.5)*Math.PI*3)
    to(hand,[lean+.45,shoulder-.17+heave,depth-.27],shrug)
    to(tip,[lean+.88,shoulder-.10+heave,depth-.46],shrug)
    // On the knees with the face in both hands.
    to(hand,[lean+.085,shoulder+.135+.01*sob,depth-.25],cry)
    // Throw: wind up over the shoulder, slam, arms hang, bend and pick up.
    to(hand,[lean+.38,shoulder+.36,depth+.16],toss*(1-slam))
    to(tip,[lean+.50,shoulder+.72,depth+.42],toss*(1-slam))
    to(hand,[lean+.24,shoulder-.42,depth-.30],slam)
    to(tip,[lean+.30,shoulder-.72,depth-.66],slam)
    // The head swings over the top and forward, never straight through the hand.
    const over=Math.sin(Math.PI*slam)*.8
    to(hand,[lean+.32,shoulder+.02,depth-.40],over)
    to(tip,[lean+.36,shoulder+.10,depth-.95],over)
    to(hand,[lean+.27,shoulder-.52,depth-.26],stoop)
    if(act){
      to(hand,[lean+act.hand[0],shoulder+act.hand[1],depth+act.hand[2]],show)
      const aim=unit(act.aim||[.2,-.9,-.4])
      to(tip,aim.map((v,j)=>hand[j]+v*racketLength),show)
    }
  }
  let racket=null
  const lay=act?.lay
  if(cry||toss||lay&&show){
    const [gone,back]=lay?[.05,length-.26]:cry?[.16,2.02]:[.43,1.70],soft=cry||lay
    const u=clamp((mood.t-gone)/(soft?.3:.72)),away=ease(clamp((mood.t-gone)/.07))*(1-ease(clamp((mood.t-back)/.2)))
    if(away>0){
      // Down hard, one big bounce and a small one, spinning as it goes.
      const drop=clamp(u/.26),hops=soft?0:u<.26?0:u<.72?.34*Math.sin(Math.PI*(u-.26)/.46):.07*Math.sin(Math.PI*(u-.72)/.28)
      const grip=[.40+.10*u,Math.max(.045,(shoulder-.42)*(1-drop*drop))+hops,-.40-.22*ease(u)]
      const spin=soft?1.2*(1-u):7.6*(1-u)**2
      const flat=[.42,-.91]
      racket={away,hand:grip,tip:[grip[0]+racketLength*flat[0]*Math.cos(spin),Math.max(.045,grip[1]+racketLength*Math.sin(spin)*.8),grip[2]+racketLength*flat[1]*Math.cos(spin)]}
    }
  }
  // Played like a guitar: the grip in the free hand, the strings at the hip.
  if(act?.neck){
    const from=point=>[lean+point[0],shoulder+point[1],depth+point[2]]
    racket={away:show,hand:from(act.neck.grip),tip:from(act.neck.head),front:true}
    const along=unit(sub(racket.tip,racket.hand))
    racket.tip=racket.hand.map((v,j)=>v+racketLength*along[j])
  }
  // Nobody holds a serve ready while something else is going on.
  const serving=a.serviceSide&&!(act&&show>.3)
  if(serving){
    // Keep the cork in the free hand and draw the strings back from it.
    const grip=serveGrip(wind*.22)
    hand=mix(hand,grip.hand,set)
    tip=mix(tip,grip.tip,set)
  }
  // Hold a fixed length from grip to the string bed as the forearm turns.
  const along=sub(tip,hand)
  // Turning round, the racket head swings past below the hand, where it hangs.
  // Without that it would flip from one side to the other in an instant.
  if(rear&&!remaining)along[1]-=1.1*Math.max(0,.62-Math.hypot(...along))*(1-weight)*ease(clamp(rear*(1-turn)*3.4))
  // From one side of the hand to the other it goes round the outside, or across
  // the front for a backhand, never straight through the grip.
  if(!remaining){
    const round=1.5*(1-escape)*Math.max(0,.42-Math.hypot(...along))
    along[0]+=round*(1-back)
    along[2]-=round*back
  }
  const shaft=unit(along)
  if(!remaining||t>0)tip=hand.map((v,j)=>v+racketLength*shaft[j])
  if(racket)racket={front:racket.front&&show>.5,hand:mix(hand,racket.hand,racket.away),tip:mix(tip,racket.tip,racket.away)}
  // Reaching up, the elbow points back and lifts beside the ear instead of
  // hanging, so the arm reads as one long line through contact.
  const reachUp=ease(clamp((hand[1]-shoulder-.12+.07*reaching)/(.34+.21*reaching)))*(1-back)*(1-escape)
  // Between strokes the elbows hang close to the ribs.
  const relaxed=(1-lifted)*(1-weight)*(1-ease(clamp(remaining*2.2)))*(1-show)
  // Wings flap at the elbow. Arms that make a heart bow out at the sides.
  const wing=act&&(act.wing!==undefined||act.round)?i=>act.round?[i,.30,.05]:[i,act.wing,.35]:null
  const natural=[.86-.76*back-.66*reachUp-.42*relaxed*(1-back),-.72+.74*reachUp,.56-.6*back+.4*reachUp]
  // It leads towards the shuttle before an upright one, and out to the side for a
  // drive, so the forearm has something to whip around.
  const leads=(1-cross)*(1-escape)*(1-relaxed)*(1-show)
  ;[-.32,.24,-.72].forEach((v,j)=>{natural[j]+=(v-natural[j])*.85*back*leads})
  if(drive)[.92,-.12,.34].forEach((v,j)=>{natural[j]+=(v-natural[j])*.8*driveBlend*(1-back)*leads})
  // The elbow points up at the shuttle before a turned backhand.
  const lead=chest(.8,0,.35),pointing=[lead[0]-lean,.12+.5*Math.max(release,follow),lead[2]-depth]
  pointing.forEach((v,j)=>{natural[j]+=(v-natural[j])*rear*(1-relaxed)})
  ;[.85,-.62,.05].forEach((v,j)=>{natural[j]+=(v-natural[j])*Math.max(serves,serveSwing*(1-t))})
  const elbow=hinge(right,hand,wing?mix(natural,wing(1),show):natural,.319)
  const freeHand=mix([lean-.31,height+.19+.06*defense,depth*.55-.29],[-.21,shoulder+.385-.49*(a.low||0),-.57],Math.max(prep,.8*raise)*(1-back))
  // Side-on, the free arm stretches up at the shuttle to line up the hit.
  ;[lean-.17,shoulder+.50,-.40].forEach((v,j)=>{freeHand[j]+=(v-freeHand[j])*clamp(1.15*sideOn*prep)})
  freeHand[0]+=.67*cross-.12*brake-.065*Math.abs(travel)
  freeHand[2]+=.29*cross
  freeHand[2]+=.96*escape+.25*follow+.48*lunge-.23*push+.31*kick
  freeHand[0]-=.22*lunge+.12*land+.21*kick
  freeHand[1]+=.15*land+.14*lunge+.13*brake+.07*push
  freeHand[0]-=.14*back
  freeHand[1]-=.095*back
  // It balances a turned backhand, stretched out on the other side.
  chest(-.62,-.36,-.06).forEach((v,j)=>{freeHand[j]+=(v-freeHand[j])*rear})
  // After an overhead the free arm folds in at the stomach as the racket
  // comes across. It never trails out beside it.
  const tuck=follow*(1-back)*(1-(a.low||0))*(1-escape)*.85
  ;[lean-.13,height+.27,depth*.6-.30].forEach((v,j)=>{freeHand[j]+=(v-freeHand[j])*tuck})
  // The free arm swings opposite the racket and flies out for balance.
  freeHand[0]-=.10*Math.abs(swayX)+.08*swayX+.06*open
  freeHand[1]+=-.10*push+.10*Math.abs(swayX)-.05*sprint
  freeHand[2]-=.16*push*sprint+.10*open
  if(show){
    const to=(target,k)=>freeHand.forEach((v,j)=>{freeHand[j]+=(target[j]-v)*k})
    to([lean-.27,shoulder+.10-.27*beat,depth-.33],pump)
    to([lean-.42,shoulder+.40+.05*Math.sin(time*13),depth+.02],roar)
    to([lean-.24,shoulder-.52,depth-.14],slump)
    to([lean-.15+.055*rock,shoulder+.19+.03*rock,depth-.23],aegyo)
    to([lean-.45,shoulder-.17+.05*Math.sin(clamp(mood.t/1.5)*Math.PI*3),depth-.27],shrug)
    to([lean-.085,shoulder+.135+.01*sob,depth-.25],cry)
    to([lean-.25,shoulder-.46,depth-.18],toss)
    if(act)to([lean+act.free[0],shoulder+act.free[1],depth+act.free[2]],show)
  }
  // Up for balance, on the same side as the front foot.
  if(waits)chest(-.27,-.06,.36).forEach((v,j)=>{freeHand[j]+=(v-freeHand[j])*waits})
  if(serving||serveSwing)[-.29,1.13,-.43].forEach((v,j)=>{freeHand[j]+=(v-freeHand[j])*set})
  const freeNatural=[-.8+.38*relaxed,-.7,.35]
  if(rear){const behind=chest(-.35,0,-.75);[behind[0]-lean,-.55,behind[2]-depth].forEach((v,j)=>{freeNatural[j]+=(v-freeNatural[j])*rear})}
  const freeElbow=hinge(left,freeHand,wing?mix(freeNatural,wing(-1),show):freeNatural,.308)
  return {hip,shift,hipYaw,roll,pivot,rotation,left,right,elbow,freeHand,freeElbow,hand,tip,racket,lean,speed,lunge,side,
    // Everyone turns to the camera to show off, then back to the net.
    turn:act?.turn!==undefined?act.turn*show:mood&&mood.kind!=='slump'?ease(clamp(mood.t/.34))*(1-ease(clamp((mood.t-length+.36)/.34))):0,
    spin:act?.spin||0,fall:of('fall'),feet:act?.feet,show,act,
    mood:{slump,roar,aegyo,cry,shrug,look,rock,sob,kneel,nod:of('nod'),duck:of('duck'),slide:of('slide'),peck:of('peck'),cover:of('cover')}}
}

// Solve in player coordinates, after mirroring the racket side.
export function legPose(body,a,f,dir=1){
  const {shift,hipYaw,hip,mood,show}=body
  const {i}=f,step=body.feet?.[i<0?0:1]
  const yaw=(f.drawYaw??f.yaw??i*.32)*(1-(step?show:0))+(step?i*.34*show:0)
  const [wantX,lift,wantZ]=mix([dir*(f.x-a.x)+(f.strideX||0),f.lift,dir*(f.z-a.z)+(f.strideZ||0)],step||[0,0,0],step?show:0)
  // Kneeling: shins flat on the floor behind the knees.
  const kneel=mood.kneel
  const thigh=[shift+i*.096*Math.cos(hipYaw),hip,i*.096*Math.sin(hipYaw)]
  const ankle=within(thigh,mix([wantX,.096+lift,wantZ],[shift+i*.15,.075,.30],kneel),true)
  // Equal rigid links meet on the circle halfway between the two joints.
  // Project the toe direction onto that circle to keep the kneecap forward.
  const knee=mix(thigh,ankle,.5),delta=sub(ankle,thigh)
  const square=dot(delta,delta)
  const pole=[Math.sin(yaw),0,-Math.cos(yaw)]
  const projection=dot(pole,delta)/Math.max(1e-16,square)
  let axis=pole.map((v,j)=>v-projection*delta[j])
  if(dot(axis,axis)<1e-12)axis=[-delta[2],0,delta[0]]
  const bend=.5*Math.sqrt(Math.max(0,legLength**2-square))/Math.hypot(...axis)
  for(let j=0;j<3;j++)knee[j]+=bend*axis[j]
  const [x,y,z]=ankle
  const heel=[x,y-.028+.038*kneel,z+.026-.016*kneel]
  const toe=mix([x+.182*Math.sin(yaw),y-.055-.20*lift,z-.182*Math.cos(yaw)],[x+i*.03,y-.025,z+.15],kneel)
  return {thigh,knee,ankle,heel,toe,lift,yaw,x,z}
}
