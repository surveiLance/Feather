// What somebody with the code gets.
import './open.js'
import test from 'node:test'
import assert from 'node:assert/strict'
Object.assign(globalThis,{Path2D:class{},Image:class{decode(){return Promise.resolve()}}})
globalThis.fetch=()=>Promise.reject(new TypeError('no photos here'))
const {friendCount,openSkin,roster}=await import('../public/modes.js')
const {kits}=await import('../public/kits.js')
test('every friend is drawn like the originals, and there are about as many women as men',()=>{
  const friends=roster.filter(i=>i<friendCount)
  assert.equal(friends.length,friendCount)
  for(const i of friends)assert.ok(kits[i].look?.hair&&kits[i].look.eyes,kits[i].name)
  const women=roster.filter(i=>kits[i].look.lash).length
  assert.ok(Math.abs(roster.length-2*women)<=1,women+' of '+roster.length)
  // Whoever still plays as an original who left the list can go on.
  assert.ok(openSkin(11)&&!roster.includes(11))
})
