import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {plan} from '../public/physics.js'
import {advanceFeet,rightHanded} from '../public/footwork.js'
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
  assert.ok(peaks.instant>0&&peaks.instant<1.3)
  assert.ok(peaks.late>0&&peaks.late<.75)
  assert.ok(peaks.queued>0&&peaks.queued<.60)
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
