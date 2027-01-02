import {Practice,keys,aimKeys} from './practice.js'
import {dt,outside} from './physics.js'
import {botServe,receiverSpot,serverSpot} from './service.js'
import {athlete,leapTo,pushOff,takeoff} from './opponent.js'
import {Attack} from './attack.js'
import {scorePoint} from './modes.js'
import {restTime,skipTime,walkTime,readyTime,react,stand,holdFor} from './celebrate.js'
import {Remote,Flight,Skew,headStart,share,describe,strokeSound,ticksPerMs,moves,early,spare} from './netplay.js'
import {Foresight} from './foresight.js'
import {beginToss,counting,tossFor,tossSounds,elapsed} from './toss.js'
import {edge} from './stats.js'
import {Legs} from './legs.js'
import {advanceFeet,shoes} from './footwork.js'

const mirror=p=>({...p,x:-p.x,z:-p.z,vx:-p.vx,vz:-p.vz})
const controls=new Set([...Object.keys(keys),...aimKeys,'w','a','s','d',' ','shift'])
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const full=a=>({...a,level:undefined,sway:a.sway&&{x:a.sway.x,z:a.sway.z,stride:a.sway.stride},feet:shoes(a.feet)})
export const difficulties={
  // `lob` is how much of a singles clear's height is left in doubles. `leap` is how
  // often one that flies past is taken with a jump to that side.
  Easy:{lob:.5,delay:.29,speed:3.5,attack:.05,drive:.3,spread:.6,punish:0,steady:1.25,skill:.45,hop:0},
  Normal:{delay:.18,speed:4.5,attack:.13,drive:.32,spread:.82,punish:0,steady:1,skill:.75,hop:0},
  Hard:{delay:.095,speed:5.15,attack:.56,drive:.55,spread:1,punish:.8,steady:.75,skill:.95,hop:.3},
  Pro:{delay:.045,speed:5.8,attack:.62,drive:.6,spread:1,punish:.92,steady:.5,skill:1,hop:.45,leap:.4},
  Legend:{delay:.03,speed:6.15,attack:.74,drive:.6,spread:1,punish:.92,steady:.28,skill:1,hop:.45,leap:.55,tough:1}
}

