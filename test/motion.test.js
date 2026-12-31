import {test} from 'node:test'
import assert from 'node:assert/strict'
import {plan} from '../public/physics.js'
import {Practice} from '../public/practice.js'
import {pose} from '../public/motion.js'
import {reach} from '../public/rackets.js'

test('a sprint takes a few long strides, small shuffles stay in order, and the feet settle',()=>{
  const game=new Practice()
  game.player.x=-2.8
  const idle=new Set()
  for(let i=0;i<30;i++)game.move(idle)
  let steps=0,before
  const from=game.player.x
  for(let i=0;i<88;i++){
    game.move(new Set('d'))
    const {feet}=game.player
    steps+=feet.filter(f=>f.planted).length
    if(before)feet.forEach((f,j)=>{
      const b=before[j]
      if(!f.lift&&!b.lift)assert.ok(Math.hypot(f.x-b.x,f.z-b.z)<.05,'planted shoe stays put at '+i)
    })
    before=feet.map(f=>({...f}))
  }
  const metres=game.player.x-from
  assert.ok(metres>3)
  assert.ok(metres/steps>.68,metres+' m in '+steps+' steps')
  for(let i=0;i<90;i++)game.move(idle)
  const [left,right]=game.player.feet
  assert.ok(left.x<right.x-.2,'uncrossed after stopping')
  assert.ok(game.player.feet.every(f=>f.lift<.001))
  // A gentle adjustment never crosses the legs.
  game.stroll=[-1.6,0]
  for(let i=0;i<60;i++){
    game.move(idle)
    assert.ok(game.player.feet[0].x<game.player.feet[1].x)
  }
})
test('racket meets the shuttle on both sides and recovers after impact',()=>{
  for(const x of [0,1.45]){
    const game=new Practice()
    game.player.x=x
    game.press('j')
    for(let i=0;i<240&&game.phase==='incoming';i++)game.step(new Set())
    assert.equal(game.phase,'outgoing')
    const a=game.player
    const swing=pose(a,game.clock)
    assert.deepEqual(swing.tip,[game.p.x-a.x,game.p.y-a.jump,game.p.z-a.z])
    for(let i=0;i<55;i++)game.step(new Set())
    assert.equal(a.swing,0)
    assert.ok(pose(a,game.clock).tip[0]>.4)
  }
})
test('a drop swings down softly in front, a smash finishes lower with extra body rotation',()=>{
  function atFollowThrough(key,x=0){
    const game=new Practice()
    game.player.x=x
    game.press(key)
    for(let t=0;t<200&&game.phase==='incoming';t++)game.step(new Set())
    const duration=game.player.duration
    assert.ok(duration)
    const impact=pose(game.player,game.clock)
    for(let t=0;t<duration*60;t++)game.step(new Set())
    return {impact,finish:pose(game.player,game.clock)}
  }
  const drop=atFollowThrough('j'),smash=atFollowThrough('l'),back=atFollowThrough('k',1.7)
  assert.ok(drop.finish.tip[1]>smash.finish.tip[1]+.35)
  assert.ok(drop.finish.tip[2]<-1&&drop.finish.tip[1]<drop.impact.tip[1]-1,'the racket comes down in front')
  assert.ok(Math.abs(smash.finish.rotation)>Math.abs(drop.finish.rotation)+.35)
  assert.ok(back.impact.rotation<-.95 && back.finish.tip[0]<-.4)
  assert.ok(Math.abs(back.impact.hipYaw-back.impact.rotation)>.4)
})

test('a scissor landing catches on the non-racket foot before the racket leg steps through',()=>{
  const game=new Practice()
  game.press('l')
  const idle=new Set()
  while(game.phase==='incoming')game.step(idle)
  const [left,right]=game.player.feet
  assert.ok(left.lift>.04&&right.lift>.1)
  for(let n=0;n<13;n++)game.step(idle)
  assert.equal(left.lift,0)
  assert.ok(right.lift>.1)
  const planted=[left.x,left.z]
  for(let n=13;n<24;n++){
    game.step(idle)
    assert.deepEqual([left.x,left.z],planted)
  }
  assert.equal(right.lift,0)
  assert.ok(right.z<left.z)
})

