// The game moves in fixed steps, about a hundred a second, and they never line up
// with the screen. Drawing only whole steps makes everything move a little too far
// on one picture and too little on the next. This draws the moment in between.
import {dt} from './physics.js'
// Numbers that name something, or start again from zero, have no in-between.
const whole=new Set(['stroke','serviceSide','duration','split','held','due'])
const mix=(a,b,t)=>a+(b-a)*t
const people=['player','bot','partner','rival']
const who=(s,k)=>k==='player'||k==='bot'?s[k]:s[k]?.player
const copy=a=>a&&{...a,feet:a.feet?.map(f=>({...f})),approach:a.approach&&{...a.approach,point:{...a.approach.point}},cheer:a.cheer&&{...a.cheer},sway:a.sway&&{...a.sway}}
function numbers(a,b,t){
  const out={...b}
  for(const k in b)if(typeof b[k]==='number'&&typeof a[k]==='number'&&!whole.has(k))out[k]=mix(a[k],b[k],t)
  return out
}
const near=(a,b,far)=>Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z)<far
function body(a,b,t){
  // A new stroke and a new place on court start at once.
  if(!a||a===b||b.swing>a.swing+.001||!near(a,b,.4))return b
  const out=numbers(a,b,t)
  if(a.feet&&b.feet)out.feet=b.feet.map((f,i)=>{
    const g=a.feet[i]
    if(!g||!near(g,f,.5))return f
    const foot=numbers(g,f,t)
    foot.i=f.i
    // Turned all the way round, there is no angle in between.
    for(const k of ['yaw','drawYaw'])if(Math.abs(f[k]-g[k])>2)foot[k]=f[k]
    return foot
  })
  if(a.approach&&b.approach)out.approach={...b.approach,weight:mix(a.approach.weight,b.approach.weight,t),point:numbers(a.approach.point,b.approach.point,t)}
  if(a.sense&&b.sense)out.sense={weight:mix(a.sense.weight,b.sense.weight,t),point:numbers(a.sense.point,b.sense.point,t)}
  for(const k of ['sway','splitBlend'])if(a[k]&&b[k])out[k]=numbers(a[k],b[k],t)
  if(a.cheer&&b.cheer?.kind===a.cheer.kind)out.cheer=numbers(a.cheer,b.cheer,t)
  return out
}
export class Smooth{
  clear(){this.old=this.now=null}
  // `stamp` counts the steps taken so far, and `ahead` how much of the next one has
  // already gone by. The picture is one step behind, which nobody can see.
  view(game,stamp,ahead){
    if(!Number.isFinite(stamp)||!Number.isFinite(ahead)){this.clear();return game}
    if(this.now&&(stamp<this.now.stamp||stamp-this.now.stamp>14||game.phase!==this.now.phase&&(game.phase==='serve'||game.phase==='receive')))this.clear()
    if(stamp!==this.now?.stamp){
      this.old=this.now
      this.now={stamp,phase:game.phase,clock:game.clock,p:{...game.p}}
      for(const k of people)this.now[k]=copy(who(game,k))
    }
    const {old,now}=this
    if(!old)return game
    const steps=now.stamp-old.stamp,t=Math.max(0,Math.min(1,(stamp+ahead-1-old.stamp)/steps))
    if(t>=1)return game
    const over={clock:mix(old.clock,now.clock,t)}
    for(const k of people){
      const b=who(game,k)
      if(!b)continue
      const mixed=body(old[k],b,t)
      over[k]=k==='player'||k==='bot'?mixed:{...game[k],player:mixed}
    }
    const p=game.p,speed=Math.hypot(p.vx||0,p.vy||0,p.vz||0)
    if(near(old.p,p,.5+speed*dt*steps*1.3)){
      over.p={...p,x:mix(old.p.x,p.x,t),y:mix(old.p.y,p.y,t),z:mix(old.p.z,p.z,t)}
      // The trail ends at the shuttle that is drawn.
      const end=game.tick+1-Math.ceil((1-t)*steps),trail=game.path.slice(Math.max(0,game.tick-9),Math.max(0,end))
      if(game.phase==='incoming'||game.phase==='outgoing'||game.phase==='cover'){
        if(!game.teamGame&&!game.online)over.landing=game.landing||game.path.at(-1)
        over.path=[...trail,over.p]
        over.tick=over.path.length-1
        if(game.trail)over.trail=over.path.map(({x,y,z})=>[x,y,z])
      }
    }
    // Everything else is read from the game itself.
    return Object.create(game,Object.fromEntries(Object.entries(over).map(([k,value])=>[k,{value,enumerable:true}])))
  }
}
// A device that cannot keep up gets a slightly softer picture instead of a slow one.
const levels=[1,.78,.6,.48]
export class Pace{
  constructor(apply){Object.assign(this,{apply,level:0,list:[],before:null,settled:false})}
  get share(){return levels[this.level]}
  // Pictures a second, as they really came.
  get rate(){return this.list.length>20?Math.round(1000/this.middle):null}
  get middle(){return [...this.list].sort((a,b)=>a-b)[this.list.length>>1]}
  rest(){this.list.length=0}
  see(gap){
    if(!(gap>0)||gap>400){this.rest();return}
    this.list.push(gap)
    if(this.list.length>100)this.list.shift()
    if(this.settled||this.list.length<100)return
    const {middle}=this
    if(this.before!==null&&middle>this.before*.88){
      // Fewer dots did not help, so that is not what holds it up. Put them back.
      this.level--
      this.settled=true
    }else if(middle<=21||this.level===levels.length-1)return
    else{this.before=middle;this.level++}
    this.rest()
    this.apply(this.share)
  }
}
