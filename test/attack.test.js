import test from 'node:test'
import assert from 'node:assert/strict'
import {Attack} from '../public/attack.js'
import {court} from '../public/physics.js'

const from={x:.4,y:2.5,z:4.2}
function many(o,n=600){
  const attack=new Attack(),shots=[]
  for(let i=0;i<n;i++)shots.push(attack.pick({from,...o}))
  return {shots,part:test=>shots.filter(test).length/n}
}
test('a singles smash goes left, right and at the body, and is never predictable',()=>{
  const {shots,part}=many({rivals:[{x:0,z:3.9}]})
  assert.ok(part(s=>s.x<-1)>.2&&part(s=>s.x>1)>.2&&part(s=>Math.abs(s.x)<.7)>.1)
  assert.ok(shots.filter((s,i)=>i&&s.kind===shots[i-1].kind).length/shots.length<.2)
  assert.ok(shots.every(s=>Math.abs(s.x)<court.singles/2&&s.z<court.length/2&&s.z>1.5))
})
test('a pair standing side by side also gets it down the middle',()=>{
  const side=many({doubles:true,rivals:[{x:-1.4,z:3.8},{x:1.4,z:3.8}]}),mid=s=>Math.abs(s.x)<.5
  assert.ok(side.part(mid)>.15&&side.part(mid)<.5,'middle '+side.part(mid))
  assert.ok(side.part(s=>s.x<-1)>.15&&side.part(s=>s.x>1)>.15)
  assert.ok(side.shots.every(s=>Math.abs(s.x)<court.width/2))
})
test('it hits behind a running player, and weaker bots stay nearer to you',()=>{
  const still=many({rivals:[{x:0,z:3.9}]}),run=many({rivals:[{x:0,z:3.9,vx:4}]})
  assert.ok(run.part(s=>s.x<-1)>still.part(s=>s.x<-1)+.05)
  const gap=skill=>{const {shots}=many({skill,rivals:[{x:0,z:3.9}]});return shots.reduce((a,s)=>a+Math.abs(s.x),0)/shots.length}
  assert.ok(gap(.1)<gap(.4)&&gap(.4)<gap(1))
})
