import {crowdVoices} from './crowd-voices.js'
import {Crowd,energies} from './crowd.js'
import {preferences} from './controls.js'

// Short edited court recordings from the supplied rally. Each hit keeps its
// recorded attack. Low end and hall sound are added by stroke and power, so a
// smash lands deeper than a clear made with the same racket.
const files=['jumpSmash','net1','net2','defend','medium1','medium2','smash1','smash2','plant','soft','skid']
const data=files.map(name=>fetch('/'+name+'.wav').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null))
const samples=new Map(), last=new Map()
let context,pending,muted=false,mix,voices,murmur
export const crowd=new Crowd(preferences.sound)
const vary=amount=>1+(Math.random()*2-1)*amount

// Three faders into one output, plus a short hall echo.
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
  for(const name of ['shots','steps','crowd'])(bus[name]=ctx.createGain()).connect(master)
  hall.connect(wet).connect(bus.shots)
  return bus
}
export function setSound(options=preferences.sound){
  crowd.options=options
  if(!mix)return
  const now=context.currentTime
  for(const name of ['shots','steps','crowd'])mix[name].gain.setTargetAtTime(options[name]/80,now,.02)
}

export function unlock(){
  if(!window.AudioContext)return
  if(!context){
    context=new AudioContext({latencyHint:'interactive'})
    mix=mixer(context)
    setSound()
    crowdVoices().then(v=>{voices=v;document.documentElement.dataset.crowd='ready'}).catch(()=>console.warn('Crowd sound unavailable'))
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
export function mute(){
  muted=!muted
  pending=null
  mix?.master.gain.setTargetAtTime(muted?0:1,context.currentTime,.015)
  return muted
}
// tone: bus, playback rate, low shelf in dB, body thump and hall send.
export function strike(bus,buffer,level,far,x,{to='shots',rate=1,low=0,body=0,hall=0,shoe=0}={}){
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
  if(shoe){
    // Rubber on a sprung court is a quick tap and a scuff. Take out the low
    // knock and the hollow middle, and keep the bright edge.
    for(const [type,f,gain,q] of [['highpass',300,0,.7],['highpass',240,0,.7],['peaking',430,-9*shoe,.8],['highshelf',2400,6*shoe,.7]]){
      const eq=ctx.createBiquadFilter()
      eq.type=type
      eq.frequency.value=f
      eq.gain.value=gain
      eq.Q.value=q
      last=last.connect(eq)
    }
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

function alternate(pair,far){
  const key=pair+far
  const n=last.get(key)===1?2:1
  last.set(key,n)
  return pair+n
}
// The take and tone for one contact.
export function shotTone(stroke,power,height,jumped){
  if(stroke===3&&jumped&&height>1.95)return ['jumpSmash',.76+.23*power,{rate:.93,low:9,body:.46*power,hall:.3}]
  if(stroke===2||power<.34)return ['net',.24+.18*power,{hall:.03}]
  if(height<1.18)return ['defend',.30+.2*power,{hall:.05}]
  if(stroke===3&&power>.69)return ['smash',.9*power,{rate:.95,low:7,body:.34*power,hall:.24}]
  // A clear is the same full swing without the weight behind it.
  if(stroke===0&&height>1.75)return ['smash',.34+.28*power,{rate:1.05,low:-2,body:.03,hall:.13}]
  return ['medium',.31+.42*power,{rate:stroke===1?1.05:1,body:stroke===1?.05:0,hall:.06}]
}
export function sound(kind,power=1,far=false,stroke=0,x=0,height=2,jumped=false){
  if(muted||!context)return
  if(kind!=='hit'){
    const key='step'+far
    if(context.currentTime-(last.get(key)??-1)<.079)return
    last.set(key,context.currentTime)
    // No two steps match. Left and right shoes differ, and weight changes the tone.
    const foot=last.get('foot'+far)===1?-1:1
    last.set('foot'+far,foot)
    const heavy=power>.55
    play(heavy?'plant':'soft',(heavy?.42:.3)*power*vary(.24),far,x+foot*.5,{to:'steps',
      rate:(heavy?1.04:1.12)*(1+foot*.04)*vary(.1),shoe:vary(.3),hall:.05})
    // Grippy soles chirp when they stop or push off hard, not on every step.
    const squeak=kind==='brake'?1:heavy&&Math.random()<.3?.5:0
    if(squeak&&context.currentTime-(last.get('squeak'+far)??-1)>.3){
      last.set('squeak'+far,context.currentTime)
      play('skid',.26*squeak*power*vary(.3),far,x,{to:'steps',rate:1.22*vary(.24),shoe:.5,hall:.07})
    }
    return
  }
  const [take,level,tone]=shotTone(stroke,power,height,jumped)
  const pair=['jumpSmash','defend'].includes(take)?take:alternate(take,far)
  play(pair,level*(pair==='smash1'?.93:1),far,x,{...tone,rate:(tone.rate||1)*vary(.025)})
}

function call(buffer,level,delay=0,rate=1){
  const source=context.createBufferSource(),gain=context.createGain()
  source.buffer=buffer
  source.playbackRate.value=rate
  gain.gain.value=level
  source.connect(gain).connect(mix.crowd)
  source.start(context.currentTime+delay)
}
// "Eyy!" lands with the hit. More people join as the shout gets bigger.
export function shout(level){
  if(muted||!voices||!level)return
  const size=level<.36?0:level<.68?1:2
  const group=voices.shouts[size]
  call(group[Math.random()<.5?0:1],(.13+.42*level),.03,(1+.05*level)*vary(.03))
}
export function applaud(reaction){
  if(muted||!voices||!reaction)return
  const {groan,cheer,claps}=reaction
  if(groan)call(voices.oh,.34*groan,.05,vary(.03))
  call(voices.cheer,.42*cheer,groan?.42:.04,vary(.04))
  call(voices.claps,.34*claps,groan?.55:.22,vary(.05))
}
// Background chatter follows the rally. Silent in menus, pauses and lessons.
let mood=-1
export function murmurs(on){
  if(!voices||!context)return
  const target=on&&!muted&&crowd.options.murmur?Math.round((.09+.16*crowd.heat)*energies[crowd.options.energy]*100)/100:0
  if(target===mood)return
  mood=target
  if(!murmur){
    if(!target)return
    murmur=context.createGain()
    murmur.gain.value=0
    const loop=context.createBufferSource()
    loop.buffer=voices.murmur
    loop.loop=true
    loop.connect(murmur).connect(mix.crowd)
    loop.start()
  }
  murmur.gain.setTargetAtTime(target,context.currentTime,target?.5:.12)
}
