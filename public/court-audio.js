import {stand} from './emotes.js'
import {preferences} from './controls.js'
import {crowdShouts} from './crowd.js'
import {wire} from './music.js'

// Real racket hits and court shoes, cut from two match videos. The hall is
// already in the recordings. Power only adds a little weight on top.
const files=['jumpSmash','smash','drop','lift','clear','medium1','medium2','net1','net2','defend',
  'step1','step2','step3','step4','chirp1','chirp2','chirp3','squeak1','squeak2','squeak3','squeak4','squeak5']
const data=files.map(name=>fetch('/'+name+'.wav').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null))
// A real hall of about forty people, from the first few hands to the last ones.
const applause=fetch('/applause.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
const samples=new Map(), last=new Map()
let context,pending,muted=false,mix,voices,hands,clapping,ring=preferences.sound.ring
const vary=amount=>1+(Math.random()*2-1)*amount

// Two faders into one output, plus a short hall echo.
export function mixer(ctx){
  const master=ctx.createGain(),half=ctx.createGain(),clip=ctx.createWaveShaper()
  // Rounds off overlapping peaks only. A compressor's attack is slower than a
  // racket hit, so it would swallow the crack.
  half.gain.value=.5
  clip.curve=Float32Array.from({length:4097},(_,i)=>{
    const x=(i-2048)/1024,size=Math.abs(x)
    return size<.7?x:Math.sign(x)*(.7+.29*Math.tanh((size-.7)/.29))
  })
  master.connect(half).connect(clip).connect(ctx.destination)
  const hall=ctx.createConvolver(),seconds=.85
  const echo=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate)
  for(const side of [0,1]){
    const d=echo.getChannelData(side)
    let soft=0
    for(let i=0;i<d.length;i++){
      const t=i/ctx.sampleRate
      soft+=((Math.random()*2-1)-soft)*.34
      d[i]=t<.011?0:soft*Math.exp(-t*7.4)
    }
  }
  hall.buffer=echo
  const wet=ctx.createGain()
  wet.gain.value=.55
  const bus={ctx,master,hall}
  for(const name of ['shots','steps','crowd','music'])(bus[name]=ctx.createGain()).connect(master)
  hall.connect(wet).connect(bus.shots)
  return bus
}
export function setSound(options=preferences.sound){
  ring=options.ring
  if(!mix)return
  const now=context.currentTime
  for(const name of ['shots','steps','crowd','music'])mix[name].gain.setTargetAtTime(options[name]/(name==='music'?90:80),now,.02)
}

