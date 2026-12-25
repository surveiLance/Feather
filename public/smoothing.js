// Play guest snapshots back at the pace the host recorded them. The current
// score, controls, service timing and hit detection always use the latest state.
const mix=(a,b,t)=>a+(b-a)*t
function blend(a,b,t,fields){
  const out={...b}
  for(const k of fields)if(Number.isFinite(a[k])&&Number.isFinite(b[k]))out[k]=mix(a[k],b[k],t)
  return out
}
const body=['x','z','vx','vz','jump','vy','wind','turn','brakeLoad','guard','back','low']
function athlete(a,b,t){
  const result=blend(a,b,t,body)
  if(b.swing<=a.swing)result.swing=mix(a.swing,b.swing,t)
  if(b.split>=a.split)result.split=mix(a.split,b.split,t)
  if(a.approach&&b.approach)result.approach=blend(a.approach,b.approach,t,['weight'])
  if(a.sway&&b.sway)result.sway=blend(a.sway,b.sway,t,['x','z','stride'])
  if(a.feet&&b.feet)result.feet=b.feet.map((f,i)=>blend(a.feet[i],f,t,['x','z','yaw','lift']))
  return result
}
const live=['incoming','outgoing','cover']
export function smoothCourt(){
  let frames=[],lags=[],shift
  function sample(ms){
    if(!frames.length)return undefined
    const at=ms-shift
    while(frames.length>1&&frames[1].t<=at)frames.shift()
    const [a,b]=frames
    if(!b||at<=a.t)return a.state
    const from=a.state,to=b.state
    // Let resets between rallies cut straight to the new positions.
    if(!live.includes(to.phase)&&to.phase!=='rest')return from
    const t=(at-a.t)/(b.t-a.t)
    const view={...to}
    for(const k of ['player','bot'])view[k]=athlete(from[k],to[k],t)
    for(const k of ['partner','rival'])if(to[k]&&from[k])
      view[k]={...to[k],player:athlete(from[k].player,to[k].player,t)}
    if(live.includes(from.phase)&&live.includes(to.phase)){
      view.p=blend(from.p,to.p,t,['x','y','z'])
      if(from.phase===to.phase){
        view.path=to.path.slice(0,Math.max(1,to.path.length-Math.round((1-t)*(b.t-a.t)*.102)))
        view.tick=view.path.length-1
      }
    }
    return view
  }
  // Returns how long until this snapshot appears.
  function push(state,now=performance.now()){
    const t=Number.isFinite(state.t)?state.t:now
    const last=frames.at(-1)
    if(last&&t<=last.t)return 0
    // The quickest arrival tracks the clock offset. The spread above it is
    // network jitter, which the buffer has to absorb along with one frame.
    lags.push(now-t)
    if(lags.length>50)lags.shift()
    const sorted=[...lags].sort((a,b)=>a-b)
    const jitter=sorted[Math.floor((sorted.length-1)*.92)]-sorted[0]
    const target=sorted[0]+Math.min(180,66+jitter)
    // Ease into a new delay so playback never visibly jumps.
    shift=shift===undefined||Math.abs(target-shift)>500?target:shift+Math.max(-3,Math.min(8,target-shift))
    frames.push({t,state})
    if(frames.length>20)frames.shift()
    return Math.max(0,t+shift-now)
  }
  return {sample,push}
}
