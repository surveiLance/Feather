import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice,contact} from '../public/practice.js'
import {plan} from '../public/physics.js'
import {advanceFeet,strokePhase} from '../public/footwork.js'
import {legLength,pose,within} from '../public/motion.js'
import {SoloDoubles} from '../public/doubles.js'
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

test('legs stay as long as they are, also in a lunge at the net in doubles',()=>{
  const thigh=[.1,.7,0],long=within(thigh,[1.1,.1,-.6])
  assert.ok(Math.abs(Math.hypot(...long.map((v,i)=>v-thigh[i]))-legLength)<1e-9)
  assert.deepEqual(within(thigh,[.2,.1,-.2]),[.2,.1,-.2],'a leg that reaches is left alone')
  // The same rallies every time, before the drawing brings anything in.
  const real=Math.random
  let legs=0,stretched=0,seed=5
  Math.random=()=>(seed=seed*16807%2147483647)/2147483647
  try{
    for(let game=0;game<4;game++){
      const d=new SoloDoubles({level:'Hard',partner:'Hard'},()=>{},{skins:[0,1],rackets:[0,1]},{target:21})
      d.start()
      for(let n=0;n<30000&&!d.match.over;n++){
        const m=d.match,g=m.games[0]
        if(g.phase==='serve'&&m.server===0){if(!g.serviceKey)d.press('j');else if(g.charge>.5)d.release('j')}
        d.step(new Set)
        if(n%4)continue
        for(const i of m.ids.slice(1)){
          const a=m.games[i].player
          if(a.z>3||!a.feet||a.jump)continue
          const b=pose(a,n/120)
          for(const f of a.feet){
            legs++
            stretched+=Math.hypot(f.x-a.x-b.shift-f.i*.096*Math.cos(b.hipYaw),.096+f.lift-b.hip,f.z-a.z-f.i*.096*Math.sin(b.hipYaw))>legLength*1.15
          }
        }
      }
    }
  }finally{Math.random=real}
  assert.ok(legs>3000,legs+' legs seen')
  assert.ok(stretched/legs<.0035,(100*stretched/legs).toFixed(2)+'% far too long')
})
test('a split that starts during the last one does not throw the feet back',()=>{
  const g=facing(0,5),a=g.player
  Object.assign(a,{vx:3,split:0})
  const move=()=>{const was=a.feet?.map(f=>f.x);a.x+=a.vx/120;advanceFeet(a,1/120);a.split+=1/120;return was?Math.max(...a.feet.map((f,i)=>Math.abs(f.x-was[i]))):0}
  for(let i=0;i<11;i++)move()
  a.split=0
  assert.ok(Math.max(...Array.from({length:6},move))<.12)
})
