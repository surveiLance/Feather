// Hosts run casual matches. Only explicitly listed rooms publish their invite.
import {RealtimeClient} from '@supabase/realtime-js'
import {project,publishable} from './public/online-config.js'
import {MatchRoom} from './match-room.js'

const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()
const valid=value=>typeof value==='string'&&/^[A-F0-9]{32}$/.test(value)
const compact=(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v

const realtime=()=>new RealtimeClient(project.replace('https:','wss:')+'/realtime/v1',{params:{apikey:publishable}})
const directory='feather:open:v1'

// Presence drops the listing on disconnect. Browsers never track themselves.
export function browseRooms(update){
  const client=realtime(),channel=client.channel(directory)
  let closed=false
  channel.on('presence',{event:'sync'},()=>{
    if(closed)return
    const rooms=new Map()
    for(const row of Object.values(channel.presenceState()).flat()){
      if(valid(row?.code)&&[1,2,3].includes(row.players)&&[0,1,2].includes(row.bots)&&
        row.players+row.bots<4&&(row.partner===true||row.opponent===true))rooms.set(row.code,row)
    }
    update([...rooms.values()])
  }).subscribe(s=>{if(!closed&&s!=='SUBSCRIBED')update(null)})
  return ()=>{closed=true;client.removeChannel(channel).finally(()=>client.disconnect())}
}

function advertise(client,report){
  const channel=client.channel(directory)
  let connected=false,latest=null,previous='',closed=false,queue=Promise.resolve()
  function publish(){
    if(!connected||closed)return
    const row=latest
    if(previous===JSON.stringify(row))return
    previous=JSON.stringify(row)
    queue=queue.then(async()=>{
      if(closed)return
      const result=await (row?channel.track(row):channel.untrack())
      if(!closed&&row===latest)report(result==='ok')
    }).catch(()=>{if(!closed)report(false)})
  }
  channel.subscribe(s=>{
    connected=s==='SUBSCRIBED'
    previous=''
    if(connected)publish()
    else if(!closed)report(false)
  })
  return {
    update(row){latest=row;publish()},
    close(){closed=true;client.removeChannel(channel)}
  }
}

export function remoteRoom(options,receive){
  const host=options.type==='host',self=id(),code=host?id():options.code
  if(!valid(code))throw Error('Invalid invite')
  const client=realtime()
  const channel=client.channel('feather:v2:'+code)
  const court=host?new MatchRoom(options):null
  const peers=new Map()
  let ad
  function drop(token){
    const p=peers.get(token)
    if(!p)return
    if(!court.remove(p.id)){fail('A player left the room.');return}
    peers.delete(token)
    status()
  }
  let owner,me,connected=false,closed=false,lastSeen=performance.now(),lastFrame=0,timer,heartbeat
  const tell=(type,data={},to=owner)=>{
    if(!connected||closed)return
    channel.send({type:'broadcast',event:'court',payload:{from:self,to,type,...data}}).catch(()=>fail())
  }
  function close(){
    if(closed)return
    if(host||owner)tell('leave')
    closed=true
    ad?.close()
    clearInterval(timer)
    clearInterval(heartbeat)
    client.removeChannel(channel).finally(()=>client.disconnect())
  }
  function fail(message='Connection lost. Create a new invite.'){
    if(closed)return
    close()
    receive({type:'error',message})
  }
  function status(){
    const link=location.origin+location.pathname+'#join='+code
    receive({...court.status(0),code,link})
    ad?.update(court.listing(code))
    for(const [token,p] of peers)tell('status',{lobby:{...court.status(p.id),code}},token)
  }
  function tick(){
    const now=performance.now()
    if(closed||!court.step(now))return
    // Batch all guest views into one broadcast, independent of player count.
    if(peers.size&&(now-lastFrame>=(peers.size===3?63:48)||court.match.over)){
      lastFrame=now
      const views={}
      for(const p of peers.values())views[p.id]=court.frame(p.id).state
      tell('frame',{views:JSON.parse(JSON.stringify(views,compact))})
    }
    receive(court.frame(0))
  }
  function handle(i,m){
    if(m.type==='setup'&&court.configure(i,m))status()
    if(m.type==='key')court.press(i,m.key,m.down)
    if(m.type!=='ready'||court.match&&!court.match.over)return
    if(court.ready(i)){
      ad?.close()
      ad=null
      lastFrame=0
      for(const [token,p] of peers)tell('begin',{message:court.begin(p.id)},token)
      receive(court.begin(0))
      clearInterval(timer)
      timer=setInterval(tick,16)
      tick()
    }else if(!court.match)status()
    else if(i===0)receive({type:'rematch'})
    else for(const [token,p] of peers)if(p.id===i)tell('rematch',{},token)
  }
  function send(m){
    if(closed)return
    if(host)handle(0,m)
    else if(owner)tell('command',{command:m})
  }
  channel.on('broadcast',{event:'court'},({payload:m})=>{
    if(closed||!valid(m?.from)||m.from===self||m.to&&m.to!==self)return
    if(host){
      if(m.type==='join'){
        if(peers.has(m.from)){if(!court.match)status();return}
        const next=[1,2,3].find(i=>court.slot(i)<0)
        if(!next||!court.add(next,m.skin,m.side)){tell('full',{},m.from);return}
        peers.set(m.from,{id:next,seen:performance.now()})
        status()
        return
      }
      const p=peers.get(m.from)
      if(!p)return
      p.seen=performance.now()
      if(m.type==='leave'){drop(m.from);return}
      if(m.type==='command'&&m.command)handle(p.id,m.command)
      return
    }
    if(!owner&&m.type==='full'){fail('Seat unavailable or match started. Try another open seat.');return}
    if(!owner&&m.type==='status'&&m.lobby){owner=m.from;me=m.lobby.me}
    if(m.from!==owner)return
    lastSeen=performance.now()
    if(m.type==='leave'){fail('The host closed the room.');return}
    if(m.type==='status')receive(m.lobby)
    if(m.type==='begin')receive(m.message)
    if(m.type==='rematch')receive({type:'rematch'})
    if(m.type==='frame'){
      const state=m.views?.[me]
      if(state?.player&&state.bot&&Array.isArray(state.trail))receive({type:'frame',state})
    }
  }).subscribe(statusCode=>{
    if(closed)return
    if(statusCode!=='SUBSCRIBED'){fail('Could not connect to the court. Try opening a new invite.');return}
    connected=true
    lastSeen=performance.now()
    if(host){
      if(court.listed)ad=advertise(client,ok=>receive({type:'listing',ok}))
      status()
    }
    else tell('join',{skin:options.skin,side:options.side})
    heartbeat=setInterval(()=>{
      if(!host&&!owner){
        if(performance.now()-lastSeen>12000)fail('No host found. Ask for a fresh invite.')
        else tell('join',{skin:options.skin,side:options.side})
      }else if(!host||peers.size){
        if(host)for(const [token,p] of peers)if(performance.now()-p.seen>15000)drop(token)
        if(!host&&performance.now()-lastSeen>15000)fail('A player disconnected.')
        else tell('ping')
      }
    },2500)
  })
  return {send,close}
}
