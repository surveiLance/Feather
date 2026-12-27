import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {SoloDoubles} from '../public/doubles.js'
import {pose} from '../public/motion.js'
import {restTime,readyTime,walkTime,seconds,sad,glad,poses,react} from '../public/celebrate.js'
import {emoteIds,emotes,emoteDefaults,collections,validEmotes,equip,fillWheel,placeAt} from '../public/emotes.js'
import {finishes,optionsFor} from '../public/finale.js'

test('each celebration moves the arms smoothly and ends on its own',()=>{
  const tips={},quick={throw:.36,siu:.3,dab:.25,bow:.2}
  for(const id of emoteIds){
    const g=new Practice(false,()=>{},{mode:'match'})
    assert.equal(g.cheer(id),false,'only between points')
    g.phase='rest'
    for(let i=0;i<40;i++)g.afterPoint(new Set())
    assert.equal(g.cheer(id),true)
    let before,high=0
    for(let i=0;i<seconds[id]*120+30;i++){
      g.afterPoint(new Set())
      const p=pose(g.player,g.clock)
      if(before)for(const k of ['tip','hand','freeHand'])
        assert.ok(Math.hypot(...p[k].map((v,j)=>v-before[k][j]))<(quick[id]||.13),id+' '+k+' at '+i)
      before=p
      high=Math.max(high,g.player.jump)
      if(i===70)tips[id]=[p.tip,p.freeHand]
    }
    assert.equal(g.player.cheer,null)
    assert.equal(high>.15,!!emotes[id].leap,id)
  }
  assert.ok(tips.roar[0][1]>tips.pump[0][1]+.7,'racket up for the roar, down for the fist pump')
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
  assert.ok([...sad,'shrug'].includes(kinds[1]))
  assert.ok(!sad.includes(kinds[0])&&!sad.includes(kinds[2]))
  // The usual break.
  for(const i of [1,3])d.games[i].player.cheer={kind:'roar',t:-.2}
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

test('the wheel always holds eight different emotes, and every emote has a place in the locker',()=>{
  assert.deepEqual(collections.flatMap(c=>c[1]).sort(),[...emoteIds].sort())
  assert.ok(validEmotes(emoteDefaults))
  const seven=emoteDefaults.slice(1)
  for(const bad of [null,['small'],seven,[...seven,'small'],[...seven,'nope'],[...seven,'constructor']])assert.equal(validEmotes(bad),false)
  assert.deepEqual(equip(emoteDefaults,0,'dab'),['dab',...seven])
  assert.equal(equip(emoteDefaults,0,'small').join(),['small',...seven.slice(0,-1),'roar'].join(),'they swap')
})
test('three emotes saved before the wheel keep their place on it',()=>{
  const old=fillWheel(['dab','cry','siu'])
  assert.deepEqual(old.slice(0,3),['dab','cry','siu'])
  for(const saved of [old,null,'x',['nope',4,'roar','roar'],emoteIds])assert.ok(validEmotes(fillWheel(saved)),String(saved))
  assert.deepEqual(fillWheel(old),old)
  // One that is no longer around leaves its place to another. The rest stay put.
  assert.deepEqual(fillWheel(['laser','siu','griddy','guitar','sixseven','cry','chicken','small']),emoteDefaults)
  assert.deepEqual(fillWheel(['dab','siu','griddy','laser','cry','chicken','small','roar']),['dab','siu','griddy','guitar','cry','chicken','small','roar'])
})
test('the last stand is only for the winners at the end of a match',()=>{
  const g=new Practice(false,()=>{},{mode:'match'})
  g.serve();g.award(0,'');g.bot.cheer=null
  assert.equal(g.cheer('laser'),false)
  assert.equal(g.cheer('dab'),true)
  assert.ok(![...emoteIds,...poses,...glad,...sad].includes('laser'))
  const bots=Array.from({length:200},(_,i)=>{const a={};react(a,i%2===0,i%3===0);return a.cheer.kind})
  assert.ok(!bots.includes('laser'))
  for(const n of [1,2])assert.ok(optionsFor(n).some(id=>finishes[id].fx==='laser'))
  assert.equal(finishes.laser.act(1).kind,'laser')
})
test('directions point at the places clockwise from the top',()=>{
  assert.deepEqual([[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]].map(d=>placeAt(...d)),[0,1,2,3,4,5,6,7])
  assert.equal(placeAt(-.1,-1),0)
})
test('an emote picked late still plays to the end, and looking at the wheel holds the serve against bots',()=>{
  const g=new Practice(false,()=>{},{mode:'match'})
  g.serve();g.award(0,'');g.bot.cheer=null
  const run=n=>{for(let i=0;i<n;i++)g.step(new Set())}
  run(250)
  assert.equal(g.cheer('faint'),true)
  let steps=0
  while(g.player.cheer&&g.phase==='rest'){run(1);steps++}
  assert.equal(g.phase,'rest')
  assert.ok(steps/120>seconds.faint-.1,'not rushed: '+steps/120)
  assert.ok(g.wait>walkTime-.1)
  assert.equal(g.cheer('dab'),false,'no second one on top')
  while(g.phase==='rest')run(1)
  g.award(0,'');g.bot.cheer=null
  g.choosing=true
  run(1200)
  assert.equal(g.phase,'rest','the bot waits')
  g.choosing=false
  assert.equal(g.cheer('dab'),true)
  // Doubles against bots works the same way.
  const d=new SoloDoubles({level:'Normal',partner:'Normal'},()=>{},{skins:[0,1],rackets:[0,1]},{})
  d.start();d.match.serve();d.match.serving=false;d.match.hitter=0;d.match.point(0,'')
  d.choosing=true
  for(let i=0;i<1200;i++)d.step(new Set())
  assert.ok(d.match.wait>walkTime,'everyone waits')
  d.choosing=false
  assert.equal(d.cheer('dab'),true)
})
