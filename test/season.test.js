import './open.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {checkSeason,finals,fixtures,mySlot,newSeason,opponents,over,ownRules,play,reseatSeason,rivals,setOnly,setsNow,singlesNext,stageOf,standings,stepOf,tally,tieNow} from '../public/season.js'
import {dress,guestKit,schoolIds,schools} from '../public/schools.js'
import {bare,skinCount,validSkin} from '../public/modes.js'
import {edge,rating} from '../public/stats.js'

// The drawing code expects a browser. Nothing is drawn here.
Object.assign(globalThis,{Image:class{decode(){return Promise.resolve()}},Path2D:class{}})
const {kits}=await import('../public/kits.js'),{kitOf}=await import('../public/uniforms.js')

const saved=s=>checkSeason(JSON.parse(JSON.stringify(s)))
// Plays a whole season. `win` says whether you win your matches.
function run(win,options={},level='Normal',school='admu',skin=1){
  let season=newSeason(level,school,skin,options),games=0
  const seen=[]
  while(!over(season)){
    const now=tieNow(season),foes=opponents(season)
    assert.equal(foes.length,singlesNext(season)?1:2)
    assert.ok([mySlot(season),4].includes(now.slot),'only ever your own turn')
    assert.ok(foes.every(i=>validSkin(i)&&i!==skin&&i!==season.mate))
    assert.ok([0,1,2].includes(stepOf(season)))
    if(now.stage==='round'&&now.slot===mySlot(season))seen.push(now.foe)
    assert.deepEqual(saved(season),season,'it comes back the same after a reload')
    const high=season.rules.points,score=win(games++)?[high,6]:[8,high],open=setOnly(season,score)
    const before=setsNow(season).length
    season=play(season,score)
    assert.equal(setsNow(season).length,open?before+1:0)
    assert.ok(games<60)
  }
  assert.deepEqual(saved(season),season)
  return {season,seen,games}
}
test('everybody meets everybody once',()=>{
  const season=newSeason('Easy','up',3)
  const all=[0,1,2,3,4].flatMap(r=>fixtures(season,r))
  assert.equal(new Set(all.map(t=>t.toSorted().join())).size,15)
  for(let r=0;r<5;r++)assert.equal(new Set(fixtures(season,r).flat()).size,6)
})
test('a season ends one way or another, and the table adds up',()=>{
  const ends=new Set()
  for(let n=0;n<400;n++){
    const {season,seen,games}=run(()=>Math.random()<.6,{pairs:n%2===0},'Normal',schoolIds[n%6])
    ends.add(stageOf(season))
    assert.deepEqual(new Set(seen),new Set(season.order))
    const table=standings(season)
    assert.equal(table.reduce((a,t)=>a+t.won,0),15)
    assert.ok(table.every(t=>t.won+t.lost===5))
    assert.equal(table.reduce((a,t)=>a+t.diff,0),0)
    assert.ok(games>=5&&games<=14)
    assert.ok(season.results.flat().every(([a,b])=>a+b===5),'all five matches are played')
    assert.equal(new Set([...finals(season).final.who,...finals(season).third.who]).size,4)
  }
  assert.deepEqual([...ends].sort(),['bronze','fourth','out','second','won'])
})
test('your own tournament: one match or five, one set or three, to 11 or 21',()=>{
  const ends=new Set()
  for(let n=0;n<640;n++){
    const own={matches:n%2?1:5,sets:n%4<2?1:3,points:n%8<4?11:21},{season,seen}=run(()=>Math.random()<.65,{pairs:n%16<8,own},'Normal',schoolIds[n%6])
    ends.add(stageOf(season))
    assert.equal(season.own,true)
    assert.deepEqual(season.rules,own)
    assert.equal(new Set(seen).size,5,'every school once')
    const table=standings(season)
    assert.ok(table.every(t=>t.won+t.lost===5))
    assert.equal(table.reduce((a,t)=>a+t.diff,0),0)
    // Every match of the round robin is played, and three wins are enough later.
    if(own.matches===5){
      assert.ok(season.results.flat().every(([a,b])=>a+b===5))
      assert.ok([...season.semis,...season.last2].every(s=>Math.max(...s)===3))
    }else if(own.sets===3)assert.ok(season.results.flat().every(s=>Math.max(...s)===2))
    else assert.ok(season.results.flat().every(s=>Math.max(...s)===own.points))
  }
  assert.equal(ends.size,5)
})
test('best of three stops at two sets, and picks up after a reload',()=>{
  let season=newSeason('Easy','up',3,{own:ownRules})
  assert.ok(setOnly(season,[21,9]))
  season=play(season,[21,9])
  assert.deepEqual([season.tie.length,season.results.length,setsNow(season)],[0,0,[[21,9]]])
  assert.deepEqual(saved(season),season)
  assert.ok(!setOnly(season,[21,9])&&setOnly(season,[9,21]))
  season=play(play(season,[19,21]),[22,20])
  assert.deepEqual([season.results.length,season.last.tie,season.last.sets],[1,[[2,1]],[[21,9],[19,21],[22,20]]])
  assert.deepEqual(setsNow(season),[])
})
test('a season saved before you could make your own still works',()=>{
  const {own,rules,sets,...old}=newSeason('Easy','up',3)
  assert.deepEqual(checkSeason({...old,results:[[[3,1],[3,0],[2,3]]],last:{foe:old.order[0],stage:'round',round:0,tie:[[11,2],[11,2],[2,11],[11,3]]}}).rules,{matches:5,sets:1,points:11})
})
test('winning your matches matters, and one player cannot lose it alone',()=>{
  const titles=win=>Array.from({length:300},()=>stageOf(run(win).season)).filter(s=>s==='won').length
  const always=titles(()=>true),never=titles(()=>false)
  assert.ok(always>150,'always winning: '+always)
  assert.ok(always<300)
  assert.ok(never<12,'never winning: '+never)
})
test('two all goes to you, in singles',()=>{
  let found=0
  for(let n=0;n<400&&found<20;n++){
    const pairs=n%2===0,season=play(newSeason('Hard','ust',4,{pairs}),[11,3])
    if(season.tie.length!==4||season.results.length)continue
    found++
    assert.deepEqual(tally(season.tie),[2,2])
    assert.equal(singlesNext(season),true)
    assert.equal(opponents(season).length,1)
  }
  assert.ok(found>=20)
})
test('ten different players across the five schools, with a partner too',()=>{
  for(let n=0;n<100;n++){
    const solo=newSeason('Easy','nu',2),pair=newSeason('Easy','nu',2,{pairs:true,mate:7})
    assert.equal(new Set(Object.values(solo.teams).flat()).size,10)
    assert.equal(pair.mate,7)
    const players=Object.values(pair.teams).flat()
    assert.equal(new Set(players).size,10)
    assert.ok(!players.includes(7)&&!players.includes(2))
    assert.ok(Object.values(pair.teams).every(([a,b])=>a!==b))
  }
})
test('changing your character swaps places with whoever it was',()=>{
  const season=newSeason('Easy','adu',2,{pairs:true,mate:7}),next=reseatSeason(season,2,7)
  assert.equal(next.mate,2)
  const foe=season.teams.nu[0],other=reseatSeason(season,2,foe)
  assert.equal(other.teams.nu[0],2)
  assert.deepEqual(saved(other),other)
})
test('damaged saves are thrown away',()=>{
  const good=newSeason('Easy','admu',1)
  for(const bad of [null,5,{},{...good,school:'xx'},{...good,level:'toString'},{...good,order:good.order.slice(1)},{...good,teams:{}},{...good,teams:{...good.teams,nu:[1,99]}},
    {...good,results:[[[3,3],[3,0],[3,1]]]},{...good,semis:[[3,0],[3,0]]},{...good,tie:[[11,2]]},{...good,tie:'x'},{...good,last2:[[3,0],[3,0]]},{...good,rules:{matches:2,sets:1,points:11}},{...good,rules:{}},{...good,sets:[[11,2]]}])assert.equal(checkSeason(bad),null)
  assert.ok(!('last' in checkSeason({...good,last:{foe:'admu',tie:[]}})))
})
test('uniforms: same person, school clothes, and the two sides never look alike',()=>{
  for(let skin=0;skin<skinCount;skin++)for(const {id} of schools)for(const away of [false,true]){
    const worn=dress(skin,id,away),kit=kitOf(worn)
    assert.equal(bare(worn),skin)
    assert.equal(kit.at,skin)
    assert.equal(kit.school,id)
    assert.deepEqual(edge(worn),edge(skin))
    assert.equal(rating(worn),rating(skin))
    assert.equal(dress(worn,id,away),worn)
    assert.ok(kit.shorts.length>=4)
    // Nobody keeps parts of their own clothes.
    for(const own of ['stripes','polo','swell','checks','glasses','pants'])assert.equal(kit[own],undefined)
  }
  assert.equal(kitOf(3),kits[3])
  const light=c=>[1,3,5].reduce((n,i)=>n+parseInt(c.slice(i,i+2),16),0)/3
  for(const host of schoolIds)for(const guest of schoolIds)if(host!==guest){
    const [a,b]=[kitOf(dress(1,host)),kitOf(dress(1,guest,guestKit(guest,host)))].map(k=>light(k.color))
    assert.ok(Math.abs(a-b)>40,guest+' at '+host+' '+[a,b])
  }
  assert.ok(rivals('admu','dlsu')&&rivals('up','admu')&&!rivals('up','dlsu')&&!rivals('admu','nu'))
})
