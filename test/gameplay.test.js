import {restTime,readyTime} from '../public/celebrate.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice,attackable} from '../public/practice.js'
import {TeamMatch} from '../public/teams.js'
import {plan,outside} from '../public/physics.js'
import {Duel} from '../duel.js'
const idle=new Set()
function advance(g,n,keys=idle){
  for(let i=0;i<n;i++)g.step(keys)
}
function serve(key,n){
  const g=new Practice(true,()=>{},{mode:'match'})
  g.start()
  assert.equal(g.phase,'serve')
  g.press(key)
  advance(g,n)
  g.release(key)
  return g
}
test('two serve timing windows, short and deep landings, early and late faults',()=>{
  const short=serve('j',62),deep=serve('i',99)
  assert.equal(short.fault,'')
  assert.equal(deep.fault,'')
  assert.ok(short.path.at(-1).z< -1.98&&short.path.at(-1).z> -3)
  assert.ok(deep.path.at(-1).z< -5&&deep.path.at(-1).z> -6.7)
  for(const [key,ticks,reason] of [['j',10,'Net'],['i',138,'Long'],['j',135,'Wide']]){
    const g=serve(key,ticks)
    assert.equal(g.fault,reason)
    assert.equal(g.goal,null)
    advance(g,g.path.length)
    assert.deepEqual(g.score,[0,1])
  }
})
test('the player can move between points while the score stays fixed',()=>{
  const g=serve('i',5)
  advance(g,g.path.length)
  g.bot.cheer=null
  const x=g.player.x
  advance(g,60,new Set('d'))
  assert.ok(g.player.x>x+.5)
  assert.equal(g.phase,'rest')
  assert.deepEqual(g.score,[0,1])
  // Walks back to receive, settles, and only then does the bot serve.
  let ticks=60
  while(g.phase==='rest'){advance(g,1);ticks++}
  assert.ok(ticks>=restTime*120-3,'time to react')
  assert.equal(g.phase,'receive')
  assert.ok(Math.hypot(g.player.x+1.2,g.player.z-3.53)<.05,'in the middle of the box')
  assert.ok(g.player.feet,'without resetting the feet')
  advance(g,Math.round((readyTime-.1)*120))
  assert.equal(g.phase,'receive')
  advance(g,16)
  assert.equal(g.phase,'incoming')
})
test('a held net or clear chases forward while the direction aims either side',()=>{
  for(const shot of ['i','j'])for(const dir of ['a','d'])for(const type of ['Drop','Net shot']){
    const g=new Practice(false,()=>{},{mode:'trainer',shots:[type],level:'Normal'})
    g.start()
    assert.equal(g.netOnly,true)
    advance(g,40)
    g.press(' ')
    assert.equal(g.shot,null)
    assert.ok(!g.jumpRequested)
    // The wrong shot is remembered as a weak one until the right one replaces it.
    for(const key of ['k','l']){g.press(key);assert.equal(g.shot,2);assert.equal(g.weak,true)}
    g.press(shot)
    assert.equal(g.weak,false)
    for(let t=0;t<200&&g.phase==='incoming';t++)g.step(new Set('w'+dir+shot))
    assert.equal(g.phase,'outgoing')
    const end=g.path.at(-1)
    assert.ok((dir==='a'?-1:1)*end.x>1.7)
    assert.ok(shot==='i'?end.z< -5:end.z<0&&end.z> -1)
  }
})
test('a wrong attack comes back as a weak return, never a miss',()=>{
  for(const beginner of [false,true])for(const feed of ['Net shot','Drop']){
    const g=new Practice(false,()=>{},{mode:'trainer',shots:[feed],level:'Normal'})
    g.beginner=beginner
    g.start()
    advance(g,30)
    g.press('l')
    for(let t=0;t<240&&g.phase==='incoming';t++)g.step(new Set('wl'))
    assert.equal(g.phase,'outgoing')
    assert.equal(g.feedback,'Too low to smash')
    const end=g.path.at(-1)
    // Midcourt: they can attack it, but it is no free kill at the net.
    assert.ok(!end.net&&end.z<-3.75&&end.z>-5)
    assert.equal(attackable(g.path.map(p=>({...p,x:-p.x,z:-p.z}))),false)
    assert.ok(Math.max(...g.path.map(p=>p.y))>2.3)
  }
})
test('a beginner smash goes down from anywhere, slower from the back',()=>{
  const smash=wanted=>{
    for(let n=0;n<400;n++){
      const g=new Practice(false,()=>{},{mode:'match',level:'Hard'})
      g.beginner=true;g.stamina=false
      g.start()
      for(let i=0;i<5000&&g.phase!=='over';i++){
        if(g.phase==='serve'&&!g.server&&!g.serviceKey)g.press('i')
        if(g.phase==='incoming'&&g.shot===null&&!g.fault&&!g.player.receiving){
          g.press('l')
          if(g.deep===wanted){
            while(g.phase==='incoming')g.step(new Set())
            if(g.phase==='outgoing')return g
          }
        }
        g.step(new Set())
      }
    }
  }
  // Single ones differ a lot, so look at the middle of five.
  const five=wanted=>Array.from({length:5},()=>smash(wanted)).sort((a,b)=>a.speed-b.speed)
  const [far,near]=[five(true),five(false)],deep=far[2],short=near[2]
  for(const g of [...far,...near]){
    assert.equal(g.lastShot==='Smash'||g.lastShot==='Net kill',true)
    assert.ok(Math.max(...g.path.map(p=>p.y))<g.path[0].y+.05,'it never rises')
    assert.ok(!g.path.at(-1).net&&g.path.at(-1).z<0)
  }
  assert.ok(deep.speed<short.speed)
})
test('one button runs, picks the shot, times the serve and aims for a beginner',()=>{
  const g=new Practice(false,()=>{},{mode:'match',level:'Easy'})
  g.beginner=true
  g.start()
  g.press(' ')
  while(g.phase==='serve')g.step(idle)
  assert.equal(g.fault,'')
  while(g.phase==='outgoing')g.step(idle)
  if(g.phase!=='incoming')return
  const from=Math.hypot(g.player.x-g.guide.x,g.player.z-g.guide.z)
  advance(g,60)
  assert.equal(g.shot,null)
  assert.ok(Math.hypot(g.player.x-g.guide.x,g.player.z-g.guide.z)<Math.max(.3,from))
  g.press('d')
  g.press(' ')
  assert.notEqual(g.shot,null)
  while(g.phase==='incoming')g.step(idle)
  assert.equal(g.phase,'outgoing')
  assert.ok(g.path.at(-1).x>1)
})
test('tired smashes lose pace and resting restores stamina',t=>{
  t.mock.method(Math,'random',()=>.99)
  const smash=(energy,stamina=true)=>{
    const g=new Practice()
    g.press('l')
    advance(g,105)
    g.stamina=stamina
    g.energy=energy
    g.rested=0
    while(g.phase==='incoming')g.step(idle)
    return g
  }
  const strong=smash(100),weak=smash(10)
  const unlimited=smash(100,false)
  assert.equal(unlimited.speed,strong.speed)
  assert.equal(unlimited.energy,100)
  assert.equal(smash(10,false).speed,strong.speed)
  assert.equal(strong.energy,80)
  assert.equal(weak.energy,0)
  assert.ok(weak.speed<strong.speed&&weak.speed>strong.speed*.75,[weak.speed,strong.speed])
  advance(weak,110)
  assert.ok(weak.energy>0)
})
test('a mistimed human serve costs exactly one point in a room',()=>{
  const d=new Duel()
  while(d.wait>0)d.step()
  d.press(0,'j',true)
  d.press(0,'j',false)
  for(let t=0;t<260&&!d.wait;t++)d.step()
  assert.deepEqual(d.score,[0,1])
  assert.equal(d.server,1)
  const x=d.games[1].player.x
  d.press(1,'d',true)
  advance(d,40)
  assert.ok(d.games[1].player.x>x+.4)
  while(d.wait>0)d.step()
  assert.equal(d.state(1).phase,'serve')
  assert.equal(d.state(0).phase,'receive')
})

