import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {plan} from '../public/physics.js'
import {advanceFeet,rightHanded} from '../public/footwork.js'
import {share,Puppet} from '../public/netplay.js'
import {Smooth} from '../public/smooth.js'
import {snapshot,between} from '../public/replay.js'
import {pose,legPose,legLength,within} from '../public/motion.js'

const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const idle=new Set()
// Metres per simulation step, including travel across the court. Measure
// both sides, both ends of each shoe and both shoulders as well as the pivot.
const groups=['elbow','hand','tip','knee','shoe','torso']
function probe(report){
  let last
  return (actor,time,label,n)=>{
    const a=rightHanded(actor),b=pose(a,time)
    if(a.swing&&a.swing===a.duration&&!a.missed)assert.ok(dist(b.tip,a.hitOffset)<1e-8,'strings at impact')
    const pts={elbow:[b.elbow,b.freeElbow],hand:[b.hand,b.freeHand],tip:[b.tip],knee:[],shoe:[],torso:[b.pivot,b.left,b.right]}
    for(const f of a.feet||[]){
      const {thigh,knee,ankle,heel,toe}=legPose(b,a,f)
      assert.ok(Math.abs(dist(thigh,knee)-legLength/2)<1e-9)
      assert.ok(Math.abs(dist(knee,ankle)-legLength/2)<1e-9)
      pts.knee.push(knee)
      pts.shoe.push(heel,toe)
    }
    const now=Object.fromEntries(groups.map(k=>[k,pts[k].map(([x,y,z])=>[a.x+x,a.jump+y,a.z+z])]))
    const row=report[label]??={}
    for(const k of groups)now[k].forEach((p,i)=>{
      if(!last?.[k][i])return
      const d=dist(p,last[k][i])
      assert.ok(Number.isFinite(d))
      if(d>(row[k]?.d??-1))row[k]={d,n,i}
    })
    last=now
  }
}

// Contact steps recorded before changing any poses.
const contact={ready:128,run:121,net:99,jump:131,leap:129,back:143,turn:127,drive:97,block:54}
function rally(g,read,side,name,key,x,z,rise,at,jump,shift,meX,meZ){
  g.moveAssist=true
  Object.assign(g,{server:1,phase:'incoming',hits:4,fault:'',tick:0,shot:null})
  Object.assign(g.player,{x:meX*side,z:meZ,split:0,poised:false,await:0,serviceSide:0,receiving:z<2||rise<0})
  g.bot.stroke=z<2?2:rise<0?3:0
  g.path=plan({rise},x*side,z,1,rise<0?{x:0,y:2.55,z:-4}:{x:0,y:2.3,z:-5.4})
  g.p=g.path[0];g.findGuide()
  const input=new Set([key])
  if(shift)input.add('shift')
  let hit,air=false
  for(let n=0;n<360;n++){
    if(n===at){g.press(key);if(jump)g.press(' ')}
    g.goal=null
    g.step(n>=at&&!hit?input:idle)
    const a=g.player
    if(!hit&&g.phase==='outgoing')hit=n
    const landing=air&&!a.jump
    read(a,g.clock,landing?'landing':hit&&n>hit+5?'recovery':name,n)
    air=!!a.jump
    if(hit?n-hit>=68:g.phase!=='incoming')break
  }
  return hit
}

