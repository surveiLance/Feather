// Trusted friend matches. The host advances the shared court and score.
// The unlisted topic acts as a bearer invite. No service key or database writes.
import {RealtimeClient} from '@supabase/realtime-js'
import {project,publishable} from './public/online-config.js'
import {MatchRoom} from './match-room.js'

const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()
const valid=value=>typeof value==='string'&&/^[A-F0-9]{32}$/.test(value)
const compact=(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v

export function remoteRoom(options,receive){
  const host=options.type==='host',self=id(),code=host?id():options.code
  if(!valid(code))throw Error('Invalid invite')
  const client=new RealtimeClient(project.replace('https:','wss:')+'/realtime/v1',{params:{apikey:publishable}})
  const channel=client.channel('feather:v2:'+code)
  const court=host?new MatchRoom(options):null
  const peers=new Map()
  let owner,me,connected=false,closed=false,lastSeen=performance.now(),lastFrame=0,timer,heartbeat
  const tell=(type,data={},to=owner)=>{
    if(!connected||closed)return
    channel.send({type:'broadcast',event:'court',payload:{from:self,to,type,...data}}).catch(()=>fail())
  }
  function close(){
    if(closed)return
    if(host||owner)tell('leave')
    closed=true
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
        const next=peers.size+1
        if(!court.add(next,m.skin)){tell('full',{},m.from);return}
        peers.set(m.from,{id:next,seen:performance.now()})
        status()
        return
      }
      const p=peers.get(m.from)
      if(!p)return
      p.seen=performance.now()
      if(m.type==='leave'){fail('A player left the room.');return}
      if(m.type==='command'&&m.command)handle(p.id,m.command)
      return
    }
    if(!owner&&m.type==='full'){fail('Court full or match in progress.');return}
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
    if(host)status()
    else tell('join',{skin:options.skin})
    heartbeat=setInterval(()=>{
      if(!host&&!owner){
        if(performance.now()-lastSeen>12000)fail('No host found. Ask for a fresh invite.')
        else tell('join',{skin:options.skin})
      }else if(!host||peers.size){
        const oldest=host?Math.min(...Array.from(peers.values(),p=>p.seen)):lastSeen
        if(performance.now()-oldest>15000)fail('A player disconnected.')
        else tell('ping')
      }
    },2500)
  })
  return {send,close}
}
