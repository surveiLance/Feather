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
// How warmly to clap for a point, 0 to 1. Long rallies and kills earn more, and
// a serve that misses gets a polite few.
export function applause({hits=0,smashed=false,over=false,fault=false}={}){
  if(over)return 1
  if(fault)return .15
  return Math.min(1,.3+.035*Math.max(0,hits-2)+(smashed?.25:0))
}
// Everyone claps in their own rhythm with their own hands: a short burst of
// air, ringing low for cupped palms and high for flat ones. They join in one
// by one and stop the same way.
async function clapping(people,seconds,copies){
  const length=Math.ceil(rate*(seconds+.75)),ctx=new OfflineAudioContext(2,length,rate)
  const dry=ctx.createBuffer(2,length,rate),ears=[dry.getChannelData(0),dry.getChannelData(1)]
  for(let n=0;n<people;n++){
    const every=rand(.17,.27),first=rand(0,.4)*Math.random(),last=seconds*rand(.5,1),seat=rand(0,1)
    // A few sit close by and stand out from the rest.
    const loud=.16+.84*Math.random()**3
    const pitch=rand(750,2500),ring=Math.exp(-Math.PI*pitch/rand(1.3,2.6)/rate)
    for(let t=first;t<last;t+=every*rand(.88,1.12)){
      const fade=Math.min(1,(t-first)/.25+.5)*Math.min(1,(last-t)/.6+.25),gain=loud*fade*rand(.6,1)
      const turn=2*Math.PI*pitch*rand(.93,1.07)/rate,a=2*ring*Math.cos(turn),b=-ring*ring,die=Math.exp(-1/(rate*rand(.002,.0045)))
      let y1=0,y2=0,air=gain
      for(let i=Math.floor(t*rate),end=Math.min(length,i+640);i<end;i++){
        const x=(Math.random()*2-1)*air,y=x+a*y1+b*y2
        air*=die
        // Taking the last sample but one away keeps the rumble out.
        const v=(y-y2)*(1-ring)*2+x*.25
        y2=y1;y1=y
        ears[0][i]+=v*Math.sqrt(1-seat);ears[1][i]+=v*Math.sqrt(seat)
      }
    }
  }
  const source=ctx.createBufferSource(),low=ctx.createBiquadFilter(),far=ctx.createBiquadFilter()
  source.buffer=dry
  low.type='highpass';low.frequency.value=330
  far.type='lowpass';far.frequency.value=7200
  // Some of it straight from the seats, the rest off the walls.
  const near=ctx.createGain(),hall=stand(ctx,copies),walls=ctx.createGain()
  near.gain.value=1;walls.gain.value=.4
  source.connect(near).connect(low);source.connect(hall).connect(walls).connect(low)
  low.connect(far).connect(ctx.destination)
  source.start()
  // Single claps are all peak. Round those off so the crowd can be heard.
  const out=level(await ctx.startRendering())
  for(const side of [0,1]){const d=out.getChannelData(side);for(let i=0;i<d.length;i++)d[i]=.9*Math.tanh(d[i]*2.6)}
  return out
}
// Two takes each of a few people, a section and the whole stand.
export async function crowdClaps(){
  const takes=await Promise.all([[12,1.7,6],[12,1.7,6],[30,2.2,8],[30,2.2,8],[64,2.8,12],[64,2.8,12]].map(a=>clapping(...a)))
  return [takes.slice(0,2),takes.slice(2,4),takes.slice(4)]
}
// Two takes each of a few fans, a section and the whole stand.
export async function crowdShouts(){
  const takes=await Promise.all([[18,.34,12],[18,.34,12],[40,.42,40],[40,.42,40],[64,.5,90],[64,.5,90]].map(a=>render(...a)))
  return [takes.slice(0,2),takes.slice(2,4),takes.slice(4)]
}
