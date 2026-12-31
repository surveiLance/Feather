// Cut one head out of a photo and add it to the packed game texture.
// node tools/add-face.js photo.png slot
// Only the cut-out is saved. Keep the photo itself out of the repository, and
// run node tools/lock.js afterwards: the game only gets the locked file.
import {chromium} from 'playwright-core'
import {readFile,writeFile} from 'node:fs/promises'
const [photo,slot]=process.argv.slice(2)
// Outline in fractions of the photo, clockwise from the left temple, then the
// tilt that brings the eyes level.
const cuts={
  3:{tilt:13.5,outline:[[.158,.36],[.166,.29],[.182,.215],[.222,.14],[.31,.079],[.45,.047],[.585,.044],[.70,.072],[.79,.127],[.85,.21],[.893,.292],[.936,.338],[.945,.372],[.925,.41],[.915,.455],[.895,.505],[.873,.57],[.825,.637],[.755,.69],[.665,.724],[.57,.735],[.475,.714],[.38,.672],[.30,.618],[.252,.56],[.228,.49],[.196,.442],[.172,.405]]},
  4:{tilt:3.5,outline:[[0.089,0.493],[0.102,0.396],[0.139,0.284],[0.197,0.167],[0.290,0.090],[0.413,0.052],[0.516,0.067],[0.619,0.131],[0.706,0.246],[0.752,0.381],[0.758,0.507],[0.749,0.634],[0.712,0.719],[0.639,0.743],[0.593,0.701],[0.558,0.657],[0.508,0.688],[0.444,0.701],[0.378,0.690],[0.327,0.669],[0.290,0.719],[0.200,0.746],[0.120,0.701],[0.086,0.597]]},
  5:{tilt:-8,outline:[[0.334,0.299],[0.328,0.229],[0.358,0.167],[0.42,0.126],[0.514,0.107],[0.615,0.124],[0.689,0.176],[0.736,0.246],[0.733,0.317],[0.703,0.366],[0.698,0.431],[0.665,0.496],[0.612,0.544],[0.533,0.56],[0.452,0.536],[0.396,0.481],[0.369,0.431],[0.341,0.414],[0.328,0.36]]},
  6:{tilt:-6,outline:[[0.495,0.079],[0.490,0.065],[0.501,0.050],[0.529,0.037],[0.575,0.028],[0.639,0.026],[0.699,0.031],[0.745,0.041],[0.775,0.053],[0.783,0.067],[0.779,0.084],[0.769,0.096],[0.761,0.108],[0.740,0.119],[0.718,0.122],[0.699,0.132],[0.674,0.141],[0.644,0.146],[0.611,0.145],[0.579,0.141],[0.553,0.134],[0.535,0.125],[0.525,0.111],[0.503,0.108],[0.487,0.095],[0.484,0.084]]},
  7:{tilt:-1.5,outline:[[0.192,0.336],[0.200,0.276],[0.214,0.215],[0.256,0.148],[0.324,0.094],[0.423,0.063],[0.521,0.051],[0.620,0.060],[0.718,0.097],[0.789,0.155],[0.839,0.235],[0.865,0.323],[0.863,0.397],[0.849,0.470],[0.841,0.551],[0.828,0.645],[0.797,0.746],[0.755,0.823],[0.699,0.871],[0.620,0.898],[0.542,0.890],[0.465,0.860],[0.401,0.806],[0.359,0.747],[0.321,0.702],[0.290,0.642],[0.248,0.599],[0.224,0.538],[0.220,0.464],[0.203,0.403]]},
  8:{tilt:-3.5,outline:[[0.236,0.279],[0.219,0.246],[0.211,0.205],[0.222,0.161],[0.251,0.129],[0.296,0.105],[0.358,0.087],[0.419,0.077],[0.488,0.079],[0.556,0.089],[0.625,0.107],[0.678,0.134],[0.717,0.169],[0.742,0.205],[0.745,0.241],[0.732,0.273],[0.72,0.299],[0.724,0.308],[0.718,0.335],[0.706,0.358],[0.682,0.376],[0.663,0.394],[0.642,0.418],[0.613,0.44],[0.568,0.458],[0.51,0.465],[0.461,0.46],[0.41,0.445],[0.367,0.425],[0.336,0.401],[0.32,0.373],[0.298,0.363],[0.272,0.344],[0.251,0.322],[0.238,0.299]]},
  9:{tilt:-0.5,outline:[[0.093,0.54],[0.087,0.441],[0.09,0.332],[0.109,0.253],[0.151,0.183],[0.212,0.121],[0.295,0.082],[0.398,0.069],[0.501,0.079],[0.594,0.116],[0.666,0.176],[0.716,0.245],[0.737,0.312],[0.735,0.421],[0.732,0.52],[0.731,0.557],[0.754,0.589],[0.749,0.649],[0.718,0.708],[0.671,0.74],[0.651,0.772],[0.627,0.832],[0.573,0.876],[0.48,0.898],[0.377,0.902],[0.274,0.892],[0.193,0.857],[0.148,0.797],[0.119,0.738],[0.09,0.72],[0.064,0.659],[0.057,0.596],[0.07,0.564]]},
  10:{tilt:4.7,outline:[[0.329,0.215],[0.335,0.162],[0.341,0.114],[0.369,0.076],[0.42,0.047],[0.486,0.029],[0.564,0.023],[0.642,0.029],[0.711,0.048],[0.758,0.074],[0.786,0.107],[0.789,0.148],[0.787,0.187],[0.79,0.219],[0.801,0.233],[0.798,0.254],[0.79,0.276],[0.787,0.312],[0.775,0.344],[0.75,0.374],[0.712,0.409],[0.672,0.435],[0.625,0.454],[0.572,0.458],[0.517,0.451],[0.463,0.432],[0.416,0.408],[0.382,0.374],[0.366,0.349],[0.337,0.347],[0.314,0.322],[0.291,0.292],[0.281,0.268],[0.295,0.25],[0.322,0.244]]}
}
const {outline}=cuts[slot],tilt=cuts[slot].tilt*Math.PI/180
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  const {packed,size}=await page.evaluate(async ({photo,atlas,slot,outline,tilt})=>{
    const load=async data=>{const i=new Image();i.src='data:;base64,'+data;await i.decode();return i}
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
