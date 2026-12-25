// Slow-motion replays. The last few seconds of every rally are kept as small
// pictures of the court, then played back when a point deserves another look.
const keep=3400       // how much of the rally to remember, in milliseconds
const pause=450       // let the shuttle land and the crowd react first
const lead=480,tail=260
export const longRally=16
const gap=2           // points between replays during a match
const pace=.42,crawl=.2
const people=['player','bot','partner','rival']
const plain=['match','doubles','teamGame','online','seat','names','server','friendSkin','friendRacket','loose','phase','fault','energy','claim','clock','feedback']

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
// Find who hit it last, when, and whether they were in the air.
export function lastHit(frames){
  for(let i=frames.length-1;i>0;i--)for(const k of people){
    const a=who(frames[i-1],k),b=who(frames[i],k)
    if(a&&b&&b.swing>a.swing+.05)return {i,k,air:b.jump>.045}
  }
  return null
}
export class Replay{
  constructor(){this.clear()}
  clear(){
    this.frames=[];this.live=this.since=0
    this.waiting=this.active=false
    this.clip=null
    this.strokes=0
  }
  // Call once per drawn frame with the game as it stands.
  record(game,ms,on=true){
    if(!on||!game.match||game.tutorial){if(this.frames.length||this.active)this.clear();return}
    const done=game.phase==='rest'||game.phase==='over'
    if(!done&&game.phase!=='incoming'&&game.phase!=='outgoing'&&game.phase!=='cover'){
      // The next serve is here. Forget the last rally, but keep one picture
      // from before the serve so its swing can be found later.
      if(this.frames.length||this.clip)this.clear()
      this.landed=0
      if(game.phase==='serve'||game.phase==='receive')this.frames.push(snapshot(game,ms))
      return
    }
    if(!done&&this.landed)this.clear(),this.landed=0
    if(!this.landed||ms-this.landed<tail+120){
      this.frames.push(snapshot(game,ms))
      while(this.frames[0].at<ms-keep)this.frames.shift()
    }
    if(done&&!this.landed){
      this.landed=ms
      this.points=(this.points??gap)+1
      this.clip=this.choose(game)
      if(this.clip&&game.phase==='rest')this.points=0
    }
    if(!done&&this.frames.length>1&&lastHit(this.frames.slice(-2)))this.strokes++
    this.waiting=!!this.clip&&!this.active
    if(this.waiting&&ms-this.landed>=pause){this.active=true;this.waiting=false;this.time=this.clip.from;this.last=ms;this.began=ms}
  }
  // The room voted to watch it again. False when this screen has nothing to show.
  play(game,ms){
    this.clip=this.choose(game,true)
    this.active=!!this.clip
    if(this.active){this.time=this.clip.from;this.last=ms}
    return this.active
  }
  // Every match-winning rally, your side's jump smash kills and long rallies
  // that you win. Between friends online, the room votes instead.
  choose(game,asked=false){
    const hit=lastHit(this.frames)
    if(!hit||/ · Time| serve/.test(game.feedback||''))return null
    const over=game.phase==='over'
    const ours=hit.k==='player'||hit.k==='partner',long=this.strokes>=longRally
    if(!over&&!asked&&(game.online||game.server||this.points<=gap||!(game.smashed&&hit.air&&ours||long)))return null
    const contact=this.frames[hit.i].at,end=this.landed+tail
    const a=who(this.frames[hit.i],hit.k),turn=ours?1:-1,p=this.frames.findLast(f=>f.at<=this.landed)?.p||game.p
    const whose=hit.k==='player'?'Your ':hit.k==='partner'?'Your partner’s ':'Their '
    return {contact,end,from:Math.max(this.frames[0].at,contact-lead,this.landed-2300),kill:!!game.smashed,struck:false,
      hitter:{x:a.x*turn,z:a.z*turn},land:{x:p.x,z:p.z},
      title:game.smashed?whose+(hit.air?'jump smash':'smash'):long?this.strokes+' shot rally':over?'Match point':''}
  }
  stop(){this.active=this.waiting=false;this.clip=null}
  // The picture to draw now, or null once the replay has finished.
  view(ms){
    const {clip,frames}=this
    const passed=Math.min(60,Math.max(0,ms-this.last))
    this.last=ms
    const near=Math.abs(this.time-clip.contact)<90
    this.time+=passed*(clip.kill&&near?crawl:pace)
    if(this.time>=Math.min(clip.end,frames.at(-1).at)){this.stop();return null}
    let i=frames.findIndex(f=>f.at>this.time)
    i=Math.max(1,i)
    const a=frames[i-1],b=frames[i]
    const hit=!clip.struck&&this.time>=clip.contact
    if(hit)clip.struck=true
    const done=(this.time-clip.from)/(clip.end-clip.from)
    return {game:between(a,b,(this.time-a.at)/Math.max(1,b.at-a.at)),hit,done,clip,time:this.time}
  }
}
