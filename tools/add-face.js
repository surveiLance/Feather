// Cut one head out of a photo and add it to the packed game texture.
// node tools/add-face.js photo.png slot
// Only the cut-out is saved. Keep the photo itself out of the repository.
import {chromium} from 'playwright-core'
import {readFile,writeFile} from 'node:fs/promises'
const [photo,slot]=process.argv.slice(2)
// Outline in fractions of the photo, clockwise from the left temple, then the
// tilt that brings the eyes level.
const outline=[[.158,.36],[.166,.29],[.182,.215],[.222,.14],[.31,.079],[.45,.047],[.585,.044],[.70,.072],[.79,.127],[.85,.21],[.893,.292],[.936,.338],[.945,.372],[.925,.41],[.915,.455],[.895,.505],[.873,.57],[.825,.637],[.755,.69],[.665,.724],[.57,.735],[.475,.714],[.38,.672],[.30,.618],[.252,.56],[.228,.49],[.196,.442],[.172,.405]]
const tilt=13.5*Math.PI/180
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  const {packed,size}=await page.evaluate(async ({photo,atlas,slot,outline,tilt})=>{
    const load=async data=>{const i=new Image();i.src='data:image/png;base64,'+data;await i.decode();return i}
    const source=await load(photo),old=await load(atlas)
    const W=source.width,H=source.height,cos=Math.cos(tilt),sin=Math.sin(tilt)
    const points=outline.map(([x,y])=>[x*W,y*H])
    const turned=points.map(([x,y])=>[x*cos-y*sin,x*sin+y*cos])
    const xs=turned.map(p=>p[0]),ys=turned.map(p=>p[1]),x0=Math.min(...xs)-2,y0=Math.min(...ys)-2
    const w=Math.max(...xs)-x0+2,h=Math.max(...ys)-y0+2,k=Math.min(124/w,140/h)
    // Work at the photo's size with a soft edge, then shrink.
    const head=document.createElement('canvas');head.width=Math.ceil(w);head.height=Math.ceil(h)
    const c=head.getContext('2d');c.translate(-x0,-y0);c.rotate(tilt)
    c.filter='blur(1.4px)'
    c.beginPath()
    points.forEach((p,i)=>{const n=points[(i+1)%points.length],m=[(p[0]+n[0])/2,(p[1]+n[1])/2];i?c.quadraticCurveTo(...p,...m):c.moveTo(...m)})
    const last=points[0],next=points[1];c.quadraticCurveTo(...last,(last[0]+next[0])/2,(last[1]+next[1])/2)
    c.fill();c.filter='none'
    c.globalCompositeOperation='source-in';c.drawImage(source,0,0)
    const out=document.createElement('canvas');out.width=Math.max(old.width,(slot+1)*128);out.height=144
    const d=out.getContext('2d');d.imageSmoothingQuality='high';d.drawImage(old,0,0);d.clearRect(slot*128,0,128,144)
    d.drawImage(head,slot*128,0,w*k,h*k)
    return {packed:out.toDataURL().split(',')[1],size:[Math.round(w*k),Math.round(h*k)]}
  },{photo:await readFile(photo,'base64'),atlas:await readFile('public/faces.png','base64'),slot:Number(slot),outline,tilt})
  await writeFile('public/faces.png',Buffer.from(packed,'base64'))
  console.log('Head size for kits.js rect:',size.join(' x '))
}finally{await browser.close()}
