import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
const browser=returning(await chromium.launch({channel:'chrome',args:['--no-proxy-server']}))
try{
  const url='http://127.0.0.1:'+(process.env.PORT||5173)
  const host=await browser.newPage({viewport:{width:1280,height:760}})
  const guest=await browser.newPage({viewport:{width:1280,height:760}})
  const errors=[]
  for(const page of [host,guest]){
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  }
  await host.goto(url)
  for(const id of ['homeSettings','aidsTab','aid-stamina','save','multi'])await host.click('#'+id)
  await host.click('#hostRoom')
  await host.waitForSelector('#invite')
  const link=await host.inputValue('#invite')
  console.log('Using',new URL(link).origin)
  await guest.goto(link)
  await guest.click('#joinRoom')
  await guest.waitForSelector('#readyUp')
  if(!link.startsWith(url))assert.equal((await guest.request.get(new URL('/team.png',link).href)).status(),403)
  await host.screenshot({path:'/private/tmp/invite-check.jpg'})
  await host.click('#readyUp')
  await guest.click('#readyUp')
  // The toss is random here, so either side may serve first.
  const server=await Promise.any([host,guest].map(p=>p.waitForSelector('#service:visible').then(()=>p)))
  const receiver=server===host?guest:host
  console.log(server===host?'Host':'Guest','serves first')
  for(const page of [host,guest])assert.equal(await page.isVisible('#energyBox'),false)
  await server.keyboard.down('i')
  await server.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
  await server.keyboard.up('i')
  await receiver.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Move to the ring'))
  await receiver.keyboard.press('i')
  await receiver.waitForFunction(()=>document.querySelector('#stroke').textContent.includes('Clear'))
  // Hit without running back, so it may well fall short.
  await server.waitForFunction(()=>/Move to the ring|Short clear/.test(document.querySelector('#hint').textContent))
  // The receiver's clear goes into the host's backhand corner.
  await server.keyboard.down('a')
  await server.keyboard.down('s')
  await server.waitForTimeout(270)
  await server.keyboard.up('s')
  await server.keyboard.up('a')
  await server.keyboard.down('l')
  await server.waitForFunction(()=>document.querySelector('#stroke').textContent.includes('Smash'))
  await server.keyboard.up('l')
  await receiver.waitForFunction(()=>document.querySelector('#counter').textContent.includes('1  Friend'))
  assert.match(await server.innerText('#counter'),/You  1/)
  await guest.click('#pause')
  await guest.click('#friends')
  await host.waitForFunction(()=>document.querySelector('#roomStatus').textContent.includes('left'))
  assert.deepEqual(errors,[])
  console.log('Two browsers, opposing views, serve, clear, smash, mirrored point and disconnect passed')
}finally{await browser.close()}
