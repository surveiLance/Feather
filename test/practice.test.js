import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice,contact} from '../public/practice.js'
import {plan} from '../public/physics.js'

function play(key,input='',x=0){
  const g=new Practice()
  g.player.x=x
  g.press(key)
  const held=new Set(input)
  for(let i=0;i<300&&g.phase==='incoming';i++)g.step(held)
  return g
}
test('one tap returns all four feeds without a held shot button',()=>{
  for(const key of 'jkli'){
    const g=play(key)
    assert.equal(g.phase,'outgoing')
    assert.ok(g.path.at(-1).z<0)
  }
})
test('in-range steering allows small balance steps and controls direction and depth',()=>{
  const left=play('i','a'),right=play('i','d'),straight=play('i')
  assert.ok(left.player.x<0&&right.player.x>0&&right.player.x-left.player.x<.25)
  assert.ok(left.path.at(-1).x<-2 && right.path.at(-1).x>2)
  assert.ok(Math.abs(straight.path.at(-1).x-straight.path[0].x)<.02)
  assert.ok(play('i','w').path.at(-1).z<play('i','s').path.at(-1).z)
})
test('positioning distinguishes clean, stretched and unreachable contacts',()=>{
  assert.equal(play('l').feedback,'Clean')
  assert.equal(play('l','',-1.46).feedback,'Stretched')
  assert.equal(play('l','',-2.6).feedback,'Out of reach')
})
test('late shots and behind-body contact reduce quality',()=>{
  const a=new Practice().player
  const p={x:.45,y:2.45,z:3.45,vy:-2}
  const best=contact(a,p,3,.5)
  assert.ok(contact(a,p,3,0)<best)
  assert.ok(contact(a,{...p,z:4.15},3,.5)<best)
})
test('jump returns to floor and unplayed feeds restart',()=>{
  const g=new Practice()
  g.start()
  g.press(' ')
  g.step(new Set())
  assert.ok(g.player.jump>0)
  for(let i=0;i<310;i++)g.step(new Set())
  assert.equal(g.player.jump,0)
  assert.equal(g.count,2)
})
test('faster feeds allow a short reaction delay and movement from base',()=>{
  for(let i=0;i<6;i++){
    const g=new Practice()
    g.count=i
    g.start()
    for(let t=0;t<200&&g.phase==='incoming';t++){
      const held=new Set()
      if(t>=22 && g.shot===null){
        const dx=g.guide.x-g.player.x,dz=g.guide.z-g.player.z
        if(Math.hypot(dx,dz)<.46)g.press('i')
        else{
          if(Math.abs(dx)>.18)held.add(dx>0?'d':'a')
          if(Math.abs(dz)>.18)held.add(dz>0?'s':'w')
        }
      }
      g.step(held)
    }
    assert.equal(g.phase,'outgoing','feed '+i)
  }
})
test('smashes land in under half a second at default playback',()=>{
  const g=play('l')
  assert.ok((g.path.length-1)/120/.85<.5)
  assert.ok(g.speed>140)
  assert.equal(g.path.at(-1).y,0)
})

test('left-side drops lose precision progressively with reach',()=>{
  const forehand=play('j'),balanced=play('j','',1.6),stretched=play('j','',1.95)
  assert.equal(balanced.stroke,'Backhand')
  assert.equal(play('j','',1.3).stroke,'Around the head','close enough to get around it')
  const depth=g=>-g.path.at(-1).z
  assert.ok(depth(forehand)<depth(balanced))
  assert.ok(depth(stretched)>depth(balanced)+.5)
  assert.equal(play('j','',2).feedback,'Out of reach')
})

test('awkward backhand smashes lose power and angle',()=>{
  const clean=play('l'),awkward=play('l','',1.65)
  assert.ok(awkward.speed<clean.speed*.6)
  assert.ok(awkward.p.vy>clean.p.vy)
})

