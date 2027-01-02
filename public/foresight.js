// Telling the other side about a hit before it happens. A message needs time to
// travel, so one that leaves at the hit always gets there late. The last few
// steps before a hit are played ahead here on a copy. As soon as that copy hits
// the shuttle the stroke is settled, goes on its way, and then really happens
// exactly like that.
import {replay} from './practice.js'
const round=v=>Math.round(v*1000)/1000

// A flight is fully described by its launch, so both devices rebuild exactly
// the same path from seven numbers.
export function describe(g,service=false){
  const a=g.player
  g.path=replay(g.path.launch.map(round))
  g.p=g.path[0]
  return {launch:g.path.launch,service,short:!!g.serviceShort&&service,fault:service?g.fault:'',
    stroke:a.stroke,duration:a.duration,hitOffset:a.hitOffset.map(round),axis:a.strikeAxis?.map(round),
    guard:round(a.strokeGuard||0),jumped:!!a.jumpedAtHit&&!service,quality:service?round(g.quality||0):undefined,
    label:g.stroke,shot:g.lastShot,speed:g.speed,feedback:g.feedback}
}
const copy=(v,deep)=>!v||typeof v!=='object'?v:Array.isArray(v)?v.map(x=>copy(x,deep-1)):
  deep>0&&Object.getPrototypeOf(v)===Object.prototype?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,copy(x,deep-1)])):v
// These are only ever read, or replaced as a whole.
const shared=new Set(['path','p','level','cpu','edge','shotList'])
export function twin(g){
  const t=Object.assign(Object.create(Object.getPrototypeOf(g)),g)
  for(const k of Object.keys(t))if(!shared.has(k))t[k]=copy(t[k],3)
  t.sound=()=>{}
  t.legs=null
  return t
}
// Chance has a part in a stroke. What was promised is what counts.
const outcome=['path','p','speed','feedback','gift']
export class Foresight{
  constructor(g){this.g=g;this.drop()}
  drop(){this.sure=null;this.queue=[]}
  // Before each step while the shuttle comes this way. `ahead` is how many steps
  // early the other side would like to know. True once, when it is settled.
  look(input,ahead){
    const {g}=this
    if(this.sure||!(ahead>0)||g.phase!=='incoming'||g.shot===null||g.fault)return false
    // Nobody reaches it yet.
    const soon=g.path[Math.min(g.path.length-1,g.tick+ahead)]
    if(Math.hypot(soon.x-g.player.x,soon.z-g.player.z)>2.6)return false
    const t=twin(g),keys=new Set(input)
    for(let n=1;n<=ahead;n++){
      const at=t.tick+1
      t.step(keys)
      if(t.phase==='outgoing'){
        this.sure={keys,left:n,ahead:n,at,stroke:describe(t),twin:t}
        return true
      }
      if(t.phase!=='incoming')return false
    }
    return false
  }
  // What is pressed from now on is for afterwards.
  press(key){if(this.sure)this.queue.push(key);return !!this.sure}
  get keys(){return this.sure?.keys}
  // After each step. Returns how early the stroke was known when it has just
  // happened, and undefined as long as it has not.
  settle(){
    const {g,sure}=this
    if(!sure)return g.phase==='outgoing'?0:undefined
    if(--sure.left>0&&g.phase==='incoming')return
    if(g.phase!=='outgoing'){
      // It always plays out like the copy did. If it ever does not, the copy counts.
      const {player,bot,sound,legs}=g
      Object.assign(g,sure.twin,{bot,sound,legs,player:Object.assign(player,sure.twin.player)})
    }else for(const k of outcome)g[k]=sure.twin[k]
    g.tick=0
    const {queue}=this
    this.drop()
    for(const key of queue)g.press(key)
    return sure.ahead
  }
  // What goes to the other side: the stroke, where on its path the shuttle is hit
  // and in how many steps.
  get news(){const {sure}=this;return sure&&{...sure.stroke,at:sure.at,in:sure.left}}
}
