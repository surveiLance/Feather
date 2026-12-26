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
  assert.equal(await host.locator('#castEmotes .emoteGrid button').count(),19)
  await host.click('#castEmotes .slots button:nth-child(2)')
  await host.click('#castEmotes [value=chicken]')
  assert.deepEqual(await worn(host),['roar','chicken','laser'])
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
  await guest.click('#lobbyEmotes [value=laser]')
  if(shots)await guest.screenshot({path:shots+'/room.png'})
  assert.deepEqual(await worn(guest),['laser','cry','roar'],'picking one from another key swaps them')
  await host.click('#readyUp')
  await guest.click('#readyUp')
  await host.waitForSelector('#service:visible')
  // A serve that is barely touched never crosses the net.
  await host.keyboard.press('i')
  await guest.waitForSelector('#cheers:visible')
  assert.equal((await guest.innerText('#cheers')).replace(/\s+/g,' ').trim(),'V Last stand B Cry N Roar')
  assert.match((await host.innerText('#cheers')).replace(/\s+/g,' '),/V Roar B Chicken N Last stand/)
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
  await guest.keyboard.press('v')
  // The other player can join in, and nothing else.
  await host.waitForFunction(()=>document.querySelector('#cheers').innerText.replace(/\s+/g,' ').trim()==='N Last stand')
  await host.keyboard.press('b')
  if(!process.env.ALONE)await host.keyboard.press('n')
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
  assert.match((await guest.innerText('#cheers')).replace(/\s+/g,' '),/V Last stand in 3 points B Cry N Roar/)
  assert.ok(await guest.isDisabled('#cheers button:first-child'))
  assert.deepEqual(errors,[])
  console.log('Locker at home and in a room, last stands from both sides, the 4-point wait, next serve after '+took.toFixed(1)+' s')
}finally{await browser.close();server.close()}