test('assisted movement reaches a deep left clear while the stick aims right',()=>{
  const g=new Practice(false,()=>{},{mode:'trainer',shots:['Clear'],level:'Normal'})
  g.moveAssist=true
  g.start()
  g.press('i')
  const input=new Set(['i','d'])
  advance(g,1,input)
  assert.ok(g.player.x<0&&g.player.x>-.01)
  for(let n=0;n<360&&g.phase==='incoming';n++)g.step(input)
  assert.equal(g.hits,1)
  assert.ok(g.player.x<0&&g.player.z>4.6)
  assert.ok(g.path.at(-1).x>1.2)
})

test('low pickups on either tramline have a safe option over the tape',()=>{
  for(const x of [-2.28,2.28])for(const z of [-.42,-.53]){
    const g=new Practice(true)
    g.lastShot='Block'
    g.hits=1
    g.start({x,y:.45,z})
    const last=g.path.at(-1)
    assert.ok(!last.net&&last.z>0&&last.z<6.7&&Math.abs(last.x)<2.59)
  }
})
test('beginner remembers a short aim tap and runs to contact after release',()=>{
  const g=new Practice(true)
  g.beginner=true
  g.press('i')
  g.release('i')
  g.step(new Set('d'))
  while(g.phase==='incoming')g.step(idle)
  assert.equal(g.hits,1)
  assert.ok(g.path.at(-1).x>1)
})

