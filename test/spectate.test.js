import test from 'node:test'
import assert from 'node:assert/strict'
import {Flight} from '../public/netplay.js'
import {MatchRoom} from '../match-room.js'
import {Spectator,readShow,readNames} from '../public/spectator.js'
import {openStands,patience,readRow,scopeOf,seats} from '../audience.js'
import {identity,seal,unseal} from '../signed.js'

const id='AB'.repeat(16)
const wire=v=>JSON.parse(JSON.stringify(v))
function playing(options={},bots=false){
  const room=new MatchRoom({skin:0,net:true,name:'Ana',...options})
  room.flip=()=>0
  room.add(1,3,undefined,2,'Ben')
  if(bots)for(const i of [2,3])room.setup(0,{type:'setup',slot:i,choice:'Hard'})
  room.ready(0)
  room.ready(1)
  assert.ok(room.match)
  return room
}
// Plays `seconds` with an update for the stands every 12 steps.
function watch(room,seconds,each=()=>{}){
  const show=new Spectator()
  // The two people serve, and their bot partners play most of the rally.
  const hands=[0,1].map(slot=>({slot,held:0}))
  for(let i=0;i<seconds*120;i++){
    for(const hand of hands){
      if(room.match.games[hand.slot].phase!=='serve'&&!hand.held)continue
      if(!hand.held)room.match.press(hand.slot,'i',true)
      if(++hand.held>85){room.match.press(hand.slot,'i',false);hand.held=0}
    }
    room.match.step()
    if(i%12===0)show.receive(wire({...room.audience(),events:[]}))
    show.step()
    each(show,i)
  }
  return show
}

test('a low shot hit down from the far side never loses the shuttle',()=>{
  const flight=new Flight(Array.from({length:30},(_,i)=>({x:0,y:1.2-i*.03,z:-2+i*.05,vy:-3})),0)
  for(let i=0;i<40;i++){flight.step();assert.ok(Number.isFinite(flight.p.x+flight.p.y+flight.p.z))}
  assert.ok(flight.done)
})
test('the stands follow a doubles rally closely, stroke for stroke',()=>{
  const room=playing({},true)
  let worst=0,shots=0,last=null,sent
  const show=watch(room,60,(show,i)=>{
    if(i%12===0)sent=[...room.match.score]
    const {g}=show,h=room.match.games[0]
    if(show.flight&&show.flight!==last){shots++;last=show.flight}
    if(i%12!==6||!show.flight||show.flight.done||g.phase!=='outgoing')return
    if(show.turn===room.match.turn&&['incoming','outgoing','cover'].includes(h.phase))
      worst=Math.max(worst,Math.hypot(g.player.x-h.player.x,g.player.z-h.player.z))
  })
  assert.ok(shots>3,'saw '+shots+' shots')
  assert.ok(worst<.8,'nobody drifts more than a step: '+worst)
  const view=show.view()
  assert.equal(view.watching,true)
  assert.ok(view.partner&&view.rival)
  // A point can land after the last update, so compare with what was sent.
  assert.deepEqual(view.score,sent)
})

test('the stands cannot touch the match, and the host keeps its own sounds',()=>{
  const room=playing()
  while(!room.match.serving)room.match.step()
  room.match.events[0].push(['tap',1])
  const before=room.match.events[0].length
  const seen=room.audience()
  assert.equal(room.match.events[0].length,before,'watching never takes a sound from the host')
  assert.ok(!('charge' in seen)&&!('energy' in seen)&&!('aim' in seen))
  const show=new Spectator()
  show.receive(wire(seen))
  show.press('j',true)
  assert.notEqual(show.view().phase,'serve','no serve meter for the stands')
})

test('junk from a stranger is dropped before it is drawn',()=>{
  const good=wire(playing().audience())
  assert.ok(readShow(good))
  for(const bad of [null,{},{...good,p:{x:'a'}},{...good,phase:'<b>'},{...good,player:null},{...good,bot:{x:99,z:0}},{...good,turn:1.5}])
    assert.equal(readShow(bad),null)
  const odd=readShow({...good,skin:999,racket:'x',score:['1',-3],events:[['tap',1],[{}],'x',['tap',1e9]]})
  assert.deepEqual([odd.skin,odd.racket,odd.score],[12,0,[0,0]])
  assert.deepEqual(odd.events,[['tap',1]])
  assert.equal(readNames(null).length,4)
})

