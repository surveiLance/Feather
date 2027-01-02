import test from 'node:test'
import assert from 'node:assert/strict'
import {seats,rows,looks,poses,pose,stirred,busy,crowd} from '../public/fans.js'
const doing=now=>seats.map(s=>pose(s,now)),share=(now,...kinds)=>doing(now).filter(p=>kinds.includes(p.pose)).length/seats.length
const shouting=now=>share(now,poses.up,poses.call),clapping=now=>share(now,poses.open,poses.shut,poses.high,poses.highShut)

test('everybody has a seat of their own, in rows that are drawn from the back to the front',()=>{
  assert.ok(seats.length>500)
  for(const [i,s] of seats.entries()){
    const before=seats[i-1]
    assert.ok(s.look>=0&&s.look<looks&&s.row>=0&&s.row<rows)
    if(before?.row===s.row)assert.ok(s.x-before.x>.5&&s.look!==before.look,'nobody sits on a lap or beside a twin')
    else if(before)assert.ok(s.row<before.row)
  }
  assert.equal(new Set(crowd().map(k=>JSON.stringify([k.look,k.color,k.skin]))).size,looks)
})
test('a smash makes them shout, a bigger one more of them, and then they sit down again',()=>{
  stirred.settle()
  assert.equal(shouting(1000)+clapping(1000),0)
  assert.equal(busy(1e6),false)
  stirred.shout(.3,1e6)
  const few=shouting(1e6+300)
  assert.ok(few>.3&&few<.75&&busy(1e6+300))
  stirred.shout(1,2e6)
  assert.ok(shouting(2e6+300)>.95)
  assert.ok(doing(2e6+300).every(p=>p.lift>=0&&p.lift<.3))
  assert.equal(shouting(2e6+2600),0)
  assert.equal(busy(2e6+5000),false)
})
test('they clap after a point with their hands opening and closing, longer for a good one',()=>{
  stirred.settle()
  stirred.clap(.2,3e6)
  const some=clapping(3e6+700)
  assert.ok(some>.3&&some<.7)
  stirred.clap(1,4e6)
  assert.ok(clapping(4e6+700)>.95)
  const hands=seats.find(s=>s.keen<.2),seen=new Set()
  for(let t=0;t<700;t+=40)seen.add(pose(hands,4e6+500+t).pose)
  assert.equal(seen.size,2)
  assert.ok(clapping(4e6+3000)>.2)
  assert.equal(clapping(4e6+4700),0)
  // Nobody claps for a missed serve, and a small cheer never stops a big one.
  stirred.clap(0,5e6)
  assert.equal(clapping(5e6+500),0)
  stirred.shout(1,6e6);stirred.shout(.2,6e6+200)
  assert.ok(shouting(6e6+450)>.9)
  stirred.settle()
})
test('with reduced motion they join in without waving about',()=>{
  stirred.settle();stirred.clap(1,7e6)
  const s=seats.find(s=>s.keen<.2)
  const kept=new Set(Array.from({length:12},(_,i)=>pose(s,7e6+500+i*60,true).pose))
  assert.equal(kept.size,1)
  stirred.settle()
})