test('world-space joint travel on consecutive 120 Hz steps',t=>{
  let seed=5
  t.mock.method(Math,'random',()=>(seed=seed*16807%2147483647)/2147483647)
  const report={}
  for(const side of [1,-1]){
    const create=()=>new Practice(true,()=>{},{mode:'match',level:'Hard',lefty:side<0})
    for(const [name,key,x,z,rise,at,jump,shift,meX,meZ] of [
      ['ready','i',.55,4.6,8,36,false,false,0,3.8],
      ['run','j',2.1,5.65,8,65,false,false,-.8,3.15],
      ['net','j',-2,1.5,3.6,20,false,false,0,3.9],
      ['jump','l',.55,5.6,9,36,true,false,0,4.8],
      ['leap','l',-1.65,5.5,8.5,120,true,false,.35,4],
      ['back','i',-1.6,6.1,9,48,false,true,.3,3.8],
      ['turn','i',-1.6,6.1,9,48,false,false,.3,3.8],
      ['drive','k',1.2,4,4,24,false,false,.3,3.3],
      ['block','j',-1.8,3.9,-2.2,16,false,false,0,4],
    ]){
      const g=create(),read=probe(report)
      const hit=rally(g,read,side,name,key,x,z,rise,at,jump,shift,meX,meZ)
      assert.equal(hit,contact[name],name+' contact step')
      assert.equal(g.leapt,jump)
      if(shift)assert.equal(g.stroke,'Backhand')
      if(name==='turn')assert.equal(g.stroke,'Around the head')
    }
    for(const key of ['i','j']){
      const g=create(),read=probe(report)
      g.start()
      for(let n=0;n<210;n++){
        if(n===36)g.press(key)
        if(n===(key==='j'?98:135))g.release(key)
        g.goal=null
        g.step(idle)
        if(n===(key==='j'?98:135))assert.ok(g.player.served&&g.player.swing>0)
        read(g.player,g.clock,'serve',n)
      }
    }
  }
  const d=new TeamMatch([0,1,2,3].map(id=>({id,bot:'Hard',skin:0,lefty:id>=2})))
  d.wait=.01
  let reads=[]
  for(let n=0;n<3000;n++){
    d.step()
    if(d.wait){reads=[];continue}
    for(const i of d.ids)(reads[i]??=probe(report))(d.games[i].player,d.games[i].clock,'doubles',n+':'+i)
  }
  // Allow real acceleration through a smash, but catch a flipped elbow,
  // sudden torso turn or a racket appearing at full reach in a single tick.
  for(const name of [...Object.keys(contact),'landing','recovery','serve','doubles']){
    const row=report[name]
    const limits={
      leap:[.29,.27,.33,.12,.14,.15],
      doubles:[.22,.24,.36,.15,.16,.17],
      serve:[.08,.08,.14,.05,.05,.025],
      recovery:[.15,.12,.18,.10,.10,.08],
      landing:[.05,.05,.06,.05,.04,.05],
    }[name]||[.12,.13,.24,.15,.14,.09]
    groups.forEach((k,i)=>assert.ok(row[k].d<limits[i],name+' '+k+' at '+row[k].n+' moved '+row[k].d))
    if(process.env.JOINTS)console.log(name,...groups.map(k=>(100*row[k].d).toFixed(2)+'@'+row[k].n))
  }
})

test('sideways smash timing sweep distinguishes same-step hits and misses',t=>{
  let seed=5
  t.mock.method(Math,'random',()=>(seed=seed*16807%2147483647)/2147483647)
  const peaks={instant:0,late:0,queued:0}
  let misses=0
  for(const x of [-1.65,1.65,2.2,-2.2])for(const at of [54,78,91,100,107,112,115,118,120,122,124,127,129]){
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'}),report={}
    const hit=rally(g,probe(report),1,'leap','l',x,5.5,8.5,at,true,false,.35,4)
    if(!hit){misses++;continue}
    const group=hit===at?'instant':hit-at<3?'late':'queued'
    peaks[group]=Math.max(peaks[group],report.leap.tip.d)
  }
  if(process.env.JOINTS)console.log('sweep',peaks,misses)
  assert.equal(misses,2)
  assert.ok(peaks.instant>0&&peaks.instant<.6)
  assert.ok(peaks.late>0&&peaks.late<.45)
  assert.ok(peaks.queued>0&&peaks.queued<.55)
})

test('live modifier release eases out of the turned pose even if the shot stays selected',()=>{
  const a=new Practice(true).player
  Object.assign(a,{turn:1,back:1,reverse:true,spun:true,backhandHeld:true,wind:1,await:0,poised:false,serviceSide:0})
  for(let n=0;n<15;n++)advanceFeet(a,1/120)
  assert.ok(Math.cos(pose(a,0).rotation)<-.5)
  a.backhandHeld=false
  for(let n=0;n<20;n++)advanceFeet(a,1/120)
  assert.equal(a.backhandBlend,0)
  assert.ok(Math.cos(pose(a,0).rotation)>0)
  assert.equal(a.reverse,true)
})

test('an unreachable shoe stays attached, even vertically or at full extension',()=>{
  const thigh=[0,.96,0]
  for(const target of [[0,0,0],[1,0,1],[0,2,0],[0,.96,-1]]){
    assert.ok(dist(thigh,within(thigh,target))<=legLength+1e-10)
  }
})

