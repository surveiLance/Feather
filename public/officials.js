// The people who run a match: umpire, line judges and scorekeeper. They stand
// in court space, watch the shuttle and signal how each point ended.
import {pointAt} from './toss.js'
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const umpireShirt=['#141a2b','#2b3654','#1a2136']
const judgeShirt=['#5e2331','#a5475a','#722c3c']
const trousers=['#10141f','#262d3f','#151a27']
const metal=['#4c5b6d','#9fb0c0','#5d6d80']

// Everyone in a hall shares the same umpire, so the far team sees them on the
// other side. Offline the umpire is always on the right.
export const umpireSide=game=>game.online&&(game.seat||0)%2?-1:1
export function officials(game){
  const side=umpireSide(game)
  return [
    {id:'back-left',role:'line',x:-3.45,z:-7.75,face:[.25,1],hair:'#20160f',skin:'#c98f66'},
    {id:'back-right',role:'line',x:3.45,z:-7.75,face:[-.25,1],hair:'#0e0d10',skin:'#e0ab80'},
    {id:'side',role:'line',x:side*4.35,z:3.3,face:[-side,-.12],hair:'#33211a',skin:'#b77b52'},
    {id:'score',role:'score',x:-side*4.7,z:-1.5,face:[side*.35,1],hair:'#15110f',skin:'#d9a077'},
    {id:'umpire',role:'umpire',x:side*4.2,z:0,face:[-side,.18],hair:'#26262b',skin:'#cf9569'}
  ]
}
// What each official is showing right now.
export function signals(game,people=officials(game)){
  const out={}
  const pointed=game.toss?.t>=pointAt
  if(pointed||game.phase==='rest'||game.phase==='over'){
    const them=pointed?game.toss.first:game.phase==='over'?game.score[1]>game.score[0]:game.server
    out.umpire=them?'far':'near'
  }
  const feedback=game.feedback||''
  if(game.phase!=='rest'||/ · Net| · Time| serve/.test(feedback))return out
  // The line judge closest to where the shuttle landed makes the call.
  const near=people.filter(o=>o.role==='line')
    .sort((a,b)=>Math.hypot(a.x-game.p.x,a.z-game.p.z)-Math.hypot(b.x-game.p.x,b.z-game.p.z))[0]
  out[near.id]=feedback.includes(' · Out')?'out':'in'
  return out
}
const raised={}
// `cast` can draw someone differently, for whatever is happening to them.
export function drawOfficials(c,project,game,chair,seen,cast){
  const people=officials(game),calls=signals(game,people)
  for(const o of people){
    if(seen&&!seen(o))continue
    const call=calls[o.id]
    const r=raised[o.id]||(raised[o.id]={t:0,call:''})
    if(call)r.call=call
    r.t+=((call?1:0)-r.t)*.16
    const paint=to=>official(to,project,o,game,r,o.role==='umpire'&&chair||metal)
    if(cast)cast(c,o,paint,o.role!=='line')
    else paint(c)
  }
}
function official(c,project,o,game,{t,call},wood){
  const size=Math.hypot(...o.face),f=o.face.map(v=>v/size)
  const high=o.role==='umpire'?1.12:0
  // Right, up and forward from the seat, in metres.
  const at=(r,u,d)=>[o.x-f[1]*r+f[0]*d,u,o.z+f[0]*r+f[1]*d]
  const map=p=>project(...p)
  const [gx,gy]=map(at(0,0,0)),s=map([o.x+1,0,o.z])[0]-gx
  let rim=false
  const solid=draw=>{rim=true;draw();rim=false;draw()}
  const bone=(a,b,w,colors)=>{
    const [x,y]=map(a),[u,v]=map(b),angle=Math.atan2(v-y,u-x),half=(w+(rim?.022:0))*s
    c.lineCap='round';c.lineWidth=half*2
    if(rim)c.strokeStyle='#0a1422'
    else{
      const g=c.createLinearGradient(x+Math.sin(angle)*half,y-Math.cos(angle)*half,x-Math.sin(angle)*half,y+Math.cos(angle)*half)
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
      c.strokeStyle=g
    }
    c.beginPath();c.moveTo(x,y);c.lineTo(u+.01,v);c.stroke()
  }
  c.save()
  c.fillStyle='#00182d55';c.beginPath();c.ellipse(gx,gy,.44*s,.16*s,0,0,7);c.fill()
  // Chair. The umpire's is tall, with a ladder and a small step for the feet.
  const seat=high+.44
  solid(()=>{
    for(const [r,d] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      const spread=high?.30:.2
      bone(at(r*spread,.02,d*spread),at(r*.2,seat,d*.2),.02,wood)
    }
    if(high){
      for(const u of [.32,.64,.96])bone(at(-.27,u,.27-u*.05),at(.27,u,.27-u*.05),.016,wood)
      bone(at(-.2,high+.04,.42),at(.2,high+.04,.42),.028,wood)
    }
    bone(at(-.2,seat,0),at(.2,seat,0),.05,wood)
    bone(at(0,seat,-.17),at(0,seat,.17),.05,wood)
    bone(at(-.18,seat+.42,-.22),at(.18,seat+.42,-.22),.04,wood)
  })
  const shirt=o.role==='umpire'?umpireShirt:judgeShirt
  const flesh=[o.skin,'#f0c39c',o.skin]
  const hips=at(0,seat+.10,-.03),chest=at(0,seat+.50,-.05)
  for(const r of [-1,1])solid(()=>{
    const knee=at(r*.10,seat+.10,.38),foot=at(r*.11,high+.07,.42)
    bone(at(r*.08,seat+.10,0),knee,.07,trousers)
    bone(knee,foot,.055,trousers)
    bone(foot,at(r*.11,high+.05,.52),.045,['#d9e0e6','#fff','#c2cbd2'])
  })
  solid(()=>bone(hips,chest,.155,shirt))
  // Arms rest on the knees until there is something to call.
  for(const r of [-1,1]){
    const shoulder=at(r*.17,seat+.55,-.04)
    let hand=at(r*.13,seat+.19,.30),elbow=at(r*.25,seat+.30,.10)
    let to=null
    if(call==='out')to=at(r*.74,seat+.62,.08)
    else if(call==='in'&&r===1)to=at(.20,seat+.05,.62)
    else if(call==='near'||call==='far'){
      // The arm nearest the winners goes up towards their end of the court.
      const end=call==='near'?1:-1
      if((at(r,0,0)[2]-o.z)*end>0)to=[o.x+f[0]*.12,seat+.80,o.z+end*.72]
    }
    if(to){hand=mix(hand,to,t);elbow=mix(elbow,mix(shoulder,to,.5),t)}
    solid(()=>{
      bone(elbow,hand,.036,flesh)
      bone(hand,hand,.046,flesh)
      bone(shoulder,elbow,.056,shirt)
    })
  }
  // Heads follow the shuttle.
  const head=at(0,seat+.83,0),[hx,hy]=map(head)
  const p=game.p||{x:0,z:0}
  let look=[p.x-o.x,p.z-o.z]
  const far=Math.hypot(...look)||1
  look=look.map((v,i)=>.5*v/far+.5*f[i])
  const turn=look[0]*.052*s,open=Math.max(0,.35+look[1])
  solid(()=>bone(at(0,seat+.62,-.03),head,.045,flesh))
  const oval=(x,y,w,h,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,w*s,h*s,0,0,7);c.fill()}
  oval(hx,hy,.127,.152,'#0a1422')
  oval(hx,hy,.112,.137,o.hair)
  c.save()
  c.beginPath();c.ellipse(hx,hy,.112*s,.137*s,0,0,7);c.clip()
  oval(hx+turn*1.1,hy+(.10-.055*open)*s,.098,.118,o.skin)
  c.fillStyle='#1a1312'
  if(open>.1)for(const i of [-1,1]){c.beginPath();c.arc(hx+turn*1.5+i*.036*s,hy+.028*s,.0125*s,0,7);c.fill()}
  c.restore()
  if(o.role==='score')board(c,map,o,game,s)
  c.restore()
}
// A flip scoreboard on a small table. It always reads your score first.
function board(c,map,o,game,s){
  const z=o.z+.72
  const [x,y]=map([o.x,.60,z]),[,floor]=map([o.x,0,z])
  c.fillStyle='#00182d44';c.beginPath();c.ellipse(x,floor,.62*s,.12*s,0,0,7);c.fill()
  c.strokeStyle='#0a1422';c.lineWidth=.06*s
  for(const i of [-1,1]){c.beginPath();c.moveTo(x+i*.44*s,y);c.lineTo(x+i*.48*s,floor);c.stroke()}
  c.fillStyle='#0a1422';c.fillRect(x-.57*s,y-.03*s,1.14*s,.12*s)
  c.fillStyle='#2b5c86';c.fillRect(x-.55*s,y-.01*s,1.10*s,.08*s)
  const w=.36*s,h=.44*s,top=y-.03*s-h
  c.fillStyle='#0a1422';c.fillRect(x-w-.06*s,top-.05*s,2*w+.12*s,h+.07*s)
  c.textAlign='center';c.textBaseline='middle';c.font=.40*s+'px Title'
  for(const i of [0,1]){
    const left=x+(i?.02*s:-w-.02*s)
    c.fillStyle=i?'#f4f7f8':'#d92d26';c.fillRect(left,top,w,h)
    c.fillStyle=i?'#0a1a2c':'#fff';c.fillText(String(game.score?.[i]??0),left+w/2,top+h*.55)
    c.fillStyle='#0a142233';c.fillRect(left,top+h/2,w,Math.max(1,.012*s))
  }
}
