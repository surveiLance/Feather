// Interpolate the rendered athletes between guest snapshots. The current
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
  if(a.feet&&b.feet)result.feet=b.feet.map((f,i)=>blend(a.feet[i],f,t,['x','z','yaw','lift']))
  return result
}
export function smoothCourt(){
  let previous,current,start=0,duration=0
  function sample(ms){
    if(!previous||!duration||ms>=start+duration)return current
    const t=Math.max(0,(ms-start)/duration)
    const view={...current}
    for(const k of ['player','bot'])view[k]=athlete(previous[k],current[k],t)
    for(const k of ['partner','rival'])if(current[k]&&previous[k])
      view[k]={...current[k],player:athlete(previous[k].player,current[k].player,t)}
    if(current.phase===previous.phase&&['incoming','outgoing','cover'].includes(current.phase)){
      view.p=blend(previous.p,current.p,t,['x','y','z'])
      view.path=current.path.slice(0,Math.max(1,current.path.length-Math.round((1-t)*duration*.102)))
      view.tick=view.path.length-1
    }
    return view
  }
  function push(state){
    const now=performance.now()
    previous=current&&current.phase!== 'rest'&&state.phase!=='ready'&&state.phase!=='serve'&&state.phase!=='receive'?sample(now):null
    duration=Math.min(67,Math.max(12,now-start))
    start=now
    current=state
  }
  return {sample,push}
}
