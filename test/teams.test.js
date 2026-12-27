import test from 'node:test'
import {plan} from '../public/physics.js'
import assert from 'node:assert/strict'
import {MatchRoom} from '../match-room.js'
import {TeamMatch,difficulties} from '../public/teams.js'
import {Duel} from '../duel.js'
const four=()=>new TeamMatch([0,1,2,3].map(id=>({id,skin:id%3})))
function until(d,predicate,limit=800){
  for(let t=0;t<limit&&!predicate();t++)d.step()
  assert.ok(predicate())
}
test('a host can pair with a friend, fill both remaining seats and change each bot independently',()=>{
  const r=new MatchRoom({skin:1,beginner:true,stats:false})
  r.flip=()=>0
  assert.equal(r.canStart,false)
  assert.ok(r.add(1,2))
  assert.equal(r.configure(1,{slot:2,choice:'Easy'}),false)
  assert.ok(r.configure(0,{slot:1,choice:'partner'}))
  assert.equal(r.slot(1),2)
  assert.equal(r.canStart,false)
  assert.ok(r.configure(0,{slot:1,choice:'Normal'}))
  assert.equal(r.ready(1),false)
  assert.ok(r.configure(0,{slot:3,choice:'Hard'}))
  assert.equal(r.status(1).ready,false)
  assert.ok(r.configure(0,{slot:1,choice:'Easy'}))
  assert.equal(r.add(2,0),false)
  assert.ok(!r.ready(0))
  assert.ok(r.ready(1))
  assert.equal(r.match.games[1].cpu,difficulties.Easy)
  assert.equal(r.match.games[3].cpu,difficulties.Hard)
  assert.equal(r.configure(0,{slot:3,choice:'remove'}),false)
  r.match.serve()
  assert.equal(r.frame(1).state.phase,'receive')
  assert.equal(r.frame(1).state.servingName,'Partner')
  assert.ok(r.frame(1).state.rival)
})
test('open seats support 2v1, singles and four distinct humans',()=>{
  const r=new MatchRoom({})
  r.flip=()=>0
  r.add(1,1)
  r.configure(0,{slot:2,choice:'Normal'})
  r.configure(0,{slot:2,choice:'remove'})
  r.ready(0);r.ready(1)
  assert.ok(r.match instanceof Duel)
  for(const count of [3,4]){
    const room=new MatchRoom({})
    room.flip=()=>0
    for(let i=1;i<count;i++)assert.ok(room.add(i,i%3))
    for(let i=0;i<count;i++)room.ready(i)
    assert.equal(room.match.ids.length,count)
    assert.ok(room.frame(0).state.partner)
    assert.equal(!!room.frame(1).state.partner,count===4)
    assert.equal(room.add(4,1),false)
  }
})
test('doubles service continues with winner, switches courts, and rotates on side outs',()=>{
  const d=four()
  d.serve()
  assert.deepEqual([d.server,d.receiver],[0,1])
  d.point(0,'');d.serve()
  assert.deepEqual([d.server,d.receiver],[0,3])
  assert.ok(d.games[0].player.x<0&&d.games[3].player.x<0)
  d.point(1,'');d.serve()
  assert.deepEqual([d.server,d.receiver],[3,0])
  d.point(0,'');d.serve()
  assert.deepEqual([d.server,d.receiver],[2,1])
  d.point(1,'');d.serve()
  assert.deepEqual([d.server,d.receiver],[1,2])
  assert.deepEqual(d.score,[2,2])
})
test('only the diagonal receiver returns a serve and all four views share a single flight',()=>{
  const d=four()
  d.serve()
  d.press(0,'i',true)
  for(let t=0;t<100;t++)d.step()
  d.press(0,'i',false);d.step()
  assert.ok(d.games[1].path.at(-1).z<=5.94)
  assert.equal(d.state(3).phase,'cover')
  assert.deepEqual(d.state(3).landing,d.state(1).landing)
  d.press(3,'i',true)
  assert.equal(d.games[3].shot,null)
  d.press(1,'i',true)
  until(d,()=>d.hitter===1)
  assert.deepEqual(d.eligible.slice().sort(),[0,2])
  assert.equal(d.state(0).p.z,d.state(2).p.z)
  assert.equal(d.state(0).p.z,-d.state(3).p.z)
  until(d,()=>d.wait>0)
  assert.deepEqual(d.state(0).score,d.state(2).score)
  assert.deepEqual(d.state(1).score,d.state(0).score.reverse())
  assert.equal(d.score[0]+d.score[1],1)
})
test('service fault awards one shared point, and both partners win together',()=>{
  const d=four()
  d.score=[19,20]
  d.serve()
  d.press(0,'j',true);d.press(0,'j',false)
  until(d,()=>d.over)
  for(const i of d.ids){
    assert.equal(d.state(i).phase,'over')
    assert.equal(d.state(i).server,1-i%2)
  }
  assert.deepEqual(d.score,[19,21])
})
test('cover targets split the court in defense and stagger in attack',()=>{
  const d=four()
  d.serve()
  d.press(0,'i',true)
  for(let n=0;n<100;n++)d.step()
  d.press(0,'i',false);d.step()
  assert.ok(d.state(0).base.x*d.state(2).base.x<0)
  assert.equal(d.state(1).base,null)
  d.games[0].player.stroke=3
  d.front=2
  assert.ok(d.state(0).base.z>4&&d.state(2).base.z<3)
})

