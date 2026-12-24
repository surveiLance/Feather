import {plan} from './physics.js'

export const zones={j:[.29,.56],i:[.56,.81]}
export const chargeTime=1.22

// The timing error determines where a miss travels. Let the shuttle
// finish that flight before awarding the point.
export function servicePath(start,dir,side,key,power,touch,doubles=false){
  const [lo,hi]=zones[key]
  const t=(power-lo)/(hi-lo)
  const short=key==='j'
  let depth=short?2.13+.8*t:doubles?4.5+1.31*t:4.85+1.65*t
  let width=short?.48+.34*t:1.02-.34*t
  if(t<0)depth=Math.max(.48,1.89+1.38*t)
  if(t>1){
    if(short){width=(doubles?3.16:2.72)+Math.min(.64,t-1);depth=3.4}
    else depth=6.87+Math.min(.82,t-1)
  }
  const target={x:-dir*width*side,z:-dir*depth}
  const path=short&&t>=0?touch(start,target,.1):plan({rise:t<0?3.15:10.9},target.x,target.z,1,start)
  const end=path.at(-1)
  const fault=end.net?'Net':Math.abs(end.z)<1.98?'Short':Math.abs(end.x)>(doubles?3.05:2.59)?'Wide':Math.abs(end.z)>(doubles?5.94:6.7)?'Long':''
  return {path,fault}
}
