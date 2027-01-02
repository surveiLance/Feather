import test from 'node:test'
import assert from 'node:assert/strict'
import {Line} from '../direct.js'
import {replay,Practice} from '../public/practice.js'
import {plan} from '../public/physics.js'
import {MatchRoom} from '../match-room.js'
import {SoloDoubles} from '../public/doubles.js'
import {GuestMatch,Flight,Puppet,Heading,Clock,share,readStroke,headStart,slim} from '../public/netplay.js'
import {athlete} from '../public/opponent.js'

function playing(){
  const room=new MatchRoom({skin:0})
  room.flip=()=>0
  room.add(1,1)
  room.ready(0)
  room.ready(1)
  while(!room.match.serving)room.match.step()
  return room
}

test('a remote serve uses the meter the player saw, within a fair limit',()=>{
  for(const [seen,expected] of [[.45,.45],[0,.35],[2,.7],[undefined,.7]]){
    const room=playing(),g=room.match.games[0]
    room.press(0,'j',true)
    while(g.charge<.7)room.match.step()
    g.charge=.7
    room.press(0,'j',false,seen)
    assert.ok(Math.abs(g.charge-expected)<1e-9)
    assert.equal(g.phase,'outgoing')
  }
})

test('pausing for a lost player drops held keys and hands back a half-charged serve',()=>{
  const room=playing(),g=room.match.games[0]
  room.press(0,'j',true)
  for(let i=0;i<30;i++)room.match.step()
  room.hold()
  assert.equal(room.match.input[0].size,0)
  assert.equal(g.phase,'serve')
  assert.equal(g.charge,0)
  for(let i=0;i<300;i++)room.match.step()
  assert.equal(g.phase,'serve')
  room.press(0,'j',true)
  assert.equal(g.serviceKey,'j')
})