export function unlock(){
  if(!window.AudioContext)return
  if(!context){
    context=new AudioContext({latencyHint:'interactive'})
    mix=mixer(context)
    setSound()
    wire(context,mix.music)
    crowdShouts().then(v=>{voices=v;document.documentElement.dataset.crowd='ready'}).catch(()=>console.warn('Crowd sound unavailable'))
    applause.then(b=>b&&context.decodeAudioData(b)).then(b=>{hands=b;if(b)document.documentElement.dataset.claps='ready'}).catch(()=>console.warn('Clapping unavailable'))
    data.forEach(async (request,i)=>{
      const bytes=await request
      if(!bytes)return
      try{
        samples.set(files[i],await context.decodeAudioData(bytes))
        if(pending?.name===files[i] && performance.now()-pending.at<130){
          play(pending.name,pending.level,pending.far,pending.x,pending.tone)
          pending=null
        }
      }catch{console.warn('Unavailable court sample',files[i])}
    })
  }
  if(context.state==='suspended')context.resume()
}
// The last stand: something winding up, then everything let go at once. Made
// from shaped noise, so it rumbles and tears instead of beeping.
const standFrom=.06,standLength=3.3
async function makeStand(){
  const rate=44100,c=new OfflineAudioContext(2,rate*standLength,rate),blast=stand.blast-standFrom,end=stand.fade-standFrom
  const out=c.createGain(),limit=c.createDynamicsCompressor()
  limit.threshold.value=-10;limit.ratio.value=8;limit.attack.value=.002
  // Rounded off at the top, so it stays a deep rumble that never hurts.
  const soft=c.createBiquadFilter();soft.type='lowpass';soft.frequency.value=1900;soft.Q.value=.5
  out.connect(limit).connect(soft).connect(c.destination)
  const hiss=c.createBuffer(2,rate*2,rate)
  for(const side of [0,1]){
    const d=hiss.getChannelData(side)
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  }
  const at=(param,...points)=>points.forEach(([t,v],i)=>i?param.linearRampToValueAtTime(v,Math.max(0,t)):param.setValueAtTime(v,Math.max(0,t)))
  function noise(type,q,freq,level,grit=0){
    const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain()
    s.buffer=hiss;s.loop=true;s.loopStart=Math.random()
    f.type=type;f.Q.value=q
    at(f.frequency,...freq);at(g.gain,...level)
    let last=s.connect(f)
    if(grit){
      const drive=c.createWaveShaper()
      drive.curve=Float32Array.from({length:1025},(_,i)=>Math.tanh((i-512)/512*grit))
      last=last.connect(drive)
    }
    last.connect(g).connect(out)
    s.start(0,Math.random())
    return g
  }
  // Air drawn in, over a floor that starts to shake.
  noise('bandpass',1.6,[[0,180],[blast-.12,2600]],[[0,0],[.15,.07],[blast-.12,.42],[blast-.04,0]])
  noise('lowpass',.8,[[0,60],[blast-.1,190]],[[0,0],[.2,.5],[blast-.1,1.5],[blast-.03,0]],2)
  // The crack, then a wide torn roar that sweeps with the beam.
  noise('highpass',.5,[[blast,900],[blast+.25,2600]],[[blast-.03,0],[blast+.01,.32],[blast+.09,.14],[blast+.35,0]])
  const roar=noise('lowpass',.9,[[blast,1500],[blast+.3,900],[blast+.55,650],[blast+1.2,1100],[end,700],[end+.5,160]],[[blast-.01,0],[blast+.02,.95],[blast+.3,.62],[end,.55],[end+.45,0]],1.5)
  noise('bandpass',.9,[[blast,150],[end,95]],[[blast-.01,0],[blast+.03,1.8],[end,1.2],[end+.6,0]],3)
  // It flutters like a flame.
  const flutter=c.createOscillator(),depth=c.createGain()
  flutter.type='triangle';flutter.frequency.value=17;depth.gain.value=.10
  flutter.connect(depth).connect(roar.gain)
  flutter.start(blast);flutter.stop(end)
  // One hit in the chest, then what is left smoulders.
  const thump=c.createOscillator(),body=c.createGain()
  at(thump.frequency,[blast,120],[blast+.35,38]);at(body.gain,[blast-.005,0],[blast+.01,1.1],[blast+.7,0])
  thump.connect(body).connect(out);thump.start(Math.max(0,blast-.01));thump.stop(blast+.75)
  noise('highpass',.6,[[end,3200],[standLength,5200]],[[end,0],[end+.3,.05],[standLength,0]])
  return c.startRendering()
}
let standTake,making
const playing=new Map()
// Called with every picture. `all` says who is making a last stand and how far
// along they are: [['player',1.2],…].
export function standSound(all,rate){
  const on=new Map(all.filter(([,t])=>mix&&t>=standFrom&&t<standFrom+standLength-.1))
  if(on.size&&!standTake){making||=makeStand().then(b=>{standTake=b}).catch(()=>{});return}
  for(const [who,p] of playing){
    const t=on.get(who),drift=t===undefined?9:Math.abs(p.t+(context.currentTime-p.at)*p.rate-t)
    if(drift<.3&&p.rate===rate){on.delete(who);continue}
    p.gain.gain.setTargetAtTime(0,context.currentTime,.04)
    p.source.stop(context.currentTime+.25)
    playing.delete(who)
  }
  for(const [who,t] of on){
    const source=context.createBufferSource(),gain=context.createGain(),send=context.createGain()
    source.buffer=standTake;source.playbackRate.value=rate
    // Joining in makes it bigger, not twice as loud.
    gain.gain.value=.34/(1+.7*playing.size);send.gain.value=.25
    source.connect(gain).connect(mix.shots)
    gain.connect(send).connect(mix.hall)
    source.start(0,t-standFrom)
    playing.set(who,{source,gain,t,at:context.currentTime,rate})
  }
}
export function mute(){
  muted=!muted
  pending=null
  mix?.master.gain.setTargetAtTime(muted?0:1,context.currentTime,.015)
  return muted
}
// tone: bus, playback rate, low shelf in dB, body thump and hall send.
export function strike(bus,buffer,level,far,x,{to='shots',rate=1,low=0,body=0,hall=0,metal=0}={}){
  const {ctx}=bus,now=ctx.currentTime
  const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
  source.buffer=buffer
  source.playbackRate.value=rate
  gain.gain.value=level*(far?.69:1)
  pan.pan.value=Math.max(-.55,Math.min(.55,x*.14))
  let last=source
  if(low){
    const shelf=ctx.createBiquadFilter()
    shelf.type='lowshelf'
    shelf.frequency.value=620
    shelf.gain.value=low
    last=last.connect(shelf)
  }
  if(metal){
    // Take the dull knock out and let the hit itself ring the frame and strings.
    const cut=ctx.createBiquadFilter(),bright=ctx.createBiquadFilter(),dry=ctx.createGain(),both=ctx.createGain()
    cut.type='lowshelf';cut.frequency.value=850;cut.gain.value=-11*metal
    bright.type='highshelf';bright.frequency.value=2200;bright.gain.value=9*metal
    last=last.connect(cut).connect(bright)
    last.connect(dry).connect(both)
    for(const [f,q,g] of [[1480,9,.8],[2930,22,1.5],[4370,30,1.5],[6150,34,1]]){
      const tone=ctx.createBiquadFilter(),level=ctx.createGain()
      tone.type='bandpass'
      tone.frequency.value=f*rate
      tone.Q.value=q
      level.gain.value=g*metal
      last.connect(tone).connect(level).connect(both)
    }
    last=both
  }
  if(far){
    const filter=ctx.createBiquadFilter()
    filter.type='lowpass'
    filter.frequency.value=8300
    filter.Q.value=-3
    last=last.connect(filter)
  }
  last.connect(gain).connect(pan).connect(bus[to])
  if(hall){
    const send=ctx.createGain()
    send.gain.value=hall
    pan.connect(send).connect(bus.hall)
  }
  if(body){
    // The air moved by a full swing. Felt more than heard as a note.
    const thump=ctx.createOscillator(),env=ctx.createGain()
    thump.frequency.setValueAtTime(262,now)
    thump.frequency.exponentialRampToValueAtTime(84,now+.1)
    env.gain.setValueAtTime(0,now)
    env.gain.linearRampToValueAtTime(body*(far?.6:1),now+.004)
    env.gain.exponentialRampToValueAtTime(.0008,now+.17)
    thump.connect(env).connect(pan)
    thump.start(now)
    thump.stop(now+.18)
  }
  source.start()
}
function play(name,level,far,x,tone={}){
  if(!samples.has(name)){
    if(tone.to!=='steps')pending={name,level,far,x,tone,at:performance.now()}
    return
  }
  strike(mix,samples.get(name),level,far,x,tone)
}

