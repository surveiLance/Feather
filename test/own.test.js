import test from 'node:test'
import assert from 'node:assert/strict'
Object.assign(globalThis,{Path2D:class{},Image:class{decode(){return Promise.resolve()}}})
let stored={}
globalThis.localStorage={getItem:key=>stored[key]??null,setItem(key,value){if(stored.full)throw Error('full');stored[key]=String(value)},removeItem(key){delete stored[key]}}
const own=await import('../public/own.js'),{choices,fair,isOwn,keep,lower,points,raise,read,remove,saved,spare,spend,surprise,tidyName,ways,write}=own
const parts=await import('../public/parts.js')
const {kitAt,kits}=await import('../public/kits.js'),{kitOf}=await import('../public/uniforms.js')
const {patterns}=await import('../public/originals.js')
const {bare,originalSkins,roster,validSkin}=await import('../public/modes.js')
const {edge,level0,rating,statsOf}=await import('../public/stats.js')
const {dress,schoolIds}=await import('../public/schools.js')
const {checkCup,newPairs,mateOf}=await import('../public/cup.js')
const {checkSeason,newSeason}=await import('../public/season.js')
const {readPreferences}=await import('../public/controls.js')
const {MatchRoom}=await import('../match-room.js')
let seed=5
const random=()=>(seed=seed*16807%2147483647)/2147483647
const somebody=name=>write(surprise(name||'Ana',random))

