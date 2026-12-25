import test from 'node:test'
import assert from 'node:assert/strict'
import {MatchRoom} from '../match-room.js'
import {flip,pointAt,shuttleAt,tosserOf} from '../public/toss.js'
import {officials,signals,umpireSide} from '../public/officials.js'
import {servesFirst} from '../public/scoreboard.js'

test('the toss is random and close to even',()=>{
  let far=0
  for(let i=0;i<4000;i++)far+=flip()
  assert.ok(far>1750&&far<2250,String(far))
})
test('both players see the shuttle point at whoever really serves first',()=>{
  for(const seats of [2,3,4])for(const first of [0,1]){
    const room=new MatchRoom({})
    room.flip=()=>first
    for(let id=1;id<seats;id++)room.add(id,1)
    for(let id=0;id<seats;id++)room.ready(id)
    const m=room.match
    let hits=0
    while(m.wait>0){
      for(let i=0;i<seats;i++){
        const s=m.state(i)
        if(i===0)hits+=s.events.filter(e=>e[0]==='hit').length
        assert.ok(!(s.countdown&&s.toss.t<pointAt),'the count waits for the answer')
        if(s.toss.t<pointAt)continue
        const p=shuttleAt(s.toss,tosserOf(s))
        assert.ok(p.lying)
        // The cork points towards +z, the viewer, when their side serves.
        assert.equal(Math.cos(p.heading)>0,i%2===first)
        assert.equal(signals(s).umpire,i%2===first?'near':'far')
      }
      m.step()
    }
    assert.equal(hits,1)
    for(let i=0;i<seats;i++){
      const s=m.state(i)
      assert.equal(s.server,Number(i%2!==first))
      assert.equal(s.toss,undefined)
    }
  }
})
test('the first server is named in plain words',()=>{
  const game={teamGame:false,online:true,names:{bot:'Sam'}}
  assert.equal(servesFirst({...game,toss:{first:0}}),'You serve first')
  assert.equal(servesFirst({...game,toss:{first:1}}),'Sam serves first')
})
test('the umpire is on the right offline and one shared side online',()=>{
  assert.equal(umpireSide({}),1)
  assert.equal(umpireSide({online:true,seat:0}),1)
  assert.equal(umpireSide({online:true,seat:1}),-1)
  assert.equal(umpireSide({online:true,seat:2}),1)
  assert.equal(officials({}).filter(o=>o.role==='line').length,3)
})
test('the nearest line judge calls in or out',()=>{
  const game={phase:'rest',server:0,score:[1,0],p:{x:3.2,z:-6.9},feedback:'Their point · Out'}
  assert.equal(signals(game)['back-right'],'out')
  assert.equal(signals({...game,feedback:'Your point'})['back-right'],'in')
  assert.deepEqual(Object.keys(signals({...game,feedback:'Your point · Net'})),['umpire'])
})
