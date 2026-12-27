import test from 'node:test'
import assert from 'node:assert/strict'
import {cleanName} from '../public/modes.js'
import {names,reason,suggest} from '../public/scoreboard.js'

test('the point banner names who made the mistake',()=>{
  assert.equal(reason({server:0,feedback:'You · Point · Out'}),'Bot hit it out')
  assert.equal(reason({server:1,feedback:'Bot · Point · Net'}),'You hit the net')
  assert.equal(reason({server:1,feedback:'Bot · Point · Long serve'}),'You missed the serve')
  assert.equal(reason({server:1,feedback:'Bot · Point'}),'It landed on your side')
  assert.equal(reason({server:0,ended:1,feedback:'You · Point'}),'The drive got past them')
  assert.equal(reason({server:1,ended:2,feedback:'Bot · Point'}),'It dropped in front of you')
  assert.equal(reason({server:1,ended:0,teamGame:true,partner:{},feedback:'Their point'}),'The clear went over your team')
  assert.equal(reason({server:0,ended:4,feedback:'You · Point'}),'The serve got past them')
  assert.equal(reason({server:0,teamGame:true,partner:{},feedback:'Your point · Net'}),'Bots hit the net')
  assert.equal(reason({server:0,online:true,feedback:'Your point · Out'}),'Friend hit it out')
})
test('beginners get one legal suggestion, and none when the shuttle is going out',()=>{
  const game={beginner:true,phase:'incoming',shot:null,player:{receiving:false},path:[{x:0,z:4.8}],energy:100}
  assert.equal(suggest(game),3)
  assert.equal(suggest({...game,energy:20}),0)
  assert.equal(suggest({...game,path:[{x:0,z:6.2}]}),0)
  assert.equal(suggest({...game,path:[{x:0,z:7}]}),null)
  assert.equal(suggest({...game,netOnly:true}),2)
  assert.equal(suggest({...game,player:{receiving:true}}),0)
  assert.equal(suggest({...game,beginner:false}),null)
  assert.equal(suggest({...game,shot:0}),null)
})

test('names replace Friend and are always short, plain text',()=>{
  assert.deepEqual(names({online:true}),['You','Friend'])
  assert.deepEqual(names({online:true,names:{bot:'Mia'}}),['You','Mia'])
  const team={online:true,teamGame:true,partner:{},rival:{}}
  assert.deepEqual(names({...team,names:{partner:'Ana',bot:'Mia',rival:''}}),['You & Ana','Mia & Player'])
  assert.deepEqual(names({...team,names:{partner:'',bot:'Bot',rival:'Bot'}}),['Your team','Bots'])
  assert.deepEqual(names({...team,names:{}}),['Your team','Other team'])
  assert.equal(cleanName('  a\u202e\n b  '),'a b')
  assert.equal(cleanName('x'.repeat(99)).length,14)
  for(const bad of [null,7,{},undefined])assert.equal(cleanName(bad),'')
})
