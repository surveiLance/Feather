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

test('the crowd stays quiet for a missed serve and gets loud for long rallies, late kills and the last point',async()=>{
  const {applause}=await import('../public/crowd.js')
  const {roaring}=await import('../public/crowd.js')
  assert.equal(applause({fault:true}),0,'nobody cheers a missed serve')
  assert.equal(applause({hits:2,error:true}),0,'or a quick mistake')
  assert.ok(applause({hits:3})>0&&applause({hits:3})<roaring)
  assert.ok(applause({hits:3,smashed:true})<roaring,'a quick kill already had its shout')
  assert.ok(applause({hits:9})>applause({hits:4})&&applause({hits:16})>roaring)
  assert.ok(applause({hits:10,smashed:true})>roaring)
  assert.equal(applause({over:true}),1)
  assert.ok(applause({hits:90,smashed:true})<=1)
})
