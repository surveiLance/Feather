import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome'}))
try{
  const phone=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},deviceScaleFactor:1})
  const errors=[]
  phone.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  phone.on('response',res=>{if(res.status()>=400)errors.push(res.url())})
  phone.setDefaultTimeout(10000)
  const cdp=await phone.context().newCDPSession(phone)
  const fingers=new Map()
  async function send(type){
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[...fingers.values()]})
  }
  async function down(id,selector,dx=0,dy=0){
    const box=await phone.locator(selector).boundingBox()
    assert.ok(box,selector)
    fingers.set(id,{id,x:box.x+box.width/2+dx,y:box.y+box.height/2+dy})
    await send('touchStart')
  }
  async function up(id){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[fingers.get(id)]})
    fingers.delete(id)
  }
  const snap=name=>phone.screenshot({path:'/private/tmp/mobile-'+name+'.jpg'})
  const tap=s=>phone.tap(s)
  const shot=k=>'#shots [data-shot='+k+']'
  const state=s=>phone.waitForSelector('#lesson[data-state="'+s+'"]')
  async function next(n){
    await state('passed')
    console.log('Touch lesson',n,'passed')
    await tap('#lessonNext')
  }
  await phone.goto('http://127.0.0.1:'+server.address().port)
  await phone.waitForSelector('#welcome:visible')
  await snap('welcome')
  await tap('#beginLesson')
  // The sample rally shows the phone's own controls, and a thumb on them.
  await phone.waitForSelector('#sample .padShots .down')
  await snap('sample')
  // Being shown, the real stick moves. Taking it starts your turn. It only moves for
  // half a second, so remember that it did.
  await phone.evaluate(()=>{
    const stick=document.getElementById('stick')
    new MutationObserver(()=>{if(stick.classList.contains('ghost'))window.shown=true}).observe(stick,{attributes:true,attributeFilter:['class']})
  })
  await tap('#firstYes')
  await phone.waitForFunction(()=>window.shown)
  await snap('move')
  await down(1,'#stick',40)
  await state('passed')
  await up(1)
  await next(1)
  // A quick tap only pauses the shuttle.
  await tap(shot('i'))
  await phone.waitForFunction(()=>document.querySelector('#hint').textContent==='Keep holding Clear')
  await down(2,shot('i'))
  await state('passed')
  await up(2)
  await next(2)
  await down(2,shot('i'))
  await phone.waitForTimeout(300)
  assert.equal(await phone.getAttribute('#lesson','data-state'),'practice')
  await down(1,'#stick',42)
  await phone.waitForTimeout(400)
  await snap('aim')
  await state('passed')
  await up(1)
  await up(2)
  await next(3)
  await down(1,'#stick',0,-38)
  await phone.waitForTimeout(240)
  await down(2,shot('j'))
  await state('passed')
  await up(2)
  await up(1)
  await next(4)
  async function jump(keep){
    await down(2,shot('l'))
    fingers.get(2).y-=47
    await send('touchMove')
    if(keep)await state('passed')
    await up(2)
  }
  await jump(true)
  assert.equal(await phone.textContent('#energyText'),'72%')
  await next(5)
  await down(2,shot('j'))
  await phone.waitForFunction(()=>document.querySelector('#hint').textContent==='Let go now!')
  await snap('serve')
  await up(2)
  await state('passed')
  assert.match(await phone.textContent('#lessonText'),/Backhand shows up/)
  await next(6)
  await phone.reload()
  await phone.waitForSelector('#welcome[open]')
  await phone.evaluate(()=>document.querySelector('#welcome').close())
  await phone.waitForSelector('#hit[data-ready=true]')
  await snap('court')
  assert.ok((await phone.locator(shot('j')).boundingBox()).width>75)
  await down(1,'#stick',-46)
  await down(2,shot('i'))
  await up(1)
  await phone.waitForSelector('#stick:not(.active)')
  assert.equal(await phone.locator('#thumb').evaluate(el=>el.style.transform),'')
  await up(2)
  // Anywhere on the left works, even far from the ring, and the ring follows.
  const spot=(id,x,y)=>{fingers.set(id,{id,x,y});return send('touchStart')}
  await spot(1,60,130)
  await phone.waitForSelector('#stick.active')
  fingers.get(1).x+=50
  await send('touchMove')
  await phone.waitForFunction(()=>document.querySelector('#thumb').style.transform.includes('px'))
  // A second thumb on a shot must not make the first let go.
  await down(2,shot('i'))
  await up(2)
  assert.equal(await phone.locator('#stick.active').count(),1)
  // Pausing drops the stick. It picks up again without lifting the thumb.
  await phone.evaluate(()=>document.querySelector('#pause').click())
  await phone.waitForSelector('#stick:not(.active)')
  await phone.evaluate(()=>document.querySelector('#pause').click())
  fingers.get(1).x+=4
  await send('touchMove')
  await phone.waitForSelector('#stick.active')
  await up(1)
  await phone.waitForSelector('#stick:not(.active)')
  await spot(1,520,250)
  assert.equal(await phone.locator('#stick.active').count(),0,'the right side is not the stick')
  await up(1)
  // Backhand is no button. It shows up while a shot is held, when the shuttle is
  // one for it, and dragging there turns you.
  const bubble=on=>phone.waitForSelector('#backhand',{state:on?'visible':'hidden'})
  await bubble(false)
  await phone.evaluate(async()=>{
    const {Practice}=await import('/practice.js'),{plan}=await import('/physics.js'),step=Practice.prototype.step
    // A deep one, on the backhand side or the other.
    window.feed=x=>{window.next=x}
    Practice.prototype.step=function(input){
      if(window.next!==undefined){
        window.fed=this;this.fault='';this.rally=true;this.hits=3;this.phase='incoming';this.shot=null;this.bot.stroke=0
        this.path=plan({rise:10},window.next,6.1,1,{x:0,y:1.6,z:-3});this.p=this.path[0];this.tick=0
        Object.assign(this.player,{x:.3,z:3.8,vx:0,vz:0,receiving:false,serviceSide:0,swing:0});this.findGuide()
        window.next=undefined
      }
      return step.call(this,input)
    }
  })
  const feed=x=>phone.evaluate(x=>{feed(x);return new Promise(done=>{const wait=()=>window.next===undefined?done():setTimeout(wait,8);wait()})},x)
  await feed(1.6)
  await down(2,shot('i'))
  await phone.waitForTimeout(150)
  await bubble(false)
  await up(2)
  await phone.waitForFunction(()=>fed.phase!=='incoming')
  for(const [key,name] of [['i','Clear'],['j','Drop'],['l','Smash']]){
    await feed(-1.6)
    await bubble(false)
    await down(2,shot(key))
    await bubble(true)
    const from={...fingers.get(2)},box=await phone.locator('#backhand').boundingBox()
    for(const f of [.35,.7,1]){
      Object.assign(fingers.get(2),{x:from.x+(box.x+box.width/2-from.x)*f,y:from.y+(box.y+box.height/2-from.y)*f})
      await send('touchMove')
    }
    await phone.waitForSelector('#backhand.on')
    if(key==='i')await snap('backhand')
    await phone.waitForFunction(()=>fed.phase!=='incoming')
    assert.deepEqual(await phone.evaluate(()=>[fed.stroke,fed.lastShot]),['Backhand',name])
    await up(2)
    await bubble(false)
  }
  // Held without dragging, it stays the normal shot.
  await feed(-1.6)
  await down(2,shot('i'))
  await bubble(true)
  await phone.waitForFunction(()=>fed.phase!=='incoming')
  assert.notEqual(await phone.evaluate(()=>fed.stroke),'Backhand')
  await up(2)
  await down(1,'#stick',-46)
  fingers.clear()
  await send('touchCancel')
  await phone.waitForSelector('#stick:not(.active)')
  await phone.setViewportSize({width:390,height:844})
  await phone.waitForTimeout(300)
  await snap('portrait')
  await phone.waitForSelector('body.sideways')
  await phone.setViewportSize({width:844,height:390})
  await phone.waitForSelector('body:not(.sideways)')
  await down(1,'#stick',15)
  await down(2,shot('i'))
  fingers.get(1).x-=44
  fingers.get(2).x+=45
  await send('touchMove')
  await up(2)
  await up(1)
  await phone.waitForTimeout(200)
  assert.deepEqual(await phone.evaluate(()=>[visualViewport.scale,arena.clientWidth,arena.clientHeight]),[1,844,390])
  await phone.setViewportSize({width:390,height:844})
  await phone.waitForSelector('body.sideways')
  await tap('#pause')
  await tap('#setup')
  await tap('#touchAssist')
  await phone.locator('#touch-size').fill('110')
  await snap('controls')
  await tap('#save')
  await phone.reload()
  await phone.waitForSelector('#welcome[open]')
  await phone.evaluate(()=>document.querySelector('#welcome').close())
  await phone.waitForSelector('#hit[data-ready=true]')
  assert.equal(await phone.evaluate(()=>getComputedStyle(document.body).getPropertyValue('--pad-size')),'1.1')
  await phone.setViewportSize({width:844,height:390})
  await phone.waitForSelector('body:not(.sideways)')
  await jump()
  await phone.waitForFunction(()=>document.querySelector('#stroke').textContent.includes('Smash'))
  assert.ok(Number.parseInt(await phone.textContent('#energyText'))<80)
  assert.deepEqual(errors,[])
  console.log('Touch-only tutorial, simultaneous controls, serves, jump smash, portrait and saved settings passed')
}finally{await browser.close();server.close()}
