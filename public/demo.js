// The game playing itself, pressing the same keys a person would. New players
// watch a whole rally before they start, and every tutorial step shows its move.
import {Practice,bestShot} from './practice.js'
import {dt} from './physics.js'
import {best} from './service.js'

const middle=key=>(best[key][0]+best[key][1])/2
const moves=['w','a','s','d']
const sides={'-1':'to the left',0:'straight',1:'to the right'}
const named={i:['Clear','High and deep'],j:['Drop','Soft and short'],net:['Net shot','Just over the net'],k:['Drive','Flat and fast'],l:['Jump smash','Hard and down']}
// The same seed always plays the same rally. Nothing else in the game feels it.
function luck(seed){
  let s=seed*7919+1
  const next=()=>(s=s*16807%2147483647)/2147483647
  return f=>{
    const {random}=Math
    Math.random=next
    try{return f()}finally{Math.random=random}
  }
}
// Somebody else's hands on the controls. `keys` is what they hold right now.
export class Ghost{
  constructor(g,lesson=null){
    Object.assign(this,{g,lesson,keys:new Set(),taps:new Map(),says:null,shots:[],time:0,focus:0,turn:-1,key:null})
  }
  press(key){
    if(this.keys.has(key))return
    this.keys.add(key)
    this.g.press(key)
  }
  lift(key){if(this.keys.delete(key))this.g.release(key)}
  // Down and up again, but long enough to be seen.
  tap(key,time=.3){this.press(key);this.taps.set(key,time)}
  say(title,note,keys){
    if(this.says?.title===title&&this.says.note===note)return
    this.says={title,note,keys}
  }
  // Time slows down for a moment when a shot is picked, to see which key it was.
  look(time=.42){this.focus=time}
  get pace(){return this.focus>0?.4:1}
  run(x,z){
    const a=this.g.player
    for(const [key,by] of [['a',a.x-x],['d',x-a.x],['w',a.z-z],['s',z-a.z]]){
      if(by>.26)this.press(key)
      else if(by<.1)this.lift(key)
    }
  }
  stop(){for(const key of moves)this.lift(key)}
  step(){
    const {g}=this
    this.time+=dt
    this.focus-=dt
    for(const [key,left] of this.taps){
      if(left>dt)this.taps.set(key,left-dt)
      else{this.taps.delete(key);this.lift(key)}
    }
    if(g.phase==='serve')this.serve()
    else if(g.lessonTarget)this.walk()
    else if(g.phase==='incoming')this.play()
    else if(g.phase!=='ready')for(const key of [...this.keys])if(!this.taps.has(key))this.lift(key)
    g.step(this.keys)
  }
  walk(){
    const {g}=this,{x,z}=g.lessonTarget
    if(this.time<.7)return
    this.say('Run','Follow the green circle',moves)
    if(Math.hypot(x-g.player.x,z-g.player.z)<.3)this.stop()
    else this.run(x,g.player.z)
  }
  serve(){
    const {g}=this
    if(this.time<.9)return
    if(g.beginner){
      if(g.serviceKey)return
      this.say('Serve','One press starts the point',[' '])
      this.tap(' ',.4)
      return
    }
    const key=this.lesson?.shotName||'i'
    this.say('Serve',key==='j'?'Hold, then let go on the bright green':'Hold, then let go',[key])
    this.press(key)
    if(g.charge>=middle(key))this.lift(key)
  }
  play(){
    const {g,lesson}=this,left=g.contactTime-g.tick*dt
    if(g.path!==this.path){this.path=g.path;this.key=null;this.aimed=false}
    if(this.key)return
    if(g.beginner){this.easy(left);return}
    const {x,z}=g.guide
    if(!lesson||lesson.run){
      if(Math.hypot(x-g.player.x,z-g.player.z)>.4&&left>.7)this.say('Run','Follow the green circle',moves)
      this.run(x,z)
    }
    if(left>(lesson?1:.66))return
    this.stop()
    const key=this.key=lesson?lesson.shot:this.choose()
    const side=lesson?lesson.side==='d'?1:0:key==='l'?0:this.shots.length%2?1:-1
    const [title,note]=named[g.netOnly&&key==='j'?'net':key]
    this.shots.push(key)
    this.say(lesson&&key==='l'?'Smash':title,note+(side?', '+sides[side]:''),[key,...(side?[side>0?'d':'a']:[]),...(key==='l'&&!lesson?[' ']:[])])
    this.press(key)
    if(side)this.press(side>0?'d':'a')
    if(key==='l'&&!lesson)this.tap(' ',.4)
    this.look()
  }
  choose(){
    const {g}=this
    if(bestShot(g)===3)return 'l'
    return g.netOnly||this.shots.length%2?'j':'i'
  }
  // Beginners only aim and hit. The run happens by itself.
  easy(left){
    const {g,lesson}=this,side=lesson?lesson.side||0:this.shots.length%3-1
    if(left>.75){this.say('You run by yourself','Just get ready to hit',[]);return}
    if(side&&!this.aimed&&left<=.7){
      this.aimed=true
      this.tap(side>0?'d':'a',.45)
      this.say('Aim','Press it before you hit',[side>0?'d':'a'])
      this.look(.3)
    }
    if(left>.42)return
    const shot=['i','k','j','l'][bestShot(g)]
    this.key=' '
    this.shots.push(shot)
    const smash=shot==='l'&&(!lesson||!!lesson.feed)
    this.say(smash?'Hit: a smash!':'Hit',lesson?.side?'It goes '+sides[lesson.side]:smash?'It always picks the best shot':'One button for every shot',[' '])
    this.tap(' ',.4)
    this.look()
  }
}
const over=g=>g.phase==='rest'||g.phase==='over'
function rally(seed,{beginner,lefty}){
  const lucky=luck(seed)
  return lucky(()=>{
    const g=new Practice(false,()=>{},{mode:'match',level:'Normal',lefty})
    g.beginner=!!beginner
    g.start()
    const ghost=new Ghost(g),step=ghost.step.bind(ghost)
    ghost.step=()=>lucky(step)
    return ghost
  })
}
// A good story: a few different shots, and a smash that wins it.
export function tells({g,shots}){
  return g.phase==='rest'&&g.smashed&&g.score[0]===1&&shots.length>=3&&shots.length<=5&&new Set(shots).size>=(g.beginner?2:3)&&shots.at(-1)==='l'&&(g.beginner||g.player.jumpedAtHit)
}
const longest=13/dt
// Looks for a good rally a little at a time, so that no picture has to wait for it.
export class Scout{
  constructor(options,seed=1){Object.assign(this,{options,seed})}
  // Plays ahead for about this many milliseconds. The rally, once there is one.
  seek(budget=6){
    const until=performance.now()+budget
    while(performance.now()<until){
      this.now??=rally(this.seed,this.options)
      for(let i=0;i<200&&!over(this.now.g);i++)this.now.step()
      if(!over(this.now.g)&&this.now.time<longest*dt)continue
      const found=tells(this.now)
      this.now=null
      if(found)return rally(this.seed++,this.options)
      this.seed++
    }
    return null
  }
}
