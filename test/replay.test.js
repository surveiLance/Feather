import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Replay,between,lastHit} from '../public/replay.js'
import {MatchRoom} from '../match-room.js'

const man=(o={})=>({x:0,z:3,jump:0,swing:0,feet:[],...o})
const game=o=>({match:true,phase:'outgoing',score:[3,2],server:0,feedback:'',p:{x:0,y:2,z:2},path:[{x:0,y:2,z:2}],tick:0,player:man(),bot:man(),clock:0,...o})
// 60 frames a second: an exchange, a jumping hit, the flight and the landing.
function rally(r,{air=.3,by='player',end='rest',from=0,...rest}={}){
  let ms=from
  const go=(n,make)=>{for(let i=0;i<n;i++)r.record(game({...make(i),...rest}),ms+=16.7)}
  r.record(game({phase:'serve'}),ms)
  go(60,()=>({phase:'incoming'}))
  go(35,i=>({[by]:man({jump:air,swing:.46-i*.0125})}))
  go(29,()=>({phase:end,smashed:true}))
  return ms
}
test('your jump smash winner is replayed, but not every point',()=>{
  const r=new Replay()
  let ms=rally(r)
  assert.ok(r.active)
  let shown=0,hits=0,view
  while((view=r.view(ms+=16.7))){shown++;if(view.hit)hits++}
  assert.ok(shown*16.7>1800&&shown*16.7<5000,'lasts '+shown*16.7)
  assert.equal(hits,1)
  assert.equal(r.active,false)
  for(const expected of [false,false,true]){ms=rally(r,{from:ms});assert.equal(r.active,expected);r.stop()}
})
test('ordinary points, their smashes and online rallies play on',()=>{
  for(const o of [{air:0},{by:'bot'},{online:true}]){
    const r=new Replay();rally(r,o);assert.equal(r.active,false,JSON.stringify(o))
  }
})
test('the last rally is always replayed, unless nobody finished it',()=>{
  for(const o of [{air:0},{by:'bot'},{online:true}]){
    const r=new Replay();rally(r,{...o,end:'over'});assert.equal(r.active,true,JSON.stringify(o))
  }
  const r=new Replay();rally(r,{end:'over',feedback:'Your point · Time'});assert.equal(r.active,false)
})
test('slow motion blends positions but never across a new stroke',()=>{
  const a=game({player:man({x:0,swing:.1})}),b=game({player:man({x:1,swing:.05}),p:{x:1,y:1,z:0}})
  assert.equal(between(a,b,.5).player.x,.5)
  assert.equal(between(a,b,.5).p.x,.5)
  const hit=game({player:man({x:1,swing:.46})})
  assert.equal(between(a,hit,.5).player.x,0)
  assert.deepEqual(lastHit([a,hit]),{i:1,k:'player',air:false})
})
test('a replay can be asked for after any point',()=>{
  const r=new Replay(),ms=rally(r,{online:true,by:'bot'})
  assert.equal(r.active,false)
  assert.ok(r.play(game({online:true,phase:'rest',smashed:true}),ms))
  assert.ok(r.view(ms+16).clip.hitter.z<0,'filmed on the far side')
})
function room(){
  const r=new MatchRoom({skin:0})
  r.flip=()=>0
  r.add(1,1)
  r.ready(0);r.ready(1)
  let now=r.last
  const run=s=>{for(let i=0;i<s*50;i++)r.step(now+=20)}
  // End a rally with a jump smash, as if it had just been played.
  const kill=()=>{
    run(4)
    r.match.games[1-r.match.receiver].player.jumpedAtHit=true
    r.match.smashed=true
    r.match.award(0,'')
  }
  return {r,run,kill}
}
test('friends vote on a replay and the next serve waits for it',()=>{
  const {r,run,kill}=room()
  run(3);kill()
  assert.equal(r.frame(0).state.poll,null)
  run(1.6)
  assert.equal(r.frame(0).state.poll.stage,'vote')
  assert.ok(r.vote(0,'yes'));assert.ok(!r.vote(7,'yes'));assert.ok(!r.vote(0,'maybe'))
  assert.deepEqual([r.ballot(1).yes,r.ballot(1).count,r.ballot(1).mine,r.ballot(0).mine],[1,2,undefined,true])
  const wait=r.match.wait
  r.vote(1,'yes');run(.1)
  assert.equal(r.ballot(0).stage,'play')
  run(3);assert.equal(r.match.wait,wait)
  r.vote(0,'done');run(.5);assert.ok(r.poll,'still on for the other player')
  r.vote(1,'done');run(.1);assert.equal(r.poll,null)
  run(3);assert.ok(r.match.serving,'the match carries on')
  // Not again straight away.
  r.match.smashed=true;r.match.award(0,'');run(2);assert.equal(r.poll,null)
})
test('a tied, refused or ignored vote never holds up the match',()=>{
  for(const votes of [['yes','no'],['no','no'],[]]){
    const {r,run,kill}=room()
    run(3);kill();run(1.6)
    votes.forEach((v,i)=>r.vote(i,v))
    run(votes.length?.1:5.2)
    assert.equal(r.poll,null)
    run(3);assert.ok(r.match.serving)
  }
  // Someone who voted yes and then walked off cannot freeze it either.
  const {r,run,kill}=room()
  run(3);kill();run(1.6);r.vote(0,'yes');run(5.2)
  assert.equal(r.poll.stage,'play')
  run(9.2);assert.equal(r.poll,null)
})
test('even a serve that nobody returns can be replayed',()=>{
  const r=new Replay();let ms=0
  r.record(game({phase:'serve'}),ms)
  for(let i=0;i<60;i++)r.record(game({phase:'outgoing',online:true,player:man({swing:Math.max(0,.46-i*.0125)})}),ms+=16.7)
  for(let i=0;i<29;i++)r.record(game({phase:'rest',online:true}),ms+=16.7)
  assert.ok(r.play(game({phase:'rest',online:true}),ms))
})
