// Crowd sound built from many separate synthetic voices, rendered once in the
// background. Every person gets their own pitch, timing, mouth shape and seat.
const rate=32000
const rand=(a,b)=>a+Math.random()*(b-a)
const spread=()=>(Math.random()+Math.random()+Math.random())/1.5-1 // bell curve, -1 to 1

// First three resonances of the mouth at the start and end of each call.
const mouths={
  ey:[[560,1800,2550],[390,2240,2850]],
  oh:[[560,960,2450],[410,760,2350]],
  ah:[[760,1250,2550],[700,1180,2500]],
  wo:[[380,760,2300],[720,1200,2500]]
}
function noise(ctx,seconds){
  const buffer=ctx.createBuffer(1,Math.ceil(rate*seconds),rate)
  const d=buffer.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  return buffer
}
function voice(ctx,out,breath,{mouth,at,length,pitch,bend,level}){
  const high=Math.random()<.38
  const f0=pitch*(high?rand(1.35,1.85):rand(.82,1.2))
  const size=(high?1.13:1)*rand(.94,1.07)
  const end=at+length
  const osc=ctx.createOscillator()
  osc.type='sawtooth'
  osc.frequency.setValueAtTime(f0*.86,at)
  osc.frequency.linearRampToValueAtTime(f0*1.05,at+.075)
  osc.frequency.linearRampToValueAtTime(f0*bend,end)
  // Shouting is rough. Small fast pitch wobble keeps voices from buzzing in tune.
  const rough=ctx.createOscillator(),depth=ctx.createGain()
  rough.frequency.value=rand(19,43)
  depth.gain.value=f0*rand(.012,.034)
  rough.connect(depth).connect(osc.frequency)
  const air=ctx.createBufferSource(),airLevel=ctx.createGain()
  air.buffer=breath
  airLevel.gain.value=rand(.10,.24)
  air.connect(airLevel)
  const body=ctx.createGain(),seat=ctx.createStereoPanner()
  const loud=level*rand(.45,1)
  body.gain.setValueAtTime(0,at)
  body.gain.linearRampToValueAtTime(loud,at+rand(.028,.06))
  body.gain.setValueAtTime(loud,at+length*.45)
  body.gain.exponentialRampToValueAtTime(loud*.02,end)
  body.gain.linearRampToValueAtTime(0,end+.02)
  seat.pan.value=rand(-.95,.95)
  const [from,to]=mouths[mouth]
  from.forEach((f,i)=>{
    const formant=ctx.createBiquadFilter(),gain=ctx.createGain()
    formant.type='bandpass'
    formant.Q.value=[5.5,9,9][i]
    formant.frequency.setValueAtTime(f*size,at)
    formant.frequency.linearRampToValueAtTime(to[i]*size,at+length*.7)
    gain.gain.value=[1,.8,.42][i]
    osc.connect(formant)
    airLevel.connect(formant)
    formant.connect(gain).connect(body)
  })
  body.connect(seat).connect(out)
  for(const node of [osc,rough,air]){node.start(at);node.stop(end+.03)}
}
function finish(buffer,peak){
  let max=0
  const sides=[0,1].map(i=>buffer.getChannelData(i))
  for(const d of sides)for(const v of d)max=Math.max(max,Math.abs(v))
  for(const d of sides)for(let i=0;i<d.length;i++)d[i]*=peak/(max||1)
  return buffer
}
async function render(seconds,build,peak=.9){
  const ctx=new OfflineAudioContext(2,Math.ceil(rate*seconds),rate)
  // The far stands sound softer and duller than the people beside the court.
  const near=ctx.createGain(),far=ctx.createBiquadFilter()
  far.type='lowpass'
  far.frequency.value=1900
  near.connect(ctx.destination)
  far.connect(ctx.destination)
  build(ctx,n=>n%3?far:near,noise(ctx,seconds))
  return finish(await ctx.startRendering(),peak)
}
const shout=(people,length,jitter)=>render(length+.5,(ctx,seat,breath)=>{
  for(let n=0;n<people;n++)voice(ctx,seat(n),breath,{
    mouth:'ey',at:.06+jitter*(spread()+1)/2,length:length*rand(.72,1.12),pitch:rand(170,235),bend:rand(.76,.92),level:1})
})
const groan=()=>render(1.7,(ctx,seat,breath)=>{
  for(let n=0;n<44;n++)voice(ctx,seat(n),breath,{
    mouth:'oh',at:rand(.02,.2),length:rand(.75,1.3),pitch:rand(135,190),bend:rand(.6,.75),level:1})
})
const roar=()=>render(3,(ctx,seat,breath)=>{
  for(let n=0;n<76;n++)voice(ctx,seat(n),breath,{
    mouth:['ah','ey','wo'][n%3],at:rand(0,.22)+(n%4?0:rand(.3,1)),length:rand(1,1.9),pitch:rand(180,275),bend:rand(.8,1.04),level:1})
})
const clapping=()=>render(3.2,(ctx,seat,breath)=>{
  for(let person=0;person<46;person++){
    const tone=ctx.createBiquadFilter(),level=ctx.createGain(),side=ctx.createStereoPanner()
    tone.type='bandpass'
    tone.frequency.value=rand(850,2300)
    tone.Q.value=rand(.8,1.8)
    side.pan.value=rand(-1,1)
    level.gain.value=0
    const source=ctx.createBufferSource()
    source.buffer=breath
    source.connect(tone).connect(level).connect(side).connect(seat(person))
    source.start(0)
    const loud=rand(.3,1),every=rand(.17,.27),stop=rand(1.7,3)
    for(let t=rand(0,.4);t<stop;t+=every*rand(.9,1.1)){
      const fade=Math.min(1,(3.1-t)/1.6)
      level.gain.setValueAtTime(loud*fade,t)
      level.gain.exponentialRampToValueAtTime(.001,t+.035)
    }
  }
},.8)
// Low chatter that loops without a seam. The tail is folded over the start.
async function chatter(){
  const length=7,overlap=1
  const raw=await render(length+overlap,(ctx,seat,breath)=>{
    for(let n=0;n<210;n++)voice(ctx,seat(1),breath,{
      mouth:['oh','ah','wo','ey'][n%4],at:rand(0,length+overlap-.5),length:rand(.12,.38),pitch:rand(105,165),bend:rand(.85,1.1),level:.5})
  },.6)
  const loop=new AudioBuffer({length:rate*length,numberOfChannels:2,sampleRate:rate})
  for(const side of [0,1]){
    const a=raw.getChannelData(side),b=loop.getChannelData(side)
    for(let i=0;i<b.length;i++){
      const u=i/(rate*overlap)
      b[i]=u<1?a[i]*Math.sqrt(u)+a[i+b.length]*Math.sqrt(1-u):a[i]
    }
  }
  return loop
}
export async function crowdVoices(){
  const [few,few2,some,some2,all,all2,oh,cheer,claps,murmur]=await Promise.all([
    shout(9,.42,.12),shout(9,.42,.12),shout(30,.5,.1),shout(30,.5,.1),shout(78,.62,.09),shout(78,.62,.09),
    groan(),roar(),clapping(),chatter()])
  return {shouts:[[few,few2],[some,some2],[all,all2]],oh,cheer,claps,murmur}
}
