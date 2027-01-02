import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  await page.addInitScript(()=>localStorage.setItem('feather.seen','1'))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(12000)
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.waitForSelector('#welcome[open]')
  await page.click('#gamePick [value=practice]')
  await page.click('#moreOptions')
  // Build a short routine: net first, then drives.
  for(const id of ['clear','drive','smash','defend'])await page.click('#warmList [value='+id+']')
  await page.click('#warmList [value=drive]')
  assert.equal(await page.textContent('#warmList [value=net] i'),'1')
  assert.equal(await page.textContent('#warmList [value=drive] i'),'2')
  await page.click('#playSolo')
  const drill=n=>'#drillBar button:nth-child('+n+')'
  await page.waitForSelector(drill(3)+'[aria-pressed=true]')
  assert.match(await page.textContent('#hint'),/Hold J/)
  await page.keyboard.down('j')
  await page.waitForFunction(()=>document.querySelector('#drillBar button:nth-child(3) small').textContent.startsWith('1'))
  await page.keyboard.up('j')
  // Drive works in Beginner here, and a tap on the bar changes the drill.
  await page.click(drill(2))
  await page.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Hold K'))
  // The first one can fly past while you are still at the net. Press again for the next.
  const drives=()=>page.textContent(drill(2)+' small')
  for(let i=0;i<8&&(await drives()).startsWith('0');i++){
    await page.keyboard.down('k')
    await page.waitForTimeout(1300)
    await page.keyboard.up('k')
  }
  assert.ok(!(await drives()).startsWith('0'))
  await page.click(drill(6))
  await page.waitForSelector(drill(6)+'[aria-pressed=true]')
  assert.equal(await page.isVisible('#energyBox'),false)
  await page.screenshot({path:'/private/tmp/warmup.jpg'})
  await page.reload()
  await page.waitForSelector('#welcome[open]')
  await page.click('#gamePick [value=practice]')
  await page.click('#moreOptions')
  assert.equal(await page.textContent('#warmList [value=net] i'),'1')
  assert.deepEqual(errors,[])
  console.log('Warm-up order, hold hints, drill switching, mixed and saved routine passed')
}finally{await browser.close();server.close()}