test('released keys give a brief recovery, manual movement overrides it',()=>{
  const run=()=>{
    const game=new Practice()
    game.player.x=1.6
    game.press('i')
    while(game.phase==='incoming')game.step(new Set())
    return game
  }
  const g=run()
  const x=g.player.x
  for(let i=0;i<80;i++)g.step(new Set())
  assert.ok(g.player.x<x-.4&&g.player.x>x-.9)
  assert.equal(g.player.recovery,null)
  const other=run()
  other.step(new Set('d'))
  assert.equal(other.player.recovery,null)
  assert.ok(other.player.vx>0)
})

test('both rackets stay the same length and move continuously through prepared shots',async()=>{
  const {faceCourt}=await import('../public/opponent.js')
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
  for(const [key,x,z] of [['j',0,3.78],['j',1.45,3.78],['k',0,4.5],['i',0,2.4],['l',0,3.78]]){
    const g=new Practice(true)
    Object.assign(g.player,{x,z})
    g.press(key)
    const previous=[]
    for(let tick=0;tick<255;tick++){
      g.step(new Set())
      for(const [side,a] of [g.player,faceCourt(g.bot)].entries()){
        const p=pose(a,g.clock)
        assert.ok(Math.abs(distance(p.hand,p.tip)-reach)<1e-6)
        if(previous[side]){
          assert.ok(distance(previous[side].tip,p.tip)<.28,'tip '+key+' at '+tick)
          assert.ok(distance(previous[side].elbow,p.elbow)<.20,'elbow '+key+' at '+tick)
        }
        previous[side]=p
      }
      if(g.count===2)break
    }
  }
})

test('Shift with a clear, drop or smash turns the back to the net for a smooth backhand',async()=>{
  const {plan}=await import('../public/physics.js')
  const run=(key,tx,x,z,rise,start,shift,jump)=>{
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'})
    g.moveAssist=true;g.serve();g.server=1;g.fault='';g.rally=true;g.hits=3;g.phase='incoming'
    g.path=plan({rise},tx,6.1,1,{x:0,y:1.6,z:-3});g.p=g.path[0];g.tick=0;g.shot=null;g.bot.stroke=0
    Object.assign(g.player,{x,z,vx:0,vz:0,receiving:false,serviceSide:0});g.findGuide()
    let before,quickest=0,after=0
    while(after<60){
      const on=g.phase==='incoming'&&g.tick/120>=start&&!after
      if(on&&g.shot===null){g.press(key);if(jump)g.press(' ')}
      g.step(new Set(on?[key,...shift?['shift']:[]]:[]))
      if(after)after++
      else if(g.phase!=='incoming'){
        after=1
        assert.equal(g.phase,'outgoing',key)
        g.atHit={turn:g.player.turn,back:g.player.back,jump:g.player.jump,rotation:pose(g.player,0).rotation,feet:g.player.feet.map(f=>({...f}))}
      }
      const {tip}=pose(g.player,0)
      if(before&&g.tick/120>start+.1)quickest=Math.max(quickest,Math.hypot(...tip.map((v,i)=>v-before[i])))
      before=tip
    }
    return {g,quickest,...g.atHit}
  }
  for(const key of ['i','j','l'])for(const [tx,x,z,rise,start] of [[-1.6,.3,3.8,9,.4],[0,0,4,9,.4],[-2,.5,3.3,9.5,.5]]){
    const {g,quickest,turn,back,rotation,feet:[left,right]}=run(key,tx,x,z,rise,start,true)
    assert.equal(g.stroke,'Backhand')
    assert.ok(turn>.9&&back>.9,key+' turned '+turn)
    assert.ok(Math.cos(rotation)<-.5,'back to the net')
    assert.ok(right.x<left.x-.25&&right.z>left.z+.2&&right.lift<.03,'the racket foot is down, past the other one')
    assert.ok(quickest<.36,'no jump in the swing '+quickest)
    assert.ok(g.quality>.65,key+' a real shot '+g.quality)
    assert.ok(Math.abs(g.player.turn)<.35,'facing the net again '+g.player.turn)
  }
  // It is hit off the floor, and slower than the overhead smash.
  const back=run('l',-1,.2,4,9,.4,true,true),over=run('l',-1,.2,4,9,.4,false)
  assert.equal(back.jump,0)
  assert.notEqual(over.g.stroke,'Backhand')
  assert.ok(back.g.speed<over.g.speed*.9&&back.g.speed>110,back.g.speed+' '+over.g.speed)
  // Without Shift nobody turns round, not even when they are late.
  for(const [key,rise] of [['i',7.5],['j',9.5]]){
    const late=run(key,-2,.5,3.3,rise,.4,false)
    assert.ok(late.turn<.3&&late.back<.3,late.turn+' '+late.back)
    assert.ok(late.quickest<.36,'reaches for it smoothly '+late.quickest)
  }
})

