import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice} from '../public/practice.js'
import {targets,scorePoint,pointWinner,feeds,levels} from '../public/modes.js'

test('every winning score needs a lead of two and stops at its cap',()=>{
  for(const n of targets){
    assert.equal(scorePoint([n-1,0],0,n),true)
    const score=[n-1,n-1]
    let points=0
    while(!scorePoint(score,points++%2,n))assert.ok(points<20)
    assert.ok(Math.max(...score)>n&&Math.max(...score)<=30)
  }
})
test('a game goes to 21 with extended play at 20-all and a cap at 30',()=>{
  const score=[20,20]
  for(let n=20;n<29;n++){
    assert.equal(scorePoint(score,0),false)
    assert.equal(scorePoint(score,1),false)
  }
  assert.equal(scorePoint(score,1),true)
  assert.deepEqual(score,[29,30])
  assert.equal(scorePoint([21,20],0),true)
  assert.equal(scorePoint([19,20],1),true)
  assert.equal(pointWinner(false,{net:true}),1)
  assert.equal(pointWinner(true,{net:true}),0)
  assert.equal(pointWinner(false,{x:2.65,z:-4}),1)
  assert.equal(pointWinner(true,{x:2.59,z:6.7}),1)
})

for(const level of Object.keys(levels)){
  test(level+' plays a complete game with live movement, attacks, lifts and serves',()=>{
    const g=new Practice(true,()=>{},{level,mode:'match'})
    g.start()
    let transitions=0,previous=0
    for(let tick=0;tick<250000&&g.phase!=='over';tick++){
      const keys=new Set()
      if(g.phase==='serve'){
        if(!g.serviceKey)g.press('i')
        if(g.charge>.67)g.release('i')
      }
      // Skip every fourth rally to exercise both servers.
      if(previous%4!==2&&g.phase==='incoming'&&g.tick>18){
        const dx=g.guide.x-g.player.x,dz=g.guide.z-g.player.z
        if(g.shot===null)g.press(g.player.receiving?'i':'l')
        if(Math.abs(dx)>.25)keys.add(dx>0?'d':'a')
        if(Math.abs(dz)>.25)keys.add(dz>0?'s':'w')
      }
      g.step(keys)
      const total=g.score[0]+g.score[1]
      if(total!==previous){
        assert.equal(total,previous+1)
        transitions++
        previous=total
      }
    }
    assert.equal(g.phase,'over')
    assert.ok(g.score.every(n=>n>0)&&Math.max(...g.score)>=21)
    assert.equal(transitions,g.score[0]+g.score[1])
    const final=g.score.slice()
    for(let i=0;i<250;i++)g.step(new Set())
    assert.deepEqual(g.score,final)
  })
}
test('selected training feeds repeat exclusively and can be returned after a reaction delay',()=>{
  for(const shot of feeds){
    const g=new Practice(false,()=>{},{level:'Easy',mode:'trainer',shots:[shot]})
    g.start()
    for(let repeat=0;repeat<2;repeat++){
      assert.equal(g.feed,shot)
      for(let t=0;t<280&&g.phase==='incoming';t++){
        const keys=new Set()
        if(t===38)g.press(shot==='Midcourt lift'?'l':'j')
        if(t>=38){
          const dx=g.guide.x-g.player.x,dz=g.guide.z-g.player.z
          if(Math.abs(dx)>.22)keys.add(dx>0?'d':'a')
          if(Math.abs(dz)>.22)keys.add(dz>0?'s':'w')
        }
        g.step(keys)
      }
      assert.equal(g.phase,'outgoing',shot)
      assert.ok(g.path.at(-1).z<0,shot)
      if(shot==='Midcourt lift')assert.ok(g.speed>115)
      for(let i=0;g.phase!=='incoming'&&i<600;i++)g.step(new Set())
      assert.equal(g.phase,'incoming')
    }
  }
})
test('releasing a held shot keeps the chosen direction while moving',()=>{
  const g=new Practice()
  g.press('i')
  for(let t=0;t<30;t++)g.step(new Set('a'))
  g.release('i')
  while(g.phase==='incoming')g.step(new Set('d'))
  assert.ok(g.path.at(-1).x< -1.9)
})
