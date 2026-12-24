// Short edited court recordings from the supplied rally. Keep the native
// attack, pitch and early room reflections, with no extra tone on top.
const files=['jumpSmash','net1','net2','defend','medium1','medium2','smash1','smash2','plant','soft','skid']
const data=files.map(name=>fetch('/'+name+'.wav').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null))
const samples=new Map(), last=new Map()
let context,pending,muted=false

export function unlock(){
  if(!window.AudioContext)return
  if(!context){
    context=new AudioContext({latencyHint:'interactive'})
    data.forEach(async (request,i)=>{
      const bytes=await request
      if(!bytes)return
      try{
        samples.set(files[i],await context.decodeAudioData(bytes))
        if(pending?.name===files[i] && performance.now()-pending.at<130){
          play(pending.name,pending.level,pending.far,pending.x)
          pending=null
        }
      }catch{console.warn('Unavailable court sample',files[i])}
    })
  }
  if(context.state==='suspended')context.resume()
}
export function mute(){muted=!muted;pending=null;return muted}
function play(name,level,far,x){
  if(!samples.has(name)){
    if(!['plant','soft','skid'].includes(name))pending={name,level,far,x,at:performance.now()}
    return
  }
  const source=context.createBufferSource(),gain=context.createGain()
  source.buffer=samples.get(name)
  gain.gain.value=level*(far?.69:1)
  const pan=context.createStereoPanner()
  pan.pan.value=Math.max(-.55,Math.min(.55,x*.14))
  if(far){
    const filter=context.createBiquadFilter()
    filter.type='lowpass'
    filter.frequency.value=8300
    filter.Q.value=-3
    source.connect(filter).connect(gain)
  }else source.connect(gain)
  gain.connect(pan).connect(context.destination)
  source.start()
}

function alternate(pair,far){
  const key=pair+far
  const n=last.get(key)===1?2:1
  last.set(key,n)
  return pair+n
}
export function sound(kind,power=1,far=false,stroke=0,x=0,height=2,jumped=false){
  if(muted||!context)return
  if(kind!=='hit'){
    const key='step'+far
    if(context.currentTime-(last.get(key)??-1)<.079)return
    last.set(key,context.currentTime)
    play(power>.55?'plant':'soft',.17*power,far,x)
    if(kind==='brake')play('skid',.085*power,far,x)
    return
  }
  if(stroke===3&&jumped&&height>1.95)play('jumpSmash',.76+.23*power,far,x)
  else if(stroke===2||power<.34)play(alternate('net',far),.24+.18*power,far,x)
  else if(height<1.18)play('defend',.30+.2*power,far,x)
  else if(stroke===3&&power>.69){
    const take=alternate('smash',far)
    play(take,(take==='smash1'?.86:.94)*power,far,x)
  }else play(alternate('medium',far),.31+.42*power,far,x)
}
