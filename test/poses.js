import {chromium} from 'playwright-core'
import {returning} from './returning.js'
const browser=returning(await chromium.launch({channel:'chrome'}))
try{
  const page=await browser.newPage({viewport:{width:1200,height:1470}})
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#hit[data-ready=true]')
  await page.waitForSelector('#welcome[open]')
  await page.evaluate(()=>document.querySelector('#welcome').close())
  await page.evaluate(async()=>{
    const {Practice}=await import('/practice.js')
    const {player}=await import('/player.js')
    const el=document.createElement('canvas')
    el.width=1200;el.height=1470
    document.body.replaceChildren(el)
    const c=el.getContext('2d')
    c.fillStyle='#15846e';c.fillRect(0,0,1200,1470)
    let i=0
    function sample(g){
      const a=g.player
      player(c,(x,y,z)=>[i%6*200+100+(x-a.x)*82,225+Math.floor(i/6)*245-y*82+(z-a.z)*26],a,g.clock)
      i++
    }
    for(const [key,x,z] of [['j',0],['j',1.45],['k',1.45],['l',0],['i',0],['i',0,2.4]]){
      const g=new Practice()
      g.player.x=x
      if(z)g.player.z=z
      g.press(key)
      while(g.tick<80&&g.phase==='incoming')g.step(new Set())
      sample(g)
      while(g.phase==='incoming')g.step(new Set())
      sample(g)
      for(let t=1;t<=55;t++){
        g.step(new Set())
        if([7,16,27,55].includes(t))sample(g)
      }
    }
  })
  await page.screenshot({path:'/private/tmp/strokes.jpg'})
}finally{await browser.close()}