test('beginner disables drive, centers automatically and accepts aim before or after a shot',()=>{
  for(const direction of ['aimLeft','aimCenter','aimRight',null]){
    const g=new Practice(true)
    g.beginner=true
    g.press('k')
    assert.equal(g.phase,'ready')
    g.start()
    g.press('k')
    assert.equal(g.shot,null)
    if(direction)g.press('aimLeft')
    g.press('i')
    if(direction&&direction!=='aimLeft')g.press(direction)
    g.step(new Set('w'))
    assert.equal(g.aim.z,0)
    while(g.phase==='incoming')g.step(idle)
    const x=g.path.at(-1).x
    if(direction==='aimLeft')assert.ok(x< -1.2)
    else if(direction==='aimRight')assert.ok(x>1.2)
    else assert.ok(Math.abs(x)<.1)
  }
})

test('a drive is slower than a smash even when tired, and costs less stamina',t=>{
  t.mock.method(Math,'random',()=>.99)
  const attack=(key,energy)=>{
    const g=new Practice(true)
    g.player.z=4.9
    g.start()
    g.press(key)
    for(let i=0;i<300&&g.phase==='incoming';i++){g.energy=energy;g.rested=0;g.step(idle)}
    assert.equal(g.phase,'outgoing')
    return g
  }
  for(const energy of [100,30,5]){
    const drive=attack('k',energy),smash=attack('l',energy)
    assert.ok(smash.speed>drive.speed*1.15,energy+' '+smash.speed+' '+drive.speed)
    assert.ok(smash.path.length<drive.path.length*.7)
  }
  assert.equal(attack('k',100).energy,93)
})
test('smashes, back clears and back drops can all be hit in the air, near the top of the jump',()=>{
  for(const [key,shot] of [['l','Smash'],['i','Clear'],['j','Drop']]){
    const g=new Practice(false,()=>{},{mode:'trainer',shots:['Clear'],level:'Normal'})
    g.moveAssist=true
    g.start()
    advance(g,30)
    g.press(key)
    g.press(' ')
    assert.equal(g.player.jump,0,'waits for the shuttle')
    Object.assign(g.player,{x:g.guide.x,z:g.guide.z})
    for(let t=0;t<300&&g.phase==='incoming';t++)g.step(idle)
    assert.equal(g.phase,'outgoing',shot)
    assert.equal(g.lastShot,shot)
    assert.ok(g.player.jumpedAtHit,shot+' in the air')
    assert.ok(!g.path.at(-1).net,shot+' clears the net')
  }
})