test('co-op reserves the partner slot and only lists an open waiting room',()=>{
  const room=new MatchRoom({listed:true,coop:true})
  room.flip=()=>0
  const listing=()=>room.listing('test')
  assert.deepEqual(listing(),{code:'test',name:'',partner:true,opponent:false,bots:2,players:1,beginner:false})
  assert.equal(room.ready(0),false)
  assert.equal(room.add(1,1,'opponent'),false)
  assert.ok(room.add(1,1))
  assert.equal(room.slot(1),2)
  assert.equal(listing(),null)
  assert.ok(room.remove(1))
  assert.ok(listing().partner)
  assert.ok(room.add(1,1,'partner'))
  assert.ok(room.configure(0,{slot:3,choice:'remove'}))
  assert.ok(listing().opponent)
  room.ready(0)
  assert.ok(room.ready(1))
  assert.equal(listing(),null)
  assert.equal(room.remove(1),false)
})
test('private guests choose a side without replacing anyone or controlling another player',()=>{
  const room=new MatchRoom({})
  room.flip=()=>0
  assert.equal(room.listing('private'),null)
  assert.ok(room.add(1,0,'partner'))
  assert.equal(room.add(2,1,'partner'),false)
  assert.ok(room.add(2,1,'opponent'))
  room.ready(0)
  assert.equal(room.configure(1,{slot:1,choice:'move'}),false)
  assert.equal(room.configure(1,{slot:0,choice:'move'}),false)
  assert.ok(room.configure(1,{slot:3,choice:'move'}))
  assert.equal(room.slot(1),3)
  assert.equal(room.slot(2),1)
  assert.equal(room.status(0).ready,false)
  assert.equal(room.listing('private'),null)
})
test('a finished match can go back to the lobby with everyone still in it',()=>{
  const room=new MatchRoom({name:'Ana'})
  room.flip=()=>0
  room.add(1,3,'opponent',0,'Ben')
  room.ready(0);room.ready(1)
  assert.equal(room.regroup(),false,'not during play')
  assert.equal(room.configure(0,{slot:1,choice:'partner'}),false)
  room.match.over=true
  room.ready(1)
  assert.deepEqual(room.waiting(0),{type:'rematch',ready:1,count:2,names:['Ben']})
  assert.deepEqual(room.waiting(1).names,[])
  assert.ok(room.regroup())
  assert.equal(room.status(1).ready,false)
  assert.ok(room.configure(0,{slot:1,choice:'partner'}))
  assert.equal(room.slot(1),2)
  assert.ok(room.configure(0,{slot:1,choice:'Easy'}))
  assert.ok(room.look(1,{skin:5}))
  room.ready(0)
  assert.ok(room.ready(1))
  assert.equal(room.match.doubles,true)
})

