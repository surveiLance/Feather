// The view from the stands. Everyone on court is moved by the host's updates,
// and the shuttle flies from the same seven numbers the players use.
import {readFinish} from './finale.js'
import {GuestMatch,Puppet,Flight,readStroke,mirror,ticksPerMs,readPace} from './netplay.js'
import {replay} from './practice.js'
import {athlete} from './opponent.js'
import {stand} from './celebrate.js'
import {dt} from './physics.js'
import {cleanName,firstSkin,validSkin} from './modes.js'
import {isRacket} from './rackets.js'

const finite=(v,limit=20)=>Number.isFinite(v)&&Math.abs(v)<=limit
const text=(v,size=60)=>typeof v==='string'?v.slice(0,size):''
const phases=['ready','intro','serve','receive','incoming','outgoing','cover','rest','over']
const whole=(v,top)=>Number.isInteger(v)&&v>=0&&v<=top?v:0
const point=p=>p&&['x','y','z'].every(k=>finite(p[k]))?{x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0}:null
const look=(o,a,b)=>({skin:validSkin(o?.[a])?o[a]:firstSkin,racket:isRacket(o?.[b])?o[b]:0})
// A stranger's match is checked piece by piece before any of it is drawn.
export function readShow(raw){
  const p=point(raw?.p),known=a=>finite(a?.x,4)&&finite(a?.z,8)
  if(!p||!phases.includes(raw.phase)||!known(raw.player)||!known(raw.bot)||!Number.isInteger(raw.turn))return null
  const mate=o=>known(o?.player)?{...look(o,'skin','racket'),bot:o.bot===true,player:o.player}:null
  const partner=mate(raw.partner),rival=mate(raw.rival),foe=look(raw,'friendSkin','friendRacket')
  const {toss,poll}=raw
  return {watching:true,pace:readPace(raw.pace),seat:0,who:{bot:1,partner:2,rival:3},phase:raw.phase,turn:raw.turn,p,flight:raw.flight,
    player:raw.player,bot:raw.bot,partner,rival,...look(raw,'skin','racket'),friendSkin:foe.skin,friendRacket:foe.racket,
    teamGame:raw.teamGame===true,doubles:raw.doubles===true,stamina:false,beginner:false,energy:100,
    target:whole(raw.target,21)||21,score:[0,1].map(i=>whole(raw.score?.[i],40)),server:whole(raw.server,1),
    wait:finite(raw.wait)?raw.wait:0,lag:finite(raw.lag,1000)?Math.max(0,raw.lag):0,smashed:raw.smashed===true,ended:Number.isInteger(raw.ended)?whole(raw.ended,4):null,
    toss:toss&&finite(toss.t)?{t:toss.t,first:whole(toss.first,1),by:['player','partner'].includes(toss.by)?toss.by:'bot'}:undefined,
    countdown:whole(raw.countdown,9),feedback:text(raw.feedback),stroke:text(raw.stroke),lastShot:text(raw.lastShot),
    crowd:whole(raw.crowd,99),
    poll:poll&&['vote','play'].includes(poll.stage)?{id:whole(poll.id,1e6),stage:poll.stage,left:finite(poll.left)?poll.left:0,
      yes:whole(poll.yes,4),voted:whole(poll.voted,4),count:whole(poll.count,4),mine:null,done:true}:null,
    finish:readFinish(raw.finish),
    events:(Array.isArray(raw.events)?raw.events:[]).slice(0,40).filter(e=>Array.isArray(e)&&e.length<8&&typeof e[0]==='string'&&
      e.slice(1).every(v=>v===null||typeof v==='boolean'||finite(v)))}
}
export const readNames=list=>[0,1,2,3].map(i=>cleanName(Array.isArray(list)?list[i]:''))

export class Spectator extends GuestMatch{
  receive(raw){
    const s=readShow(raw)
    if(!s)return
    const first=!this.state
    super.receive(s)
    if(first)this.near=new Puppet(this.g.player)
    this.near.aim(s.player)
  }
  adopt(s){
    const {g}=this,f=s.flight&&readStroke(s.flight)
    this.turn=s.turn
    g.fault=''
    g.feedback=s.feedback
    if(['ready','intro','serve','receive'].includes(s.phase)||!f){
      this.flight=null
      this.skew.x=this.skew.y=this.skew.z=0
      if(s.phase!=='rest'&&s.phase!=='over'){
        g.player=stand(g.player,s.player.x,s.player.z)
        this.near?.place(g.player)
        for(const [k,o] of Object.entries(this.others)){
          const raw=k==='bot'?s.bot:s[k]?.player
          if(raw){o.place(stand(o.a,raw.x,raw.z));o.aim(raw)}
        }
      }
      g.path=[s.p];g.p=s.p;g.tick=0
      g.stroke='';g.speed='–'
      // Nobody watching has a serve to aim.
      g.phase=s.phase==='serve'?'receive':['incoming','outgoing','cover'].includes(s.phase)?'receive':s.phase
      return
    }
    const {by}=s.flight,ours=by%2===0,path=replay(f.launch)
    const shown=this.flight?this.skew.apply(this.flight.p):null
    g.path=ours?path:path.map(mirror)
    g.p=g.path[0]
    g.tick=0
    if(shown)this.skew.set(shown,g.p)
    const who=by===0?this.near:this.others[Object.keys(s.who).find(k=>s.who[k]===by)]
    who?.strike(f,path[0])
    g.fault=f.fault
    g.stroke=f.label
    g.lastShot=f.shot
    g.speed=f.speed
    g.phase='outgoing'
    this.flight=new Flight(g.path,Math.max(0,s.lag*ticksPerMs*this.pace-f.skip))
  }
  step(){
    const {g}=this
    if(this.frozen||!this.state)return
    this.skew.step()
    this.near.step()
    for(const o of Object.values(this.others))o.step()
    if(this.tossTime!==null)this.tossTime+=dt
    g.clock+=dt
    if(g.phase==='rest'||g.phase==='over')return
    if(this.flight){
      if(this.ending)this.flight.hurry()
      this.flight.step()
      g.tick=this.flight.tick
      g.p=this.flight.p
    }
    if(this.ending&&(!this.flight||this.flight.done))this.settle()
  }
  press(){}
  cheer(){}
}
