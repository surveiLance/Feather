// A UAAP season. Six schools play each other once, the top four go to the Final
// Four, and the losing semifinalists play for third. Two schools meet in a tie:
// singles, singles, doubles, doubles, and one more singles if it is 2 – 2. You
// play one match in every tie and the decider. Your teammates play the rest.
import {levels,skinCount,validSkin} from './modes.js'
import {rating} from './stats.js'
import {schoolIds,schoolOf} from './schools.js'

export const slots=['Singles 1','Singles 2','Doubles 1','Doubles 2','Singles 3']
export const matchTarget=11
const decider=4,need=3,roundCount=5
// The two matchups everybody comes to watch.
export const rivals=(a,b)=>a!==b&&[a,b].includes('admu')&&[a,b].some(s=>s==='dlsu'||s==='up')

export function newSeason(level,school,skin,{pairs=false,mate=-1}={},random=Math.random){
  const foes=schoolIds.filter(id=>id!==school),order=[]
  const free=Array.from({length:skinCount},(_,i)=>i).filter(i=>i!==skin)
  const any=()=>free.splice(Math.floor(random()*free.length),1)[0]
  const partner=pairs?free.includes(mate)?free.splice(free.indexOf(mate),1)[0]:any():undefined
  while(foes.length)order.push(foes.splice(Math.floor(random()*foes.length),1)[0])
  // The better schools get the better players, more or less.
  const strong=order.toSorted((a,b)=>schoolOf(b).power-schoolOf(a).power)
  const best=free.map(i=>[i,rating(i)+random()*5]).sort((a,b)=>b[1]-a[1]).map(x=>x[0])
  const teams=Object.fromEntries(strong.map((id,i)=>[id,[best[i],best[i+roundCount]]]))
  // With a partner on your side there is one player too few, so two schools
  // you meet far apart share one.
  for(const id of order)if(teams[id][1]===undefined){
    const far=order.indexOf(id)<2?order[4]:order[0]
    teams[id][1]=teams[far][0]
  }
  return advance({level,school,pairs,...(pairs?{mate:partner}:{}),order,teams,results:[],semis:null,last2:null,tie:[]},random)
}

