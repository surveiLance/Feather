import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {Smooth,Pace} from '../public/smooth.js'
import {Flight,Puppet,share} from '../public/netplay.js'
import {athlete} from '../public/opponent.js'
import {plan} from '../public/physics.js'

// How unevenly the shuttle moves from one picture to the next, as a part of its speed.
function unevenness(hertz,drawn){
  const g=new Practice(false,()=>{},{mode:'match',level:'Hard'}),smooth=new Smooth()
  g.moveAssist=true;g.start()
  let left=0,steps=0,last,before,sum=0,n=0
  for(let i=0;i<hertz*40&&g.phase!=='over';i++){
    if(g.phase==='serve'){if(!g.serviceKey)g.press('i');if(g.charge>=.72)g.release('i')}
    if(g.phase==='incoming'&&g.shot===null&&g.tick>20)g.press('i')
    left+=102/hertz
    const turn=g.path
    while(left>=1){g.step(new Set(['i']));left--;steps++}
    const view=smooth.view(g,steps,left),p={...(drawn?view.p:g.p)}
    const moved=last&&Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z)
    if(['incoming','outgoing'].includes(g.phase)&&g.tick>8&&turn===g.path&&before>.02&&moved!==undefined){sum+=Math.abs(moved-before)/before;n++}
    before=g.tick>6?moved:0
    last=p
  }
  assert.ok(n>200)
  return sum/n
}
test('the shuttle moves evenly on any screen',()=>{
  for(const hertz of [60,90,144]){
    const even=unevenness(hertz,true),rough=unevenness(hertz,false)
    assert.ok(even<.05,hertz+' Hz '+even)
    assert.ok(rough>even*4,'whole steps alone are rough '+rough)
  }
})
test('a picture in between never mixes two strokes or two places',()=>{
  const game=(player,p,phase='incoming')=>({phase,clock:1,tick:0,path:[p],p,player,bot:athlete(0,4)})
  const s=new Smooth(),a=athlete(0,4),b={...athlete(.05,4),stroke:3,swing:.4,duration:.4}
  s.view(game(a,{x:0,y:2,z:3}),1,0)
  const hit=s.view(game(b,{x:0,y:2,z:2.9}),2,.5)
  assert.equal(hit.player.x,.05,'the stroke shows at once')
  assert.equal(hit.player.stroke,3)
  const moved=s.view(game({...b,x:2},{x:0,y:2,z:-3}),3,.5)
  assert.equal(moved.player.x,2)
  assert.equal(moved.p.z,-3,'a new rally starts where it starts')
  s.view(game({...b,x:2.1,swing:.39},{x:0,y:2,z:-3.1}),4,.5)
  const between=s.view(game({...b,x:2.2,swing:.38},{x:0,y:2,z:-3.2}),5,.5)
  assert.ok(Math.abs(between.player.x-2.15)<1e-9)
  assert.ok(Math.abs(between.p.z+3.15)<1e-9)
  assert.equal(between.player.stroke,3)
})
test('a slow device gets a softer picture, and keeps the sharp one when that does not help',()=>{
  const run=slow=>{const got=[],pace=new Pace(v=>got.push(v));for(let i=0;i<1200;i++)pace.see(slow(pace.share));return {got,pace}}
  assert.deepEqual(run(()=>16.7).got,[])
  const weak=run(share=>Math.max(16.7,45*share*share))
  assert.ok(weak.pace.share<1&&weak.pace.rate>45)
  const capped=run(()=>33.3)
  assert.equal(capped.pace.share,1,'a phone saving power stays sharp')
  assert.equal(capped.got.length,2)
})
test('the shuttle reaches the far racket just as the stroke gets here',()=>{
  const path=plan({rise:9},1,-5.5,1,{x:0,y:1.4,z:5})
  for(const [wait,early] of [[0,0],[8,-14],[25,6]]){
    const flight=new Flight(path,wait),hit=Math.round(path.length*.72)+early
    // Their owner says so about a quarter of a second ahead, in a few updates.
    for(let i=0;i<400&&flight.at<hit-30;i++)flight.step()
    for(let left=26;left>0;left--){
      if(left%6===2)flight.meet({hit,left})
      flight.step()
    }
    assert.ok(Math.abs(flight.at-hit)<1.6,'at '+flight.at+' of '+hit)
    for(let i=0;i<8;i++)flight.step()
    assert.ok(flight.at-hit<2.5,'and waits for it a moment')
    for(let i=0;i<400;i++)flight.step()
    assert.ok(flight.done,'but lands when nobody hits it')
  }
  const puppet=new Puppet(athlete(0,4)),a=athlete(0,4)
  a.approach={point:{x:0,y:2,z:4},weight:.5,window:.2,hit:60,left:12}
  puppet.aim(JSON.parse(JSON.stringify(share(a))))
  puppet.step()
  assert.equal(puppet.coming.hit,60)
  assert.ok(Math.abs(puppet.coming.left-11)<1e-6)
})