// A deep one on the backhand side, with the key down for `hold` steps.
function backhand(hold,lefty=false){
  const g=new Practice(true,()=>{},{mode:'match',level:'Hard',lefty}),side=lefty?-1:1,seen=[]
  const far=new Puppet({...structuredClone({...g.player,level:undefined}),feet:undefined})
  g.moveAssist=true
  Object.assign(g,{server:1,phase:'incoming',hits:4,fault:'',tick:0,shot:null})
  Object.assign(g.player,{x:.3*side,z:3.8,split:0,poised:false,await:0,serviceSide:0,receiving:false})
  g.bot.stroke=0
  g.path=plan({rise:9},-1.6*side,6.1,1,{x:0,y:2.3,z:-5.4});g.p=g.path[0];g.findGuide()
  for(let n=0;n<300&&g.phase==='incoming';n++){
    if(n===48)g.press('i')
    g.step(new Set(n<48?[]:n<48+hold?['i','shift']:['i']))
    if(n%8===0)far.aim(JSON.parse(JSON.stringify(share(g.player))))
    far.step()
    seen.push([g.player,far.a].map(a=>Math.cos(pose(rightHanded(a),g.clock).rotation)))
  }
  return {g,seen,launch:g.path.launch}
}
test('the back only turns to the net while the backhand key is down, and it is the same shot',()=>{
  for(const lefty of [false,true]){
    const held=backhand(999,lefty),tapped=backhand(6,lefty)
    assert.equal(held.g.stroke,'Backhand')
    assert.equal(tapped.g.stroke,'Backhand')
    assert.deepEqual(tapped.launch,held.launch,'the same flight')
    // Whoever plays against them sees the same thing.
    for(const i of [0,1]){
      assert.ok(held.seen.at(-4)[i]<-.5,'turned')
      assert.ok(tapped.seen.at(-4)[i]>.3,'facing the net')
    }
  }
})
test('a shot picked at the last moment swings on from a racket that was already on its way',t=>{
  let seed=5
  t.mock.method(Math,'random',()=>(seed=seed*16807%2147483647)/2147483647)
  for(const side of [1,-1])for(const key of ['i','j','l'])for(const x of [.55,1.4,-.9])for(let at=114;at<156;at+=6){
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard',lefty:side<0}),report={}
    rally(g,probe(report),side,'late',key,x,4.9,8,at,false,false,.35,4.4)
    assert.ok(report.late.tip.d<.6,key+' at '+at+' moved '+report.late.tip.d)
  }
})
test('a lunge that misses swings on from wherever the racket is',t=>{
  let seed=5
  t.mock.method(Math,'random',()=>(seed=seed*16807%2147483647)/2147483647)
  for(const side of [1,-1])for(const [x,z,rise,meX,meZ,at] of [[2.5,5.9,8,-.8,5,145],[2.5,5.9,8,0,4,160],[-2.3,1.2,3.6,0,5,70],[2.3,4.2,-2.2,-.8,5,40]]){
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard',lefty:side<0}),report={}
    assert.equal(rally(g,probe(report),side,'miss',rise<0?'j':'i',x,z,rise,at,false,false,meX,meZ),undefined)
    assert.ok(g.player.missed)
    assert.ok(report.miss.hand.d<.36,'hand moved '+report.miss.hand.d)
  }
})
test('drawing twice, in between or from a replay never moves anybody on',()=>{
  const g=new Practice(true,()=>{},{mode:'match',level:'Hard'}),smooth=new Smooth(),frames=[]
  rally(g,()=>{
    const body=()=>structuredClone({...g.player,level:undefined}),before=body()
    for(const ahead of [.2,.7]){
      const seen=smooth.view(g,g.steps,ahead).player,b=pose(seen,g.clock)
      for(const f of seen.feet)for(const p of Object.values(legPose(b,seen,f)).flat())assert.ok(Number.isFinite(p))
    }
    assert.deepEqual(body(),before)
    frames.push(snapshot(g,frames.length))
  },1,'leap','l',-1.65,5.5,8.5,120,true,false,.35,4)
  // A replay keeps the turned shoes and the long strides as they were.
  for(let i=1;i<frames.length;i++){
    const [a,b]=[frames[i-1],frames[i]],m=between(a,b,.5)
    if(b.player.swing>a.player.swing)continue
    for(const n of [0,1])for(const k of ['drawYaw','strideX','strideZ']){
      const [lo,hi]=[a,b].map(f=>f.player.feet[n][k]).sort((x,y)=>x-y),v=m.player.feet[n][k]
      assert.ok(v>=lo-1e-9&&v<=hi+1e-9,k)
    }
  }
})