// Never the same take twice in a row.
function pick(name,count,far){
  const key='take '+name+far,before=last.get(key)||0
  const n=1+(before+Math.floor(Math.random()*(count-1)))%count
  last.set(key,n)
  return name+n
}
// Takes with only one recording.
const single=['jumpSmash','smash','clear','drop','lift','defend']
// These already have their own crack, so the added ring stays light. It would
// cover the swish and the hall in the smash and the clear.
const ringing={jumpSmash:.12,smash:.12,clear:.12,drop:.35,lift:.35,medium:.35,net:.35}
// The take and tone for one contact.
export function shotTone(stroke,power,height,jumped){
  if(stroke===3&&jumped&&height>1.5)return ['jumpSmash',1.05+.25*power,{rate:.95,low:1.5,body:.1*power,hall:.12}]
  if(stroke===2&&height>1.7)return ['drop',.4+.3*power,{}]
  if(stroke===2||power<.34)return ['net',.26+.2*power,{}]
  if(stroke===0&&height<1.18)return ['lift',.36+.3*power,{}]
  if(height<1.18)return ['defend',.32+.22*power,{}]
  if(stroke===3&&height>1.5)return ['smash',.35+.52*power,{hall:.08}]
  if(stroke===0)return ['clear',.58+.36*power,{hall:.05}]
  return ['medium',.32+.42*power,{rate:stroke===1?1.04:1,hall:0}]
}
export function sound(kind,power=1,far=false,stroke=0,x=0,height=2,jumped=false){
  if(muted||!context)return
  if(kind!=='hit'){
    const key='step'+far
    if(context.currentTime-(last.get(key)??-1)<.079)return
    last.set(key,context.currentTime)
    // Most steps are a plain tap of the sole. Some grip and chirp. Rubber only
    // drags out a long squeak when it has to stop or turn the whole body.
    const foot=last.get('foot'+far)===1?-1:1,now=context.currentTime
    last.set('foot'+far,foot)
    const quiet=now-(last.get('squeak'+far)??-1)
    const long=kind==='brake'&&quiet>.45&&Math.random()<.75
    const short=!long&&quiet>.25&&Math.random()<(kind==='brake'?.8:power>.5?.35:.12)
    play(pick('step',4,far),.34*power*vary(.25),far,x+foot*.5,{to:'steps',rate:vary(.08)})
    if(long||short){
      last.set('squeak'+far,now)
      play(long?pick('squeak',5,far):pick('chirp',3,far),(long?.24:.17)*(.4+.6*power)*vary(.3),far,x+foot*.5,{to:'steps',rate:vary(.09)})
    }
    return
  }
  const [take,level,tone]=shotTone(stroke,power,height,jumped)
  const file=single.includes(take)?take:pick(take,2,far)
  play(file,level,far,x,{...tone,metal:ring/100*(ringing[take]??1),rate:(tone.rate||1)*vary(.025)})
}

