import test from 'node:test'
import assert from 'node:assert/strict'
import {edge,level0,odds,rating,statNames,statsOf,tuneBot} from '../public/stats.js'
import {levels,skinCount} from '../public/modes.js'
import {Practice} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {Duel} from '../duel.js'
import {best} from '../public/service.js'
import {foeOf,newCup,field} from '../public/cup.js'
import {MatchRoom} from '../match-room.js'

const izo=6,russell=0,lance=1
test('Izo is the best, Russell comes next, and everyone has the rating they were given',()=>{
  const all=Array.from({length:skinCount},(_,i)=>i)
  for(const i of all){
    const s=Object.values(statsOf(i))
    assert.equal(s.length,statNames.length)
    assert.ok(s.every(v=>Number.isInteger(v)&&v>=4&&v<=9),'nobody is hopeless at anything')
  }
  assert.deepEqual(all.map(rating),[88,85,83,80,80,80,90,83,85,80,85])
  assert.ok(Object.values(statsOf(7)).every(v=>v<=statsOf(7).speed)&&statsOf(7).speed===9,'Cima is quick')
  assert.equal(statsOf(2).stamina,9)
  assert.ok(rating(izo)>rating(russell)&&rating(russell)>80)
  assert.equal(new Set(all.map(i=>Object.values(statsOf(i)).join())).size,skinCount,'no two are alike')
  assert.ok(odds(izo,lance)>.6&&odds(izo,lance)<.85&&odds(lance,lance)===.5)
})
test('without a character nothing changes, and stats never teach a bot to kill',()=>{
  for(const l of Object.values(levels)){
    for(const [k,v] of Object.entries(tuneBot(l,level0)))if(typeof v==='number')assert.ok(Math.abs(v-l[k])<1e-9,k)
    for(let i=0;i<skinCount;i++){
      const t=tuneBot(l,edge(i))
      assert.equal(t.kill,l.kill)
      if(!l.kill)assert.ok(!t.hop&&t.hunt<=.24)
    }
  }
  assert.deepEqual(edge(99),level0)
})
test('power, speed and stamina can be felt',()=>{
  const g=skin=>{const g=new Practice(true,()=>{},{mode:'match',level:'Hard',edges:[edge(skin),level0]});g.serve();return g}
  const run=skin=>{const a=g(skin);a.phase='outgoing';a.player.z=5;for(let i=0;i<60;i++)a.move(new Set(['w']));return 5-a.player.z}
  assert.ok(run(4)>run(3)*1.03,'Angie outruns Bianca')
  assert.ok(g(russell).edge.power>0&&g(2).edge.power<0)
  assert.ok(g(9).effort<g(7).effort,'Pao gets less tired than Cima')
})
test('a serve off the bright green is never attacked, by any bot',()=>{
  const middle=k=>(best[k][0]+best[k][1])/2
  for(const level of Object.keys(levels))for(const key of ['i','j'])for(let n=0;n<60;n++){
    const g=new Practice(true,()=>{},{mode:'match',level})
    g.start();g.server=0;g.serve()
    Object.assign(g,{serviceKey:key,charge:middle(key),serveAim:n%3-1})
    g.launchServe()
    assert.equal(g.quality,1)
    for(let i=0;i<400&&g.phase==='outgoing';i++)g.step(new Set())
    if(g.phase==='incoming')assert.ok(g.bot.stroke===0||g.bot.stroke===2,level+' '+key+' '+g.bot.stroke)
  }
  for(const level of ['Hard','Pro'])for(const key of ['i','j'])for(let n=0;n<60;n++){
    const d=new TeamMatch([{id:0,skin:0},{bot:level,skin:1},{bot:level,skin:2},{bot:level,skin:3}])
    d.rally=1;d.wait=0;d.serve()
    Object.assign(d.games[0],{serviceKey:key,charge:middle(key),serveAim:n%3-1})
    d.games[0].launchServe()
    for(let i=0;i<400&&d.shots<2&&d.wait<=0;i++)d.step()
    if(d.shots===2)assert.ok([0,2].includes(d.games[d.hitter].player.stroke),level+' '+key)
  }
})
test('the best two are always in the tournament, and the very best waits for the final',()=>{
  for(let n=0;n<100;n++)for(const you of [lance,izo,russell]){
    const cup=newCup('Hard',you),[a,b]=[izo,russell].filter(i=>i!==you)
    assert.equal(new Set(cup.draw).size,8)
    assert.ok(cup.draw.indexOf(a)>3)
    if(b!==undefined)assert.ok([2,3].includes(cup.draw.indexOf(b)))
    assert.ok(![izo,russell].includes(foeOf(cup)))
  }
})
test('the host can make everyone equal, and a guest hears what their character is good at',()=>{
  const start=stats=>{const r=new MatchRoom({skin:izo,net:true,stats});r.add(1,russell);r.ready(0);r.ready(1);return r}
  const on=start(true)
  assert.deepEqual(on.match.games.map(g=>g.edge),[edge(izo),edge(russell)])
  assert.deepEqual(on.frame(1).state.edge,edge(russell))
  assert.deepEqual(start(false).match.games.map(g=>g.edge),[level0,level0])
  const r=new MatchRoom({skin:izo})
  assert.equal(r.status(0).stats,true)
  assert.ok(r.rules(0,{stats:false})&&!r.rules(1,{stats:true}))
  assert.equal(r.status(0).stats,false)
})
test('the winner of a point can play on at once, and the loser can ask',()=>{
  const room=()=>{const r=new MatchRoom({skin:0,name:'Ana'});r.add(1,1,undefined,0,'Mia');r.ready(0);r.ready(1);const m=r.match;m.wait=0;m.rally=1;m.serve();m.serving=false;m.award(0,'');r.rally=0;return r}
  let r=room()
  assert.deepEqual(r.frame(0).state.skip,{ours:true,asked:false,mine:false,by:''})
  assert.equal(r.frame(1).state.skip.ours,false)
  assert.ok(r.next(1))
  assert.ok(r.match.wait>4,'asking alone changes nothing')
  assert.equal(r.frame(0).state.skip.by,'Mia')
  assert.equal(r.frame(1).state.skip.mine,true)
  assert.ok(r.next(0))
  assert.ok(r.match.wait<1.5&&r.match.wait>1)
  assert.equal(r.frame(0).state.skip,null)
  assert.equal(r.next(0),false,'once is enough')
  // Not while somebody wants to see the point again, or during a last stand.
  r=room();r.poll={id:1,stage:'vote',left:3,votes:new Map([[1,true]]),done:new Set()}
  assert.equal(r.next(0),false)
  r=room();r.match.games[1].player.cheer={kind:'laser',t:1}
  assert.equal(r.next(0),false)
})
test('against bots the next point starts as soon as you ask, and emotes finish quickly',()=>{
  const g=new Practice(false,()=>{},{mode:'match'})
  g.serve();g.award(0,'');g.bot.cheer=null
  const run=n=>{for(let i=0;i<n&&g.phase==='rest';i++)g.step(new Set())}
  run(60)
  assert.ok(g.cheer('faint'))
  run(40)
  assert.ok(g.next()&&!g.next())
  assert.equal(g.cheer('dab'),false)
  run(180)
  assert.equal(g.phase,'serve')
  assert.ok(!g.player.cheer)
  // Bots have no say, so either side of a doubles match can go on.
  const d=new TeamMatch([{id:0,skin:0},{bot:'Easy',skin:1},{bot:'Easy',skin:2},{bot:'Easy',skin:3}])
  d.serve();d.serving=false;d.hitter=1;d.point(1,'')
  for(const i of d.ids)d.games[i].player.cheer=null
  assert.ok(d.next())
  for(let i=0;i<185&&d.wait>0;i++)d.step()
  assert.equal(d.serving,true)
})
