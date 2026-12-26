import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome',args:['--no-proxy-server']}))
const errors=[]
async function seat(url){
  const page=await browser.newPage({viewport:{width:1280,height:760}})
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.setDefaultTimeout(16000)
  await page.goto(url)
  return page
}
try{
  const url=process.env.FEATHER_URL||'http://127.0.0.1:'+server.address().port
  const host=await seat(url)
  for(const id of ['homeSettings','setupStyle button:first-child','save','multi'])await host.click('#'+id)
  await host.click('#hostRoom')
  await host.waitForSelector('#invite')
  const link=await host.inputValue('#invite')
  const guests=[]
  for(let i=0;i<(process.env.FOUR?3:1);i++){
    const friend=await seat(link)
    await friend.click('#joinRoom')
    await friend.waitForSelector('#teams .yourSeat')
    guests.push(friend)
  }
  const friend=guests[0]
  if(!process.env.FOUR){
    await host.click('[data-slot="1"] [data-choice=partner]')
    await host.click('[data-slot="1"] [data-choice=Normal]')
    await host.selectOption('[data-slot="1"] select','Easy')
    await friend.waitForSelector('text=Bot · Easy')
    assert.match(await friend.innerText('#courtFormat'),/2 v 1/)
    if(!process.env.THREE){
      await host.click('[data-slot="3"] [data-choice=Normal]')
      await host.selectOption('[data-slot="3"] select','Hard')
      await friend.waitForSelector('text=Bot · Hard')
      assert.match(await friend.innerText('#courtFormat'),/2 v 2/)
    }
    await host.locator('#teams').screenshot({path:'/private/tmp/feather-seats.png'})
  }
  await host.click('#readyUp')
  for(const p of guests)await p.click('#readyUp')
  await host.waitForSelector('#service:visible')
  console.log('Ready',guests.length)
  const serve=async()=>{
    await host.keyboard.down('i')
    await host.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
    await host.keyboard.up('i')
    await host.waitForSelector('#service',{state:'hidden'})
  }
  await serve()
  if(process.env.FOUR){
    await friend.waitForSelector('#lanes:visible')
    await friend.keyboard.press('i')
  }
  // An attacking bot can miss the return. The host then serves again.
  for(let tries=0;;tries++){
    const seen=await host.waitForFunction(()=>['lanes','service'].find(id=>document.getElementById(id).checkVisibility())).then(h=>h.jsonValue())
    if(seen==='lanes')break
    assert.ok(tries<4,'the bots never returned a serve')
    console.log('Serving again')
    await serve()
  }
  await host.screenshot({path:'/private/tmp/feather-doubles.jpg'})
  await host.keyboard.press('j')
  // The others may keep a long rally going first.
  await host.waitForFunction(()=>document.querySelector('#counter').textContent.includes('1'),null,{timeout:60000})
  console.log('Scored',await host.innerText('#counter'))
  for(const p of guests)await p.waitForFunction(()=>document.querySelector('#counter').textContent.includes('1'))
  if(!process.env.FOUR)assert.equal(await friend.innerText('#counter'),await host.innerText('#counter'))
  await friend.click('#pause')
  await friend.click('#friends')
  await host.waitForFunction(()=>document.querySelector('#roomStatus').textContent.includes('left'))
  assert.deepEqual(errors,[])
  console.log('Team seats, match, return, scoring and disconnect passed')
}finally{await browser.close();server.close()}
