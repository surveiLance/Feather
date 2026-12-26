import {test} from 'node:test'
import assert from 'node:assert/strict'
import {skinCount} from '../public/modes.js'
import {rackets,reach} from '../public/rackets.js'
import {readPreferences} from '../public/controls.js'
import {MatchRoom} from '../match-room.js'
import {scorePoint} from '../public/modes.js'
import {SoloDoubles} from '../public/doubles.js'

test('a racket is no longer than a real one',()=>{
  // Hand on the grip to the top of the frame. A full racket is 67.5 cm at most.
  assert.ok(reach+.137+.088<.71)
  assert.equal(rackets.length,4)
})
test('saved racket choices are checked before use',t=>{
  const read=rackets=>{
    globalThis.localStorage={getItem:()=>JSON.stringify({rackets})}
    t.after(()=>{delete globalThis.localStorage})
    return readPreferences().rackets
  }
  assert.deepEqual(read([2,0]),[2,0])
  for(const bad of [undefined,[1],[0,7],'x',[null,1]])assert.deepEqual(read(bad),[0,1])
})
test('every player brings their own racket to an online match',()=>{
  const room=new MatchRoom({skin:0,racket:2,net:true})
  room.add(1,1,undefined,1)
  assert.equal(room.begin(1).racket,2)
  assert.equal(room.begin(0).racket,1)
  const odd=new MatchRoom({skin:0,racket:'gold'})
  assert.equal(odd.seats[0].racket,0)
})
test('doubles shows your racket choice and gives everyone one',()=>{
  const d=new SoloDoubles({level:'Normal'},()=>{},{skins:[1,2],rackets:[2,0]},{})
  assert.deepEqual(d.match.seats.map(s=>s.racket),[2,0,3,1])
  const s=d.match.state(0)
  assert.equal(s.friendRacket,0)
  assert.equal(s.partner.racket,3)
})
test('the host sets the rules, everyone sets their own look',()=>{
  const room=new MatchRoom({skin:0,net:true})
  room.add(1,1)
  room.seats[1].ready=true
  assert.equal(room.setup(1,{type:'rules',stamina:false}),false,'guests cannot change the rules')
  assert.equal(room.setup(0,{type:'rules',stamina:false,beginner:true,target:11}),true)
  assert.equal(room.seats[1].ready,false,'changes ask for ready again')
  assert.equal(room.status(1).court,'arena')
  room.setup(0,{type:'rules',court:'qcsc'})
  room.setup(0,{type:'rules',court:'moon'})
  assert.equal(room.status(1).court,'qcsc','everyone plays on the court the host picked')
  room.setup(0,{type:'rules',target:3,stamina:'no'})
  assert.deepEqual([room.stamina,room.beginner,room.target],[false,true,11])
  room.setup(1,{type:'look',skin:2,racket:1})
  room.setup(1,{type:'look',skin:skinCount,racket:-1})
  assert.deepEqual([room.seats[1].skin,room.seats[1].racket,room.seats[0].skin],[2,1,0])
  room.ready(0);room.ready(1)
  assert.equal(room.setup(0,{type:'rules',target:21}),false,'rules are fixed once play starts')
  assert.equal(room.match.state(1).target,11)
  assert.equal(room.match.games[0].stamina,false)
})
test('a quick game ends at 11, win by two, capped at 15',()=>{
  assert.equal(scorePoint([10,9],0,11),true)
  assert.equal(scorePoint([10,10],0,11),false)
  assert.equal(scorePoint([14,14],1,11),true)
  assert.equal(scorePoint([10,3],0),false)
})
test('every character can be picked online, and doubles uses four different ones',()=>{
  const room=new MatchRoom({skin:3})
  assert.equal(room.seats[0].skin,3)
  room.look(0,{skin:skinCount})
  assert.equal(room.seats[0].skin,3)
  for(const skins of [[0,1],[3,1],[2,3]]){
    const {seats}=new SoloDoubles({level:'Normal'},()=>{},{skins,rackets:[0,1]},{}).match
    assert.equal(new Set(seats.map(s=>s.skin)).size,4)
  }
})
