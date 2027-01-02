import {Practice,keys,aimKeys} from './public/practice.js'
import {receiverSpot,serverSpot} from './public/service.js'
import {scorePoint,pointWinner} from './public/modes.js'
import {dt,outside} from './public/physics.js'
import {restTime,skipTime,stand,holdFor} from './public/celebrate.js'
import {Remote,Flight,Skew,headStart,share,describe,strokeSound,ticksPerMs,moves,early,spare} from './public/netplay.js'
import {Foresight} from './public/foresight.js'
import {beginToss,counting,tossFor,tossSounds,elapsed} from './public/toss.js'
import {edge} from './public/stats.js'
import {advanceFeet,shoes} from './public/footwork.js'

const mirror=p=>({...p,x:-p.x,z:-p.z,vx:-p.vx,vz:-p.vz})
const controls=new Set([...aimKeys,...Object.keys(keys),'w','a','s','d',' ','shift'])

// Both athletes run in their own near-court coordinates. Only the receiver
// advances collision physics. The hitter remains free to recover.
export class Duel{
  constructor(stamina=true,beginner=false,away=[],lefty=[]){
    this.score=[0,0]
    this.server=0
    this.input=[new Set(),new Set()]
    this.events=[[],[]]
    this.games=[0,1].map(i=>{
      const g=new Practice(false,(kind,power,far,shot,x,y,jump)=>{
        this.events[i].push([kind,power,false,shot,x,y,jump])
        this.events[1-i].push([kind,power,true,shot,-x,y,jump])
      })
      g.stamina=stamina
      g.beginner=beginner
      g.duel=true
      g.player.lefty=!!lefty[i]
      return g
    })
    // Seats played on another device. Their owner decides their own contact.
    this.remote=new Map(away.map(i=>[i,new Remote(this.games[i])]))
    this.held=[new Set(),new Set()]
    this.fore=this.games.map(g=>new Foresight(g))
    // A hit that is about to happen: here, and on another device.
    this.told=this.soon=null
    this.skew=new Skew()
    this.turn=0
    this.wait=2.5
    this.over=false
    this.target=21
    this.rally=0
  }
  toss(first){beginToss(this,first)}
  // Give everyone what their character is good at.
  give(skins){this.games.forEach((g,i)=>{g.edge=edge(skins[i])})}
  // Straight on to the next serve.
  next(){
    if(this.over||!this.rally||this.wait<=skipTime||this.skipping)return false
    this.skipping=true
    this.wait=skipTime
    for(const g of this.games)g.hasten()
    return true
  }
  press(i,key,down){
    if(!controls.has(key))return
    if(down)this.held[i].add(key)
    else this.held[i].delete(key)
    if(this.over||(!this.rally&&this.wait>0))return
    if(this.serving&&i!==this.server)return
    const held=this.input[i],g=this.games[i],fore=this.fore[i]
    if(down&&!held.has(key)){held.add(key);if(!this.wait&&!g.fault&&!fore.press(key))g.press(key)}
    if(!down&&held.delete(key)&&!fore.sure)g.release(key)
  }
  serve(){
    this.wait=0
    this.skipping=false
    this.rally++
    this.serving=true
    this.turn++
    this.told=this.soon=null
    for(const fore of this.fore)fore.drop()
    this.flight=null
    this.flow=null
    this.missed=false
    for(const input of this.input)input.clear()
    const h=this.games[this.server],r=this.games[1-this.server]
    h.server=0
    h.score=[this.score[this.server],this.score[1-this.server]]
    const feet=r.player
    h.serve()
    h.bot=stand(feet,h.bot.x,h.bot.z)
    h.goal=null
    r.player=h.bot
    r.bot=h.player
    r.player.split=0
    r.player.poised=true
    r.hits=0
    r.stroke=''
    r.feedback='Friend serves'
    r.speed='–'
    r.phase='receive'
    r.fault=''
    r.shot=null
    r.netOnly=false
    r.p=mirror(h.p)
    r.path=[r.p]
    r.tick=0
    this.receiver=1-this.server
    for(const r of this.remote.values())r.place()
  }
  // `ahead` is how many steps before it happened the other side was told.
  pass(from,defend,service=false,ahead=0){
    this.receiver=1-from
    this.told=this.soon=null
    for(const fore of this.fore)fore.drop()
    const h=this.games[from],r=this.games[this.receiver]
    this.turn++
    this.missed=false
    this.flow=null
    let start=0
    if(this.remote.size){
      const flight=describe(h,service),away=this.remote.get(this.receiver)
      const skip=headStart(h.path,((away||this.remote.get(from))?.delay.ms||0)/2-ahead/ticksPerMs/(this.pace||1),this.pace)
      this.flight={...flight,by:from,skip}
      if(away)this.flow=new Flight(h.path,spare(away.delay.ms,this.pace||1,skip,ahead))
      else start=skip
    }
    this.silent=0
    if(service)this.keepRunning()
    r.fault=h.fault
    r.player.receiving=defend
    r.player.poised=h.player.poised=false
    r.bot=h.player
    r.player.split=0
    r.player.recovery=null
    r.phase='incoming'
    r.path=h.path.map(mirror)
    r.p=r.path[start]
    r.tick=start
    r.goal=null
    r.shot=null
    r.findGuide(service)
    r.guarded=service&&!h.serviceShort&&h.quality>=1
  }
  // Movement held through a serve or the end of a rally carries straight on.
  keepRunning(){
    for(const [i,held] of this.held.entries())
      for(const key of moves)if(held.has(key))this.input[i].add(key)
  }
  // Where each player waits for the next serve.
  spot(i){return (i===this.server?serverSpot:receiverSpot)(this.score[this.server]%2?-1:1)}
  rest(left){
    for(const [i,g] of this.games.entries()){
      const away=this.remote.get(i)
      if(away)away.puppet.step()
      else g.afterPoint(this.input[i],left?this.spot(i):null,left)
    }
  }
  step(){
    this.ticks=(this.ticks||0)+1
    if(this.over){this.rest(0);return}
    if(this.wait>0){
      if(this.rally)this.rest(this.skipping?this.wait:this.wait=holdFor(this.wait,this.games.map(g=>g.player)))
      const before=elapsed(this.wait)
      this.wait-=dt
      const cue=!this.rally&&this.first!==undefined&&tossSounds(before,elapsed(this.wait))
      if(cue)for(const i of [0,1])this.events[i].push([...cue,i===1,0,0,1])
      if(this.wait<=0)this.serve()
      return
    }
    const i=this.receiver,r=this.games[i],h=this.games[1-i]
    this.skew.step()
    if(this.serving){
      for(const a of this.remote.values())a.puppet.step()
      if(h.phase==='serve'){
        const away=this.remote.has(1-i)
        if(away)h.serveLeft-=dt/h.rate
        else h.chargeServe()
        // A remote serve may already be on its way here.
        if(h.serveLeft<=(away?-2.5:0)){
          this.serving=false
          h.player.serviceSide=0
          for(const g of this.games)g.drop()
          this.award(i,' · Time')
          return
        }
      }
      r.clock+=dt
      r.recoverEnergy()
      if(!this.remote.has(i)){r.player.split+=dt;advanceFeet(r.player,dt)}
      if(h.phase==='outgoing'){
        this.serving=false
        this.pass(this.server,h.serviceShort,true)
        if(h.serviceShort)r.netOnly=true
      }
      return
    }
    h.clock+=dt
    if(this.remote.has(1-i))this.remote.get(1-i).puppet.step()
    else{
      h.move(this.input[1-i])
      h.player.approach=null
    }
    if(this.flow){this.fly(i,h,r);return}
    const fore=this.fore[i],away=this.remote.get(1-i)
    fore.look(this.input[i],early(away?.delay.ms,this.pace||1))
    r.step(fore.keys||this.input[i])
    const ahead=fore.settle()
    if(ahead!==undefined){
      this.pass(i,r.player.stroke===3||r.player.stroke===2||r.player.stroke===1,false,ahead)
      return
    }
    this.told=fore.news?{...fore.news,by:i}:null
    h.tick=r.tick
    h.p=h.path[h.tick]
    if(r.phase==='rest')this.point(i,r)
  }
  point(i,r){
    const by=this.games[1-i]
    this.ended=r.fault||r.p.net||outside(r.p)?null:by.lastShot==='Serve'?4:by.player.stroke
    this.smashed=this.ended===3
    this.award(r.fault||pointWinner(true,r.p)===0?i:1-i,
      r.fault?' · '+r.fault+' serve':r.p.net?' · Net':outside(r.p)?' · Out':'')
  }
  award(winner,reason){
    if(reason){this.smashed=false;this.ended=null}
    this.server=winner
    this.over=scorePoint(this.score,this.server,this.target)
    for(const g of this.games)g.played=this.score[0]+this.score[1]
    for(const [j,g] of this.games.entries()){
      g.phase=this.over?'over':'rest'
      g.feedback=(j===this.server?'Your point':'Friend’s point')+reason
      g.jumpRequested=false
      this.input[j].clear()
    }
    if(!this.over)this.keepRunning()
    this.wait=restTime
  }
  // The receiver is on another device. Show the shuttle travelling there and
  // wait for their stroke or miss. A silent player loses the point in the end.
  fly(i,h,r){
    this.remote.get(i).puppet.step()
    r.clock+=dt
    const {flow}=this
    const {soon}=this
    if(soon){
      flow.meet({hit:soon.s.at,left:soon.left})
      if(soon.left--<=0||flow.at>=soon.s.at-.5){this.accept(soon.i,soon.s);return}
    }else flow.meet(this.remote.get(i).puppet.coming)
    flow.step()
    h.tick=r.tick=flow.tick
    h.p=flow.p
    r.p=mirror(h.p)
    if(!flow.done)return
    if(this.missed||(this.silent+=dt)>3){
      r.p=r.path.at(-1)
      this.point(i,r)
    }
  }
  // A guest reports what happened on their own court.
  answer(i,turn,s){
    if(!this.remote.has(i)||turn!==this.turn||this.over||this.wait>0)return false
    if(!s){
      if(this.serving||i!==this.receiver)return false
      this.missed=true
      this.flow.hurry()
      return true
    }
    if(s.service!==!!this.serving||i!==(this.serving?this.server:this.receiver))return false
    // It has not happened yet. Hold it until the shuttle is there.
    if(this.soon)return false
    const left=s.in-this.remote.get(i).delay.ms/2*ticksPerMs*(this.pace||1)
    if(left>0&&this.flow){this.soon={i,s,left};return false}
    return this.accept(i,s)
  }
  accept(i,s){
    const g=this.games[i],shown=this.skew.apply(this.games[1-i].p)
    this.remote.get(i).load(s)
    this.serving=false
    this.pass(i,s.service?s.short:s.stroke!==0,s.service,s.in)
    if(s.service&&s.short)this.games[1-i].netOnly=true
    this.skew.set(shown,this.games[1-i].p)
    const [kind,power]=strokeSound(s)
    this.events[1-i].push([kind,power,true,s.stroke,-g.p.x,g.p.y,s.jumped])
    return true
  }
  state(i){
    const g=this.games[i]
    const net=this.remote.has(i)
    const athlete=a=>net?share(a):({...a,level:undefined,sway:a.sway&&{x:a.sway.x,z:a.sway.z,stride:a.sway.stride},feet:shoes(a.feet)})
    return {target:this.target,spots:this.spot(i),wait:this.wait,skipping:!!this.skipping,edge:net?g.edge:undefined,turn:this.turn,flight:net?this.flight:undefined,next:net&&this.told||undefined,k:this.ticks||0,seat:i,who:{bot:1-i},player:athlete(g.player),bot:athlete(this.games[1-i].player),clock:g.clock,
      phase:g.phase,p:this.skew.apply(g.p),trail:g.path.slice(Math.max(0,g.tick-9),g.tick+1).map(({x,y,z})=>[x,y,z]),
      stamina:g.stamina,beginner:g.beginner,landing:g.phase==='incoming'?g.path.at(-1):undefined,
      spot:g.spot,smashIncoming:g.smashIncoming,netOnly:g.netOnly,pushable:g.pushable,reversible:g.reversible,floats:g.floats,serviceKey:g.serviceKey,charge:g.charge,serveAim:g.serveAim,serveNote:g.serveNote,fault:g.fault,energy:g.energy,
      shot:g.shot,aim:g.aim,guide:g.guide,locked:g.locked,moving:g.moving,putaway:g.putaway,loose:g.loose,sits:g.sits,smashed:this.smashed,ended:this.ended,
      serveLeft:this.games[this.server].serveLeft,
      stroke:g.stroke,lastShot:g.lastShot,feedback:g.feedback,speed:g.speed,
      score:[this.score[i],this.score[1-i]],server:Number(this.server!==i),
      toss:tossFor(this,i),countdown:counting(this),events:this.events[i].splice(0)}
  }
}
