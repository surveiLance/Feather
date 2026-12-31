import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'

// A UAAP season and a tournament of your own, on a laptop and on phones, singles
// and doubles. Scores are set just before match point.
const browser=await chromium.launch({channel:'chrome'})
const app=await readFile(new URL('../dist/app.js',import.meta.url),'utf8')
const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
const errors=[]
async function play(width,height,{pairs=false,whole=false,school='up',own,knock=true}={}){
  const mobile=width<900,page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/app.js',r=>r.fulfill({contentType:'text/javascript',body:app+'\nwindow.court={get game(){return game},get season(){return season},get cup(){return cup}}'}))
  // The UAAP opens with the code. A tournament of your own is there for everyone.
  // The photos are left out, so this needs no code itself.
  await page.route('**/friends.bin',r=>r.abort())
  await page.addInitScript(([knock,open])=>{localStorage.setItem('feather.seen','1');if(open)localStorage.setItem('feather.key','dGVzdA==');if(!knock)localStorage.setItem('feather.prefs','{"aids":{"knock":false}}')},[knock,!own])
  const click=s=>mobile?page.tap(s):page.click(s),text=id=>page.textContent('#'+id)
  // Everything is on screen, and nothing spills out of its box.
  const fits=async(name,view)=>assert.deepEqual(await page.evaluate(view=>{
    const out=[],slant=innerWidth>760||innerHeight<=500?innerHeight*.21:0
    for(const e of document.querySelectorAll(view+' :is(button,.team,.match,h2,p)')){
      const r=e.getBoundingClientRect()
      if(!r.width)continue
      if(r.left<-1||r.right>innerWidth-(slant?innerWidth*.35:-1)||r.top<0||r.bottom>innerHeight+1)out.push(e.id||e.textContent)
      if(e.scrollWidth>e.clientWidth+1&&!e.matches('p,h2,.row'))out.push('spills: '+(e.id||e.textContent))
    }
    return out
  },view),[],name+' '+width)
  // `rest` is a set that leaves the match open: no ceremony, just the next set.
  const finish=async(us,them,rest)=>{
    await page.waitForFunction(()=>court.game.school&&court.game.phase!=='ready')
    await page.evaluate(([a,b])=>{
      const g=court.game,m=g.match,w=a>b?0:1,near=[w?a:a-1,w?b-1:b]
      if(m.point){m.score=near;m.wait=0;m.serving=false;m.hitter=w;m.point(w,'')}
      else{g.score=near;g.award(w,'')}
    },[us,them])
    if(!rest){
      await page.waitForSelector('#skipFinale:visible')
      await click('#skipFinale')
    }
    await page.waitForSelector('#cupView:visible')
  }
  await page.goto(url)
  await page.waitForSelector('#welcome[open]')
  await page.evaluate(()=>document.fonts.ready)
  await fits('home','#homeView')
  assert.match(await text('cupRow'),/make your own/)
  await click('#cupRow')
  await fits('styles','#stylesView')
  if(process.env.PICTURES)await page.screenshot({path:process.env.PICTURES+'/season-'+width+'-styles.png'})
  await click('#stylePick [value='+(own?'own':'uaap')+']')
  assert.equal(await text('setupTitle'),own?'Your tournament':'UAAP')
  assert.equal(await page.isVisible('#courtPick'),false,'the season has its own hall')
  await click('#schools [value='+school+']')
  await click('#cupSort [value='+(pairs?'two':'one')+']')
  await click('#soloLevel [value=Normal]')
  assert.equal(await page.isVisible('#ownSets'),!!own)
  if(own)for(const [box,n] of Object.entries(own))await click('#own'+box+' [value="'+n+'"]')
  if(process.env.PICTURES)await page.screenshot({path:process.env.PICTURES+'/season-'+width+(own?'o':'')+'-setup.png'})
  if(!own||height>500)assert.ok(await page.evaluate(()=>{const c=document.querySelector('.choices');return c.scrollHeight-c.clientHeight})<=14,'setup needs no scrolling '+width)
  await click('#playSolo')
  assert.equal(await text('cupTitle'),'Round 1 of 5')
  assert.equal(await page.locator('#league .match').count(),!own||own.Matches===5?5:own.Sets===3?3:0)
  assert.equal(await page.locator('#league .team:not(.head)').count(),6)
  assert.equal(await page.locator('#lineup .athlete').count(),pairs?4:2)
  await fits('table','#cupView')
  // It is still there after a reload.
  const before=await page.evaluate(()=>court.season)
  await page.reload()
  await page.waitForSelector('#welcome[open]')
  assert.deepEqual(await page.evaluate(()=>court.season),before)
  await click('#cupRow')
  assert.match(await page.textContent('#stylePick .going'),/Continue: Round 1 of 5, against/)
  assert.equal(await page.getAttribute('#stylePick .going','value'),own?'own':'uaap')
  await fits('going','#stylesView')
  if(process.env.PICTURES)await page.screenshot({path:process.env.PICTURES+'/season-'+width+'-going.png'})
  await click('#stylePick .going')
  // A new match starts with a warm-up, in uniform. The next set of one does not.
  const start=async()=>{
    await click('#playCup')
    // After a tie the first press only closes the result.
    if(await page.isVisible('#cupView'))return
    assert.equal(await page.isVisible('#skipWarm'),knock)
    if(!knock)return
    const w=await page.evaluate(()=>({with:court.game.knock,skin:court.game.friendSkin,mate:court.season.mate}))
    assert.ok(w.skin>=100,'in uniform')
    if(w.with==='partner')assert.equal((w.skin-100)%50,w.mate)
    if(mobile)await click('#skipWarm')
    else await page.keyboard.press('Enter')
    await page.waitForFunction(()=>court.game.cup&&!court.game.knock)
  }
  await start()
  // Everybody is in uniform, on both sides, and the two sides differ.
  const worn=await page.evaluate(()=>{const g=court.game;return {mine:[g.skin,g.partner?.skin],theirs:[g.friendSkin,g.rival?.skin],school:g.school,over:g.target}})
  assert.equal(worn.school,school)
  assert.equal(worn.over,own?.Points||11)
  assert.ok([...worn.mine,...worn.theirs].every(i=>i===undefined||i>=100))
  assert.equal(worn.theirs.filter(i=>i!==undefined).length,pairs?2:1)
  const high=own?.Points||11
  if(own?.Sets===3){
    await finish(high,6,true)
    assert.equal(await text('cupTitle'),'Set 2 of 3')
    await fits('set','#cupView')
    if(process.env.PICTURES)await page.screenshot({path:process.env.PICTURES+'/season-'+width+'o-set.png'})
    await click('#playCup')
    await finish(4,high,true)
    assert.match(await text('cupNote'),/One set each/)
    await click('#playCup')
  }
  await finish(high,6)
  const tie=()=>page.evaluate(()=>({over:document.querySelector('#playCup').textContent,played:court.season.results.length,end:!!court.season.last2}))
  assert.ok((await page.evaluate(()=>court.season.last||court.season.tie.length===4)))
  await fits('after','#cupView')
  if(process.env.PICTURES)await page.screenshot({path:process.env.PICTURES+'/season-'+width+(own?'o':'')+'-after.png'})
  for(let n=0,s;whole&&!(s=await tie()).end&&n<40;n++){
    await start()
    if(await page.isVisible('#cupView')){await fits('next','#cupView');continue}
    await finish(high,7)
  }
  if(whole){
    assert.match(await text('playCup'),/New season/)
    await fits('end','#cupView')
    await click('#cupHome')
    assert.match(await page.textContent('#stylePick [value=uaap]'),/Titles won: UP|five matches/)
    // A normal match afterwards is in normal clothes, on your own court.
    await click('#stylesHome')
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
  await Promise.all([play(375,667,{pairs:true,school:'dlsu'}),play(1280,721,{school:'harbor',own:{Matches:1,Sets:3,Points:21}})])
  await Promise.all([play(390,845,{pairs:true,school:'lantern',own:{Matches:5,Sets:3,Points:11}}),play(844,391,{own:{Matches:1,Sets:1,Points:21},school:'polar',knock:false})])
  assert.deepEqual(errors,[])
  console.log('ok: UAAP season')
}finally{
  await browser.close()
  server.close()
}
