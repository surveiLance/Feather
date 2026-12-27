// The emote locker. Each emote is a name, a length and a pose over time.
// Lengths count match seconds. At normal speed a real second is .85 of one.
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const ease=t=>t*t*(3-2*t)
const rise=(t,from,time)=>ease(clamp((t-from)/time))
const wave=(t,beats,shift=0)=>Math.sin(2*Math.PI*(beats*t+shift))
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
// Moves through a list of [time, value] stops, easing in and out of each.
function through(t,stops){
  let i=stops.findIndex(s=>s[0]>t)
  if(i<0)return stops.at(-1)[1]
  if(!i)return stops[0][1]
  const [a,from]=stops[i-1],[b,to]=stops[i],k=ease((t-a)/(b-a))
  return Array.isArray(from)?mix(from,to,k):from+(to-from)*k
}

export const collections=[
  ['Legendary',['laser']],
  ['Dances',['griddy','floss','robot','guitar']],
  ['Hype',['pump','roar','siu','dab','bow']],
  ['Trash talk',['sixseven','small','nap','chicken','shrug']],
  ['Drama',['aegyo','heart','cry','throw','faint']]
]
export const emotes={
  laser:{name:'Last stand',seconds:3.8,still:.7,tall:1.75},
  griddy:{name:'Griddy',seconds:2.7,still:.5},
  floss:{name:'Floss',seconds:2.6,still:.95},
  robot:{name:'Robot',seconds:2.75,still:.4,tall:2.5},
  guitar:{name:'Air guitar',seconds:2.7,still:1,tall:2.2},
  pump:{name:'Fist pump',seconds:1.55,still:.45},
  roar:{name:'Roar',seconds:1.55,still:.6,tall:2.5,leap:[0,2.25]},
  siu:{name:'Siuuu',seconds:2.3,still:1.3,tall:2.35,leap:[.3,3.35]},
  dab:{name:'Dab',seconds:1.7,still:.8,tall:2.2},
  bow:{name:'Take a bow',seconds:2.4,still:1.2},
  sixseven:{name:'6 7',seconds:2.6,still:.17,tall:2.3},
  small:{name:'Too small',seconds:2.3,still:.9,tall:2.1},
  nap:{name:'Nap time',seconds:2.7,still:1.2,tall:2.25},
  chicken:{name:'Chicken',seconds:2.5,still:.5,tall:2.2},
  shrug:{name:'Shrug',seconds:1.8,still:.8},
  aegyo:{name:'Aegyo',seconds:2.3,still:1.2,tall:2.35},
  heart:{name:'Big heart',seconds:2.4,still:1.2,tall:2.4},
  cry:{name:'Cry',seconds:2.4,still:1.2,tall:1.75},
  throw:{name:'Throw racket',seconds:2.4,still:.36},
  faint:{name:'Faint',seconds:2.8,still:1.02,tall:2.1}
}
export const emoteIds=Object.keys(emotes)
// `still` is the moment shown on the card and `tall` how much height it needs.
// The wheel has eight places, clockwise from the top. This is what is on it
// until you change it in the locker.
export const wheelSize=8
export const emoteDefaults=['laser','siu','griddy','guitar','sixseven','cry','chicken','small']
const oldDefaults='laser,siu,griddy,guitar,cry,chicken,small,roar'
const known=id=>typeof id==='string'&&Object.hasOwn(emotes,id)
export const validEmotes=list=>Array.isArray(list)&&list.length===wheelSize&&new Set(list).size===wheelSize&&list.every(known)
// Keeps whatever was saved, such as the three emotes from before the wheel,
// and fills the other places.
export function fillWheel(saved){
  // Somebody who never changed the wheel gets the new one.
  const mine=(Array.isArray(saved)&&saved.join()!==oldDefaults?saved:[]).filter(known)
  return [...new Set([...mine,...emoteDefaults])].slice(0,wheelSize)
}
// Which place a direction points at: 0 is straight up, then clockwise.
export const placeAt=(dx,dy)=>(Math.round(Math.atan2(dx,-dy)/(2*Math.PI/wheelSize))+wheelSize)%wheelSize
// Putting an emote somewhere when it is already on the wheel swaps the two.
export function equip(list,slot,id){
  const out=[...list],other=out.indexOf(id)
  if(other>=0)out[other]=out[slot]
  out[slot]=id
  return out
}
// The last stand in steps: down on the knees, visor off, blast, collapse, and
// everybody up again. Each player can do it once every `standGap` points.
export const stand={grab:.35,off:.8,blast:.92,fade:2.6,done:2.9,up:3.1}
export const standGap=4

