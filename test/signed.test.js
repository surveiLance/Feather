import test from 'node:test'
import assert from 'node:assert/strict'
import {identity,seal,unseal,validId,Once} from '../signed.js'

const say=(me,data,scope='room')=>seal(me,scope,JSON.stringify(data))

test('only the owner of an ID can speak for it',async()=>{
  const host=await identity(),stranger=await identity()
  assert.ok(validId(host.id)&&host.id!==stranger.id)
  const real=await say(host,{type:'leave',sid:1})
  assert.deepEqual(await unseal(real,'room'),{from:host.id,data:{type:'leave',sid:1}})
  // Claiming the ID, borrowing the key, editing the words, another room.
  assert.equal((await unseal(await say(stranger,{from:host.id,type:'leave'}),'room')).from,stranger.id)
  assert.equal(await unseal({...await say(stranger,{type:'leave'}),k:host.k},'room'),null)
  assert.equal(await unseal({...real,b:real.b.replace('leave','begin')},'room'),null)
  assert.equal(await unseal(real,'another room'),null)
  for(const junk of [null,7,'x',{},{from:host.id,type:'leave'},{...real,s:''},{...real,s:'!'},{...real,k:'AAAA'},{...real,k:1},{...real,b:'null'},{...real,b:'{'}])
    assert.equal(await unseal(junk,'room'),null)
})

test('a reload keeps the ID and starts a later visit',async()=>{
  const first=await identity(null,true),again=await identity(first.saved,true)
  assert.equal(again.id,first.id)
  assert.ok(again.sid>first.sid)
  assert.equal((await unseal(await say(again,{type:'join'}),'room')).from,first.id)
  assert.notEqual((await identity('not a seat',true)).id,first.id)
  assert.equal((await identity()).saved,null)
})

test('a copied message never counts twice',()=>{
  const once=new Once(),ok=(m,from='A')=>once.accept(from,{type:'play',sid:5,...m})
  assert.ok(ok({n:1}))
  assert.ok(!ok({n:1}))
  // Late arrivals still fill recent gaps, but not old ones.
  assert.ok(ok({n:3}))
  assert.ok(ok({n:2}))
  assert.ok(!ok({n:2}))
  assert.ok(ok({n:200}))
  assert.ok(!ok({n:3}))
  assert.ok(!ok({n:100}))
  assert.ok(ok({n:150}))
  // The message for a closing page has its own rising number.
  assert.ok(ok({type:'ping',q:1}))
  assert.ok(!ok({type:'ping',q:1}))
  assert.ok(ok({type:'ping',q:2}))
  for(const bad of [{},{n:1.5},{n:'9'},{n:NaN},{q:'x'},{sid:'5',n:201},{sid:undefined,n:201}])assert.ok(!ok(bad))
  assert.ok(ok({n:1},'B'))
})

test('leaving ends a visit, and copying it cannot remove someone who came back',()=>{
  const once=new Once(),at=(sid,m)=>once.accept('A',{type:'play',sid,...m})
  assert.ok(at(1,{type:'join',n:1}))
  assert.ok(at(1,{type:'leave'}))
  assert.ok(!at(1,{type:'leave'}))
  assert.ok(!at(1,{type:'join',n:2}))
  assert.ok(at(2,{type:'join',n:1}))
  assert.ok(!at(1,{type:'leave'}))
  assert.ok(at(2,{n:2}))
})

test('a crowd of strangers cannot push out someone who is playing',()=>{
  const once=new Once(20)
  assert.ok(once.accept('A',{sid:1,n:1}))
  for(let i=0;i<200;i++){
    once.accept('S'+i,{sid:1,n:1})
    if(i%10===0)assert.ok(once.accept('A',{sid:1,n:i+2}))
  }
  assert.equal(once.seen.size,20)
  assert.ok(!once.accept('A',{sid:1,n:1}))
})
