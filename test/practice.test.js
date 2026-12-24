import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice,contact} from '../public/practice.js'

function play(key,input='',x=0){
  const g=new Practice()
  g.player.x=x
  g.press(key)
  const held=new Set(input)
  for(let i=0;i<300&&g.phase==='incoming';i++)g.step(held)
  return g
}
test('one tap returns all four feeds without a held shot button',()=>{
  for(const key of 'jkli'){
    const g=play(key)
    assert.equal(g.phase,'outgoing')
    assert.ok(g.path.at(-1).z<0)
  }
})
test('in-range steering allows small balance steps and controls direction and depth',()=>{
  const left=play('i','a'),right=play('i','d'),straight=play('i')
  assert.ok(left.player.x<0&&right.player.x>0&&right.player.x-left.player.x<.25)
  assert.ok(left.path.at(-1).x<-2 && right.path.at(-1).x>2)
  assert.ok(Math.abs(straight.path.at(-1).x-straight.path[0].x)<.02)
  assert.ok(play('i','w').path.at(-1).z<play('i','s').path.at(-1).z)
})
test('positioning distinguishes clean, stretched and unreachable contacts',()=>{
  assert.equal(play('l').feedback,'Clean')
  assert.equal(play('l','',-1.46).feedback,'Stretched')
  assert.equal(play('l','',-2.6).feedback,'Out of reach')
})
test('late shots and behind-body contact reduce quality',()=>{
  const a=new Practice().player
  const p={x:.45,y:2.45,z:3.45,vy:-2}
  const best=contact(a,p,3,.5)
  assert.ok(contact(a,p,3,0)<best)
  assert.ok(contact(a,{...p,z:4.15},3,.5)<best)
})
test('jump returns to floor and unplayed feeds restart',()=>{
  const g=new Practice()
  g.start()
  g.press(' ')
  g.step(new Set())
  assert.ok(g.player.jump>0)
  for(let i=0;i<310;i++)g.step(new Set())
  assert.equal(g.player.jump,0)
  assert.equal(g.count,2)
})
test('faster feeds allow a short reaction delay and movement from base',()=>{
  for(let i=0;i<6;i++){
    const g=new Practice()
    g.count=i
    g.start()
    for(let t=0;t<200&&g.phase==='incoming';t++){
      const held=new Set()
      if(t>=22 && g.shot===null){
        const dx=g.guide.x-g.player.x,dz=g.guide.z-g.player.z
        if(Math.hypot(dx,dz)<.46)g.press('i')
        else{
          if(Math.abs(dx)>.18)held.add(dx>0?'d':'a')
          if(Math.abs(dz)>.18)held.add(dz>0?'s':'w')
        }
      }
      g.step(held)
    }
    assert.equal(g.phase,'outgoing','feed '+i)
  }
})
test('smashes land in under half a second at default playback',()=>{
  const g=play('l')
  assert.ok((g.path.length-1)/120/.85<.5)
  assert.ok(g.speed>140)
  assert.equal(g.path.at(-1).y,0)
})

test('left-side drops lose precision progressively with reach',()=>{
  const forehand=play('j'),balanced=play('j','',.95),stretched=play('j','',1.8)
  assert.equal(balanced.stroke,'Backhand')
  assert.equal(balanced.feedback,'Good')
  assert.equal(stretched.feedback,'Stretched')
  const depth=g=>-g.path.at(-1).z
  assert.ok(depth(forehand)<depth(balanced))
  assert.ok(depth(stretched)>depth(balanced)+1)
  assert.equal(play('j','',2).feedback,'Out of reach')
})

test('awkward backhand smashes lose power and angle',()=>{
  const clean=play('l'),awkward=play('l','',1.65)
  assert.ok(awkward.speed<clean.speed*.6)
  assert.ok(awkward.p.vy>clean.p.vy)
})
