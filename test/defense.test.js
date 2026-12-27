import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {pose} from '../public/motion.js'

const idle=new Set()
function advance(g,steps,keys=idle){
  for(let i=0;i<steps;i++)g.step(keys)
}
function hit(g,keys=idle){
  for(let i=0;i<220&&g.phase==='incoming';i++)g.step(keys)
  assert.equal(g.phase,'outgoing')
}

test('a queued shot allows a chase, and Shift runs to the other side for a backhand',()=>{
  const g=new Practice()
  g.player.x=2.1
  g.press('l')
  advance(g,30,new Set('a'))
  assert.ok(g.player.x<1.35)
  const close=new Practice()
  close.press('l')
  advance(close,26,new Set('a'))
  assert.ok(close.player.reverse!==true&&close.player.x<close.spot.x+.2,'overhead without Shift')
  const other=new Practice()
  other.player.x=1.2
  other.press('l')
  hit(other,new Set(['l','a','shift']))
  assert.equal(other.stroke,'Backhand')
  assert.ok(other.player.x>other.path[0].x+.3,'to the right of the shuttle')
  assert.equal(other.aim.x,-1,'the direction keys only aim')
})
test('Shift turns you for a backhand while running left, and never while running right',()=>{
  const g=new Practice();g.start()
  g.player.x=2.2
  advance(g,45,new Set(['a','shift']))
  assert.ok(g.player.primed&&g.player.turn>.5&&g.player.back>.9,'turned on the run '+g.player.turn)
  g.press('i')
  hit(g,new Set(['i','a','shift']))
  assert.equal(g.stroke,'Backhand','the shot picked then is one')
  for(const [x,key] of [[-.8,'d'],[2.2,'d'],[2.2,'']]){
    const other=new Practice();other.start()
    other.player.x=x
    advance(other,45,new Set([key,'shift']))
    assert.ok(!other.player.primed&&Math.abs(other.player.turn)<.4,x+key)
  }
  // Let go, and it is an ordinary overhead again.
  const back=new Practice();back.start()
  back.player.x=2.2
  advance(back,30,new Set(['a','shift']))
  advance(back,40,new Set('a'))
  assert.ok(!back.player.primed&&back.player.turn<.45,back.player.turn)
})
test('a net shot pressed on the run waits for a clean contact',async()=>{
  const {plan}=await import('../public/physics.js')
  for(const z of [3.6,2.8])for(const at of [.3,.45]){
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'})
    g.serve();g.server=1;g.fault='';g.rally=true;g.hits=3;g.phase='incoming'
    let rise=2.5
    do g.path=plan({rise:rise+=.15},-1.8,1.2,1,{x:-.2,y:.95,z:-1.3});while(g.path.at(-1).net)
    g.p=g.path[0];g.tick=0;g.shot=null;g.bot.stroke=2
    Object.assign(g.player,{x:.4,z,vx:0,vz:0,receiving:true,serviceSide:0});g.findGuide()
    while(g.phase==='incoming'){
      const on=g.tick/120>=at
      if(on&&g.shot===null)g.press('j')
      g.step(new Set([...(on?['j']:[]),'a','w']))
    }
    assert.equal(g.phase,'outgoing')
    assert.ok(g.quality>.75,z+' '+at+' '+g.quality)
  }
})
test('a running jump carries at most 60 cm and a queued smash meets the shuttle near the apex',()=>{
  const g=new Practice()
  const left=new Set('a')
  // Nothing to hit, so it is only a hop.
  g.press('i')
  hit(g)
  g.player.recovery=null
  advance(g,24,left)
  const start=g.player.x
  g.press(' ')
  advance(g,62,left)
  assert.equal(g.player.jump,0)
  assert.ok(start-g.player.x<.6)
  const events=[]
  const jump=new Practice(false,(...args)=>events.push(args))
  jump.press('l')
  jump.press(' ')
  hit(jump,left)
  assert.ok(jump.player.jump>.3&&jump.player.jump<.34)
  assert.ok(events.some(([kind,,far,shot,,,air])=>kind==='hit'&&!far&&shot===3&&air))
})

test('clean overhead drop stays low over the net',()=>{
  const g=new Practice()
  g.press('j')
  hit(g)
  const tape=g.path.find(p=>p.z<0)
  assert.ok(tape.y>1.52&&tape.y<1.69)
  assert.ok(Math.max(...g.path.map(p=>p.y))-g.p.y<.09)
})

test('defending a smash offers either a short block or an upward backhand lift',()=>{
  function receive(key){
    const g=new Practice(true,()=>{},{level:'Hard'})
    g.press('i')
    const random=Math.random
    Math.random=()=>.3
    for(let i=0;i<320&&g.count<2;i++)g.step(idle)
    Math.random=random
    assert.equal(g.bot.stroke,3)
    advance(g,16)
    g.press(key)
    hit(g)
    assert.equal(g.stroke,'Backhand')
    const at=pose(g.player,g.clock)
    assert.ok(at.hand[1]<1.24&&at.tip[0]<-.45)
    const depth=-g.path.at(-1).z
    advance(g,14)
    return {depth,height:pose(g.player,g.clock).tip[1]}
  }
  const block=receive('j'),lift=receive('i')
  assert.ok(block.depth>0&&block.depth<1.1)
  assert.ok(lift.depth>5.4&&lift.height>block.height+.16)
})

test('run diagonally into a left drop after queuing a net shot',t=>{
  // The bot drops here, not the surprise drive it sometimes plays.
  t.mock.method(Math,'random',()=>.9)
  const g=new Practice(true)
  Object.assign(g.player,{x:.55,z:4.55})
  g.hits=2
  g.quality=.93
  g.start({x:.45,y:2.29,z:-4.7})
  assert.equal(g.bot.stroke,2)
  advance(g,14)
  g.press('j')
  for(let i=0;i<160&&g.phase==='incoming';i++){
    const keys=new Set()
    if(g.player.x>g.guide.x+.22)keys.add('a')
    if(g.player.z>g.guide.z+.22)keys.add('w')
    g.step(keys)
  }
  assert.equal(g.phase,'outgoing')
  assert.equal(g.stroke,'Backhand')
  assert.ok(g.player.z<2&&g.player.x<0)
  assert.ok(g.path.at(-1).z<0&&g.path.at(-1).z>-.96)
})

test('a timed defensive tap helps cover a nearby smash but cannot reach across court',()=>{
  for(const key of ['j','i']){
    for(const x of [.9,2.9]){
      const g=new Practice(false,()=>{},{mode:'trainer',shots:['Smash'],level:'Normal'})
      g.player.x=x
      g.start()
      advance(g,24)
      g.press(key)
      g.release(key)
      assert.equal(g.defenseAssist,1)
      for(let t=0;t<120&&g.phase==='incoming';t++)g.step(idle)
      if(x>2)assert.equal(g.phase,'rest')
      else{
        assert.equal(g.phase,'outgoing')
        const end=g.path.at(-1)
        assert.ok(!end.net&&end.z<0)
        assert.ok(key==='j'?end.z> -1.4:end.z< -5)
      }
    }
  }
})

test('a single late tap chases a net shot without holding forward',()=>{
  for(const key of ['j','i']){
    const g=new Practice(false,()=>{},{mode:'trainer',shots:['Net shot'],level:'Normal'})
    g.player.x=1.45
    g.start()
    advance(g,89)
    g.press(key)
    g.release(key)
    hit(g)
    assert.ok(g.player.z<2.5)
    assert.ok(g.path.at(-1).z<0)
  }
})
