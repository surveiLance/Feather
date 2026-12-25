// Racket designs. Sizes are metres. The hand holds the middle of the grip and
// the shuttle meets the centre of the strings, `reach` further up.
export const reach=.475
export const rackets=[
  {name:'Yellow · Red towel grip',frame:'#ffdf1b',light:'#fff7a8',shade:'#b98a00',shaft:'#2a2f3a',grip:['#7d0f1b','#e02a3a','#a51626'],towel:true},
  {name:'White · Black grip',frame:'#f7fafc',light:'#ffffff',shade:'#9aa9b8',shaft:'#e3e9ee',grip:['#07090d','#3b414c','#12151b']},
  {name:'Red · White grip',frame:'#ee2636',light:'#ff8c90',shade:'#960f1d',shaft:'#a9121f',grip:['#b4bec8','#ffffff','#d3dbe2']},
  {name:'Blue · Orange grip',frame:'#1c79b5',light:'#7fe6ef',shade:'#0c2c5a',shaft:'#151d2e',grip:['#b9431c','#ff8246','#dd5a24']}
]
export const isRacket=n=>Number.isInteger(n)&&n>=0&&n<rackets.length
export const validRacket=n=>isRacket(n)?n:0

// From the hand to the centre of the strings, both in screen pixels.
export function drawRacket(c,hand,head,s,index,{slice=0}={}){
  const r=rackets[validRacket(index)]
  const length=Math.hypot(head[0]-hand[0],head[1]-hand[1])/s
  // Pointing at the camera shortens every part along the shaft together.
  const k=Math.max(.3,Math.min(1.15,length/reach))
  const w=.107*(1-.45*slice),h=.137*(.55+.45*k)
  c.save()
  c.translate(...head)
  c.rotate(Math.atan2(head[1]-hand[1],head[0]-hand[0])+Math.PI/2)
  c.scale(s,s)
  c.lineCap='butt';c.lineJoin='round'
  const stroke=(from,to,width,color)=>{
    c.beginPath();c.moveTo(0,from);c.lineTo(0,to)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  const dark='#0a1422'
  const cone=length-.085*k,end=length+.088*k
  // Shaft, then the grip with its cone and butt cap.
  stroke(h,cone,.022,dark)
  stroke(h,cone,.012,r.shaft)
  stroke(h+.018,h+(cone-h)*.36,.012,r.frame)
  const thick=r.towel?.046:.037
  const shape=(grow)=>{
    c.beginPath()
    c.moveTo(-.009-grow,cone-.036*k)
    c.lineTo(.009+grow,cone-.036*k)
    c.lineTo(thick/2+grow,cone+.012)
    c.lineTo(thick/2+grow,end-.012)
    c.lineTo(thick/2+.004+grow,end+grow)
    c.lineTo(-thick/2-.004-grow,end+grow)
    c.lineTo(-thick/2-grow,end-.012)
    c.lineTo(-thick/2-grow,cone+.012)
    c.closePath()
  }
  shape(.006);c.fillStyle=dark;c.fill()
  shape(0)
  const grip=c.createLinearGradient(-thick/2,0,thick/2,0)
  r.grip.forEach((color,i)=>grip.addColorStop([0,.42,1][i],color))
  c.fillStyle=grip;c.fill()
  // Wrapped tape, or loops of towel that stand out from the edge.
  c.lineWidth=r.towel?.005:.004
  c.strokeStyle=r.towel?'#ff7f86b0':r.grip[0]+'99'
  for(let y=cone+.02;y<end-.012;y+=r.towel?.014:.024){
    c.beginPath();c.moveTo(-thick/2,y+.009);c.lineTo(thick/2,y);c.stroke()
  }
  // Throat where the shaft meets the frame.
  c.beginPath();c.moveTo(-.026,h-.008);c.lineTo(.026,h-.008);c.lineTo(.007,h+.032);c.lineTo(-.007,h+.032);c.closePath()
  c.fillStyle=r.frame;c.strokeStyle=dark;c.lineWidth=.008;c.stroke();c.fill()
  // Isometric head: slightly squarer than an ellipse near the top.
  const oval=(x,y)=>{
    c.beginPath();c.moveTo(0,-y)
    c.bezierCurveTo(x*.72,-y,x,-y*.62,x,-y*.06)
    c.bezierCurveTo(x,y*.52,x*.52,y,0,y)
    c.bezierCurveTo(-x*.52,y,-x,y*.52,-x,-y*.06)
    c.bezierCurveTo(-x,-y*.62,-x*.72,-y,0,-y)
    c.closePath()
  }
  c.save()
  oval(w,h);c.fillStyle='#eafcff2e';c.fill();c.clip()
  c.lineWidth=.0034;c.strokeStyle='#ffffffd0'
  c.beginPath()
  for(let i=-5;i<=5;i++){c.moveTo(i*w/5.6,-h);c.lineTo(i*w/5.6,h)}
  for(let i=-7;i<=7;i++){c.moveTo(-w,i*h/7.6);c.lineTo(w,i*h/7.6)}
  c.stroke();c.restore()
  oval(w,h);c.strokeStyle=dark;c.lineWidth=.029;c.stroke()
  c.strokeStyle=r.shade;c.lineWidth=.019;c.stroke()
  c.strokeStyle=r.frame;c.lineWidth=.014;c.stroke()
  c.beginPath();c.ellipse(-w*.05,-h*.05,w*.99,h*.97,0,Math.PI*1.05,Math.PI*1.6)
  c.strokeStyle=r.light;c.lineWidth=.005;c.stroke()
  c.restore()
}
