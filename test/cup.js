import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'

// Plays whole tournaments, singles and doubles. Scores are set just before match point.
const browser=await chromium.launch({channel:'chrome'})
const app=await readFile(new URL('../dist/app.js',import.meta.url),'utf8')
try{
  const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
  const errors=[]
  const play=async(width,height,pairs)=>{
    const mobile=width<900
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/app.js',r=>r.fulfill({contentType:'text/javascript',body:app+'\nwindow.court={get game(){return game}}'}))
    await page.addInitScript(()=>localStorage.setItem('feather.seen','1'))
    const click=id=>mobile?page.tap('#'+id):page.click('#'+id)
    const shot=name=>page.screenshot({path:'/private/tmp/cup-'+(pairs?'pairs-':'')+name+'-'+width+'.jpg',quality:88})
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
      await page.evaluate(([a,b,w])=>{
        const g=court.game,m=g.match
        if(m.point){m.score=[a,b];m.wait=0;m.serving=false;m.hitter=w;m.point(w,'')}
        else{g.score=[a,b];g.award(w,'')}
      },[us,them,winner])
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
    await page.click('#stylePick [value=cup]')
    assert.equal(await text('setupTitle'),'Knockout cup')
    if(pairs){
      await page.click('#cupSort [value=two]')
      assert.equal(await page.locator('#lineup .athlete').count(),2,'you and your partner')
      await page.click('#partnerLevel [value=Hard]')
    }
    await page.click('#soloLevel [value=Normal]')
    await page.waitForTimeout(250)
    await shot('setup')
    await click('playSolo')
    assert.equal(await text('cupTitle'),'Quarterfinal')
    assert.equal(await page.locator('#bracket .entrant').count(),pairs?11:14)
    assert.equal(await page.locator('#lineup .athlete').count(),pairs?4:2)
    await page.waitForTimeout(500)
    await shot('draw')
    await fits('draw')
    const drawn=await page.locator('#lineup .drawn b').allTextContents()
    const foe=drawn.slice(pairs?1:0).join(' and ')
    assert.equal(new Set(drawn).size,pairs?3:1)
    await click('playCup')
    // First a warm-up: with the opponent, or with your partner across the net.
    await page.waitForSelector('#skipWarm:visible')
    assert.equal(await text('counter'),pairs?'Warm-up with your partner, '+drawn[0]:'Warm-up with '+foe)
    assert.equal(await page.locator('#drillBar button:not([hidden])').count(),4)
    await click('skipWarm')
    await page.waitForFunction(()=>court.game.cup&&court.game.phase!=='ready')
    assert.equal(await page.isVisible('#drillPanel'),false)
    assert.match(await text('mode'),/Quarterfinal · Normal · First to 11/)
    assert.equal(await page.textContent('#score div:nth-child(2) span'),foe.replace(' and ',' & '))
    if(pairs){
      await page.waitForFunction(()=>court.game.phase==='serve'||court.game.phase==='receive')
      await shot('play')
    }
    // Leaving halfway keeps the match. It can be picked up from either row.
    await click('pause')
    assert.equal(await page.isVisible('#restart'),false)
    await click('menu')
    assert.match(await text('resumeSolo'),/Continue.*Tournament/)
    // Tournament always opens the list first, also halfway through one.
    await page.click('#cupRow')
    assert.equal(await text('stylesTitle'),'Tournament')
    await page.click('#stylePick [value=cup]')
    assert.equal(await text('playCup'),'Continue quarterfinal')
    await click('cupHome')
    assert.ok(await page.isVisible('#stylePick'),'back to the list')
    await page.click('#stylePick [value=cup]')
    await click('playCup')
    assert.ok(await page.evaluate(()=>!court.game.knock),'no second warm-up halfway')
    await finish(10,4,0)
    assert.equal(await text('cupTitle'),'Semifinal')
    assert.match(await text('cupNote'),new RegExp('You beat '+foe+' 11 – 4'))
    // It is still there after a reload.
    await page.reload()
    await page.waitForSelector('#welcome[open]')
    await page.click('#cupRow')
    assert.match(await page.textContent('#stylePick .going'),/Knockout cup.*Continue: Semifinal next, against/)
    await page.click('#stylePick [value=cup]')
    await click('playCup')
    // Played to the end, it goes on to the match by itself.
    await page.evaluate(()=>{court.game.warm.done=true})
    await page.waitForFunction(()=>court.game.cup)
    await finish(6,10,1)
    assert.match(await text('cupNote'),/second chance/)
    await page.waitForTimeout(400)
    await shot('chance')
    await fits('chance')
    await click('playCup')
    await click('skipWarm')
    await finish(10,8,0)
    assert.equal(await text('playCup'),'Play final')
    await click('playCup')
    await click('skipWarm')
    await finish(10,9,0)
    assert.equal(await text('cupTitle'),'Champion!')
    await page.waitForTimeout(1100)
    await shot('champion')
    await fits('champion')
    assert.ok(await page.isVisible('#trophy'))
    if(!pairs)assert.ok(await page.evaluate(()=>document.querySelector('#trophy [fill="#d92d26"]').getBoundingClientRect().left>=document.querySelector('#lineup .athlete i').getBoundingClientRect().right),'the cup covers Change '+width)
    // The next cup up is ready to go.
    await click('playCup')
    assert.equal(await page.getAttribute('#soloLevel [value=Hard]','aria-pressed'),'true')
    await click('backHome')
    assert.match(await page.textContent('#stylePick [value=cup]'),pairs?/Cups won: 1 doubles/:/Cups won: Normal/)
    await click('stylesHome')
    // Singles goes back to a normal match.
    await page.click('#gamePick [value=match]')
    await click('playSolo')
    await page.waitForFunction(()=>!court.game.cup&&court.game.phase!=='ready')
    assert.match(await text('mode'),/Singles · .* · First to 21/)
    await page.close()
    console.log(width,height,pairs?'doubles':'singles','passed')
  }
  const sizes=[[1366,768],[375,667],[844,390]],all=[]
  for(const pairs of process.env.ONLY?[process.env.ONLY==='pairs']:[false,true])all.push(...await Promise.allSettled(sizes.map(([w,h])=>play(w,h,pairs))))
  for(const r of all)if(r.reason)console.log(String(r.reason.stack).split('\n    at')[0])
  assert.ok(all.every(r=>r.status==='fulfilled'))
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
