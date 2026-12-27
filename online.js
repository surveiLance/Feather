// Hosts run casual matches. Only explicitly listed rooms publish their invite.
import {RealtimeClient} from '@supabase/realtime-js'
import {project,publishable} from './public/online-config.js'
import {MatchRoom} from './match-room.js'
import {GuestMatch,ticksPerMs} from './public/netplay.js'
import {identity,seal,unseal,validId as valid,Once} from './signed.js'
import {Spectator,readNames} from './public/spectator.js'
import {venueIds} from './public/venues.js'
import {live as liveMatches,scopeOf,checkIn,openStands,readRow,speaker} from './audience.js'

const compact=(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v

const realtime=()=>new RealtimeClient(project.replace('https:','wss:')+'/realtime/v1',{
  params:{apikey:publishable},
  // Notice a dead mobile connection in seconds and retry at a steady rate.
  heartbeatIntervalMs:5000,
  reconnectAfterMs:tries=>[300,1000,2000][tries-1]||3000
})
const directory='feather:open:v2'

// Presence drops the listing on disconnect. Browsers never track themselves.
// Calls `update` with the open rooms and the ongoing matches, or with nothing
// while they cannot be reached.
export function browseRooms(update){
  const client=realtime(),channel=client.channel(directory),stage=client.channel(liveMatches)
  let closed=false,look=0,glance=0,open=null,ongoing=null
  const tell=()=>update(open,ongoing)
  stage.on('presence',{event:'sync'},async()=>{
    if(closed)return
    const turn=++glance,matches=new Map()
    const signed=await Promise.all(Object.values(stage.presenceState()).flat().slice(0,200).map(row=>unseal(row,liveMatches)))
    if(closed||turn!==glance)return
    for(const row of signed.map(readRow))if(row&&!(matches.get(row.code)?.n>row.n))matches.set(row.code,row)
    ongoing=[...matches.values()].sort((a,b)=>b.score[0]+b.score[1]-a.score[0]-a.score[1])
    tell()
  }).subscribe(s=>{if(!closed&&s!=='SUBSCRIBED'){ongoing=null;tell()}})
  channel.on('presence',{event:'sync'},async()=>{
    if(closed)return
    const turn=++look,rooms=new Map()
    const signed=await Promise.all(Object.values(channel.presenceState()).flat().slice(0,200).map(row=>unseal(row,directory)))
    if(closed||turn!==look)return
    for(const m of signed){
      const row=m?.data
      // Only a room's own host can list it. The newest listing counts.
      if(row&&row.code===m.from&&!(rooms.get(row.code)?.n>row.n)&&[1,2,3].includes(row.players)&&[0,1,2].includes(row.bots)&&
        row.players+row.bots<4&&(row.partner===true||row.opponent===true))rooms.set(row.code,row)
    }
    open=[...rooms.values()]
    tell()
  }).subscribe(s=>{if(!closed&&s!=='SUBSCRIBED'){open=null;tell()}})
  return ()=>{closed=true;Promise.allSettled([channel,stage].map(c=>client.removeChannel(c))).then(()=>client.disconnect())}
}

function advertise(client,me,report,list=directory){
  const channel=client.channel(list)
  let connected=false,latest=null,previous='',closed=false,queue=Promise.resolve()
  function publish(){
    if(!connected||closed)return
    const row=latest
    if(previous===JSON.stringify(row))return
    previous=JSON.stringify(row)
    queue=queue.then(async()=>{
      if(closed)return
      const result=await (row?channel.track(await seal(me,list,JSON.stringify({...row,n:Date.now()}))):channel.untrack())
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

// Strokes are sent the moment they happen. Bodies only need a steady refresh.
const beat=2000,quiet=5000,grace=60000,frameGap=90
// A reload keeps the same seat. Closing the room forgets it.
async function seat(code){
  const key='feather.seat.'+code
  let saved=null
  try{saved=sessionStorage.getItem(key)}catch{}
  const me=await identity(saved,true)
  try{sessionStorage.setItem(key,me.saved)}catch{}
  return me
}

// A seat in the stands. It only ever listens, apart from saying it is there.
export async function watchRoom(code,receive){
  if(!valid(code))throw Error('Invalid match')
  const me=await identity(),scope=scopeOf(code),client=realtime(),channel=client.channel(scope)
  const voice=speaker(channel,me,scope),once=new Once()
  let game=null,court,heard=0,seen=performance.now(),last=seen,pending=0,closed=false,notice='',inbox=Promise.resolve()
  const hello=()=>voice.tell('watch',{to:code})
  function say(text){
    if(text===notice)return
    notice=text
    game?.freeze(!!text)
    receive({type:'net',text})
  }
  function close(){
    if(closed)return
    voice.tell('leave',{to:code})
    closed=true
    clearInterval(timer);clearInterval(beats)
    removeEventListener('pagehide',close)
    setTimeout(()=>client.removeChannel(channel).finally(()=>client.disconnect()),300)
  }
  function fail(message){
    if(closed)return
    close()
    receive({type:'error',message})
  }
  function hear({type,...m}){
    seen=performance.now()
    if(type==='end'){fail('That match is over. Pick another one to watch.');return}
    if(type==='full'&&m.who===me.id){fail('The stands are full for that match. Try another one.');return}
    if(type==='ping')say(typeof m.net==='string'?m.net.slice(0,80):'')
    if(type==='begin'&&m.message){
      court=venueIds.includes(m.message.court)?m.message.court:'arena'
      game=new Spectator()
      heard=pending=0
      last=seen
      receive({type:'begin',watching:true,court,names:readNames(m.message.names)})
    }
    if(type==='show'&&game&&m.t>heard){
      heard=m.t
      game.receive(m.state)
    }
  }
  function tick(){
    const now=performance.now()
    pending+=Math.min(100,now-last)*ticksPerMs
    last=now
    if(closed||!game)return
    while(pending>=1){game.step();pending--}
    const state=game.view()
    if(state)receive({type:'frame',state})
  }
  addEventListener('pagehide',close)
  channel.on('broadcast',{event:'court'},({payload})=>{
    inbox=inbox.then(async()=>{
      const m=closed?null:await unseal(payload,scope,from=>from===code)
      if(m&&!closed&&once.accept(m.from,m.data))hear(m.data)
    }).catch(reportError)
  }).subscribe(state=>{
    voice.open=state==='SUBSCRIBED'
    if(voice.open)hello()
  })
  const timer=setInterval(tick,40),beats=setInterval(()=>{
    hello()
    const silent=performance.now()-seen
    if(silent>16000)fail(game?'That match is over. Pick another one to watch.':'That match just ended. Pick another one to watch.')
    else if(silent>7000&&game)say('Waiting for the match…')
  },checkIn)
  return {send(){},close,tick}
}

export async function remoteRoom(options,receive){
  const host=options.type==='host'
  if(!host&&!valid(options.code))throw Error('Invalid invite')
  const key=await (host?identity():seat(options.code)),self=key.id
  // The invite names the host, so a guest knows whose word to trust.
  const code=host?self:options.code,scope='feather:v3:'+code
  const court=host?new MatchRoom({...options,net:true}):null,standKey=host?await identity():null
  const peers=new Map()
  let ad,joined=false,me,playing=false,connected=false,everConnected=false,closed=false
  let lastSeen=performance.now(),lastBeat=lastSeen,down=0,lastFrame=0,timer,notice='',held=false,resumeAt=0
  let guest=null,heard=null,lastTurn=0,pending=0,lastStep=0
  // Registered before the client, whose own pagehide handler closes the socket.
  addEventListener('pagehide',hide)
  document.addEventListener('visibilitychange',ping)
  const client=realtime()
  const channel=client.channel(scope),stands=host?openStands(client,standKey,advertise):null
  let shownScore=''
  const post=payload=>{
    if(connected&&!closed)channel.send({type:'broadcast',event:'court',payload}).catch(()=>{})
  }
  // Signing takes a moment. The queue keeps messages in order.
  let count=0,outbox=Promise.resolve(),inbox=Promise.resolve()
  const tell=(type,data={},to=host?undefined:code)=>{
    if(!connected||closed)return
    const text=JSON.stringify({...data,type,to,sid:key.sid,n:++count},compact)
    outbox=outbox.then(()=>seal(key,scope,text)).then(post).catch(()=>{})
  }
  // A closing page has no time to sign, so its last words are ready beforehand.
  let farewell,absence,absences=0
  const to=host?undefined:code
  seal(key,scope,JSON.stringify({type:'leave',to,sid:key.sid})).then(m=>{farewell=m})
  const prepare=()=>seal(key,scope,JSON.stringify({type:'ping',to,sid:key.sid,away:true,q:++absences})).then(m=>{absence=m})
  prepare()
  function leave(){if(farewell)post(farewell)}
  function away(){
    if(!absence)return
    post(absence)
    absence=null
    prepare()
  }
  const join=()=>tell('join',{skin:options.skin,racket:options.racket,name:options.name,lefty:options.lefty,side:options.side,playing})
  const live=()=>!!court?.match&&!court.match.over
  // Keep the court alive for a while after the last point, for the replay, the
  // vote and the winners' finish.
  let overAt=0
  function running(){
    if(!court?.match)return false
    if(!court.match.over)overAt=performance.now()
    return performance.now()-overAt<22000
  }
  function ping(){
    if(host){
      stands.say(held?notice:'')
      if(peers.size)tell('ping',{away:document.hidden,net:held?notice:''})
    }
    else if(joined&&document.hidden)away()
    else if(joined)tell('ping',{away:false})
  }
  function hide(e){
    if(e.persisted)return
    // A guest who reloads during a match can take the same seat again.
    if(host||!playing)leave()
    else away()
  }
  function say(text){
    if(text===notice)return
    notice=text
    guest?.freeze(!!text)
    receive({type:'net',text})
  }
  function drop(token){
    const p=peers.get(token)
    if(!p)return
    // The room outlives a finished match.
    if(court.regroup())stands.end()
    if(!court.remove(p.id)){fail('A player left the room.');return}
    peers.delete(token)
    status()
    list()
  }
  function close(){
    if(closed)return
    if(host||joined)leave()
    closed=true
    if(!host)try{sessionStorage.removeItem('feather.seat.'+code)}catch{}
    removeEventListener('pagehide',hide)
    document.removeEventListener('visibilitychange',ping)
    ad?.close()
    // Whoever is watching hears that it is over.
    const wait=stands?.size?400:0
    stands?.close()
    clearInterval(timer)
    clearInterval(heartbeat)
    client.removeChannel(channel).finally(()=>setTimeout(()=>client.disconnect(),wait))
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
  function list(){
    if(connected&&court.listed&&!ad&&!court.match)ad=advertise(client,key,ok=>receive({type:'listing',ok}))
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
    lastTurn=court.match.turn
    // Return each guest's clock so they can measure the round trip.
    for(const p of peers.values())views[p.id]={...court.frame(p.id).state,crowd:stands.size,echo:p.heard&&[p.heard.t,now-p.heard.at]}
    tell('frame',{t:Math.round(now),views})
  }
  function guestTick(){
    const now=performance.now()
    if(!guest){lastStep=now;return}
    pending+=Math.min(100,now-lastStep)*ticksPerMs
    lastStep=now
    while(pending>=1){guest.step();pending--}
    if(connected&&joined&&guest.state&&(guest.urgent||now-lastFrame>=frameGap)&&!notice){
      guest.urgent=false
      lastFrame=now
      tell('play',{t:Math.round(now),echo:heard&&[heard.t,now-heard.at],...guest.packet()})
    }
    const state=guest.view()
    if(state)receive({type:'frame',state})
  }
  function tick(){
    if(closed)return
    if(!host){guestTick();return}
    if(!running()){if(court?.match&&stands.size)stands.end();return}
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
    if(peers.size&&(now-lastFrame>=frameGap||court.match.turn!==lastTurn))sendFrames(now)
    const mine=court.frame(0)
    mine.state.crowd=stands.size
    stands.hear(mine.state.events)
    stands.show(now,court.match.turn+mine.state.phase,()=>court.audience())
    const score=court.match.score+'/'+court.match.over
    if(score!==shownScore){shownScore=score;stands.row(court.row(standKey.id))}
    receive(mine)
  }
  function handle(i,m){
    if(court.setup(i,m))status()
    if(m.type==='lobby'&&court.regroup()){
      stands.end()
      held=false
      say('')
      list()
      status()
    }
    if(m.type==='key'&&i===0&&!held)court.press(i,m.key,m.down)
    if(m.type==='cheer'&&i===0)court.cheer(0,m.kind)
    if(m.type==='next'&&!held)court.next(i)
    if(m.type==='replay')court.vote(i,m.say)
    if(m.type==='finish')court.choose(i,m.kind)
    if(m.type!=='ready'||live())return
    if(court.ready(i)){
      ad?.close()
      ad=null
      lastFrame=0
      for(const [token,p] of peers)tell('begin',{message:court.begin(p.id)},token)
      receive(court.begin(0))
      if(court.watch){shownScore='';stands.begin(court.stage(),court.row(standKey.id))}
      clearInterval(timer)
      timer=setInterval(tick,40)
      tick()
    }else if(!court.match)status()
    else{
      receive(court.waiting(0))
      for(const [token,p] of peers)tell('rematch',{message:court.waiting(p.id)},token)
    }
  }
  function send(m){
    if(closed)return
    if(host)handle(0,m)
    else if(m.type==='cheer')guest?.cheer(m.kind)
    else if(m.type==='key')guest?.press(m.key,m.down)
    else if(joined)tell('command',{command:m})
  }
  function arrive(from,m){
    let p=peers.get(from)
    if(!p){
      const next=[1,2,3].find(i=>court.slot(i)<0)
      if(!next||!court.add(next,m.skin,m.side,m.racket,m.name,m.lefty)){tell('full',{},from);return}
      p={id:next}
      peers.set(from,p)
    }
    p.seen=performance.now()
    p.away=false
    if(!court.match){status();return}
    // Returning mid-match, possibly from a freshly loaded page.
    if(m.playing!==true){
      tell('status',{lobby:{...court.status(p.id),code}},from)
      tell('begin',{message:court.begin(p.id)},from)
    }
    sendFrames(performance.now())
  }
  // A guest listens to the host alone. The host hears its players, and anyone
  // asking for a seat.
  const once=new Once()
  const wanted=(from,m)=>from!==self&&(!m.to||m.to===self)&&
    (host?peers.has(from)||m.type==='join'||m.type==='ping':from===code)
  channel.on('broadcast',{event:'court'},({payload})=>{
    inbox=inbox.then(async()=>{
      const m=closed?null:await unseal(payload,scope,wanted)
      if(m&&!closed&&once.accept(m.from,m.data))hear(m.from,m.data)
    }).catch(reportError)
  })
  function hear(from,m){
    if(host){
      if(m.type==='join'){arrive(from,m);return}
      const p=peers.get(from)
      // Ask someone whose seat expired to join again.
      if(!p){if(m.type==='ping')tell('gone',{},from);return}
      p.seen=performance.now()
      if(m.type==='ping'){
        if(m.away===true&&!p.away)p.awaySince=p.seen
        p.away=m.away===true
      }
      if(m.type==='leave'){drop(from);return}
      if(m.type==='play'&&court.match){
        p.heard={t:m.t,at:p.seen}
        const remote=court.match.remote.get(court.slot(p.id))
        if(remote&&Array.isArray(m.echo))remote.delay.add(p.seen-m.echo[0]-m.echo[1])
        if(!held&&court.play(p.id,m)&&running())sendFrames(p.seen)
      }
      if(m.type==='command'&&m.command)handle(p.id,m.command)
      return
    }
    if(m.type==='full'){fail('Seat unavailable or match started. Try another open seat.');return}
    if(m.type==='status'&&m.lobby)joined=true
    if(!joined)return
    lastSeen=performance.now()
    if(m.type==='leave'){fail('The host closed the room.');return}
    if(m.type==='gone'){join();return}
    if(m.type==='ping')say(typeof m.net==='string'?m.net.slice(0,80):'')
    if(m.type==='status'&&m.lobby){
      me=m.lobby.me
      notice=''
      playing=false
      guest=null
      receive(m.lobby)
    }
    if(m.type==='begin'){
      playing=true
      guest=new GuestMatch()
      pending=0
      lastStep=performance.now()
      clearInterval(timer)
      timer=setInterval(tick,40)
      receive(m.message)
    }
    if(m.type==='rematch'&&m.message)receive({...m.message,type:'rematch'})
    if(m.type==='frame'){
      const state=m.views?.[me]
      if(playing&&state?.player&&state.bot&&Array.isArray(state.trail)&&guest){
        // Broadcasts can arrive out of order. An older picture is no use.
        if(heard&&m.t<=heard.t)return
        heard={t:m.t,at:lastSeen}
        if(Array.isArray(state.echo))guest.delay.add(lastSeen-state.echo[0]-state.echo[1])
        guest.receive(state)
      }
    }
  }
  channel.subscribe(state=>{
    if(closed)return
    if(state==='CLOSED'){fail('Connection lost. Create a new invite.');return}
    // The client keeps retrying after an error and reports SUBSCRIBED again.
    connected=state==='SUBSCRIBED'
    if(!connected){say(everConnected?'Reconnecting…':'Connecting…');return}
    everConnected=true
    lastSeen=performance.now()
    if(!host){notice='';receive({type:'net',text:''});join();return}
    list()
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
    if(silent>grace){fail(joined?'The host disconnected.':'No host found. Ask for a fresh invite.');return}
    if(!joined)join()
    else ping()
    if(silent>quiet)say(joined?'Waiting for the host to reconnect…':'Waiting for the host to open Feather…')
  },beat)
  // The screen drives the match for smooth motion. The timer is a fallback.
  return {send,close,tick}
}
