import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {returning} from './returning.js'
const browser=returning(await chromium.launch({channel:'chrome'}))
try{
 const page=await browser.newPage({viewport:{width:1366,height:800}})
 const errors=[]
 await page.addInitScript(()=>{
   window.cues=[]
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
     window.cues.push(Math.round(this.buffer.duration*1000))
     if(!window.inspectOnly)return start.apply(this,args)
   }
 })
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:5173/')
 await page.waitForSelector('#hit[data-ready=true]')
  await page.waitForSelector('#welcome[open]')
  await page.evaluate(()=>document.querySelector('#welcome').close())
 await page.screenshot({path:'/private/tmp/feather.jpg'})
 // A slow screenshot can outlast the first feed.
 await page.keyboard.press('r')
 await page.keyboard.press('l')
 await page.keyboard.down('d')
 await page.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Right'))
 await page.screenshot({path:'/private/tmp/shot.jpg'})
 await page.waitForFunction(()=>document.querySelector('#result').innerText.includes('Clean'))
 await page.keyboard.up('d')
 await page.keyboard.press('p')
 await page.keyboard.press('p')
 await page.keyboard.press('r')
 await page.keyboard.down('a')
 await page.waitForTimeout(540)
 await page.keyboard.up('a')
 await page.keyboard.press('i')
 await page.waitForFunction(()=>document.querySelector('#result').innerText.includes('Out of reach'))
 const cues=await page.evaluate(()=>window.cues)
 assert.ok(cues.includes(310),'smash sample')
 assert.ok(cues.includes(75)||cues.includes(80),'shoe taps')
 const pairs=await page.evaluate(async()=>{
   const {sound}=await import('/court-audio.js')
   window.inspectOnly=true
   const start=window.cues.length
   for(const stroke of [2,1,1,0,3])sound('hit',.88,false,stroke,0,2.3)
   sound('hit',.4,false,2,0,1.3)
   sound('hit',.64,false,0,0,.73)
   sound('hit',.64,false,1,0,.73)
   sound('hit',.85,false,3,0,2.65,true)
   window.inspectOnly=false
   return window.cues.slice(start)
 })
 const kind=ms=>({95:'net',90:'net',120:'medium',105:'medium',190:'drop',205:'lift',310:'smash',330:'clear',130:'defend',320:'jump'})[ms]
 assert.deepEqual(pairs.map(kind),['drop','medium','medium','clear','smash','net','lift','defend','jump'])
 assert.notEqual(pairs[1],pairs[2])
 await page.keyboard.press('m')
 const mutedCount=await page.evaluate(()=>window.cues.length)
 assert.match(await page.locator('#sound').getAttribute('title'),/Enable/)
 // Bots choose when to smash. This part needs one, so settle the choice.
 await page.evaluate(()=>{Math.random=()=>.1})
 await page.keyboard.press('r')
 await page.keyboard.press('i')
 await page.waitForFunction(()=>document.querySelector('#counter').innerText.includes('1'))
 await page.waitForFunction(()=>document.querySelector('#hint').innerText.includes('block at net'))
 assert.equal(await page.evaluate(()=>window.cues.length),mutedCount)
 assert.deepEqual(errors,[])
 console.log('Aim, clean smash, restart, movement, miss, nine impacts, landing and mute passed')
}finally{await browser.close()}
