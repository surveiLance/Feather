import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
// The locker on the home screen and in an online room, and a last stand seen
// from both sides of the net. SHOTS=folder saves pictures of both screens.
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
  await host.click('#homeEmotes')
  assert.equal(await host.locator('#castEmotes .emoteGrid button').count(),20)
  // Second place on the wheel, clockwise from the top.
  await host.locator('#castEmotes .emoteWheel button').nth(1).click()
  await host.click('#castEmotes [value=dab]')
  assert.deepEqual(await worn(host),['laser','dab','griddy','guitar','sixseven','cry','chicken','small'])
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
  assert.deepEqual(await worn(guest),['cry','siu','griddy','guitar','sixseven','laser','chicken','small'],'picking one from another place swaps them')
  await host.click('#readyUp')
  await guest.click('#readyUp')
  await host.waitForSelector('#service:visible')
  // A serve that is barely touched never crosses the net.
  await host.keyboard.press('i')
  await guest.waitForSelector('#cheers:visible')
  const label=page=>page.innerText('#cheers').then(t=>t.replace(/\s+/g,' ').trim())
  assert.deepEqual(await Promise.all([host,guest].map(label)),['V Emotes Ask to play on Enter','V Emotes Next point Enter'])
  await guest.waitForTimeout(600)
  const red=page=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>{
    const c=document.createElement('canvas');c.width=64;c.height=38
    const x=c.getContext('2d');x.drawImage(document.querySelector('#arena'),0,0,64,38)
    const d=x.getImageData(0,0,64,38).data;let r=0,g=0
    for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1]}
    done(r/g)
  })))
  const before=await Promise.all([host,guest].map(red))
  const start=Date.now()
  // Hold, point down and left at the last stand, let go.
  await guest.keyboard.down('v')
  await guest.waitForSelector('#wheel:visible')
  await guest.mouse.move(640,300)
  await guest.mouse.move(520,500,{steps:4})
  assert.equal(await guest.textContent('.emoteWheel p b'),'Last stand')
  if(shots)await guest.screenshot({path:shots+'/wheel.png'})
  await guest.keyboard.up('v')
  assert.equal(await guest.isVisible('#wheel'),false)
  // The other player can join in, and nothing else.
  await host.waitForFunction(()=>/Last stand · Join in/.test(document.querySelector('#cheers').innerText))
  if(!process.env.ALONE)await host.keyboard.press('v')
  let peak=[0,0]
  for(const at of [700,1500,2000,2500,3000,3600,4400]){
    await host.waitForTimeout(Math.max(0,at-(Date.now()-start)))
    const now=await Promise.all([host,guest].map(red))
    peak=peak.map((v,i)=>Math.max(v,now[i]))
    if(shots)await Promise.all([host,guest].map((p,i)=>p.screenshot({path:shots+'/'+(i?'guest':'host')+at+'.png'})))
    assert.equal(await host.isVisible('#service'),false,'the next serve waits')
  }
  assert.deepEqual(errors,[])
  for(const i of [0,1])assert.ok(peak[i]>before[i]*1.6,'the beam lights up both screens '+before+' '+peak)
  await guest.waitForSelector('#service:visible')
  const took=(Date.now()-start)/1000
  assert.ok(took>4.9&&took<9.5,'play goes on after it: '+took)
  // Four more points before the same player can do it again.
  await guest.keyboard.press('i')
  await guest.waitForSelector('#cheers:visible')
  // A quick tap leaves the wheel open. Pointing with the keys works too.
  await guest.keyboard.press('v')
  await guest.waitForSelector('#wheel:visible')
  assert.match(await guest.innerText('.emoteWheel button.off'),/in 3 points/)
  await guest.keyboard.press('6')
  assert.equal(await guest.textContent('.emoteWheel p small'),'Ready in 3 points')
  assert.equal(await guest.isVisible('#wheel'),true)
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
  console.log('Locker at home and in a room, last stands from both sides, the 4-point wait, next serve after '+took.toFixed(1)+' s')
}finally{await browser.close();server.close()}
