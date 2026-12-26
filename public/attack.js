// Where a bot sends its smash. Every idea gets a weight from what is open, how
// good the bot is and what it did last, so you cannot sit and wait for one.
import {aimWidth,smashDepth} from './physics.js'

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const mix=(a,b,t)=>a+(b-a)*t
const remember=4

export class Attack{
  constructor(){this.recent=[]}
  // Everything is seen from the hitter's end: `x` to their own axis, `z` metres
  // past the net. `rivals` are {x,z,vx}. `skill` runs from 0 to 1,
  // `clean` is false for one it only just reached.
  pick({from,rivals,doubles=false,skill=1,clean=true}){
    const wide=aimWidth(doubles)*.95,list=[]
    const near=x=>Math.min(...rivals.map(r=>Math.abs(r.x-x)))
    const add=(kind,x,weight,more={})=>list.push({kind,x,weight,...more})
    for(const side of [-1,1]){
      const x=side*wide*(.64+.36*Math.random()),name=side<0?'left':'right'
      // Open court first, and behind somebody who is already running.
      const behind=rivals.reduce((a,r)=>a+clamp(-side*(r.vx||0)/3),0)/rivals.length
      const open=clamp((near(x)-.5)/1.8)
      add(name,x,.35+.9*open*skill+1.3*behind*skill)
      // Slower, but it drops sharply and pulls you forward.
      if(skill>.55&&clean&&from.z>2.6&&from.z<4.7&&from.y>2.2)add('short '+name,side*wide*(.72+.24*Math.random()),.26+.3*open+.4*behind,{short:true})
    }
    if(doubles&&rivals.length>1){
      const [a,b]=rivals,gap=Math.abs(a.x-b.x),level=Math.abs(a.z-b.z)<1.7
      // Side by side, the middle is where both of them wait for the other.
      add('middle',(a.x+b.x)/2+(Math.random()-.5)*.4,level&&gap>1.1?1.35:.45)
    }
    // Straight at somebody: at the racket hip or the other one.
    for(const r of rivals)add('body',r.x+(Math.random()<.5?-1:1)*(.22+.16*Math.random()),(doubles?.42:.72)*(1.15-.35*skill))
    // Straight ahead is the fastest line there is.
    add('straight',clamp(from.x,-wide,wide),.45)
    const side=x=>x<-.45?-1:x>.45?1:0
    for(const o of list){
      this.recent.forEach((was,i)=>{
        const fade=i?.72:.4
        if(was.kind===o.kind)o.weight*=fade
        if(was.side===side(o.x))o.weight*=i?.92:.72
      })
    }
    let roll=Math.random()*list.reduce((a,o)=>a+o.weight,0)
    const best=list.find(o=>(roll-=o.weight)<=0)||list.at(-1)
    this.recent.unshift({kind:best.kind,side:side(best.x)})
    this.recent.length=Math.min(remember,this.recent.length)
    // Weaker players do not find the lines. Theirs drift towards somebody.
    const target=rivals.reduce((a,r)=>Math.abs(r.x-best.x)<Math.abs(a.x-best.x)?r:a)
    const x=clamp(mix(target.x+clamp(best.x-target.x,-.8,.8),best.x,skill),-wide,wide)
    // From the back it carries deep. A short one gives you an easy tight block.
    const deep=mix(smashDepth({y:from.y,z:from.z}),doubles?4.5:5.25,clamp((from.z-2.4)/1.8))
    return {kind:best.kind,x,z:best.short?Math.max(1.9,deep-1.4):deep+(Math.random()-.5)*.8,pace:best.short?.8:.97+.08*Math.random()}
  }
}
