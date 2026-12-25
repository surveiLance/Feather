import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome'}))
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(9000)
  await page.addInitScript(()=>{
    window.cues=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(!(this.context instanceof OfflineAudioContext))window.cues.push(Math.round(this.buffer.duration*1000))
      return start.apply(this,args)
    }
  })
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.click('#skipWelcome')
  await page.keyboard.press('Escape')
  await page.click('#soundTab')
  await page.waitForSelector('html[data-crowd=ready]')
  const shouts=()=>page.evaluate(()=>window.cues.filter(ms=>[920,1000,1120].includes(ms)).length)
  await page.click('#soundTests button:nth-child(5)')
  assert.equal(await shouts(),1,'crowd preview')
  await page.screenshot({path:'/private/tmp/sound-panel.jpg',quality:90})
  await page.click('#save')
  // Returning test players start in Rally. The hall answers a smash.
  await page.evaluate(()=>window.cues.length=0)
  await page.keyboard.press('l')
  await page.waitForFunction(()=>document.querySelector('#stroke').textContent.includes('Smash'))
  await page.waitForTimeout(150)
  assert.equal(await shouts(),1,'shout with the smash')
  assert.ok((await page.evaluate(()=>window.cues)).includes(7000),'arena background')
  await page.keyboard.press('Escape')
  await page.click('#soundTab')
  await page.click('#sound-smashes')
  await page.click('#crowdEnergy button:last-child')
  await page.locator('#sound-steps').fill('0')
  await page.click('#save')
  await page.evaluate(()=>window.cues.length=0)
  await page.keyboard.press('r')
  await page.keyboard.press('l')
  await page.waitForFunction(()=>document.querySelector('#stroke').textContent.includes('Smash'))
  await page.waitForTimeout(150)
  assert.equal(await shouts(),0,'smash shouts are off')
  await page.reload()
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('feather.prefs')).sound)
  assert.equal(saved.smashes,false)
  assert.equal(saved.energy,'Wild')
  assert.equal(saved.steps,0)
  await page.setViewportSize({width:390,height:844})
  await page.click('#skipWelcome')
  await page.click('#setup')
  await page.click('#soundTab')
  await page.screenshot({path:'/private/tmp/sound-phone.jpg',quality:90})
  assert.ok(await page.locator('#settings').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'sound panel width')
  assert.deepEqual(errors,[])
  console.log('Crowd shout, arena background, previews, switches and saved sound settings passed')
}finally{await browser.close();server.close()}
