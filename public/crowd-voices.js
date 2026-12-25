// Crowd sound built from many separate synthetic voices, rendered once in the
// background. Every person gets their own pitch, timing, mouth shape and seat.
const rate=32000
const rand=(a,b)=>a+Math.random()*(b-a)
const spread=()=>(Math.random()+Math.random()+Math.random())/1.5-1 // bell curve, -1 to 1

// First three resonances of the mouth at the start and end of each call.
const mouths={
  ey:[[790,1750,2650],[520,2180,2900]],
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
function voice(ctx,out,breath,{mouth,at,length,pitch,bend,level,punch}){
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
  body.gain.linearRampToValueAtTime(loud,at+(punch?rand(.012,.03):rand(.028,.06)))
  // A shouted "HEY" hits hard, then rings on.
  if(punch)body.gain.exponentialRampToValueAtTime(loud*.8,at+length*.3)
  body.gain.setValueAtTime(punch?loud*.8:loud,at+length*.6)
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
// A stand full of people. Each rendered voice is repeated from many seats a few
// milliseconds apart, so dozens of voices become a wall of hundreds.
function stands(ctx,spread,copies,tail){
  const buffer=ctx.createBuffer(2,Math.ceil(rate*(spread+tail)),rate)
  for(const side of [0,1]){
    const d=buffer.getChannelData(side)
    for(let n=0;n<copies;n++)d[Math.floor(Math.random()**1.5*spread*rate)]+=(Math.random()<.5?-1:1)*rand(.3,1)/Math.sqrt(copies)
    let soft=0
    for(let i=Math.floor(rate*.02);i<d.length;i++){
      soft+=((Math.random()*2-1)-soft)*.5
      d[i]+=soft*.022*Math.exp(-i/rate*5.5)
    }
  }
  const crowd=ctx.createConvolver()
  crowd.normalize=false
  crowd.buffer=buffer
  crowd.connect(ctx.destination)
  return crowd
}
// Big hall drum, the kind fans bring to matches.
function drum(ctx,out,breath,at,level){
  const skin=ctx.createOscillator(),env=ctx.createGain()
  skin.frequency.setValueAtTime(165,at)
  skin.frequency.exponentialRampToValueAtTime(68,at+.11)
  env.gain.setValueAtTime(0,at)
  env.gain.linearRampToValueAtTime(level,at+.004)
  env.gain.exponentialRampToValueAtTime(level*.002,at+.42)
  skin.connect(env).connect(out)
  skin.start(at);skin.stop(at+.44)
  burst(ctx,out,breath,at,level*.5,1500,.7,.03)
}
function burst(ctx,out,breath,at,level,pitch,q,length){
  const source=ctx.createBufferSource(),tone=ctx.createBiquadFilter(),env=ctx.createGain()
  source.buffer=breath
  tone.type='bandpass'
  tone.frequency.value=pitch
  tone.Q.value=q
  env.gain.setValueAtTime(level,at)
  env.gain.exponentialRampToValueAtTime(level*.004,at+length)
  source.connect(tone).connect(env).connect(out)
  source.start(at,Math.random()*.3);source.stop(at+length+.01)
}
// Two fingers in the mouth: a pure tone that swoops up and drops.
function whistle(ctx,out,at,length){
  const tone=ctx.createOscillator(),env=ctx.createGain(),side=ctx.createStereoPanner(),f=rand(2300,3100)
  tone.frequency.setValueAtTime(f*.72,at)
  tone.frequency.exponentialRampToValueAtTime(f,at+length*.3)
  tone.frequency.setValueAtTime(f,at+length*.6)
  tone.frequency.exponentialRampToValueAtTime(f*.68,at+length)
  env.gain.setValueAtTime(0,at)
  env.gain.linearRampToValueAtTime(rand(.25,.6),at+.03)
  env.gain.setValueAtTime(.3,at+length*.75)
  env.gain.linearRampToValueAtTime(0,at+length)
  side.pan.value=rand(-.9,.9)
  tone.connect(env).connect(side).connect(out)
  tone.start(at);tone.stop(at+length)
}
async function render(seconds,build,peak=.9,room){
  const ctx=new OfflineAudioContext(2,Math.ceil(rate*seconds),rate)
  // The far stands sound softer and duller than the people beside the court.
  const near=ctx.createGain(),far=ctx.createBiquadFilter()
  far.type='lowpass'
  far.frequency.value=room?3400:1900
  const out=room?stands(ctx,...room):ctx.destination
  near.connect(ctx.destination)
  if(room)near.connect(out)
  far.connect(out)
  build(ctx,n=>n%3?far:near,noise(ctx,seconds))
  return finish(await ctx.startRendering(),peak)
}
// size 0: a few fans. 1: a section. 2: the whole hall, with drum and clappers.
const shout=(people,length,size)=>render(length+.5,(ctx,seat,breath)=>{
  for(let n=0;n<people;n++)voice(ctx,seat(n),breath,{punch:true,
    mouth:'ey',at:.02+.05*(spread()+1)/2,length:length*rand(.7,1.1),pitch:rand(235,330),bend:rand(.7,.86),level:1})
  // The breathy "h" that starts everyone together.
  for(let n=0;n<8;n++)burst(ctx,seat(n),breath,.012+.004*n,.5+.25*size,rand(1300,2600),1.2,.07)
  if(size)drum(ctx,ctx.destination,breath,.03,size*.6)
  if(size===2)for(let n=0;n<26;n++)burst(ctx,seat(n),breath,.03+rand(0,.035),1.6,rand(900,1900),2.2,.045)
},.92,[.035+.02*size,[10,36,90][size],[.35,.5,.6][size]])
const groan=()=>render(1.7,(ctx,seat,breath)=>{
  for(let n=0;n<44;n++)voice(ctx,seat(n),breath,{
    mouth:'oh',at:rand(.02,.2),length:rand(.75,1.3),pitch:rand(135,190),bend:rand(.6,.75),level:1})
})
// A won point: the first big "YEAH", then people jump up, whistle and drum.
const roar=()=>render(3.2,(ctx,seat,breath)=>{
  for(let n=0;n<80;n++)voice(ctx,seat(n),breath,{punch:n%2,
    mouth:['ah','ey','wo'][n%3],at:n%2?rand(.01,.08):rand(.15,1.1),length:rand(.9,1.8),pitch:rand(235,345),bend:rand(.78,1.02),level:1})
  for(let n=0;n<7;n++)whistle(ctx,seat(0),rand(.25,1.9),rand(.3,.6))
  for(const at of [.03,.42,.61,.80,1.19,1.38,1.57])drum(ctx,ctx.destination,breath,at,.85*(1-at*.25))
},.92,[.07,80,.7])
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
    shout(14,.42,0),shout(14,.42,0),shout(34,.5,1),shout(34,.5,1),shout(64,.62,2),shout(64,.62,2),
    groan(),roar(),clapping(),chatter()])
  return {shouts:[[few,few2],[some,some2],[all,all2]],oh,cheer,claps,murmur}
}
