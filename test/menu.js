import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'

const browser=await chromium.launch({channel:'chrome'})
try{
  const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
  const errors=[]
  for(const [width,height] of [[1366,768],[390,844],[844,390],[375,667]]){
    const mobile=width<900
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
    page.setDefaultTimeout(8500)
    page.on('pageerror',e=>errors.push(e.message))
    const click=id=>mobile?page.tap('#'+id):page.click('#'+id)
    await page.goto(url)
    await page.waitForSelector('#welcome[open]')
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:'/private/tmp/home-'+width+'.jpg',quality:90})
    assert.ok(await page.locator('#welcome').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1),String(width))
    await click('chooseKit')
    await page.locator('#roster button').last().click()
    await click('save')
    await page.waitForSelector('#kitName:text("Eagle")')
    await click('homeSettings')
    await page.waitForSelector('#rules:visible')
    await click('close')
    await click('multi')
    await page.waitForSelector('#hostRoom:visible')
    await click('leaveRoom')
    await page.selectOption('#soloMode','match')
    await page.selectOption('#soloLevel','Hard')
    await click('playSolo')
    await page.waitForSelector('#service:visible')
    await click('menu')
    await click('resumeSolo')
    await page.waitForSelector('#service:visible')
    await page.reload()
    await page.waitForSelector('#welcome[open]')
    assert.equal(await page.inputValue('#soloMode'),'match')
    assert.equal(await page.inputValue('#soloLevel'),'Hard')
    await page.close()
    console.log(width,height,'passed')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
