// Bake only the three existing masked game textures, never the source photo.
import {chromium} from 'playwright-core'
import {readFile,writeFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:5173/')
  const source=await readFile('public/team.png','base64')
  const packed=await page.evaluate(async data=>{
    const {kits}=await import('/kits.js')
    const team=new Image()
    team.src='data:image/png;base64,'+data
    await team.decode()
    const c=document.createElement('canvas')
    c.width=3*128;c.height=144
    const ctx=c.getContext('2d')
    kits.forEach(({rect:[x,y,w,h],mask},i)=>{
      ctx.save()
      ctx.translate(128*i-x,-y)
      ctx.clip(mask)
      ctx.drawImage(team,x,y,w,h,x,y,w,h)
      ctx.restore()
    })
    return c.toDataURL().split(',')[1]
  },source)
  await writeFile('public/faces.png',Buffer.from(packed,'base64'))
}finally{await browser.close()}
