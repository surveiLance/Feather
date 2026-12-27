import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'
// The replay offer must stay clear of the reactions and controls on phones.
const browser=await chromium.launch({channel:'chrome'}),problems=[]
async function look(name,width,height,upright){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  await page.addInitScript(()=>localStorage.setItem('feather.seen','1'))
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>problems.push(e.message))
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.waitForSelector('#welcome[open]')
  await page.click('#gamePick [value=match]')
  await page.click('#playSolo')
  if(upright)await page.tap('#full')
  // Let the serve clock run out on a rally that did happen.
  await page.evaluate(async()=>{
    const {Practice}=await import('/practice.js'),step=Practice.prototype.step
    Practice.prototype.step=function(input){
      if(this.phase==='serve'&&this.match&&!this.serviceKey){this.press('i');this.charge=.7;this.release('i')}
      step.call(this,input)
    }
  })
  await page.waitForSelector('#poll:visible')
  await page.waitForSelector('#cheers:visible')
  await page.screenshot({path:'/private/tmp/clash-'+name+'.png'})
  const hits=await page.evaluate(()=>{
    const box=s=>[...document.querySelectorAll(s)].map(e=>[s,e.getBoundingClientRect()]).filter(([,r])=>r.width)
    const out=[],shown=e=>getComputedStyle(e).visibility!=='hidden'
    for(const mine of ['#poll','#cheers','#call']){
      const [,a]=box(mine)[0]
      for(const [s,b] of ['#poll','#cheers','#stick','#shots button','#lanes button','nav button','#score','#call','#hint','#energyBox','#rotateTip'].flatMap(s=>shown(document.querySelector(s)||document.body)?box(s):[]))
        if(s!==mine&&a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)out.push(mine+' over '+s)
      for(const el of document.querySelectorAll(mine+' button:not([hidden])')){
        const b=el.getBoundingClientRect(),top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
        if(!top?.closest(mine))out.push(mine+' covered by '+top?.id)
      }
    }
    return out
  })
  if(hits.length)problems.push(name+': '+hits)
  // Each tap does its own job and nothing else.
  await page.tap('#emote')
  await page.waitForSelector('#wheel:visible')
  assert.equal(await page.isVisible('#replay'),false,name)
  // The whole wheel is on screen, around the thumb where there is room.
  await page.waitForTimeout(200)
  await page.screenshot({path:'/private/tmp/wheel-'+name+'.png'})
  const cut=await page.evaluate(()=>{const r=document.querySelector('#wheel .emoteWheel').getBoundingClientRect();return [r.left,r.top,innerWidth-r.right,innerHeight-r.bottom]})
  assert.ok(cut.every(v=>v>=0),name+' wheel '+cut)
  const [x,y]=await page.evaluate(()=>{const r=document.querySelector('#wheel .emoteWheel button:nth-of-type(4)').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})
  await page.touchscreen.tap(x,y)
  assert.equal(await page.isVisible('#wheel'),false,name)
  await page.tap('#poll [value=yes]')
  await page.waitForSelector('#replay:visible')
  await page.close()
}
try{
  await Promise.all([look('land',844,390),look('small',667,375),look('tall',390,844),look('tiny',360,640)])
  await Promise.all([look('upright',390,844,true),look('tinyupright',360,640,true)])
  assert.deepEqual(problems,[])
  console.log('Replay offer clear of reactions and controls on six phone layouts passed')
}finally{await browser.close();server.close()}
