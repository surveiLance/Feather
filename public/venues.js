// The places you can play. Everything stands in court space, in metres, so the
// match camera, the replays and the menu pictures all share one drawing.
// x runs left to right, y is up, z comes toward you. The net is at z 0.
import {unlocked} from './vault.js'
import {schools} from './schools.js'
// The real halls go by their own names only for those who have the code.
const called=(name,short,open,brief)=>unlocked?{name,short}:{name:open,short:brief}
export const venues=[
  {id:'arena',name:'Feather Arena',short:'Feather'},
  {id:'ateneo',...called('Ateneo College Covered Courts','Ateneo','Covered Courts','Covered'),line:'#d3202c',mat:null,post:['#f0bd2c','#8a5d08'],chair:['#8a6206','#ffd23f','#c7940f']},
  {id:'qcsc',...called('QCSC Badminton Courts','QCSC','City Sports Club','City club'),line:'#f4fbf4',mat:null,post:['#f0bd2c','#8a5d08'],chair:['#8a6206','#ffd23f','#c7940f']},
  {id:'celebrity',...called('Celebrity Sports Plaza Badminton Courts','Celebrity','Sports Plaza','Plaza'),line:'#f4fbf4',mat:null,post:['#f3b51f','#8a5d08'],chair:['#173c2b','#3f8a63','#22563f']},
  // Only for seasons, so it is not in the list of courts to pick from.
  {id:'varsity',...called('UAAP Badminton Hall','UAAP','Tournament Hall','Hall'),line:'#f4fbf4',mat:'#17a07b',post:['#f3b51f','#8a5d08'],chair:['#8a6206','#ffcf33','#c7940f'],season:true}
]
export const venueIds=venues.filter(v=>!v.season).map(v=>v.id)
export const venueOf=id=>venues.find(v=>v.id===id)||venues[0]

// The same "random" picture every time.
function dice(seed){return()=>(seed=Math.imul(seed^seed>>>15,2246822519)+0x9e3779b9|0,((seed^seed>>>13)>>>0)/4294967296)}
const textures={}
function texture(id,w,h,paint){
  if(textures[id])return textures[id]
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  paint(el.getContext('2d'),w,h,dice(id.length*7919+w))
  return textures[id]=el
}
// Hanging cloth: soft vertical folds, sagging between the ropes.
const cloth=(id,dark,mid,light,sags)=>texture(id,2048,256,(c,w,h,roll)=>{
  const waves=[...Array(7)].map(()=>[6+roll()*60,roll()*7,.3+roll()])
  for(let x=0;x<w;x+=2){
    const v=waves.reduce((sum,[f,p,a])=>sum+Math.sin(x/w*f*6.28+p)*a,0)/3.2
    const u=x/w*sags%1,sag=Math.sin(u*Math.PI)*h*.12
    c.fillStyle=v>.45?light:v>-.15?mid:dark
    c.globalAlpha=.55+Math.min(.45,Math.abs(v)*.4)
    c.fillRect(x,sag,2.6,h-sag)
    c.globalAlpha=.5
    c.fillStyle=mid;c.fillRect(x,sag,2.6,h-sag)
    c.globalAlpha=1
    c.fillStyle='#ffffff40';c.fillRect(x,sag,2.6,3)
  }
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#ffffff1c');g.addColorStop(.5,'#0000');g.addColorStop(1,'#00000052')
  c.globalCompositeOperation='source-atop';c.fillStyle=g;c.fillRect(0,0,w,h)
})
const trees=()=>texture('trees',2048,512,(c,w,h,roll)=>{
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#c5d8c8');g.addColorStop(.4,'#6f9462');g.addColorStop(1,'#1f3a26')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let layer=0;layer<4;layer++)for(let i=0;i<560;i++){
    const x=roll()*w,y=h*(.08+layer*.12)+roll()*h*.75,r=(17-layer*2.5)*(.45+roll())
    c.fillStyle=[['#7ba06a','#93b77d'],['#4f7d47','#628f52'],['#335c35','#44703f'],['#1f4229','#2b5232']][layer][roll()>.5?1:0]+'d0'
    c.beginPath();c.ellipse(x,y,r*1.3,r,roll()*3,0,7);c.fill()
  }
  // A low red roof beyond the fence, as you see from the courts.
  c.fillStyle='#8c4a48';c.fillRect(w*.62,h*.6,w*.14,h*.12)
  c.fillStyle='#a86560';for(let i=0;i<9;i++)c.fillRect(w*(.62+i*.0156),h*.6,w*.006,h*.12)
  c.strokeStyle='#10202a66';c.lineWidth=1.4
  for(let i=-h;i<w;i+=13){c.beginPath();c.moveTo(i,0);c.lineTo(i+h,h);c.moveTo(i+h,0);c.lineTo(i,h);c.stroke()}
})

