import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {returning} from './returning.js'
import {server} from './static-server.js'
// Two browsers with separate storage set up a match and see each other's picks.
const browser=returning(await chromium.launch({channel:'chrome'}))
const errors=[]
async function seat(url){
  const page=await browser.newPage({viewport:{width:1280,height:760}})
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(16000)
  await page.goto(url)
  return page
}
try{
  const host=await seat('http://127.0.0.1:'+server.address().port)
  await host.click('#multi')
  await host.fill('#connect .nameBox input',' Lance  C ')
  await host.click('#hostRoom')
  await host.waitForSelector('#waiting:not([hidden])')
  const friend=await seat(await host.inputValue('#invite'))
  await friend.fill('#connect .nameBox input','<b>Mia</b>')
  await friend.click('#joinRoom')
  await friend.waitForSelector('#teams .yourSeat')
  await friend.click('#lobbyTabs [value=look]')
  assert.match(await friend.innerText('#teams'),/Lance C \(host\)/)
  await friend.fill('#lobbyLook .nameBox input','Mia')
  await friend.press('#lobbyLook .nameBox input','Enter')
  await host.waitForFunction(()=>/Mia(?!<)/.test(document.querySelector('#teams').innerText))
  await friend.click('#lobbySkins button:nth-child(4)')
  await friend.click('#lobbyRackets button:nth-child(3)')
  await friend.click('#lobbyTabs [value=match]')
  assert.equal(await friend.locator('.matchRow:nth-of-type(3) button:disabled').count(),1,'guest cannot change stamina')
  assert.equal(await friend.locator('#lobbyCourts button:disabled').count(),3,'guest cannot change the court')
  await host.click('#lobbyTabs [value=match]')
  await host.click('.matchRow:nth-of-type(3) button:last-child')
  await host.locator('.matchRow:nth-of-type(5)').getByText('11',{exact:true}).click()
  await host.click('#lobbyCourts [value=qcsc]')
  await friend.waitForSelector('#lobbyCourts [value=qcsc][aria-pressed=true]')
  await friend.waitForFunction(()=>/Stamina off · First to 11/.test(document.querySelector('#roomStamina').textContent))
  assert.ok(await friend.locator('#lobbyMatch').isVisible(),'an update keeps the open tab')
  await host.screenshot({path:'/private/tmp/feather-lobby.png'})
  assert.match(await friend.textContent('#lobbyMatch'),/QCSC Badminton Courts/)
  await friend.click('#lobbyTabs [value=look]')
  await friend.screenshot({path:'/private/tmp/feather-lobby-look.png'})
  await host.click('#readyUp')
  await friend.click('#readyUp')
  await host.waitForFunction(()=>document.querySelector('#call')?.textContent.includes('First to 11')||document.body.innerText.includes('First to 11'))
  await host.waitForSelector('#service:visible')
  assert.equal(await host.locator('#energyBox').isVisible(),false,'stamina is off for the match')
  await host.waitForTimeout(400)
  await host.screenshot({path:'/private/tmp/feather-lobby-match.png'})
  assert.match(await host.innerText('#score'),/Mia/)
  assert.match(await friend.innerText('#score'),/Lance C/)
  await friend.screenshot({path:'/private/tmp/feather-names.png'})
  assert.deepEqual(errors,[])
  console.log('Match settings, characters and rackets passed')
}finally{await browser.close();server.close()}
