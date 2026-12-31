import test from 'node:test'
import assert from 'node:assert/strict'
// Everything here is what somebody without the code gets.
Object.assign(globalThis,{Image:class{decode(){return Promise.resolve()}},Path2D:class{}})
let stored={}
globalThis.localStorage={getItem:key=>stored[key]??null,setItem(key,value){stored[key]=String(value)},removeItem(key){delete stored[key]}}
const {keyFrom,plain,shelf,unlocked}=await import('../public/vault.js')
const {friendCount,originalSkins,roster,skinCount,validSkin}=await import('../public/modes.js')
const {kits}=await import('../public/kits.js'),{kitOf}=await import('../public/uniforms.js')
const {dress,schools,schoolIds}=await import('../public/schools.js')
const {newCup,newPairs,checkCup,styleOf}=await import('../public/cup.js')
const {newSeason,checkSeason}=await import('../public/season.js')
const {readPreferences}=await import('../public/controls.js')
const {venues}=await import('../public/venues.js')
const {rating,statsOf}=await import('../public/stats.js')
const {MatchRoom}=await import('../match-room.js')
const real=/ateneo|la salle|\bust\b|\bup\b|\bnu\b|adamson|uaap|qcsc|celebrity|russell|lance|felipe|bianca|angie|kenji|izo|cima|toner|pao|diego|camacho/i

test('without the code there are twelve originals and nobody else',()=>{
  assert.equal(unlocked,false)
  assert.deepEqual(roster,originalSkins)
  assert.equal(roster.length,12)
  assert.equal(kits.length,skinCount)
  assert.equal(new Set(roster.map(i=>kits[i].name.split(' · ')[0])).size,12)
  for(const kit of kits)assert.ok(kit.drawn&&kit.look&&kit.art&&!real.test(kit.name+' '+(kit.back||'')),kit.name)
  // A friend sent by someone who has the code still looks like an original.
  for(let i=0;i<friendCount;i++)assert.ok(validSkin(i)&&kits[i].at>=friendCount)
  for(const i of roster){
    assert.ok(rating(i)>=80&&rating(i)<=87&&styleOf(i).tip)
    assert.ok(Object.values(statsOf(i)).every(v=>v>=4&&v<=9))
  }
})
test('no real school, league or hall is named',()=>{
  for(const {name,long} of [...schools,...venues])assert.ok(!real.test(name+' '+(long||'')),name)
  assert.equal(schools.length,6)
  for(const skin of roster)for(const id of schoolIds)for(const away of [false,true]){
    const kit=kitOf(dress(skin,id,away))
    assert.ok(kit.club&&kit.look&&!kit.art&&kit.at===skin)
  }
})
test('tournaments and seasons only draw originals, and come back after a reload',()=>{
  const saved=x=>JSON.parse(JSON.stringify(x))
  for(let n=0;n<200;n++){
    const you=roster[n%12],cup=newCup('Hard',you),pairs=newPairs('Hard',you),season=newSeason('Hard',schoolIds[n%6],you,{pairs:n%2===0,own:{matches:5,sets:1,points:11}})
    const all=[...cup.draw.slice(1),...pairs.draw.filter(Boolean).flat().slice(1),...Object.values(season.teams).flat()]
    assert.ok(all.every(i=>roster.includes(i)&&i!==you))
    assert.equal(new Set(pairs.draw.filter(Boolean).flat()).size,10)
    assert.equal(new Set(Object.values(season.teams).flat()).size,10,'nobody plays for two clubs')
    assert.deepEqual(checkCup(saved(cup)),cup)
    assert.deepEqual(checkSeason(saved(season)),season)
  }
  assert.equal(checkCup({...newCup('Hard',roster[0]),draw:[-1,0,1,2,3,4,5,6]}),null,'a draw of friends stays shut')
  assert.notEqual(shelf('cup'),'cup')
})
test('someone who played as a friend starts as an original',()=>{
  stored={'feather.prefs':JSON.stringify({skins:[1,6],cast:[6,-1,3],rackets:[2,3],name:'Ana'})}
  const p=readPreferences()
  assert.ok([...p.skins,...p.cast].every(i=>i===-1||roster.includes(i)))
  assert.deepEqual([p.rackets,p.name],[[2,3],'Ana'])
  stored={}
})
test('bots in an online room are originals too',()=>{
  const room=new MatchRoom({skin:roster[3],racket:0,name:'Ana',net:true})
  for(const slot of [1,2,3])room.configure(0,{slot,choice:'Hard'})
  assert.ok(room.seats.every(s=>roster.includes(s.skin)))
})
test('the code forgives capitals and spaces, and nothing else',async()=>{
  assert.equal(plain(' Red-Apple  TREE 7 '),plain('redappletree7'))
  const salt=new Uint8Array(16),hex=async code=>Buffer.from(await keyFrom(code,salt)).toString('hex')
  const [a,b,c]=await Promise.all(['Red Apple Tree 7','red-apple-tree-7','red apple tree 8'].map(hex))
  assert.equal(a,b)
  assert.notEqual(a,c)
})
