// The Pro opponent. It has the limits of a real player: it needs a moment to
// react, a racket only reaches so far, and anything further takes a lunge. It
// learns where you like to smash, plays to the open court, gets tired, and
// digs in when it falls behind. A Legend plays the same way, only tougher, and
// attacks whatever you leave high.
import {dt} from './physics.js'
import {level0} from './stats.js'
import {Legs} from './legs.js'

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const pick=list=>list[Math.floor(Math.random()*list.length)]
// Roughly a bell curve around zero.
const luck=()=>(Math.random()+Math.random()+Math.random()-1.5)/.5
const near=2.75

export class Pro{
  // `edge` is what this character is good at (stats.js).
  constructor(edge=level0,legs=new Legs(edge.stamina),tough=0){
    this.edge=edge
    this.tough=tough
    this.legs=legs
    this.sides=[]
    this.wide=0
    this.gamble=false
    this.focus=0
  }
  // Behind by a few points it concentrates. Well ahead, it eases off a little.
  score(us,them){this.focus=clamp((them-us)/5,-.35,1)}
  // Where it expects the next smash, from -1 to 1, by where the last ones went.
  get habit(){return this.sides.length<3?0:this.sides.reduce((a,b)=>a+b,0)/this.sides.length}
  rest(){this.gamble=false}
  get wear(){return this.legs.tired}
  // Can it get a racket on this smash? Every point of the flight is compared
  // with how far the arm and then the feet can travel in the time there is.
  defend(path,bot,{speed,quality}){
    const end=path.at(-1),wide=Math.abs(end.x)>1.1
    // Keep going for the lines, whichever one, and it starts to wait for that.
    // Then it is late for one straight at it.
    const ready=wide?this.wide:-this.wide
    // Now and then it picks a side early. That is good or bad news.
    const lean=this.habit,guess=Math.random()<.16+.34*Math.abs(lean)?(Math.random()<.5+.5*Math.abs(lean)?Math.sign(lean):-Math.sign(lean))||pick([-1,1]):0
    const read=guess?guess===Math.sign(-end.x)&&wide?-.075:.07:0
    const close=bot.z<near
    const {speed:feet,defense:guard}=this.edge
    const react=(.131+.012*luck()+.05*this.wear+read-.028*this.focus-.03*ready-.007*guard-.03*this.tough)*(close?.55:1)-.035*(1-quality)
    let best=null
    for(let i=2;i<path.length;i++){
      const p=path[i],x=-p.x,z=-p.z
      if(z<.3||p.y<.16||p.y>2.4)continue
      const ahead=bot.z-z
      if(ahead<-.4)continue
      const time=i*dt-react,step=Math.max(0,time-.045)
      // The arm first, then a lunge, which carries it further than running.
      const cover=(close?.60:.70+.2*ready)+.18*this.focus+.06*guard+.24*this.tough+Math.min(1.12,Math.max(0,time)*8.4)+Math.min(1.36,18.5*(1+.1*feet)*(1-.3*this.wear)*step*step)
      const dx=x-bot.x,gap=Math.hypot(dx,Math.max(0,ahead-.35),(p.y-1.05)*.5)
      // Straight at the body there is no room to swing.
      const tight=clamp((.28+.3*this.wide-Math.abs(dx))/.2),jam=p.y>.6-.4*this.wide&&p.y<1.7?tight*(.42+this.wide):0
      const slack=cover-gap-jam
      if(!best||slack-i*dt*.5>best.rank)best={rank:slack-i*dt*.5,slack,i,p,dx}
    }
    if(Math.abs(end.x)>.7){this.sides.push(Math.sign(-end.x));if(this.sides.length>8)this.sides.shift()}
    this.wide+=((wide?1:0)-this.wide)*.22
    this.legs.spend(1.5)
    if(!best)return null
    const slack=best.slack+.20*luck(),{p}=best
    const hand=best.dx<0?-1:1,x=-p.x,z=-p.z
    const goal={x:bot.x+clamp(best.dx-hand*.62,-1.5,1.5),z:clamp(Math.max(z+.4,bot.z-1.1),.7,6.4),i:best.i,cost:0,choice:0,side:hand*.49,
      point:{x,y:p.y,z},smash:false}
    if(slack<0)return {...goal,miss:true}
    // Barely there means a weak one back, or none at all.
    const strain=clamp(1-slack/.75)
    return {...goal,defence:true,strain,
      loose:Math.random()<clamp(.03+.22*this.wear+.43*strain**1.5+(speed-150)/480-.08*this.focus-.05*guard,.04,.75)*(1-.6*this.tough),
      error:Math.random()<(.012+.10*strain+.08*this.wear)*(1-.4*this.focus)*(1-.6*this.tough)}
  }
  // Between shots: cover the likeliest replies, shading towards the straight smash.
  position(bot,player,incoming,loose){
    if(!incoming)return
    if(loose){
      bot.homeX=clamp(-player.x*.35+this.habit*.35,-1,1)
      bot.home=this.gamble?2.15:4.35
    }
  }
  // Which shot, and where. Everything that is possible gets a score: how far
  // it makes you run, how good the chance is, and a bit of whim.
  reply(from,you,goal,{gift,energy,taste={},serve=0,leap=false,dive=false}){
    const depth=-from.z,{y}=from,strain=goal?.strain??clamp((goal?.stretch||0)/.8),fresh=1-this.wear
    const away=you.x>0?-1:1,list=[],[last,before]=this.lately||[]
    const add=(kind,z,score,x,extra={})=>{
      // The better the serve, the less there is to attack. A perfect one never is.
      if(serve&&(kind==='smash'||kind==='drive')){
        if(serve>=1)return
        score-=1.1*serve
      }
      for(const dir of [away,-away]){
        const tx=dir*x*(.86+.14*Math.random())
        const run=Math.hypot(tx-you.x,(z-you.z)*.8),side=Math.sign(tx-from.x)
        // A Legend can do it all, so its favourite shots show less.
        // The same thing again is easy to read, above all to the same side.
        const stale=(o,k)=>o?.kind===kind?k*(o.side===side?1.5:1):0
        list.push({kind,x:tx,z,side,...extra,score:score+(taste[kind]||0)*(1-.5*this.tough)+run*(.34+.08*this.tough)+.42*luck()+(dir===away?.12:0)-(gift?0:stale(last,.34)+stale(before,.14))})
      }
    }
    if(goal?.defence){
      // Followed your smash in? Then it goes over you, not short into your racket.
      const close=clamp((3.7-you.z)/1.2)
      add('block',1.25,1.05-.5*strain-.75*close,1.75)
      add('lift',6.1,.75+.7*close-.3*strain,1.95)
      if(y>.7)add('drive',5.4,.95-.3*this.tough-1.1*strain,1.7)
    }else if(y>1.98){
      const short=clamp((4.4-depth)/2.4,0,1)
      if(gift){
        // Finish it whichever way is open: down, flat past you, or just over.
        if(depth<3.4)add('punch',5.9,2.35,2.1)
        if(you.z>4.3)add('drop',1.35,2.1,1.8)
      }
      // Up in the air already, it mostly means it. After two in a row it mixes them up again.
      const again=last?.kind==='smash'&&before?.kind==='smash'?.45:0
      add('smash',5,gift?2.75:.85+(leap?.2:0)+this.tough*(.45+.3*clamp(depth-4.4))+1.1*short+.4*fresh-.7*strain+(energy<30?.25:0)-again,2.15)
      add('drop',1.45,.72+.3*clamp((you.z-3.8)/1.4)-.35*strain,1.85)
      add('clear',6.25,(dive?.3:.62)+.5*clamp((3.9-you.z)/1.4)+.4*strain,1.95)
      if(depth>3.4){
        // Quicker versions of both: a drop that lands further in, and a clear just over your reach.
        // In the middle of a leap those come easier than another high one.
        add('fast',2.55,(dive?1:.80)+.25*clamp((you.z-3.8)/1.4)-.45*strain,1.8)
        add('flat',6.1,(dive?.87:.62)+.6*clamp((3.7-you.z)/1.2)-.35*strain,1.9)
      }
    }else if(y>1.1){
      add('drive',5.5,.9-.3*this.tough-.6*strain,1.9)
      add('net',1.25,(serve?.1:.62)+.35*clamp((you.z-3.8)/1.4),1.6)
      add('lift',6.05,.35+.5*clamp((3.4-you.z)/1.4)+.3*strain,1.95)
    }else{
      if(depth<2.7)add('net',1.0,(serve?.35:1.0)+.45*clamp((you.z-2.8)/1.6)-.5*strain,1.45)
      add('lift',6.1,.65+.7*clamp((3.3-you.z)/1.5)+.3*strain,1.95)
    }
    const best=list.reduce((a,b)=>b.score>a.score?b:a)
    this.lately=[best,last]
    // Where to wait for the answer.
    const post={block:[2.9-.4*this.tough,.35],net:[2.55-.35*this.tough,.42],drop:[3.05-.3*this.tough,.35],fast:[3.2,.33],flat:[3.75,.25],smash:[3.15-.35*this.tough,.3],punch:[3.1,.3],drive:[3.6,.3],lift:[4.05,.22],clear:[3.95,.22]}[best.kind]
    best.home=post[0];best.homeX=clamp(-best.x*post[1],-.8,.8)
    // Sometimes it takes a chance and rushes a kill at the net.
    this.gamble=Math.random()<.27
    best.error=goal?.error??Math.random()<(.010+.07*strain*strain)*(1-.4*this.focus)*(1-.6*this.tough)+.85*this.legs.slip
    return best
  }
}