// The stand answers a smash. `level` runs from a few fans to everyone.
export const shout=level=>crowd(voices,level,.2+.36*level,.05)
// Clapping for a point, 0 to 1. A few hands for a normal one come from the end
// of the recording, where it thins out. The big ones get all of it, twice over.
export function clap(level){
  if(muted||!hands||!level)return
  hush()
  clapping=context.createGain()
  clapping.connect(mix.crowd)
  const part=(from,length,volume,{wait=.25,rate=1,pan=0,rise=.12}={})=>{
    const source=context.createBufferSource(),gain=context.createGain(),seat=context.createStereoPanner()
    const at=context.currentTime+wait,end=at+length
    source.buffer=hands
    source.playbackRate.value=rate*vary(.03)
    seat.pan.value=pan
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(volume,at+rise)
    gain.gain.setValueAtTime(volume,at+length*.45)
    gain.gain.linearRampToValueAtTime(0,end)
    source.connect(gain).connect(seat).connect(clapping)
    source.start(at,from)
    source.stop(end)
  }
  const side=Math.random()<.5?-1:1
  if(level<.4)part(2.5+Math.random(),1.9+level,.33+.5*level,{pan:side*.25})
  else if(level<.62)part(1+Math.random()*.8,3.2,.42+.4*level,{pan:side*.12})
  else{
    part(.2,5.2,.5+.25*level,{pan:side*.2})
    part(1.1,4,.4+.25*level,{wait:.55,rate:.93,pan:-side*.45,rise:.5})
  }
}
// Everybody goes quiet for the serve.
export function hush(){
  clapping?.gain.setTargetAtTime(0,context.currentTime,.12)
  clapping=null
}
function crowd(from,level,volume,wait){
  if(muted||!from||!level)return
  const takes=from[level<.5?0:level<.8?1:2],source=context.createBufferSource(),gain=context.createGain()
  source.buffer=takes[Math.random()<.5?0:1]
  source.playbackRate.value=vary(.04)
  gain.gain.value=volume
  source.connect(gain).connect(mix.crowd)
  // People react just after the hit, so the crack stays clear.
  source.start(context.currentTime+wait)
}
