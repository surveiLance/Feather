import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
// The locker on the home screen and in an online room, then the wheel between
// points. SHOTS=folder saves pictures of both screens.
const browser=returning(await chromium.launch({channel:'chrome',args:['--no-proxy-server']}))
const errors=[],shots=process.env.SHOTS
try{
  const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
  const [host,guest]=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:1280,height:760}})))
  for(const page of [host,guest]){
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>errors.push(e.stack))
  }
  const worn=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('feather.prefs')||'{}').emotes)
  await host.goto(url)
  await host.click('#lineup [data-slot=you]')
  await host.click('#castTabs [value=emotes]')
  assert.equal(await host.locator('#castEmotes .emoteGrid button').count(),19)
  // Second place on the wheel, clockwise from the top.
  await host.locator('#castEmotes .emoteWheel button').nth(1).click()
  await host.click('#castEmotes [value=dab]')
  assert.deepEqual(await worn(host),['roar','dab','griddy','guitar','sixseven','cry','chicken','small'])
  await host.click('#castTabs [value=look]')
  assert.equal(await host.isVisible('#castEmotes'),false)
  await host.click('#castClose')
  await host.click('#multi')
  await host.click('#hostRoom')
  await host.waitForSelector('#invite')
  await guest.goto(await host.inputValue('#invite'))
  await guest.fill('#connect .nameBox input','Mia')
  await guest.click('#joinRoom')
  await guest.waitForSelector('#readyUp')
  await guest.click('#lobbyTabs [value=emotes]')
  await guest.click('#lobbyEmotes [value=cry]')
  if(shots)await guest.screenshot({path:shots+'/room.png'})
  assert.deepEqual(await worn(guest),['cry','siu','griddy','guitar','sixseven','roar','chicken','small'],'picking one from another place swaps them')
  await host.click('#readyUp')
  await guest.click('#readyUp')
  await host.waitForSelector('#service:visible')
  // A serve that is barely touched never crosses the net.
  await host.keyboard.press('i')
  await guest.waitForSelector('#cheers:visible')
  const label=page=>page.innerText('#cheers').then(t=>t.replace(/\s+/g,' ').trim())
  assert.deepEqual(await Promise.all([host,guest].map(label)),['V Emotes Ask to play on Enter','V Emotes Next point Enter'])
  await guest.waitForTimeout(600)
  const start=Date.now()
  // Hold, point down and left, let go.
  await guest.keyboard.down('v')
  await guest.waitForSelector('#wheel:visible')
  await guest.mouse.move(640,300)
  await guest.mouse.move(520,500,{steps:4})
  assert.equal(await guest.textContent('.emoteWheel p b'),'Roar')
  if(shots)await guest.screenshot({path:shots+'/wheel.png'})
  await guest.keyboard.up('v')
  assert.equal(await guest.isVisible('#wheel'),false)
  assert.deepEqual(errors,[])
  await guest.waitForSelector('#service:visible')
  const took=(Date.now()-start)/1000
  assert.ok(took<6,'play goes on: '+took)
  await guest.keyboard.press('i')
  await guest.waitForSelector('#cheers:visible')
  // A quick tap leaves the wheel open. Pointing with the keys works too.
  await guest.keyboard.press('v')
  await guest.waitForSelector('#wheel:visible')
  await guest.keyboard.press('d')
  assert.equal(await guest.textContent('.emoteWheel p b'),'Griddy')
  await guest.keyboard.press('Enter')
  assert.equal(await guest.isVisible('#wheel'),false)
  // The one who lost the point can only ask. The winner starts the next one.
  await guest.waitForFunction(()=>!document.querySelector('#next').hidden&&!document.querySelector('#next').disabled)
  await guest.keyboard.press('Enter')
  await guest.waitForFunction(()=>/Asked/.test(document.querySelector('#next').innerText))
  await host.waitForFunction(()=>/Mia is ready/.test(document.querySelector('#next').innerText))
  if(shots)await host.screenshot({path:shots+'/asked.png'})
  const asked=Date.now()
  await host.keyboard.press('Enter')
  await host.waitForSelector('#service:visible')
  assert.ok(Date.now()-asked<3000,'the next serve comes at once')
  assert.deepEqual(errors,[])
  console.log('Locker at home and in a room, an emote from the wheel, next serve after '+took.toFixed(1)+' s')
}finally{await browser.close();server.close()}
