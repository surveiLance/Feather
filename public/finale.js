// How a match ends. The last shot gets a moment to land, match point is played
// back, and the winners walk to the front for a finish they picked. The score
// only comes up once they have had their moment.
// Nothing here draws. arena.js films it and ceremony.js adds the lights.
export const pickAfter=700     // the choice opens, in milliseconds after the last point
export const sceneAfter=1500   // earliest moment the winners are shown
export const voteTime=10       // seconds an online room waits for its votes
const think=3500               // against bots, how long after the replay you can still choose
const arrive=900               // the camera settles before the show starts
export const meanwhile=2.4     // seconds spent on the losers before the score

const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const mix=(a,b,k)=>a+(b-a)*k

// ---- Moves on the podium ----
// Each finish says where a winner is at second `t` and what they are doing.
// `side` is -1 on the left of the picture, 1 on the right and 0 when alone.
const front=3,apart=.62,forever=99
// A routine is a list of [pose, until]. Every pose starts from its beginning,
// and the last one is held for as long as the score is up.
function routine(t,...list){
  let from=0
  for(const [i,[kind,until]] of list.entries()){
    if(t<until||i===list.length-1)return {kind,at:t-from,ends:until?until-from:forever}
    from=until
  }
}
const go=(t,time,from,to)=>{const k=clamp(t/time);return {x:mix(from[0],to[0],k),z:mix(from[1],to[1],k)}}
const leap=(t,from,speed)=>{const s=t-from;return s>0?Math.max(0,speed*s-4.9*s*s):0}
const swing=(t,wide,low)=>({turn:wide*Math.sin(t*.9),low})

export const finishes={
  laser:{name:'Last stand',team:1,card:['laser',1.7],seconds:5,fx:'laser',shout:[1,3.9],
    act:t=>({x:0,z:front,...routine(t,['laser',3.8],['raise'])})},
  siu:{name:'Siuuu',team:1,card:['siu',1.3],seconds:4.4,fx:'slam',hit:1.68,shout:[.1,1.7],
    act:t=>({...go(t,.72,[0,.7],[0,front]),jump:leap(t,1,3.35),...routine(t,['jog',.7],['siu',3.7],['raise'])}),
    shot:t=>({near:1.4-.52*ease((t-.4)/1.2),low:.7*(1-ease((t-2)/1.4))})},
  dance:{name:'Dance floor',team:1,card:['griddy',.5],seconds:5.4,fx:'disco',shout:[.4,3],
    act:t=>({x:0,z:mix(1.7,front,ease(t/2.5)),...routine(t,['griddy',2.7],['floss'])}),
    shot:t=>swing(t,.4,.3)},
  rock:{name:'Rock star',team:1,card:['guitar',1],seconds:5.2,fx:'fire',shout:[.9,3],
    act:t=>({x:0,z:front,...routine(t,['guitar'])}),
    shot:t=>swing(t+.5,.45,.75)},
  bow:{name:'Take a bow',team:1,card:['bow',1.2],seconds:4.8,fx:'roses',shout:[.8,2.7],
    act:t=>({x:0,z:front,...routine(t,['bow',2.4],['heart'])})},
  double:{name:'Double last stand',team:2,card:['laser',1.7],seconds:5,fx:'laser',shout:[1,3.9],
    act:(t,side)=>({x:side*.72,z:front,...routine(t,['laser',3.8],['raise'])})},
  bump:{name:'Chest bump',team:2,card:['bump',.36],seconds:4.6,fx:'slam',hit:1.22,shout:[.1,1.25],
    act:(t,side)=>{
      const x=t<1.22?mix(2.3,.17,clamp(t/1.22)):mix(.17,apart,ease((t-1.22)/.36))
      // Face to face for the bump, then both of them turn to the crowd.
      return {x:side*x,z:front,facing:side*1.38*(1-ease((t-1.5)/.35)),jump:leap(t,.92,2.9),
        ...routine(t,['jog',.85],['bump',2],['roar',3.55],['raise'])}
    },
    shot:t=>({near:1.2-.24*ease((t-.4)/.8),low:.65*(1-ease((t-1.8)/1.2))})},
  duet:{name:'Twin dance',team:2,card:['floss',.95],seconds:5.6,fx:'disco',shout:[.4,3],
    act:(t,side)=>({x:side*apart,z:mix(1.9,front,ease(t/2.4)),...routine(t,['griddy',2.7],['floss'])}),
    shot:t=>swing(t,.4,.3)},
  band:{name:'The band',team:2,card:['guitar',1],seconds:5.4,fx:'fire',shout:[.9,3],
    act:(t,side)=>({x:side*.7,z:front,...routine(t,[side<0?'guitar':'robot'])}),
    shot:t=>swing(t+.5,.45,.75)},
  star:{name:'Star of the match',team:2,card:['bow',1.2],seconds:5,fx:'roses',shout:[.7,2.7],
    // One takes the applause while the other one bows to them.
    act:(t,side,star)=>star?{x:side*.45,z:front+.15,...routine(t,['raise',1.1],['heart'])}:
      {x:side*.88,z:front-.3,facing:side*.9,...routine(t,['bow',2.4],['bow',4.8],['raise'])}}
}
export const optionsFor=winners=>Object.keys(finishes).filter(id=>finishes[id].team===(winners>1?2:1))
export const validFinish=(id,winners)=>typeof id==='string'&&optionsFor(winners).includes(id)

