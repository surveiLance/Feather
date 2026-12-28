import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'

// Nothing may hold a match against bots for good: not a forgotten emote wheel,
// and not a mistake in a single picture.
const browser=await chromium.launch({channel:'chrome'}),app=await readFile(new URL('../dist/app.js',import.meta.url),'utf8')
async function play(mode){
  const page=await browser.newPage({viewport:{width:1100,height:680}}),errors=[]
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/app.js',r=>r.fulfill({contentType:'text/javascript',body:app+'\nwindow.court={get game(){return game},preferences}'}))
  await page.addInitScript(mode=>{
    localStorage.setItem('feather.seen','1')
    localStorage.setItem('feather.prefs',JSON.stringify({beginner:false,aids:{replay:false}}))
    localStorage.setItem('feather.rules',JSON.stringify({mode,level:'Easy',partner:'Easy'}))
  },mode)
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.waitForSelector('#welcome[open]')
  await page.click('#gamePick [value=match]')
  await page.click('#playSolo')
  await page.waitForFunction(()=>!['ready','intro'].includes(court.game.phase))
  assert.equal(await page.evaluate(()=>!!court.game.doubles),mode==='doubles')

  // T is an ordinary key now. Speed is only in the settings.
  await page.keyboard.press('t')
  assert.equal(await page.evaluate(()=>court.preferences.speed),1)

  // One bad picture, then the match goes on.
  const before=await page.evaluate(()=>{
    const g=court.game,step=g.step
    g.step=function(){this.step=step;throw new Error('on purpose')}
    return g.match?.games?.[0].clock??g.clock
  })
  await page.waitForFunction(t=>(court.game.match?.games?.[0].clock??court.game.clock)>t+.3,before)
  assert.deepEqual(errors,['on purpose'])

  // A quick tap on V opens the wheel. Forgotten, it closes and the next serve comes.
  await page.evaluate(()=>{
    const g=court.game,m=g.match
    if(m.point){m.score=[2,1];m.wait=0;m.serving=false;m.hitter=0;m.point(0,'')}
    else{g.score=[2,1];g.award(0,'')}
  })
  await page.waitForFunction(()=>court.game.phase==='rest')
  await page.keyboard.press('v')
  await page.waitForSelector('#wheel:visible')
  await page.waitForTimeout(2500)
  assert.ok(await page.isVisible('#wheel'),'there is time to choose')
  await page.waitForSelector('#wheel',{state:'hidden'})
  await page.waitForFunction(()=>court.game.phase!=='rest')
  assert.equal(errors.length,1)
  await page.close()
}
try{
  await Promise.all([play('match'),play('doubles')])
  console.log('ok: a forgotten wheel or one bad picture never stops the match')
}finally{await browser.close();server.close()}
