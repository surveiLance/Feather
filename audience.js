// The stands. A match in progress can be watched by anyone browsing Feather.
// Watching has a code of its own, so nobody in the stands learns the invite.
import {seal,unseal,validId,Once} from './signed.js'

export const live='feather:live:v1'
export const scopeOf=code=>'feather:watch:v1:'+code
// Everyone who receives a message counts toward the project's limit per second,
// and the players come first. More people watching means fewer updates each, so
// the stands never use more than about 20 a second, plus one for every stroke.
export const seats=6,checkIn=8000,patience=26000
export const showGap=people=>Math.max(200,(people+1)*50)
const compact=(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v

// One signed speaker on one channel, sending in order.
export function speaker(channel,key,scope){
  let count=0,queue=Promise.resolve()
  return {
    open:false,
    tell(type,data={}){
      if(!this.open)return
      const text=JSON.stringify({...data,type,sid:key.sid,n:++count},compact)
      queue=queue.then(()=>seal(key,scope,text))
        .then(payload=>{if(this.open)return channel.send({type:'broadcast',event:'court',payload})}).catch(()=>{})
    }
  }
}

// The host's side: who is watching, and what they get to see.
export function openStands(client,key,advertise){
  const scope=scopeOf(key.id),people=new Map(),once=new Once(40)
  let channel,voice,ad,intro=null,last=0,moment='',events=[],closed=false,inbox=Promise.resolve()
  function hear(from,m){
    if(m.type==='leave'){people.delete(from);return}
    const known=people.has(from)
    if(!known&&people.size>=seats){voice.tell('full',{who:from});return}
    people.set(from,performance.now())
    if(!known&&intro){voice.tell('begin',{message:intro});last=0}
  }
  function start(){
    if(channel||closed)return
    channel=client.channel(scope)
    voice=speaker(channel,key,scope)
    channel.on('broadcast',{event:'court'},({payload})=>{
      inbox=inbox.then(async()=>{
        const m=closed?null:await unseal(payload,scope,(from,m)=>from!==key.id&&m.to===key.id&&(m.type==='watch'||m.type==='leave'))
        if(m&&!closed&&once.accept(m.from,m.data))hear(m.from,m.data)
      }).catch(()=>{})
    }).subscribe(state=>{voice.open=state==='SUBSCRIBED'})
    ad=advertise(client,key,()=>{},live)
  }
  return {
    get size(){return people.size},
    // A match begins. `row` is its line in the list of ongoing matches.
    begin(message,row){
      start()
      intro=message
      events=[]
      last=0
      ad?.update(row)
      if(people.size)voice.tell('begin',{message})
    },
    row(row){ad?.update(row)},
    hear(list){if(people.size&&list.length&&events.length<40)events.push(...list)},
    // `now` in milliseconds. A new `beat`, such as a stroke, is shown at once.
    show(now,beat,state){
      for(const [id,seen] of people)if(now-seen>patience)people.delete(id)
      if(!people.size||beat===moment&&now-last<showGap(people.size))return
      last=now
      moment=beat
      voice.tell('show',{t:Math.round(now),state:{...state(),crowd:people.size,events:events.splice(0)}})
    },
    say(text){if(people.size)voice.tell('ping',{net:text})},
    end(){
      ad?.update(null)
      if(people.size)voice.tell('end')
      people.clear()
      intro=null
    },
    close(){
      this.end()
      closed=true
      ad?.close()
      // Let the last word out before hanging up.
      if(channel)setTimeout(()=>client.removeChannel(channel),300)
    }
  }
}
const names=v=>Array.isArray(v)&&v.length>0&&v.length<3&&v.every(n=>typeof n==='string'&&n.length<40)
// One line in the list of ongoing matches, or null if it makes no sense.
export function readRow(m){
  const row=m?.data
  if(!row||row.code!==m.from||!validId(row.code)||!names(row.a)||!names(row.b))return null
  if(!Array.isArray(row.score)||row.score.length!==2||!row.score.every(n=>Number.isInteger(n)&&n>=0&&n<41))return null
  return {code:row.code,a:row.a,b:row.b,score:row.score,target:row.target===11?11:21,court:typeof row.court==='string'?row.court.slice(0,20):'',n:Number(row.n)||0}
}
