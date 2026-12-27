import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {SoloDoubles} from '../public/doubles.js'
import {pose} from '../public/motion.js'
import {restTime,readyTime,walkTime,seconds,sad,stands,react} from '../public/celebrate.js'
import {emoteIds,emotes,emoteDefaults,collections,validEmotes,equip,fillWheel,placeAt,standGap} from '../public/emotes.js'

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
  // The usual break, without a last stand holding it open.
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
  assert.equal(equip(emoteDefaults,0,'small').join(),['small',...seven.slice(0,-1),'laser'].join(),'they swap')
})
test('three emotes saved before the wheel keep their place on it',()=>{
  const old=fillWheel(['dab','cry','laser'])
  assert.deepEqual(old.slice(0,3),['dab','cry','laser'])
  for(const saved of [old,null,'x',['nope',4,'roar','roar'],emoteIds])assert.ok(validEmotes(fillWheel(saved)),String(saved))
  assert.deepEqual(fillWheel(old),old)
  // The wheel from before 6 7 is replaced only when nobody touched it.
  const before=['laser','siu','griddy','guitar','cry','chicken','small','roar']
  assert.deepEqual(fillWheel(before),emoteDefaults)
  assert.ok(emoteDefaults.includes('sixseven'))
  assert.deepEqual(fillWheel(equip(before,1,'dab')),equip(before,1,'dab'))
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
test('a last stand holds everyone and the next serve, then play goes on',()=>{
  const g=new Practice(false,()=>{},{mode:'match'})
  g.serve()
  g.award(0,'')
  g.bot.cheer=null
  for(let i=0;i<240;i++)g.step(new Set())
  assert.equal(g.cheer('laser'),true)
  for(let i=0;i<60;i++)g.step(new Set(['w']))
  assert.equal(g.cheer('dab'),false,'nobody interrupts it')
  const at=[g.player.x,g.player.z,g.bot.x,g.bot.z]
  let steps=60
  while(g.player.cheer){
    g.step(new Set(['w','a']))
    steps++
    assert.equal(g.phase,'rest')
  }
  assert.ok(Math.abs(steps/120-seconds.laser)<.05)
  assert.ok(Math.hypot(g.player.x-at[0],g.player.z-at[1])<.3&&Math.hypot(g.bot.x-at[2],g.bot.z-at[3])<.3,'nobody walks off')
  assert.ok(g.wait>walkTime-.05,'time to walk back')
  while(g.phase==='rest')g.step(new Set())
  assert.equal(g.phase,'serve')
  const d=new TeamMatch([{id:0,skin:0},{bot:'Normal',skin:1},{bot:'Normal',skin:2},{bot:'Normal',skin:0}])
  d.serve();d.serving=false;d.hitter=0;d.point(0,'')
  for(const i of d.ids)d.games[i].player.cheer=null
  assert.equal(d.games[0].cheer('laser'),true)
  for(let i=0;i<60;i++)d.step()
  assert.equal(d.games[1].cheer('dab'),false)
  assert.equal(d.games[1].cheer('laser'),true,'anyone can join in')
  for(let i=0;i<120;i++)d.step()
  assert.equal(stands(d.ids.map(i=>d.games[i].player)).length,2,'both at once')
  while(d.games[1].player.cheer)d.step()
  assert.equal(d.games[0].player.cheer,null)
  assert.ok(d.wait>walkTime-.05,'the serve waits for the last one')
})

test('each player gets one last stand every four points, whatever the others do',()=>{
  const d=new TeamMatch([{id:0,skin:0},{id:1,skin:1},{id:2,skin:2},{id:3,skin:3}])
  const point=()=>{d.serve();d.serving=false;d.hitter=0;d.point(0,'');for(const i of d.ids)d.games[i].player.cheer=null}
  const [a,b]=d.games
  point()
  assert.equal(a.cheer('laser'),true)
  assert.equal(d.state(0).recharge,standGap)
  a.player.cheer=null
  assert.equal(a.cheer('laser'),false,'not twice after one point')
  for(let left=standGap-1;left>0;left--){
    point()
    assert.equal(d.state(0).recharge,left)
    assert.equal(a.cheer('laser'),false)
    assert.equal(d.state(1).recharge,0,'nobody else has to wait')
  }
  assert.equal(b.cheer('laser'),true)
  point()
  assert.equal(a.cheer('laser'),true,'ready again')
  assert.equal(b.cheer('laser'),false)
  // The same against bots, and a new match starts fresh.
  const g=new Practice(false,()=>{},{mode:'match'})
  for(let i=0;i<=standGap;i++){
    g.serve();g.award(0,'');g.bot.cheer=null
    assert.equal(g.cheer('laser'),i%standGap===0,'after point '+(i+1))
    g.player.cheer=null
  }
  assert.equal(new Practice(false,()=>{},{mode:'match'}).recharge,0)
  // Bots keep to it too.
  const log={played:3},never=Array.from({length:400},()=>{const p={};react(p,true,false,.999,log);return p.cheer.kind})
  assert.equal(never.filter(k=>k==='laser').length,1)
})
