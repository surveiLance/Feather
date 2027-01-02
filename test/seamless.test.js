import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {plan} from '../public/physics.js'
import {rightHanded} from '../public/footwork.js'
import {pose,legPose,legLength,within} from '../public/motion.js'

const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const idle=new Set()
const groups=['elbow','hand','tip','knee','shoe','torso']
function probe(report){
  let last
  return (actor,time,label,n)=>{
    const a=rightHanded(actor),b=pose(a,time)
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
      if(d>(row[k]?.d??-1))row[k]={d,n,i,stage:[a.stroke,a.swing,a.approach?.weight,a.wind,a.back,a.turn,a.jump,a.x,a.z].map(v=>v?.toFixed(2)).join('/')}
    })
    last=now
  }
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
        if(hit&&n-hit>=68)break
      }
      if(process.env.JOINTS&&side===1)console.log(name,hit,g.stroke,g.leapt)
    }
    for(const key of ['i','j']){
      const g=create(),read=probe(report)
      g.start()
      for(let n=0;n<210;n++){
        if(n===36)g.press(key)
        if(n===(key==='j'?98:135))g.release(key)
        g.goal=null
        g.step(idle)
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
  if(process.env.JOINTS)for(const [name,row] of Object.entries(report)){
    console.log(name,...groups.map(k=> (100*row[k].d).toFixed(2)+'@'+row[k].n+'-'+row[k].i))
    if(process.env.JOINTS==='detail')console.log(...groups.map(k=>row[k].stage))
  }
})

test('an unreachable shoe stays attached, even vertically or at full extension',()=>{
  const thigh=[0,.96,0]
  for(const target of [[0,0,0],[1,0,1],[0,2,0],[0,.96,-1]]){
    assert.ok(dist(thigh,within(thigh,target))<=legLength+1e-10)
  }
})
