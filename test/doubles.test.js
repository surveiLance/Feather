import test from 'node:test'
import assert from 'node:assert/strict'
import {SoloDoubles} from '../public/doubles.js'

for(const level of ['Easy','Normal','Hard','Pro'])test('offline doubles plays a whole '+level+' game with a bot partner',()=>{
  let hits=0
  const game=new SoloDoubles({mode:'doubles',level},kind=>{if(kind==='hit')hits++},{skins:[0,1],rackets:[0,1]},{beginner:true})
  assert.equal(game.phase,'ready')
  game.step(new Set())
  assert.equal(game.phase,'ready')
  game.start()
  assert.equal(game.phase,'intro')
  const held=new Set()
  let pressed=false,partnerHits=0,previous=0
  for(let i=0;i<120*3600&&game.phase!=='over';i++){
    game.step(held)
    if(i%4)continue
    game.sync()
    if(game.phase==='serve'){
      if(!game.serviceKey)game.press('i')
      else if(game.charge>.68)game.release('i')
      pressed=false
    }else if(game.phase==='incoming'&&game.claim&&!pressed){game.press('i');game.release('i');pressed=true}
    else if(game.phase==='outgoing')pressed=false
    const swing=game.partner.player.swing
    if(swing>previous)partnerHits++
    previous=swing
  }
  assert.equal(game.phase,'over')
  assert.ok(Math.max(...game.score)>=21)
  assert.ok(partnerHits>5)
  assert.ok(hits>60)
  assert.equal(game.partner.bot,true)
  console.log(level,game.score.join('-'),'partner hits',partnerHits)
})

test('the partner has their own level, and bots carry the rackets you gave them',()=>{
  const make=(rules,options)=>new SoloDoubles(rules,()=>{},{skins:[0,1],rackets:[0,1]},options).match.seats
  const seats=make({level:'Easy',partner:'Hard'},{cast:[4,5],gear:[3,undefined]})
  assert.deepEqual(seats.map(s=>s.bot),[undefined,'Easy','Hard','Easy'])
  assert.deepEqual(seats.map(s=>s.racket),[0,1,3,2])
  assert.equal(make({level:'Easy'},{})[2].bot,'Normal')
  assert.equal(make({level:'Hard'},{})[2].bot,'Hard')
})
