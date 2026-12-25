import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {pose} from '../public/motion.js'
import {cheers,sorrows,restTime,readyTime} from '../public/celebrate.js'

test('each celebration moves the arms smoothly and ends on its own',()=>{
  const tips={}
  for(const {id} of [...Object.values(cheers),...Object.values(sorrows)]){
    const g=new Practice(false,()=>{},{mode:'match'})
    assert.equal(g.cheer(id),false,'only between points')
    g.phase='rest'
    for(let i=0;i<40;i++)g.afterPoint(new Set())
    assert.equal(g.cheer(id),true)
    let before,high=0
    for(let i=0;i<320;i++){
      g.afterPoint(new Set())
      const p=pose(g.player,g.clock)
      if(before)for(const k of ['tip','hand','freeHand'])
        assert.ok(Math.hypot(...p[k].map((v,j)=>v-before[k][j]))<(id==='throw'?.36:.13),id+' '+k+' at '+i)
      before=p
      high=Math.max(high,g.player.jump)
      if(i===70)tips[id]=[p.tip,p.freeHand]
    }
    assert.equal(g.player.cheer,null)
    assert.equal(high>.15,id==='roar')
  }
  assert.ok(tips.roar[0][1]>tips.pump[0][1]+.7,'racket up for the roar, down for the fist pump')
  assert.ok(tips.ear[1][1]>1.3,'hand to the ear')
  assert.ok(tips.aegyo[1][1]>1.4,'fist at the eye')
  assert.ok(tips.cry[1][1]<1.2,'down on the knees')
})
test('after a doubles point bots react, partners meet and everyone walks to position',()=>{
  const d=new TeamMatch([{id:0,skin:0},{bot:'Normal',skin:1},{bot:'Normal',skin:2},{bot:'Normal',skin:0}])
  d.serve()
  Object.assign(d.games[1].player,{x:-1.8,z:4})
  Object.assign(d.games[3].player,{x:1.9,z:5})
  d.serving=false
  d.hitter=0
  d.point(1,'')
  const kinds=[1,2,3].map(i=>d.games[i].player.cheer.kind)
  const sad=[...Object.values(sorrows).map(c=>c.id),'slump']
  assert.ok(sad.includes(kinds[1]))
  assert.ok(!sad.includes(kinds[0])&&!sad.includes(kinds[2]))
  const [a,b]=[d.games[1].player,d.games[3].player]
  let closest=9,ticks=0
  while(d.wait>0){
    closest=Math.min(closest,Math.hypot(a.x-b.x,a.z-b.z))
    d.step()
    ticks++
    if(d.wait>0&&d.wait<.02)for(const i of d.ids){
      const spot=d.spot(i),p=d.games[i].player
      assert.ok(Math.hypot(p.x-spot.x,p.z-spot.z)<.06,'seat '+i+' is in position')
    }
  }
  assert.ok(closest<1.4,'partners celebrate together, '+closest)
  assert.ok(ticks>restTime*119)
  for(let i=0;i<(readyTime-.05)*120;i++)d.step()
  assert.equal(d.serving,true,'the bot waits before serving')
})

test('nobody is on their knees or without a racket when the next serve starts',()=>{
  for(const kind of ['cry','throw'])for(const late of [.1,.9,1.6,2.4,3]){
    const g=new Practice(false,()=>{},{mode:'match'})
    g.serve()
    g.player.x=-2.4;g.player.z=5.8
    g.award(1,'')
    while(g.phase==='rest'&&restTime-g.wait<late)g.step(new Set())
    g.cheer(kind)
    while(g.wait>.02&&g.phase==='rest')g.step(new Set())
    assert.ok(!g.player.cheer,kind+' '+late)
    assert.ok(Math.hypot(Math.abs(g.player.x)-.72,g.player.z-3.53)<.2,'walked over '+kind+' '+late)
  }
})
test('25 seconds without a serve gives the point away, except in lessons',()=>{
  const wait=(g,s)=>{for(let i=0;i<s*120*.85;i++)g.step(new Set())}
  const g=new Practice(false,()=>{},{mode:'match'})
  g.serve()
  wait(g,24)
  assert.equal(g.phase,'serve')
  wait(g,1.2)
  assert.deepEqual(g.score,[0,1])
  assert.match(g.feedback,/Time/)
  const lesson=new Practice(false,()=>{},{mode:'match'})
  lesson.tutorial=true
  lesson.serve()
  wait(lesson,40)
  assert.equal(lesson.phase,'serve')
  const d=new TeamMatch([{id:0,skin:0},{bot:'Normal',skin:1},{bot:'Normal',skin:2},{bot:'Normal',skin:0}])
  d.server=0
  d.serve()
  for(let i=0;i<25.2*120*.85;i++)d.step()
  assert.deepEqual(d.score,[0,1])
})