test('an upright backhand lands on the racket foot across the body, then uncrosses without sliding',()=>{
  for(const key of ['k']){
    const g=new Practice(true)
    g.player.x=1.7
    g.press(key)
    let hit=0,before
    for(let n=0;n<330&&hit<75;n++){
      g.step(new Set())
      const [left,right]=g.player.feet
      if(g.phase==='outgoing'&&!hit++){
        assert.equal(g.stroke,'Backhand')
        assert.ok(right.x<left.x-.3,key+' racket foot crosses')
        assert.ok(right.lift<.02,key+' racket foot is down at contact')
      }
      if(before)for(const [i,f] of [left,right].entries()){
        const b=before[i],moved=Math.hypot(f.x-b.x,f.z-b.z)
        assert.ok(moved<.13,key+' step speed '+moved)
        if(hit&&!f.lift&&!b.lift)assert.ok(moved<.012,key+' slide '+moved+' at '+hit)
      }
      before=[left,right].map(({x,z,lift})=>({x,z,lift}))
    }
    const [left,right]=g.player.feet
    assert.ok(right.x>left.x+.1,key+' feet uncross')
  }
})

test('the upper body leans into a run, settles after a stop and never snaps',()=>{
  const g=new Practice()
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
  let before
  const run=(key,ticks)=>{
    const poses=[]
    for(let i=0;i<ticks;i++){
      g.step(new Set(key))
      const p=pose(g.player,g.clock)
      if(before){
        assert.ok(distance(before.tip,p.tip)<.12,'racket at '+key+i)
        assert.ok(distance(before.freeHand,p.freeHand)<.1,'free hand at '+key+i)
        assert.ok(Math.abs(before.rotation-p.rotation)<.2,'shoulders at '+key+i)
      }
      poses.push(before=p)
    }
    return poses
  }
  run('',30)
  const right=run('d',40)
  assert.ok(Math.max(...right.map(p=>p.lean))>.15)
  assert.ok(Math.max(...right.map(p=>p.tip[1]))-Math.min(...right.map(p=>p.tip[1]))>.1,'racket arm is not frozen')
  const stop=run('',80)
  assert.ok(Math.min(...stop.map(p=>p.lean))<stop.at(-1).lean-.01,'weight carries past the stop')
  assert.ok(Math.abs(stop.at(-1).lean-stop.at(-8).lean)<.01,'then it settles')
  const back=run('s',45)
  assert.ok(Math.max(...back.map(p=>p.rotation))>.6,'side-on when running back')
  run('w',45);run('a',45);run('d',45)
})

