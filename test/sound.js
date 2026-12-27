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
      window.cues.push(Math.round(this.buffer.duration*1000))
      return start.apply(this,args)
    }
  })
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.waitForSelector('#welcome[open]')
  await page.evaluate(()=>document.querySelector('#welcome').close())
  await page.keyboard.press('Escape')
  await page.click('#setup')
  await page.click('#soundTab')
  const heard=()=>page.evaluate(()=>window.cues.splice(0))
  await page.waitForTimeout(400)
  await page.click('#soundTests button:nth-child(1)')
  await page.waitForFunction(()=>document.documentElement.dataset.crowd)
  for(const [n,lengths] of [[1,[330]],[2,[310]],[3,[320]],[4,[190]],[5,[75,80]]]){
    await heard()
    await page.click('#soundTests button:nth-child('+n+')')
    assert.ok((await heard()).some(ms=>lengths.includes(ms)),'preview '+n)
  }
  // Shouts last over a second. No other sound does.
  await heard()
  await page.click('#soundTests button:nth-child(7)')
  assert.ok((await heard()).some(ms=>ms>1000),'crowd preview')
  await page.waitForFunction(()=>document.documentElement.dataset.claps)
  await heard()
  await page.click('#soundTests button:nth-child(8)')
  assert.ok((await heard()).filter(ms=>ms>5000).length===2,'clapping preview')
  // Every take must exist. A missing file would be silent.
  const quiet=await page.evaluate(async()=>{
    const {sound}=await import('/court-audio.js')
    const silent=[]
    for(let i=0;i<12;i++){
      // Steps closer than 79 ms apart merge, so leave a gap first.
      await new Promise(r=>setTimeout(r,160))
      const before=window.cues.length
      sound('step',.6)
      if(window.cues.length===before)silent.push(i)
    }
    return silent
  })
  assert.deepEqual(quiet,[],'silent footsteps')
  await page.screenshot({path:'/private/tmp/sound-panel.jpg',quality:90})
  await page.locator('#sound-steps').fill('0')
  await page.click('#save')
  await page.click('#resume')
  await page.waitForFunction(()=>document.querySelector('#shots button'))
  await heard()
  // A standing smash only gets a shout at times. Settle the choice.
  await page.evaluate(()=>{Math.random=()=>.1})
  await page.keyboard.press('l')
  await page.waitForFunction(()=>document.querySelector('#stroke').textContent.includes('Smash'))
  await page.waitForTimeout(150)
  const smash=await heard()
  assert.ok(smash.some(ms=>ms===310||ms===320)&&smash.some(ms=>ms>1000),'the crowd shouts on a smash')
  await page.reload()
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('feather.prefs')).sound)
  assert.deepEqual(saved,{shots:80,ring:60,steps:0,crowd:60,music:50})
  await page.setViewportSize({width:390,height:844})
  await page.click('#homeSettings')
  await page.click('#soundTab')
  await page.screenshot({path:'/private/tmp/sound-phone.jpg',quality:90})
  assert.ok(await page.locator('#settings').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'sound panel width')
  assert.deepEqual(errors,[])
  console.log('Racket and shoe previews, smash shout, and saved sound settings passed')
}finally{await browser.close();server.close()}