const white='#f4fbf4'
// Badminton lines. The main court gets its own from arena.js.
function courtLines(g,cx,cz,color=white,w=.05){
  for(const i of [-1,1]){
    for(const x of [3.03,2.57])g.floor(cx+i*x-w/2,cz-6.7,cx+i*x+w/2,cz+6.7,color)
    for(const z of [1.98,5.94,6.68])g.floor(cx-3.05,cz+i*z-w/2,cx+3.05,cz+i*z+w/2,color)
    g.floor(cx-w/2,cz+Math.min(i*1.98,i*6.68),cx+w/2,cz+Math.max(i*1.98,i*6.68),color)
  }
}
function sideNet(g,cx,cz,post){
  g.panel(cx-3.05,.79,6.1,.76,cz,'#0a1d2a6e')
  for(let i=1;i<6;i++)g.panel(cx-3.05,.79+i*.127,6.1,.008,cz,'#dff0ff30')
  g.panel(cx-3.05,1.5,6.1,.06,cz,'#f7fbff')
  for(const i of [-1,1]){
    g.panel(cx+i*3.1-.035,0,.07,1.57,cz,post)
    g.box(cx+i*3.1-.18,0,cz-.12,.36,.09,.3,post,'#00000040')
  }
}
function bench(g,x,z,length,along,color='#e9eeef'){
  const w=along?.42:length,d=along?length:.42
  g.shade(x+w/2,z+d/2,w*.62,d*.62)
  for(const [u,v] of [[.04,.04],[w-.12,.04],[.04,d-.12],[w-.12,d-.12]])g.box(x+u,0,z+v,.08,.42,.08,'#aeb8bd','#00000026')
  g.box(x,.42,z,w,.06,d,color,'#00000030')
}
function ladderChair(g,x,z,color){
  g.shade(x+.35,z+.3,.6,.4)
  for(const u of [0,.7]){
    g.line([[x+u,0,z+.6],[x+u*.86+.05,1.75,z]],color,.05)
    g.line([[x+u,0,z-.3],[x+u*.86+.05,1.75,z]],color,.05)
  }
  for(const y of [.4,.8,1.2])g.line([[x+.03,y,z+.6-y*.34],[x+.68,y,z+.6-y*.34]],color,.045)
  g.box(x,1.72,z-.25,.72,.06,.5,color,'#00000033')
  g.panel(x+.06,1.78,.6,.5,z-.24,'#1b2229')
}
// People waiting for a court. Nobody in particular.
const looks=[['#2b5fa8','#e0ab80','#15110f'],['#e4e8ea','#c98f66','#20160f'],['#b23a3f','#d9a077','#0e0d10'],['#22262e','#e8b88f','#2a1b12'],['#3f8f6a','#b77b52','#14100e'],['#d9a63a','#d29a70','#1b1310']]
function sitter(g,x,z,n,seat=.46){
  const [shirt,skin,hair]=looks[n%looks.length]
  g.photo(x-.32,0,.64,seat+.84,z,texture('sitter'+n%looks.length,192,390,c=>{
    c.scale(3,3)
    const h=130,s=h-seat*100
    const pill=(a,b,w,hh,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(a,b,w,hh,r);c.fill()}
    pill(17,s-6,30,14,6,'#1a202c')
    pill(18,s,10,seat*100-4,4,skin);pill(36,s,10,seat*100-4,4,skin)
    pill(15,h-8,14,8,3,'#eef2f4');pill(35,h-8,14,8,3,'#eef2f4')
    pill(16,s-46,32,44,11,shirt)
    pill(11,s-42,9,32,4,shirt);pill(44,s-42,9,32,4,shirt)
    pill(13,s-14,8,14,4,skin);pill(43,s-14,8,14,4,skin)
    c.fillStyle=skin;c.beginPath();c.ellipse(32,s-59,9.5,11.5,0,0,7);c.fill()
    c.fillStyle=hair;c.beginPath();c.ellipse(32,s-65,10.5,8.5,0,3.14,6.29);c.fill();c.fillRect(21.5,s-66,21,4)
  }))
}
function stander(g,x,z,n,back=false,lean=1){
  const [shirt,skin,hair]=looks[n%looks.length]
  g.shade(x,z,.34,.14)
  g.photo(x-.6,0,1.2,1.72,z,texture('stander'+n%looks.length+back+lean,360,516,c=>{
    c.scale(3,3)
    if(lean<0){c.translate(120,0);c.scale(-1,1)}
    const pill=(a,b,w,hh,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(a,b,w,hh,r);c.fill()}
    c.lineCap='round'
    c.strokeStyle='#dfe8ee';c.lineWidth=2;c.beginPath();c.moveTo(88,66);c.lineTo(103,43);c.stroke()
    c.beginPath();c.ellipse(108,34,7,10,.6,0,7);c.stroke()
    pill(46,92,12,70,5,skin);pill(63,92,12,70,5,skin)
    pill(43,160,17,9,4,'#eef2f4');pill(61,160,17,9,4,'#eef2f4')
    pill(43,80,34,28,7,'#161b26')
    pill(43,36,34,50,11,shirt)
    c.strokeStyle=skin;c.lineWidth=8;c.beginPath();c.moveTo(46,46);c.lineTo(35,66);c.moveTo(75,46);c.lineTo(87,64);c.stroke()
    c.fillStyle=skin;c.beginPath();c.ellipse(60,22,9.5,12,0,0,7);c.fill()
    c.fillStyle=hair;c.beginPath();c.ellipse(60,16,10.5,9,0,3.14,6.29);c.fill();c.fillRect(49.5,15,21,back?14:4)
  }))
}
function tube(g,ax,ay,az,bx,by,bz,w=.16){
  g.line([[ax,ay,az],[bx,by,bz]],'#dcefff26',w*3.4)
  g.line([[ax,ay,az],[bx,by,bz]],'#eef8ff66',w*1.8)
  g.line([[ax,ay,az],[bx,by,bz]],'#fff',w)
}
function trusses(g,high,color,zs,half=16,peak=2.2){
  for(const z of zs){
    if(g.low&&z>-9)continue
    const top=x=>high+peak*(1-Math.abs(x)/half)
    g.line([[-half,high-.2,z],[0,high+peak-.7,z],[half,high-.2,z]],color,.13)
    g.line([[-half,high+.35,z],[0,high+peak,z],[half,high+.35,z]],color,.13)
    for(let i=0;i<16;i++){
      const a=-half+i*half/8,b=a+half/8
      g.line([[a,top(a)-(i%2?.6:0),z],[b,top(b)-(i%2?0:.6),z]],color,.06)
    }
  }
}
function arc(cx,cz,r,from,to,n=26){
  return Array.from({length:n+1},(_,i)=>{const a=from+(to-from)*i/n;return [cx+Math.cos(a)*r,0,cz+Math.sin(a)*r]})
}

