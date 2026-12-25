// Hosts run casual matches. Only explicitly listed rooms publish their invite.
import {RealtimeClient} from '@supabase/realtime-js'
import {project,publishable} from './public/online-config.js'
import {MatchRoom} from './match-room.js'

const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()
const valid=value=>typeof value==='string'&&/^[A-F0-9]{32}$/.test(value)
const compact=(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v

const realtime=()=>new RealtimeClient(project.replace('https:','wss:')+'/realtime/v1',{
  params:{apikey:publishable},
  // Notice a dead mobile connection in seconds and retry at a steady rate.
  heartbeatIntervalMs:5000,
  reconnectAfterMs:tries=>[300,1000,2000][tries-1]||3000
})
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

const beat=2000,quiet=5000,grace=60000,frameGap=62.5
// A reload keeps the same seat. Closing the room forgets it.
function seatToken(code){
  const key='feather.seat.'+code
  try{
    const saved=sessionStorage.getItem(key)
    if(valid(saved))return saved
    const token=id()
    sessionStorage.setItem(key,token)
    return token
  }catch{return id()}
}

export function remoteRoom(options,receive){
  const host=options.type==='host',code=host?id():options.code
  if(!valid(code))throw Error('Invalid invite')
  const self=host?id():seatToken(code)
  const court=host?new MatchRoom(options):null
  const peers=new Map()
  let ad,owner,me,playing=false,connected=false,everConnected=false,closed=false
  let lastSeen=performance.now(),lastBeat=lastSeen,down=0,lastFrame=0,timer,notice='',held=false,resumeAt=0
  // Registered before the client, whose own pagehide handler closes the socket.
  addEventListener('pagehide',hide)
  document.addEventListener('visibilitychange',ping)
  const client=realtime()
  const channel=client.channel('feather:v2:'+code)
  const tell=(type,data={},to=owner)=>{
    if(!connected||closed)return
    channel.send({type:'broadcast',event:'court',payload:{from:self,to,type,...data}}).catch(()=>{})
  }
  const join=()=>tell('join',{skin:options.skin,side:options.side,playing})
  const live=()=>!!court?.match&&!court.match.over
  function ping(){
    if(host?peers.size:owner)tell('ping',{away:document.hidden,...(host?{net:held?notice:''}:{})})
  }
  function hide(e){
    if(e.persisted)return
    // A guest who reloads during a match can take the same seat again.
    if(host||!playing)tell('leave')
    else tell('ping',{away:true})
  }
  function say(text){
    if(text===notice)return
    notice=text
    receive({type:'net',text})
  }
  function drop(token){
    const p=peers.get(token)
    if(!p)return
    if(!court.remove(p.id)){fail('A player left the room.');return}
    peers.delete(token)
    status()
  }
  function close(){
    if(closed)return
    if(host||owner)tell('leave')
    closed=true
    if(!host)try{sessionStorage.removeItem('feather.seat.'+code)}catch{}
    removeEventListener('pagehide',hide)
    document.removeEventListener('visibilitychange',ping)
    ad?.close()
    clearInterval(timer)
    clearInterval(heartbeat)
    client.removeChannel(channel).finally(()=>client.disconnect())
  }
  function fail(message){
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
  // Nobody should lose a point to a phone call or a gap in reception.
  function trouble(now){
    if(!peers.size)return ''
    if(!connected)return 'Reconnecting…'
    if(document.hidden)return 'Waiting for the host…'
    for(const p of peers.values())if(p.away||now-p.seen>quiet)return 'Waiting for a player to reconnect…'
    return ''
  }
  function sendFrames(now){
    // Keep an even cadence despite the 16 ms timer.
    lastFrame=now-lastFrame>frameGap*2?now:lastFrame+frameGap
    // Batch all guest views into one broadcast, independent of player count.
    const views={}
    for(const p of peers.values())views[p.id]=court.frame(p.id).state
    tell('frame',{t:Math.round(now),views:JSON.parse(JSON.stringify(views,compact))})
  }
  function tick(){
    if(closed||!live())return
    const now=performance.now(),why=trouble(now)
    if(why){
      if(!held){court.hold();if(connected)sendFrames(now)}
      held=true
      resumeAt=0
      if(why!==notice){say(why);ping()}
    }else if(held){
      if(!resumeAt){resumeAt=now+1500;say('Resuming…');ping()}
      if(now>=resumeAt){held=false;say('');ping()}
    }
    if(held){court.last=now;return}
    court.step(now)
    if(peers.size&&(now-lastFrame>=frameGap||court.match.over))sendFrames(now)
    receive(court.frame(0))
  }
  function handle(i,m){
    if(m.type==='setup'&&court.configure(i,m))status()
    if(m.type==='key'&&!held)court.press(i,m.key,m.down,m.charge)
    if(m.type!=='ready'||live())return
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
  function arrive(m){
    let p=peers.get(m.from)
    if(!p){
      const next=[1,2,3].find(i=>court.slot(i)<0)
      if(!next||!court.add(next,m.skin,m.side)){tell('full',{},m.from);return}
      p={id:next}
      peers.set(m.from,p)
    }
    p.seen=performance.now()
    p.away=false
    if(!court.match){status();return}
    // Returning mid-match, possibly from a freshly loaded page.
    if(m.playing!==true){
      tell('status',{lobby:{...court.status(p.id),code}},m.from)
      tell('begin',{message:court.begin(p.id)},m.from)
    }
    sendFrames(performance.now())
  }
  channel.on('broadcast',{event:'court'},({payload:m})=>{
    if(closed||!valid(m?.from)||m.from===self||m.to&&m.to!==self)return
    if(host){
      if(m.type==='join'){arrive(m);return}
      const p=peers.get(m.from)
      // Ask someone whose seat expired to join again.
      if(!p){if(m.type==='ping'&&m.to===self)tell('gone',{},m.from);return}
      p.seen=performance.now()
      if(m.type==='ping'){
        if(m.away===true&&!p.away)p.awaySince=p.seen
        p.away=m.away===true
      }
      if(m.type==='leave'){drop(m.from);return}
      if(m.type==='command'&&m.command)handle(p.id,m.command)
      return
    }
    if(m.type==='full'&&(!owner||m.from===owner)){fail('Seat unavailable or match started. Try another open seat.');return}
    if(!owner&&m.type==='status'&&m.lobby)owner=m.from
    if(m.from!==owner)return
    lastSeen=performance.now()
    if(m.type==='leave'){fail('The host closed the room.');return}
    if(m.type==='gone'){join();return}
    if(m.type==='ping')say(typeof m.net==='string'?m.net.slice(0,80):'')
    if(m.type==='status'&&m.lobby){me=m.lobby.me;notice='';receive(m.lobby)}
    if(m.type==='begin'){playing=true;receive(m.message)}
    if(m.type==='rematch')receive({type:'rematch'})
    if(m.type==='frame'){
      const state=m.views?.[me]
      if(playing&&state?.player&&state.bot&&Array.isArray(state.trail))receive({type:'frame',state:{...state,t:m.t}})
    }
  }).subscribe(state=>{
    if(closed)return
    if(state==='CLOSED'){fail('Connection lost. Create a new invite.');return}
    // The client keeps retrying after an error and reports SUBSCRIBED again.
    connected=state==='SUBSCRIBED'
    if(!connected){say(everConnected?'Reconnecting…':'Connecting…');return}
    everConnected=true
    lastSeen=performance.now()
    if(!host){notice='';receive({type:'net',text:''});join();return}
    if(court.listed&&!ad&&!court.match)ad=advertise(client,ok=>receive({type:'listing',ok}))
    if(!court.match){notice='';status()}
  })
  const heartbeat=setInterval(()=>{
    const now=performance.now(),gap=now-lastBeat
    lastBeat=now
    // A sleeping phone or lost connection says nothing about the others.
    if(!connected||gap>quiet){
      lastSeen+=gap
      for(const p of peers.values()){p.seen+=gap;if(p.awaySince)p.awaySince+=gap}
    }
    if(!connected){
      down+=Math.min(gap,beat)
      if(down>(everConnected?grace:20000))fail(everConnected?'Connection lost. Create a new invite.':'Could not connect to the court. Check your internet and try again.')
      return
    }
    down=0
    if(host){
      for(const [token,p] of peers)if(now-(p.away&&court.match?Math.min(p.awaySince,p.seen):p.seen)>grace)drop(token)
      ping()
      return
    }
    const silent=now-lastSeen
    if(silent>grace){fail(owner?'The host disconnected.':'No host found. Ask for a fresh invite.');return}
    if(!owner)join()
    else ping()
    if(silent>quiet)say(owner?'Waiting for the host to reconnect…':'Waiting for the host to open Feather…')
  },beat)
  return {send,close}
}