// Most votes win. Partners who disagree leave it to chance, and so does nobody
// choosing at all.
export function decide(votes,winners,random=Math.random){
  const options=optionsFor(winners),count=id=>votes.filter(v=>v===id).length
  const most=Math.max(...options.map(count)),best=options.filter(id=>count(id)===most)
  return best[Math.floor(random()*best.length)]
}
// The room's side of the vote: winners only, one vote each, and it can change
// until everyone has chosen. Bots never hold it up.
export class FinishVote{
  constructor(voters,winners,random=Math.random){
    this.voters=new Set(voters)
    this.winners=winners
    this.random=random
    this.votes=new Map()
    this.left=this.voters.size?voteTime:0
    this.chosen=null
    this.step(0)
  }
  vote(seat,kind){
    if(this.chosen||!this.voters.has(seat)||!validFinish(kind,this.winners))return false
    this.votes.set(seat,kind)
    // A moment to see what your partner picked.
    if(this.votes.size===this.voters.size)this.left=Math.min(this.left,.5)
    return true
  }
  step(seconds){
    if(this.chosen)return
    this.left-=seconds
    if(this.left<=0)this.chosen=decide([...this.votes.values()],this.winners,this.random)
  }
  view(){return {left:Math.max(0,this.left),chosen:this.chosen,votes:[...this.votes]}}
}
// The same thing as a stranger's match sends it.
export function readFinish(raw){
  if(!raw||typeof raw!=='object')return null
  const known=id=>typeof id==='string'&&Object.hasOwn(finishes,id)
  return {left:Number.isFinite(raw.left)?clamp(raw.left,0,voteTime):0,chosen:known(raw.chosen)?raw.chosen:null,
    votes:(Array.isArray(raw.votes)?raw.votes:[]).slice(0,4).filter(v=>Array.isArray(v)&&[0,1,2,3].includes(v[0])&&known(v[1]))}
}

// Who won and who lost, from where this screen stands. Partners keep the same
// places on everybody's screen.
export function sides(game){
  const won=game.score[0]>game.score[1],ours=game.partner?['player','partner']:['player'],theirs=game.rival?['bot','rival']:['bot']
  const seat=id=>id==='player'?game.seat||0:game.who?.[id]??0
  if(game.online)for(const team of [ours,theirs])team.sort((a,b)=>seat(a)-seat(b))
  return {won,winners:won?ours:theirs,losers:won?theirs:ours}
}