// Who plays who in a round. Your own tie comes first.
export function fixtures(season,round){
  const {order,school}=season,at=n=>order[(round+n+roundCount)%roundCount]
  return [[school,at(0)],[at(1),at(-1)],[at(2),at(-2)]]
}
const blank=id=>({id,won:0,lost:0,diff:0})
// Wins first, then matches won and lost, then who beat whom.
export function standings(season){
  const table=Object.fromEntries(schoolIds.map(id=>[id,blank(id)])),beat=new Set()
  season.results.forEach((round,r)=>fixtures(season,r).forEach(([a,b],i)=>{
    const [x,y]=round[i]
    table[a].diff+=x-y;table[b].diff+=y-x
    table[x>y?a:b].won++;table[x>y?b:a].lost++
    beat.add(x>y?a+b:b+a)
  }))
  return Object.values(table).sort((a,b)=>b.won-a.won||b.diff-a.diff||beat.has(b.id+a.id)-beat.has(a.id+b.id)||schoolOf(b.id).power-schoolOf(a.id).power)
}
export const seeds=season=>standings(season).slice(0,4).map(t=>t.id)
// The last four: two semifinals, then the match for third and the final.
export function finals(season){
  if(season.results.length<roundCount)return null
  const [a,b,c,d]=seeds(season),pairs=[[a,d],[b,c]],{semis,last2}=season
  const won=semis?.map(([x,y],i)=>pairs[i][x>y?0:1]),lost=semis?.map(([x,y],i)=>pairs[i][x>y?1:0])
  return {semis:pairs.map((who,i)=>({who,score:semis?.[i]})),third:{who:lost||[],score:last2?.[0]},final:{who:won||[],score:last2?.[1]}}
}
// Where you are: 'round', 'semi', 'third' or 'final' while there is a tie to
// play, and otherwise how it ended.
export function stageOf(season){
  const {school}=season,f=finals(season)
  if(!f)return 'round'
  if(!season.semis)return seeds(season).includes(school)?'semi':'out'
  const inFinal=f.final.who.includes(school),mine=inFinal?f.final:f.third
  if(!mine.who.includes(school))return 'out'
  if(!season.last2)return inFinal?'final':'third'
  const won=(mine.score[0]>mine.score[1])===(mine.who[0]===school)
  return inFinal?won?'won':'second':won?'bronze':'fourth'
}
export const over=season=>!['round','semi','third','final'].includes(stageOf(season))
export const champion=season=>{const f=finals(season)?.final;return f?.score&&f.who[f.score[0]>f.score[1]?0:1]}
// Your tie right now, as [home, visitors].
function pairing(season){
  const stage=stageOf(season),round=season.results.length
  if(stage==='round')return round%2?[season.order[round],season.school]:[season.school,season.order[round]]
  const f=finals(season)
  const who=stage==='semi'?f.semis.find(t=>t.who.includes(season.school)).who:f[stage==='final'?'final':'third'].who
  const rank=seeds(season)
  return who.toSorted((a,b)=>rank.indexOf(a)-rank.indexOf(b))
}
export function tieNow(season){
  if(over(season))return null
  const [home,guest]=pairing(season),foe=home===season.school?guest:home
  return {foe,home,guest,atHome:home===season.school,rivalry:rivals(home,guest),stage:stageOf(season),round:season.results.length,slot:season.tie.length}
}
export const tally=tie=>tie.reduce((n,[a,b])=>(n[a>b?0:1]++,n),[0,0])
export const mySlot=season=>season.pairs?2:0
const mine=(season,slot)=>slot===mySlot(season)||slot===decider
export const singlesNext=season=>!season.pairs||season.tie.length===decider
// Who is across the net: their best player first, somebody else in the decider.
export function opponents(season){
  const now=tieNow(season)
  if(!now)return []
  const [a,b]=season.teams[now.foe]
  return singlesNext(season)?[season.tie.length===decider&&!season.pairs?b:a]:[a,b]
}
// 0 is a little easier than the level you picked, 2 a little harder.
export function stepOf(season){
  const {stage,foe}=tieNow(season)
  return stage==='final'?2:stage==='round'&&schoolOf(foe).power<3.5?0:1
}

const better=(a,b,k)=>1/(1+Math.exp((schoolOf(b).power-schoolOf(a).power)*k))
const scoreFor=(won,random)=>{const low=2+Math.floor(random()*8);return won?[matchTarget,low]:[low,matchTarget]}
// A tie without you, straight to the result.
function quick(a,b,random){
  const n=[0,0]
  while(Math.max(...n)<need)n[random()<better(a,b,.32)?0:1]++
  return n
}
// Teammates play until it is your turn or the tie is decided.
function advance(season,random){
  for(;;){
    const now=tieNow(season)
    if(!now)return season
    const n=tally(season.tie),slot=season.tie.length
    if(Math.max(...n)===need){settle(season,now,n,random);continue}
    if(mine(season,slot))return season
    // Winning yours gives the rest of the team a lift.
    const lift=season.tie[mySlot(season)],up=lift?lift[0]>lift[1]?.05:-.05:0
    season.tie.push(scoreFor(random()<better(season.school,now.foe,.32)+up,random))
  }
}
// The tie is over: write it down, and play everybody else's.
function settle(season,{foe,stage,round},[us,them],random){
  season.last={foe,stage,round,tie:season.tie}
  season.tie=[]
  const turn=(who,score)=>who[0]===season.school?score:score.toReversed()
  const f=finals(season)
  if(stage==='round'){
    season.results.push(fixtures(season,round).map(([a,b],i)=>i?quick(a,b,random):[us,them]))
    // Not in the top four: the rest of the season goes on without you.
    if(season.results.length===roundCount&&stageOf(season)==='out'){
      season.semis=finals(season).semis.map(t=>quick(...t.who,random))
      const rest=finals(season)
      season.last2=[rest.third,rest.final].map(t=>quick(...t.who,random))
    }
  }else if(stage==='semi')season.semis=f.semis.map(({who})=>who.includes(season.school)?turn(who,[us,them]):quick(...who,random))
  else season.last2=[f.third,f.final].map(({who})=>who.includes(season.school)?turn(who,[us,them]):quick(...who,random))
}
// Your match is over. `random` plays the rest.
export function play(season,score,random=Math.random){
  const next=structuredClone(season)
  next.tie.push([...score])
  return advance(next,random)
}
// Picking a character who is already playing swaps the two of you.
export function reseatSeason(season,from,to){
  const next=structuredClone(season),swap=who=>who===to?from:who
  for(const id in next.teams)next.teams[id]=next.teams[id].map(swap)
  if(next.pairs)next.mate=swap(next.mate)
  return next
}

