// The tournament: three rounds, one cup. In singles eight players enter, in
// doubles five pairs, so that nobody has to be in it twice. You sit at the top
// of the draw. The other matches are played for you when yours ends.
import {levels,openSkin,roster,validSkin} from './modes.js'
import {shelf as place} from './vault.js'
import {difficulties} from './teams.js'
import {odds,rating} from './stats.js'
export const rounds=['Quarterfinal','Semifinal','Final']
export const cupTarget=11
const you=-1
const mix=(a,b,t)=>a+(b-a)*t

// Every player has a way of playing, on top of the difficulty. None of them
// changes whether a level kills weak shots: only Hard and up do.
// `taste` nudges a Pro's choice of shot. `net` and `flat` do it for the rest.
// `duo` is the same thing for doubles, where bots have settings of their own.
export const styles={
  smasher:{name:'Smasher',are:'loves to smash, but misses more',tip:'Keep your shots low.',
    tune:l=>({hunt:l.hunt*1.5+.05,hop:l.hop&&l.hop+.15,pace:l.pace*1.02,steady:l.steady*1.15}),taste:{smash:.3},
    duo:c=>({attack:c.attack*1.25,steady:c.steady*1.15,hop:c.hop&&c.hop+.1})},
  wall:{name:'Defender',are:'gets nearly everything back',tip:'Be patient and move them around.',
    tune:l=>({hunt:l.hunt*.6,steady:l.steady*.78,floor:l.floor-.05,reach:l.reach+.04}),taste:{lift:.25,clear:.25,block:.2},
    duo:c=>({attack:c.attack*.65,steady:c.steady*.78,delay:c.delay*.92})},
  net:{name:'Net player',are:'plays short and soft',tip:'Be ready to run forward.',
    tune:l=>({hunt:l.hunt*.8,net:.34}),taste:{net:.4,drop:.35,block:.25},
    duo:c=>({attack:c.attack*.85,soft:true})},
  flat:{name:'Fast hitter',are:'hits flat and fast',tip:'Tap your shot early.',
    tune:l=>({pace:l.pace*1.03,flat:2.2,steady:l.steady*1.05}),taste:{drive:.4},
    duo:c=>({drive:c.drive*1.4,steady:c.steady*1.05})},
  runner:{name:'Runner',are:'is very quick on court',tip:'Hit to the side they just left.',
    tune:l=>({run:l.run*1.08,reaction:l.reaction*.94,reach:l.reach-.03}),taste:{},
    duo:c=>({speed:c.speed*1.07,delay:c.delay*.94})},
  star:{name:'Champion',are:'is the best player here',tip:'Nothing is weak, so make them run and wait for your chance.',
    tune:l=>({hunt:l.hunt*1.1}),taste:{smash:.12,drive:.12,net:.1},
    duo:c=>({attack:c.attack*1.1})},
  all:{name:'All-rounder',are:'is good at everything',tip:'Mix up your shots.',tune:()=>({}),taste:{},duo:()=>({})}
}
// In the order of public/kits.js.
const ways=['smasher','all','wall','net','runner','smasher','star','net','flat','wall','smasher',
  'all','net','smasher','runner','smasher','star','flat','wall','wall','flat','runner','net']
export const styleOf=skin=>styles[ways[skin]]||styles.all

// The quarterfinal is a bit easier than the level you picked, the final a bit harder.
const order=Object.keys(levels)
function blend(table,keys,level,round){
  const base=table[level],at=order.indexOf(level)
  const near=table[order[round===0?at-1:round===2?at+1:at]]||base,t=round===0?.35:round===2?.28:0
  return Object.fromEntries(keys.map(k=>[k,mix(base[k],near[k],t)]))
}
export function tuneFor(level,round,skin){
  const base=levels[level],eased=blend(levels,['run','reaction','reach','pace','steady','hunt','floor','skill','hop'],level,round)
  // Easy and Normal stay about rallies, even in the final.
  if(!base.kill)Object.assign(eased,{hunt:base.hunt,hop:base.hop})
  const style=styleOf(skin)
  return {...eased,...style.tune(eased),taste:style.taste}
}
export function duoFor(level,round,skin){
  const base=difficulties[level],eased={...base,...blend(difficulties,['delay','speed','attack','drive','spread','steady','skill','hop'],level,round)}
  if(!base.punish)Object.assign(eased,{attack:base.attack,hop:base.hop})
  return {...eased,...styleOf(skin).duo(eased)}
}

