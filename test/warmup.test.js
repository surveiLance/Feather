import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Practice,keys} from '../public/practice.js'
import {Routine,readWarm,warmups,knockUp} from '../public/warmup.js'

const keyFor=shot=>Object.keys(keys).find(k=>keys[k]===shot)
function rally(g,until,limit=30000){
  const feeds=[]
  let previous=''
  for(let i=0;i<limit&&!until(g);i++){
    const held=new Set()
    if(g.phase==='incoming'&&g.tick>18){
      const key=keyFor(g.warm.shot)
      if(g.shot===null)g.press(key)
      held.add(key)
    }
    g.step(held)
    if(g.phase!==previous&&g.phase==='incoming')feeds.push(g.warm.live)
    assert.notEqual(g.phase,'rest','the partner keeps '+g.warm.live+' going')
    previous=g.phase
  }
  return feeds
}
test('a warm-up follows the chosen order in one unbroken rally, then goes mixed',()=>{
  for(const level of ['Easy','Normal','Hard','Pro','Legend']){
    const g=new Practice(false,()=>{},{mode:'warmup',level,warm:{list:['net','clear','drive'],reps:5}})
    g.beginner=true
    g.start()
    const feeds=rally(g,g=>g.warm.done)
    assert.deepEqual(feeds.slice(0,15),[...Array(5).fill('net'),...Array(5).fill('clear'),...Array(5).fill('drive')])
    assert.equal(g.warm.mixed,true)
    assert.equal(g.hits,15)
  }
})
test('the warm-up before a match goes clear, drive, net, smash and is then over',()=>{
  const g=new Practice(false,()=>{},{mode:'warmup',warm:knockUp,level:'Normal'})
  g.beginner=true
  g.start()
  const feeds=rally(g,g=>g.warm.done)
  assert.ok(g.warm.done)
  assert.deepEqual([...new Set(feeds)],['clear','drive','net','smash'])
  assert.equal(g.warm.mixed,false)
  assert.deepEqual(knockUp.list.map(id=>g.warm.counts[id]),[3,3,3,3])
})
test('every drill can be kept going, and tapping one changes the next feed',()=>{
  const g=new Practice(false,()=>{},{mode:'warmup',level:'Normal',warm:{list:['clear'],reps:20}})
  g.beginner=true
  g.start()
  for(const id of Object.keys(warmups)){
    g.warm.go(id)
    const live=g.warm.live
    assert.equal(g.warm.shot,warmups[live].shot,'the shuttle in the air keeps its own shot')
    rally(g,g=>g.warm.counts[id]>=4)
    assert.ok(g.warm.counts[id]>=4,id)
  }
})
test('mixed changes the shot every time and only the asked shot counts',()=>{
  const routine=new Routine({list:['clear','drive','net'],mixed:true})
  let last
  for(let i=0;i<40;i++){
    routine.feed()
    assert.notEqual(routine.live,last)
    last=routine.live
    assert.equal(routine.hit((routine.shot+1)%4,true),routine.live==='defend')
    assert.equal(routine.hit(routine.shot,true),true)
  }
  assert.deepEqual(readWarm({list:['net','bad','net'],reps:7}),{list:['net'],reps:5,mixed:false})
})

test('the default order flows from net into a high lift to the back for smashes',()=>{
  assert.deepEqual(readWarm().list,['clear','drive','net','smash','defend'])
  assert.deepEqual(readWarm({list:['clear','drive','drop','smash','defend','net']}).list,readWarm().list,'the old default is updated')
  const g=new Practice(false,()=>{},{mode:'warmup',level:'Normal',warm:{list:['net','smash'],reps:5}})
  g.beginner=true
  g.start()
  rally(g,g=>g.warm.live==='smash')
  assert.ok(g.path.at(-1).z>5.1,'deep '+g.path.at(-1).z)
  assert.ok(Math.max(...g.path.map(p=>p.y))>4,'high')
  rally(g,g=>g.warm.counts.smash>=5)
  assert.ok(g.warm.counts.smash>=5)
})
