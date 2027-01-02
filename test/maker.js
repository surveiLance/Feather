// Create your own player, play as them, change them and delete them again.
import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome'}))
const url='http://127.0.0.1:'+server.address().port
const errors=[]
async function run([width,height,touch]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:!!touch,isMobile:!!touch})
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(width+': '+e.message))
  const own=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('feather.players')||'[]'))
  const mine=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('feather.prefs')).skins[0])
  const wide=()=>page.$eval('#makerBox',f=>f.scrollWidth<=f.clientWidth+1)
  await page.goto(url)
  await page.click('#lineup [data-slot=you]')
  await page.click('#castMake')
  for(const tab of ['face','hair','clothes','skills']){
    await page.click('#makerTabs [value='+tab+']')
    assert.ok(await wide(),tab+' fits '+width)
  }
  // Raising one skill takes from another, and the rating stays.
  const total=()=>page.$$eval('.skillRows b',all=>all.reduce((n,b)=>n+Number(b.textContent),0))
  assert.equal(await total(),32)
  for(const n of [0,0,1])await page.locator('.skillRows>div').nth(n).locator('button').last().click()
  assert.equal(await total(),32)
  assert.ok(await page.locator('.skillRows>div').first().locator('button').last().isDisabled())
  await page.click('#makerTabs [value=hair]')
  await page.click('#makerHair .looks button:nth-child(5)')
  assert.equal(await page.getAttribute('#makerHair .looks button:nth-child(5)','aria-pressed'),'true')
  await page.click('#makerTurn')
  await page.fill('#makerName','Ana')
  await page.click('#makerSave')
  const [first]=await own()
  assert.match(first,/:Ana$/)
  assert.equal(await mine(),first)
  assert.equal(await page.getAttribute('#castList [value="'+first+'"]','aria-pressed'),'true')
  // Changing them keeps one player, and cancelling changes nothing.
  await page.click('#castEdit')
  await page.fill('#makerName','Bea')
  await page.click('#makerCancel')
  assert.deepEqual(await own(),[first])
  await page.click('#castEdit')
  assert.equal(await page.inputValue('#makerName'),'Ana')
  await page.fill('#makerName','Bea')
  await page.click('#makerSave')
  const [second,...more]=await own()
  assert.equal(more.length,0)
  assert.match(second,/:Bea$/);assert.equal(await mine(),second)
  // They are still there after a reload, and can play.
  await page.click('#castClose')
  await page.reload()
  await page.waitForSelector('#lineup [data-slot=you]')
  assert.match(await page.textContent('#lineup'),/Bea/)
  await page.click('#gamePick [value=match]')
  await page.click('#playSolo')
  await page.waitForSelector('#service:visible')
  await page.waitForTimeout(600)
  await page.click('#pause')
  await page.click('#menu')
  // Playing as the opponent everybody starts with makes them somebody else.
  await page.click('#lineup [data-slot=you]')
  await page.click('#castList [value="14"]')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('feather.prefs')).cast[0]),-1)
  await page.click('#castList button[value^="~"]')
  await page.click('#castClose')
  // Deleting asks first, and leaves you with somebody else.
  await page.click('#lineup [data-slot=you]')
  await page.click('#castEdit')
  await page.click('#makerDelete')
  assert.equal((await own()).length,1)
  await page.click('#makerDelete')
  assert.deepEqual(await own(),[])
  assert.equal(typeof await mine(),'number')
  await page.close()
  console.log(width,height,'passed')
}
try{
  await Promise.all([[1280,720],[390,800,true]].map(run))
  await run([740,360,true])
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
