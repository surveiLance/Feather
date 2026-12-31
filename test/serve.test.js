import {test} from 'node:test'
import assert from 'node:assert/strict'
import {best,botServe,zones} from '../public/service.js'
import {Practice} from '../public/practice.js'
import {Duel} from '../duel.js'
const idle=new Set()
const seats=[{doubles:false,line:6.7,wide:2.59},{doubles:true,line:5.94,wide:3.05}]
// Plays one serve. `x` counts to the server's right and `z` past the net.
function hit(key,power,aim=0,{score=0,doubles=false,bot=false}={}){
  const g=new Practice(true,()=>{},{mode:'match'})
  g.doubles=doubles
  g.start()
  g.server=Number(bot);g.score=bot?[0,score]:[score,0]
  g.serve()
  Object.assign(g,{serviceKey:key,charge:power,serveAim:aim})
  g.launchServe()
  const end=g.path.at(-1),dir=bot?-1:1
  return {g,fault:g.fault,x:end.x*dir,z:-end.z*dir}
}
const middle=key=>(best[key][0]+best[key][1])/2
test('the best part of the bar lands a high serve by the back line and a short one by the front line',()=>{
  for(const {doubles,line} of seats)for(const score of [0,1])for(const aim of [-1,0,1])for(const bot of [false,true])
    for(const power of [best.i[0]+.001,middle('i'),best.i[1]-.001]){
      const high=hit('i',power,aim,{score,doubles,bot})
      assert.equal(high.fault,'')
      // One aimed at the sideline comes down a little sooner.
      const wide=aim*(score%2?-1:1)<0
      assert.ok(high.z>line-(wide?1.25:.65)&&high.z<line-(wide?.65:.1),'deep '+high.z)
      const short=hit('j',middle('j'),aim,{score,doubles,bot})
      assert.equal(short.fault,'')
      assert.ok(short.z>1.98&&short.z<2.35,'tight '+short.z)
    }
})
test('left, middle and right are the server’s own, from either court and either end',()=>{
  for(const key of ['i','j'])for(const {doubles,wide} of seats)for(const score of [0,1])for(const bot of [false,true]){
    const [l,m,r]=[-1,0,1].map(aim=>hit(key,middle(key),aim,{score,doubles,bot}).x)
    assert.ok(m-l>.7&&r-m>.7,'clearly apart')
    // Always inside the box diagonally opposite.
    for(const x of [l,m,r]){
      const across=score%2?x:-x
      assert.ok(across>.1&&across<wide-.1,'in the box '+across)
    }
  }
})
test('a well-timed serve aimed at the sideline leaves at a much steeper angle, the same from both boxes',()=>{
  for(const key of ['i','j'])for(const {doubles,wide} of seats)for(const bot of [false,true]){
    const angle=(score,aim,power=middle(key))=>{
      const {g,x,z}=hit(key,power,aim,{score,doubles,bot}),dir=bot?-1:1,from=g.path[0]
      return {turn:Math.atan2(x-from.x*dir,z+from.z*dir)*180/Math.PI,x}
    }
    // Even scores serve from the right, so left is the wide side, and the other way round.
    for(const [score,aim] of [[0,-1],[1,1]]){
      const out=angle(score,aim),straight=angle(score,0),early=angle(score,aim,zones[key][0]+.03)
      assert.ok(aim*(out.turn-straight.turn)>6.5,'steeper '+(out.turn-straight.turn))
      assert.ok(Math.abs(out.x)>wide-.2,'close to the sideline '+out.x)
      assert.ok(Math.abs(early.x)<Math.abs(out.x)-.3,'only with good timing')
    }
  }
})
test('the server stands by the middle line and the receiver in the middle of the box across from it',()=>{
  for(const score of [0,1])for(const server of [0,1]){
    const side=score?-1:1,g=new Practice(true,()=>{},{mode:'match'})
    g.server=server;g.score=server?[0,score]:[score,0];g.serve()
    const [from,to]=server?[g.bot,g.player]:[g.player,g.bot]
    assert.deepEqual([from.x,to.x],[.72*side,1.2*side])
    const d=new Duel()
    d.server=server;d.score=server?[0,score]:[score,0];d.serve()
    assert.ok(Math.abs(d.games[server].player.x-.72*side)<.01)
    assert.ok(Math.abs(d.games[1-server].player.x-1.2*side)<.01)
    assert.deepEqual([d.state(server).spots.x,d.state(1-server).spots.x],[.72*side,1.2*side])
  }
})
test('all of the green is in, but off the best part it is short and central, or close to the line',()=>{
  for(const key of ['i','j'])for(const {doubles} of seats)for(const score of [0,1])for(const aim of [-1,0,1]){
    const [lo,hi]=zones[key]
    for(let p=lo+.002;p<hi;p+=.01)assert.equal(hit(key,p,aim,{score,doubles}).fault,'',key+p+aim)
    for(const p of [lo-.04,hi+.04])assert.notEqual(hit(key,p,aim,{score,doubles}).fault,'')
  }
  const good=hit('i',middle('i'),-1),early=hit('i',zones.i[0]+.02,-1),late=hit('i',zones.i[1]-.01,-1)
  assert.ok(early.z<good.z-1.5,'falls well short')
  assert.ok(Math.abs(early.x)<Math.abs(good.x)-.3,'drifts to the middle')
  assert.ok(late.z>good.z&&late.x<good.x,'runs towards both lines')
  assert.equal(good.g.quality,1)
  assert.ok(early.g.quality<.2&&late.g.quality<.2)
  assert.match(good.g.serveNote,/Perfect/)
  assert.match(early.g.serveNote,/later/)
  assert.match(late.g.serveNote,/sooner/)
})
test('A, S and D aim the serve before or while the bar runs, and the next serve starts in the middle',()=>{
  for(const [press,x] of [[['a'],-1],[['d'],1],[['d','s'],0],[['a','d'],1],[['aimLeft'],-1]]){
    const d=new Duel()
    while(d.wait>0)d.step()
    d.press(0,'i',true)
    for(const key of press){d.press(0,key,true);d.press(0,key,false)}
    assert.equal(d.state(0).serveAim,x)
    while(d.games[0].charge<middle('i'))d.step()
    d.press(0,'i',false)
    const end=d.games[0].path.at(-1).x
    assert.ok(Math.abs(end-[-2.47,-1.28,-.33][x+1])<.1,press+' '+end)
    d.serve()
    assert.equal(d.games[0].serveAim,0)
  }
})
test('a beginner’s one button always finds the best part and can still aim',()=>{
  const g=new Practice(true,()=>{},{mode:'match'})
  g.beginner=true
  g.start()
  g.press(' ');g.press('d')
  while(g.phase==='serve')g.step(idle)
  assert.equal(g.quality,1)
  assert.equal(g.serveNote,'')
  assert.ok(g.path.at(-1).x>-.6)
})
test('bots always serve in, and the hard ones closer to the best spot',()=>{
  const miss={}
  for(const steady of [1.25,1,.65])for(const key of ['i','j']){
    let off=0
    for(let i=0;i<400;i++){
      const {charge,aim}=botServe(key,steady)
      assert.ok(charge>zones[key][0]&&charge<zones[key][1]&&[-1,0,1].includes(aim))
      off+=Math.abs(charge-middle(key))/400
    }
    miss[steady]=(miss[steady]||0)+off
  }
  assert.ok(miss[.65]<miss[1]&&miss[1]<miss[1.25])
})