test('a backhand serve hangs the racket across the body, elbow up, from both courts and through the hit',()=>{
  for(const score of [[0,0],[1,0]]){
    const g=new Practice(false,()=>{},{mode:'match'})
    g.score=score
    g.serve()
    for(let i=0;i<60;i++)g.step(new Set())
    const check=when=>{
      const p=pose(g.player,g.clock)
      assert.ok(p.hand[1]-p.tip[1]>.1&&p.hand[1]-p.tip[1]<.3,'head below the hand '+when)
      assert.ok(p.hand[1]>1.1&&p.hand[1]<1.3&&p.tip[1]<1.15,'chest high at most '+when)
      assert.ok(p.hand[2]<-.2&&p.tip[2]<-.15,'in front '+when)
      assert.ok(p.tip[0]<p.hand[0]-.35,'across the body '+when)
      const [left,right]=g.player.feet
      assert.ok(right.z<left.z-.3&&!right.lift&&!left.lift,'racket foot forward, both down '+when)
      return p
    }
    check('waiting')
    g.press('i')
    for(let i=0;i<80;i++){g.step(new Set('i'));check('charging')}
    const {x,y,z}=g.p
    g.release('i')
    const p=check('at contact')
    assert.ok(Math.hypot(p.tip[0]+g.player.x-x,p.tip[1]-y,p.tip[2]+g.player.z-z)<.02,'strings meet the shuttle')
  }
})
test('waiting for a serve is low and side-on with the racket up and the other foot forward',()=>{
  const g=new Practice(false,()=>{},{mode:'match'})
  g.server=1
  g.serve()
  const before=pose(g.player,g.clock)
  for(let i=0;i<70;i++)g.step(new Set())
  assert.equal(g.phase,'receive')
  const you=()=>{
    const p=pose(g.player,g.clock),[left,right]=g.player.feet
    return {p,left,right}
  }
  const {p,left,right}=you()
  assert.ok(p.hip<before.hip-.05,'knees bent')
  assert.ok(p.rotation>.35,'racket shoulder back')
  assert.ok(p.tip[1]>p.hand[1]+.35&&p.tip[1]>p.pivot[1]+.2&&p.tip[2]<-.2,'racket up in front')
  assert.ok(left.z<right.z-.4,'other foot forward')
  while(g.phase==='receive')g.step(new Set())
  let last=pose(g.player,g.clock)
  for(let i=0;i<60;i++){
    g.step(new Set())
    const now=pose(g.player,g.clock)
    assert.ok(Math.hypot(...now.tip.map((v,j)=>v-last.tip[j]))<.12,'no jump out of the stance')
    last=now
  }
  assert.ok(g.player.await<.1)
})

