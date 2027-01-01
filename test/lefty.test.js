import test from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {plan} from '../public/physics.js'
import {levels} from '../public/modes.js'
import {athlete,intercept,leapAt} from '../public/opponent.js'
import {pose} from '../public/motion.js'
import {hand,rightHanded} from '../public/footwork.js'
import {MatchRoom} from '../match-room.js'
import {SoloDoubles} from '../public/doubles.js'
import {GuestMatch} from '../public/netplay.js'

const swap={a:'d',d:'a'}
// One shuttle, played by a right-hander or by a left-hander in the mirror.
function rally(side,{key,tx,tz,rise,x,z,keys,at,stroke}){
  const g=new Practice(true,()=>{},{mode:'match',level:'Hard',lefty:side<0})
  g.serve()
  g.server=1;g.fault='';g.rally=true;g.hits=3;g.phase='incoming'
  g.path=plan({rise},side*tx,tz,1,{x:side*.3,y:1.4,z:-3});g.p=g.path[0];g.tick=0;g.shot=null;g.bot.stroke=stroke
  Object.assign(g.player,{x:side*x,z,vx:0,vz:0,swing:0,feet:undefined,sway:undefined,serviceSide:0,poised:false,receiving:tz<2.5||stroke===3})
  g.findGuide()
  const seen=[]
  for(let t=0;t<200&&g.phase==='incoming'||t<200&&g.phase==='outgoing';t++){
    const on=t/120>=at,held=new Set(keys.map(k=>side<0?swap[k]||k:k))
    if(on&&g.shot===null&&g.phase==='incoming')g.press(key)
    if(on)held.add(key)
    g.goal=null
    g.step(held)
    const a=g.player,p=pose(rightHanded(a),g.clock)
    seen.push([side*a.x,a.z,a.turn,a.back,a.swing,...p.hand,...p.tip,side*g.p.x,g.p.y,g.p.z])
  }
  return {seen,stroke:g.stroke,phase:g.phase}
}
test('a left-hander plays exactly like a right-hander in the mirror',()=>{
  const real=Math.random,strokes=new Set()
  Math.random=()=>.5
  try{
    for(const shot of [
      {key:'i',tx:-1.8,tz:5.8,rise:8.5,x:.4,z:3.4,keys:['a','shift'],at:.4,stroke:0},
      {key:'l',tx:.6,tz:4.6,rise:8,x:.2,z:3.6,keys:[],at:.3,stroke:0},
      {key:'i',tx:-1.4,tz:5.6,rise:8,x:.3,z:3.5,keys:['a'],at:.3,stroke:0},
      {key:'j',tx:-1.7,tz:1.4,rise:4,x:0,z:3.2,keys:['a','w'],at:.35,stroke:2},
      {key:'k',tx:1.2,tz:4,rise:4,x:.3,z:3.3,keys:['d'],at:.2,stroke:1},
      {key:'j',tx:-.9,tz:4.8,rise:2.2,x:.1,z:3.7,keys:[],at:.1,stroke:3}
    ]){
      const right=rally(1,shot),left=rally(-1,shot)
      assert.equal(left.stroke,right.stroke)
      assert.equal(left.seen.length,right.seen.length)
      right.seen.forEach((row,t)=>row.forEach((v,i)=>assert.ok(Math.abs(v-left.seen[t][i])<1e-6,shot.key+' tick '+t+' value '+i)))
      strokes.add(right.stroke)
    }
  }finally{Math.random=real}
  assert.ok(strokes.has('Backhand')&&strokes.size>=3,[...strokes].join())
})
test('the shuttle for a serve is in the other hand, and the strings still meet it',()=>{
  for(const lefty of [false,true]){
    const g=new Practice(false,()=>{},{mode:'match',lefty})
    g.serve()
    assert.ok(Math.abs(g.p.x-g.player.x+.29*hand(g.player))<1e-9)
    g.press('i')
    for(let i=0;i<80;i++)g.step(new Set('i'))
    const {x,y,z}=g.p
    g.release('i')
    const a=rightHanded(g.player),{tip}=pose(a,g.clock)
    assert.ok(Math.hypot(-tip[0]*(lefty?1:-1)+g.player.x-x,tip[1]-y,tip[2]+g.player.z-z)<.02)
    // It lasts for the whole match.
    g.award(0,'')
    while(g.phase==='rest')g.step(new Set())
    assert.equal(g.player.lefty,lefty)
    assert.ok(!g.bot.lefty)
  }
})
test('a left-handed bot covers the court like a right-handed one in the mirror',()=>{
  const kinds=new Set()
  for(const attack of [false,true])for(const hop of [false,true])for(let i=0;i<60;i++){
    const at=[-2.4+4.8*(i*7%11)/10,-(1.2+5*(i*5%7)/6)],find=side=>{
      const bot={...athlete(side*.4,3.6),lefty:side<0}
      return intercept(plan({rise:3+i%6},side*at[0],at[1],1,{x:side*.3,y:1.4,z:3}),bot,attack,hop)
    }
    const right=find(1),left=find(-1)
    assert.equal(!right,!left)
    if(!right)continue
    assert.ok(Math.abs(right.x+left.x)<1e-9&&right.i===left.i&&right.z===left.z)
    assert.ok(Math.abs(right.side+left.side)<1e-9)
    kinds.add(Math.sign(right.side))
  }
  assert.equal(kinds.size,2,'both sides come up')
})
test('a left-handed bot leaps like a right-handed one in the mirror',()=>{
  const ways=new Set()
  for(let i=0;i<60;i++){
    const at=[-2.4+4.8*(i*7%11)/10,-(3.4+2.6*(i*5%7)/6)]
    const find=side=>leapAt(plan({rise:7+i%4},side*at[0],at[1],1,{x:side*.3,y:1.4,z:5}),{...athlete(side*.4,3.6),level:levels.Legend,lefty:side<0})
    const right=find(1),left=find(-1)
    assert.equal(!right,!left)
    if(!right)continue
    assert.ok(Math.abs(right.x+left.x)<1e-9&&right.i===left.i&&Math.abs(right.from.x+left.from.x)<1e-9)
    ways.add(Math.sign(right.x-right.from.x))
  }
  assert.equal(ways.size,2,'it goes both ways')
})
test('you choose the hand of every bot',()=>{
  const g=new Practice(false,()=>{},{mode:'match',foeLefty:true})
  assert.deepEqual([g.player.lefty,g.bot.lefty],[false,true])
  // It lasts, through serves and points.
  g.serve();g.award(1,'')
  while(g.phase!=='outgoing'&&g.phase!=='incoming')g.step(new Set())
  assert.equal(g.bot.lefty,true)
  const d=new SoloDoubles({level:'Normal'},()=>{},{skins:[1,2],rackets:[2,0],lefty:false,lefties:[true,false,true]},{})
  assert.deepEqual(d.match.games.map(g=>g.player.lefty),[false,true,false,true])
})
test('everyone sees which hand you play with, online and in doubles',()=>{
  const room=new MatchRoom({skin:0,net:true})
  room.flip=()=>0
  room.add(1,1,undefined,1,'Mia',true)
  assert.deepEqual([room.seats[0].lefty,room.seats[1].lefty],[false,true])
  room.setup(1,{type:'look',lefty:'yes'})
  assert.equal(room.seats[1].lefty,true)
  room.ready(1);room.ready(0)
  while(!room.match.serving)room.match.step()
  assert.equal(room.match.games[1].player.lefty,true)
  const seen=i=>JSON.parse(JSON.stringify(room.frame(i).state))
  assert.deepEqual([seen(0).player.lefty,seen(0).bot.lefty],[false,true])
  const mine=new GuestMatch()
  mine.receive(seen(1))
  assert.equal(mine.g.player.lefty,true)
  const d=new SoloDoubles({level:'Normal'},()=>{},{skins:[1,2],rackets:[2,0],lefty:true},{})
  d.start()
  for(let i=0;i<700;i++)d.step(new Set())
  assert.deepEqual([d.player.lefty,!!d.bot.lefty,!!d.partner.player.lefty],[true,false,false])
})
