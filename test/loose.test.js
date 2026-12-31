import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice,looseRisk,attackable} from '../public/practice.js'
import {suggest,reason} from '../public/scoreboard.js'
import {Duel} from '../duel.js'

const idle=new Set()
function withRandom(value,run){
  const old=Math.random
  Math.random=()=>value
  try{return run()}finally{Math.random=old}
}
// Two players, with a hard smash on its way to seat 1.
function defend(){
  const d=new Duel(true)
  d.wait=0;d.rally=1
  const [h,r]=d.games
  h.player.stroke=3
  const g=new Practice()
  g.press('l')
  for(let i=0;i<220&&g.phase==='incoming';i++)g.step(idle)
  h.path=g.path;h.p=g.path[0]
  d.pass(0,true)
  return {d,r}
}
test('fast smashes and rushed contact leave more loose replies',()=>{
  assert.ok(looseRisk(.8,150)<.05)
  assert.ok(looseRisk(.4,150)>looseRisk(.7,150))
  assert.ok(looseRisk(.5,200)>looseRisk(.5,150)+.2)
  assert.equal(looseRisk(.7),0)
  assert.ok(looseRisk(.2)>.3)
  assert.ok(looseRisk(0,300)<=.8)
})
test('a rushed block pops up where the smasher can finish it, and a clean roll stays tight',()=>{
  for(const [roll,loose] of [[0,true],[.999,false]])withRandom(roll,()=>{
    const {d,r}=defend()
    assert.ok(r.smashIncoming)
    d.press(1,'j',true)
    for(let i=0;i<200&&d.receiver===1&&!d.wait;i++)d.step()
    if(d.wait)assert.fail('the block was missed')
    const h=d.games[0]
    assert.equal(!!h.loose,loose)
    assert.equal(attackable(h.path),loose)
    assert.equal(h.player.receiving,!loose)
    assert.equal(!!d.state(0).loose,loose)
    if(!loose)return
    assert.equal(suggest(d.state(0)),3)
    d.press(0,'l',true)
    for(let i=0;i<240&&d.receiver===0&&!d.wait;i++){
      d.press(0,'w',h.player.z>h.guide.z+.1)
      d.step()
    }
    assert.equal(h.player.stroke,3)
    assert.ok(h.quality>=.84,'quality '+h.quality)
    for(let i=0;i<240&&!d.wait;i++)d.step()
    assert.deepEqual(d.score,[1,0])
    assert.match(reason({...d.state(0),match:true}),/put it away/)
  })
})
test('serves are never loose and warm-up partners never pop one up',()=>{
  for(const key of ['j','i'])for(const charge of [.3,.45,.6,.75]){
    const d=new Duel()
    d.serve()
    const h=d.games[0]
    h.serviceKey=key;h.charge=charge
    h.launchServe()
    d.step()
    assert.ok(!d.games[1].loose||d.games[1].fault,key+charge)
  }
  withRandom(0,()=>{
    const g=new Practice(true,()=>{},{mode:'warmup',warm:undefined})
    g.press('i')
    for(let i=0;i<900;i++){g.step(idle);assert.ok(!g.loose)}
  })
})
test('a singles bot pops up a hard smash and punishes yours, down or flat past you',()=>{
  withRandom(0,()=>{
    const g=new Practice(true,()=>{},{level:'Hard'})
    g.lastShot='Smash';g.speed=190;g.hits=2
    g.start({x:.4,y:.8,z:-3.6})
    assert.ok(g.loose)
    for(const [luck,stroke] of [[.9,3],[0,1]])withRandom(luck,()=>{
      g.gift=true;g.lastShot='Block';g.hits=2
      g.start({x:.4,y:2.3,z:-2.4})
      assert.equal(g.bot.stroke,stroke)
      const end=g.path.at(-1)
      assert.ok(!end.net&&g.path.length<75,'fast '+g.path.length)
      if(stroke===1)assert.ok(end.z>5.2,'to the back')
    })
  })
})
test('Easy and Normal bots leave your weak ones alone, only Hard and Pro kill them',()=>{
  for(const [level,kills] of [['Easy',false],['Normal',false],['Hard',true],['Pro',true],['Legend',true]])withRandom(.9,()=>{
    const g=new Practice(true,()=>{},{level})
    g.hits=2;g.gift=true;g.lastShot='Block';g.hunt=false
    g.start({x:.4,y:2.3,z:-2.4})
    assert.equal(g.bot.stroke===3,kills,level)
  })
})