// One match's ending on this screen. It follows from the game alone.
export class Finale{
  constructor(random=Math.random){this.random=random;this.clear()}
  clear(){
    this.at=null
    this.team=this.scene=this.act=this.mine=this.chosen=this.shown=null
    this.skipped=this.done=this.mayPick=false
    this.now=this.quiet=this.chosenAt=0
  }
  get live(){return this.at!==null&&!this.done}
  get onstage(){return this.at!==null&&this.scene!==null}
  get count(){return this.team?.winners.length||1}
  // Can this screen still have a say?
  get picking(){return this.live&&!this.skipped&&this.mayPick&&!this.chosen&&this.now-this.at>=pickAfter}
  // The choice stays up for a moment, so you see what won.
  get panel(){return this.picking||this.live&&!this.skipped&&this.mayPick&&!!this.chosen&&this.now-this.chosenAt<900}
  // How far along a last stand is, for its sound.
  get stand(){return this.live&&this.act!==null&&finishes[this.chosen]?.fx==='laser'?(this.now-this.act)/1000:null}
  pick(id){
    if(!this.picking||!validFinish(id,this.count))return false
    this.mine=id
    return true
  }
  // Straight to the score. Only once the winners are out.
  skip(){
    if(!this.live||!this.onstage)return false
    this.skipped=true
    return true
  }
  // Call once per picture. `busy` while match point is being replayed.
  update(game,ms,busy=false){
    // Another match starts from nothing. Online every picture is a new object.
    if(this.at!==null&&(game?.online?!this.game?.online:this.game!==game))this.clear()
    this.game=game
    if(game?.phase!=='over'||!game.match||game.tutorial){if(this.at!==null)this.clear();return null}
    this.now=ms
    if(this.at===null){
      this.at=this.quiet=ms
      this.team=sides(game)
      this.mayPick=this.team.won&&!game.watching
      // Against bots you are always the star.
      this.star=this.count>1&&(game.online||!this.team.won)?(game.score[0]+game.score[1])%2:0
    }
    if(busy)this.quiet=ms
    const since=ms-this.at,any=()=>decide([],this.count,this.random)
    if(!this.chosen){
      if(game.online){
        // The room counts the votes. Without a word from it, carry on alone.
        const {chosen}=game.finish||{}
        this.chosen=validFinish(chosen,this.count)?chosen:since>(voteTime+4)*1000||this.skipped?any():null
      }else if(this.mayPick)this.chosen=this.mine||(this.skipped||!busy&&since>sceneAfter&&ms-this.quiet>think?any():null)
      else this.chosen=any()
      if(this.chosen)this.chosenAt=ms
    }
    if(busy||since<sceneAfter)return null
    this.scene??=ms
    if(this.chosen&&this.act===null&&ms-this.scene>=arrive)this.act=ms
    const {seconds}=finishes[this.chosen]||{},whole=seconds+meanwhile
    if(this.skipped&&!this.done)this.act=ms-whole*1000
    const t=this.act===null?0:(ms-this.act)/1000
    if(this.act!==null&&(t>=whole||this.skipped)&&!this.done){this.done=true;this.shown=ms}
    return {id:this.act===null?null:this.chosen,t,since:(ms-this.scene)/1000,out:this.done?(ms-this.shown)/1000:-1,
      cut:this.act!==null&&!this.done&&t>=seconds?t-seconds:-1,
      winners:this.team.winners,losers:this.team.losers,star:this.star}
  }
  // How much of the choice is left, from 1 down to 0.
  left(game){
    if(this.chosen)return 0
    if(game.online)return clamp((game.finish?.left??voteTime)/voteTime)
    return this.now-this.quiet<60?1:clamp(1-(this.now-this.quiet)/think)
  }
}
// ---- And the other side ----
// Every finish happens to the losers too. They get the last shot to themselves
// before the score comes up. `end` is when that shot starts.
const gags={
  // Caught in the beam. They stand there smoking, blink, and only then go over.
  laser(t,{side,end,many}){
    const hit=many||side<0?1.42:1.98
    return t<hit?{kind:'slump',at:.6+t}:{kind:'zapped',at:t-hit,burnt:t-hit,topple:t-end-.95}
  },
  // The landing throws them in the air. Then they get up on their knees and give up.
  slam(t,{side,i,end,hit}){
    const up=hit+.07+i*.08,air=2*3.3/9.8,quit=t-end-.25
    if(quit>0)return {x:side*1.5,kind:'surrender',at:quit+.3}
    return {x:side*1.5,jump:leap(t,up,3.3),...(t<up?{kind:'slump',at:.6+t}:t<up+air?{kind:'flail',at:t-up}:{kind:'splat',at:t-up-air})}
  },
  // They cannot help joining in, until they notice everybody looking.
  disco:(t,{i,end})=>routine(t,['slump',1+i*.5],['chicken',end+1.15],['oh']),
  // Too close to the flames.
  fire(t,{side,i}){
    const u=t-.55-i*.25
    if(u<0)return {kind:'slump',at:.6+t}
    const lap=u/1.15,k=lap%2,dir=(k<1?-1:1)*side
    return {x:side*1.9*(k<1?1-2*k:2*k-3),facing:-dir*1.3,kind:'panic',at:u,fire:u}
  },
  // Surely all of this is for them.
  roses:(t,{end})=>routine(t,['slump',.7],['thanks',3.1],['thanks',end+.05],['oh',end+1.15],['cry'])
}
export function suffer({id,t,since,losers,winners},i){
  const side=losers.length>1&&!i?-1:1,spot={x:side*1.9,z:.8,tumble:side,ends:forever}
  if(!id)return {...spot,kind:'slump',at:.6+since}
  const {fx,hit,seconds:end}=finishes[id],g=gags[fx](t,{side,i,end,hit,many:winners.length>1})
  return {...spot,...g,ends:g.ends??forever}
}
// Where winner `i` stands and what they do in this picture.
export function perform({id,t,since,star,winners},i){
  const n=winners.length,side=n>1?i?1:-1:0
  // Catching their breath and pumping a fist until the finish is known.
  if(!id)return {x:side*apart,z:front,kind:'pump',at:(since+i*.7)%1.9,ends:1.55}
  return finishes[id].act(t,side,i===star)
}
export const filmed=({id,t})=>({near:1,low:.2,turn:0,...(id&&finishes[id].shot?.(t))})
