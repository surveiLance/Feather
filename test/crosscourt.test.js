import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice,crossPace} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'

// Smash from one side of the court with a chosen aim.
function smash(from,aim){
  const g=new Practice(true)
  g.stamina=false
  g.start()
  const shift=from-g.path.at(-1).x
  for(const p of g.path)p.x+=shift
  g.player.x=from*.8
  g.findGuide()
  g.press('l')
  g.press(aim)
  while(g.phase==='incoming')g.step(new Set(['l',aim]))
  assert.equal(g.phase,'outgoing')
  return {speed:g.speed,time:g.path.length/120,end:g.path.at(-1)}
}
test('turning a smash across the court costs pace, straight ones keep it',()=>{
  assert.equal(crossPace(2,2.3),1)
  assert.equal(crossPace(2,1.5),1)
  assert.ok(crossPace(2,0)<1)
  assert.ok(crossPace(2,-2)<crossPace(2,0))
  assert.equal(crossPace(2,-2),crossPace(-2,2))
  assert.ok(crossPace(3,-3)>.67)
})
test('from the right, a smash to the left is slower and gives more time than one down the line',()=>{
  for(const [from,line,cross] of [[1.8,'d','a'],[-1.8,'a','d']]){
    const straight=smash(from,line),across=smash(from,cross)
    assert.ok(straight.end.x*from>0&&across.end.x*from<0)
    assert.ok(across.speed<straight.speed*.9,across.speed+' '+straight.speed)
    assert.ok(across.speed>straight.speed*.7,'still a smash')
    assert.ok(across.time>straight.time*1.15,across.time+' '+straight.time)
  }
})
test('doubles defenders shade towards the straight smash',()=>{
  const d=new TeamMatch([{id:0,skin:0},{bot:'Normal',skin:1},{bot:'Normal',skin:2},{bot:'Normal',skin:0}])
  d.hitter=0
  d.claim=1
  const attacker=d.games[1]
  attacker.phase='incoming'
  d.games[0].player.stroke=0
  d.games[0].player.x=-1;d.games[2].player.x=1
  attacker.spot={x:0,z:4,y:2.6}
  const even=[0,2].map(i=>d.cover(i).x)
  attacker.spot={x:2,z:4,y:2.6}
  const shaded=[0,2].map(i=>d.cover(i).x)
  // Each team sees the court from its own end, so their right is our left.
  shaded.forEach((x,i)=>assert.ok(x<even[i]-.4))
})
