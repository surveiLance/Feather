import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Duel} from '../duel.js'

test('a real receiver can return a serve while positions and the result mirror',()=>{
  const d=new Duel()
  while(d.wait>0)d.step()
  d.press(0,'i',true)
  for(let n=0;n<98;n++)d.step()
  d.press(0,'i',false)
  d.step()
  d.press(1,'i',true)
  d.press(1,'i',false)
  let hit=false
  for(let i=0;i<500&&!d.wait;i++){
    d.step()
    const a=d.state(0),b=d.state(1)
    assert.equal(a.p.x,-b.p.x)
    assert.equal(a.p.z,-b.p.z)
    assert.equal(a.p.y,b.p.y)
    if(d.receiver===0)hit=true
  }
  assert.ok(hit)
  assert.deepEqual(d.state(0).score,[0,1])
  assert.deepEqual(d.state(1).score,[1,0])
  while(d.wait>0)d.step()
  assert.equal(d.receiver,0)
})
test('network game freezes on game point and ignores invalid actions',()=>{
  const d=new Duel()
  for(let n=0;n<25000&&!d.over;n++){
    d.press(0,'restart',true)
    if(d.serving){
      d.press(0,'i',true)
      if(d.games[0].charge>.65)d.press(0,'i',false)
    }
    d.step()
  }
  assert.ok(d.over)
  assert.deepEqual(d.score,[21,0])
  d.press(1,'l',true)
  d.step()
  assert.equal(d.games[0].phase,'over')
  assert.equal(d.input[0].size,0)
  assert.equal(d.input[1].size,0)
})