test('a poor clear or lift comes out low and short and is over sooner, a clean one goes up high',()=>{
  for(const doubles of [false,true])for(const y of [1.5,9.5]){
    const good=[],weak=[]
    for(let off=-2.1;off<2.15;off+=.15)for(const back of [-.9,-.45,0,.45]){
      const g=new Practice(true,()=>{},{mode:'match',level:'Hard'})
      g.serve();g.server=1;g.phase='incoming';g.fault='';g.hits=2;g.stamina=false;g.doubles=doubles
      Object.assign(g.player,{x:.3+off,z:(y<4?4.4:5.8)+back,receiving:y<4})
      g.path=plan({rise:y},.5,y<4?5.2:5.6,1,{x:0,y:y<4?1.6:1.2,z:-4});g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide()
      g.press('i')
      for(let i=0;i<400&&g.phase==='incoming';i++)g.step(new Set(['i']))
      if(g.phase!=='outgoing'||g.feedback==='Short'||g.feedback==='Loose'||g.feedback==='Weak return')continue
      const shot={top:Math.max(...g.path.map(p=>p.y)),seconds:g.path.length/120,past:-g.path.at(-1).z,net:g.path.at(-1).net}
      assert.ok(!shot.net)
      if(g.quality<.45)weak.push(shot);else if(g.quality>.8)good.push(shot)
    }
    const name=(doubles?'doubles ':'singles ')+y,most=(l,k)=>Math.max(...l.map(s=>s[k])),least=(l,k)=>Math.min(...l.map(s=>s[k]))
    assert.ok(good.length&&weak.length,name+' '+good.length+' '+weak.length)
    assert.ok(most(weak,'top')<3.5&&most(weak,'top')<least(good,'top'),name+' top '+most(weak,'top')+' '+least(good,'top'))
    assert.ok(most(weak,'seconds')<least(good,'seconds'),name+' seconds '+most(weak,'seconds')+' '+least(good,'seconds'))
    assert.ok(most(weak,'past')<least(good,'past'),name+' depth')
  }
})
test('no clear or lift hangs in the air in doubles',t=>{
  let seed=11,n=0
  t.mock.method(Math,'random',()=>(seed=seed*16807%2147483647)/2147483647)
  const m=new TeamMatch([0,1,2,3].map(i=>({bot:['Easy','Hard'][i%2],skin:i}))),pass=m.pass.bind(m)
  m.pass=(from,service)=>{
    pass(from,service)
    const g=m.games[from]
    if(service||g.player.stroke||g.path.at(-1).net)return
    n++
    assert.ok(g.path.length<=184,g.path.length+' steps')
  }
  for(let i=0;i<90000&&!m.over;i++)m.step()
  assert.ok(n>12,n)
})

test('jump clears reach the back line sooner and jump drops are steep without being fast',()=>{
  const from=(key,jump,z=5.6)=>{
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'})
    g.serve();g.server=1;g.phase='incoming';g.fault='';g.hits=2;g.moveAssist=true;g.stamina=false
    Object.assign(g.player,{x:.3,z:z+.2,receiving:false})
    g.path=plan({rise:9.5},.5,z,1,{x:0,y:1.2,z:-4});g.p=g.path[0];g.tick=0;g.shot=null;g.findGuide()
    g.press(key);if(jump)g.press(' ')
    for(let i=0;i<400&&g.phase==='incoming';i++)g.step(new Set([key]))
    assert.equal(g.player.jumpedAtHit,jump)
    const end=g.path.at(-1),was=g.path.at(-2)
    assert.ok(!end.net&&!outside(end))
    return {past:-end.z,seconds:g.path.length/120,rise:Math.max(...g.path.map(p=>p.y))-g.path[0].y,angle:Math.atan2(-was.vy,-was.vz)*180/Math.PI}
  }
  const [clear,high]=[from('i',false),from('i',true)]
  assert.ok(clear.past>6.1&&high.past>clear.past+.2&&high.past<6.7,clear.past+' '+high.past)
  assert.ok(high.seconds<clear.seconds-.1)
  const [drop,steep]=[from('j',false),from('j',true)]
  assert.ok(steep.past<=drop.past&&steep.past<1.5,drop.past+' '+steep.past)
  assert.ok(steep.rise<.1,'never lobbed: '+steep.rise)
  assert.ok(steep.seconds<drop.seconds&&steep.seconds>drop.seconds-.1&&steep.angle>50,drop.seconds+' '+steep.seconds)
})
