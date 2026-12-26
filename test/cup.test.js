import test from 'node:test'
import assert from 'node:assert/strict'
import {checkCup,cupTarget,field,foeOf,newCup,record,reseat,roundOf,styleOf,tuneFor} from '../public/cup.js'
import {levels,skinCount} from '../public/modes.js'
import {Practice} from '../public/practice.js'
import {names} from '../public/scoreboard.js'

test('three wins take the cup, against three different people',()=>{
  for(let n=0;n<200;n++){
    let cup=newCup('Normal',4)
    assert.equal(new Set(cup.draw).size,8)
    assert.ok(!cup.draw.includes(4))
    const met=[]
    for(const round of [0,1,2]){
      assert.equal(roundOf(cup),round)
      met.push(foeOf(cup))
      assert.ok(foeOf(cup)>=0)
      cup=record(cup,[11,7])
      // Whatever you leave with comes back the same after a reload.
      assert.deepEqual(checkCup(JSON.parse(JSON.stringify(cup))),cup)
    }
    assert.equal(cup.over,'won')
    assert.equal(new Set(met).size,3)
  }
})
test('one loss is forgiven, the second one ends it with a full draw',()=>{
  let cup=record(newCup('Hard',1),[11,3])
  const foe=foeOf(cup)
  cup=record(cup,[5,11])
  assert.equal(cup.over,'')
  assert.equal(cup.chance,0)
  assert.equal(foeOf(cup),foe)
  assert.equal(roundOf(cup),1)
  cup=record(cup,[13,15])
  assert.equal(cup.over,'out')
  assert.ok(!field(cup,2).includes(-1))
  assert.ok(field(cup,2).every(who=>who>=0))
  assert.deepEqual(checkCup(JSON.parse(JSON.stringify(cup))),cup)
})
test('changing to a player in the draw swaps the two of you',()=>{
  const cup=newCup('Easy',0),taken=cup.draw[3],next=reseat(cup,0,taken)
  assert.equal(next.draw[3],0)
  assert.equal(new Set(next.draw).size,8)
})
test('a broken saved tournament is ignored',()=>{
  const cup=newCup('Easy',0)
  for(const bad of [null,{},[],{...cup,level:'Mega'},{...cup,draw:[-1,1]},{...cup,draw:[-1,1,1,2,3,4,5,6]},{...cup,scores:[[],[[11,2],[11,3]],[]]},
    {...cup,scores:[[[11,99],[11,2],[11,2],[11,2]],[],[]]},{...cup,over:'yes'}])assert.equal(checkCup(bad),null)
})
test('rounds get harder, and only Hard and Pro cups ever kill weak shots',()=>{
  const plain=1
  for(const level of Object.keys(levels)){
    const [a,b,c]=[0,1,2].map(r=>tuneFor(level,r,plain))
    assert.ok(a.run<=b.run&&b.run<=c.run&&a.steady>=b.steady&&b.steady>=c.steady)
    for(let skin=0;skin<skinCount;skin++)for(const r of [0,1,2]){
      const g=new Practice(false,()=>{},{mode:'match',level,tune:tuneFor(level,r,skin),target:cupTarget})
      assert.equal(!!g.level.kill,!!levels[level].kill)
      assert.ok(Object.values(g.level).every(v=>typeof v!=='number'||Number.isFinite(v)))
      if(!levels[level].kill)assert.ok(g.level.hunt<.25&&!g.level.hop)
    }
  }
  for(let skin=0;skin<skinCount;skin++)assert.ok(styleOf(skin).tip)
})
test('a tournament match ends at 11 and names the opponent',()=>{
  const g=new Practice(false,()=>{},{mode:'match',level:'Easy',target:cupTarget})
  g.names={bot:'Kenji'}
  assert.deepEqual(names(g),['You','Kenji'])
  g.score=[9,4]
  g.award(0,'')
  assert.notEqual(g.phase,'over')
  g.award(0,'')
  assert.equal(g.phase,'over')
})
