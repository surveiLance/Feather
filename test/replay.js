import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'
// Serve, jump smash a winner, and check the slow-motion replay around it.
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
async function play(name,options){
  const page=await browser.newPage(options)
  await page.addInitScript(()=>localStorage.setItem('feather.seen','1'))
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.waitForSelector('#welcome[open]')
  await page.evaluate(async()=>{
    const {Practice}=await import('/practice.js')
    const step=Practice.prototype.step
    // The bot returns the serve, then cannot reach your next shot.
    Practice.prototype.step=function(input){
      globalThis.match=this
      if(this.phase==='outgoing'&&this.hits)this.goal=null
      this.energy=100
      step.call(this,input)
    }
  })
  const point=async()=>{
    await page.waitForSelector('#service:visible')
    await page.keyboard.down('i')
    await page.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
    await page.keyboard.up('i')
    await page.waitForFunction(()=>match.phase==='incoming')
    await page.keyboard.press('l')
    await page.keyboard.press(' ')
    await page.waitForFunction(()=>['rest','over'].includes(match.phase))
    return page.evaluate(()=>({smashed:match.smashed,air:match.player.jumpedAtHit,score:[...match.score],hits:match.hits}))
  }
  await page.click('#gamePick [value=match]')
  await page.click('#playSolo')
  let last
  // A miss is possible, so allow a few tries for a clean winner.
  for(let i=0;i<5;i++){
    last=await point()
    if(last.smashed&&last.air&&last.score[0])break
    console.log(name,'trying again',JSON.stringify(last))
    await page.evaluate(()=>{match.score=[0,0];match.server=0})
  }
  assert.ok(last.smashed&&last.air)
  // Offered at the side, and only played when you ask.
  await page.waitForSelector('#poll:visible')
  assert.equal(await page.isVisible('#replay'),false)
  await page.screenshot({path:'/private/tmp/offer-'+name+'.png'})
  if(options.hasTouch)await page.tap('#poll [value=yes]')
  else await page.keyboard.press('y')
  await page.waitForSelector('#replay:visible')
  const frozen=await page.evaluate(()=>match.wait)
  await page.waitForTimeout(1300)
  assert.equal(await page.evaluate(()=>match.wait),frozen,'the match waits')
  assert.equal(await page.isVisible('#shots'),false)
  await page.screenshot({path:'/private/tmp/replay-'+name+'.png'})
  // The other end is one tap away, and the replay carries on.
  if(options.hasTouch)await page.tap('#replaySide')
  else await page.keyboard.press('c')
  await page.waitForTimeout(120)
  assert.equal(await page.isVisible('#replay'),true)
  await page.screenshot({path:'/private/tmp/replay-'+name+'-behind.png'})
  await page.waitForSelector('#replay',{state:'hidden',timeout:20000})
  // Match point always gets one, before the results. It can be skipped.
  await page.waitForSelector('#service:visible')
  await page.evaluate(()=>{match.score=[20,3]})
  await point()
  await page.waitForSelector('#replay:visible')
  assert.equal(await page.isVisible('#results'),false)
  await page.waitForTimeout(700)
  await page.screenshot({path:'/private/tmp/replay-'+name+'-end.png'})
  if(options.hasTouch)await page.tap('#skipReplay')
  else await page.keyboard.press('Enter')
  assert.equal(await page.isVisible('#replay'),false)
  // The winners come first. You choose their finish, and can skip to the score.
  const pick='#finishPick button:nth-child(2)'
  if(options.hasTouch)await page.tap(pick)
  else await page.keyboard.press('2')
  await page.waitForSelector(pick+'[aria-pressed=true]')
  await page.waitForSelector('#winners:visible')
  assert.equal(await page.isVisible('#results'),false)
  assert.equal(await page.isVisible('#score'),false,'no score yet')
  await page.waitForTimeout(2600)
  await page.screenshot({path:'/private/tmp/finish-'+name+'.png'})
  if(options.hasTouch)await page.tap('#skipFinale')
  else await page.keyboard.press('Enter')
  await page.waitForSelector('#results:visible')
  assert.equal(await page.isVisible('#winners'),false)
  // Turned off, the next match point goes straight to the results.
  await page.evaluate(async()=>{(await import('/controls.js')).preferences.aids.replay=false})
  await page.click('#again')
  await page.waitForSelector('#service:visible')
  await page.evaluate(()=>{match.score=[20,3]})
  await point()
  // Nobody has to choose or skip anything. It all plays by itself.
  await page.waitForSelector('#winners:visible')
  assert.equal(await page.isVisible('#replay'),false)
  await page.waitForSelector('#results:visible',{timeout:20000})
  await page.close()
}
try{
  await Promise.all([play('desk',{viewport:{width:1366,height:768}}),play('phone',{viewport:{width:844,height:390},isMobile:true,hasTouch:true})])
  assert.deepEqual(errors,[])
  console.log('Jump smash replay, paused match, match point, skip and setting passed')
}finally{await browser.close();server.close()}
