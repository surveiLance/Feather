// Plays one online match to 11, then checks the results screen: a rematch,
// going back to the room to change teams, and leaving after the match.
import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome',args:['--no-proxy-server']}))
const errors=[]
async function player(url){
  const page=await browser.newPage({viewport:{width:1000,height:700}})
  page.setDefaultTimeout(16000)
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  await page.goto(url)
  return page
}
// The guest stands still, so every good serve wins the host a point.
async function win(host){
  for(let i=0;i<14;i++){
    await host.waitForSelector('#service:visible, #finishPick:visible')
    if(await host.isVisible('#finishPick'))return
    await host.keyboard.down('i')
    await host.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
    await host.keyboard.up('i')
    await host.waitForSelector('#service',{state:'hidden'})
  }
  throw Error('Nobody won')
}
try{
  const url='http://127.0.0.1:'+server.address().port
  const host=await player(url)
  await host.click('#multi')
  await host.fill('#connect .nameBox input','Ana')
  await host.click('#hostRoom')
  await host.waitForSelector('#readyUp:visible')
  const guest=await player(await host.inputValue('#invite'))
  await guest.fill('#connect .nameBox input','Ben')
  await guest.click('#joinRoom')
  await guest.waitForSelector('#readyUp:enabled')
  await host.click('#lobbyTabs [value=match]')
  await host.locator('#lobbyMatch').getByText('11',{exact:true}).click()
  await guest.waitForFunction(()=>document.querySelector('#roomStamina').textContent.includes('First to 11'))
  const ready=async()=>{
    for(const p of [host,guest]){await p.waitForSelector('#readyUp:enabled');await p.click('#readyUp')}
  }
  await ready()
  await host.waitForFunction(()=>/You serve first/.test(document.querySelector('#call').textContent))
  assert.match(await host.textContent('#call'),/You serve first/)
  await guest.waitForFunction(()=>/Ana serves first/.test(document.querySelector('#call').textContent))
  await host.screenshot({path:'/private/tmp/feather-toss.png'})
  await win(host)
  // The winner chooses, and both screens show the same finish.
  await host.waitForSelector('#finishPick:visible')
  await host.keyboard.press('3')
  await host.waitForSelector('#finishPick.chosen')
  assert.equal(await guest.isVisible('#finishPick'),false,'only winners choose')
  for(const p of [host,guest]){
    if(await p.isVisible('#replay'))await p.click('#skipReplay')
    await p.waitForSelector('#winners:visible')
  }
  assert.equal(await host.textContent('#winners b'),'You win!')
  assert.equal(await guest.textContent('#winners b'),'Ana wins')
  await host.waitForTimeout(2400)
  await Promise.all([host.screenshot({path:'/private/tmp/finish-host.png'}),guest.screenshot({path:'/private/tmp/finish-guest.png'})])
  for(const p of [host,guest]){await p.click('#skipFinale');await p.waitForSelector('#results:visible')}
  assert.equal(await host.textContent('#resultTitle'),'You win!')
  assert.equal(await guest.textContent('#resultTitle'),'Ana wins')
  assert.match(await guest.innerText('#resultScore'),/You\s+0\s+Ana\s+11/)
  // One asks, the other sees it, and both agreeing starts again.
  await guest.click('#again')
  await host.waitForFunction(()=>document.querySelector('#resultNote').textContent==='Ben wants a rematch. 1 of 2 ready')
  await guest.screenshot({path:'/private/tmp/feather-results.png'})
  // The host would rather change teams. Both land back in the same room.
  await host.getByRole('button',{name:'Switch teams'}).click()
  for(const p of [host,guest]){
    await p.waitForSelector('#teams .yourSeat')
    assert.equal(await p.isVisible('#results'),false)
  }
  await host.click('[data-slot="1"] [data-choice=partner]')
  await host.click('[data-slot="1"] [data-choice=Normal]')
  await guest.click('#lobbyTabs [value=look]')
  await guest.click('#lobbySkins button:nth-child(6)')
  await ready()
  await host.waitForSelector('#service:visible')
  assert.match(await host.innerText('#counter'),/0/)
  assert.deepEqual(errors,[])
  console.log('Results, rematch request, and back to the room with new teams passed')
}finally{await browser.close();server.close()}
