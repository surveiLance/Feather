import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'

// Plays a whole tournament. Scores are set just before match point.
const browser=await chromium.launch({channel:'chrome'})
const app=await readFile(new URL('../dist/app.js',import.meta.url),'utf8')
try{
  const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
  const errors=[]
  const all=await Promise.allSettled([[1366,768],[375,667],[844,390]].map(async([width,height])=>{
    const mobile=width<900
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/app.js',r=>r.fulfill({contentType:'text/javascript',body:app+'\nwindow.court={get game(){return game}}'}))
    await page.addInitScript(()=>localStorage.setItem('feather.seen','1'))
    const click=id=>mobile?page.tap('#'+id):page.click('#'+id)
    const shot=name=>page.screenshot({path:'/private/tmp/cup-'+name+'-'+width+'.jpg',quality:88})
    const text=id=>page.textContent('#'+id)
    // Everything on the page is on screen, with the button in reach.
    const fits=async name=>{
      const bad=await page.evaluate(()=>{
        const out=[],W=innerWidth,H=innerHeight
        const view=document.querySelector('#cupView')
        for(const e of view.querySelectorAll('button,.entrant,h2,p')){
          const r=e.getBoundingClientRect()
          if(r.width&&(r.left<0||r.right>W+1||r.top<0||r.bottom>H+1))out.push(e.id||e.textContent)
        }
        const note=document.querySelector('#cupNote').getBoundingClientRect(),draw=document.querySelector('#bracket').getBoundingClientRect(),play=document.querySelector('#playCup').getBoundingClientRect()
        if(note.bottom>draw.top+1||draw.bottom>play.top+1)out.push('overlap '+[note.bottom,draw.top,draw.bottom,play.top].map(Math.round))
        return out
      })
      assert.deepEqual(bad,[],name+' '+width)
    }
    const finish=async(us,them,winner)=>{
      await page.waitForFunction(()=>court.game.cup&&court.game.phase!=='ready')
      await page.evaluate(([a,b,w])=>{court.game.score=[a,b];court.game.award(w,'')},[us,them,winner])
      // The draw waits until the winners have had their moment.
      await page.waitForSelector('#skipFinale:visible')
      assert.equal(await page.isVisible('#cupView'),false)
      await click('skipFinale')
      await page.waitForSelector('#cupView:visible')
    }
    await page.goto(url)
    await page.waitForSelector('#welcome[open]')
    await page.evaluate(()=>document.fonts.ready)
    await shot('home')
    const rows=await page.evaluate(()=>{const l=document.querySelector('.homeLinks').getBoundingClientRect(),g=document.querySelector('#gamePick').getBoundingClientRect();
      // The page is cut along the red tape, so measure against the slant.
      const v=document.querySelector('#homeView').getBoundingClientRect(),slant=innerWidth>760||innerHeight<=500?innerHeight*.21:0
      const last=document.querySelector('#homeSettings').getBoundingClientRect()
      return [g.bottom<=l.top+1,l.bottom<=innerHeight,last.right<=v.right-slant*last.bottom/innerHeight+1]})
    assert.deepEqual(rows,[true,true,true],'home fits '+width)
    await page.click('#cupRow')
    assert.equal(await text('setupTitle'),'Tournament')
    await page.click('#soloLevel [value=Normal]')
    await page.waitForTimeout(250)
    await shot('setup')
    await click('playSolo')
    assert.equal(await text('cupTitle'),'Quarterfinal')
    assert.equal(await page.locator('#bracket .entrant').count(),14)
    assert.equal(await page.locator('#lineup .athlete').count(),2)
    await page.waitForTimeout(500)
    await shot('draw')
    await fits('draw')
    const foe=await page.textContent('#lineup .drawn b')
    await click('playCup')
    await page.waitForFunction(()=>court.game.phase!=='ready')
    assert.match(await text('mode'),/Quarterfinal · Normal · First to 11/)
    assert.equal(await page.textContent('#score div:nth-child(2) span'),foe)
    // Leaving halfway keeps the match. It can be picked up from either row.
    await click('pause')
    assert.equal(await page.isVisible('#restart'),false)
    await click('menu')
    assert.match(await text('resumeSolo'),/Continue.*Tournament/)
    await page.click('#cupRow')
    assert.equal(await text('playCup'),'Continue quarterfinal')
    await click('playCup')
    await finish(10,4,0)
    assert.equal(await text('cupTitle'),'Semifinal')
    assert.match(await text('cupNote'),new RegExp('You beat '+foe+' 11 – 4'))
    // It is still there after a reload.
    await page.reload()
    await page.waitForSelector('#welcome[open]')
    assert.match(await text('cupRow'),/Semifinal next, against/)
    await page.click('#cupRow')
    await click('playCup')
    await finish(6,10,1)
    assert.match(await text('cupNote'),/second chance/)
    await page.waitForTimeout(400)
    await shot('chance')
    await fits('chance')
    await click('playCup')
    await finish(10,8,0)
    assert.equal(await text('playCup'),'Play final')
    await click('playCup')
    await finish(10,9,0)
    assert.equal(await text('cupTitle'),'Champion!')
    await page.waitForTimeout(1100)
    await shot('champion')
    await fits('champion')
    assert.ok(await page.isVisible('#trophy'))
    assert.ok(await page.evaluate(()=>document.querySelector('#trophy [fill="#d92d26"]').getBoundingClientRect().left>=document.querySelector('#lineup .athlete i').getBoundingClientRect().right),'the cup covers Change '+width)
    // The next cup up is ready to go.
    await click('playCup')
    assert.equal(await page.getAttribute('#soloLevel [value=Hard]','aria-pressed'),'true')
    await click('backHome')
    assert.match(await text('cupRow'),/Cups won: Normal/)
    // Singles goes back to a normal match.
    await page.click('#gamePick [value=match]')
    await click('playSolo')
    await page.waitForFunction(()=>!court.game.cup&&court.game.phase!=='ready')
    assert.match(await text('mode'),/Singles · .* · First to 21/)
    await page.close()
    console.log(width,height,'passed')
  }))
  for(const r of all)if(r.reason)console.log(String(r.reason.stack).split('\n    at')[0])
  assert.ok(all.every(r=>r.status==='fulfilled'))
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
