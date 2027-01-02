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
      await page.click('#codes')
      await page.waitForSelector('#codeBox[open]')
      assert.ok(await page.$eval('#codeBox',f=>f.scrollWidth<=f.clientWidth+1&&f.scrollHeight<=f.clientHeight+1),'code box fits '+width)
    }
    // A match left waiting does not get in the way. The box says what happens to it.
    await page.click('#gamePick [value=match]')
    await page.click('#playSolo')
    await page.waitForSelector('#service:visible')
    await page.click('#pause')
    await page.click('#menu')
    await box()
    assert.match(await page.textContent('#secretNote'),/ends the match you left at 0 – 0/)
    await page.fill('#secretCode','open sesame 123')
    await page.press('#secretCode','Enter')
    await page.waitForFunction(()=>/not the code/.test(document.querySelector('#secretNote').textContent))
    if(code){
      await page.fill('#secretCode',' '+code.toUpperCase().replaceAll(' ','-'))
      await Promise.all([page.waitForNavigation(),page.click('#secretGo')])
      // It says what opened, once.
      await page.waitForSelector('#codeBox[open]')
      assert.equal(await page.textContent('#codeTitle'),'Unlocked!')
      assert.equal(await page.locator('#codeList li').count(),3)
      await page.click('#codeClose')
      assert.equal(await page.isVisible('#goOn'),false)
      assert.equal((await names()).length,18,'friends, women, and who you were playing as')
      assert.equal(await page.locator('#stylePick [value=uaap]').count(),1)
      assert.ok(await page.evaluate(async()=>{const {kits,kitReady}=await import('/kits.js');await kitReady;return kits.slice(0,11).every(k=>k.face?.width>100)}),'photos open')
      // Friends are drawings until somebody asks for the photos.
      await page.locator('#lineup .athlete').first().click()
      const face=()=>page.evaluate(()=>document.querySelector('#castList [value="0"] canvas').toDataURL())
      const drawn=await face()
      assert.equal(await page.getAttribute('#castFaces [value=drawn]','aria-pressed'),'true')
      await page.click('#castFaces [value=photo]')
      await page.waitForTimeout(300)
      assert.notEqual(await face(),drawn)
      await page.click('#castFaces [value=drawn]')
      await page.click('#castClose')
      await box()
      await Promise.all([page.waitForNavigation(),page.click('#secretGo')])
      await page.waitForSelector('#welcome[open]')
      assert.equal(await page.isVisible('#codeBox'),false)
      assert.equal((await names()).length,12,'and it locks again')
    }
    await page.close()
    console.log(width,height,'passed')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
