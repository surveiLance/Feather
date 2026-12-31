import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome',args:['--no-proxy-server']}))
try{
  const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
  const host=await browser.newPage({viewport:{width:1280,height:760}})
  const guest=await browser.newPage({viewport:{width:1280,height:760}})
  const errors=[]
  for(const page of [host,guest]){
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  }
  for(const page of [host,guest])page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,100))})
  await host.goto(url)
  for(const id of ['homeSettings','aidsTab','aid-stamina','save'])await host.click('#'+id)
  // The friends' pictures are only there for those with the code.
  assert.equal(await host.evaluate(async()=>(await fetch('/faces.png')).ok),false)
  await host.click('#multi')
  await host.click('#hostRoom')
  await host.waitForSelector('#invite')
  const link=await host.inputValue('#invite')
  assert.match(link,/#join=[A-F0-9]{32}$/);console.log('Supabase invite created')
  await guest.goto(link)
  await guest.click('#joinRoom')
  assert.equal(await guest.isVisible('#welcome'),false)
  await guest.waitForSelector('#readyUp')
  assert.equal(new URL(link).origin,new URL(url).origin)
  // The guest plays with the other hand.
  await guest.click('#lobbyTabs [value=look]')
  await guest.click('#lobbyHand [value=left]')
  assert.equal(await guest.getAttribute('#lobbyHand [value=left]','aria-pressed'),'true')
  await guest.click('#lobbyTabs [value=line]')
  assert.equal(await guest.textContent('#roomStamina'),'Advanced controls · Stamina off · First to 21')
  await host.click('#readyUp')
  await guest.click('#readyUp')
  await host.waitForSelector('#service:visible')
  assert.equal(await host.isVisible('#welcome'),false)
  console.log('Both players ready')
  for(const page of [host,guest])assert.equal(await page.isVisible('#energyBox'),false)
  await host.keyboard.down('i')
  await host.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
  await host.keyboard.up('i')
  await guest.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Move to the ring'))
  await guest.keyboard.press('i')
  await guest.waitForFunction(()=>document.querySelector('#stroke').textContent.includes('Clear'))
  // Hit without running back, so it may well fall short.
  await host.waitForFunction(()=>/Move to the ring|Short clear/.test(document.querySelector('#hint').textContent))
  // The receiver's clear goes into the host's backhand corner.
  console.log('Guest returned serve')
  await host.keyboard.down('a')
  await host.keyboard.down('s')
  await host.waitForTimeout(270)
  await host.keyboard.up('s')
  await host.keyboard.up('a')
  await host.keyboard.down('l')
  await host.waitForFunction(()=>document.querySelector('#stroke').textContent.includes('Smash'))
  await host.keyboard.up('l')
  await guest.waitForFunction(()=>document.querySelector('#counter').textContent.includes('1  Friend'))
  assert.match(await host.innerText('#counter'),/You  1/)
  console.log('Shared point')
  await guest.click('#pause')
  assert.match(await guest.textContent('#pauseInfo'),/keeps going/)
  await guest.click('#friends')
  await guest.waitForSelector('#homeView:visible')
  await host.waitForFunction(()=>document.querySelector('#roomStatus').textContent.includes('left'))
  assert.deepEqual(errors,[])
  console.log('Two browsers, opposing views, serve, clear, smash, mirrored point and disconnect passed')
}finally{await browser.close();server.close()}
