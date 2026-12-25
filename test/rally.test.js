import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {pose} from '../public/motion.js'
const idle=new Set()
test('opponent makes a real return and the receiver splits around contact',()=>{
  const sounds=[]
  const g=new Practice(true,(...args)=>sounds.push(args))
  g.press('i')
  let pre=false
  for(let i=0;i<400&&g.count<2;i++){
    g.step(idle)
    if(g.player.split<0)pre=true
  }
  assert.ok(pre)
  assert.equal(g.hits,1)
  assert.equal(g.count,2)
  assert.equal(g.player.split,0)
  assert.ok(g.p.z<0 && g.p.vz>0)
  assert.equal(sounds.filter(([kind])=>kind==='hit').length,3)
  const height=pose(g.player,g.clock).hip
  for(let i=0;i<18;i++)g.step(idle)
  assert.ok(g.player.feet[1].x-g.player.feet[0].x>.76)
  assert.ok(pose(g.player,g.clock).hip<height-.07)
  assert.ok(sounds.some(([kind])=>kind==='step'))
})
test('a deep clear turns toward the shuttle and recovers to face the court',()=>{
  const g=new Practice(true)
  g.player.z=2.4
  g.press('i')
  for(let i=0;i<200&&g.phase==='incoming';i++)g.step(idle)
  assert.equal(g.stroke,'Recovery')
  assert.ok(Math.abs(g.player.turn)>.65)
  assert.ok(g.player.hitOffset[2]>0&&g.player.hitOffset[1]<=2.36)
  assert.ok(g.path.at(-1).z<0)
  for(let i=0;i<55;i++)g.step(idle)
  assert.ok(Math.abs(g.player.turn)<.1)
})

test('opponent lifts a low shuttle and attacks open space on a weak return',t=>{
  // No surprise drive in the middle of this one.
  t.mock.method(Math,'random',()=>.9)
  const g=new Practice(true)
  g.player.x=1.4
  g.hits=3
  g.quality=.35
  g.start({x:0,y:.7,z:-2})
  assert.ok(g.path.at(-1).z>5.9)
  const lift=Math.max(...g.path.map(p=>p.y))
  g.start({x:0,y:1.95,z:-3})
  assert.ok(g.path.at(-1).x<0)
  assert.ok(Math.max(...g.path.map(p=>p.y))<lift)
})

test('opponent lunges on the racket leg and holds the plant through a low backhand pickup',()=>{
  const g=new Practice(true)
  g.press('j')
  for(let n=0;n<270&&g.count<2;n++)g.step(idle)
  assert.equal(g.count,2)
  const [rear,lead]=g.bot.feet
  assert.ok(g.bot.back>.8&&g.p.y<1.18)
  assert.ok(lead.z<rear.z-.5&&lead.x<g.bot.x)
  assert.equal(lead.lift,0)
  const plant=[lead.x,lead.z]
  for(let i=0;i<10;i++)g.step(idle)
  assert.deepEqual([lead.x,lead.z],plant)
})
