// Live Supabase check. Cuts the real socket, then expects the same match back.
import {chromium} from 'playwright-core'
import {returning} from './returning.js'
import assert from 'node:assert/strict'
import {server} from './static-server.js'
const browser=returning(await chromium.launch({channel:'chrome',args:['--no-proxy-server']}))
const url='http://127.0.0.1:'+server.address().port
const errors=[]
// Without a direct line everything goes through the relay, as it does for two
// networks that refuse to connect.
async function player(straight=false){
  const page=await browser.newPage({viewport:{width:1000,height:700}})
  page.setDefaultTimeout(25000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(straight=>{
    const Real=window.RTCPeerConnection
    window.lines=[]
    if(straight)window.RTCPeerConnection=function(...a){
      if(window.noLines)throw Error('blocked')
      const line=new Real(...a)
      window.lines.push(line)
      return line
    }
    else delete window.RTCPeerConnection
  },straight)
  const sockets=new Set()
  let offline=false
  await page.routeWebSocket(/supabase/,ws=>{
    if(offline){ws.close();return}
    ws.connectToServer()
    sockets.add(ws)
  })
  page.cut=async()=>{
    offline=true
    for(const ws of sockets)await ws.close({code:3001}).catch(()=>{})
    sockets.clear()
  }
  page.restore=()=>{offline=false}
  return page
}
const net=(page,text)=>page.waitForFunction(t=>{
  const el=document.querySelector('#net')
  return t?!el.hidden&&el.textContent.includes(t):el.hidden
},text)
async function lobby(straight){
  const host=await player(straight),guest=await player(straight)
  await host.goto(url)
  await host.click('#multi')
  await host.click('#hostRoom')
  await host.waitForFunction(()=>document.querySelector('#invite').value)
  return {host,guest,link:await host.inputValue('#invite')}
}
async function start({host,guest,link}){
  await guest.goto(link)
  await guest.click('#joinRoom')
  await ready(host,guest)
}
async function ready(host,guest){
  await guest.waitForSelector('#readyUp:enabled')
  await host.waitForSelector('#readyUp:enabled')
  await guest.click('#readyUp')
  await host.click('#readyUp')
  await host.waitForSelector('#service:visible')
}
async function serve(host,guest){
  await host.keyboard.down('i')
  await host.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
  await host.keyboard.up('i')
  await guest.waitForFunction(()=>document.querySelector('#counter').textContent.includes('1  Friend'))
}
async function drops(){
  const r=await lobby(),{host,guest}=r
  await start(r)
  await guest.cut()
  await Promise.all([net(guest,'Reconnecting'),net(host,'Waiting for your friend')])
  await guest.restore()
  await Promise.all([net(host,''),net(guest,'')])
  console.log('Guest dropped and returned')
  await host.keyboard.down('i')
  await host.cut()
  await Promise.all([net(host,'Reconnecting'),net(guest,'Waiting for the host')])
  await host.keyboard.up('i')
  await host.restore()
  await Promise.all([net(host,''),net(guest,'')])
  await serve(host,guest)
  console.log('Host dropped mid-serve, returned and won the point')
}
async function reload(){
  const r=await lobby(),{host,guest}=r
  await start(r)
  await guest.reload()
  await net(host,'Waiting for your friend')
  await guest.click('#joinRoom')
  await net(host,'')
  await serve(host,guest)
  console.log('Guest reloaded into the same seat')
  await guest.click('#pause')
  await guest.click('#friends')
  await host.waitForFunction(()=>document.querySelector('#roomStatus').textContent.includes('left'))
  // The room stays open, so a friend can come back with the same link.
  assert.ok(await host.isVisible('#invite'))
  await guest.goto(r.link)
  await guest.reload()
  await guest.click('#joinRoom')
  await ready(host,guest)
  console.log('Left, and came back to the same room')
}
async function invite(){
  // The host switches to a messaging app and the phone drops the connection.
  const r=await lobby(),{host,guest,link}=r
  await host.cut()
  await guest.goto(link)
  await guest.click('#joinRoom')
  await guest.waitForFunction(()=>document.querySelector('#roomStatus').textContent.includes('Waiting for the host'))
  await host.restore()
  await ready(host,guest)
  console.log('Invite survived the host dropping out of the lobby')
}
// Two friends on a direct line. Losing either route changes nothing on court.
async function straight(){
  const r=await lobby(true),{host,guest}=r
  await start(r)
  const bars=(page,n)=>page.waitForFunction(n=>document.querySelector('#score').dataset.signal===n,n)
  await Promise.all([bars(host,'3'),bars(guest,'3')])
  await Promise.all([host.cut(),guest.cut()])
  await host.waitForTimeout(3500)
  for(const page of [host,guest])assert.ok(await page.isHidden('#net'),'the match goes on without the relay')
  await serve(host,guest)
  console.log('A point was played with the relay gone')
  await Promise.all([host.restore(),guest.restore()])
  await host.waitForTimeout(4500)
  for(const page of [host,guest])await page.evaluate(()=>{window.noLines=true;for(const l of lines)l.close()})
  await host.waitForSelector('#service:visible')
  await host.keyboard.down('i')
  await host.waitForFunction(()=>document.querySelector('#timing').textContent==='Release now')
  await host.keyboard.up('i')
  await guest.waitForFunction(()=>document.querySelector('#counter').textContent.includes('2  Friend'))
  for(const page of [host,guest])assert.ok(await page.isHidden('#net'))
  console.log('The next point was played through the relay')
}
try{
  await Promise.all([drops(),reload(),invite()])
  await straight()
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
