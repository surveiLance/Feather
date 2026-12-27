// Small extras drawn around a player during an emote.
const loop=(t,rate,offset)=>(t*rate+offset)%1
const heart=new Path2D('M0 9C-14 0-10-11-4-10-1-9.500 0-6 0-5 0-6 1-9.500 4-10 10-11 14 0 0 9Z')
const star=new Path2D('M0-10 2.600-3.200 9.500-3 4 1.300 6 8 0 4-6 8-4 1.300-9.500-3-2.600-3.200Z')

function piece(c,x,y,size,angle,alpha,draw){
  if(alpha<=0)return
  c.save()
  c.translate(x,y);c.rotate(angle);c.scale(size,size);c.globalAlpha*=Math.min(1,alpha)
  draw()
  c.restore()
}
// The band across the eyes. It glows brighter as the pressure builds.
export function visor(c,[x,y],s,front,angle,show,power=0){
  c.save()
  c.translate(x,y);c.rotate(angle);c.scale(s,s)
  c.globalAlpha*=show
  if(!front){
    c.fillStyle='#1b2338';c.fillRect(-.137,-.022,.274,.030)
    c.restore()
    return
  }
  const slide=-.12*(1-show)
  c.translate(0,slide+.006)
  const shape=new Path2D()
  shape.moveTo(-.146,-.034);shape.quadraticCurveTo(0,-.056,.146,-.034)
  shape.lineTo(.140,.020);shape.quadraticCurveTo(.075,.044,.018,.026);shape.lineTo(0,.016);shape.lineTo(-.018,.026)
  shape.quadraticCurveTo(-.075,.044,-.140,.020);shape.closePath()
  c.lineJoin='round'
  c.strokeStyle='#0a1018';c.lineWidth=.030;c.stroke(shape)
  c.fillStyle='#c9a13b';c.fill(shape)
  c.strokeStyle='#8c6a1d';c.lineWidth=.006;c.stroke(shape)
  if(power>.02){c.shadowColor='#ff2012';c.shadowBlur=s*.09*power}
  const lens=c.createLinearGradient(-.12,0,.12,0),core='rgb(255,'+Math.round(40+150*power)+','+Math.round(30+110*power)+')'
  lens.addColorStop(0,'#7d0808');lens.addColorStop(.28,core);lens.addColorStop(.5,'#ff3a24');lens.addColorStop(.72,core);lens.addColorStop(1,'#7d0808')
  c.fillStyle=lens
  c.beginPath();c.moveTo(-.122,-.020);c.quadraticCurveTo(0,-.038,.122,-.020)
  c.lineTo(.117,.006);c.quadraticCurveTo(0,.012,-.117,.006);c.closePath();c.fill()
  c.restore()
}
function speech(c,text,x,y,s,t){
  const size=s*.155,pop=1+.10*Math.sin(t*19)*Math.exp(-(t%1.2)*5)
  c.save()
  c.translate(x,y);c.rotate(-.05);c.scale(pop,pop)
  c.font=size+'px Title';c.textAlign='center';c.textBaseline='alphabetic';c.lineJoin='round'
  c.lineWidth=size*.26;c.strokeStyle='#0f1523';c.strokeText(text,0,0)
  c.fillStyle='#fff';c.fillText(text,0,0)
  c.restore()
}
export function extras(c,act,t,[x,y],hand,s,show){
  if(act.float==='hearts')for(let i=0;i<6;i++){
    const k=loop(t,.62,i/6),side=i%2?1:-1
    piece(c,x+side*s*(.12+.05*i+.05*Math.sin(t*3+i)),y-s*(.20+.62*k),s*(.0052+.0028*(i%3)),side*.2*Math.sin(t*2.4+i),(1-k)*3*Math.min(1,k*5),()=>{
      c.lineWidth=3;c.strokeStyle='#5a0f20';c.stroke(heart);c.fillStyle=i%3?'#ff4766':'#ff8fa6';c.fill(heart)
    })
  }
  if(act.float==='sleep')for(let i=0;i<3;i++){
    const k=loop(t,.5,i/3)
    piece(c,x+s*(.18+.26*k),y-s*(.10+.48*k),s*(.0035+.0065*k),.12*Math.sin(t*2+i),(1-k)*3*Math.min(1,k*5),()=>{
      c.font='22px Title';c.textAlign='center';c.lineJoin='round';c.lineWidth=5;c.strokeStyle='#0f1523';c.strokeText('Z',0,0);c.fillStyle='#fff';c.fillText('Z',0,0)
    })
  }
  if(act.float==='notes')for(let i=0;i<4;i++){
    const k=loop(t,.7,i/4),side=i%2?1:-1
    piece(c,x+side*s*(.24+.24*k),y+s*(.22-.62*k),s*.0082,.3*Math.sin(t*4+i),(1-k)*3*Math.min(1,k*5),()=>{
      c.lineCap='round';c.lineJoin='round'
      const note=new Path2D(i%2?'M-7 7V-9L8 -12V4M-7 -5L8 -8':'M0 8V-12Q9 -10 8 -2')
      for(const [color,w] of [['#0f1523',7],['#fff',3]]){c.strokeStyle=color;c.lineWidth=w;c.stroke(note)}
      for(const [u,v] of i%2?[[-10,8],[5,5]]:[[-3.500,9]]){c.beginPath();c.ellipse(u,v,4.500,3.500,-.4,0,7);c.fillStyle='#fff';c.fill();c.lineWidth=1.500;c.strokeStyle='#0f1523';c.stroke()}
    })
  }
  if(act.stars)for(let i=0;i<4;i++){
    const k=t*4+i*Math.PI/2
    piece(c,x+s*.20*Math.cos(k),y-s*.20+s*.055*Math.sin(k),s*.0062,k*.5,1,()=>{
      c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#0f1523';c.stroke(star);c.fillStyle='#fff';c.fill(star)
    })
  }
  // A small white flag in the hand, waved well above the head.
  if(act.flag>0){
    const [u,v]=hand,k=act.flag,sway=Math.sin(t*8.2),px=u+s*.07*sway,py=v-s*.52*k
    c.lineCap=c.lineJoin='round'
    for(const [color,w] of [['#0a1422',.045],['#b98a5a',.024]]){c.strokeStyle=color;c.lineWidth=s*w;c.beginPath();c.moveTo(u,v+s*.07);c.lineTo(px,py);c.stroke()}
    const w=s*.36*k,h=s*.24*k,wave=s*.035*Math.sin(t*11)
    c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px-w*.5,py-wave,px-w,py+wave);c.lineTo(px-w,py+h+wave);c.quadraticCurveTo(px-w*.5,py+h-wave,px,py+h);c.closePath()
    c.fillStyle='#eef2fa';c.fill();c.lineWidth=s*.016;c.strokeStyle='#0a1422';c.stroke()
  }
  // The visor, torn off and still in the hand.
  if(act.held)visor(c,hand,s*.9,true,.7,1,0)
  if(act.say)speech(c,act.say,x,y-s*.30,s,t)
}
