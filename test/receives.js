import {chromium} from 'playwright-core'
import {returning} from './returning.js'
const browser=returning(await chromium.launch({channel:'chrome'}))
try{
  const page=await browser.newPage({viewport:{width:1200,height:735}})
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#hit[data-ready=true]')
  await page.waitForSelector('#welcome[open]')
  await page.evaluate(()=>document.querySelector('#welcome').close())
  await page.evaluate(async()=>{
    const {Practice}=await import('/practice.js')
    const {player}=await import('/player.js')
    const el=document.createElement('canvas')
    el.width=1200;el.height=735
    document.body.replaceChildren(el)
    const c=el.getContext('2d')
    c.fillStyle='#15846e';c.fillRect(0,0,1200,735)
    let i=0
    function sample(g){
      const a=g.player
      player(c,(x,y,z)=>[i%6*200+100+(x-a.x)*82,225+Math.floor(i/6)*245-y*82+(z-a.z)*26],a,g.clock)
      i++
    }
    for(const k of ['j','i','l']){
      const g=new Practice(true)
      if(k==='l'){g.press('l');g.press(' ')}
      else{
        g.press('i')
        while(g.count<2)g.step(new Set())
        for(let n=0;n<16;n++)g.step(new Set())
        g.press(k)
      }
      while(g.phase==='incoming'){
        if(g.tick===(k==='l'?93:22)||g.tick===(k==='l'?103:37))sample(g)
        g.step(new Set())
      }
      sample(g)
      for(let t=1;t<=43;t++){
        g.step(new Set())
        if([9,19,43].includes(t))sample(g)
      }
    }
  })
  await page.screenshot({path:'/private/tmp/receives.jpg'})
}finally{await browser.close()}