test('clears and jump smashes load side-on, hips first, and never flip to the front',()=>{
  for(const [key,z] of [['i',3],['l',2.5]]){
    const g=new Practice()
    g.player.z=z
    g.press(key)
    const seen=[]
    let before
    while(g.phase==='incoming'&&g.tick<900){
      const p=pose(g.player,g.clock)
      if(before)assert.ok(Math.abs(p.rotation-before.rotation)<.2,key+' shoulders snap')
      before=p
      seen.push(p)
      g.step(new Set())
    }
    assert.equal(g.phase,'outgoing')
    const top=Math.max(...seen.map(p=>p.rotation))
    assert.ok(top>1.2&&top<1.5,key+' shoulders '+top)
    assert.ok(Math.max(...seen.map(p=>p.hipYaw))>.7,key+' hips')
    assert.ok(Math.abs(pose(g.player,g.clock).rotation)<.2,key+' square at contact')
  }
})
test('receiving, the legs bend without dropping to the floor and the racket never jumps',()=>{
  const from={x:.2,y:1.1,z:-1.2},high={x:0,y:2.55,z:-4}
  const cases=[]
  for(const [x,start] of [[.9,0],[-1.1,0],[1.6,-.3],[-1.6,.3],[2.2,-1.6]])for(const key of ['i','j'])cases.push({path:plan({rise:3.6},x,1.05,1,from),x:start,z:Math.abs(x)>1.5?4.4:3.4,key,stroke:2})
  for(const [x,start] of [[.6,0],[-.7,0],[1.7,0],[-1.8,0],[2.4,-.9]])for(const key of ['i','j'])cases.push({path:plan({rise:-2.2},x,3.9,1,high),x:start,z:4,key,stroke:3})
  for(const {path,x,z,key,stroke} of cases){
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'}),a=g.player,name=key+' '+x+' to '+path.at(-1).x.toFixed(1)
    g.moveAssist=true;g.server=1;g.phase='incoming';g.hits=5;g.rally=true;g.fault=''
    Object.assign(a,{x,z,vx:0,vz:0,receiving:true,serviceSide:0});g.bot.stroke=stroke
    g.path=path;g.p=path[0];g.tick=0;g.shot=null;g.findGuide()
    let was,lowest=1
    for(let t=0;t<150;t++){
      if(t===16)g.press(key)
      g.step(new Set(t>=16&&g.phase==='incoming'?[key]:[]))
      const p=pose(a,g.clock)
      lowest=Math.min(lowest,p.hip)
      if(was&&t>20)assert.ok(Math.hypot(...p.tip.map((v,i)=>v-was.tip[i]))<.42,name+' racket jumps at '+t)
      was=p
    }
    assert.ok(lowest>.56,name+' hips '+lowest)
  }
})
test('one that is out of reach still gets a real swing, and it is never counted as a hit',()=>{
  const g=new Practice(true,()=>{},{mode:'match',level:'Hard'}),a=g.player
  g.server=1;g.phase='incoming';g.hits=5;g.rally=true;g.fault=''
  Object.assign(a,{x:1.6,z:4.2,vx:0,vz:0,receiving:true,serviceSide:0});g.bot.stroke=3
  g.path=plan({rise:-2.2},-2.4,3.9,1,{x:0,y:2.55,z:-4});g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide()
  g.press('j')
  let swung=0
  for(let t=0;t<160;t++){g.step(new Set(['a']));if(a.swing)swung++}
  assert.ok(swung>10,'swings at it')
  assert.ok(a.missed)
  assert.equal(g.score[1],1,'and the point is lost as before')
  assert.equal(g.hits,5)
  // Pressed far too early for a high one, nobody swings at the air.
  const h=new Practice(true,()=>{},{mode:'match',level:'Hard'})
  h.moveAssist=true;h.server=1;h.phase='incoming';h.hits=5;h.rally=true;h.fault=''
  Object.assign(h.player,{x:-1.5,z:2,receiving:false,serviceSide:0})
  h.path=plan({rise:10},1.5,6,1,{x:0,y:1.2,z:-5});h.p=h.path[0];h.tick=0;h.shot=null;h.findGuide();h.press('i')
  for(let t=0;t<400&&h.phase==='incoming';t++)h.step(new Set(['i']))
  assert.equal(h.phase,'outgoing')
  assert.equal(h.player.missed,false)
})
test('a drive is punched out in front, on either side',()=>{
  for(const [x,start] of [[1.3,.1],[-1.4,-.3]]){
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'}),a=g.player
    g.moveAssist=true;g.server=1;g.phase='incoming';g.hits=5;g.rally=true;g.fault=''
    Object.assign(a,{x:start,z:3.9,receiving:true,serviceSide:0});g.bot.stroke=1
    g.path=plan({rise:2.6},x,5.6,1,{x:0,y:1.7,z:-4});g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide();g.press('k')
    let ahead=0
    for(let t=0;t<200&&(g.phase==='incoming'||a.swing);t++){g.step(new Set(g.phase==='incoming'?['k']:[]));if(a.swing)ahead=Math.min(ahead,pose(a,g.clock).tip[2])}
    assert.ok(ahead<-.95,'the racket finishes towards the net '+ahead)
  }
})
