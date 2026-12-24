import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {pose} from '../public/motion.js'

test('feet alternate, stay ordered during a shuffle and settle after braking',()=>{
  const game=new Practice()
  const seen=new Set()
  for(const key of ['a','d','']){
    for(let i=0;i<56;i++){
      game.step(new Set(key))
      const [left,right]=game.player.feet
      assert.ok(left.x<right.x)
      for(const foot of [left,right])if(foot.lift>.01)seen.add(foot.i)
    }
  }
  assert.equal(seen.size,2)
  assert.ok(game.player.feet.every(f=>f.lift<.001))
})
test('racket meets the shuttle on both sides and recovers after impact',()=>{
  for(const x of [0,1.45]){
    const game=new Practice()
    game.player.x=x
    game.press('j')
    for(let i=0;i<240&&game.phase==='incoming';i++)game.step(new Set())
    assert.equal(game.phase,'outgoing')
    const a=game.player
    const swing=pose(a,game.clock)
    assert.deepEqual(swing.tip,[game.p.x-a.x,game.p.y-a.jump,game.p.z-a.z])
    for(let i=0;i<55;i++)game.step(new Set())
    assert.equal(a.swing,0)
    assert.ok(pose(a,game.clock).tip[0]>.4)
  }
})
test('forehand drop checks high, smash finishes lower with extra body rotation',()=>{
  function atFollowThrough(key,x=0){
    const game=new Practice()
    game.player.x=x
    game.press(key)
    for(let t=0;t<200&&game.phase==='incoming';t++)game.step(new Set())
    const duration=game.player.duration
    assert.ok(duration)
    const impact=pose(game.player,game.clock)
    for(let t=0;t<duration*60;t++)game.step(new Set())
    return {impact,finish:pose(game.player,game.clock)}
  }
  const drop=atFollowThrough('j'),smash=atFollowThrough('l'),back=atFollowThrough('j',1.45)
  assert.ok(drop.finish.tip[1]>smash.finish.tip[1]+.45)
  assert.ok(Math.abs(smash.finish.rotation)>Math.abs(drop.finish.rotation)+.35)
  assert.ok(back.impact.rotation<-.95 && back.finish.tip[0]<-.4)
  assert.ok(Math.abs(back.impact.hipYaw-back.impact.rotation)>.4)
})

test('a scissor landing catches on the non-racket foot before the racket leg steps through',()=>{
  const game=new Practice()
  game.press('l')
  const idle=new Set()
  while(game.phase==='incoming')game.step(idle)
  const [left,right]=game.player.feet
  assert.ok(left.lift>.04&&right.lift>.1)
  for(let n=0;n<13;n++)game.step(idle)
  assert.equal(left.lift,0)
  assert.ok(right.lift>.1)
  const planted=[left.x,left.z]
  for(let n=13;n<24;n++){
    game.step(idle)
    assert.deepEqual([left.x,left.z],planted)
  }
  assert.equal(right.lift,0)
  assert.ok(right.z<left.z)
})

test('released keys give a brief recovery, manual movement overrides it',()=>{
  const run=()=>{
    const game=new Practice()
    game.player.x=1.25
    game.press('i')
    while(game.phase==='incoming')game.step(new Set())
    return game
  }
  const g=run()
  const x=g.player.x
  for(let i=0;i<80;i++)g.step(new Set())
  assert.ok(g.player.x<x-.4&&g.player.x>x-.9)
  assert.equal(g.player.recovery,null)
  const other=run()
  other.step(new Set('d'))
  assert.equal(other.player.recovery,null)
  assert.ok(other.player.vx>0)
})

test('both rackets stay the same length and move continuously through prepared shots',async()=>{
  const {faceCourt}=await import('../public/opponent.js')
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
  for(const [key,x,z] of [['j',0,3.78],['j',1.45,3.78],['k',0,4.5],['i',0,2.4],['l',0,3.78]]){
    const g=new Practice(true)
    Object.assign(g.player,{x,z})
    g.press(key)
    const previous=[]
    for(let tick=0;tick<255;tick++){
      g.step(new Set())
      for(const [side,a] of [g.player,faceCourt(g.bot)].entries()){
        const p=pose(a,g.clock)
        assert.ok(Math.abs(distance(p.hand,p.tip)-.548)<1e-6)
        if(previous[side]){
          assert.ok(distance(previous[side].tip,p.tip)<.28,'tip '+key+' at '+tick)
          assert.ok(distance(previous[side].elbow,p.elbow)<.20,'elbow '+key+' at '+tick)
        }
        previous[side]=p
      }
      if(g.count===2)break
    }
  }
})
