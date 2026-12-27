import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice,contact} from '../public/practice.js'
import {plan} from '../public/physics.js'
import {strokePhase} from '../public/footwork.js'
import {pose} from '../public/motion.js'
import {athlete,track,intercept} from '../public/opponent.js'
import {levels} from '../public/modes.js'

// Somebody in a rally with a shuttle on its way to x,z.
function facing(x,z,{rise=9,stroke=0,me=[0,3.9],receiving=false}={}){
  const g=new Practice(true,()=>{},{mode:'match',level:'Hard'})
  g.serve();g.server=1;g.fault='';g.hits=4;g.phase='incoming'
  g.path=plan({rise},x,z,1,{x:0,y:2.3,z:-5.4});g.p=g.path[0];g.tick=0;g.shot=null
  g.bot.stroke=stroke
  Object.assign(g.player,{x:me[0],z:me[1],vx:0,vz:0,split:0,poised:false,await:0,serviceSide:0,receiving})
  g.findGuide()
  return g
}
const speed=a=>Math.hypot(a.vx,a.vz)

test('a dash to the net builds up and is never faster than a real run',()=>{
  for(const x of [-2,0,2]){
    const g=facing(x,1.5,{rise:3.6,stroke:2,receiving:true})
    g.moveAssist=true
    let top=0,first=null
    while(g.phase==='incoming'){
      if(g.tick===20)g.press('j')
      g.step(new Set(g.shot===null?[]:['j']))
      top=Math.max(top,speed(g.player))
      if(g.tick===26)first=speed(g.player)
    }
    assert.equal(g.phase,'outgoing')
    assert.ok(g.quality>.8,'and it is still a clean net shot: '+g.quality)
    assert.ok(first<3.5,'after a twentieth of a second: '+first)
    assert.ok(top<6.7,'top speed '+top)
  }
})

test('a jump smash drifting backwards is slower than one from under the shuttle',()=>{
  const smash=back=>{
    const g=facing(0,5.6)
    const at=g.guide.z-(back?1.15:0)
    Object.assign(g.player,{x:g.guide.x,z:at});g.moveAssist=true
    let pressed=0
    while(g.phase==='incoming'){
      const left=g.contactTime-g.tick/120
      if(left>.44){g.player.x=g.guide.x;g.player.z=at;g.player.vx=g.player.vz=0}
      if(left<=.42&&!pressed){g.press('l');pressed=1}else if(pressed===1){g.press(' ');pressed=2}
      g.step(new Set(pressed?['l',...(back?['s']:[])]:[]))
    }
    assert.ok(g.leapt)
    return g.path.length/120
  }
  assert.ok(smash(true)>smash(false)*1.12)
})

test('deep on the other side it is hit above the head, leaning over with the racket leg out',()=>{
  for(const lefty of [false,true]){
    const s=lefty?-1:1,g=facing(-1.8*s,5.7)
    g.player.lefty=lefty;g.findGuide();g.moveAssist=true
    // The body stays on the near side of the shuttle.
    assert.ok((g.guide.x-g.spot.x)*s>0)
    while(g.phase==='incoming'){
      if(g.tick===24)g.press('i')
      g.step(new Set(g.shot===null?[]:['i']))
    }
    assert.ok(g.quality>.85,'clean: '+g.quality)
    assert.equal(g.player.back<.2,true,'not a backhand')
    assert.ok(strokePhase({...g.player,hitOffset:[g.player.hitOffset[0]*s,...g.player.hitOffset.slice(1)]}).above>.8)
    const p=pose(lefty?{...g.player,lefty:false,hitOffset:[-g.player.hitOffset[0],...g.player.hitOffset.slice(1)],x:-g.player.x,vx:-g.player.vx}:g.player,g.clock)
    assert.ok(p.lean<-.1,'leans over: '+p.lean)
  }
  // In front of the racket shoulder is just as good as ever, and so is a chosen backhand.
  const me={x:-2.2,z:5,vx:0,vz:0,jump:0}
  assert.ok(contact(me,{x:-1.76,y:2.45,z:4.66,vy:-3},0,.5)>.9)
  assert.ok(contact({...me,x:-1.7},{x:-1.76,y:2.45,z:4.66,vy:-3},0,.5)>.9)
  // On the racket side nothing changed: right above the head is too close.
  assert.ok(contact({...me,x:1.82},{x:1.76,y:2.45,z:4.66,vy:-3},0,.5)<.8)
})

test('a bot with time to spare arrives as it hits instead of sprinting and waiting',()=>{
  const bot=athlete(0,3.7);bot.level=levels.Hard
  const path=plan({rise:9},1.6,-5.6,1,{x:0,y:2.3,z:5.4}),goal=intercept(path,bot)
  assert.ok(goal)
  let top=0,still=0
  for(let i=0;i<goal.i;i++){
    track(bot,goal,i,false)
    top=Math.max(top,speed(bot))
    if(i>30&&goal.i-i>28&&speed(bot)<.6)still++
  }
  assert.ok(Math.hypot(bot.x-goal.x,bot.z-goal.z)<.12,'it is there in time')
  assert.ok(top<levels.Hard.run-.8,'without a full sprint: '+top)
  assert.ok(still<8,'and without standing around: '+still)
})
