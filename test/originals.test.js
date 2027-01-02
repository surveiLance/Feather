import test from 'node:test'
import assert from 'node:assert/strict'
// Everything here is what somebody without the code gets.
Object.assign(globalThis,{Image:class{decode(){return Promise.resolve()}},Path2D:class{}})
let stored={}
globalThis.localStorage={getItem:key=>stored[key]??null,setItem(key,value){stored[key]=String(value)},removeItem(key){delete stored[key]}}
const {keyFrom,plain,shelf,unlocked}=await import('../public/vault.js')
const {firstSkin,friendCount,roster,skinCount,validSkin}=await import('../public/modes.js')
const {kits}=await import('../public/kits.js'),{kitOf}=await import('../public/uniforms.js')
const {dress,schools,schoolIds}=await import('../public/schools.js')
const {newCup,newPairs,checkCup,styleOf}=await import('../public/cup.js')
const {newSeason,checkSeason}=await import('../public/season.js')
const {readPreferences}=await import('../public/controls.js')
const {venues}=await import('../public/venues.js')
const {rating,statsOf}=await import('../public/stats.js')
const {MatchRoom}=await import('../match-room.js')
const real=/ateneo|la salle|\bust\b|\bup\b|\bnu\b|adamson|uaap|qcsc|celebrity/i

test('everybody gets the same seventeen, all of them drawn, and about as many women as men',()=>{
  assert.equal(unlocked,false)
  assert.equal(kits.length,skinCount)
  assert.equal(roster.length,17)
  assert.deepEqual(roster.slice(0,friendCount),[...Array(friendCount).keys()])
  assert.equal(new Set(roster.map(i=>kits[i].name.split(' · ')[0])).size,17)
  for(const kit of kits)assert.ok(kit.look?.hair&&kit.look.eyes&&!kit.face&&!real.test(kit.name),kit.name)
  const women=roster.filter(i=>kits[i].look.lash).length
  assert.ok(Math.abs(roster.length-2*women)<=1,women+' of '+roster.length)
  for(const i of roster){
    assert.ok(validSkin(i)&&kits[i].at===i)
    assert.ok(rating(i)>=80&&rating(i)<=90&&styleOf(i).tip)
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
test('tournaments and seasons only draw who is in the list, and come back after a reload',()=>{
  const saved=x=>JSON.parse(JSON.stringify(x))
  for(let n=0;n<200;n++){
    const you=roster[n%17],cup=newCup('Hard',you),pairs=newPairs('Hard',you),season=newSeason('Hard',schoolIds[n%6],you,{pairs:n%2===0,own:{matches:5,sets:1,points:11}})
    const all=[...cup.draw.slice(1),...pairs.draw.filter(Boolean).flat().slice(1),...Object.values(season.teams).flat()]
    assert.ok(all.every(i=>roster.includes(i)&&i!==you))
    assert.equal(new Set(pairs.draw.filter(Boolean).flat()).size,10)
    assert.equal(new Set(Object.values(season.teams).flat()).size,10,'nobody plays for two clubs')
    assert.deepEqual(checkCup(saved(cup)),cup)
    assert.deepEqual(checkSeason(saved(season)),season)
  }
  // One that was saved with somebody who has retired since can still be played.
  const before={...newCup('Hard',12),draw:[-1,11,14,13,16,15,18,17]}
  assert.deepEqual(checkCup(saved(before)),before)
  assert.notEqual(shelf('cup'),'cup')
})
test('whoever played as somebody who has retired gets somebody else, and keeps the rest',()=>{
  stored={'feather.prefs':JSON.stringify({skins:[11,13],cast:[13,-1,3],rackets:[2,3],name:'Ana'})}
  const p=readPreferences()
  assert.equal(p.skins[0],firstSkin)
  assert.deepEqual([p.cast,p.rackets,p.name],[[-1,-1,3],[2,3],'Ana'])
  stored={}
})
test('bots in an online room come from the list too',()=>{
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