test('a player comes back from their text exactly as they were made',()=>{
  for(let n=0;n<300;n++){
    const p=surprise('Zoë '+n%90,random),code=write(p)
    assert.deepEqual(read(code),p)
    assert.ok(code.length<=38&&validSkin(code)&&fair(p.stats))
    const kit=kitAt(code)
    assert.ok(kit.look.hair&&patterns[kit.art.kind]&&kit.skin.length===4&&kit.name===p.name)
    assert.equal(rating(code),83)
  }
})
test('every choice in the menu exists, and no list can outgrow its letter',()=>{
  const lists={skin:parts.skins,face:parts.shapes,hair:parts.hairs,hairColor:parts.hairColors,eyes:parts.eyeColors,lids:parts.lids,brows:parts.brows,mouth:parts.mouths,lips:parts.lips,glasses:parts.glasses,beard:parts.beards,build:parts.builds,pattern:parts.prints,shirt:parts.cloth,first:parts.cloth,second:parts.cloth,shorts:parts.cloth}
  for(const [key,list] of Object.entries(lists))assert.equal(list.length,choices[key],key)
  assert.equal(2**parts.extras.length,choices.extras)
  assert.ok(Object.values(choices).every(n=>n<=36))
  for(const [names,list] of [[parts.clothNames,parts.cloth],[parts.hairNames,parts.hairColors],[parts.eyeNames,parts.eyeColors]])assert.equal(names.length,list.length)
  for(let hair=0;hair<choices.hair;hair++)assert.ok(kitAt(write({...surprise('A',random),hair})).look.hair)
})
test('junk from another device is never a player',()=>{
  const good=somebody('Ana'),head=good.slice(0,good.indexOf(':'))
  assert.ok(isOwn(good))
  const bad=['','~',good.slice(1),good+'x'.repeat(30),head+':',head+':<b>x',head+': Ana',head+':'+'a'.repeat(11),head+':A\u202eb','~'+'z'.repeat(25)+':Ana',
    head.slice(0,-5)+'99999:Ana',head.slice(0,-5)+'77777:Ana',head.slice(0,-5)+'93956:Ana',head.slice(0,-1)+':Ana',null,undefined,{},[good],NaN,1e9,-1]
  for(const code of bad)assert.ok(!read(code)&&!validSkin(code),String(code))
  assert.equal(kitAt('~nonsense').at,originalSkins[0],'drawn as somebody who exists')
  assert.deepEqual(edge('~nonsense'),level0)
  assert.equal(tidyName('  <i>Ana   Maria\u202e Lopez'),'iAna Maria')
})
test('nobody can make a player who is simply better',()=>{
  for(const [name,stats] of ways)assert.ok(fair(stats),name)
  for(let n=0;n<4000;n++){
    let stats=[...ways[n%ways.length][1]];const recent=[]
    for(let k=0;k<12;k++){
      const i=Math.floor(random()*5),was=stats
      stats=random()<.7?raise(stats,i,recent):lower(stats,i)
      recent.push(i)
      assert.ok(stats.every(v=>v>=4&&v<=9)&&spare(stats)>=0)
      if(stats[i]>was[i]&&spare(was)===0)assert.equal(was.filter((v,j)=>stats[j]<v).length,1,'one other pays for it')
    }
    assert.ok(fair(spend(stats)))
  }
  // What you just raised is the last to go down again.
  let stats=[7,7,6,6,6];const recent=[]
  for(const i of [0,0,1,1,1,1]){stats=raise(stats,i,recent);recent.push(i)}
  assert.deepEqual(stats.slice(0,2),[9,9])
  assert.equal(stats.reduce((a,b)=>a+b),points)
})
test('they stay on this device, six at most, and a browser that keeps nothing still works',()=>{
  const made=Array.from({length:8},(_,i)=>somebody('P'+i))
  for(const code of made)keep(code)
  assert.equal(saved().length,6)
  const changed=somebody('New')
  keep(changed,made[2])
  assert.equal(saved()[2],changed)
  remove(made[0])
  assert.equal(saved()[0],made[1])
  stored['feather.players']='["~bad",3,null]'
  assert.deepEqual(saved(),[])
  stored.full=true
  assert.equal(keep(changed),false)
  assert.deepEqual(saved(),[changed])
  delete stored.full
  remove(changed)
  stored={'feather.prefs':JSON.stringify({skins:[changed,12],cast:[changed,-1,'~bad']})}
  assert.deepEqual(readPreferences().skins,[changed,12])
  assert.deepEqual(readPreferences().cast,[12,-1,-1],'a broken one is left out')
  stored={}
})
test('they wear a uniform, and play tournaments with you',()=>{
  const code=somebody('Ana'),again=x=>JSON.parse(JSON.stringify(x))
  for(const id of schoolIds){
    const worn=dress(code,id,true),kit=kitOf(worn)
    assert.equal(bare(worn),code)
    assert.ok(kit.school&&kit.look&&kit.back==='ANA'&&kit.at===code)
    assert.deepEqual(statsOf(worn),statsOf(code))
    assert.equal(kitOf(dress(roster[0],id)).at,roster[0])
    assert.equal(dress(worn,id,true),worn)
  }
  for(let n=0;n<30;n++){
    const pairs=newPairs('Hard',roster[n%12],{mate:code}),season=newSeason('Hard',schoolIds[n%6],roster[n%12],{pairs:true,mate:code})
    assert.equal(mateOf(pairs),code);assert.equal(season.mate,code)
    assert.deepEqual(checkCup(again(pairs)),pairs);assert.deepEqual(checkSeason(again(season)),season)
  }
})
test('a friend online sees them, with the skills they have',()=>{
  const mine=somebody('Ana'),theirs=somebody('Ben')
  const room=new MatchRoom({skin:mine,racket:0,name:'Ana',net:true,stats:true})
  room.add(1,theirs,'opponent',1,'Ben')
  assert.deepEqual(room.seats.filter(Boolean).map(s=>s.skin),[mine,theirs])
  room.look(1,{skin:theirs.slice(0,-3)+'<>!'})
  assert.equal(room.seats[1].skin,theirs,'junk changes nothing')
  room.configure(0,{slot:2,choice:'Hard'})
  assert.ok(originalSkins.includes(room.seats[2].skin))
  room.ready(0);room.ready(1)
  assert.ok(room.match)
  assert.equal(room.match.games[1].edge.power,edge(theirs).power)
})
test('bots in a room never play as somebody who is already there',()=>{
  for(let skin=0;skin<23;skin++){
    const room=new MatchRoom({skin,racket:0,name:'Ana',net:true,coop:true})
    room.add(1,originalSkins[1],'partner',1,'Ben')
    for(const next of [...originalSkins,somebody('Ben')]){
      room.look(1,{skin:next})
      const seen=room.seats.map(s=>kitAt(s.skin).at),bots=room.seats.filter(s=>s.bot).map(s=>kitAt(s.skin).at)
      assert.equal(bots.length,2)
      for(const b of bots)assert.equal(seen.filter(k=>k===b).length,1,skin+' '+next)
    }
  }
})
test('nobody faces themselves after an update, unless they asked for it',()=>{
  const saved=(prefs)=>{stored={'feather.prefs':JSON.stringify(prefs)};const got=readPreferences();stored={};return got.cast}
  assert.deepEqual(saved({skins:[12,12],cast:[12,14,-1]}),[-1,14,-1])
  assert.deepEqual(saved({skins:[12,12],cast:[12,14,-1],photos:false}),[12,14,-1])
})
test('there are as many women as men to start with',()=>{
  const women=roster.filter(i=>kits[i].look.lash)
  assert.deepEqual([women.length,roster.length-women.length],[6,6])
})
