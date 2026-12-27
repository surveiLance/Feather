import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Replay,between,lastHit,otherEnd} from '../public/replay.js'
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
test('every point is offered once and only plays when asked',()=>{
  for(const o of [{},{air:0},{by:'bot'},{online:true}]){
    const r=new Replay()
    let ms=rally(r,o)
    const rest=game({phase:'rest',smashed:true,...o})
    assert.equal(r.active,false)
    assert.ok(r.offer(rest,ms))
    assert.ok(r.play(rest,ms))
    assert.equal(r.offer(rest,ms),false)
    let shown=0,hits=0,view
    while((view=r.view(ms+=16.7))){shown++;if(view.hit)hits++}
    assert.ok(shown*16.7>1500&&shown*16.7<5000,'lasts '+shown*16.7)
    assert.equal(hits,1)
    assert.equal(r.offer(rest,ms),false,'not offered again')
    ms=rally(r,{...o,from:ms})
    assert.ok(r.offer(rest,ms),'the next point is offered too')
  }
})
test('a serve that ran out of time has nothing to show',()=>{
  const r=new Replay(),ms=rally(r,{feedback:'Your point · Time'})
  assert.equal(r.offer(game({phase:'rest'}),ms),false)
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
test('a bot swinging at one it missed is not the last shot',()=>{
  const r=new Replay();let ms=0
  const go=(n,make)=>{for(let i=0;i<n;i++)r.record(game(make(i)),ms+=16.7)}
  r.record(game({phase:'serve'}),ms)
  go(40,()=>({phase:'incoming'}))
  go(30,i=>({phase:'incoming',bot:man({swing:.34-i*.01})}))
  go(50,()=>({phase:'incoming'}))
  go(24,i=>({player:man({swing:.46-i*.0125})}))
  go(6,i=>({player:man({swing:.16-i*.0125}),bot:man({swing:.34-i*.01,missed:true})}))
  go(29,()=>({phase:'rest',smashed:true}))
  r.play(game({phase:'rest'}),ms)
  const {clip}=r
  assert.equal(clip.title,'Your smash')
  assert.equal(clip.hitter.z,3)
  assert.equal(clip.strokes.length,1,'the shot before it is shown as well')
  assert.ok(clip.from<clip.setup&&clip.setup<clip.contact)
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
  while(!r.match.rally)run(.1)
  const point=()=>{r.match.award(0,'');run(.8)}
  return {r,run,point}
}
test('every point offers a replay without holding up the next serve',()=>{
  const {r,run,point}=room()
  for(let i=0;i<3;i++){
    point()
    assert.equal(r.frame(0).state.poll.stage,'vote')
    run(6)
    assert.equal(r.poll,null)
    assert.ok(r.match.wait<=0,'served on time')
  }
})
test('a request holds the serve until everyone has watched or skipped',()=>{
  const {r,run,point}=room()
  point()
  assert.ok(r.vote(0,'yes'));assert.ok(!r.vote(7,'yes'));assert.ok(!r.vote(0,'maybe'))
  assert.deepEqual([r.ballot(1).yes,r.ballot(1).count,r.ballot(1).mine,r.ballot(0).mine],[1,2,undefined,true])
  run(3.7);assert.equal(r.poll.stage,'vote','time left to answer')
  r.vote(1,'yes');run(.1)
  assert.equal(r.ballot(0).stage,'play')
  run(3);assert.ok(r.match.wait>0)
  r.vote(0,'done');run(.5);assert.ok(r.poll,'still on for the other player')
  r.vote(1,'done');run(.1);assert.equal(r.poll,null)
  assert.ok(r.match.wait>0);run(1.5);assert.ok(r.match.wait<=0,'the match carries on')
})
test('a refused, tied or abandoned replay never freezes the match',()=>{
  for(const votes of [['yes','no'],['no','no'],['no']]){
    const {r,run,point}=room()
    point()
    votes.forEach((v,i)=>r.vote(i,v))
    run(6)
    assert.equal(r.poll,null);assert.ok(r.match.wait<=0)
  }
  // One player asks, nobody answers, and nobody reports back.
  const {r,run,point}=room()
  point();r.vote(0,'yes');run(4.2)
  assert.equal(r.poll.stage,'play')
  run(20.2);assert.equal(r.poll,null)
  run(1.5);assert.ok(r.match.wait<=0)
})
test('even a serve that nobody returns can be replayed',()=>{
  const r=new Replay();let ms=0
  r.record(game({phase:'serve'}),ms)
  for(let i=0;i<60;i++)r.record(game({phase:'outgoing',online:true,player:man({swing:Math.max(0,.46-i*.0125)})}),ms+=16.7)
  for(let i=0;i<29;i++)r.record(game({phase:'rest',online:true}),ms+=16.7)
  assert.ok(r.play(game({phase:'rest',online:true}),ms))
})
test('up to eight shots are shown first at match speed, and the last one only a little slower',()=>{
  const r=new Replay();let ms=0
  r.record(game({phase:'serve'}),ms)
  // Twelve shots, one every second, from alternating sides.
  const played=[0,2,0,1,3,0,2,3,1,0,2,3]
  for(let n=0;n<12;n++)for(let i=0;i<60;i++){
    const a=man({jump:n===11?.3:0,stroke:played[n],swing:Math.max(0,.46-i*.0125)})
    r.record(game(n%2?{phase:'outgoing',player:a}:{phase:'incoming',bot:a}),ms+=16.7)
  }
  for(let i=0;i<29;i++)r.record(game({phase:'rest',smashed:true}),ms+=16.7)
  assert.ok(r.play(game({phase:'rest',smashed:true}),ms))
  const heard=[],times=[];let view
  while((view=r.view(ms+=16.7))){
    if(view.hit){heard.push(view.hit);times.push(ms)}
  }
  assert.deepEqual(heard.map(h=>h.last),[...Array(8).fill(false),true])
  // Every shot sounds like itself, so a smash on the way there is a smash too.
  assert.deepEqual(heard.map(h=>h.stroke),played.slice(3))
  assert.ok(heard[1].power>.9&&heard[2].power<.8)
  assert.deepEqual(heard.map(h=>h.air),[...Array(8).fill(false),true])
  // One second apart in the match, and in the replay.
  for(let i=1;i<8;i++)assert.ok(Math.abs(times[i]-times[i-1]-1002)<40,'match speed '+i)
  const slow=times[8]-times[7]
  assert.ok(slow>1010&&slow<1200,'a little slower '+slow)
})
test('warm-ups and lessons never offer a replay',()=>{
  for(const o of [{match:false},{tutorial:true}]){
    const r=new Replay(),ms=rally(r,o)
    assert.equal(r.offer(game({phase:'rest',...o}),ms),false)
    assert.equal(r.frames.length,0)
  }
})
test('a replay from the other end swaps the two sides and turns the shuttle around',()=>{
  const at=(x,z)=>({x,z,jump:0})
  const game={score:[3,8],server:0,player:at(.5,4),bot:at(-1,3),partner:{skin:5,player:at(1,5)},friendSkin:7,friendRacket:2,
    p:{x:.4,y:2,z:-3,vx:1,vy:0,vz:-9},path:[{x:1,y:1,z:2}]}
  const seen=otherEnd(game,[1,9],[3,0])
  assert.deepEqual([seen.player,seen.bot],[game.bot,game.player])
  assert.deepEqual([seen.skin,seen.racket,seen.friendSkin,seen.friendRacket],[7,2,1,3])
  assert.equal(seen.rival.skin,5)
  assert.equal(seen.partner,undefined)
  assert.deepEqual([seen.p.x,seen.p.y,seen.p.z,seen.p.vz],[-.4,2,3,9])
  assert.deepEqual(seen.score,[8,3])
  // Doing it twice is where we started.
  const back=otherEnd(seen,[1,9],[3,0])
  assert.deepEqual([back.player,back.skin,back.friendSkin,back.p.z],[game.player,1,7,-3])
})
