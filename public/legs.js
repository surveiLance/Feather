// How tired a bot is. A short rally costs next to nothing. In a long one it
// slows down and starts to slip up, so no rally lasts forever. Most of it comes
// back between two points.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const winded=55

export class Legs{
  // `stamina` is what this character is good at (stats.js), 0 for average.
  // `tough` is for a Legend, who lasts far longer than anybody else.
  constructor(stamina=0,tough=0){
    this.energy=100
    this.empty=0 // shots played with nothing left
    this.effort=(1-.18*stamina)*(1-.42*tough)
  }
  spend(cost){this.energy=clamp(this.energy-cost*this.effort,0,100)}
  run(metres){this.spend(metres)}
  hit({smash=false,jump=false,stretch=0}={}){
    if(!this.energy)this.empty++
    this.spend((smash?5:3.4+1.6*clamp(stretch))+(jump?1.5:0))
  }
  rest(){this.energy+=(100-this.energy)*.68;this.empty=0}
  // From 0 to 1. Nothing shows until a good part of it is gone.
  get tired(){return clamp(1-this.energy/winded)}
  // The odds of simply missing the next one. Once empty they climb with every shot.
  get slip(){return Math.min(.85,.2*this.tired**1.5+.09*this.empty)}
  // The same bot, on heavier legs: in singles and in doubles.
  slow(level){
    const t=this.tired
    return t?{...level,run:level.run*(1-.2*t),reaction:level.reaction+.05*t,reach:level.reach*(1-.12*t)}:level
  }
  slowDuo(cpu){
    const t=this.tired
    return t?{...cpu,speed:cpu.speed*(1-.17*t),delay:cpu.delay+.06*t,steady:cpu.steady+.6*t}:cpu
  }
}
