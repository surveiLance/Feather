import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd,readSound,soundDefaults} from '../public/crowd.js'
const after=(n,options={})=>{
  const c=new Crowd({...soundDefaults,...options})
  c.rally()
  for(let i=0;i<n;i++)c.hit(2,1,.4)
  return c
}
test('the crowd gets louder on smashes as the rally goes on',()=>{
  const levels=[1,5,9,14].map(n=>after(n).hit(3,2.5,1))
  assert.ok(levels[0]>0)
  for(let i=1;i<levels.length;i++)assert.ok(levels[i]>levels[i-1])
  assert.equal(levels.at(-1),1)
})
test('big overhead clears get a smaller shout. Serves, lifts and net shots get none',()=>{
  const clear=after(10).hit(0,2.4,.7)
  assert.ok(clear>0&&clear<after(10).hit(3,2.4,1))
  assert.equal(after(0).hit(0,1.08,.6),0)
  assert.equal(after(10).hit(0,.8,.6),0)
  assert.equal(after(10).hit(2,1.1,.3),0)
})
test('each reaction can be switched off and energy changes how fast it builds',()=>{
  assert.equal(after(10,{smashes:false}).hit(3,2.4,1),0)
  assert.equal(after(10,{clears:false}).hit(0,2.4,.7),0)
  assert.equal(after(10,{cheers:false}).point({won:true}),null)
  assert.ok(after(5,{energy:'Wild'}).hit(3,2.4,1)>after(5,{energy:'Calm'}).hit(3,2.4,1))
})
test('points reward long rallies, errors draw a groan and nobody cheers twice',()=>{
  const long=after(14),short=after(1)
  const big=long.point({won:true}),small=short.point({won:true})
  assert.ok(big.cheer>small.cheer)
  assert.equal(big.groan,0)
  assert.equal(long.point({won:true}),null)
  assert.ok(after(8).point({won:false,error:true}).groan>0)
})
test('saved sound settings are checked before use',()=>{
  assert.deepEqual(readSound(),soundDefaults)
  assert.deepEqual(readSound({shots:900,crowd:'loud',smashes:0,energy:'Max',steps:0}),{...soundDefaults,shots:100,steps:0})
})