// Seats 0 and 2 play together, as do 1 and 3. Each seat simulates movement
// in near-court coordinates. Both receivers see the same immutable flight.
export class TeamMatch{
  constructor(seats,stamina=true,beginner=false,away=[]){
    this.seats=seats
    this.ids=[0,1,2,3].filter(i=>seats[i])
    this.teams=[0,1].map(t=>this.ids.filter(i=>i%2===t))
    this.doubles=this.ids.length>2
    // Half of a doubles rally is somebody else's, so your own half counts for more.
    this.share=this.doubles?1.5:1
    this.score=[0,0]
    this.server=0
    this.rally=0
    this.over=false
    this.target=21
    this.wait=2.5
    this.events=seats.map(()=>[])
    this.input=seats.map(()=>new Set())
    this.games=seats.map((seat,i)=>{
      if(!seat)return null
      const g=new Practice(false,(kind,power,far,shot,x,y,jump)=>{
        for(const j of this.ids){
          if(this.seats[j].bot)continue
          const away=i%2!==j%2
          this.events[j].push([kind,power,away,shot,away?-x:x,y,jump])
        }
      })
      // The choice is about the people. Bots get tired either way.
      g.stamina=stamina||!!seat.bot
      g.beginner=beginner
      g.duel=true
      g.doubles=this.doubles
      g.cpu=seat.tune||difficulties[seat.bot]
      g.moveAssist=!!g.cpu
      if(g.cpu){
        g.legs=new Legs(0,g.cpu.tough)
        g.legs.effort*=this.share
        g.fit=g.cpu
        const attack=new Attack()
        // The other side sees everything turned around, so left is right.
        g.finish=(from,clean)=>attack.pick({from,clean,doubles:this.doubles,skill:g.cpu.skill,
          rivals:this.teams[1-i%2].map(j=>this.games[j].player).map(a=>({x:-a.x,z:a.z,vx:-a.vx}))})
      }
      g.player=athlete(i<2?.85:-.85,i<2?3:4.7)
      g.player.lefty=!!seat.lefty
      return g
    })
    // Seats played on another device. Their owner decides their own contact.
    this.remote=new Map(away.map(i=>[i,new Remote(this.games[i])]))
    this.fore=this.games.map(g=>new Foresight(g))
    // A hit that is about to happen: here, and on another device.
    this.told=this.soon=null
    this.held=seats.map(()=>new Set())
    this.skew=new Skew()
    this.turn=0
    this.missed=new Set()
  }
  toss(first){beginToss(this,first)}
  // Give everyone what their character is good at. For bots it shapes how they
  // move and choose as well.
  give(skins){
    for(const i of this.ids){
      const g=this.games[i],e=g.edge=edge(skins[i])
      if(!g.cpu)continue
      const {delay,speed,attack,drive,steady,hop}=g.cpu
      g.cpu={...g.cpu,delay:delay*(1-.1*e.speed-.03*e.defense),speed:speed*(1+.06*e.speed),attack:attack*(1+.08*e.power),
        drive:drive*(1+.15*e.power+.15*e.speed),steady:steady*(1-.16*e.touch-.08*e.defense),hop:hop*(1+.3*e.power)}
      g.fit=g.cpu
      g.legs.effort=new Legs(e.stamina,g.cpu.tough).effort*this.share
    }
  }
  // Straight on to the next serve.
  next(){
    if(this.over||!this.rally||this.wait<=skipTime||this.skipping)return false
    this.skipping=true
    this.wait=skipTime
    for(const i of this.ids)this.games[i].hasten()
    return true
  }
  press(i,key,down){
    if(!controls.has(key))return
    if(down)this.held[i].add(key)
    else this.held[i].delete(key)
    if(this.over||(!this.rally&&this.wait>0)||!this.games[i])return
    const g=this.games[i],held=this.input[i]
    if(!down){
      if(held.delete(key)&&!this.fore[i].sure)g.release(key)
      return
    }
    if(held.has(key)||this.serving&&this.server!==i)return
    held.add(key)
    if(this.wait||g.fault||g.phase==='cover'||this.fore[i].press(key))return
    if(g.phase==='incoming'&&(key in keys||g.easy&&key===' '))this.take(i)
    g.press(key)
  }
  // How hard this shuttle is for a player. The lowest in a pair takes it.
  // `asked` means they pressed a shot, so where they stand decides it.
  burden(i,asked=false){
    const g=this.games[i],m=this.games[i^2],a=g.player,b=m?.player
    let cost=distance(a,g.guide)+(g.cpu?.delay||.1)*2
    if(!m)return cost
    const human=!g.cpu&&!!m.cpu
    // Whoever is up at the net stays there. A partner covers behind them.
    if(g.guide.z>3.9&&a.z<3.1&&(b.z>a.z+.5||human&&b.z>a.z-.9))cost+=2
    // Both back corners are a bot partner's, even once you drift off the net.
    else if(human&&!asked&&g.guide.z>3.9&&a.z<4.4&&b.z>a.z-.9)cost+=2
    if(g.guide.z<2.9&&a.z>b.z+.8)cost+=.8
    // A bot leaves the fun of a loose one to a player who can reach it.
    if(g.loose&&g.cpu&&!m.cpu)cost+=1.1
    return cost
  }
  // A bot partner leaves the shuttle to a player who goes for it, but keeps
  // running when they are clearly the one in position.
  take(i){
    const mate=this.games[i^2]
    if(!mate?.cpu||this.claim===i)return
    if(this.eligible.includes(i^2)&&this.burden(i,true)>this.burden(i^2)+.4)return
    this.claim=i
    this.offered=true
    mate.shot=null
    mate.player.approach=null
    this.input[i^2].clear()
  }
  // You are not going for a deep one, so a bot partner chases it instead.
  handOver(){
    const i=this.claim,g=this.games[i],mate=this.games[i^2]
    if(this.offered||g.cpu||!mate?.cpu||this.flow||this.elapsed<.3)return
    this.offered=true
    if(!this.eligible.includes(i^2)||g.phase!=='incoming'||g.shot!==null||g.beginner||g.moveAssist||g.guide.z<3)return
    const left=distance(g.player,g.guide)
    if(left<.9||left<this.gap-.3||distance(mate.player,g.guide)>left+2.5)return
    this.claim=i^2
    this.planBot()
    if(this.plan)this.plan.delay=this.elapsed
  }
  keepRunning(){
    for(const [i,held] of this.held.entries())
      for(const key of moves)if(held.has(key))this.input[i].add(key)
  }
  // Where each player waits for the next serve.
  spot(i){
    const t=this.server%2,parity=this.score[t]%2,sign=parity?-1:1
    const others=this.teams[1-t]
    if(i===this.server)return serverSpot(sign,this.doubles)
    if(i===others[parity%others.length])return receiverSpot(sign,this.doubles)
    return {x:-sign*1.02,z:i%2===t?4.88:4.52}
  }
  // Winning partners come together, everyone reacts, then they take positions.
  rest(left){
    for(const i of this.ids){
      const g=this.games[i],away=this.remote.get(i)
      if(away){away.puppet.step();continue}
      const mate=this.games[i^2]?.player
      let cover=null
      if(g.cpu&&mate&&g.celebrates&&(!left||left>walkTime)){
        const side=g.player.x<mate.x?-1:1
        const human=!this.games[i^2].cpu
        const x=human?mate.x:(g.player.x+mate.x)/2-side*.05
        cover={x:clamp(x+side*(human?.95:.47),-2.7,2.7),z:human?mate.z:(g.player.z+mate.z)/2}
      }else if(g.cpu)cover={x:g.player.x,z:g.player.z}
      g.cover=cover
      g.afterPoint(this.input[i],left?this.spot(i):null,left)
    }
  }
  serve(){
    this.wait=0
    this.skipping=false
    this.rally++
    this.serving=true
    this.shots=0
    this.turn++
    this.calm()
    this.flight=this.flow=null
    this.landed=false
    this.missed.clear()
    const t=this.server%2,parity=this.score[t]%2
    const others=this.teams[1-t]
    this.receiver=others[parity%others.length]
    this.claim=this.receiver
    const h=this.games[this.server]
    h.server=0
    h.score=[this.score[t],this.score[1-t]]
    h.serve()
    const sign=parity?-1:1
    this.serveTime=0
    for(const i of this.ids){
      this.input[i].clear()
      const g=this.games[i]
      g.cover=null
      if(i===this.server)continue
      g.hits=0
      const receiver=i===this.receiver
      const spot=this.spot(i)
      g.player=stand(g.player,spot.x,spot.z)
      g.player.poised=true
      g.phase='receive'
      g.stroke=g.fault=''
      g.shot=g.serviceKey=null
      g.jumpRequested=g.netOnly=false
      g.feedback=receiver?'Receive serve':'Cover partner'
      g.speed='–'
      g.p=i%2===t?h.p:mirror(h.p)
      g.path=[g.p]
      g.tick=0
    }
    for(const r of this.remote.values())r.place()
  }
  // `ahead` is how many steps before it happened the others were told.
  pass(from,service=false,ahead=0){
    const h=this.games[from],t=from%2
    this.calm()
    this.hitter=from
    this.serving=false
    this.shots++
    this.turn++
    this.landed=false
    this.silent=0
    this.missed.clear()
    this.tire(from,service)
    if(this.remote.size||this.shown)this.flight={...describe(h,service),by:from}
    const path=h.path.map(mirror)
    const defend=service?h.serviceShort:h.player.stroke!==0
    this.incoming=this.teams[1-t]
    this.eligible=service?[this.receiver]:this.incoming.slice()
    for(const i of this.ids){
      const g=this.games[i],receiving=i%2!==t
      g.goal=null
      g.shot=null
      g.jumpRequested=false
      g.player.approach=null
      g.player.poised=false
      g.cover=null
      g.path=receiving?path:h.path
      g.p=g.path[0]
      g.tick=0
      g.fault=h.fault
      g.phase=receiving?(this.eligible.includes(i)?'incoming':'cover'):'outgoing'
      if(receiving){
        g.bot=h.player
        g.player.split=0
        g.player.recovery=null
        g.player.receiving=defend
        g.findGuide(service)
        if(service&&defend)g.netOnly=true
        g.guarded=service&&!defend&&!h.cpu&&h.quality>=1
      }
      if(g.cpu)this.input[i].clear()
    }
    this.eligible.sort((a,b)=>this.burden(a)-this.burden(b))
    this.claim=this.eligible[0]
    // Preserve the front/back assignment until the next strike.
    this.front=h.player.z<3.2?from:from^2
    // A bot that plays a net shot drops back when you already hold the net.
    const mate=this.games[from^2]
    if(h.cpu&&mate&&!mate.cpu&&mate.player.z<3.1)this.front=from^2
    this.elapsed=0
    const first=this.games[this.claim]
    // Half of each trip is taken off the flight, wherever the players are.
    const away=this.remote.get(this.claim),ms=((this.remote.get(from)?.delay.ms||0)+(away?.delay.ms||0))/2-ahead/ticksPerMs/(this.pace||1)
    const skip=headStart(h.path,ms,this.pace)
    if(this.flight)this.flight.skip=skip
    if(skip&&!away)for(const i of this.ids){const g=this.games[i];g.tick=skip;g.p=g.path[skip]}
    this.offered=false
    this.gap=distance(first.player,first.guide)
    this.planBot()
    this.flow=away?new Flight(h.path,spare(away.delay.ms,this.pace||1,skip,ahead)):null
    if(service)this.keepRunning()
  }
  // What the last stroke and the running for it took out of the bots.
  tire(from,service){
    for(const i of this.ids){
      const g=this.games[i],{x,z}=g.player
      if(!g.cpu)continue
      if(!service&&g.seen){
        g.legs.run(Math.hypot(x-g.seen.x,z-g.seen.z))
        if(i===from)g.legs.hit({smash:g.player.stroke===3,jump:g.player.jumpedAtHit})
      }
      g.seen={x,z}
      g.cpu=g.legs.slowDuo(g.fit)
    }
  }
  calm(){
    this.told=this.soon=null
    for(const i of this.ids)this.fore[i].drop()
  }
  planBot(){
    const g=this.games[this.claim]
    if(!g.cpu||g.fault||outside(g.path.at(-1),this.doubles)){this.plan=null;return}
    const high=!g.player.receiving&&g.spot.y>1.9
    const roll=Math.random()
    // A high serve that falls short is there to be smashed.
    const served=this.shots===1?this.games[this.hitter].quality:0
    const gift=this.shots===1&&served<.55?.35:0
    // One off the bright green cannot be attacked at all.
    const safe=served>=1
    const pressure=clamp((this.shots-6)/20,0,1)
    // Partners go for it a little more often than the other side does.
    const beside=this.games[this.claim^2]&&!this.games[this.claim^2].cpu,eager=beside?1.35:1
    // Easy and Normal opponents leave the weak ones alone. Your partner helps.
    const punish=g.cpu.punish||(beside?.45:0)
    const aggressive=safe?false:g.loose?g.energy>12&&roll<punish*eager:high&&g.energy>24&&roll<g.cpu.attack*eager+(g.cpu.punish?pressure*.12+gift:0)
    // Flat shuttles come back flat. That is where drive exchanges start.
    const path=g.path,end=path.at(-1)
    const flat=!g.loose&&end.z>3.3&&g.driveGuide&&path.some(f=>f.z>1.2&&f.z<5.2&&f.y>1.15&&f.y<1.75&&f.vy<0)&&
      Math.max(...path.map(f=>f.y))<3
    // Doubles is played flat and downwards: a drop, a block or a fast one through
    // the middle, and a clear or a lift only when there is nothing better.
    const [soft,fast,lift]=g.smashIncoming?[.5,.06+.12*g.cpu.skill,.3]:g.netOnly?[.6,0,.4]:high?[.36,.4,.24]:flat?[.18,.66,.16]:[.4,.3,.3]
    const quick=fast*(.6+.9*g.cpu.drive)*(g.beginner?.6:1),touch=soft*(g.cpu.soft?1.35:1)
    const taste=!this.doubles?g.cpu.drive*(g.smashIncoming?0:flat?1.25:g.spot.y>1.9?.65:.2)*(g.beginner?.6:1):quick/(quick+touch+lift)
    // A floating serve is there to be driven as well.
    const driving=!aggressive&&!safe&&!g.loose&&g.energy>15&&(g.netOnly?(g.floats||this.doubles&&g.pushable)&&Math.random()<g.cpu.drive*1.3:end.z>3.3&&Math.random()<taste)
    const gentle=this.doubles?Math.random()*(touch+lift)<touch:roll>.66||pressure>.5&&high&&roll<.24
    // A high one near the net gets punched past you at times instead.
    const shot=aggressive?g.loose&&g.cpu.punish&&Math.random()<.3?'k':'l':driving?'k':gentle?'j':'i'
    const rivals=this.teams[1-this.claim%2].map(i=>this.games[i].player)
    const space=side=>Math.min(...rivals.map(a=>Math.hypot(a.x+side*2.3,a.z-(shot==='j'?1.5:5.6))))
    const side=space(1)>space(-1)?1:-1
    const delay=g.cpu.delay+pressure*(.18+g.cpu.delay)+Math.random()*.045
    const hop=shot==='l'&&g.energy>45&&Math.random()<g.cpu.hop
    const leap=high&&shot!=='k'&&g.energy>45&&Math.random()<(g.cpu.leap||0)*(1-.8*g.legs.tired)?
      leapTo(path,g.player,{wait:Math.max(delay,g.tick*dt),run:g.cpu.speed}):null
    this.plan={shot,delay,hop:hop&&!leap,leap,side:Math.random()<g.cpu.spread?side:0}
  }
  cover(i){
    const g=this.games[i],a=g.player,m=this.games[i^2]?.player
    if(!m)return {x:0,z:3.55}
    const attacking=i%2===this.hitter%2&&this.games[this.hitter].player.stroke!==0
    const side=a.x<m.x?-1:1
    if(attacking){
      // Follow a short attack in, leaving the rear court to the other player.
      return i===this.front?{x:clamp(this.games[this.hitter].path.at(-1).x*.38,-1,1),z:2.05}:{x:-m.x*.23,z:4.86}
    }
    if(i%2===this.claim%2&&this.games[this.claim].spot.z<2.6)return {x:-m.x*.38,z:4.45}
    // Shade towards the straight smash. The slower crosscourt one leaves time.
    const threat=this.games[this.claim]
    const line=i%2!==this.claim%2&&threat.phase==='incoming'?clamp(-threat.spot.x*.3,-.6,.6):0
    return {x:side*1.38+line,z:3.8}
  }
  moveBots(){
    for(const i of this.ids){
      const g=this.games[i]
      g.yours=i===this.claim
      if(g.easy)g.cover=g.yours?null:this.cover(i)
      if(!g.cpu||this.fore[i].sure)continue
      g.cover=null
      // About to leap, it stays facing the net.
      g.diving=i===this.claim&&!!this.plan?.leap
      if(i===this.claim&&g.phase==='incoming'&&!g.fault&&this.plan){
        if(this.elapsed>=this.plan.delay&&g.shot===null){
          const {shot,side}=this.plan
          g.press(shot)
          if(this.plan.hop)g.press(' ')
          this.input[i].add(shot)
          g.aim={x:side,z:0}
          if(side)this.input[i].add(side<0?'a':'d')
        }
        // Run to where the leap starts, then push off.
        const {leap}=this.plan,a=g.player
        if(leap&&g.shot!==null&&!a.jump&&!a.vy){
          const left=(leap.i-g.tick)*dt
          if(left>takeoff)g.cover=leap.from
          else if(left>0)pushOff(a,leap,left)
        }
      }else{
        g.cover=this.cover(i)
        const mate=this.games[i^2]?.player
        if(mate&&distance(g.player,mate)<1.05){
          const sign=g.player.x<mate.x?-1:1
          g.cover.x=clamp(g.cover.x+sign*.72,-2.4,2.4)
        }
      }
    }
  }
  point(winner,reason){
    this.ended=reason?null:this.shots===1?4:this.games[this.hitter]?.player.stroke??null
    this.smashed=this.ended===3
    const serving=this.server%2
    this.over=scorePoint(this.score,winner,this.target)
    for(const i of this.ids)this.games[i].played=this.score[0]+this.score[1]
    // Only a pair that wins on its own serve changes service courts.
    const pair=this.teams[winner]
    if(serving===winner)pair.reverse()
    this.server=pair[(this.score[winner]%2)%pair.length]
    this.serving=false
    for(const i of this.ids){
      const g=this.games[i]
      g.phase=this.over?'over':'rest'
      g.feedback=(winner===i%2?'Your point':'Their point')+reason
      g.shot=g.cover=null
      g.jumpRequested=false
      g.player.approach=null
      this.input[i].clear()
      if(g.cpu){g.legs.rest();g.cpu=g.legs.slowDuo(g.fit);g.celebrates=winner===i%2;react(g.player,g.celebrates,!!this.games[i^2])}
    }
    if(!this.over)this.keepRunning()
    this.wait=restTime
  }
  step(){
    this.ticks=(this.ticks||0)+1
    if(this.over){this.rest(0);return}
    if(this.wait>0){
      if(this.rally)this.rest(this.skipping?this.wait:this.wait=holdFor(this.wait,this.ids.filter(i=>!this.seats[i].bot).map(i=>this.games[i].player)))
      const before=elapsed(this.wait)
      if(!this.games[0]?.choosing||this.wait<walkTime+.3)this.wait-=dt
      const cue=!this.rally&&this.first!==undefined&&tossSounds(before,elapsed(this.wait))
      if(cue)for(const i of this.ids)if(!this.seats[i].bot)this.events[i].push([...cue,i%2===1,0,0,1])
      if(this.wait<=0)this.serve()
      return
    }
    if(this.serving){
      const h=this.games[this.server]
      this.serveTime+=dt
      if(h.cpu&&this.serveTime>readyTime){
        h.serviceKey=this.rally%3===0?'i':'j'
        const {charge,aim}=botServe(h.serviceKey,h.cpu.steady)
        h.charge=charge
        h.serveAim=aim
        h.launchServe()
      }
      if(h.phase==='serve'){
        if(this.remote.has(this.server))h.serveLeft-=dt/h.rate
        else h.chargeServe()
        // A remote serve may already be on its way here.
        if(h.serveLeft<=(this.remote.has(this.server)?-2.5:0)){
          h.player.serviceSide=0
          for(const j of this.ids)this.games[j].drop()
          this.point(1-this.server%2,' · Time')
          return
        }
      }
      for(const r of this.remote.values())r.puppet.step()
      for(const i of this.ids)if(i!==this.server){
        const g=this.games[i]
        g.clock+=dt
        g.recoverEnergy()
        if(this.remote.has(i))continue
        g.player.split+=dt
        advanceFeet(g.player,dt)
      }
      if(h.phase==='outgoing')this.pass(this.server,true)
      return
    }
    this.elapsed+=dt
    this.skew.step()
    this.handOver()
    this.moveBots()
    for(const r of this.remote.values()){
      r.puppet.step()
      r.g.clock+=dt
    }
    // A teammate here can still step in front of a remote player.
    if(this.flow&&(!this.remote.has(this.claim)||this.eligible.some(i=>!this.remote.has(i)&&this.games[i].shot!==null)))this.flow=null
    // Somebody is about to hit it on their device. It happens when the shuttle is there.
    const {soon}=this
    if(soon){
      this.flow?.meet({hit:soon.s.at,left:soon.left})
      if(soon.left--<=0||(this.flow?this.flow.at:this.games[soon.i].tick)>=soon.s.at-.5){this.accept(soon.i,soon.s);return}
      // Nobody here gets in between any more.
      if(!this.flow){
        for(const i of this.ids){
          const g=this.games[i]
          if(!this.remote.has(i)){g.clock+=dt;g.move(this.input[i])}
          g.p=g.path[g.tick=Math.min(g.tick+1,g.path.length-1)]
        }
        return
      }
    }
    // Once a hit here is settled nobody else gets in between.
    const sure=this.fore.findIndex(f=>f?.sure)
    const near=this.flow||this.landed?[]:sure>=0?[sure]:this.eligible.filter(i=>!this.remote.has(i))
    for(const i of this.ids)if(!near.includes(i)&&!this.remote.has(i)){
      const g=this.games[i]
      g.clock+=dt
      g.move(this.input[i])
    }
    if(!near.length){
      this.travel()
      return
    }
    // Only the first legal contact may turn the flight around.
    for(const i of near){
      const g=this.games[i]
      const fore=this.fore[i]
      if(this.remote.size&&!soon)fore.look(this.input[i],early(Math.max(...[...this.remote.values()].map(r=>r.delay.ms)),this.pace||1))
      g.step(fore.keys||this.input[i])
      const ahead=fore.settle()
      if(ahead!==undefined){this.pass(i,false,ahead);return}
      if(fore.sure){this.told={...fore.news,by:i};break}
    }
    const r=this.games[near[0]]
    for(const i of this.ids){
      const g=this.games[i]
      g.tick=r.tick
      g.p=g.path[g.tick]
    }
    if(r.phase==='rest'){
      this.landed=true
      this.travel()
    }
  }
  // The shuttle is on its way to another device, or has landed here while a
  // remote teammate may still have reached it. Wait for their stroke or miss.
  travel(){
    if(this.flow){
      if(!this.soon)for(const i of this.eligible)this.flow.meet(this.remote.get(i)?.puppet.coming)
      this.flow.step()
      for(const i of this.ids){
        const g=this.games[i],p=this.flow.p
        g.tick=this.flow.tick
        g.p=i%2===this.hitter%2?p:mirror(p)
      }
      if(this.flow.done)this.landed=true
    }
    if(!this.landed)return
    const waiting=this.eligible.some(i=>this.remote.has(i)&&!this.missed.has(i))
    if(waiting&&(this.silent+=dt)<3)return
    const r=this.games[this.eligible[0]],p=r.path.at(-1)
    const out=outside(p,this.doubles)
    const lost=r.fault||p.net||out
    this.point(lost?1-this.hitter%2:this.hitter%2,r.fault?' · '+r.fault+' serve':p.net?' · Net':out?' · Out':'')
  }
  // A guest reports what happened on their own court.
  answer(i,turn,s){
    if(!this.remote.has(i)||turn!==this.turn||this.over||this.wait>0)return false
    if(!s){
      if(this.serving||!this.eligible.includes(i))return false
      this.missed.add(i)
      if(this.eligible.every(j=>this.missed.has(j)||!this.remote.has(j)))this.flow?.hurry()
      return true
    }
    if(s.service!==!!this.serving||(this.serving?i!==this.server:!this.eligible.includes(i)))return false
    if(this.soon||this.fore.some(f=>f.sure))return false
    // It has not happened yet. Pass it on, and hold it until the shuttle is there.
    const left=s.in-this.remote.get(i).delay.ms/2*ticksPerMs*(this.pace||1)
    if(left>0){this.soon={i,s,left};return false}
    return this.accept(i,s)
  }
  accept(i,s){
    const g=this.games[i],shown=this.skew.apply(this.games[0].p)
    this.remote.get(i).load(s)
    this.pass(i,s.service,s.in)
    this.skew.set(shown,this.games[0].p)
    const [kind,power]=strokeSound(s)
    for(const j of this.ids)if(j!==i&&!this.seats[j].bot){
      const away=i%2!==j%2
      this.events[j].push([kind,power,away,s.stroke,away?-g.p.x:g.p.x,g.p.y,s.jumped])
    }
    return true
  }
  state(i){
    const g=this.games[i],side=i%2
    const other=this.teams[1-side]
    const net=this.remote.has(i)
    const snapshot=net?share:full
    const responder=this.remote.get(this.claim)
    const extra=j=>({bot:!!this.seats[j].bot,player:snapshot(this.games[j].player),skin:this.seats[j].skin,racket:this.seats[j].racket})
    const server=this.server
    const covering=this.seats[i^2]&&['incoming','outgoing','cover'].includes(g.phase)&&
      (g.phase==='outgoing'||this.claim!==i)&&g.shot===null
    return {target:this.target,spots:this.spot(i),wait:this.wait,skipping:!!this.skipping,edge:net?g.edge:undefined,turn:this.turn,flight:net?this.flight:undefined,next:net&&(this.told||this.soon&&{...this.soon.s,by:this.soon.i,in:Math.max(0,Math.ceil(this.soon.left))})||undefined,k:this.ticks||0,seat:i,who:{bot:other[0],partner:i^2,rival:other[1]},
      lag:responder&&this.claim!==i?Math.round(responder.delay.ms):0,
      player:snapshot(g.player),bot:snapshot(this.games[other[0]].player),clock:g.clock,
      partner:this.seats[i^2]?extra(i^2):null,rival:other.length>1?extra(other[1]):null,
      friendSkin:this.seats[other[0]].skin,friendRacket:this.seats[other[0]].racket,teamGame:true,doubles:this.doubles,
      servingName:server===i?'You':server===(i^2)?'Partner':'Opponent',
      claim:this.claim===i,partnerClaim:this.claim===(i^2),base:covering?this.cover(i):null,
      phase:g.phase,p:i?g.p:this.skew.apply(g.p),trail:g.path.slice(Math.max(0,g.tick-9),g.tick+1).map(({x,y,z})=>[x,y,z]),
      stamina:g.stamina,beginner:g.beginner,landing:g.phase==='incoming'||g.phase==='cover'?g.path.at(-1):undefined,
      spot:g.spot,smashIncoming:g.smashIncoming,netOnly:g.netOnly,pushable:g.pushable,reversible:g.reversible,floats:g.floats,serviceKey:g.serviceKey,charge:g.charge,serveAim:g.serveAim,serveNote:g.serveNote,fault:g.fault,energy:g.energy,
      shot:g.shot,aim:g.aim,guide:g.guide,locked:g.locked,moving:g.moving,putaway:g.putaway,loose:g.loose,sits:g.sits,smashed:this.smashed,ended:this.ended,
      serveLeft:this.games[server].serveLeft,
      stroke:g.stroke,lastShot:g.lastShot,feedback:g.feedback,speed:g.speed,
      score:[this.score[side],this.score[1-side]],server:Number(server%2!==side),
      toss:tossFor(this,i),countdown:counting(this),events:this.events[i].splice(0)}
  }
}
