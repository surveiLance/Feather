import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {plan,smashDepth} from '../public/physics.js'

// One smash off a high feed that would land `depth` metres past the net.
function smash(level,{depth,side='a',jump=false,bot=[0,3.9],wide=0}){
  const g=new Practice(true,()=>{},{mode:'match',level})
  g.serve();g.server=1;g.phase='incoming';g.fault='';g.hits=2;g.moveAssist=true;g.stamina=false
  Object.assign(g.player,{x:.3,z:Math.min(5.6,depth+.2),receiving:false})
  Object.assign(g.bot,{x:bot[0],z:bot[1],homeX:bot[0],home:bot[1],stroke:0})
  if(g.pro)g.pro.position=()=>{} // stay where the test put it
  if(g.pro)g.pro.wide=wide
  g.path=plan({rise:9.5},.5,depth,1,{x:0,y:1.2,z:-4})
  g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide()
  g.press('l');if(jump)g.press(' ')
  const held=new Set(['l',side])
  for(let i=0;i<400&&g.phase==='incoming';i++)g.step(held)
  const end=g.path.at(-1)
  assert.equal(g.phase,'outgoing')
  assert.ok(!end.net,'a clean smash clears the net')
  return {past:-end.z,time:g.path.length/120,speed:g.speed,back:!!g.goal,game:g}
}
// How often it comes back.
const rate=(level,shot,n=260)=>{let back=0;for(let i=0;i<n;i++)back+=smash(level,{...shot,side:i%2?'a':'d'}).back;return back/n}

