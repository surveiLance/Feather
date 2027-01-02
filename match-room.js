import {Duel} from './duel.js'
import {TeamMatch,difficulties} from './public/teams.js'
import {readStroke,share,ticksPerMs,paces} from './public/netplay.js'
import {cleanName,firstSkin,roster,targets,validSkin} from './public/modes.js'
import {flip} from './public/toss.js'
import {venueIds} from './public/venues.js'
import {isRacket,validRacket} from './public/rackets.js'
import {restTime,skipTime} from './public/celebrate.js'
import {FinishVote} from './public/finale.js'

// Anyone can ask to watch a point again, in seconds. The next serve is only
// held once somebody has asked.
const answerTime=4,watchTime=20,cheerTime=.5,serveSoon=.4

// One roster for both transports. Seat parity determines the team.
// Stable participant IDs keep input ownership separate from court positions.
export class MatchRoom{
  constructor({stamina,beginner,stats,court,skin,racket,name,lefty,coop,listed,net,watch}){
    // Internet guests run their own player. On a local network the host can.
    this.net=net===true
    // Anyone browsing can watch, unless the host says otherwise.
    this.watch=this.net&&watch!==false
    this.stamina=stamina!==false
    this.beginner=beginner===true
    // Every character is good at something else, unless the host wants it even.
    this.stats=stats!==false
    this.court=venueIds.includes(court)?court:'arena'
    this.flip=flip
    this.target=21
    this.pace=1
    this.seats=[null,null,null,null]
    this.listed=listed===true
    this.coop=coop===true
    this.add(0,skin,undefined,racket,name,lefty)
    if(this.coop){
      this.configure(0,{slot:1,choice:'Normal'})
      this.configure(0,{slot:3,choice:'Normal'})
    }
  }
  add(id,skin,side,racket,name,lefty){
    if(!Number.isInteger(id)||id<0||id>3)return false
    const slots=side==='partner'?[2]:side==='opponent'?[1,3]:this.coop?[2,1,3]:[0,1,2,3]
    const slot=id===0?0:slots.find(i=>!this.seats[i])
    if(this.match||slot===undefined||this.seats[slot]||this.slot(id)>=0)return false
    this.seats[slot]={id,skin:validSkin(skin)?skin:firstSkin,racket:validRacket(racket),name:cleanName(name),lefty:lefty===true,ready:false}
    this.reset()
    return true
  }
  remove(id){
    const slot=this.slot(id)
    if(this.match||slot<=0)return false
    this.seats[slot]=null
    this.reset()
    return true
  }
  listing(code){
    if(!this.listed||this.match||!this.seats.includes(null))return null
    return {code,name:this.seats[0].name,partner:!this.seats[2],opponent:!this.seats[1]||!this.seats[3],
      bots:this.seats.filter(s=>s?.bot).length,players:this.humans().length,beginner:this.beginner}
  }
  slot(id){return this.seats.findIndex(s=>s&&!s.bot&&s.id===id)}
  humans(){return this.seats.filter(s=>s&&!s.bot)}
  reset(){for(const p of this.humans())p.ready=false;this.poll=this.ending=null;this.mix()}
  // No bot plays as somebody who is already on court.
  mix(){
    const used=new Set(this.humans().map(s=>s.skin))
    for(const seat of this.seats)if(seat?.bot){
      const from=roster.indexOf(seat.skin)
      seat.skin=[...roster.slice(from),...roster].find(i=>!used.has(i))
      used.add(seat.skin)
    }
  }
  get canStart(){return (!this.coop||!!this.seats[2])&&!!(this.seats[1]||this.seats[3])}
  status(id){
    return {type:'lobby',coop:this.coop,listed:this.listed,watch:this.watch,stamina:this.stamina,beginner:this.beginner,stats:this.stats,pace:this.pace,target:this.target,court:this.court,seats:this.seats,
      me:id,canStart:this.canStart,count:this.humans().length,ready:this.seats[this.slot(id)]?.ready}
  }
  // The host sets the match up. Any change asks everyone to ready up again.
  rules(id,{stamina,beginner,stats,target,court,watch,pace,coop}){
    if(this.match||id!==0)return false
    if(typeof coop==='boolean')this.arrange(coop)
    if(typeof stamina==='boolean')this.stamina=stamina
    if(typeof beginner==='boolean')this.beginner=beginner
    if(typeof stats==='boolean')this.stats=stats
    if(typeof watch==='boolean')this.watch=this.net&&watch
    if(targets.includes(target))this.target=target
    if(paces.includes(pace))this.pace=pace
    if(venueIds.includes(court))this.court=court
    this.reset()
    return true
  }
  // Against each other, or two friends on one team against two bots.
  arrange(coop){
    if(this.coop===coop)return
    this.coop=coop
    const [me,...others]=this.humans().sort((a,b)=>a.id-b.id),order=coop?[2,1,3]:[1,3,2]
    this.seats=[me,null,null,null]
    others.forEach((seat,i)=>{this.seats[order[i]]=seat})
    if(coop)for(const slot of [1,3])if(!this.seats[slot])this.configure(0,{slot,choice:'Normal'})
  }
  // Everyone picks their own name, character, racket and racket hand.
  look(id,{skin,racket,name,lefty}){
    const seat=this.seats[this.slot(id)]
    if(this.match||!seat)return false
    if(validSkin(skin)){seat.skin=skin;this.mix()}
    if(isRacket(racket))seat.racket=racket
    if(typeof name==='string')seat.name=cleanName(name)
    if(typeof lefty==='boolean')seat.lefty=lefty
    return true
  }
  // One entry point for lobby messages, shared by both transports.
  setup(id,m){
    return m.type==='setup'?this.configure(id,m):m.type==='rules'?this.rules(id,m):m.type==='look'&&this.look(id,m)
  }
  configure(id,{slot,choice}){
    if(this.match||![1,2,3].includes(slot))return false
    if(id!==0){
      const from=this.slot(id)
      if(choice!=='move'||from<=0||this.seats[slot])return false
      this.seats[slot]=this.seats[from]
      this.seats[from]=null
      this.reset()
      return true
    }
    const current=this.seats[slot]
    if(choice==='partner'&&slot!==2&&current&&!current.bot){
      this.seats[slot]=this.seats[2]
      this.seats[2]=current
    }else if(choice==='opponent'&&slot===2&&current&&!current.bot){
      const dest=[1,3].find(i=>!this.seats[i])??1
      this.seats[slot]=this.seats[dest]
      this.seats[dest]=current
    }else if(!current||current.bot){
      if(choice==='remove')this.seats[slot]=null
      else if(typeof choice==='string'&&Object.hasOwn(difficulties,choice)){
        this.seats[slot]={bot:choice,skin:current?.skin??roster[slot*5],racket:slot%3}
      }else return false
    }else return false
    this.reset()
    return true
  }
  ready(id){
    if(this.match&&!this.match.over||!this.canStart)return false
    const p=this.seats[this.slot(id)]
    if(!p)return false
    p.ready=true
    if(!this.humans().every(s=>s.ready))return false
    const singles=this.humans().length===2&&this.seats[1]&&!this.seats[2]&&!this.seats[3]
    const away=this.net?this.humans().filter(s=>s.id).map(s=>this.slot(s.id)):[]
    this.match=singles?new Duel(this.stamina,this.beginner,away,this.seats.map(s=>s?.lefty)):new TeamMatch(this.seats,this.stamina,this.beginner,away)
    // Smashes are a little slower between friends than against bots at home.
    for(const g of this.match.games)if(g)g.online=true
    this.match.target=this.target
    this.match.pace=this.pace
    if(this.stats)this.match.give(this.seats.map(s=>s?.skin))
    this.match.shown=this.watch
    this.match.toss(this.flip())
    this.reset()
    this.rally=this.polls=0
    this.asked=null
    this.last=performance.now()
    this.pending=0
    this.steps??=0
    return true
  }
  // After the last point anyone can bring the room back to the lobby, to
  // change teams, players or rules without a new invite.
  regroup(){
    if(!this.match?.over)return false
    this.match=null
    this.reset()
    return true
  }
  // Somebody left. Everyone else goes back to the lobby and keeps the room.
  abandon(){
    if(!this.match)return false
    this.match=null
    this.reset()
    return true
  }
  // Who has asked for a rematch so far.
  waiting(id){
    const people=this.humans(),ready=people.filter(p=>p.ready)
    return {type:'rematch',ready:ready.length,count:people.length,names:ready.filter(p=>p.id!==id).map(p=>p.name||'')}
  }
  press(id,key,down,charge){
    const slot=this.slot(id)
    if(slot<0||!this.match)return
    // Remote servers release against the meter they saw, a round trip ago.
    const g=this.match.games[slot]
    if(down!==true&&Number.isFinite(charge)&&g?.phase==='serve'&&g.serviceKey===key)
      g.charge=Math.min(g.charge,Math.max(0,g.charge-.35,charge))
    this.match.press(slot,key,down===true)
  }
  cheer(id,kind){
    const g=this.match?.games[this.slot(id)]
    return !!g&&g.cheer(kind)
  }
  // One update from a guest's own court. A stroke is repeated until the match
  // moves on, so a lost message only costs a moment.
  play(id,m){
    const slot=this.slot(id),{match}=this,remote=match?.remote.get(slot)
    if(!remote||!m)return false
    const {g}=remote
    // They may already be one hit further, when they were told about it early.
    if(m.turn===match.turn||m.turn===match.turn+1&&match.told||!match.serving&&m.turn===match.turn-1){
      remote.puppet.aim(m.me,remote.clock.late(m.k,match.ticks))
      if(Number.isFinite(m.energy))g.energy=Math.max(0,Math.min(100,m.energy))
      if(m.turn===match.turn&&g.phase==='incoming'&&[0,1,2,3].includes(m.shot))match.take?.(slot)
    }
    const act=m.act
    if(act?.kind==='miss')return match.answer(slot,act.turn,null)
    const stroke=act?.kind==='hit'&&act.turn===match.turn&&readStroke(act)
    return !!stroke&&match.answer(slot,act.turn,stroke)
  }
  // Key releases can be lost with a connection. Let go of everything, and
  // return a half-charged serve to the server instead of launching a fault.
  hold(){
    if(!this.match)return
    this.seats.forEach((seat,slot)=>{
      if(!seat||seat.bot)return
      this.match.input[slot].clear()
      const g=this.match.games[slot]
      if(g.phase==='serve'){g.serviceKey=null;g.charge=0}
    })
  }
  step(now){
    if(!this.match)return false
    this.pending+=Math.max(0,Math.min(100,now-this.last))*ticksPerMs*this.pace
    this.last=now
    while(this.pending>=1){
      if(this.match.over)this.finale()
      if(this.poll)this.count()
      const held=this.poll&&(this.poll.stage==='play'||this.match.wait<=serveSoon)
      if(held)this.match.rest(this.match.wait)
      else{this.match.step();this.review()}
      this.pending--
      this.steps++
    }
    return true
  }
  // The winners choose how the match ends. Bots go along with it.
  finale(){
    if(!this.ending){
      const [a,b]=this.match.score,side=a>b?0:1
      const team=this.seats.map((s,i)=>s&&i%2===side?i:-1).filter(i=>i>=0)
      this.ending=new FinishVote(team.filter(i=>!this.seats[i].bot),team.length)
    }
    this.ending.step(1/102/this.pace)
  }
  choose(id,kind){return !!this.ending?.vote(this.slot(id),kind)}
  // Whoever won the point decides when to play on. The others can ask them to.
  next(id){
    const m=this.match,slot=this.slot(id)
    if(slot<0||!this.canSkip())return false
    const ours=slot%2===m.server%2,people=this.seats.some((s,i)=>s&&!s.bot&&i%2===m.server%2)
    if(!ours&&people){this.asked??={slot,rally:m.rally};return true}
    this.poll=null
    return m.next()
  }
  // Not while somebody wants to see that again.
  canSkip(){
    const m=this.match
    return !!m&&!m.over&&!!m.rally&&m.wait>skipTime&&!m.skipping&&!(this.poll&&(this.poll.stage==='play'||[...this.poll.votes.values()].includes(true)))
  }
  skipView(id){
    if(!this.canSkip())return null
    const m=this.match,slot=this.slot(id),asked=this.asked?.rally===m.rally?this.asked.slot:-1
    const people=this.seats.some((s,i)=>s&&!s.bot&&i%2===m.server%2)
    return {ours:!people||slot%2===m.server%2,asked:asked>=0,mine:asked===slot,by:asked>=0?this.seats[asked].name:''}
  }
  // Offer a replay after every point.
  review(){
    const m=this.match
    if(m.over||!m.rally||!(m.wait>0)||this.rally===m.rally||m.wait>restTime-cheerTime)return
    this.rally=m.rally
    if(/ · Time| serve/.test(m.games[0].feedback))return
    this.poll={id:++this.polls,stage:'vote',left:m.wait-serveSoon,votes:new Map(),done:new Set()}
  }
  // Nobody asking costs no time. One request gives the others a moment to answer.
  count(){
    const {poll}=this,people=this.humans()
    // The room runs 102 steps in a second.
    poll.left-=1/102/this.pace
    if(poll.stage==='vote'){
      if(poll.left>0&&poll.votes.size<people.length)return
      const yes=[...poll.votes.values()].filter(Boolean).length
      if(yes>poll.votes.size-yes){poll.stage='play';poll.left=watchTime}
      else this.poll=null
    }else if(poll.left<=0||people.every(p=>poll.done.has(p.id))){
      this.poll=null
      // A moment to get ready for the serve.
      this.match.wait=Math.max(this.match.wait,1)
    }
  }
  // 'yes' or 'no' while voting, then 'done' once someone finished or skipped.
  vote(id,say){
    const {poll}=this
    if(!poll||this.slot(id)<0)return false
    if(poll.stage==='vote'&&(say==='yes'||say==='no')){
      if(say==='yes'&&![...poll.votes.values()].includes(true))poll.left=answerTime
      poll.votes.set(id,say==='yes')
    }
    else if(poll.stage==='play'&&say==='done')poll.done.add(id)
    else return false
    return true
  }
  ballot(id){
    const {poll}=this
    if(!poll)return null
    const votes=[...poll.votes.values()]
    return {id:poll.id,stage:poll.stage,left:Math.max(0,poll.left),yes:votes.filter(Boolean).length,voted:votes.length,
      count:this.humans().length,mine:poll.votes.get(id),done:poll.done.has(id)}
  }
  frame(id){return {type:'frame',state:{...this.match.state(this.slot(id)),pace:this.pace,poll:this.ballot(id),skip:this.skipView(id),finish:this.ending?.view()}}}
  // This match's line in the list of ongoing ones, the host's team first.
  row(code){
    const {match}=this
    if(!this.watch||!match||match.over)return null
    const team=side=>this.seats.map((s,i)=>s&&i%2===side&&(s.bot?'Bot':s.name||'Player '+(i+1))).filter(Boolean)
    return {code,a:team(0),b:team(1),score:[...match.score],target:match.target,court:this.court}
  }
  // What the stands see: the host's end of the court, with nothing of the
  // host's own controls. Sounds travel separately.
  audience(){
    const {match}=this,[me,foe]=this.seats,kept=match.events[0]
    // Reading a seat's view empties its sounds, and those belong to the host.
    match.events[0]=[]
    const s=match.state(0)
    match.events[0]=kept
    const seen=o=>o&&{bot:o.bot,skin:o.skin,racket:o.racket,player:share(o.player)}
    const {phase,p,turn,score,server,wait,toss,countdown,feedback,stroke,lastShot,smashed,ended,target,teamGame,doubles}=s
    return {pace:this.pace,phase,p:{x:p.x,y:p.y,z:p.z},turn,score,server,wait,toss,countdown,feedback,stroke,lastShot,smashed,ended,target,teamGame,doubles,
      flight:match.flight,player:share(s.player),bot:share(s.bot),partner:seen(s.partner),rival:seen(s.rival),
      skin:me.skin,racket:me.racket,friendSkin:s.friendSkin??foe?.skin,friendRacket:s.friendRacket??foe?.racket,
      lag:Math.round(match.remote.get(match.claim??match.receiver)?.delay.ms||0),poll:this.ballot(-1),finish:this.ending?.view()}
  }
  stage(){return {type:'begin',court:this.court,names:this.seats.map((s,i)=>s?.bot?'Bot':s?s.name||'Player '+(i+1):'')}}
  begin(id){
    const {skin,racket}=this.seats.find((s,j)=>s&&j%2!==this.slot(id)%2)
    return {type:'begin',skin,racket,court:this.court,names:this.seats.map(s=>s?.bot?'Bot':s?.name||'')}
  }
}
