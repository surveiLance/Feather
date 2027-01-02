// A live rally in the "Learn to play" window, one after another.
import {Scout} from './demo.js'
import {Keypad} from './keypad.js'
import {Smooth} from './smooth.js'
import {resize,draw} from './arena.js'
import {preferences} from './controls.js'
import {dt} from './physics.js'
const rest=1.5
export class Preview{
  constructor(el){
    this.el=el
    this.canvas=el.querySelector('canvas')
    this.ctx=this.canvas.getContext('2d')
    this.pad=new Keypad(el.querySelector('.keypad'))
    this.says=el.querySelector('p')
    this.smooth=new Smooth()
    this.on=false
  }
  // From the beginning, with the controls as they are set now.
  start(){
    this.on=true
    this.sized=false
    this.ghost=null
    this.seed=1
    this.again()
    this.pad.show()
    this.say(null)
  }
  again(){
    this.scout=new Scout({beginner:preferences.beginner,lefty:preferences.lefty},this.seed)
    this.canvas.classList.remove('ready')
  }
  stop(){this.on=false;this.ghost=this.scout=null}
  fit(){if(this.canvas.clientWidth){resize(this.canvas);this.sized=true}}
  say(words){
    if(words===this.said)return
    this.said=words
    const [title,note]=this.says.children
    title.textContent=words?.title||'Sample rally'
    note.textContent=words?.note||'Watch the controls light up'
  }
  frame(ms){
    if(!this.sized)this.fit()
    if(this.scout){
      const found=this.scout.seek()
      if(found&&(!this.ghost||this.over>rest)){
        Object.assign(this,{ghost:found,seed:this.scout.seed,scout:null,over:0,left:0,steps:0,rate:1})
        this.smooth.clear()
        this.canvas.classList.add('ready')
      }
    }
    const seconds=Math.min(.06,Math.max(0,(ms-(this.last||ms))/1000)),{ghost}=this
    this.last=ms
    if(!ghost)return
    const {g}=ghost
    if(g.phase==='rest')this.over+=seconds
    this.rate+=(ghost.pace-this.rate)*Math.min(1,seconds*14)
    this.left+=seconds*.85*this.rate
    while(this.left>=dt){if(this.over<rest)ghost.step();this.left-=dt;this.steps++}
    if(this.over>rest&&!this.scout)this.again()
    this.say(this.over?{title:'Point!',note:'The shuttle landed on their side'}:ghost.says)
    this.pad.light(ghost.keys)
    draw(this.ctx,this.smooth.view(g,this.steps,this.left/dt))
  }
}