test('the closer to the net you smash, the shorter and steeper it lands',()=>{
  const [close,front,mid,back]=[1.6,2.6,3.8,6].map(depth=>smash('Hard',{depth}))
  assert.ok(close.past<2.2,'a kill at the net drops in front: '+close.past)
  assert.ok(close.past<front.past&&front.past<mid.past&&mid.past<=back.past+.01)
  assert.ok(close.time<back.time*.6)
  assert.ok(smashDepth({y:2.7,z:2})<smashDepth({y:2.4,z:2}),'higher is steeper')
  assert.ok(smashDepth({y:1.8,z:2})>smashDepth({y:2.4,z:2}),'a low one has to get over the tape')
})
test('a jump smash is steeper and at least as fast as a standing one',()=>{
  for(const depth of [2.4,4,6]){
    const stand=smash('Hard',{depth}),jump=smash('Hard',{depth,jump:true})
    assert.ok(jump.time<=stand.time,depth+': '+jump.time+' '+stand.time)
    assert.ok(jump.past<=stand.past+.01)
  }
})
test('a jump clear is hit a little harder than a standing one',()=>{
  const clear=jump=>{
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'})
    g.serve();g.server=1;g.phase='incoming';g.fault='';g.hits=2;g.moveAssist=true;g.stamina=false
    Object.assign(g.player,{x:.3,z:4.2,receiving:false})
    g.path=plan({rise:9.5},.5,4,1,{x:0,y:1.2,z:-4});g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide()
    g.press('i');if(jump)g.press(' ')
    for(let i=0;i<400&&g.phase==='incoming';i++)g.step(new Set(['i']))
    assert.equal(g.player.jumpedAtHit,jump)
    return g.path.launch.at(-1)
  }
  const gain=clear(true)/clear(false)
  assert.ok(gain>1.05&&gain<1.25,String(gain))
})
test('a Pro gets more smashes back than Hard, but nowhere near all of them',()=>{
  // A jump smash from the back into a corner, the hardest one to get back.
  const far={depth:6,jump:true},pro=rate('Pro',far),hard=rate('Hard',far)
  assert.ok(pro>hard+.15,pro+' '+hard)
  assert.ok(pro>.2&&pro<.9,'from the back: '+pro)
  const kill=rate('Pro',{depth:1.8})
  assert.ok(kill<.2,'at the net: '+kill)
  // Only somebody already standing there has a chance.
  let near=0
  for(let i=0;i<200;i++)near+=smash('Pro',{depth:1.8,side:'a',bot:[1.5,2.3]}).back
  assert.ok(near/200>kill+.2,'close by: '+near/200)
})
test('a Pro never reaches further than a racket and a lunge',()=>{
  let met=0
  for(let i=0;i<300;i++){
    const {game:g,back}=smash('Pro',{depth:3+i%4,side:i%2?'a':'d'})
    if(!back)continue
    let was
    for(let n=0;n<200&&g.phase==='outgoing';n++){was=[-g.path[Math.min(g.tick+1,g.path.length-1)].x-g.bot.x,-g.path[Math.min(g.tick+1,g.path.length-1)].z-g.bot.z];g.step(new Set())}
    if(g.phase!=='incoming')continue
    met++
    assert.ok(Math.hypot(...was)<1.6,'reached '+Math.hypot(...was))
  }
  assert.ok(met>60,met+' smashes met')
})
test('a Pro learns the side you keep smashing to',()=>{
  const {pro}=new Practice(true,()=>{},{mode:'match',level:'Pro'})
  const g=smash('Pro',{depth:6}).game
  for(let i=0;i<6;i++)g.pro.defend(g.path,g.bot,{speed:g.speed,quality:1})
  assert.equal(Math.abs(g.pro.habit),1)
  assert.equal(pro.habit,0)
  assert.equal(new Practice(true,()=>{},{mode:'match',level:'Hard'}).pro,null)
})
test('a Pro starts to wait for the lines if that is all you hit, and is then open at the body',()=>{
  const far={depth:4.2,jump:true}
  const after=(wide,shot,n=400)=>{let back=0;for(let i=0;i<n;i++)back+=smash('Pro',{...shot,side:i%2?'a':'d',wide}).back;return back/n}
  const fresh=after(0,far),warned=after(.9,far)
  assert.ok(warned>fresh+.2,fresh+' '+warned)
  assert.ok(warned<.95,'there is still a way through: '+warned)
  assert.ok(after(.9,{depth:1.8})<.2,'a kill at the net stays a kill')
  const {pro,path,bot,speed}=smash('Pro',{depth:6}).game
  for(let i=0;i<8;i++)pro.defend(path,bot,{speed,quality:1})
  assert.ok(pro.wide>.7)
})
test('a whole match against a Pro finishes',()=>{
  const g=new Practice(true,()=>{},{mode:'match',level:'Pro',target:11});g.beginner=true;g.start()
  // Rallies against a Pro can run very long, so leave plenty of room.
  for(let i=0;i<120*60*60&&g.phase!=='over';i++){
    if(g.phase==='serve'&&!g.serviceKey)g.press(' ')
    if(g.phase==='incoming'&&g.shot===null&&g.contactTime-g.tick/120<.35)g.press(' ')
    g.step(new Set())
    assert.ok(Number.isFinite(g.bot.x)&&Number.isFinite(g.p.y))
  }
  assert.equal(g.phase,'over')
})
test('a Legend gets more back than a Pro, slips up less and lasts longer, but can be beaten',()=>{
  const far={depth:6,jump:true},legend=rate('Legend',far),pro=rate('Pro',far)
  assert.ok(legend>pro+.04,legend+' '+pro)
  const kill=rate('Legend',{depth:1.8})
  assert.ok(kill<.6,'a real kill still wins the point '+kill)
  const tired=level=>{const {legs}=new Practice(true,()=>{},{mode:'match',level});for(let i=0;i<14;i++)legs.hit({smash:true});return legs.tired}
  assert.ok(tired('Legend')<tired('Pro')*.5)
  assert.ok(tired('Legend')>=0)
})
// A player who clears everything back. How many of those come down again as a smash?
function smashed(level,clears=260){
  const g=new Practice(false,()=>{},{mode:'match',level,target:99});g.moveAssist=true;g.start()
  let was='',n=0,hit=0
  for(let i=0;i<120*60*30&&n<clears&&g.phase!=='over';i++){
    if(g.phase==='serve'){if(!g.serviceKey)g.press('i');if(g.charge>=.72)g.release('i')}
    if(g.phase==='incoming'&&was==='outgoing'&&g.lastShot==='Clear'&&g.path[0].z<-3.4){n++;if(g.bot.stroke===3)hit++}
    if(g.phase==='incoming'&&g.shot===null&&g.tick>20)g.press('i')
    was=g.phase
    g.step(new Set(['i']))
  }
  assert.ok(n>=clears,n+' clears')
  return hit/n
}
test('a Legend smashes a good part of what you clear to the back, but not all of it',()=>{
  const legend=smashed('Legend'),pro=smashed('Pro')
  assert.ok(legend>.28&&legend<.6,'Legend '+legend)
  assert.ok(legend>pro+.04,legend+' '+pro)
  assert.ok(pro>.12,'Pro '+pro)
})
