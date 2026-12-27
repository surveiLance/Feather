// Music for the menu and for the end of a match. The files are made by tools/music.mjs.
// `loop` is the length of the part that repeats and `at` is where it starts, in
// seconds. There is a little extra on both sides, so it repeats without a gap
// however much silence a browser adds to the front of an mp3.
export const tracks={
  menu:{loop:51.2,at:.2},
  ending:{loop:12.8,at:4.6,parts:{boom:[.05,1.5],sad:[1.7,2.7]}}
}
// What should be playing right now. `view` is the picture the ending asks for.
export function wanted({menu,view,done}){
  if(menu)return {track:'menu',level:1}
  if(!view)return null
  if(done)return {track:'menu',level:.55}
  // The losers get a trombone instead.
  return view.cut>=0?{part:'sad'}:{track:'ending',level:1}
}
const buffers=new Map()
let bus,context,now=null,asked=null,said=null
// `to` is the fader it plays into. Nothing is downloaded until something is wanted.
export function wire(ctx,to){context=ctx;bus=to}
async function load(name){
  try{
    const file=await fetch('/'+name+'.mp3')
    if(!file.ok)throw file.status
    buffers.set(name,await context.decodeAudioData(await file.arrayBuffer()))
    document.documentElement.dataset.music=[...buffers.keys()].filter(k=>buffers.get(k)).join(' ')
  }catch{buffers.set(name,null);console.warn('Music unavailable')}
}
function get(name){
  if(!buffers.has(name)){buffers.set(name,undefined);load(name)}
  return buffers.get(name)
}
function once(part){
  const buffer=get('ending')
  if(!buffer)return
  const s=context.createBufferSource(),[from,length]=tracks.ending.parts[part]
  s.buffer=buffer;s.connect(bus);s.start(0,from,length)
}
function stop(fade){
  if(!now)return
  now.gain.gain.cancelScheduledValues(context.currentTime)
  now.gain.gain.setTargetAtTime(0,context.currentTime,fade)
  now.source.stop(context.currentTime+fade*6)
  now=null
}
// Call it with every picture. Only changes do anything.
export function play(want){
  if(!context||context.state!=='running'){return}
  if(want?.part!==said){said=want?.part;if(said){stop(.02);once(said)}}
  const track=want?.track||null
  if(track!==asked){
    // The show starts with a bang, everything else fades.
    if(asked||now)stop(track==='ending'?.02:.25)
    asked=track
  }
  if(!track)return
  if(now){
    if(now.level!==want.level)now.gain.gain.setTargetAtTime(now.level=want.level,context.currentTime,.4)
    return
  }
  const buffer=get(track)
  if(track==='menu')get('ending')
  if(!buffer)return
  const source=context.createBufferSource(),gain=context.createGain(),{at,loop}=tracks[track]
  source.buffer=buffer;source.loop=true;source.loopStart=at;source.loopEnd=at+loop
  gain.gain.value=track==='ending'?want.level:0
  if(track==='ending')once('boom')
  else gain.gain.setTargetAtTime(want.level,context.currentTime,.5)
  source.connect(gain).connect(bus);source.start(0,at)
  now={source,gain,level:want.level}
}
