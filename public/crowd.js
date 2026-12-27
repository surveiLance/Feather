// The stand shouts "HEY!" with a smash. Every person is a separate voice with
// their own pitch, timing and seat, heard only through the hall, never up close.
const rate=32000
const rand=(a,b)=>a+Math.random()*(b-a)
// First three resonances of the mouth as "hey" opens and closes.
const from=[690,1720,2600],to=[480,2150,2850]

// How hard to shout, 0 to 1. A jump smash always gets the hall going. A
// standing smash only does at times, more often as the rally grows.
export function smashShout(stroke,power,hits,jumped=false,luck=Math.random()){
  if(stroke!==3||power<=.55)return 0
  const shots=Math.max(0,hits-1)
  if(!jumped&&luck>=Math.min(.9,.4+.06*shots))return 0
  return Math.min(1,(jumped?.6:.34)+.055*shots)
}
function voice(ctx,out,breath,length){
  const at=.03+.07*(Math.random()+Math.random())/2,end=at+length*rand(.75,1.1)
  const high=Math.random()<.35
  const f0=high?rand(330,430):rand(190,290),size=(high?1.13:1)*rand(.93,1.08)
  const cords=ctx.createOscillator(),rough=ctx.createOscillator(),depth=ctx.createGain()
  cords.type='sawtooth'
  cords.frequency.setValueAtTime(f0*.88,at)
  cords.frequency.linearRampToValueAtTime(f0*1.06,at+.07)
  cords.frequency.linearRampToValueAtTime(f0*rand(.72,.86),end)
  // A shout is rough, never a clean note.
  rough.frequency.value=rand(27,68)
  depth.gain.value=f0*rand(.03,.075)
  rough.connect(depth).connect(cords.frequency)
  const air=ctx.createBufferSource(),airLevel=ctx.createGain(),body=ctx.createGain(),seat=ctx.createStereoPanner()
  air.buffer=breath
  // The "h" is all breath, then the voice takes over.
  airLevel.gain.setValueAtTime(1.6,at)
  airLevel.gain.exponentialRampToValueAtTime(.45,at+.09)
  air.connect(airLevel)
  const loud=rand(.4,1)
  body.gain.setValueAtTime(0,at)
  body.gain.linearRampToValueAtTime(loud,at+rand(.02,.045))
  body.gain.setValueAtTime(loud,at+length*.42)
  body.gain.exponentialRampToValueAtTime(loud*.01,end)
  body.gain.linearRampToValueAtTime(0,end+.02)
  seat.pan.value=rand(-1,1)
  from.forEach((f,i)=>{
    const mouth=ctx.createBiquadFilter(),level=ctx.createGain()
    mouth.type='bandpass'
    mouth.Q.value=[4,6,6][i]
    mouth.frequency.setValueAtTime(f*size,at)
    mouth.frequency.linearRampToValueAtTime(to[i]*size,at+length*.7)
    level.gain.value=[1,.7,.35][i]
    cords.connect(mouth)
    airLevel.connect(mouth)
    mouth.connect(level).connect(body)
  })
  body.connect(seat).connect(out)
  cords.start(at);rough.start(at);air.start(at,Math.random()*.4)
  for(const node of [cords,rough,air])node.stop(end+.03)
}
// Dozens of voices, each repeated from many seats, plus the hall behind them.
function stand(ctx,copies){
  const seconds=.9,buffer=ctx.createBuffer(2,Math.ceil(rate*seconds),rate)
  for(const side of [0,1]){
    const d=buffer.getChannelData(side)
    for(let n=0;n<copies;n++)d[Math.floor(rand(0,.07)*rate)]+=(Math.random()<.5?-1:1)*rand(.3,1)/Math.sqrt(copies)
    let soft=0
    for(let i=Math.floor(rate*.025);i<d.length;i++){
      soft+=((Math.random()*2-1)-soft)*.42
      d[i]+=soft*.034*Math.exp(-i/rate*5)
    }
  }
  const hall=ctx.createConvolver()
  hall.normalize=false
  hall.buffer=buffer
  return hall
}
async function render(people,length,copies){
  const ctx=new OfflineAudioContext(2,Math.ceil(rate*(length+.75)),rate)
  const breath=ctx.createBuffer(1,rate*2,rate),d=breath.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  const seats=ctx.createGain(),low=ctx.createBiquadFilter(),far=ctx.createBiquadFilter()
  low.type='highpass';low.frequency.value=260
  far.type='lowpass';far.frequency.value=3600
  seats.connect(stand(ctx,copies)).connect(low).connect(far).connect(ctx.destination)
  for(let n=0;n<people;n++)voice(ctx,seats,breath,length)
  return level(await ctx.startRendering())
}
// The same peak for every take.
function level(out){
  let max=0
  for(const side of [0,1])for(const v of out.getChannelData(side))max=Math.max(max,Math.abs(v))
  for(const side of [0,1]){const x=out.getChannelData(side);for(let i=0;i<x.length;i++)x[i]*=.9/(max||1)}
  return out
}
// How the stand takes a point, from 0 to 1. Nobody cheers a missed serve or a
// quick mistake. A normal point gets a little. The big ones are long rallies,
// a kill at the end of one, and match point.
export function applause({hits=0,smashed=false,over=false,fault=false,error=false}={}){
  if(over)return 1
  if(fault||error&&hits<6)return 0
  const rally=Math.min(1,Math.max(0,hits-3)/14)
  return Math.min(1,.15+.6*rally+(smashed?.2+.15*rally:0)-(error?.1:0))
}
export const roaring=.62
// Two takes each of a few fans, a section and the whole stand.
export async function crowdShouts(){
  const takes=await Promise.all([[18,.34,12],[18,.34,12],[40,.42,40],[40,.42,40],[64,.5,90],[64,.5,90]].map(a=>render(...a)))
  return [takes.slice(0,2),takes.slice(2,4),takes.slice(4)]
}
