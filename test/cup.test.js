import './open.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {checkCup,cupTarget,duoFor,field,foeOf,mateOf,newCup,newPairs,record,reseat,roundOf,styleOf,tuneFor} from '../public/cup.js'
import {levels,roster,skinCount} from '../public/modes.js'
import {Practice} from '../public/practice.js'
import {names} from '../public/scoreboard.js'
import {SoloDoubles} from '../public/doubles.js'
import {TeamMatch,difficulties} from '../public/teams.js'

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
test('a doubles cup is five pairs of ten different people, and three wins take it',()=>{
  for(let n=0;n<200;n++){
    const wanted=n%3?roster[n%roster.length]:-1
    let cup=newPairs('Normal',4,{mate:wanted,help:'Hard'})
    const people=cup.draw.filter(Boolean).flat()
    assert.equal(new Set(people).size,10)
    assert.ok(!people.includes(4))
    if(wanted>=0&&wanted!==4)assert.equal(mateOf(cup),wanted)
    // The three pairs without a quarterfinal are in the semifinals from the start.
    assert.deepEqual(field(cup,1).map(Boolean),[false,true,true,true])
    const met=[]
    for(const round of [0,1,2]){
      assert.equal(roundOf(cup),round)
      met.push(...foeOf(cup))
      cup=record(cup,[11,7])
      assert.deepEqual(checkCup(JSON.parse(JSON.stringify(cup))),cup)
    }
    assert.equal(cup.over,'won')
    assert.equal(new Set(met).size,6)
  }
})
test('a doubles cup forgives one loss, and plays itself to the end after the second',()=>{
  let cup=newPairs('Easy',1,{})
  const foe=foeOf(cup)
  cup=record(cup,[4,11])
  assert.equal(cup.over,'')
  assert.deepEqual(foeOf(cup),foe)
  assert.deepEqual(cup.last.foe,foe)
  cup=record(cup,[9,11])
  assert.equal(cup.over,'out')
  assert.ok(field(cup,2).every(pair=>pair.length===2&&pair.every(who=>who>=0)))
  assert.deepEqual(checkCup(JSON.parse(JSON.stringify(cup))),cup)
})
test('in a doubles cup you can become your partner or an opponent, and they become you',()=>{
  const cup=newPairs('Easy',0,{mate:3}),a=reseat(cup,0,3)
  assert.equal(mateOf(a),0)
  const foe=foeOf(cup)[0],b=reseat(record(cup,[2,11]),0,foe)
  assert.equal(foeOf(b)[0],0)
  assert.equal(b.last.foe[0],0)
  assert.equal(new Set(b.draw.filter(Boolean).flat()).size,10)
})
test('a broken doubles cup is ignored',()=>{
  const cup=newPairs('Easy',0,{}),draw=cup.draw
  for(const bad of [{...cup,help:'Mega'},{...cup,pairs:false},{...cup,draw:draw.map(p=>p||[1,2])},{...cup,draw:[[0,1],...draw.slice(1)]},
    {...cup,draw:[draw[0],draw[2],...draw.slice(2)]},{...cup,scores:[[[11,2],[11,3],null,null],[],[]]}])assert.equal(checkCup(bad),null)
  assert.ok(checkCup({...cup,scores:[[[11,2],null,null,null],[],[]]}))
})
test('doubles opponents get better every round, and only Hard and Pro ever kill weak shots',()=>{
  const plain=1
  for(const level of Object.keys(levels)){
    const [a,b,c]=[0,1,2].map(r=>duoFor(level,r,plain))
    assert.ok(a.speed<=b.speed&&b.speed<=c.speed&&a.delay>=b.delay&&b.delay>=c.delay)
    for(let skin=0;skin<skinCount;skin++)for(const r of [0,1,2]){
      const cpu=duoFor(level,r,skin)
      assert.equal(!!cpu.punish,!!levels[level].kill)
      assert.ok(Object.values(cpu).every(v=>typeof v!=='number'||Number.isFinite(v)))
      if(!cpu.punish)assert.ok(cpu.attack<.2&&!cpu.hop)
    }
  }
  const d=new SoloDoubles({level:'Easy',partner:'Hard'},()=>{},{skins:[1,2],rackets:[0,1]},{target:cupTarget,cast:[3,4],tunes:[duoFor('Easy',2,2),duoFor('Easy',2,4)]})
  assert.deepEqual([1,3].map(i=>d.match.games[i].cpu),[duoFor('Easy',2,2),duoFor('Easy',2,4)])
  assert.equal(d.match.games[2].cpu.speed,difficulties.Hard.speed)
  Object.assign(d,{names:{bot:'Toner',partner:'Pao',rival:'Angie'}})
  assert.deepEqual(names(d),['You & Pao','Toner & Angie'])
})