test('a partner takes both back corners after you drift off the net, unless you go for it',()=>{
  for(const x of [-2.2,2.2]){
    const m=new TeamMatch([{id:0,skin:0},{bot:'Normal',skin:1},{bot:'Normal',skin:2},{bot:'Normal',skin:0}])
    m.eligible=[0,2];m.claim=2
    const [a,,b]=m.games
    a.player.x=x*.3;a.player.z=3.7
    b.player.x=-x*.6;b.player.z=4.6
    for(const g of [a,b])g.guide={x,z:5.6}
    assert.ok(m.burden(2)<m.burden(0),'the partner runs across to '+x)
    m.take(0)
    assert.equal(m.claim,0,'pressing a shot makes it yours')
  }
})
test('a partner covers the back while you hold the net',()=>{
  const m=new TeamMatch([{id:0,skin:0},{bot:'Normal',skin:0},{bot:'Normal',skin:0},{bot:'Normal',skin:0}])
  m.wait=0;m.rally=1
  // A deep clear from seat 1 to the back left, with both partners in front.
  const clear=(you,mate)=>{
    Object.assign(m.games[0].player,you);Object.assign(m.games[2].player,mate)
    const h=m.games[1]
    h.player.stroke=0;h.player.z=2.4
    h.path=plan({rise:10},2.2,-6,1,{x:.4,y:1.1,z:2})
    h.p=h.path[0];h.fault=''
    m.pass(1)
  }
  for(const mate of [{x:.9,z:2.2},{x:-.9,z:2.2},{x:.6,z:4.6}]){
    clear({x:-.3,z:2.1},mate)
    assert.equal(m.claim,2)
    // Tapping a shot early must not stop a partner who is in position.
    m.press(0,'j',true)
    assert.equal(m.claim,2)
    m.press(0,'j',false)
  }
  clear({x:-1.4,z:4.8},{x:1.2,z:2.2})
  assert.equal(m.claim,0,'you still take it when you are the one at the back')
  // Your partner leaves the net to you after playing a net shot.
  Object.assign(m.games[0].player,{x:0,z:2.1})
  const p=m.games[2]
  Object.assign(p.player,{x:.8,z:2.2,stroke:2})
  p.path=plan({rise:3},.5,-1.4,1,{x:.8,y:1.3,z:1.2});p.p=p.path[0]
  m.pass(2)
  assert.equal(m.front,0)
  assert.ok(m.cover(2).z>4)
})
test('bots drive in doubles, and their drives clear the net',()=>{
  let drives=0,netted=0
  for(let n=0;n<6;n++){
    const m=new TeamMatch([0,1,2,3].map(id=>({id,bot:'Hard',skin:0})))
    m.wait=.01
    const pass=m.pass.bind(m)
    m.pass=(from,service)=>{
      const g=m.games[from]
      if(!service&&g.player.stroke===1){drives++;if(g.path.at(-1).net)netted++}
      pass(from,service)
    }
    for(let i=0;i<120*150&&!m.over;i++)m.step()
  }
  assert.ok(drives>6,'drives '+drives)
  assert.ok(netted<=drives*.12,netted+' of '+drives)
})

test('the host can switch a room between against each other and one team',()=>{
  const room=new MatchRoom({})
  assert.ok(room.add(1,1))
  assert.equal(room.slot(1),1)
  assert.equal(room.setup(1,{type:'rules',coop:true}),false,'only the host decides')
  room.ready(1)
  assert.ok(room.setup(0,{type:'rules',coop:true}))
  assert.deepEqual([room.slot(0),room.slot(1)],[0,2])
  assert.ok(room.seats[1].bot&&room.seats[3].bot&&room.canStart)
  assert.equal(room.seats[2].ready,false,'everyone readies up again')
  assert.ok(room.setup(0,{type:'rules',coop:false}))
  assert.deepEqual([room.slot(0),room.slot(1),room.seats[2],room.seats[3]],[0,1,null,null])
  // Nobody loses a seat in a full room.
  assert.ok(room.add(2,1)&&room.add(3,1))
  room.setup(0,{type:'rules',coop:true})
  assert.deepEqual([0,1,2,3].map(id=>room.slot(id)).sort(),[0,1,2,3])
})
