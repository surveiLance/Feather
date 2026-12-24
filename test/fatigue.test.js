import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice,mishitRisk} from '../public/practice.js'
import {aimWidth,outside,plan} from '../public/physics.js'

function play(key,direction,{doubles=true,energy=100,stamina=true}={}){
  const g=new Practice(true)
  g.doubles=doubles
  g.stamina=stamina
  g.press(key)
  const held=new Set(key+direction)
  for(let i=0;i<360&&g.phase==='incoming';i++){
    g.energy=energy
    g.rested=0
    g.step(held)
  }
  assert.equal(g.phase,'outgoing')
  return g
}
test('wide aim matches actual clean landings on both sides of each court',()=>{
  for(const doubles of [true,false])for(const direction of ['a','d'])for(const shot of ['i','j','l','k']){
    const p=play(shot,direction,{doubles}).path.at(-1)
    assert.equal(outside(p,doubles),false)
    assert.ok(Math.abs(p.x-(direction==='a'?-1:1)*aimWidth(doubles))<.02)
  }
  assert.equal(outside({x:3.05,z:-6.7},true),false)
  assert.equal(outside({x:3.06,z:-6.7},true),true)
  assert.equal(outside({x:2.81,z:-5.9},false),true)
})
test('tired wide jumps risk more errors than a balanced center shot',()=>{
  const risk=e=>mishitRisk(e,3,.7,true,true)
  assert.equal(risk(15),0)
  assert.ok(risk(0)>risk(7)&&risk(7)>risk(14))
  assert.ok(risk(10)>mishitRisk(10,3,.7,true,false))
  assert.ok(risk(10)>mishitRisk(10,3,.7,false,true))
  assert.ok(risk(10)>mishitRisk(10,3,1,true,true))
  assert.ok(risk(0)<.25)
})
test('a low stamina mishit can travel wide, long or into the net and the solo bot lets faults land',t=>{
  let roll=0
  t.mock.method(Math,'random',()=>roll)
  for(const [key,dir,result] of [['i','d','wide'],['i','','long'],['j','','net'],['l','','net']]){
    const g=play(key,dir,{energy:5,doubles:false})
    const p=g.path.at(-1)
    if(result==='net')assert.ok(p.net)
    if(result==='wide')assert.ok(p.x>2.59)
    if(result==='long')assert.ok(p.z< -6.7)
    assert.equal(g.goal,null)
    g.match=true
    while(g.phase==='outgoing')g.step(new Set())
    assert.deepEqual(g.score,[0,1])
    assert.match(g.feedback,/Net|Out/)
  }
  roll=.99
  assert.doesNotMatch(play('i','d',{energy:1}).feedback,/Mishit/)
})
test('stamina off and pre-smash energy at the threshold avoid the extra risk',t=>{
  t.mock.method(Math,'random',()=>0)
  const off=play('i','d',{energy:0,stamina:false})
  const healthy=play('i','d')
  assert.deepEqual(off.path,healthy.path)
  const smash=play('l','d',{energy:15})
  assert.equal(smash.energy,0)
  assert.doesNotMatch(smash.feedback,/Mishit/)
})

test('running to the net and back costs a few points, with recovery at rest',()=>{
  const g=new Practice(true)
  g.phase='outgoing'
  const run=(key,n)=>{const held=new Set(key);for(let i=0;i<n;i++)g.move(held)}
  run('w',12)
  assert.equal(g.energy,100)
  run('w',63)
  assert.ok(g.player.z<1)
  run('s',145)
  assert.ok(g.player.z>6)
  assert.ok(g.energy>96&&g.energy<98,g.energy)
  const low=g.energy
  run('s',90) // pushing against the baseline
  assert.ok(g.energy>low)
  run('',120)
  assert.equal(g.energy,100)
})

test('only live ground movement with stamina enabled costs energy',()=>{
  for(const [phase,stamina] of [['ready',true],['rest',true],['outgoing',false],['cover',true]]){
    const g=new Practice(true)
    g.phase=phase
    g.stamina=stamina
    for(let i=0;i<65;i++)g.move(new Set('d'))
    if(phase==='cover')assert.ok(g.energy<100&&g.energy>99)
    else assert.equal(g.energy,100)
  }
})

test('an attackable pop-up stays a quick, accurate finish at zero stamina',t=>{
  t.mock.method(Math,'random',()=>0) // force a mishit if fatigue is applied
  function finish(energy,x,doubles){
    const g=new Practice(true)
    g.doubles=doubles
    g.start()
    g.player.receiving=true
    g.player.x=x-.44
    g.player.z=1.25
    g.path=plan({rise:7},x,1.3,1,{x,y:1.4,z:-1.3})
    g.p=g.path[0]
    g.findGuide()
    assert.equal(g.netOnly,false)
    g.press('l')
    const held=new Set('l'+(x>0?'a':'d'))
    for(let i=0;i<300&&g.phase==='incoming';i++){
      g.energy=energy
      g.rested=0
      g.step(held)
    }
    assert.equal(g.phase,'outgoing')
    assert.equal(g.lastShot,'Net kill')
    assert.equal(g.energy,Math.max(0,energy-8))
    assert.ok(g.speed>95)
    assert.ok(!outside(g.path.at(-1),doubles)&&g.path.at(-1).z<0)
    return g.path
  }
  for(const doubles of [false,true])for(const x of [-1.64,1.64]){
    assert.deepEqual(finish(0,x,doubles),finish(100,x,doubles))
  }
})
