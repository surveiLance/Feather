import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
// Two people play while a third watches from the list of ongoing matches.
// SHOTS=folder saves pictures of the list and of the stands.
const browser=returning(await chromium.launch({channel:'chrome',args:['--no-proxy-server']}))
const errors=[],shots=process.env.SHOTS,tag=Date.now().toString(36).slice(-4)
const [one,two]=['Ana'+tag,'Ben'+tag]
try{
  const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
  const [host,guest,fan]=await Promise.all([0,1,2].map(()=>browser.newPage({viewport:{width:1280,height:760}})))
  for(const page of [host,guest,fan]){
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>errors.push(e.stack))
  }
  await host.goto(url)
  await host.click('#multi')
  await host.fill('#connect .nameBox input',one)
  await host.click('#hostRoom')
  await host.waitForSelector('#invite')
  assert.ok(await host.isChecked('#watchRoom'))
  const code=await host.innerText('#codeLabel')
  await guest.goto(await host.inputValue('#invite'))
  await guest.fill('#connect .nameBox input',two)
  await guest.click('#joinRoom')
  await guest.waitForSelector('#readyUp:enabled')
  await fan.goto(url)
  await fan.click('#multi')
  const card=fan.locator('.liveCourt').filter({hasText:one})
  await fan.waitForFunction(()=>!document.querySelector('#liveRooms').textContent.includes('Looking'))
  assert.equal(await card.count(),0,'a room is not a match until it starts')
  await host.click('#readyUp')
  await guest.click('#readyUp')
  await card.waitFor()
  assert.match(await card.innerText(),new RegExp(two))
  // The invite stays private: only the watching code is ever listed.
  assert.ok(!(await fan.content()).includes(code))
  if(shots)await fan.screenshot({path:shots+'/list.png'})
  await card.locator('button').click()
  await fan.waitForSelector('#watchBar:visible')
  await fan.waitForFunction(()=>document.querySelector('#mode').textContent.startsWith('Watching'))
  assert.equal(await fan.isVisible('#shots'),false)
  await host.waitForSelector('#service:visible')
  await host.waitForFunction(()=>/1 watching/.test(document.querySelector('#mode').textContent))
  // A serve that is barely touched never crosses the net.
  await host.keyboard.press('i')
  await fan.waitForFunction(name=>document.querySelector('#call').textContent.includes(name+' scores'),two)
  if(shots)await fan.screenshot({path:shots+'/point.png'})
  await guest.waitForSelector('#service:visible')
  await guest.keyboard.down('i')
  await guest.waitForTimeout(700)
  await guest.keyboard.up('i')
  // The stands see the shuttle fly without touching anything.
  await fan.waitForFunction(()=>document.querySelector('#stroke').textContent.length>0)
  await fan.waitForTimeout(500)
  if(shots)await fan.screenshot({path:shots+'/rally.png'})
  await fan.keyboard.press('k')
  await fan.click('#watchBar button')
  await card.waitFor()
  // The list keeps up with the score. Ben's serve may have landed by now.
  await fan.waitForFunction(name=>[...document.querySelectorAll('.liveCourt')].some(c=>c.textContent.includes(name)&&Number(c.querySelectorAll('strong')[1].textContent)>=1),one)
  await host.waitForFunction(()=>!/watching/.test(document.querySelector('#mode').textContent))
  // Someone watching hears when the players leave.
  await card.locator('button').click()
  await fan.waitForSelector('#watchBar:visible')
  await fan.waitForFunction(()=>document.querySelector('#mode').textContent.startsWith('Watching'))
  await host.click('#pause')
  await host.click('#friends')
  await fan.waitForFunction(()=>/match is over/.test(document.querySelector('#roomStatus').textContent))
  await card.waitFor({state:'detached'})
  // Switched off, a match is not listed at all.
  await host.click('#multi')
  await host.click('#hostRoom')
  await host.waitForSelector('#invite')
  await host.click('#watchRoom')
  await host.waitForFunction(()=>!/Anyone can watch/.test(document.querySelector('#visibility').textContent))
  await guest.goto(await host.inputValue('#invite'))
  await guest.reload()
  await guest.click('#joinRoom')
  await guest.waitForSelector('#readyUp:enabled')
  await host.click('#readyUp')
  await guest.click('#readyUp')
  await host.waitForSelector('#service:visible')
  await fan.waitForTimeout(1500)
  assert.equal(await card.count(),0)
  assert.deepEqual(errors,[])
  console.log('Ongoing list, private invite, live score, watching, leaving and hidden matches passed')
}catch(e){console.error(errors);throw e}
finally{await browser.close();server.close()}
