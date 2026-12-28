// A knock-up with a partner who plays your shot back to you.
// Each drill names your shot and the reply that sets it up again.
export const warmups={
  clear:{name:'Clears',shot:0,feed:'Clear',you:4.7,bot:4.7,ask:'Clear',tip:'Clear to clear. Send it high and deep.'},
  drive:{name:'Drives',shot:1,feed:'Drive',you:4.2,bot:4,ask:'Drive',tip:'Drive to drive. Keep it flat and fast.'},
  net:{name:'Net',shot:2,feed:'Net shot',you:1.85,bot:1.75,ask:'Net shot',tip:'Net to net. Keep it soft and low.'},
  smash:{name:'Smashes',shot:3,feed:'High lift',you:4.5,bot:4.3,ask:'Smash',tip:'Your partner sends it high to the back. Smash it.'},
  defend:{name:'Defence',shot:0,feed:'Smash',you:4,bot:4.4,ask:'Lift',tip:'Your partner smashes. Lift it back up.'}
}
export const repChoices=[5,10,20]
export const warmDefaults={list:Object.keys(warmups),reps:5,mixed:false}
// The knock-up before a tournament match: a few of each, in the usual order.
export const knockUp={list:['clear','drive','net','smash'],reps:3,once:true}
// The first version saved this order for everyone who never changed it.
const oldOrder='clear,drive,drop,smash,defend,net'
export function readWarm(saved){
  const list=String(saved?.list)===oldOrder?[]:Array.isArray(saved?.list)?[...new Set(saved.list)].filter(id=>Object.hasOwn(warmups,id)):[]
  return {
    list:list.length?list:[...warmDefaults.list],
    reps:repChoices.includes(saved?.reps)?saved.reps:warmDefaults.reps,
    mixed:saved?.mixed===true
  }
}
export class Routine{
  constructor(options){
    Object.assign(this,readWarm(options))
    // Once through and it is over, instead of going on in a random order.
    this.once=options?.once===true
    if(this.once)this.reps=options.reps
    this.counts=Object.fromEntries(Object.keys(warmups).map(id=>[id,0]))
    this.done=false
    this.id=this.list[0]
    this.live=null
    if(this.mixed)this.shuffle()
  }
  get drill(){return warmups[this.id]}
  // The drill that follows this one, or null when the order is random.
  get next(){
    if(this.mixed)return null
    const at=this.list.indexOf(this.id)
    return [...this.list.slice(at+1),...this.list.slice(0,Math.max(0,at))].find(d=>this.counts[d]<this.reps)||null
  }
  // The shuttle in the air still belongs to the drill it was fed for.
  get shot(){return warmups[this.live||this.id].shot}
  feed(){this.live=this.id;return this.drill}
  shuffle(){
    const others=this.list.filter(id=>id!==this.id)
    if(others.length)this.id=others[Math.floor(Math.random()*others.length)]
  }
  // Jump anywhere at any time. The partner changes on their next hit.
  go(id){
    if(id==='mixed'){this.mixed=true;return}
    this.mixed=false
    this.id=id
    if(this.counts[id]>=this.reps)this.counts[id]=0
  }
  // Called for every shot you land. Only the drill's own shot counts.
  hit(shot,good){
    const id=this.live||this.id
    if(!good||shot!==this.shot&&!(id==='defend'&&shot===2))return false
    this.counts[id]++
    if(this.id!==id)return true
    if(this.mixed)this.shuffle()
    else if(this.counts[id]>=this.reps){
      const at=this.list.indexOf(id)
      const next=[...this.list.slice(at+1),...this.list.slice(0,at+1)].find(d=>this.counts[d]<this.reps)
      if(next)this.id=next
      else{
        this.done=true
        if(!this.once){this.mixed=true;this.shuffle()}
      }
    }
    return true
  }
}
