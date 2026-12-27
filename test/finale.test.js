import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Finale,FinishVote,decide,finishes,optionsFor,perform,suffer,readFinish,sides,meanwhile,voteTime} from '../public/finale.js'
import {moves} from '../public/emotes.js'
import {MatchRoom} from '../match-room.js'
import {readShow} from '../public/spectator.js'

const over=(extra={})=>({phase:'over',match:{},score:[21,12],...extra})
// Runs a finale at 50 pictures a second until `stop`, and returns the last view.
function run(f,game,ms,stop,busy=()=>false){
  let view=null
  while(ms<stop)view=f.update(game,ms+=20,busy(ms))
  return view
}
test('every finish has a pose for winners and losers at every moment',()=>{
  const known=new Set([...Object.keys(moves),'pump','roar','slump','cry'])
  for(const [id,f] of Object.entries(finishes)){
    const winners=f.team>1?['player','partner']:['player']
    assert.ok(f.shout.every(t=>t<f.seconds),id)
    for(const losers of [['bot'],['bot','rival']])for(let t=0;t<f.seconds+meanwhile+6;t+=.05){
      const view={id,t,since:t+1,winners,losers,star:0}
      for(const p of [...winners.map((_,i)=>perform(view,i)),...losers.map((_,i)=>suffer(view,i))]){
        assert.ok(known.has(p.kind),id+' '+p.kind)
        assert.ok([p.x,p.z,p.at,p.ends,p.jump||0,p.facing||0].every(Number.isFinite),id+' '+t.toFixed(2))
        assert.ok(p.at>=0&&p.at<p.ends&&Math.abs(p.x)<2.5&&(p.jump||0)<1,id+' '+t.toFixed(2))
      }
    }
  }
  assert.equal(optionsFor(1).length,5)
  assert.equal(optionsFor(2).length,5)
})
test('the last shot lands, the replay plays, then winners, losers and the score',()=>{
  const f=new Finale(()=>0),game=over()
  assert.equal(f.update({...game,phase:'incoming'},0),null)
  assert.equal(run(f,game,0,600),null)
  assert.equal(f.picking,false)
  assert.equal(run(f,game,600,5000,()=>true),null,'the replay comes first')
  assert.ok(f.picking)
  assert.equal(f.pick('double'),false,'not one for pairs')
  assert.ok(f.pick('siu'))
  let view=run(f,game,5000,5400)
  assert.equal(view.id,null,'the camera arrives first')
  view=run(f,game,5400,6400)
  assert.equal(view.id,'siu')
  assert.equal(f.done,false)
  const shown=5000+900+finishes.siu.seconds*1000
  view=run(f,game,6400,shown+300)
  assert.ok(view.cut>=0,'a shot for the losers')
  view=run(f,game,shown+300,shown+meanwhile*1000+200)
  assert.ok(f.done&&view.out>=0&&view.cut<0)
  // The next match starts clean.
  f.update({...game,phase:'serve'},99999)
  assert.ok(!f.live&&!f.done&&!f.chosen)
})
test('nobody has to choose, and skipping goes straight to the score',()=>{
  const f=new Finale(()=>0),game=over()
  run(f,game,0,3400)
  assert.equal(f.chosen,null)
  run(f,game,3400,4200)
  assert.equal(f.chosen,'laser')
  const g=new Finale(()=>0)
  run(g,game,0,1000)
  assert.equal(g.skip(),false,'not before the winners are out')
  run(g,game,1000,1700)
  assert.ok(g.skip())
  assert.ok(g.update(game,1720).out>=0&&g.done)
  for(const id of optionsFor(1)){
    const s=new Finale(()=>0)
    run(s,game,.1,1600);s.pick(id);run(s,game,1600.1,4300.3);s.skip();s.update(game,4320.7)
    assert.ok(s.done,id+' can be skipped halfway')
  }
  // Whoever lost has nothing to pick.
  const h=new Finale(()=>0)
  run(h,over({score:[3,21]}),0,1600)
  assert.ok(!h.picking&&h.chosen)
})
test('partners stand in the same places on every screen, 2v1 included',()=>{
  const a=sides({online:true,seat:0,who:{bot:1,partner:2},partner:{},score:[21,3]})
  const b=sides({online:true,seat:2,who:{bot:1,partner:0},partner:{},score:[21,3]})
  assert.deepEqual([a.winners,a.losers],[['player','partner'],['bot']])
  assert.deepEqual(b.winners,['partner','player'])
  const alone=sides({partner:{},score:[3,21]})
  assert.deepEqual([alone.winners,alone.losers],[['bot'],['player','partner']])
})
test('votes: most win, a tie is left to chance, and only known finishes count',()=>{
  assert.equal(decide(['duet','band','band'],2,()=>0),'band')
  assert.ok(['duet','band'].includes(decide(['duet','band'],2,()=>.99)))
  const v=new FinishVote([0,2],2,()=>0)
  assert.equal(v.vote(1,'duet'),false,'the other team')
  assert.equal(v.vote(0,'siu'),false)
  assert.equal(v.vote(0,'__proto__'),false)
  assert.ok(v.vote(0,'duet')&&v.vote(0,'band'),'you can change your mind')
  v.step(voteTime-1)
  assert.equal(v.chosen,null)
  assert.ok(v.vote(2,'band'))
  v.step(.6)
  assert.equal(v.chosen,'band')
  assert.equal(v.vote(0,'duet'),false,'too late')
  assert.ok(new FinishVote([],1).chosen,'bots do not wait')
})
test('an online room lets the winners vote and tells everybody, the stands too',()=>{
  const room=new MatchRoom({net:true,name:'Ana'})
  room.flip=()=>0
  room.add(1,3,'partner',0,'Ben');room.add(2,4,'opponent',0,'Cy')
  room.ready(0);room.ready(1);room.ready(2)
  room.match.score=[20,3]
  room.match.point(0,'')
  assert.ok(room.match.over)
  const tick=ms=>room.step(room.last+ms)
  tick(100)
  assert.equal(room.choose(2,'duet'),false,'they lost')
  assert.ok(room.choose(0,'duet'))
  assert.deepEqual(room.frame(1).state.finish.votes,[[0,'duet']])
  assert.ok(room.choose(1,'duet'))
  for(let i=0;i<8;i++)tick(100)
  for(const id of [0,1,2])assert.equal(room.frame(id).state.finish.chosen,'duet')
  const seen=readShow(JSON.parse(JSON.stringify(room.audience())))
  assert.equal(seen.finish.chosen,'duet')
  assert.ok(room.regroup())
  assert.equal(room.ending,null)
  assert.deepEqual(readFinish({chosen:'constructor',votes:[[9,'duet'],[0,'x']],left:1e9}),{left:voteTime,chosen:null,votes:[]})
})
