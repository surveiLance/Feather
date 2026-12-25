import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {server} from './static-server.js'
// Two friends online vote on a replay, watch it together, and play on.
// Every rally counts as a long one here, so the first point starts a vote.
const bundle=await build({entryPoints:['online.js'],bundle:true,write:false,format:'esm',plugins:[{name:'short',setup(b){
  b.onLoad({filter:/public\/replay\.js$/},async a=>({contents:(await readFile(a.path,'utf8')).replace('longRally=16','longRally=2')}))
}}]})
const browser=await chromium.launch({channel:'chrome',args:['--no-proxy-server']})
try{
  const url='http://127.0.0.1:'+server.address().port,errors=[]
  const open=async options=>{
    const page=await browser.newPage(options)
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/remote.js',r=>r.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}))
    await page.addInitScript(()=>localStorage.setItem('feather.tutorial','done'))
    return page
  }
  const host=await open({viewport:{width:1280,height:760}}),guest=await open({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
  await host.goto(url)
  await host.waitForFunction(()=>document.querySelector('#multi'))
  await host.click('#multi')
  await host.click('#hostRoom')
  await host.waitForSelector('#invite')
  await guest.goto(await host.inputValue('#invite'))
  await guest.click('#joinRoom')
  await guest.waitForSelector('#readyUp')
  await host.click('#readyUp')
  await guest.click('#readyUp')
  const service=page=>page.waitForSelector('#service:visible').then(()=>page)
  const server1=await Promise.any([service(host),service(guest)])
  await server1.keyboard.down('i')
  await server1.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
  await server1.keyboard.up('i')
  await Promise.all([host,guest].map(p=>p.waitForSelector('#poll:visible')))
  await Promise.all([host,guest].map((p,i)=>p.screenshot({path:'/private/tmp/poll-'+i+'.png'})))
  await host.keyboard.press('y')
  await host.waitForFunction(()=>document.querySelector('#poll span').textContent.includes('1 of 2 voted'))
  await guest.waitForFunction(()=>document.querySelector('#poll span').textContent.includes('1 of 2 want'))
  await guest.tap('#poll [value=yes]')
  await Promise.all([host,guest].map(p=>p.waitForSelector('#replay:visible')))
  assert.equal(await host.isVisible('#poll'),false)
  await guest.waitForTimeout(500)
  await guest.screenshot({path:'/private/tmp/poll-replay.png'})
  // Skipping only ends it for that player. The serve waits for both.
  await guest.tap('#skipReplay')
  assert.equal(await guest.isVisible('#replay'),false)
  await host.waitForSelector('#replay',{state:'hidden'})
  await Promise.any([service(host),service(guest)])
  assert.deepEqual(errors,[])
  console.log('Vote on two screens, shared replay, own skip and next serve passed')
}finally{await browser.close();server.close()}
