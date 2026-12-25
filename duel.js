import {Practice,keys,aimKeys} from './public/practice.js'
import {scorePoint,pointWinner} from './public/modes.js'
import {dt,outside} from './public/physics.js'

const mirror=p=>({...p,x:-p.x,z:-p.z,vx:-p.vx,vz:-p.vz})
const controls=new Set([...aimKeys,...Object.keys(keys),'w','a','s','d',' ','shift'])

// Both athletes run in their own near-court coordinates. Only the receiver
// advances collision physics. The hitter remains free to recover.
export class Duel{
  constructor(stamina=true,beginner=false){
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
      return g
    })
    this.wait=2.5
    this.over=false
    this.rally=0
  }
  press(i,key,down){
    if(!controls.has(key)||this.over||(!this.rally&&this.wait>0))return
    if(this.serving&&i!==this.server)return
    const held=this.input[i],g=this.games[i]
    if(down&&!held.has(key)){held.add(key);if(!this.wait&&!g.fault)g.press(key)}
    if(!down&&held.delete(key))g.release(key)
  }
  serve(){
    this.wait=0
    this.rally++
    this.serving=true
    for(const input of this.input)input.clear()
    const h=this.games[this.server],r=this.games[1-this.server]
    h.server=0
    h.score=[this.score[this.server],this.score[1-this.server]]
    h.serve()
    h.goal=null
    r.player=h.bot
    r.bot=h.player
    r.player.split=0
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
  }
  pass(from,defend){
    this.receiver=1-from
    const h=this.games[from],r=this.games[this.receiver]
    r.fault=h.fault
    r.player.receiving=defend
    r.bot=h.player
    r.player.split=0
    r.player.recovery=null
    r.phase='incoming'
    r.path=h.path.map(mirror)
    r.p=r.path[0]
    r.tick=0
    r.goal=null
    r.shot=null
    r.findGuide()
  }
  step(){
    if(this.over)return
    if(this.wait>0){
      if(this.rally)for(const [i,g] of this.games.entries())g.afterPoint(this.input[i])
      this.wait-=dt
      if(this.wait<=0)this.serve()
      return
    }
    const i=this.receiver,r=this.games[i],h=this.games[1-i]
    if(this.serving){
      if(h.phase==='serve')h.chargeServe()
      r.clock+=dt
      r.recoverEnergy()
      if(h.phase==='outgoing'){
        this.serving=false
        this.pass(this.server,h.serviceShort)
        if(h.serviceShort)r.netOnly=true
      }
      return
    }
    h.clock+=dt
    h.move(this.input[1-i])
    h.player.approach=null
    r.step(this.input[i])
    if(r.phase==='outgoing'){
      this.pass(i,r.player.stroke===3||r.player.stroke===2||r.player.stroke===1)
      return
    }
    h.tick=r.tick
    h.p=h.path[h.tick]
    if(r.phase==='rest'){
      this.server=r.fault||pointWinner(true,r.p)===0?i:1-i
      this.over=scorePoint(this.score,this.server)
      for(const [j,g] of this.games.entries()){
        g.phase=this.over?'over':'rest'
        g.feedback=(j===this.server?'Your point':'Friend’s point')+(r.fault?' · '+r.fault+' serve':r.p.net?' · Net':outside(r.p)?' · Out':'')
        g.jumpRequested=false
        this.input[j].clear()
      }
      this.wait=.98
    }
  }
  state(i){
    const g=this.games[i]
    const athlete=a=>({...a,level:undefined,sway:a.sway&&{x:a.sway.x,z:a.sway.z,stride:a.sway.stride},feet:a.feet?.map(({x,z,i,lift,yaw})=>({x,z,i,lift,yaw}))})
    return {player:athlete(g.player),bot:athlete(this.games[1-i].player),clock:g.clock,
      phase:g.phase,p:g.p,trail:g.path.slice(Math.max(0,g.tick-9),g.tick+1).map(({x,y,z})=>[x,y,z]),
      stamina:g.stamina,beginner:g.beginner,landing:g.phase==='incoming'?g.path.at(-1):undefined,
      spot:g.spot,smashIncoming:g.smashIncoming,netOnly:g.netOnly,serviceKey:g.serviceKey,charge:g.charge,fault:g.fault,energy:g.energy,
      shot:g.shot,aim:g.aim,guide:g.guide,locked:g.locked,moving:g.moving,putaway:g.putaway,
      stroke:g.stroke,lastShot:g.lastShot,feedback:g.feedback,speed:g.speed,
      score:[this.score[i],this.score[1-i]],server:Number(this.server!==i),
      countdown:this.rally===0?Math.ceil(this.wait/.85):0,events:this.events[i].splice(0)}
  }
}