const scenes={
  // An open-air covered court: concrete, lines for every sport, blue padded
  // posts, tarps along the fence and trees behind.
  ateneo(g){
    const back=-11
    g.sky('#16202a')
    g.mural([-26,back-3],[26,back-3],0,10.5,trees(),26)
    if(!g.low)g.quad([[-26,10.2,back-3],[26,10.2,back-3],[26,10.6,24],[-26,10.6,24]],'#1c242c')
    trusses(g,9,'#3c4854',[-10.5,-7,-2,3,8],20,1.4)
    for(const x of [-11,-4,4,11])for(const z of [-10,-4.5,1])tube(g,x-.7,8.8,z,x+.7,8.8,z,.13)
    g.floor(-60,back,60,40,'#989fa6')
    for(let i=0;i<9;i++)g.glow(-14+i*3.5,-8+(i%3)*6,3.2,1.6,'#d8e4ec2e')
    // Slab joints.
    for(let x=-24;x<=24;x+=4)g.floor(x-.012,back,x+.012,20,'#5d656c66')
    for(let z=-12;z<=20;z+=4)g.floor(-40,z-.012,40,z+.012,'#5d656c66')
    // Basketball runs across: painted keys at both sides.
    const blue='#1f6fd0',w='#eef3f6'
    for(const s of [-1,1]){
      const near=s*7.4,far=s*13.2
      g.floor(Math.min(near,far),-2.3,Math.max(near,far),2.5,blue)
      g.quad(arc(near,.1,1.8,s>0?Math.PI/2:-Math.PI/2,s>0?Math.PI*1.5:Math.PI/2),blue)
      g.line(arc(near,.1,1.8,s>0?Math.PI/2:-Math.PI/2,s>0?Math.PI*1.5:Math.PI/2),w,.05)
      g.line([[far,0,-2.3],[near,0,-2.3],[near,0,2.5],[far,0,2.5]],w,.05)
      g.line(arc(s*12,.1,6.7,s>0?Math.PI*.62:-Math.PI*.38,s>0?Math.PI*1.38:Math.PI*.38),w,.05)
    }
    g.line([[-13.2,0,-7.6],[13.2,0,-7.6]],w,.05);g.line([[-13.2,0,7.8],[13.2,0,7.8]],w,.05)
    g.line(arc(0,.1,1.8,0,6.29,40),'#eef3f670',.05)
    // Volleyball in yellow.
    g.line([[-9,0,-4.4],[9,0,-4.4],[9,0,4.6],[-9,0,4.6],[-9,0,-4.4]],'#e8c53c',.05)
    for(const x of [-3.9,3.9])g.line([[x,0,-4.4],[x,0,4.6]],'#e8c53c99',.045)
    // Neighbouring badminton courts, in red like yours.
    for(const cx of [-9.4,9.4])courtLines(g,cx,0,'#b8323a',.045)
    // Fence rails, tarps and padded posts.
    for(const y of [3.1,4.7,6.3])g.panel(-26,y,52,.07,back-.05,'#2c3a46')
    const tarp=cloth('ateneo-tarp','#1b5f9e','#2a78bb','#57a2dc',9)
    g.mural([-22,back],[22,back],.1,1.7,tarp,22)
    for(let x=-20;x<=20;x+=5){
      g.panel(x-.17,0,.34,9.6,back+.1,'#49545f')
      g.panel(x-.17,0,.09,9.6,back+.1,'#6a7682')
      g.panel(x-.42,0,.84,2.1,back+.2,'#173a86')
      g.panel(x-.42,0,.24,2.1,back+.2,'#244fa8')
      g.panel(x-.42,2.02,.84,.08,back+.2,'#0e2a66')
      g.shade(x,back+.35,.8,.2)
    }
    // Hoops: two on the fence, one over each key.
    for(const x of [-7.5,7.5])hoop(g,x,back+.6)
    for(const s of [-1,1]){
      const x=s*8.6,z=-8.4
      g.shade(x,z,.8,.25)
      g.panel(x-.42,0,.84,2.2,z,'#173a86');g.panel(x-.42,0,.24,2.2,z,'#244fa8')
      g.panel(x-.13,2.2,.26,7,z,'#49545f')
      hoop(g,x-s*.1,z+.5)
    }
  },
  // A bright red wall, a full row of green courts and long strip lights.
  qcsc(g){
    const back=-10.8
    g.sky('#0b1512')
    g.quad([[-30,7.4,back],[0,12,back],[0,12,24],[-30,7.4,24]],'#17302a')
    g.quad([[30,7.4,back],[0,12,back],[0,12,24],[30,7.4,24]],'#142a25')
    g.quad([[-30,0,back],[30,0,back],[30,7.4,back],[0,12,back],[-30,7.4,back]],'#8f1f2c')
    for(let x=-28;x<=28;x+=2)g.panel(x,0,.035,7.4,back+.01,'#5d101b99')
    g.panel(-30,3.5,60,.05,back+.01,'#5d101b80')
    g.panel(-30,0,60,.16,back+.02,'#3c1015')
    for(const x of [-12,-3,6,15])g.wash(x,2.4,back+.03,5,3.2,'#ff5a5a26')
    trusses(g,7.4,'#2f443e',[-10.5,-6,0,6],30,4.6)
    for(const s of [-1,1])for(let i=0;i<9;i++){
      const z=-10+i*2.5
      tube(g,s*4.7,6.3,z,s*4.7,6.3,z+2.1,.11);tube(g,s*13.5,6.3,z,s*13.5,6.3,z+2.1,.11)
    }
    g.floor(-60,back,60,40,'#0b7a50')
    for(const s of [-1,1])for(const x of [4.7,13.5]){g.wash(s*x,.01,-2,1.8,11,'#d6ffe926',true);g.wash(s*x,.01,-3,.7,9,'#f0fff62e',true)}
    for(const cx of [-18.6,-9.3,9.3,18.6]){
      g.floor(cx-3.4,-7.05,cx+3.4,7.05,'#0d8558')
      courtLines(g,cx,0)
    }
    // Along the wall: doors, benches, chairs and people waiting.
    g.panel(-7.2,0,1.05,2.15,back+.03,'#6d1420');g.panel(-7.12,.05,.89,2.02,back+.04,'#a02a38')
    let n=0
    for(const x of [-15.5,-11,-4.9,-1.3,2.3,7.4,11.6]){
      bench(g,x,back+.75,2.3,false)
      if(n%3!==2){sitter(g,x+.55,back+1.05,n);sitter(g,x+1.35,back+1.05,n+2)}
      n++
    }
    for(const x of [-13,9.6])ladderChair(g,x,back+1.6,'#eef3f4')
    for(const cx of [-18.6,-9.3,9.3,18.6]){
      stander(g,cx-1.1,-4.3,Math.round(Math.abs(cx)),false,cx>0?1:-1)
      sideNet(g,cx,0,'#d9a92a')
      stander(g,cx+.9,3.8,Math.round(Math.abs(cx))+3,true,cx>0?-1:1)
    }
    bench(g,-5.7,1.7,2.1,true)
  },
  // Deep blue walls hung with cloth, notice boards and rows of black chairs.
  celebrity(g){
    const back=-10.6,right=9.2
    g.sky('#0a1020')
    g.quad([[-34,8.6,back],[right,10.4,back],[right,10.4,24],[-34,8.6,24]],'#141b2b')
    trusses(g,8,'#39455c',[-11,-6,-1,4],24,2)
    for(let i=0;i<8;i++)tube(g,-8.5,6.6,-10.5+i*2.8,-8.5,6.6,-8.3+i*2.8,.17)
    for(let i=0;i<8;i++)tube(g,5.2,6.6,-10.5+i*2.8,5.2,6.6,-8.3+i*2.8,.17)
    g.panel(-34,0,34+right,9.5,back,'#1238a0')
    for(const x of [-30,-24,-18,-12,-5.6,.4,6.2])g.panel(x,0,.3,9.5,back+.01,'#0d2c84')
    g.panel(-34,0,34+right,.2,back+.02,'#0a1f5c')
    for(const x of [-14,-3,4.6])g.wash(x,2.2,back+.03,4.5,2.6,'#5f93ff33')
    // The way out: a dark opening with warm light behind the door.
    g.panel(2.1,0,3.5,2.75,back+.04,'#081a4a')
    g.panel(4.15,0,1.05,2.3,back+.05,'#0d2f8c');g.panel(3.95,0,.12,2.4,back+.06,'#d8dfe8')
    g.panel(4.6,.05,.55,2.15,back+.06,'#f2c24a');g.panel(4.6,.05,.55,.5,back+.065,'#d8743c')
    // House rules.
    g.photo(-5.35,1.3,2.1,1.25,back+.05,texture('policy',630,375,c=>{
      c.scale(3,3)
      c.fillStyle='#f3f5f6';c.fillRect(0,0,210,125)
      c.fillStyle='#d23a3e';c.fillRect(0,0,210,24)
      c.textAlign='left';c.textBaseline='middle'
      c.fillStyle='#fff';c.font='700 11px Text';c.fillText('BADMINTON COURT POLICY',9,13)
      c.fillStyle='#17203a';c.font='700 19px Text';c.fillText('NON-MARKING',9,49);c.fillText('SHOES ONLY',9,77)
      c.fillStyle='#c6d233';c.beginPath();c.moveTo(132,84);c.quadraticCurveTo(150,58,168,54);c.quadraticCurveTo(178,74,200,82);c.lineTo(200,94);c.lineTo(132,94);c.fill()
      c.fillStyle='#17203a';c.fillRect(130,94,72,6)
      c.fillStyle='#9fb0bd';for(let i=0;i<6;i++){c.beginPath();c.arc(20+i*34,113,5,0,7);c.fill()}
    }))
    g.panel(-7.3,1.75,.62,.42,back+.05,'#e4eaf0')
    const drape=cloth('celebrity-drape','#1a3fae','#2a57cf','#5a86f0',5)
    g.mural([-34,back+.15],[right,back+.15],3.05,3.3,drape,24)
    // The right wall, with framed team photos.
    g.quad([[right,0,back],[right,0,24],[right,10.4,24],[right,10.4,back]],'#0f3190')
    g.quad([[right,0,back],[right,0,24],[right,.2,24],[right,.2,back]],'#0a1f5c')
    g.mural([right-.1,back],[right-.1,17],3.6,2.7,drape,60)
    for(let i=0;i<5;i++){
      const z=-8.6+i*2.1,q=(a,b,y,h,color,d)=>g.quad([[right-d,y,z+a],[right-d,y,z+b],[right-d,y+h,z+b],[right-d,y+h,z+a]],color)
      q(0,1.3,1.35,1.75,'#10151d',.04);q(.1,1.2,1.45,1.55,'#dfe9ef',.05);q(.16,1.14,2.1,.75,'#2f86b8',.06);q(.16,1.14,1.6,.4,'#4fae7c',.06)
    }
    g.floor(-60,back,right,40,'#0f8a68')
    g.floor(-34,back,right,back+2.2,'#26433f')
    for(const [x,z,rx,rz] of [[-5,3,2.4,7],[4.8,4,1.6,6],[-12,-2,3,6],[1,-8,2,2.4]])g.wash(x,.01,z,rx,rz,'#e4fff22b',true)
    for(let x=-20;x<right;x+=1.8)g.floor(x-.01,back+2.2,x+.01,20,'#06463766')
    for(const cx of [-9.2,-18.4])courtLines(g,cx,0)
    // Chairs, benches and bags along the back.
    const chair=x=>{
      g.panel(x-.24,.42,.48,.5,back+.62,'#12151c');g.box(x-.26,.4,back+.62,.52,.05,.46,'#1b2029','#0000')
      for(const u of [-.24,.2])g.panel(x+u,0,.045,.42,back+1.05,'#0c0f15')
    }
    for(const x of [-10.8,-10.1,-1.6,-.9,-.2,.6,1.3,6.6,7.3,8])chair(x)
    bench(g,-7.6,back+.7,2.2,false)
    let n=1
    for(const x of [-10.1,-1.6,-.2,1.3,6.6,8])sitter(g,x,back+1.02,n++)
    sitter(g,-7,back+1.02,4)
    g.box(-6.3,.48,back+.75,.62,.26,.34,'#1a1f2a','#0004');g.box(-3.1,0,back+.9,.75,.32,.4,'#7d1f2b','#0004')
    ladderChair(g,-13.4,back+1.8,'#2f6b4f')
    // The wall side: a bench with kit, and the box that steadies the net post.
    bench(g,right-1.05,-6.2,2.6,true)
    g.box(right-1,.48,-5.7,.36,.3,.6,'#161b25','#0004')
    g.box(3.35,0,-.3,.62,.34,.5,'#e0a81c','#00000038');g.box(-4.05,0,-.3,.7,.38,.5,'#1d4fb0','#00000038')
    for(const cx of [-18.4,-9.2]){
      stander(g,cx+1,-4.2,Math.round(Math.abs(cx))+1,false,-1)
      sideNet(g,cx,0,'#f3b51f')
      stander(g,cx-.8,3.9,Math.round(Math.abs(cx))+2,true,1)
    }
  },
  // The UAAP hall: blue walls like Celebrity, green mats laid on a black floor,
  // blue boards around every court and full stands behind them.
  varsity(g){
    const back=-12.2,mat='#148f6e'
    g.sky('#0a1020')
    g.quad([[-34,8.6,back],[34,8.6,back],[34,8.6,24],[-34,8.6,24]],'#11182a')
    trusses(g,8,'#39455c',[-11,-6,-1,4],24,2)
    for(const x of [-9,0,9])for(let i=0;i<8;i++)tube(g,x,6.8,-10.5+i*2.8,x,6.8,-8.3+i*2.8,.17)
    g.panel(-34,0,68,9.5,back,'#12327f')
    for(let x=-30;x<34;x+=6)g.panel(x,0,.3,9.5,back+.01,'#0d2768')
    for(const x of [-14,0,14])g.wash(x,3,back+.03,6,2.6,'#6f9bff30')
    // A banner for each school, in its colours.
    pennants.forEach(([name,color,ink],i)=>{
      const x=(i-2.5)*2.75-1.05
      g.photo(x,3.35,2.1,1.35,back+.06,texture('pennant-'+name,420,270,(c,w,h)=>{
        c.fillStyle=color;c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,h*.82);c.lineTo(w/2,h);c.lineTo(0,h*.82);c.fill()
        c.fillStyle='#ffffff30';c.fillRect(0,0,w,10)
        c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle'
        c.font='700 '+(name.length>5?66:96)+'px Text';c.fillText(name.toUpperCase(),w/2,h*.44,w*.88)
      }))
    })
    g.floor(-60,back,60,40,'#171c25')
    // The stands: three rows of people who came to watch.
    for(let row=2;row>=0;row--){
      const z=back+.9+(2-row)*.75,y=row*.42
      g.box(-12,0,z-.3,24,y+.4,.75,['#1c2740','#182238','#141d30'][row],'#0000')
      g.mural([-12,z+.46],[12,z+.46],y+.36,1.33,rowOf(row),6)
    }
    for(const cx of [-9.6,9.6]){
      g.floor(cx-3.75,-7.5,cx+3.75,7.5,mat)
      courtLines(g,cx,0)
      sideNet(g,cx,0,'#f3b51f')
      stander(g,cx+(cx>0?-1:1),-4,Math.round(Math.abs(cx))+(cx>0?2:0),false,cx>0?1:-1)
      stander(g,cx+.8,3.9,Math.round(Math.abs(cx))+(cx>0?3:1),true,cx>0?-1:1)
      ladderChair(g,cx>0?cx-4:cx+3.3,-.3,'#f3b51f')
    }
    g.floor(-3.95,-7.6,3.95,7.6,mat)
    for(const [x,z,rx,rz] of [[0,-3,3,4],[0,4,3.4,4],[-9.6,0,3,6],[9.6,0,3,6]])g.wash(x,.01,z,rx,rz,'#e4fff226',true)
    // Boards along the back and between the courts.
    const names=[...pennants.map(p=>p[0]),'Feather']
    for(let i=0;i<9;i++){
      const x=-10.35+i*2.3,name=names[(i+2)%7]
      g.box(x,0,-9.05,2.26,.86,.12,'#1f4fd0','#0000')
      g.photo(x,0,2.26,.86,-8.92,board(name))
    }
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const z=-7.2+i*2.7,x=side*5.62
      if(i===2)continue
      g.quad([[x,0,z],[x,0,z+2.6],[x,.8,z+2.6],[x,.8,z]],'#1c49c4')
      g.quad([[x-.06,.8,z],[x+.06,.8,z],[x+.06,.8,z+2.6],[x-.06,.8,z+2.6]],'#3f6fe6')
      g.mural([x-side*.01,side>0?z+.1:z+2.5],[x-side*.01,side>0?z+2.5:z+.1],.1,.6,board(names[(i*2+(side>0?1:4))%7]),4)
    }
  }
}
const pennants=!unlocked?schools.map(s=>[s.name,s.chip,'#fff']):[['Ateneo','#2456c4','#fff'],['La Salle','#1a7a35','#fff'],['UP','#7c1830','#fff'],['UST','#efae24','#17130b'],['NU','#22386f','#f0bd6a'],['Adamson','#4fb0e6','#0d1626']]
const board=name=>texture('board-'+name,600,228,(c,w,h)=>{
  c.fillStyle='#1f4fd0';c.fillRect(0,0,w,h)
  c.fillStyle='#ffffff1c';c.fillRect(0,0,w,8)
  c.fillStyle='#0b2266';c.fillRect(w-6,0,6,h)
  c.fillStyle=name==='Feather'?'#fff':'#0c1c4a';c.textAlign='center';c.textBaseline='middle'
  c.font=name==='Feather'?'96px Title':'700 92px Text';c.fillText(name==='Feather'?name:name.toUpperCase(),w/2,h*.54,w*.84)
})
// A whole row of people in the stands as one picture. Some have their arms up.
const shirts=['#2456c4','#1f873a','#7c1830','#efae24','#22386f','#e9edf2','#5fbdee','#c8332f','#20242e']
const rowOf=row=>texture('fans'+row,2880,160,(c,w,h)=>{
  c.lineCap='round'
  for(let i=0;i<27;i++){
    if(!((i*7+row*5)%9))continue
    const n=i*3+row*2,up=n%5===0,k=n%18,skin=['#e0ab80','#c98f66','#b77b52','#d9a077'][k%4]
    c.save();c.translate(18+i*104+row*20,0);c.scale(.8,.8)
    c.strokeStyle=skin;c.lineWidth=13;c.beginPath()
    if(up){c.moveTo(34,96);c.lineTo(16,30);c.moveTo(86,96);c.lineTo(104,30)}
    else{c.moveTo(32,100);c.lineTo(28,146);c.moveTo(88,100);c.lineTo(92,146)}
    c.stroke()
    c.fillStyle=shirts[(i*5+row*2)%9];c.beginPath();c.roundRect(28,80,64,130,20);c.fill()
    if(k%3===0){c.fillStyle='#ffffffd0';c.fillRect(44,108,32,8)}
    c.fillStyle=skin;c.beginPath();c.ellipse(60,52,21,25,0,0,7);c.fill()
    c.fillStyle=k%4===2?'#3a241a':'#14100e';c.beginPath();c.ellipse(60,40,23,18,0,3.0,6.4);c.fill();c.fillRect(37,38,k%2?46:8,k%2?8:30)
    c.restore()
  }
})
function hoop(g,x,z){
  g.panel(x-.06,2.5,.12,1.5,z-.3,'#59656f')
  g.panel(x-.9,2.85,1.8,1.1,z,'#e8eef2');g.panel(x-.84,2.91,1.68,.98,z+.01,'#8fa6b566')
  g.line([[x-.3,3.02,z+.02],[x-.3,3.5,z+.02],[x+.3,3.5,z+.02],[x+.3,3.02,z+.02]],'#e8eef2',.05)
  g.line(Array.from({length:17},(_,i)=>[x+Math.cos(i*.3927)*.24,3.02,z+.3+Math.sin(i*.3927)*.24]),'#e4562c',.04)
  for(let i=0;i<7;i++)g.line([[x-.23+i*.077,3,z+.4],[x-.13+i*.043,2.6,z+.36]],'#ffffffb0',.018)
}
export function drawVenue(id,g){scenes[id](g)}
