import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Legs,winded} from '../public/legs.js'
import {Practice} from '../public/practice.js'
import {TeamMatch,difficulties} from '../public/teams.js'
import {SoloDoubles} from '../public/doubles.js'
import {levels} from '../public/modes.js'
import {level0} from '../public/stats.js'
import {outside} from '../public/physics.js'

test('a short rally costs nothing you would notice, a long one slows a bot down',()=>{
  const legs=new Legs(),{Hard}=levels
  for(let i=0;i<4;i++){legs.run(2.5);legs.hit()}
  assert.equal(legs.tired,0)
  assert.equal(legs.slow(Hard),Hard)
  for(let i=0;i<9;i++){legs.run(2.5);legs.hit({stretch:.4})}
  assert.ok(legs.tired>.4&&legs.tired<1,String(legs.tired))
  const slow=legs.slow(Hard)
  assert.ok(slow.run<Hard.run&&slow.reaction>Hard.reaction&&slow.reach<Hard.reach)
  assert.ok(slow.run>Hard.run*.75,'it can still play')
  // Most of it comes back before the next serve, but not all.
  legs.rest()
  assert.ok(legs.energy>winded&&legs.energy<100)
  for(let i=0;i<200;i++)legs.hit({smash:true,jump:true})
  assert.equal(legs.energy,0)
  assert.equal(legs.tired,1)
})
test('the Stamina stat makes it last longer',()=>{
  const [fit,weak]=[1,-1].map(s=>{const l=new Legs(s);for(let i=0;i<12;i++){l.run(2.5);l.hit()}return l})
  assert.ok(fit.energy>weak.energy+10)
  const g=new Practice(true,()=>{},{mode:'match',level:'Hard',edges:[level0,{...level0,stamina:1}]})
  assert.ok(g.legs.effort<1)
})
// A player who reaches everything, leaves what goes out and never tires. Only
// the bot can end it.
function longest(level,points){
  const g=new Practice(true,()=>{},{mode:'match',level,target:99});g.moveAssist=true;g.start()
  const none=new Set(),hits=[];let was=''
  for(let i=0;i<120*60*40&&hits.length<points&&g.phase!=='over';i++){
    if(g.phase==='serve'){if(!g.serviceKey)g.press('i');if(g.charge>=.72)g.release('i')}
    if(g.phase!==was){if(g.phase==='rest')hits.push(g.hits);was=g.phase}
    g.energy=100
    if(g.phase==='incoming'&&!outside(g.path.at(-1))){
      if(g.shot===null&&g.tick>10)g.press(g.netOnly||g.tick%3===0?'j':'i')
      if(g.shot!==null&&g.guide&&!g.player.swing)Object.assign(g.player,{x:g.guide.x,z:g.guide.z})
    }
    g.step(none)
  }
  return hits.sort((a,b)=>a-b)
}
test('no rally against a bot goes on forever',()=>{
  for(const level of ['Easy','Normal','Hard','Pro','Legend']){
    const hits=longest(level,60)
    assert.ok(hits.length>=30,level+' '+hits.length)
    assert.ok(hits.at(-1)<110,level+': '+hits.at(-1)+' hits')
    assert.ok(hits[Math.floor(hits.length*.9)]<70,level+': '+hits[Math.floor(hits.length*.9)])
  }
})
test('doubles bots tire as well, and are themselves again after a rest',()=>{
  const m=new TeamMatch([0,1,2,3].map(id=>({id,bot:'Hard',skin:0})))
  m.wait=.01
  for(let i=0;i<120*20&&m.shots<8;i++)m.step()
  const g=m.games[0]
  g.legs.energy=0
  m.tire(1,true)
  assert.ok(g.cpu.speed<difficulties.Hard.speed&&g.cpu.steady>difficulties.Hard.steady)
  for(let i=0;i<3;i++)m.point(0,'')
  assert.equal(g.cpu,g.fit)
})
test('bots get tired whether you chose stamina or not',()=>{
  const legs=stamina=>{
    const g=new Practice(true,()=>{},{mode:'match',level:'Legend'});g.stamina=stamina
    g.start();g.phase='outgoing';g.bot.vx=3
    for(let i=0;i<60;i++)g.legs.run(Math.hypot(g.bot.vx,g.bot.vz)/120)
    return g.legs.energy
  }
  assert.equal(legs(false),legs(true))
  const duo=new SoloDoubles({level:'Legend'},()=>{},{skins:[11,12],rackets:[0,1]},{stamina:false})
  duo.start()
  for(let i=0;i<3;i++)duo.step(new Set())
  assert.deepEqual(duo.match.games.map(g=>g.stamina),[false,true,true,true])
  assert.equal(duo.legs.energy,100)
  duo.match.games[1].legs.hit({smash:true})
  assert.ok(duo.legs.energy<100,'the scoreboard shows it')
})
test('a long rally tires you as well, a short one does not',()=>{
  const left=hits=>{
    const g=new Practice(true,()=>{},{mode:'match',level:'Hard'})
    g.phase='incoming';g.hits=hits
    for(let i=0;i<120*6;i++)g.recoverEnergy(3.4/120,0)
    return g.energy
  }
  assert.ok(left(1)>94,String(left(1)))
  assert.ok(left(12)<86,String(left(12)))
  const off=new Practice(true,()=>{},{mode:'match',level:'Hard'})
  Object.assign(off,{phase:'incoming',hits:12,stamina:false})
  for(let i=0;i<120*6;i++)off.recoverEnergy(3.4/120,0)
  assert.equal(off.energy,100)
})