export function newCup(level,skin,random=Math.random){
  const free=roster.filter(i=>i!==skin)
  const draw=[you],put=(who,at)=>{draw[at]=who;free.splice(free.indexOf(who),1)}
  // The two best are always in, and kept apart like in a real draw. The very
  // best waits in the other half, for the final. The next one could be your semifinal.
  const [first,second]=free.toSorted((a,b)=>rating(b)-rating(a)).filter(i=>rating(i)>85)
  if(first!==undefined)put(first,4+Math.floor(random()*4))
  if(second!==undefined)put(second,2+Math.floor(random()*2))
  for(let i=1;i<8;i++)draw[i]??=free.splice(Math.floor(random()*free.length),1)[0]
  return {level,draw,scores:[[],[],[]],chance:1,over:''}
}
// Five pairs. You and one other pair play
// a quarterfinal. The other three start in the semifinals, and `null` stands for
// the match they do not have to play. `help` is how good your partner is.
export function newPairs(level,skin,{mate=-1,help=level}={},random=Math.random){
  const free=roster.filter(i=>i!==skin)
  const take=who=>free.splice(free.indexOf(who),1)[0],any=()=>free.splice(Math.floor(random()*free.length),1)[0]
  const partner=free.includes(mate)?take(mate):openSkin(mate)&&mate!==skin?mate:any()
  // Again the best is kept for the final and the next one for your semifinal.
  const best=free.toSorted((a,b)=>rating(b)-rating(a)).filter(i=>rating(i)>85).slice(0,2)
  best.forEach(take)
  while(best.length<2)best.push(any())
  const [far,near,other,first]=[[best[0],any()],[best[1],any()],[any(),any()],[any(),any()]]
  const [c,d]=random()<.5?[far,other]:[other,far]
  return {level,pairs:true,help,draw:[[you,partner],first,near,null,c,null,d,null],scores:[[],[],[]],chance:1,over:''}
}
export const mateOf=cup=>cup.pairs?cup.draw[0][1]:undefined
// Who plays in a round, from the top of the draw to the bottom.
export function field(cup,round){
  if(!round)return cup.draw
  const before=field(cup,round-1)
  return Array.from({length:before.length/2},(_,i)=>{
    if(before[i*2+1]===null)return before[i*2]
    const s=cup.scores[round-1][i]
    return s?before[i*2+(s[1]>s[0])]:undefined
  })
}
export const roundOf=cup=>Math.min(2,cup.scores.filter(s=>s[0]&&s[0][0]>s[0][1]).length)
export const foeOf=cup=>field(cup,roundOf(cup))[1]
function decide(cup,round,from,random){
  const who=field(cup,round)
  for(let i=from;i<4>>round;i++){
    if(who[i*2+1]===null){cup.scores[round][i]=null;continue}
    const low=2+Math.floor(random()*8)
    cup.scores[round][i]=random()<odds(who[i*2],who[i*2+1])?[cupTarget,low]:[low,cupTarget]
  }
}
// Write down your score. Losing once is forgiven.
export function record(cup,[us,them],random=Math.random){
  const next=structuredClone(cup),round=roundOf(next)
  next.last={foe:foeOf(next),score:[us,them]}
  if(us<them&&next.chance){next.chance--;return next}
  next.scores[round][0]=[us,them]
  decide(next,round,1,random)
  if(us<them){
    next.over='out'
    for(let r=round+1;r<3;r++)decide(next,r,0,random)
  }else if(round===2)next.over='won'
  return next
}
// Picking a player who is already in the draw swaps the two of you.
export function reseat(cup,from,to){
  if(!cup.draw.flat().includes(to))return cup
  const next=structuredClone(cup),swap=who=>Array.isArray(who)?who.map(swap):who===to?from:who
  next.draw=next.draw.map(swap)
  if(next.last)next.last.foe=swap(next.last.foe)
  return next
}

const point=n=>Number.isInteger(n)&&n>=0&&n<=15
const score=s=>Array.isArray(s)&&s.length===2&&s.every(point)&&s[0]!==s[1]
export function checkCup(saved){
  if(!saved||!Object.hasOwn(levels,saved.level))return null
  const {level,draw,scores,over,last}=saved,pairs=saved.pairs===true
  if(!Array.isArray(draw)||draw.length!==8)return null
  const pair=who=>Array.isArray(who)&&who.length===2,rests=i=>pairs&&i>1&&i%2===1
  if(pairs&&(!draw.every((who,i)=>rests(i)?who===null:pair(who))||!Object.hasOwn(levels,saved.help)))return null
  const everyone=pairs?draw.filter(Boolean).flat():draw
  if(everyone[0]!==you||!everyone.slice(1).every(validSkin)||new Set(everyone).size!==everyone.length)return null
  if(!Array.isArray(scores)||scores.length!==3||!scores.every((r,i)=>Array.isArray(r)&&(r.length===0||r.length===4>>i)&&r.every((s,k)=>!i&&rests(k*2+1)?s===null:score(s))))return null
  if(scores.some((r,i)=>r.length&&i&&!scores[i-1].length)||!['','out','won'].includes(over))return null
  if(over===''&&(scores[2].length||scores.some(r=>r.length&&r[0][0]<r[0][1])))return null
  const known=pairs?pair(last?.foe)&&last.foe.every(validSkin):validSkin(last?.foe)
  return {level,draw,scores,over,chance:saved.chance===1?1:0,...(pairs?{pairs,help:saved.help}:{}),...(known&&score(last.score)?{last:{foe:last.foe,score:last.score}}:{})}
}
const read=key=>{try{return JSON.parse(localStorage.getItem('feather.'+key))}catch{return null}}
const write=(key,value)=>{try{localStorage.setItem('feather.'+key,JSON.stringify(value))}catch{}}
export const readCup=()=>checkCup(read(place('cup')))
export const saveCup=cup=>write(place('cup'),cup)
// Cups you have won, by level. Doubles has its own.
const shelf=pairs=>pairs?'pairCups':'cups'
export function readWins(pairs){
  const saved=read(shelf(pairs))
  return Object.fromEntries(order.map(l=>[l,Number.isInteger(saved?.[l])&&saved[l]>0?saved[l]:0]))
}
export function addWin(level,pairs){
  const wins=readWins(pairs)
  wins[level]++
  write(shelf(pairs),wins)
}
export const harder=level=>order[order.indexOf(level)+1]
