// Decides when the crowd reacts and how much. No audio in here.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const energies={Calm:.62,Lively:1,Wild:1.4}
export const soundDefaults={shots:80,steps:70,crowd:75,smashes:true,clears:true,cheers:true,murmur:true,energy:'Lively'}
export function readSound(saved){
  const result={...soundDefaults}
  for(const [key,value] of Object.entries(soundDefaults)){
    const v=saved?.[key]
    if(typeof value==='number'&&Number.isFinite(v))result[key]=clamp(Math.round(v),0,100)
    else if(typeof value==='boolean'&&typeof v==='boolean')result[key]=v
  }
  if(Object.hasOwn(energies,saved?.energy))result.energy=saved.energy
  return result
}
export class Crowd{
  constructor(options=soundDefaults){
    this.options=options
    this.hits=0
    this.live=false
  }
  // Interest builds with every shot. A long rally has the whole hall in it.
  get heat(){return clamp((this.hits-1)*energies[this.options.energy]/13)}
  rally(){this.hits=0;this.live=true}
  // Returns how hard to shout, from 0 to 1, or 0 to stay quiet.
  hit(stroke,height,power){
    this.hits++
    const {heat,options}=this
    const boost=energies[options.energy]
    if(stroke===3&&power>.55)return options.smashes?clamp((.3+.7*heat)*boost,.12,1):0
    // Only a real overhead clear. Lifts and serves stay quiet.
    if(stroke===0&&height>1.75&&this.hits>2)return options.clears?clamp((.1+.72*heat)*boost,.08,.9):0
    return 0
  }
  // An error draws a groan. A long rally gets a cheer whoever wins it.
  point({won,error,over}){
    const {heat,options}=this
    this.hits=0
    if(!this.live||!options.cheers)return null
    this.live=false
    const boost=energies[options.energy]
    return {
      groan:error?clamp((.25+.6*heat)*boost):0,
      cheer:over?1:clamp((error?.1+.5*heat:.32+.68*heat)*(won?1:.72)*boost),
      claps:clamp((.4+.5*heat)*boost)
    }
  }
}
