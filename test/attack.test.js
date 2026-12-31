import test from 'node:test'
import assert from 'node:assert/strict'
import {Attack} from '../public/attack.js'
import {court,plan} from '../public/physics.js'
import {Practice} from '../public/practice.js'

const from={x:.4,y:2.5,z:4.2}
function many(o,n=600){
  const attack=new Attack(),shots=[]
  for(let i=0;i<n;i++)shots.push(attack.pick({from,...o}))
  return {shots,part:test=>shots.filter(test).length/n}
}
test('a singles smash goes left, right and at the body, and is never predictable',()=>{
  const {shots,part}=many({rivals:[{x:0,z:3.9}]})
  assert.ok(part(s=>s.x<-1)>.2&&part(s=>s.x>1)>.2&&part(s=>Math.abs(s.x)<.7)>.1)
  assert.ok(shots.filter((s,i)=>i&&s.kind===shots[i-1].kind).length/shots.length<.2)
  assert.ok(shots.every(s=>Math.abs(s.x)<court.singles/2&&s.z<court.length/2&&s.z>1.5))
})
test('a pair standing side by side also gets it down the middle',()=>{
  const side=many({doubles:true,rivals:[{x:-1.4,z:3.8},{x:1.4,z:3.8}]}),mid=s=>Math.abs(s.x)<.5
  assert.ok(side.part(mid)>.15&&side.part(mid)<.5,'middle '+side.part(mid))
  assert.ok(side.part(s=>s.x<-1)>.15&&side.part(s=>s.x>1)>.15)
  assert.ok(side.shots.every(s=>Math.abs(s.x)<court.width/2))
})
test('it hits behind a running player, and weaker bots stay nearer to you',()=>{
  const still=many({rivals:[{x:0,z:3.9}]}),run=many({rivals:[{x:0,z:3.9,vx:4}]})
  assert.ok(run.part(s=>s.x<-1)>still.part(s=>s.x<-1)+.05)
  const gap=skill=>{const {shots}=many({skill,rivals:[{x:0,z:3.9}]});return shots.reduce((a,s)=>a+Math.abs(s.x),0)/shots.length}
  assert.ok(gap(.1)<gap(.4)&&gap(.4)<gap(1))
})

// A high clear from the back that comes down `depth` metres past the net.
function clear(level,depth,{off=0,first='l',lead=.35,jump=true,side,run=false}={}){
  const g=new Practice(true,()=>{},{mode:'match',level})
  g.serve();g.server=1;g.phase='incoming';g.fault='';g.hits=4;g.stamina=false
  g.player.receiving=false
  Object.assign(g.bot,{x:0,z:3.9,homeX:0,home:3.9,stroke:0})
  g.path=plan({rise:9.5},off<0?-1:1,depth,1,{x:0,y:2.3,z:-5})
  g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide()
  const {sits}=g,toward=off<0?'a':'d'
  let pressed=0
  for(let i=0;i<500&&g.phase==='incoming';i++){
    const left=g.contactTime-g.tick/120
    if(left>lead)Object.assign(g.player,{x:g.guide.x-off,z:g.guide.z,vx:run?Math.sign(off)*5:0,vz:0})
    else if(!pressed){g.press(first);pressed=1}
    else if(jump&&pressed===1&&left<lead-.05){g.press(first==='l'?' ':'l');pressed=2}
    g.step(new Set(pressed?[side||toward,...(pressed>1||!jump?['l']:[])]:run?[toward]:[]))
  }
  return {g,sits}
}
test('a jump smash carries you to a shuttle a metre to either side, whichever key comes first',()=>{
  for(const off of [-1.2,-.7,.7,1.2])for(const first of ['l',' '])for(const run of [false,true]){
    const {g}=clear('Hard',5.6,{off,first,run}),name=[off,first,run].join()
    assert.equal(g.phase,'outgoing',name)
    assert.ok(g.leapt,'in the air '+name)
    assert.ok(g.quality>.85,name+' '+g.quality)
  }
})
test('a slow clear that falls short is marked, and worth far more than one from the back line',()=>{
  const rate=(level,depth,n)=>{let won=0;for(let i=0;i<n;i++)won+=!clear(level,depth,{side:i%2?'a':'d',jump:i%4<2}).g.goal;return won/n}
  assert.ok(clear('Hard',4.5).sits&&!clear('Hard',6).sits)
  assert.ok(rate('Hard',4.6,160)>.7)
  // The real gap is about .3. Fewer rallies than this miss .2 by luck now and then.
  assert.ok(rate('Pro',4.6,640)>rate('Pro',6,640)+.2)
})
test('bots leave a clear short now and then, the better ones less often',()=>{
  const short=level=>{
    let clears=0,sits=0
    for(let i=0;i<1200;i++){
      const g=new Practice(true,()=>{},{mode:'match',level})
      g.serve();g.server=1;g.hits=3+i%8;g.lastShot='Clear';g.quality=.9
      Object.assign(g.player,{x:.5,z:3.8})
      g.start({x:.3,y:2.4,z:-5})
      if(g.bot.stroke)continue
      clears++;sits+=g.sits
    }
    return sits/clears
  }
  const [normal,pro]=['Normal','Pro'].map(short)
  assert.ok(normal>pro&&pro>.1&&normal<.65,normal+' '+pro)
})