// Poses are in metres from the middle of the shoulders: x towards the racket
// side, y up, z backwards. `aim` is where the racket points from the hand.
//   low, bend, sway, tilt, twist, hips   how the body sits
//   spin, turn, fall                     whole body: around, to the camera, over
//   feet                                 [x, lift, z] for the left and right foot
//   lay                                  the racket waits on the floor
//   neck, float, say                     racket held as a guitar, and small extras
export const moves={
  griddy(t){
    const s=wave(t,1.45),up=Math.abs(s),out=rise(t,1.55,.28)
    const swing=[.30,-.44+.10*up,-.34*s]
    return {
      low:.05+.05*up,bend:.10-.06*out,twist:.16*s*(1-out),sway:.03*s,
      hand:mix(swing,[.125,.235,-.225],out),aim:mix([.25,-.75,-.6],[.75,.62,.1],out),
      free:mix([-swing[0],swing[1],-swing[2]],[-.125,.235,-.225],out),cover:out,
      feet:[[-.17,.15*Math.max(0,s),-.05-.20*Math.max(0,s)],[.17,.15*Math.max(0,-s),-.05-.20*Math.max(0,-s)]]
    }
  },
  floss(t){
    const w=clamp(1.45*wave(t,1.35),-1,1),front=wave(t,.675,.12)>0?1:-1
    return {lay:true,low:.05,sway:-.085*w,tilt:.05*w,hips:.16*w,twist:-.10*w,
      hand:[.17+.33*w,-.50,-.05-.20*clamp(3*wave(t,.675,.12),-1,1)*Math.abs(w)],
      free:[-.17+.33*w,-.50,-.05+.20*clamp(3*wave(t,.675,.12),-1,1)*Math.abs(w)],
      feet:[[-.24,0,front*.01],[.24,0,0]]}
  },
  robot(t){
    // Every move snaps into place, then holds.
    const beat=.42,n=Math.floor(t/beat),k=rise(t%beat,0,.17)
    const set=[
      {hand:[.44,.20,-.10],free:[-.44,-.34,-.12],twist:.22,tilt:.03},
      {hand:[.44,-.34,-.12],free:[-.44,.20,-.10],twist:-.22,tilt:-.03},
      {hand:[.24,-.10,-.50],free:[-.24,-.10,-.50],twist:0,tilt:0},
      {hand:[.44,.20,-.10],free:[-.44,.20,-.10],twist:.30,tilt:.03},
      {hand:[.44,-.34,-.12],free:[-.44,-.34,-.12],twist:-.30,tilt:-.03}
    ]
    const a=set[(n+4)%5],b=set[n%5]
    return {low:.02+.02*k,hand:mix(a.hand,b.hand,k),free:mix(a.free,b.free,k),aim:[.15,.95,-.2],
      twist:a.twist+(b.twist-a.twist)*k,tilt:a.tilt+(b.tilt-a.tilt)*k,nod:(n%2?1:-1)*.16*(2*k-1),feet:[[-.19,0,0],[.19,0,0]]}
  },
  guitar(t){
    const strum=wave(t,3.1),rock=wave(t,1.55)
    return {low:.12,bend:-.07+.06*rock,tilt:-.06,twist:-.12,nod:.13*rock,float:'notes',
      neck:{grip:[-.43,.03,-.27],head:[.15,-.33,-.33]},
      hand:[.17,-.31+.075*strum,-.36],free:[-.40+.03*wave(t,.8),.01,-.30],
      feet:[[-.34,0,.02],[.34,.06*Math.max(0,rock),-.06]]}
  },
  siu(t){
    // Run up, spin once in the air, then land wide with the arms thrown down.
    const air=rise(t,.18,.16)*(1-rise(t,.93,.13)),land=rise(t,.93,.13)
    return {low:through(t,[[0,0],[.2,.17],[.34,0],[.95,0],[1.06,.17],[1.4,.12]]),bend:.10*(1-air)-.17*land,
      spin:2*Math.PI*rise(t,.32,.66),say:t>1.0?'SIUUU!':'',
      hand:mix(mix([.32,-.40,.05],[.26,.52,-.02],air),[.50,-.36,.20],land),aim:mix([.2,.95,0],[.62,-.72,.3],land),
      free:mix(mix([-.32,-.40,.05],[-.26,.52,-.02],air),[-.50,-.36,.20],land),
      feet:[[-.18-.22*land,0,0],[.18+.22*land,0,0]]}
  },
  dab(t){
    const k=rise(t,.12,.16)
    return {low:.05*k,bend:.05+.07*k,tilt:.07*k,twist:-.18*k,nod:.42*k,duck:.045*k,cover:k,
      hand:mix([.34,-.36,-.10],[-.05,.23,-.27],k),aim:mix([.3,-.8,-.4],[-.80,.58,-.05],k),
      free:mix([-.30,-.36,-.10],[-.62,.31,-.02],k),feet:[[-.30,0,0],[.24,0,0]]}
  },
  bow(t){
    const k=rise(t,.35,.45)*(1-rise(t,1.65,.4)),out=rise(t,0,.3)
    return {low:.05*k,bend:.36*k-.04,duck:.09*k,twist:.10*k,
      hand:mix([.54,.10,-.16],[-.06,-.25,-.26],k),aim:mix([.85,.5,0],[-.92,-.2,-.2],k),
      free:mix([-.30,-.44,-.05],[-.54,.02+.10*k,.16],out),feet:[[-.13,0,.16],[.15,0,-.12]]}
  },
  sixseven(t){
    // Palms up, weighing one against the other.
    const s=wave(t,1.5),k=rise(t,0,.2)
    return {lay:true,low:.04+.02*Math.abs(s),tilt:-.05*s,twist:.10*s,nod:.05*s,say:t>.15?(s>0?'6':'7'):'',
      hand:mix([.28,-.40,-.10],[.39,-.13+.25*s,-.36],k),free:mix([-.28,-.40,-.10],[-.39,-.13-.25*s,-.36],k),
      feet:[[-.20,0,0],[.20,0,0]]}
  },
  small(t){
    const pat=Math.abs(wave(t,1.5)),k=rise(t,.1,.35)
    return {low:.21*k,bend:.21*k,tilt:-.07*k,nod:-.10*k,say:t>.45?'Too small':'',
      hand:[.33,-.30,-.08],aim:[.55,-.6,-.4],free:[-.40,-.60+.10*pat,-.24],feet:[[-.33,0,.02],[.30,0,-.03]]}
  },
  nap(t){
    const breath=wave(t,.45)
    return {lay:true,low:.05+.012*breath,sway:.03*wave(t,.3),tilt:.05,nod:.36,slide:.05,duck:.02,float:'sleep',cover:1,
      hand:[.17,.085+.008*breath,-.20],free:[.09,.055+.008*breath,-.22],feet:[[-.13,0,0],[.13,0,0]]}
  },
  chicken(t){
    const flap=wave(t,2.3),s=wave(t,1.15)
    return {low:.15+.03*Math.abs(s),bend:.17,peck:.09*Math.max(0,flap),nod:.05*s,say:t%1.25>.25&&t%1.25<1.05?'BAWK!':'',
      hand:[.20,-.10,-.10],free:[-.20,-.10,-.10],aim:[.5,-.8,.25],wing:.15+.95*flap,
      feet:[[-.18,.17*Math.max(0,s),-.08*Math.max(0,s)],[.18,.17*Math.max(0,-s),-.08*Math.max(0,-s)]]}
  },
  heart(t){
    const s=wave(t,.75),up=rise(t,.1,.35)
    return {lay:true,low:.02+.02*Math.abs(s),sway:.05*s,tilt:.04*s,nod:.10*s,float:t>.35?'hearts':'',round:up,
      hand:mix([.32,-.2,-.12],[.045,.53,-.06],up),free:mix([-.32,-.2,-.12],[-.045,.53,-.06],up),feet:[[-.12,0,0],[.12,0,0]]}
  },
  faint(t){
    // A hand to the forehead, a wobble, then straight over like a plank.
    const back=rise(t,.62,.2),up=rise(t,2.25,.4)
    const drop=clamp((t-.82)/.46),hit=clamp((t-1.28)/.24)
    return {turn:1,bend:-.10*(1-back),sway:.035*wave(t,1.3)*(1-back),nod:-.12*(1-back),
      fall:(1.5*drop*drop-.13*Math.sin(Math.PI*hit))*(1-up),stars:t>1.3&&t<2.35,
      hand:[.24,-.50,-.03],aim:[.12,-.98,.05],free:mix([-.02,.27,-.21],[-.24,-.50,-.03],back),cover:1-back,feet:[[-.11,0,0],[.11,0,0]]}
  },
  laser(t){
    const {grab,off,blast,fade,done}=stand
    const down=rise(t,0,.32),reach=rise(t,grab,.22)*(1-rise(t,off,.11)),free=rise(t,off,.12)
    const fire=rise(t,blast-.06,.16)*(1-rise(t,fade,.3)),spent=rise(t,fade+.05,.28)*(1-rise(t,3.3,.25))
    // Shaking harder and harder until it all comes out.
    const shake=.012*(rise(t,.3,.5)*(1-free)+1.5*fire)*wave(t,13.7)
    return {lay:true,kneel:down*(1-rise(t,3.38,.36)),turn:0,bend:.11*(1-free)-.21*fire+.18*spent,tilt:shake,
      nod:.6*shake,duck:.05*down*(1-free)+.075*spent-.035*fire,
      hand:mix(mix(mix([.26,-.43,-.18],[.165,.245,-.15],reach),[.60,.17,-.10],free*(1-spent)),[.50+2*shake,-.17,.17],fire),
      free:mix(mix([-.26,-.43,-.18],[-.27,-.46+shake,-.10],reach),[-.50+2*shake,-.17,.17],fire),
      visor:t<off?rise(t,.05,.2):0,held:t>=off&&t<fade?1:0,eyes:t>=off?1-rise(t,fade+.1,.4):rise(t,.3,.45)*.8}
  },
  // Only on the podium: running out, meeting in the air, and the racket held
  // high for as long as the score is up.
  jog(t){
    const s=wave(t,2.7)
    return {low:.05,bend:.13,twist:.20*s,sway:.02*s,hand:[.27,-.24+.05*s,-.10-.26*s],aim:[.35,.62,-.55],free:[-.27,-.24-.05*s,-.10+.26*s],
      feet:[[-.13,.24*Math.max(0,s),-.12*s],[.13,.24*Math.max(0,-s),.12*s]]}
  },
  bump(t){
    // Arms thrown back and chest out until the two of them meet, then up in the air.
    const up=rise(t,.03,.2),hit=rise(t,.38,.2),land=rise(t,.72,.2)
    return {low:.10*(1-up)+.10*land*(1-rise(t,.95,.2)),bend:-.24*up*(1-hit)-.06*hit,nod:-.08*up*(1-hit),
      hand:mix(mix([.30,-.32,.02],[.40,-.16,.30],up),[.42,.40,.06],hit),aim:mix(mix([.4,.8,-.2],[.35,-.35,.85],up),[.35,.93,.05],hit),
      free:mix(mix([-.30,-.32,.02],[-.40,-.16,.30],up),[-.42,.40,.06],hit),
      feet:[[-.15,.20*up*(1-land),.22*up*(1-land)],[.15,.10*up*(1-land),.12*up*(1-land)]]}
  },
  raise(t){
    const s=wave(t,.42),pump=.5+.5*wave(t,.84)
    return {low:.025+.012*s,bend:-.06,sway:.03*s,tilt:.03*s,nod:.04*s,
      hand:[.24,.47+.05*pump,-.02],aim:[.10,.99,-.05],free:[-.42,.26+.09*pump,-.06],feet:[[-.23,0,0],[.23,0,-.03]]}
  },
  // What the other side goes through meanwhile.
  flail(t){
    const s=wave(t,3.1),u=wave(t,3.1,.25)
    return {bend:-.10,tilt:.12*s,nod:.08*u,hand:[.44,.22+.26*s,-.06],aim:[.6,.6*s,.3],free:[-.44,.22-.26*s,-.06],
      feet:[[-.24,.12+.12*u,-.10*s],[.24,.12-.12*u,.10*s]]}
  },
  splat(t){
    const drop=clamp(t/.15),hit=clamp((t-.15)/.22),twitch=t>1&&t%1.3<.16?.09:0
    return {fall:1.5*drop*drop-.16*Math.sin(Math.PI*hit),stars:t>.2,
      hand:[.34,.36,-.02],aim:[.35,.9,.05],free:[-.36,.30,-.04],feet:[[-.20,0,0],[.20,twitch,-.04]]}
  },
  // Up from the floor onto the knees, with a white flag held high.
  surrender(t){
    const up=rise(t,.3,.5),s=wave(t,1.3)
    return {lay:true,fall:1.5*(1-up),kneel:up,stars:t<.7,tilt:.04*s*up,nod:.10*s*up,flag:rise(t,.65,.3),
      hand:mix([.34,.36,-.02],[.26+.09*s,.50,-.10],up),free:mix([-.36,.30,-.04],[-.27,-.40,-.12],up),feet:[[-.18,0,0],[.18,0,0]]}
  },
  panic(t){
    const s=wave(t,3.4),u=wave(t,5.2)
    return {low:.03,bend:.10,twist:.12*s,hand:[.26,.46+.06*u,-.06],aim:[.35,.9,.1],free:[-.26,.46-.06*u,-.06],say:t%1.7<1.15?'Hot hot hot!':'',
      feet:[[-.12,.26*Math.max(0,s),-.14*s],[.12,.26*Math.max(0,-s),.14*s]]}
  },
  thanks(t){return {...moves.bow(t),say:t>.2&&t<1.9?'Thank you!':''}},
  oh(t){
    const k=rise(t,.05,.2)
    return {low:.02,nod:.10*k,duck:.03*k,hand:[.24,-.46,-.10],aim:[.2,-.95,-.3],free:[-.24,-.46,-.10],say:t>.2?'Oh.':'',feet:[[-.12,0,0],[.12,0,0]]}
  },
  // Whoever is in the room for a last stand. Never picked, only suffered.
  zapped(t){
    const stiff=rise(t,0,.09),tremble=.02*wave(t,11)*(1-rise(t,.35,.4))
    return {turn:rise(t,.25,.35),low:.03,bend:-.05,tilt:tremble,nod:2*tremble,
      hand:mix([.35,-.2,-.1],[.45,.30,-.06],stiff),aim:[.35,.93,0],free:mix([-.35,-.2,-.1],[-.45,.30,-.06],stiff),feet:[[-.20,0,0],[.20,0,0]]}
  }
}
