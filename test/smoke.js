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
  await page.click('#skipWelcome')
 await page.screenshot({path:'/private/tmp/feather.jpg'})
 await page.keyboard.press('l')
 await page.keyboard.down('d')
 await page.waitForTimeout(550)
 await page.screenshot({path:'/private/tmp/shot.jpg'})
 assert.match(await page.innerText('#hint'),/Right/)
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
 assert.ok(cues.includes(153),'smash sample')
 assert.ok(cues.includes(197),'split landing')
 const pairs=await page.evaluate(async()=>{
   const {sound}=await import('/court-audio.js')
   window.inspectOnly=true
   const start=window.cues.length
   for(const stroke of [2,2,1,0,3,3])sound('hit',.88,false,stroke,0,2.3)
   sound('hit',.64,false,0,0,.73)
   sound('hit',.85,false,3,0,2.65,true)
   window.inspectOnly=false
   return window.cues.slice(start)
 })
 // Clears share the smash takes. Tone, not the recording, separates them.
 const kind=ms=>({81:'net',69:'net',124:'medium',114:'medium',153:'full',118:'full',76:'defend',236:'jump'})[ms]
 assert.deepEqual(pairs.map(kind),['net','net','medium','full','full','full','defend','jump'])
 assert.notEqual(pairs[0],pairs[1])
 assert.notEqual(pairs[4],pairs[5])
 await page.keyboard.press('m')
 const mutedCount=await page.evaluate(()=>window.cues.length)
 assert.match(await page.locator('#sound').getAttribute('title'),/Enable/)
 await page.keyboard.press('b')
 await page.keyboard.press('b')
 assert.match(await page.innerText('#mode'),/Footwork/)
 await page.keyboard.press('b')
 await page.keyboard.press('b')
 await page.keyboard.press('b')
 await page.keyboard.press('b')
 await page.keyboard.press('i')
 await page.waitForFunction(()=>document.querySelector('#counter').innerText.includes('1'))
 await page.waitForFunction(()=>document.querySelector('#hint').innerText.includes('block at net'))
 assert.equal(await page.evaluate(()=>window.cues.length),mutedCount)
 assert.deepEqual(errors,[])
 console.log('Aim, clean smash, restart, movement, miss, eight impacts, landing and mute passed')
}finally{await browser.close()}