// Both devices, with a delay that wanders and messages that go missing.
function connect({latency=70,jitter=30,loss=0,seats=2,setup}={}){
  const host=new MatchRoom({skin:0,net:true,stamina:false}),guests=[]
  host.flip=()=>0
  for(let id=1;id<seats;id++)host.add(id,1)
  setup?.(host)
  for(let id=1;id<seats;id++)host.ready(id)
  host.ready(0)
  const w={host,match:host.match,now:0,mail:[]}
  let seed=7
  const random=()=>(seed=seed*16807%2147483647)/2147483647
  const send=(to,data)=>{
    if(random()<loss)return
    // Rounded and serialised like the real messages.
    const json=JSON.stringify(data,(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
    w.mail.push({at:w.now+latency+jitter*random(),to,json})
  }
  for(let id=1;id<seats;id++)guests.push({id,g:new GuestMatch(),sent:-99})
  let sent=-99,turn=-1,told=false
  w.guest=guests[0].g
  w.guests=guests.map(x=>x.g)
  w.step=()=>{
    w.now+=1000/102
    for(const m of w.mail.filter(m=>m.at<=w.now)){
      const data=JSON.parse(m.json)
      if(m.to===0){
        if(data.echo)host.match.remote.get(host.slot(data.id)).delay.add(w.now-data.echo)
        host.play(data.id,data)
        guests[data.id-1].t=data.t
      }else{
        const x=guests[m.to-1]
        if(x.last>data.t)continue
        x.last=data.t
        if(data.echo)x.g.delay.add(w.now-data.echo)
        x.g.receive(data)
      }
    }
    w.mail=w.mail.filter(m=>m.at>w.now)
    host.match.step()
    for(const x of guests){
      x.g.step()
      if(x.g.state&&(x.g.urgent||w.now-x.sent>90)){
        x.g.urgent=false
        x.sent=w.now
        send(0,{id:x.id,t:w.now,echo:x.last,...x.g.packet()})
      }
    }
    // A hit that is about to happen is told at once, as in online.js.
    const word=!!(host.match.told||seats>2&&host.match.soon)
    if(w.now-sent>90||turn!==host.match.turn||word&&!told){
      sent=w.now
      told=word
      turn=host.match.turn
      for(const x of guests)send(x.id,{...host.frame(x.id).state,t:w.now,echo:x.t})
    }
  }
  return w
}
// Plays either device through the same inputs a person has.
function robot(court,press,skill=()=>true){
  let shot=null,turn
  return ()=>{
    const {phase}=court.g
    if(phase==='serve'){
      if(!court.g.serviceKey)press('i',true)
      else if(court.g.charge>.66)press('i',false)
      return
    }
    const id=court.turn()
    if(id!==turn){turn=id;if(shot)press(shot,false);shot=null}
    if(phase==='incoming'&&!shot&&court.g.tick>12&&skill(id)){
      shot=court.g.netOnly||court.g.player.receiving?'i':'i'
      press(shot,true)
    }
  }
}
const sides=w=>[
  robot({get g(){return w.match.games[0]},turn:()=>w.match.turn},(k,d)=>w.host.press(0,k,d),w.hostPlays),
  robot({get g(){return w.guest.g},turn:()=>w.guest.turn},(k,d)=>w.guest.press(k,d),w.guestPlays)]

test('a smash is a little slower in an online match than against a bot',()=>{
  const {match,guests}=connect({latency:0}),speed=online=>{
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'})
    g.online=online
    g.serve();g.server=1;g.phase='incoming';g.fault='';g.hits=2;g.moveAssist=true;g.stamina=false
    Object.assign(g.player,{x:.3,z:5.7})
    g.path=plan({rise:9},.5,5.6,1,{x:0,y:1.2,z:-4});g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide()
    g.press('l')
    for(let i=0;i<400&&g.phase==='incoming';i++)g.step(new Set(['l']))
    return g.speed
  }
  assert.ok([...match.games,guests[0].g].every(g=>g.online))
  const ratio=speed(true)/speed(false)
  assert.ok(ratio>.84&&ratio<.92,ratio)
})
test('a guest moves and serves at once, without waiting for the host',()=>{
  const w=connect({latency:200})
  while(w.guest.g.phase!=='receive')w.step()
  // The host faults, so the guest serves next.
  w.host.press(0,'j',true)
  w.host.press(0,'j',false)
  while(w.guest.g.phase!=='rest')w.step()
  w.guest.press('d',true)
  const x=w.guest.g.player.x
  for(let i=0;i<6;i++)w.step()
  assert.ok(w.guest.g.player.x>x+.02,'moves within 60 ms')
  w.guest.press('d',false)
  while(w.guest.g.phase!=='serve')w.step()
  w.guest.press('i',true)
  w.step()
  assert.ok(w.guest.g.charge>0)
  while(w.guest.g.charge<.66)w.step()
  w.guest.press('i',false)
  assert.equal(w.guest.g.phase,'outgoing')
  assert.equal(w.match.serving,true,'the host has not heard yet')
  while(w.match.serving)w.step()
  assert.deepEqual(w.match.flight.launch,w.guest.g.path.launch)
})
for(const [name,net] of [['steady',{latency:40,jitter:5}],['slow and jittery',{latency:130,jitter:70}],['lossy',{latency:70,jitter:40,loss:.15}]])
  test('a full online game stays in step on a '+name+' connection',()=>{
    const w=connect(net)
    w.hostPlays=turn=>turn%9!==0
    w.guestPlays=turn=>turn%7!==0
    const play=sides(w)
    let hits=0,turn=0,jump=0,last,late=0
    for(let i=0;i<60000&&!w.match.over;i++){
      w.step()
      for(const p of play)p()
      if(w.match.turn!==turn){turn=w.match.turn;hits++}
      const v=w.guest.view()
      if(v&&last&&['incoming','outgoing'].includes(v.phase)&&['incoming','outgoing'].includes(last.phase)){
        const d=Math.hypot(v.p.x-last.p.x,v.p.y-last.p.y,v.p.z-last.p.z)
        jump=Math.max(jump,d)
        if(d>.75)late++
      }
      last=v
    }
    assert.ok(w.match.over,'score '+w.match.score+' turn '+turn)
    for(let i=0;i<300;i++)w.step()
    const v=w.guest.view()
    assert.equal(v.phase,'over')
    assert.deepEqual(v.score,[...w.match.score].reverse())
    assert.ok(Math.min(...w.match.score)>0,'both sides win points '+w.match.score)
    assert.ok(hits>100)
    assert.ok(late<hits*.05,late+' visible jumps, largest '+jump)
  })
test('a hit is told before it happens, and shows on both screens at nearly the same time',()=>{
  const late=net=>{
    const w=connect(net),play=sides(w),gaps=[],seen=[new Map(),new Map()]
    w.match.target=99
    for(let i=0;i<102*60;i++){
      w.step()
      for(const act of play)act()
      // Your own hit happens here before the host has confirmed it.
      const own=w.guest.act?.kind==='hit'?w.guest.act.turn+1:w.guest.turn
      ;[w.match.turn,own].forEach((turn,k)=>{if(!seen[k].has(turn))seen[k].set(turn,i)})
    }
    for(const [turn,at] of seen[0])if(seen[1].has(turn))gaps.push(Math.abs(seen[1].get(turn)-at))
    gaps.sort((a,b)=>a-b)
    assert.ok(gaps.length>25,'hits seen by both: '+gaps.length)
    return gaps[Math.floor(gaps.length*.8)]/102*1000
  }
  // 30 to 55 ms away, a message alone would always be that late.
  const gap=late({latency:30,jitter:25})
  assert.ok(gap<25,'mostly within '+gap.toFixed(0)+' ms')
  const far=late({latency:90,jitter:40})
  assert.ok(far<75,'and from far away within '+far.toFixed(0)+' ms')
})
test('what was told is exactly what happens, in singles and doubles',()=>{
  for(const seats of [2,3]){
    const w=connect({latency:35,jitter:20,seats}),{match}=w
    const play=seats===2?sides(w):[robot({get g(){return match.games[0]},turn:()=>match.turn},(k,d)=>w.host.press(0,k,d)),...w.guests.map(g=>robot({get g(){return g.g},turn:()=>g.turn},(k,d)=>g.press(k,d)))]
    match.target=99
    let told=null,checked=0
    for(let i=0;i<102*70;i++){
      w.step()
      for(const act of play)act()
      if(told&&match.turn!==told.turn){
        if(match.turn===told.turn+1&&match.flight?.by===told.by){
          checked++
          assert.deepEqual(match.flight.launch,told.launch)
          assert.deepEqual([match.flight.stroke,match.flight.shot,match.flight.speed],[told.stroke,told.shot,told.speed])
        }
        told=null
      }
      if(match.told)told={...match.told,turn:match.turn}
    }
    assert.ok(checked>8,seats+' players, '+checked+' hits')
  }
})
test('an update that took its time moves the body on, and a change of direction is worth telling',()=>{
  const clock=new Clock()
  assert.deepEqual([[10,14],[20,24],[30,40],[40,44]].map(([sent,now])=>clock.late(sent,now)),[0,0,6,0])
  assert.equal(clock.late(undefined,50),0,'older messages say nothing about it')
  // Two updates of the same run, one of them late, put the body in the same place.
  const run=late=>{const a=athlete(0,4),p=new Puppet(a);p.aim({...share(athlete(0,4)),vx:3,wx:3},late);for(let i=0;i<60-late;i++)p.step();return a.x}
  assert.ok(Math.abs(run(0)-run(8))<.12,run(0)+' '+run(8))
  const h=new Heading(),a={vx:0,vz:0,wx:0,wz:0,jump:0,vy:0}
  assert.equal(h.turned(a),false)
  Object.assign(a,{vx:.4,wx:5})
  assert.equal(h.turned(a),true)
  h.sent(a)
  assert.equal(h.turned(a),false)
  a.vy=3
  assert.equal(h.turned(a),true,'so is a jump')
})
test('two friends against bots stay in step, and either can take the shuttle',()=>{
  const w=connect({latency:80,jitter:40,loss:.05,setup(room){
    room.configure(0,{slot:1,choice:'partner'})
    room.configure(0,{slot:1,choice:'Easy'})
    room.configure(0,{slot:3,choice:'Easy'})
  }})
  assert.deepEqual([...w.match.remote.keys()],[2])
  const seen={0:0,2:0}
  const mine=(court)=>()=>court().g.phase!=='incoming'||court().claim()
  w.hostPlays=mine(()=>({g:w.match.games[0],claim:()=>w.match.claim===0}))
  w.guestPlays=mine(()=>({g:w.guest.g,claim:()=>w.guest.state.claim}))
  const play=sides(w)
  let turn=0
  for(let i=0;i<40000&&!w.match.over;i++){
    w.step()
    for(const p of play)p()
    if(w.match.turn!==turn){
      turn=w.match.turn
      if(w.match.hitter in seen&&!w.match.serving)seen[w.match.hitter]++
    }
  }
  assert.ok(w.match.score[0]+w.match.score[1]>10,'score '+w.match.score)
  // About twenty each. Bots and luck decide the rest.
  assert.ok(seen[0]>6&&seen[2]>6,'hits '+JSON.stringify(seen))
})
test('four separate players finish a game',()=>{
  const w=connect({latency:60,jitter:30,seats:4})
  const robots=[robot({get g(){return w.match.games[0]},turn:()=>w.match.turn},(k,d)=>w.host.press(0,k,d),()=>w.match.claim===0)]
  for(const g of w.guests)robots.push(robot({get g(){return g.g},turn:()=>g.turn},(k,d)=>g.press(k,d),turn=>g.state.claim&&turn%6))
  for(let i=0;i<70000&&!w.match.over;i++){w.step();for(const r of robots)r()}
  assert.ok(w.match.score[0]+w.match.score[1]>12,'score '+w.match.score)
})
test('a point still ends when a player goes silent',()=>{
  const w=connect()
  while(w.guest.g.phase!=='receive')w.step()
  w.host.press(0,'i',true)
  while(w.match.games[0].charge<.66)w.step()
  w.host.press(0,'i',false)
  for(let i=0;i<900&&!w.match.wait;i++)w.match.step()
  assert.deepEqual(w.match.score,[1,0])
})
test('broken or impossible strokes from another device are ignored',()=>{
  const good={launch:[0,2,3,0,3,-20,1.2],stroke:0,hitOffset:[.4,2,-.3],duration:.4}
  assert.ok(readStroke(good))
  for(const bad of [null,{},{...good,launch:[0,2,3]},{...good,launch:[0,2,3,0,3,20,1]},{...good,launch:[0,NaN,3,0,3,-20,1]},
    {...good,launch:[90,2,3,0,3,-20,1]},{...good,stroke:9},{...good,hitOffset:['a',1,2]}])assert.equal(readStroke(bad),null)
  const w=connect()
  while(w.guest.g.phase!=='receive')w.step()
  assert.equal(w.host.play(1,{turn:1,act:{...good,kind:'hit',service:true,turn:1}}),false,'cannot hit out of turn')
  assert.equal(w.match.serving,true)
})
test('a shuttle leaves the racket at full speed and reaches the far player late',()=>{
  const g=playing().match.games[0]
  g.serviceKey='i';g.charge=.66;g.launchServe()
  const near=new Flight(g.path),far=new Flight(g.path,25)
  for(let i=0;i<5;i++){near.step();far.step()}
  assert.ok(near.at-far.at<.5)
  let ticks=5
  const z=Math.floor(g.path.findIndex(p=>p.z<-.7&&p.vy<0&&p.y<1.9))
  while(far.at<z){far.step();ticks++}
  assert.ok(Math.abs(ticks-z-25)<4,'arrives '+(ticks-z)+' ticks late')
})
test('celebrations and the walk back show on both screens',()=>{
  const w=connect({latency:90})
  while(w.guest.g.phase!=='receive')w.step()
  w.host.press(0,'j',true)
  w.host.press(0,'j',false)
  while(w.guest.g.phase!=='rest')w.step()
  w.guest.cheer('aegyo')
  w.host.cheer(0,'pump')
  for(let i=0;i<45;i++)w.step()
  assert.equal(w.match.games[1].player.cheer?.kind,'aegyo')
  assert.equal(w.guest.view().bot.cheer?.kind,'pump')
  while(w.guest.g.phase==='rest')w.step()
  assert.equal(w.guest.g.phase,'serve')
  const {player}=w.guest.view()
  assert.ok(Math.abs(Math.abs(player.x)-.72)<.01)
})

test('a slow serve costs the point on both screens, whoever is serving',()=>{
  const w=connect({latency:90})
  while(w.guest.g.phase!=='receive')w.step()
  let guard=9999
  while(w.guest.g.phase!=='rest'&&guard--)w.step()
  assert.deepEqual(w.match.score,[0,1])
  assert.match(w.guest.g.feedback,/Time/)
  while(w.guest.g.phase!=='serve'&&guard--)w.step()
  while(w.guest.g.phase!=='rest'&&guard--)w.step()
  assert.deepEqual(w.match.score,[1,1])
  assert.ok(guard>0)
})

test('a relaxed match runs slower for everybody, and only the host picks it',()=>{
  const room=new MatchRoom({skin:0,net:true})
  room.flip=()=>0
  room.add(1,1)
  assert.equal(room.rules(1,{pace:.85}),false)
  room.rules(0,{pace:.2})
  assert.equal(room.status(0).pace,1,'only the two speeds on offer')
  room.rules(0,{pace:.85})
  room.ready(0);room.ready(1)
  const steps=pace=>{let n=0;room.pace=pace;room.pending=0;const {step}=room.match;room.match.step=()=>{n++};for(let t=1;t<=100;t++)room.step(room.last+20);room.match.step=step;return n}
  const usual=steps(1),relaxed=steps(.85)
  assert.ok(Math.abs(relaxed/usual-.85)<.02,relaxed+' of '+usual)
  const guest=new GuestMatch(),s=JSON.parse(JSON.stringify(room.frame(1).state))
  guest.receive(s)
  assert.equal(guest.pace,.85)
  guest.receive({...s,pace:9})
  assert.equal(guest.pace,1,'nonsense from another device is ignored')
})
test('every kind of match says when a shuttle can be hit with a backhand',()=>{
  const doubles=new SoloDoubles({level:'Normal',partner:'Normal'},()=>{},{skins:[0,1],rackets:[0,1]},{})
  doubles.match.claim=0
  const room=playing(),guest=new GuestMatch()
  guest.receive(JSON.parse(JSON.stringify(room.frame(1).state)))
  for(const [name,g,look] of [
    ['singles with a friend',room.match.games[0],()=>room.frame(0).state],
    ['the guest',guest.g,()=>guest.view()],
    ['doubles',doubles.match.games[0],()=>doubles.match.state(0)]
  ]){
    g.player.receiving=false
    const at=y=>{Object.assign(g,{phase:'incoming',fault:'',shot:null,spot:{x:-1,y,z:5}});return look().reversible}
    assert.equal(at(2.2),true,name)
    assert.equal(at(1.2),false,name+', too low')
  }
})
test('when a player leaves, the others keep the room',()=>{
  const room=new MatchRoom({skin:0,net:true})
  room.flip=()=>0
  room.add(1,1)
  assert.equal(room.abandon(),false,'nothing to end in the lobby')
  room.ready(0);room.ready(1)
  assert.equal(room.remove(1),false)
  assert.ok(room.abandon())
  assert.ok(room.remove(1))
  assert.equal(room.status(0).canStart,false)
  assert.ok(room.add(1,2),'they can come back')
  room.ready(0)
  assert.ok(room.ready(1),'and play again')
})

test('an arriving stroke starts a little way along its path, and never far',()=>{
  const smash=replay([0,2.6,5,0,-6,-50,1]),clear=replay([0,2.6,5.5,0,11,-17,1])
  assert.equal(headStart(clear,0),0)
  for(const path of [smash,clear]){
    const near=headStart(path,30),far=headStart(path,400)
    assert.ok(near<=far&&far<=12,'capped')
    assert.ok(Math.hypot(...['x','y','z'].map(k=>path[far][k]-path[0][k]))<2.2,'close enough to slide onto the path')
  }
})

test('a guest gets a flight once, and hears it again if it was missed',()=>{
  const room=new MatchRoom({net:true})
  assert.ok(room.add(1,1))
  room.ready(1);room.ready(0)
  const s=JSON.parse(JSON.stringify(room.frame(1).state))
  const flight={launch:[0,2.4,5,0,10,-16,1],stroke:0,duration:.4,hitOffset:[0,2,0],by:0,skip:2,label:'Clear',shot:'Clear'}
  const rally={...s,phase:'incoming',turn:3,flight,who:{bot:0}}
  const full=slim(rally,2),light=slim(rally,3)
  assert.ok(full.flight&&!full.kept&&!('trail' in full)&&!light.flight&&light.kept)
  const guest=new GuestMatch()
  guest.receive(light)
  assert.equal(guest.packet().turn,-1,'it does not pretend to know the turn')
  guest.receive(full)
  assert.equal(guest.packet().turn,3)
  assert.equal(guest.g.tick,2)
  guest.receive(light)
  assert.ok(guest.view().p&&guest.g.phase==='incoming')
})

test('the direct line never lets an update wait behind an older one',()=>{
  const line=new Line({caller:false,signal(){},hear(){}}),sent=[]
  line.quick={bufferedAmount:0,readyState:'open',send:m=>sent.push(m)}
  assert.equal(line.post('new'),true)
  line.quick.bufferedAmount=5000
  assert.equal(line.post('stuck'),false)
  assert.deepEqual(sent,['new'])
  line.close()
})
