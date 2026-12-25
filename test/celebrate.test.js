import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {pose} from '../public/motion.js'
import {cheers,restTime,readyTime} from '../public/celebrate.js'

test('each celebration moves the arms smoothly and ends on its own',()=>{
  const tips={}
  for(const {id} of Object.values(cheers)){
    const g=new Practice(false,()=>{},{mode:'match'})
    assert.equal(g.cheer(id),false,'only between points')
    g.phase='rest'
    for(let i=0;i<40;i++)g.afterPoint(new Set())
    assert.equal(g.cheer(id),true)
    let before,high=0
    for(let i=0;i<240;i++){
      g.afterPoint(new Set())
      const p=pose(g.player,g.clock)
      if(before)for(const k of ['tip','hand','freeHand'])
        assert.ok(Math.hypot(...p[k].map((v,j)=>v-before[k][j]))<.13,id+' '+k+' at '+i)
      before=p
      high=Math.max(high,g.player.jump)
      if(i===70)tips[id]=[p.tip,p.freeHand]
    }
    assert.equal(g.player.cheer,null)
    assert.equal(high>.15,id==='roar')
  }
  assert.ok(tips.roar[0][1]>tips.pump[0][1]+.7,'racket up for the roar, down for the fist pump')
  assert.ok(tips.ear[1][1]>1.3,'hand to the ear')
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
  assert.equal(kinds[1],'slump')
  assert.ok(kinds[0]!=='slump'&&kinds[2]!=='slump')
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
