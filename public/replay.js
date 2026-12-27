// Slow-motion replays. The last few seconds of every rally are kept as small
// pictures of the court, then played back when a point deserves another look.
const keep=10500       // how much of the rally to remember, in milliseconds
const pause=450       // let the shuttle land and the crowd react first
const lead=480,tail=420
const before=4,longest=7000 // shots shown before the last one, and their time limit
export const longRally=16
// Playback speeds: the last shot, the moment of a kill, the shots before, and the setup.
const pace=.7,crawl=.5,quick=.95,steady=.82
const people=['player','bot','partner','rival']
const plain=['match','doubles','teamGame','online','seat','names','server','friendSkin','friendRacket','loose','phase','fault','energy','claim','clock','feedback','watching','skin','racket']

const body=a=>a&&structuredClone({...a,level:undefined,feet:a.feet?.map(({x,z,i,lift,yaw})=>({x,z,i,lift,yaw}))})
export function snapshot(game,at){
  const s={at,replay:true,aim:{x:0,z:0},shot:null,score:[...game.score]}
  for(const k of plain)s[k]=game[k]
  s.p={...game.p}
  s.path=game.trail?.length?game.trail.map(([x,y,z])=>({x,y,z})):game.path.slice(Math.max(0,game.tick-9),game.tick+1)
  s.tick=s.path.length-1
  for(const k of ['player','bot'])s[k]=body(game[k])
  for(const k of ['partner','rival'])s[k]=game[k]&&{...game[k],player:body(game[k].player)}
  return s
}
const who=(s,k)=>k==='player'||k==='bot'?s[k]:s[k]?.player
// In-between pictures keep slow motion smooth.
function blend(a,b,t){
  if(typeof a==='number'&&typeof b==='number')return a+(b-a)*t
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return a
  if(Array.isArray(a))return a.length===b.length?a.map((v,i)=>blend(v,b[i],t)):a
  const out={}
  for(const k in a)out[k]=blend(a[k],b[k],t)
  return out
}
// A new stroke resets the arm, so never blend across that moment.
const same=(a,b)=>!a||!b||b.swing<=a.swing+.001
export function between(a,b,t){
  if(!b||t<=0)return a
  const out={...a,p:blend(a.p,b.p,t),clock:blend(a.clock,b.clock,t)}
  for(const k of people){
    const x=who(a,k),y=who(b,k)
    if(!x||!y||!same(x,y))continue
    const mixed=blend(x,y,t)
    out[k]=k==='player'||k==='bot'?mixed:{...a[k],player:mixed}
  }
  return out
}
// Find who hit it last, when, and whether they were in the air. A swing that
// missed is not a hit.
export function lastHit(frames){
  for(let i=frames.length-1;i>0;i--)for(const k of people){
    const a=who(frames[i-1],k),b=who(frames[i],k)
    if(a&&b&&!b.missed&&b.swing>a.swing+.05)return {i,k,air:b.jump>.045}
  }
  return null
}
// Every stroke in these pictures, oldest first.
export function strokesIn(frames){
  const out=[]
  for(let i=1;i<frames.length;i++){
    const hit=lastHit([frames[i-1],frames[i]])
    if(hit)out.push({at:frames[i].at,...heard(frames[i],hit)})
  }
  return out
}
// The same picture from the other end of the court. Everyone is stored from
// their own end, so the two sides simply trade places.
export function otherEnd(game,skins,rackets){
  const turn=p=>({...p,x:-p.x,z:-p.z,...(p.vx===undefined?{}:{vx:-p.vx,vz:-p.vz})})
  const seat=(game.online?game.seat||0:0)+1
  return {...game,watching:true,online:true,seat,player:game.bot,bot:game.player,partner:game.rival,rival:game.partner,
    skin:game.friendSkin??skins[1],racket:game.friendRacket??rackets[1],
    friendSkin:game.watching?game.skin:skins[0],friendRacket:game.watching?game.racket:rackets[0],
    score:[game.score[1],game.score[0]],server:1-game.server,p:turn(game.p),path:game.path.map(turn)}
}
// What the stroke in this picture sounds like, close to how it did live.
const force=[.66,.72,.33,.95] // clear, drive, drop, smash
function heard(frame,{k,air}){
  const stroke=who(frame,k).stroke??1
  return {x:frame.p.x,y:frame.p.y,stroke,air,power:force[stroke]}
}
export class Replay{
  constructor(){this.clear()}
  // A different game. Nothing recorded so far belongs to it.
  clear(){
    this.forget()
    this.landed=0
    this.ready=null
  }
  // The last rally is over.
  forget(){
    this.frames=[]
    this.waiting=this.active=false
    this.clip=null
    this.strokes=0
  }
  // Call once per drawn frame with the game as it stands.
  record(game,ms,on=true){
    // Matches only. Warm-ups and lessons just carry on.
    if(!on||!game.match||game.tutorial){if(this.frames.length||this.active||this.ready)this.clear();return}
    const done=game.phase==='rest'||game.phase==='over'
    // Nothing new happens while a replay is on, unless friends play on.
    if(this.active){if(!done)this.clear();return}
    if(!done&&game.phase!=='incoming'&&game.phase!=='outgoing'&&game.phase!=='cover'){
      // The next serve is here. Forget the last rally, but keep one picture
      // from before the serve so its swing can be found later.
      if(this.frames.length||this.clip)this.forget()
      this.landed=0
      this.ready=null
      if(game.phase==='serve'||game.phase==='receive')this.frames.push(snapshot(game,ms))
      return
    }
    if(!done&&this.landed)this.forget(),this.landed=0
    if(!this.landed||ms-this.landed<tail+120){
      this.frames.push(snapshot(game,ms))
      while(this.frames[0].at<ms-keep)this.frames.shift()
    }
    if(done&&!this.landed){
      this.landed=ms
      const clip=this.choose(game)
      if(game.phase==='over')this.clip=clip
      else this.ready=clip
    }
    if(!done&&this.frames.length>1&&lastHit(this.frames.slice(-2)))this.strokes++
    this.waiting=!!this.clip&&!this.active
    if(this.waiting&&ms-this.landed>=pause){this.active=true;this.waiting=false;this.time=this.clip.from;this.last=ms;this.began=ms}
  }
  // Whether the last point can be watched now. Each one is shown once.
  offer(game,ms){return !!this.ready&&!this.active&&game.phase==='rest'&&ms-this.landed>=pause}
  // False when this screen has nothing to show.
  play(game,ms){
    this.clip=this.ready
    this.ready=null
    this.active=!!this.clip
    if(this.active){this.time=this.clip.from;this.last=ms}
    return this.active
  }
  // Match point plays by itself. Every other point is offered.
  choose(game){
    const hit=lastHit(this.frames)
    if(!hit||/ · Time| serve/.test(game.feedback||''))return null
    const over=game.phase==='over'
    const ours=hit.k==='player'||hit.k==='partner',long=this.strokes>=longRally
    const contact=this.frames[hit.i].at,end=this.landed+tail
    const a=who(this.frames[hit.i],hit.k),turn=ours?1:-1,p=this.frames.findLast(f=>f.at<=this.landed)?.p||game.p
    const whose=game.watching?(game.names?.[hit.k]||'Player')+'’s ':hit.k==='player'?'Your ':hit.k==='partner'?'Your partner’s ':'Their '
    // The shots that set it up come first, then the last one in slow motion.
    const close=Math.max(this.frames[0].at,contact-lead)
    const strokes=strokesIn(this.frames).filter(s=>s.at<contact&&s.at>contact-longest).slice(-before)
    // The shot before the winner is half the story. It gets its own slow look.
    const setup=strokes.at(-1)?.at??close
    const from=strokes.length?Math.min(close,Math.max(this.frames[0].at,strokes[0].at-300)):close
    return {frames:this.frames,contact,end,close,setup,from,strokes,last:heard(this.frames[hit.i],hit),kill:!!game.smashed,struck:false,
      hitter:{x:a.x*turn,z:a.z*turn},land:{x:p.x,z:p.z},
      title:game.smashed?whose+(hit.air?'jump smash':'smash'):long?this.strokes+' shot rally':over?'Match point':game.watching?'Last point':game.server?'Their point':'Your point'}
  }
  stop(){this.active=this.waiting=false;this.clip=null}
  // The picture to draw now, or null once the replay has finished.
  view(ms){
    const {clip}=this,{frames}=clip
    const passed=Math.min(60,Math.max(0,ms-this.last))
    this.last=ms
    const near=Math.abs(this.time-clip.contact)<90
    // Ease from match speed into slow motion for the last shot.
    const slow=Math.max(0,Math.min(1,(this.time-clip.close+350)/350))
    const story=Math.max(0,Math.min(1,(this.time-clip.setup+450)/250))
    const easy=quick+(steady-quick)*story
    this.time+=passed*(clip.kill&&near?crawl:easy+(pace-easy)*slow)
    if(this.time>=Math.min(clip.end,frames.at(-1).at)){this.stop();return null}
    let i=frames.findIndex(f=>f.at>this.time)
    i=Math.max(1,i)
    const a=frames[i-1],b=frames[i]
    let hit=null
    if(clip.strokes[0]&&this.time>=clip.strokes[0].at)hit={...clip.strokes.shift(),last:false}
    else if(!clip.struck&&this.time>=clip.contact){
      clip.struck=true
      hit={...clip.last,last:true}
    }
    const done=(this.time-clip.from)/(clip.end-clip.from)
    return {game:between(a,b,(this.time-a.at)/Math.max(1,b.at-a.at)),hit,done,clip,time:this.time}
  }
}
