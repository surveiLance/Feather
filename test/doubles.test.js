import test from 'node:test'
import assert from 'node:assert/strict'
import {SoloDoubles} from '../public/doubles.js'
import {TeamMatch} from '../public/teams.js'

for(const level of ['Easy','Normal','Hard','Pro','Legend'])test('offline doubles plays a whole '+level+' game with a bot partner',()=>{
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
test('doubles is played lower and faster than singles, with a clear only now and then',()=>{
  const real=Math.random
  let seed=11
  Math.random=()=>(seed=seed*16807%2147483647)/2147483647
  try{
    for(const [level,most] of [['Normal',.36],['Pro',.32]]){
      const m=new TeamMatch([0,1,2,3].map(i=>({bot:level,skin:i}))),pass=m.pass.bind(m),count=[0,0,0,0],tops=[]
      m.pass=(from,service)=>{
        pass(from,service)
        if(service)return
        const h=m.games[from]
        count[h.player.stroke]++
        if(h.player.stroke===0)tops.push(Math.max(...h.path.map(p=>p.y)))
      }
      for(let i=0;i<60000&&!m.over;i++)m.step()
      const all=count.reduce((a,b)=>a+b)
      assert.ok(all>60,'enough shots, '+all)
      assert.ok(count[0]/all<most,level+' clears '+count)
      assert.ok(count[1]/all>.15,level+' drives '+count)
      // Over the player at the net, but not up in the lights.
      const height=tops.reduce((a,b)=>a+b)/tops.length
      assert.ok(height>2.9&&height<3.75,level+' '+height)
    }
  }finally{Math.random=real}
})
