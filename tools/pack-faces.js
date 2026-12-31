// Bake only the masked heads from the team photo, never the photo itself.
// Heads added later with tools/add-face.js are kept as they are.
// Run node tools/lock.js afterwards: the game only gets the locked file.
import {chromium} from 'playwright-core'
import {readFile,writeFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  // Open, but without the photos that are about to be replaced.
  await page.route('**/friends.bin',r=>r.abort())
  await page.addInitScript(()=>localStorage.setItem('feather.key','dGVzdA=='))
  await page.goto('http://127.0.0.1:5173/')
  const source=await readFile('public/team.png','base64')
  const packed=await page.evaluate(async ({data,atlas})=>{
    const {kits}=await import('/kits.js'),{friendCount}=await import('/modes.js')
    const team=new Image()
    team.src='data:image/png;base64,'+data
    await team.decode()
    const c=document.createElement('canvas')
    const old=new Image()
    old.src='data:image/png;base64,'+atlas
    await old.decode()
    c.width=friendCount*128;c.height=144
    const ctx=c.getContext('2d')
    kits.slice(0,friendCount).forEach(({rect:[x,y,w,h],mask},i)=>{
      if(!mask){ctx.drawImage(old,128*i,0,128,144,128*i,0,128,144);return}
      ctx.save()
      ctx.translate(128*i-x,-y)
      ctx.clip(mask)
      ctx.drawImage(team,x,y,w,h,x,y,w,h)
      ctx.restore()
    })
    return c.toDataURL().split(',')[1]
  },{data:source,atlas:await readFile('public/faces.png','base64')})
  await writeFile('public/faces.png',Buffer.from(packed,'base64'))
}finally{await browser.close()}
