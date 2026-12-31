import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'

// Without the code there are no friends, no UAAP and no photos. With it, all of
// them. The real code is only on the owner's computer (.friends-code).
const url='http://127.0.0.1:'+server.address().port,code=(await readFile(new URL('../.friends-code',import.meta.url),'utf8').catch(()=>'')).trim()
const browser=await chromium.launch({channel:'chrome'}),errors=[]
try{
  for(const [width,height] of [[1280,720],[844,390],[390,844]]){
    const page=await browser.newPage({viewport:{width,height}})
    page.setDefaultTimeout(9000)
    page.on('pageerror',e=>errors.push(e.message))
    const asked=[]
    page.on('request',r=>asked.push(r.url()))
    await page.addInitScript(()=>localStorage.setItem('feather.seen','1'))
    await page.goto(url)
    await page.waitForSelector('#welcome[open]')
    const names=async()=>{
      await page.click('#gamePick [value=match]')
      await page.click('#lineup [data-slot=you]')
      const list=await page.$$eval('#castList button:not([hidden])',all=>all.map(b=>b.textContent))
      await page.click('#castClose')
      await page.click('#backHome')
      return list
    }
    assert.equal((await names()).length,12)
    assert.equal(await page.locator('#stylePick [value=uaap]').count(),0)
    assert.ok(!asked.some(u=>/friends\.bin|faces/.test(u)),'nothing of the friends is even loaded')
    assert.equal((await page.request.get(url+'/faces.png')).status(),404)
    const box=async()=>{
      await page.click('#homeSettings')
      await page.click('#aidsTab')
      await page.locator('#secretGo').scrollIntoViewIfNeeded()
      const wide=await page.$eval('#secret',f=>f.scrollWidth-f.clientWidth)
      assert.ok(wide<=1,'code box fits '+width)
    }
    await box()
    await page.fill('#secretCode','open sesame 123')
    await page.press('#secretCode','Enter')
    await page.waitForFunction(()=>/not the code/.test(document.querySelector('#secretNote').textContent))
    if(code){
      await page.fill('#secretCode',' '+code.toUpperCase().replaceAll(' ','-'))
      await Promise.all([page.waitForNavigation(),page.click('#secretGo')])
      await page.waitForSelector('#welcome[open]')
      assert.equal((await names()).length,23)
      assert.equal(await page.locator('#stylePick [value=uaap]').count(),1)
      assert.ok(await page.evaluate(async()=>{const {kits,kitReady}=await import('/kits.js');await kitReady;return kits.slice(0,11).every(k=>k.face?.width>100)}),'photos open')
      await box()
      await Promise.all([page.waitForNavigation(),page.click('#secretGo')])
      await page.waitForSelector('#welcome[open]')
      assert.equal((await names()).length,12,'and it locks again')
    }
    await page.close()
    console.log(width,height,'passed')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
