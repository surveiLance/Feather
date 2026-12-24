import test from 'node:test'
import assert from 'node:assert/strict'
import {shots,plan,netHeight,dt} from '../public/physics.js'
for(const shot of shots){
  test(shot.name+' reaches the chosen depth on both sidelines',()=>{
    for(const x of [-2.5,0,2.5]){
      const path=plan(shot,x,-shot.depth)
      const p=path.at(-1)
      assert.ok(Math.abs(p.x-x)<.01 && Math.abs(p.z+shot.depth)<.01)
      assert.equal(p.y,0)
      assert.ok(path.find(f=>f.z<=0).y>netHeight(x))
      assert.ok(path.length*dt<3)
    }
  })
}
test('short smash gets stopped by the net',()=>{
  const end=plan(shots[3],0,-.8).at(-1)
  assert.ok(end.net && end.z>0 && !end.y)
})
test('a tap goes shorter than a prepared shot',()=>{
  for(const shot of shots)assert.ok(plan(shot,0,-shot.depth,.91).at(-1).z>-shot.depth)
})
