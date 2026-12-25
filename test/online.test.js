import test from 'node:test'
import assert from 'node:assert/strict'
import {MatchRoom} from '../match-room.js'
import {smoothCourt} from '../public/smoothing.js'
import {dt} from '../public/physics.js'

function playing(){
  const room=new MatchRoom({skin:0})
  room.add(1,1)
  room.ready(0)
  room.ready(1)
  while(!room.match.serving)room.match.step()
  return room
}

test('a remote serve uses the meter the player saw, within a fair limit',()=>{
  for(const [seen,expected] of [[.45,.45],[0,.35],[2,.7],[undefined,.7]]){
    const room=playing(),g=room.match.games[0]
    room.press(0,'j',true)
    while(g.charge<.7)room.match.step()
    g.charge=.7
    room.press(0,'j',false,seen)
    assert.ok(Math.abs(g.charge-expected)<1e-9)
    assert.equal(g.phase,'outgoing')
  }
})

test('pausing for a lost player drops held keys and hands back a half-charged serve',()=>{
  const room=playing(),g=room.match.games[0]
  room.press(0,'j',true)
  for(let i=0;i<30;i++)room.match.step()
  room.hold()
  assert.equal(room.match.input[0].size,0)
  assert.equal(g.phase,'serve')
  assert.equal(g.charge,0)
  for(let i=0;i<300;i++)room.match.step()
  assert.equal(g.phase,'serve')
  room.press(0,'j',true)
  assert.equal(g.serviceKey,'j')
})

test('jittery snapshots play back at a steady speed',()=>{
  const court=smoothCourt(),athlete=x=>({x,z:3,swing:0,split:1})
  // A shuttle and player moving 1 m/s. Arrivals wander by up to 90 ms and stay in order.
  const jitter=[0,80,20,90,5,60,35,85,0,45],packets=[]
  for(let i=0;i<160;i++){
    const t=i*62.5,x=t/1000
    const at=Math.max(5000+t+40+jitter[i%10],packets.at(-1)?.at||0)
    packets.push({at,state:{t,phase:'incoming',p:{x,y:1,z:0},path:[{x,y:1,z:0}],player:athlete(x),bot:athlete(x)}})
  }
  assert.equal(court.sample(0),undefined)
  let last,worst=0,stalls=0,delay=0
  for(let now=5040;now<14800;now+=1000/60){
    while(packets[0]?.at<=now){const {at,state}=packets.shift();court.push(state,at)}
    const x=court.sample(now).p.x
    if(now>8500){
      const step=(x-last)*1000
      worst=Math.max(worst,step)
      if(step<4)stalls++
      delay=Math.max(delay,now-5000-x*1000)
    }
    last=x
  }
  assert.ok(stalls<=6,'stalled frames '+stalls)
  assert.ok(worst<40,'largest jump '+worst)
  assert.ok(delay<240,'delay '+delay)
})