test('a listed match needs a matching signature, and hides when watching is off',()=>{
  const row=playing().row(id)
  assert.deepEqual([row.a,row.b,row.score],[['Ana'],['Ben'],[0,0]])
  assert.ok(readRow({from:id,data:row}))
  assert.equal(readRow({from:'CD'.repeat(16),data:row}),null)
  for(const bad of [{score:[0]},{score:[0,'<b>']},{a:[]},{b:['x'.repeat(50)]},{b:['a','b','c']}])assert.equal(readRow({from:id,data:{...row,...bad}}),null)
  assert.equal(playing({watch:false}).row(id),null)
  const room=playing()
  room.match.over=true
  assert.equal(room.row(id),null)
})

test('only the host decides whether people can watch',()=>{
  const room=new MatchRoom({skin:0,net:true})
  room.add(1,1)
  room.setup(1,{type:'rules',watch:false})
  assert.equal(room.watch,true)
  room.setup(0,{type:'rules',watch:false})
  assert.equal(room.watch,false)
  assert.equal(new MatchRoom({skin:0}).watch,false,'nobody can watch a match on the local network')
})

// A pretend channel: everything said on it is kept, and people can speak up.
function pretend(){
  const sent=[],rows=[]
  let hear
  const channel={
    on(kind,filter,f){hear=f;return this},
    subscribe(f){f('SUBSCRIBED');return this},
    send(m){sent.push(m.payload)}
  }
  const client={channel:()=>channel,removeChannel(){}}
  const list=()=>({update(row){rows.push(row)},close(){}})
  return {client,list,sent,rows,say:payload=>hear({payload})}
}
// Messages are signed and checked in order, so waiting for the last is enough.
async function until(ok){
  for(let i=0;i<2000;i++){if(ok())return;await new Promise(done=>setTimeout(done,5))}
  assert.fail('it never happened')
}
async function read(host,sent){
  return (await Promise.all(sent.map(raw=>unseal(raw,scopeOf(host.id))))).map(m=>{
    assert.equal(m.from,host.id)
    return m.data
  })
}

test('the stands hold a fixed number of people on a fixed message budget',async()=>{
  const host=await identity(),{client,list,sent,rows,say}=pretend(),stands=openStands(client,host,list)
  stands.begin({court:'arena',names:['Ana','Ben']},{score:[0,0]})
  assert.equal(rows.length,1)
  stands.show(5000,'a',()=>assert.fail('nothing is sent to an empty stand'))
  const people=await Promise.all(Array.from({length:seats+1},()=>identity()))
  for(const [i,me] of people.entries())say(await seal(me,scopeOf(host.id),JSON.stringify({type:'watch',to:host.id,sid:me.sid,n:i+1})))
  await until(()=>sent.length===seats+1)
  assert.equal(stands.size,seats)
  const told=await read(host,sent)
  assert.equal(told.filter(m=>m.type==='begin').length,seats)
  assert.equal(told.filter(m=>m.type==='full').length,1)
  // Ten seconds of a quiet moment, then a stroke, which never waits.
  sent.length=0
  const from=performance.now()
  for(let t=0;t<10000;t+=40)stands.show(from+t,'a',()=>({}))
  stands.show(from+10001,'b',()=>({}))
  await until(()=>sent.length&&JSON.parse(sent.at(-1).b).t===Math.round(from+10001))
  const updates=sent.length-1
  assert.ok(updates>20&&updates*(seats+1)<=10*20+2*(seats+1),updates+' updates to '+seats+' people')
  // Anyone who goes quiet loses their seat.
  stands.show(from+patience+20000,'b',()=>({}))
  assert.equal(stands.size,0)
  stands.close()
})

test('nobody can speak for the host or for someone else in the stands',async()=>{
  const host=await identity(),liar=await identity(),{client,list,say}=pretend(),stands=openStands(client,host,list)
  stands.begin({court:'arena',names:[]},{score:[0,0]})
  const real=await seal(liar,scopeOf(host.id),JSON.stringify({type:'watch',to:host.id,sid:liar.sid,n:1}))
  say(await seal(liar,scopeOf(liar.id),JSON.stringify({type:'watch',to:host.id,sid:liar.sid,n:1})))
  // Somebody else's key on a message the liar signed.
  const other=await identity(),borrowed=await seal(other,scopeOf(host.id),JSON.stringify({type:'watch',to:host.id,sid:other.sid,n:1}))
  say({...real,k:borrowed.k})
  say('nonsense')
  say(null)
  say(real)
  await until(()=>stands.size>0)
  say(real)
  say(borrowed)
  await until(()=>stands.size>1)
  assert.equal(stands.size,2,'only the two honest messages counted')
  stands.end()
  assert.equal(stands.size,0)
  stands.close()
})
