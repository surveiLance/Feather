import test from 'node:test'
import assert from 'node:assert/strict'
import {Ghost,Scout,tells} from '../public/demo.js'
import {dt} from '../public/physics.js'
globalThis.matchMedia=()=>({matches:false,addEventListener(){}})
const {lessons,easyLessons,court}=await import('../public/tutorial.js')

test('every tutorial step shows itself, and it always works out',()=>{
  for(const [list,easy] of [[lessons,false],[easyLessons,true]])for(const lesson of list)for(let i=0;i<24;i++){
    const g=court(lesson,easy,i%2===1),ghost=new Ghost(g,lesson),used=new Set(),what=lesson.title+(easy?' (beginner)':'')
    let t=0
    while(t<9){
      ghost.step();t+=dt
      for(const k of ghost.keys)used.add(k)
      if(lesson.walk?t>1&&!ghost.keys.size:g.phase==='rest')break
    }
    assert.ok(t<9,what+' ends')
    if(lesson.walk)assert.ok(Math.hypot(g.player.x-g.lessonTarget.x,g.player.z-g.lessonTarget.z)<.5,what+' reaches the circle')
    else assert.ok(!g.fault&&!g.p.net&&g.p.z<0,what+' goes over the net')
    const needs=easy?[...new Set(lesson.keys)]:[lesson.shot||lesson.shotName,lesson.side,lesson.run].filter(Boolean)
    for(const k of needs)assert.ok(used.has(k),what+' presses '+k)
    assert.ok(ghost.says.title&&ghost.says.note)
  }
})
test('the sample rally is always a good one, and never touches the luck of a real match',()=>{
  const {random}=Math
  for(const options of [{beginner:false},{beginner:true},{beginner:false,lefty:true}]){
    const scout=new Scout(options),seen=new Set()
    for(let i=0;i<4;i++){
      let ghost,looks=0
      while(!(ghost=scout.seek(20)))assert.ok(++looks<400)
      let slow=0
      while(ghost.g.phase!=='rest'){ghost.step();if(ghost.pace<1)slow++}
      assert.ok(tells(ghost),'it ends the way it was found')
      assert.ok(ghost.time<13)
      assert.ok(slow>30,'each shot can be read')
      seen.add(ghost.shots.join('')+ghost.time)
    }
    assert.ok(seen.size>2,'not the same one again')
  }
  assert.equal(Math.random,random)
})