// ---- Saving ----
const whole=(n,top)=>Number.isInteger(n)&&n>=0&&n<=top
const point=s=>Array.isArray(s)&&s.length===2&&s.every(n=>whole(n,15))&&s[0]!==s[1]
const result=s=>Array.isArray(s)&&s.length===2&&s.every(n=>whole(n,need))&&s.filter(n=>n===need).length===1
const list=(a,n,ok)=>Array.isArray(a)&&a.length===n&&a.every(ok)
const tieOk=t=>Array.isArray(t)&&t.length<=5&&t.every(point)
export function checkSeason(saved){
  if(!saved||typeof saved!=='object'||!Object.hasOwn(levels,saved.level)||!schoolIds.includes(saved.school))return null
  const {level,school,order,teams,results,semis,last2,tie,last,mate}=saved,pairs=saved.pairs===true
  if(pairs&&!validSkin(mate))return null
  if(!list(order,roundCount,id=>schoolIds.includes(id)&&id!==school)||new Set(order).size!==roundCount)return null
  if(!teams||!order.every(id=>list(teams[id],2,validSkin)&&teams[id][0]!==teams[id][1]))return null
  if(!Array.isArray(results)||results.length>roundCount||!results.every(r=>list(r,3,result)))return null
  if(semis!==null&&(results.length<roundCount||!list(semis,2,result))||last2!==null&&(!semis||!list(last2,2,result)))return null
  if(!tieOk(tie)||Math.max(...tally(tie))>=need)return null
  const season={level,school,pairs,...(pairs?{mate}:{}),order:[...order],teams:Object.fromEntries(order.map(id=>[id,[...teams[id]]])),results,semis,last2,tie}
  // It has to be your turn, unless it is all over.
  if(over(season)?tie.length||!last2:!mine(season,tie.length))return null
  const known=last&&order.includes(last.foe)&&['round','semi','third','final'].includes(last.stage)&&whole(last.round,roundCount)&&tieOk(last.tie)&&Math.max(...tally(last.tie))===need
  return {...season,...(known?{last:{foe:last.foe,stage:last.stage,round:last.round,tie:last.tie}}:{})}
}
const read=key=>{try{return JSON.parse(localStorage.getItem('feather.'+key))}catch{return null}}
const write=(key,value)=>{try{localStorage.setItem('feather.'+key,JSON.stringify(value))}catch{}}
export const readSeason=()=>checkSeason(read('uaap'))
export const saveSeason=season=>write('uaap',season)
// Titles you have won, by school.
export function readTitles(){
  const saved=read('uaapTitles')
  return Object.fromEntries(schoolIds.map(id=>[id,Number.isInteger(saved?.[id])&&saved[id]>0?saved[id]:0]))
}
export function addTitle(id){
  const titles=readTitles()
  titles[id]++
  write('uaapTitles',titles)
}
