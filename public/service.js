import {plan} from './physics.js'

// How far the bar has run. Anywhere in the green is in. The best part inside
// it sends a serve exactly where it should go.
export const zones={j:[.3,.62],i:[.5,.88]}
export const best={j:[.38,.47],i:[.67,.76]}
export const chargeTime=1.22
export const aims=['Left','Middle','Right']
// Where the server and the receiver stand. `side` is 1 in the right-hand box and
// -1 in the left. A server keeps close to the middle line. A receiver waits in
// the middle of the box, where both corners are as far away.
export const serverSpot=(side,doubles=false)=>({x:.72*side,z:doubles?2.95:3.53})
export const receiverSpot=(side,doubles=false)=>doubles?{x:1.3*side,z:2.95}:{x:1.2*side,z:3.53}

const between=(v,xs,ys)=>{
  const i=Math.max(1,xs.findIndex(x=>v<=x))
  return ys[i-1]+(ys[i]-ys[i-1])*(v-xs[i-1])/(xs[i]-xs[i-1])
}
// Where a serve comes down, seen from the server: x to their right, depth past
// the net. `off` is 0 in the best part and 1 at the edges of the green.
export function serveSpot(key,power,aim,side,doubles=false){
  const [lo,hi]=zones[key],[from,to]=best[key],short=key==='j'
  const t=(power-lo)/(hi-lo),early=power<from
  const off=Math.min(1,early?(from-power)/(from-lo):power>to?(power-to)/(hi-to):0)
  let depth=t<0?Math.max(.48,1.89+1.38*t):t>1?short?3.4:6.87+Math.min(.82,t-1):
    between(power,[lo,from,to,hi],short?[2.03,2.09,2.2,3]:doubles?[3.9,5.4,5.78,5.89]:[4,6.1,6.5,6.64])
  // Let go early and it drifts to the middle of the box. Late, it swings out.
  // Aimed at the sideline, the best part goes all the way there, and a high one
  // comes down sooner, so it leaves at a much steeper angle.
  const middle=short?1.12:doubles?1.5:1.28,outward=aim*side<0
  const reach=outward?(doubles?3.05:2.59)-.12-middle:short?.82:doubles?1.15:.95
  let width=middle-aim*side*reach*(early?1-.6*off:1)+(early?0:outward?.07*off:-aim*side*reach*.2*off)
  if(outward&&!short&&t>=0&&t<=1)depth-=.6*(early?1-off:1)
  if(short&&t>1)width=(doubles?3.16:2.72)+Math.min(.64,t-1)
  return {x:-side*width,depth,off,early,fault:t<0||t>1}
}
export const perfect=(key,aim,side,doubles)=>serveSpot(key,(best[key][0]+best[key][1])/2,aim,side,doubles)

// The timing error determines where a miss travels. Let the shuttle
// finish that flight before awarding the point.
export function servicePath(start,dir,side,key,power,touch,doubles=false,aim=0){
  const spot=serveSpot(key,power,aim,side,doubles)
  const target={x:dir*spot.x,z:-dir*spot.depth}
  const low=power<zones[key][0]
  // A short serve off the best part floats over the tape instead of skimming it.
  const path=key==='j'&&!low?touch(start,target,.05+2.1*spot.off):
    plan({rise:low?3.15:10.9-(spot.early?1.6*spot.off:0)},target.x,target.z,1,start)
  const end=path.at(-1)
  const fault=end.net?'Net':Math.abs(end.z)<1.98?'Short':Math.abs(end.x)>(doubles?3.05:2.59)?'Wide':Math.abs(end.z)>(doubles?5.94:6.7)?'Long':''
  return {path,fault,quality:fault?0:1-spot.off,early:spot.early}
}
export const serveNote=(quality,early)=>quality>=1?'Perfect serve!  ·  Too good to attack':
  (quality>.45?'Good serve':'Weak serve')+'  ·  '+(early?'Let go a little later':'Let go a little sooner')

// Bots miss the best part by a little, and better ones by less. `steady` runs
// from about .65 for a hard bot to 1.25 for an easy one.
export function botServe(key,steady){
  // Even the best let one float now and then.
  const slip=Math.random()<.06+.1*steady
  const [lo,hi]=zones[key],scatter=Math.max(slip?.12:.02,(steady-.6)*.2)
  const power=(best[key][0]+best[key][1])/2+(Math.random()*2-1)*scatter
  return {charge:Math.max(lo+.02,Math.min(hi-.02,power)),aim:Math.random()<1.35-steady*.8?Math.random()<.5?-1:1:0}
}
