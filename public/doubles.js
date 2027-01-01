import {TeamMatch} from './teams.js'
import {roster,partnerLevel} from './modes.js'
import {rackets as designs} from './rackets.js'
const racketCount=designs.length

// Offline doubles. You and a bot partner share the near court against two bots.
export class SoloDoubles{
  constructor(rules,sound,{skins,rackets,lefty,lefties=[]},options){
    this.rules=rules
    this.sound=sound
    this.score=[0,0]
    this.energy=100
    Object.assign(this,{stamina:true,beginner:false,moveAssist:false},options)
    const {cast}=this
    const others=cast||roster.filter(i=>!skins.includes(i))
    // A tournament gives each opponent a way of playing.
    const [mateRacket,secondRacket]=this.gear||[],[tune,secondTune]=this.tunes||[]
    this.match=new TeamMatch([
      {id:0,skin:skins[0],racket:rackets[0],lefty},{bot:rules.level,skin:skins[1],racket:rackets[1],lefty:lefties[0],tune},
      {bot:partnerLevel(rules),skin:others[0],racket:mateRacket??(rackets[0]+1)%racketCount,lefty:lefties[1]},
      {bot:rules.level,skin:others[1],racket:secondRacket??(rackets[1]+1)%racketCount,lefty:lefties[2],tune:secondTune}
    ],this.stamina,this.beginner)
    this.match.target=this.target||21
    if(this.stats)this.match.give(this.match.seats.map(s=>s.skin))
    this.started=false
    this.sync()
  }
  // What the two of them have left together, for the scoreboard.
  get legs(){const [a,b]=[1,3].map(i=>this.match.games[i].legs.energy);return {energy:(a+b)/2}}
  start(){this.started=true;this.sync()}
  press(key){
    if(!this.started&&['j','k','l','i','enter'].includes(key))this.start()
    this.match.press(0,key,true)
  }
  cheer(kind){return this.match.games[0].cheer(kind)}
  next(){return this.match.next()}
  // The serve waits while you look at the emote wheel.
  set choosing(on){this.match.games[0].choosing=on}
  release(key){this.match.press(0,key,false)}
  step(input){
    if(!this.started)return
    for(const i of this.match.ids){
      const g=this.match.games[i]
      g.stamina=this.stamina||!!g.cpu
      g.beginner=this.beginner
      g.rate=this.rate||.85
      if(!g.stamina)g.energy=100
    }
    this.match.games[0].moveAssist=this.moveAssist
    // Movement held between points or across a serve still counts.
    const held=this.match.input[0]
    for(const key of ['w','a','s','d','shift']){
      if(input.has(key))held.add(key)
      else held.delete(key)
    }
    this.match.step()
  }
  // Copy one picture per rendered frame rather than per simulation step.
  sync(){
    const {events,stamina,beginner,...view}=this.match.state(0)
    Object.assign(this,view)
    if(this.started&&this.phase==='ready')this.phase='intro'
    this.path=view.trail.map(([x,y,z])=>({x,y,z}))
    this.tick=this.path.length-1
    for(const event of events)this.sound(...event)
  }
}
