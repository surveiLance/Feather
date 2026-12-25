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
test('saved sound settings are checked and old crowd settings are dropped',async()=>{
  const {readSound,soundDefaults}=await import('../public/controls.js')
  assert.deepEqual(readSound(),soundDefaults)
  assert.deepEqual(readSound({shots:900,steps:0,crowd:75,murmur:true}),{shots:100,steps:0})
})