// A high one to the back, met from a step or so away from the best spot.
function fromBack(key,dx,dz,jump=false){
  const g=new Practice(true)
  g.start()
  g.path=plan({rise:10.5},.6,5.7,1,{x:0,y:1,z:-2});g.p=g.path[0];g.tick=0
  g.player.receiving=false
  g.findGuide()
  const put=()=>Object.assign(g.player,{x:g.guide.x+dx,z:g.guide.z+dz,vx:0,vz:0})
  put()
  while(g.contactTime-g.tick/120>.38)g.step(new Set())
  put()
  g.press(key);if(jump)g.press(' ')
  while(g.phase==='incoming')g.step(new Set())
  return g
}
test('a clear or a drop from the back forgives being a little off, and a full step still costs you',()=>{
  for(const jump of [false,true]){
    for(const [dx,dz] of [[.4,0],[-.4,0],[0,.4],[0,-.4]]){
      const drop=fromBack('j',dx,dz,jump),clear=fromBack('i',dx,dz,jump)
      assert.ok(drop.path.at(-1).z>-1.6,'drop stays short')
      const over=drop.path.find(f=>f.z<=0).y-1.524
      assert.ok(over>0&&over<.2,'and low over the tape: '+over)
      assert.ok(clear.path.at(-1).z<-6,'clear reaches the back')
    }
  }
  assert.ok(fromBack('j',1.2,-.9).quality<fromBack('j',.3,0).quality-.3)
})
test('close enough from the back is close enough, with nobody pulled onto the spot',()=>{
  for(const jump of [false,true])for(const dx of [-.3,.3]){
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'});g.moveAssist=true;g.serve();g.server=1;g.fault='';g.rally=true;g.hits=3
    g.phase='incoming';g.path=plan({rise:9.5},.4,6,1,{x:0,y:1.6,z:-4});g.p=g.path[0];g.tick=0;g.shot=null;g.bot.stroke=0;g.player.receiving=false;g.findGuide()
    const x=g.guide.x+dx
    Object.assign(g.player,{x,z:g.guide.z,vx:0,vz:0})
    while(g.contactTime-g.tick/120>.5)g.step(new Set())
    g.press('i');if(jump)g.press(' ')
    while(g.phase==='incoming')g.step(new Set('i'))
    assert.ok(Math.abs(g.player.x-x)<.06,'it stays put: '+(g.player.x-x))
    assert.ok(g.quality>.9)
  }
})
test('a drop can be met early and pushed deep, and a weak one smashed',()=>{
  const drop=(gap,key)=>{
    const g=new Practice(false,()=>{},{mode:'match',level:'Hard'});g.moveAssist=true;g.serve();g.server=1;g.fault='';g.rally=true
    g.phase='incoming';Object.assign(g.player,{x:0,z:3.5,receiving:true});g.bot.stroke=2
    let lo=-3,hi=9
    for(let i=0;i<16;i++){
      const rise=(lo+hi)/2,t=plan({rise},1.2,1.6,1,{x:-1,y:2.35,z:-5.2}),j=t.findIndex(p=>p.z>0)
      if(t.at(-1).net||t[j].y-1.524<gap)lo=rise
      else{hi=rise;g.path=t}
    }
    g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide()
    while(g.tick<24)g.step(new Set())
    g.press(key)
    while(g.phase==='incoming')g.step(new Set([key]))
    return g
  }
  const net=drop(.1,'j'),push=drop(.1,'k'),kill=drop(.45,'l')
  assert.ok(net.path[0].y>1.25,'nobody waits for it to fall: '+net.path[0].y)
  assert.equal(push.lastShot,'Drive')
  assert.ok(push.path.at(-1).z<-4.5&&!push.path.at(-1).net,'pushed over them')
  assert.equal(kill.lastShot,'Net kill')
})
test('bots answer from the back in different ways',()=>{
  const g=new Practice(false,()=>{},{mode:'match',level:'Hard'}),seen=[]
  for(let i=0;i<200;i++)seen.push(g.vary())
  assert.ok(new Set(seen).size>=6)
  assert.ok(seen.filter((s,i)=>s===seen[i-1]).length<24,'and rarely the same twice in a row')
})
test('a short serve that floats can be driven, a tight one cannot',()=>{
  for(const [charge,driven] of [[.42,false],[.31,true]]){
    const g=new Practice(false,()=>{},{mode:'match',level:'Hard'})
    g.server=1;g.serve();g.serviceKey='j';g.charge=charge;g.serveAim=0
    g.launchServe()
    assert.equal(g.fault,'')
    assert.equal(g.pushable,driven)
    g.press('k')
    while(g.phase==='incoming')g.step(new Set())
    assert.equal(g.lastShot,driven?'Drive':g.lastShot)
    if(driven)assert.ok(g.path.at(-1).z<-3&&!g.path.at(-1).net,'flat and deep')
  }
})
