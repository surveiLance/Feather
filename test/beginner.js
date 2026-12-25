import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome'}))
try{
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors=[]
  phone.on('pageerror',e=>errors.push(e.message))
  phone.setDefaultTimeout(8000)
  await phone.addInitScript(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false}))
  await phone.goto('http://127.0.0.1:'+server.address().port)
  const tap=s=>phone.tap(s)
  await tap('#welcomeStyle button:first-child')
  await tap('#skipWelcome')
  await phone.waitForSelector('body.sideways')
  await tap('#full')
  await phone.waitForSelector('#wide:visible')
  await tap('#wide')
  await phone.screenshot({path:'/private/tmp/rotated.jpg'})
  assert.ok(await phone.evaluate(()=>document.body.classList.contains('sideways')))
  await tap('#menu')
  await tap('#beginLesson')
  await tap('#lessonSkip')
  await tap('#lessonSkip')
  assert.equal(await phone.isVisible('[data-shot=k]'),false)
  // One thumb holds the shot while the other picks a side.
  const cdp=await phone.context().newCDPSession(phone)
  const center=async s=>{const b=await phone.locator(s).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}}
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const hold=async(key,aim)=>{
    const thumb={...await center('[data-shot='+key+']'),id:2}
    await touch('touchStart',[thumb])
    if(aim){
      const other={...aim,id:1}
      await touch('touchStart',[thumb,other])
      await touch('touchEnd',[other])
    }
    await phone.waitForSelector('#lesson:not([data-state=practice])')
    await touch('touchEnd',[thumb])
  }
  const pad=await phone.locator('#stick').boundingBox()
  await hold('i',{x:pad.x+pad.width/2,y:pad.y+pad.height*.85})
  await phone.screenshot({path:'/private/tmp/rotated-clear.jpg'})
  assert.equal(await phone.getAttribute('#lesson','data-state'),'passed')
  await tap('#lessonNext')
  await tap('#lessonSkip')
  await tap('#lanes button:last-child')
  await tap('#lanes button:nth-child(2)')
  await tap('#lanes button:first-child')
  await phone.waitForSelector('#lanes button:first-child[aria-pressed=true]')
  await phone.screenshot({path:'/private/tmp/beginner-aim.jpg'})
  await hold('j')
  await phone.waitForSelector('#lesson[data-state=passed]')
  await tap('#lessonNext')
  await hold('j')
  await phone.waitForSelector('#lesson[data-state=passed]')
  await tap('#lessonExit')
  await tap('#full')
  await tap('#menu')
  await tap('#homeSettings')
  await tap('#controlsTab')
  assert.equal(await phone.getAttribute('#setupStyle button:first-child','aria-pressed'),'true')
  await tap('#setupStyle button:last-child')
  await tap('#save')
  await phone.reload()
  await phone.click('#skipWelcome')
  await phone.waitForSelector('#hit[data-ready=true]')
  assert.ok(await phone.isVisible('[data-shot=k]'))
  assert.equal(await phone.evaluate(()=>JSON.parse(localStorage.getItem('feather.prefs')).beginner),false)
  assert.deepEqual(errors,[])
  console.log('Portrait landscape fallback, beginner joystick tap aim, switch to advanced and reload passed')
}finally{await browser.close();server.close()}
