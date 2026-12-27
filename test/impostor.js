// Live Supabase check. Someone who has the invite, but no seat, tries to speak
// for the host and for a player.
import {chromium} from 'playwright-core'
import {RealtimeClient} from '@supabase/realtime-js'
import assert from 'node:assert/strict'
import {project,publishable} from '../public/online-config.js'
import {identity,seal} from '../signed.js'
import {returning} from './returning.js'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome',args:['--no-proxy-server']}))
const client=new RealtimeClient(project.replace('https:','wss:')+'/realtime/v1',{params:{apikey:publishable}})
const listen=(name,set)=>new Promise(done=>{const c=client.channel(name);set(c);c.subscribe(s=>s==='SUBSCRIBED'&&done(c))})
const pause=ms=>new Promise(r=>setTimeout(r,ms))
try{
  const url='http://127.0.0.1:'+server.address().port,errors=[]
  const open=async()=>{
    const page=await browser.newPage({viewport:{width:1000,height:700}})
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>errors.push(e.message))
    return page
  }
  const [host,guest,visitor]=await Promise.all([open(),open(),open()])
  await host.goto(url)
  await host.click('#multi')
  // An open room stays on the relay, which is where an impostor would try.
  await host.click('#openRoom')
  await host.waitForFunction(()=>document.querySelector('#invite').value)
  const link=await host.inputValue('#invite'),code=link.split('join=')[1],scope='feather:v3:'+code
  const heard=[],me=await identity()
  const channel=await listen(scope,c=>c.on('broadcast',{event:'court'},({payload})=>heard.push(payload)))
  const send=payload=>channel.send({type:'broadcast',event:'court',payload})
  await guest.goto(link)
  await guest.click('#joinRoom')
  await guest.waitForSelector('#readyUp:enabled')
  await host.waitForSelector('#readyUp:enabled')
  const join=heard.find(m=>JSON.parse(m.b).type==='join'),seat=JSON.parse(heard.find(m=>JSON.parse(m.b).type==='status').b).to
  assert.ok(join&&seat&&seat!==code)
  const attack=async()=>{
    const mine=(data,to)=>seal(me,scope,JSON.stringify({sid:Date.now(),n:Math.floor(Math.random()*1e6),...data,to}))
    const real=heard.filter(m=>m.k!==join.k).at(-1)
    // The old way in: simply claim to be somebody.
    await send({from:code,type:'leave'})
    await send({from:seat,to:code,type:'leave'})
    // Signed, but by the wrong person.
    await send(await mine({from:code,type:'leave'}))
    await send(await mine({from:code,type:'full'},seat))
    await send(await mine({from:seat,type:'leave'},code))
    // The right name on the wrong signature, and real messages with new words.
    await send({...await mine({type:'leave'}),k:real.k})
    await send({...await mine({type:'leave'},code),k:join.k})
    await send({...real,b:JSON.stringify({...JSON.parse(real.b),type:'leave',to:undefined})})
    await send({...join,b:JSON.stringify({...JSON.parse(join.b),type:'leave'})})
    // Everything said so far, all over again.
    for(const m of heard.slice(0,12))await send(m)
    await pause(1200)
  }
  await attack()
  for(const page of [host,guest])assert.equal(await page.isVisible('#readyUp'),true)
  assert.match(await host.textContent('#roomStatus'),/^((?!left).)*$/)
  console.log('Lobby ignored every fake')
  // Another person's room cannot be relisted with false details.
  const board=await listen('feather:open:v2',()=>{})
  await board.track(await seal(me,'feather:open:v2',JSON.stringify({code,partner:true,opponent:true,bots:0,players:3,beginner:true,n:9e9})))
  await visitor.goto(url)
  await visitor.click('#multi')
  await visitor.waitForFunction(()=>document.querySelector('#openRooms button'))
  await pause(800)
  const card=await visitor.evaluate(id=>[...document.querySelectorAll('#openRooms > *')].filter(e=>e.dataset.code===id).map(e=>e.textContent),code)
  assert.equal(card.length,1)
  assert.doesNotMatch(card[0],/3 players|3 \/ 4|3 of 4/)
  console.log('Open matches ignored a false listing')
  await board.untrack()
  await guest.click('#readyUp')
  await host.click('#readyUp')
  await host.waitForSelector('#service:visible')
  await attack()
  for(const page of [host,guest])assert.equal(await page.isVisible('#counter'),true)
  await host.keyboard.down('i')
  await host.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
  await host.keyboard.up('i')
  await guest.waitForFunction(()=>document.querySelector('#counter').textContent.includes('1  Friend'))
  console.log('Match carried on through every fake and scored a point')
  // The real host can still close the room at once.
  await host.click('#pause')
  await host.click('#friends')
  await guest.waitForFunction(()=>document.querySelector('#roomStatus').textContent.includes('host closed'))
  console.log('The real host still can')
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  client.disconnect()
  server.close()
}
process.exit(0)
