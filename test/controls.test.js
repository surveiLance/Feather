import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,bind} from '../public/controls.js'
import {keys} from '../public/practice.js'
import {shots} from '../public/physics.js'

test('default shot order and key names match the requested layout',()=>{
  assert.deepEqual(Object.entries(keys).map(([key,i])=>[key,shots[i].name]),
    [['j','Drop'],['k','Drive'],['l','Smash'],['i','Clear']])
})
test('movement and strokes can swap, shortcuts remain usable',()=>{
  const map=defaults()
  assert.ok(bind(map,'j','a'))
  assert.equal(map.j,'a')
  assert.equal(map.a,'j')
  assert.ok(bind(map,'a','arrowleft'))
  assert.equal(bind(map,'a','p'),false)
  assert.equal(map.a,'arrowleft')
  assert.equal(new Set(Object.values(map)).size,9)
})
test('saved sound settings are checked and unknown settings are dropped',async()=>{
  const {readSound,soundDefaults}=await import('../public/controls.js')
  assert.deepEqual(readSound(),soundDefaults)
  assert.deepEqual(readSound({shots:900,steps:0,crowd:'loud',murmur:true}),{...soundDefaults,shots:100,steps:0})
})
test('every jump smash and some standing smashes bring a shout, bigger in long rallies',async()=>{
  const {smashShout}=await import('../public/crowd.js')
  for(const stroke of [0,1,2])assert.equal(smashShout(stroke,1,9,true,0),0)
  assert.ok(smashShout(3,1,1,false,0)>.2&&smashShout(3,1,6,false,0)>smashShout(3,1,2,false,0))
  assert.equal(smashShout(3,1,40,false,0),1)
  assert.equal(smashShout(3,1,1,false,.6),0)
  assert.ok(smashShout(3,1,1,true,.99)>smashShout(3,1,1,false,0))
})

test('the crowd claps for every point, warmest for long rallies, kills and the last one',async()=>{
  const {applause}=await import('../public/crowd.js')
  assert.ok(applause({fault:true})>0)
  assert.ok(applause({hits:3})>applause({fault:true}))
  assert.ok(applause({hits:14})>applause({hits:3}))
  assert.ok(applause({hits:3,smashed:true})>applause({hits:3}))
  assert.equal(applause({over:true}),1)
  assert.ok(applause({hits:90,smashed:true})<=1)
})
