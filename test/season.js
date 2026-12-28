import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'

// A UAAP season on a laptop and on two phones: singles and doubles. Scores are
// set just before match point.
const browser=await chromium.launch({channel:'chrome'})
const app=await readFile(new URL('../dist/app.js',import.meta.url),'utf8')
const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
const errors=[]
async function play(width,height,{pairs=false,whole=false,school='up'}={}){
  const mobile=width<900,page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/app.js',r=>r.fulfill({contentType:'text/javascript',body:app+'\nwindow.court={get game(){return game},get season(){return season},get cup(){return cup}}'}))
  await page.addInitScript(()=>localStorage.setItem('feather.seen','1'))
  const click=s=>mobile?page.tap(s):page.click(s),text=id=>page.textContent('#'+id)
  // Everything is on screen, and nothing spills out of its box.
  const fits=async(name,view)=>assert.deepEqual(await page.evaluate(view=>{
    const out=[],slant=innerWidth>760||innerHeight<=500?innerHeight*.21:0
    for(const e of document.querySelectorAll(view+' :is(button,.team,.match,h2,p)')){
      const r=e.getBoundingClientRect()
      if(!r.width)continue
      if(r.left<-1||r.right>innerWidth-(slant?innerWidth*.35:-1)||r.top<0||r.bottom>innerHeight+1)out.push(e.id||e.textContent)
      if(e.scrollWidth>e.clientWidth+1&&!e.matches('p,h2'))out.push('spills: '+(e.id||e.textContent))
    }
    return out
  },view),[],name+' '+width)
  const finish=async(us,them)=>{
    await page.waitForFunction(()=>court.game.school&&court.game.phase!=='ready')
    await page.evaluate(([a,b])=>{
      const g=court.game,m=g.match,w=a>b?0:1,near=[w?a:10,w?10:b]
      if(m.point){m.score=near;m.wait=0;m.serving=false;m.hitter=w;m.point(w,'')}
      else{g.score=near;g.award(w,'')}
    },[us,them])
    await page.waitForSelector('#skipFinale:visible')
    await click('#skipFinale')
    await page.waitForSelector('#cupView:visible')
  }
  await page.goto(url)
  await page.waitForSelector('#welcome[open]')
  await page.evaluate(()=>document.fonts.ready)
  await fits('home','#homeView')
  assert.match(await text('uaapRow'),/Play a season for your school/)
  await click('#uaapRow')
  assert.equal(await text('setupTitle'),'UAAP')
  assert.equal(await page.isVisible('#courtPick'),false,'the season has its own hall')
  await click('#schools [value='+school+']')
  await click('#cupSort [value='+(pairs?'two':'one')+']')
  await click('#soloLevel [value=Normal]')
  assert.ok(await page.evaluate(()=>{const c=document.querySelector('.choices');return c.scrollHeight-c.clientHeight})<=14,'setup needs no scrolling '+width)
  await click('#playSolo')
  assert.equal(await text('cupTitle'),'Round 1 of 5')
  assert.equal(await page.locator('#league .match').count(),5)
  assert.equal(await page.locator('#league .team:not(.head)').count(),6)
  assert.equal(await page.locator('#lineup .athlete').count(),pairs?4:2)
  await fits('table','#cupView')
  // It is still there after a reload.
  const before=await page.evaluate(()=>court.season)
  await page.reload()
  await page.waitForSelector('#welcome[open]')
  assert.deepEqual(await page.evaluate(()=>court.season),before)
  assert.match(await text('uaapRow'),/Round 1 of 5, against/)
  await click('#uaapRow')
  await click('#playCup')
  // Everybody is in uniform, on both sides, and the two sides differ.
  const worn=await page.evaluate(()=>{const g=court.game;return {mine:[g.skin,g.partner?.skin],theirs:[g.friendSkin,g.rival?.skin],school:g.school,over:g.target}})
  assert.equal(worn.school,school)
  assert.equal(worn.over,11)
  assert.ok([...worn.mine,...worn.theirs].every(i=>i===undefined||i>=100))
  assert.equal(worn.theirs.filter(i=>i!==undefined).length,pairs?2:1)
  await finish(11,6)
  const tie=()=>page.evaluate(()=>({over:document.querySelector('#playCup').textContent,played:court.season.results.length,end:!!court.season.last2}))
  assert.ok((await page.evaluate(()=>court.season.last||court.season.tie.length===4)))
  await fits('after','#cupView')
  for(let n=0,s;whole&&!(s=await tie()).end&&n<40;n++){
    await click('#playCup')
    if(await page.isVisible('#cupView')){await fits('next','#cupView');continue}
    await finish(11,7)
  }
  if(whole){
    assert.match(await text('playCup'),/New season/)
    await fits('end','#cupView')
    await click('#cupHome')
    await click('#uaapRow')
    assert.equal(await text('setupTitle'),'UAAP')
    // A normal match afterwards is in normal clothes, on your own court.
    await click('#backHome')
    await click('#gamePick [value=match]')
    await click('#playSolo')
    assert.deepEqual(await page.evaluate(()=>[!!court.game.school,!!court.game.cup]),[false,false])
  }
  await page.close()
}
try{
  // Two at a time, so the computer can keep up.
  await Promise.all([play(1280,720,{whole:true}),play(844,390,{pairs:true,school:'ust'})])
  await Promise.all([play(390,844,{pairs:true,school:'admu'}),play(667,375,{school:'adu'})])
  await play(375,667,{pairs:true,school:'dlsu'})
  assert.deepEqual(errors,[])
  console.log('ok: UAAP season')
}finally{
  await browser.close()
  server.close()
}
