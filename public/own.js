// Players people make themselves. One is a short piece of text that says how they
// look, what they are good at and their name, such as "~2a0...:Lance". It goes
// wherever a character's number goes, so friends online see them as well.
export const points=32,lowest=4,highest=9
const even=[7,7,6,6,6]
// What you can choose, in the order it is written down. A menu only ever grows
// at the end, or players that were saved before would change.
export const choices={
  skin:10,face:5,hair:23,hairColor:12,eyes:6,lids:3,brows:3,mouth:6,lips:5,glasses:6,beard:4,extras:16,
  build:4,pattern:13,shirt:16,first:16,second:16,shorts:16
}
const fields=Object.keys(choices)
export const nameSize=10
const naming=/^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,9}$/u
export const tidyName=name=>typeof name!=='string'?'':Array.from(name.replace(/[^\p{L}\p{N} .'-]/gu,'').replace(/\s+/g,' ').replace(/^[^\p{L}\p{N}]+/u,'')).slice(0,nameSize).join('').trim()
// Every player you make has the same number of points. More of one is less of
// another, so nobody can make one that is simply better.
export const fair=stats=>Array.isArray(stats)&&stats.length===5&&stats.every(n=>Number.isInteger(n)&&n>=lowest&&n<=highest)&&stats.reduce((a,b)=>a+b)===points
export const write=p=>'~'+fields.map(k=>p[k].toString(36)).join('')+String(p.number).padStart(2,'0')+(fair(p.stats)?p.stats:even).join('')+':'+(tidyName(p.name)||'Me')
const length=1+fields.length+2+5
const known=new Map()
// Codes come from other people's devices too, so nothing in one is trusted.
export function read(code){
  if(typeof code!=='string'||code.length>length+1+2*nameSize)return null
  if(known.has(code))return known.get(code)
  const p={},name=code.slice(length+1),digits=code.slice(1,length)
  if(code[0]!=='~'||code[length]!==':'||!/^[0-9a-z]+$/.test(digits)||!naming.test(name)||tidyName(name)!==name)return null
  for(const [i,k] of fields.entries()){
    p[k]=parseInt(digits[i],36)
    if(!(p[k]<choices[k]))return null
  }
  const rest=digits.slice(fields.length)
  if(!/^\d{7}$/.test(rest))return null
  p.number=Number(rest.slice(0,2));p.stats=[...rest.slice(2)].map(Number);p.name=name
  if(!fair(p.stats))return null
  if(known.size>200)known.clear()
  known.set(code,p)
  return p
}
export const isOwn=code=>!!read(code)

// Raising one skill: a spare point first, and otherwise it comes off the one you
// touched longest ago, so what you just picked stays picked.
export function raise(stats,i,recent=[]){
  if(stats[i]>=highest)return stats
  const next=[...stats]
  next[i]++
  if(next.reduce((a,b)=>a+b)<=points)return next
  const age=k=>recent.lastIndexOf(k)
  const from=[0,1,2,3,4].filter(k=>k!==i&&stats[k]>lowest).sort((a,b)=>age(a)-age(b)||stats[b]-stats[a])[0]
  if(from===undefined)return stats
  next[from]--
  return next
}
export const lower=(stats,i)=>stats[i]<=lowest?stats:stats.map((n,k)=>k===i?n-1:n)
export const spare=stats=>points-stats.reduce((a,b)=>a+b)
// Points nobody spent go to the weakest skills.
export function spend(stats){
  const next=[...stats]
  while(spare(next)>0)next[next.indexOf(Math.min(...next))]++
  return next
}
export const ways=[
  ['All-round',[7,7,6,6,6]],['Smasher',[9,7,5,5,6]],['Runner',[5,9,6,5,7]],['Wall',[5,6,9,5,7]],['Net artist',[5,7,6,9,5]],['Tireless',[6,6,6,5,9]]
]
export function surprise(name,random=Math.random){
  const any=n=>Math.floor(random()*n),p=Object.fromEntries(fields.map(k=>[k,any(choices[k])]))
  // Mostly plain faces: glasses, beards and wild hair colours now and then.
  p.hairColor=random()<.75?any(6):p.hairColor
  p.glasses=random()<.7?0:1+any(5)
  p.beard=p.hair<15&&random()<.35?1+any(3):0
  p.lips=p.hair<15?0:1+any(4)
  p.extras=(random()<.15?1:0)+(random()<.3?2:0)+(p.hair<15?0:4)+(random()<.2?8:0)
  p.mouth=any(4)
  while(p.first===p.shirt)p.first=any(16)
  while(p.second===p.shirt||p.second===p.first)p.second=any(16)
  return {...p,number:1+any(99),stats:[...ways[any(ways.length)][1]],name:tidyName(name)||'Me'}
}

// Yours, on this device only.
const place='feather.players'
export const most=6
let held=null
export function saved(){
  if(held)return held
  try{
    const list=JSON.parse(localStorage.getItem(place))
    return Array.isArray(list)?[...new Set(list.filter(isOwn))].slice(0,most):[]
  }catch{return []}
}
const watching=new Set()
export const onPlayers=look=>{watching.add(look)}
// `from` is the one being changed, if it is not a new one. False when the
// browser would not keep it.
export function keep(code,from){
  const list=saved(),at=list.indexOf(from)
  if(at<0)list.push(code)
  else list[at]=code
  return store(list)
}
export const remove=code=>store(saved().filter(c=>c!==code))
function store(list){
  const next=[...new Set(list)]
  held=null
  try{localStorage.setItem(place,JSON.stringify(next))}catch{held=next}
  for(const look of watching)look()
  return !held
}
