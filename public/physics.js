// Metres, seconds, y up. The camera sits behind the positive-z baseline.
export const dt=1/120
export const court={width:6.10,length:13.40,singles:5.18,service:1.98}
// Keep the aiming rings and physical targets at the same court coordinates.
export const aimWidth=doubles=>doubles?court.width/2-.24:court.singles/2-.31
export const outside=(p,doubles=false)=>Math.abs(p.x)>(doubles?court.width:court.singles)/2||Math.abs(p.z)>court.length/2
export const fatigueLimit=15,smashLimit=35
export const netHeight=x=>1.524+.026*(x/3.05)**2
export const shots=[
  {name:'Clear',rise:8.8,depth:5.9},
  {name:'Drive',rise:1.35,depth:5.2},
  {name:'Drop',rise:2.05,depth:1.35},
  {name:'Smash',rise:-3.4,depth:4.2}
]
// Where a smash comes down. The closer to the net and the higher you meet it,
// the steeper it goes, so a kill at the net drops well in front of anyone
// waiting at the back. A low one still has to get over the tape first.
export function smashDepth({y,z}){
  const over=.8*z*1.62/Math.max(.12,y-1.62)
  return Math.min(4.2,Math.max(1.45,Math.min(4.2,1.15+z)-.9*(y-2.43),over))
}
// How clean a contact was, from 0 to 1. A clean clear carries to the back line
// and a clean drop from the back dies just past the tape. Landing it any closer
// would mean lobbing it up first. Off a jump both are also hit harder.
export const cleanness=q=>Math.max(0,Math.min(1,(q-.6)/.26))
export const clearDepth=(clean,jumped)=>5.72+clean*(jumped?.83:.52)
export const dropDepth=(clean,jumped)=>1.67-clean*(jumped?.24:.2)
export const deepest=6.55
export const launch={x:0,y:2.72,z:3.75}
export function advance(p) {
  // Quadratic drag, integrated at a fixed rate regardless of playback speed.
  const drag=1/(1+.147*Math.hypot(p.vx,p.vy,p.vz)*dt)
  p.vx*=drag
  p.vy=p.vy*drag-9.81*dt
  p.vz*=drag
  p.x+=dt*p.vx
  p.y+=dt*p.vy
  p.z+=dt*p.vz
  return p
}
export function trajectory(start,v,collide=true){
  const frames=[{...start,...v}]
  while(frames.length<600){
    const prev=frames.at(-1)
    const p=advance({...prev})
    if(collide && prev.z*p.z<=0 && prev.z!==p.z){
      const fraction=prev.z/(prev.z-p.z)
      const x=prev.x+(p.x-prev.x)*fraction
      if(Math.abs(x)<=3.05 && prev.y+(p.y-prev.y)*fraction<=netHeight(x)+.02){
        p.z=Math.sign(prev.z)*.03
        p.vz=-p.vz*.035
        p.vx*=.05
        p.vy=Math.min(0,p.vy)
        p.net=true
      }
    }
    if(p.y<=0){
      const f=prev.y/(prev.y-p.y)
      p.x=prev.x+f*(p.x-prev.x)
      p.z=prev.z+f*(p.z-prev.z)
      p.y=0
    }
    frames.push(p)
    if(p.y===0)break
  }
  return frames
}
export function plan(shot,x,z,power=1,start=launch){
  // Solve for horizontal launch speed using the same physics as live flight.
  const d=Math.hypot(x-start.x,z-start.z)
  const velocity=s=>({vx:s*(x-start.x)/d,vy:shot.rise,vz:s*(z-start.z)/d})
  let lo=0,hi=110
  for(let i=0;i<14;i++){
    const mid=(lo+hi)/2
    const end=trajectory(start,velocity(mid),false).at(-1)
    if(Math.hypot(end.x-start.x,end.z-start.z)<d)lo=mid
    else hi=mid
  }
  return trajectory(start,velocity((lo+hi)/2*power))
}
