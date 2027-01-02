// Hosts run casual matches. Only explicitly listed rooms publish their invite.
import {RealtimeClient} from '@supabase/realtime-js'
import {project,publishable} from './public/online-config.js'
import {MatchRoom} from './match-room.js'
import {GuestMatch,Delay,Heading,ticksPerMs,moves,edition,slim} from './public/netplay.js'
import {Line,canDial,relayPass} from './direct.js'
import {identity,seal,unseal,validId as valid,Once} from './signed.js'
import {Spectator,readNames} from './public/spectator.js'
import {venueIds} from './public/venues.js'
import {live as liveMatches,scopeOf,checkIn,openStands,readRow,speaker} from './audience.js'

const compact=(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v

const realtime=()=>new RealtimeClient(project.replace('https:','wss:')+'/realtime/v1',{
  params:{apikey:publishable},
  // Notice a dead mobile connection in seconds and retry at a steady rate.
  heartbeatIntervalMs:3000,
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
      if(row&&typeof row.name==='string'&&row.name.length<40&&row.code===m.from&&!(rooms.get(row.code)?.n>row.n)&&[1,2,3].includes(row.players)&&[0,1,2].includes(row.bots)&&
        row.players+row.bots<4&&(row.partner===true||row.opponent===true))rooms.set(row.code,row)
    }
    open=[...rooms.values()]
    tell()
  }).subscribe(s=>{if(!closed&&s!=='SUBSCRIBED'){open=null;tell()}})
  return ()=>{closed=true;Promise.allSettled([channel,stage].map(c=>client.removeChannel(c))).then(()=>client.disconnect())}
}

function advertise(client,me,report,list=directory){
  const channel=client.channel(list)
  let connected=false,latest=null,previous='',closed=false,queue=Promise.resolve(),again
  // A listing the server missed is sent again, so a room never quietly drops out.
  const retry=()=>{clearTimeout(again);again=setTimeout(()=>{previous='';publish()},2000)}
  function publish(){
    if(!connected||closed)return
    const row=latest
    if(previous===JSON.stringify(row))return
    previous=JSON.stringify(row)
    queue=queue.then(async()=>{
      if(closed)return
      const result=await (row?channel.track(await seal(me,list,JSON.stringify({...row,n:Date.now()}))):channel.untrack())
      if(closed||row!==latest)return
      report(result==='ok')
      if(result!=='ok')retry()
    }).catch(()=>{if(!closed){report(false);retry()}})
  }
  const steady=setInterval(()=>{if(latest){previous='';publish()}},20000)
  channel.subscribe(s=>{
    connected=s==='SUBSCRIBED'
    previous=''
    if(connected)publish()
    else if(!closed)report(false)
  })
  return {
    update(row){latest=row;publish()},
    close(){closed=true;clearTimeout(again);clearInterval(steady);client.removeChannel(channel)}
  }
}

// Strokes are sent the moment they happen. Bodies only need a steady refresh.
const beat=2000,quiet=5000,grace=60000
// Milliseconds between updates: straight to a friend, through the relay during a
// rally, through the relay between points, and while the match is on hold. The
// relay carries every match being played, so it is used sparingly.
// On a direct line a change of direction does not wait for its turn either.
const gaps={turn:18,direct:55,rally:90,calm:170,hold:400}
// Silence for this long during a match pauses it before anyone loses a point.
const hush=1400,settle=5000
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
  let steps=0,drawn=0
  function tick(ms){
    // The clock only takes over when no pictures are being drawn.
    if(ms)drawn=performance.now()
    else if(performance.now()-drawn<70)return
    const now=ms>last?ms:performance.now()
    pending+=Math.max(0,Math.min(100,now-last))*ticksPerMs*(game?.pace||1)
    last=now
    if(closed||!game)return
    while(pending>=1){game.step();pending--;steps++}
    const state=game.view()
    if(state)receive({type:'frame',state:{...state,steps,ahead:pending}})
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
  let lastSeen=performance.now(),lastBeat=lastSeen,lost=0,beats=0,lastFrame=0,timer,notice='',held=false,resumeAt=0
  let guest=null,heard=null,lastTurn=0,lastWord=0,head=new Heading(),pending=0,lastStep=0,begun=0
  // Friends with the link talk straight to each other. That shows each side the
  // other's internet address, so with strangers from the open list everything
  // goes through Cloudflare's relay instead.
  const direct=canDial(),hidden=options.direct!==true
  if(direct)relayPass()
  let line=null,said='',rev=0,asked=0,lastJoin=0,sounds=0
  const trip=new Delay(),down=new Set(),asking=new Map()
  // Registered before the client, whose own pagehide handler closes the socket.
  addEventListener('pagehide',hide)
  addEventListener('beforeunload',stay)
  document.addEventListener('visibilitychange',ping)
  const client=realtime()
  const channel=client.channel(scope),stands=host?openStands(client,standKey,advertise):null
  let shownScore=''
  const post=payload=>{
    if(connected&&!closed)channel.send({type:'broadcast',event:'court',payload}).catch(()=>{})
  }
  // Signing takes a moment. The queue keeps messages in order.
  let count=0,outbox=Promise.resolve(),inbox=Promise.resolve()
  // Everything but the steady stream goes both ways round when it can. Each
  // message is numbered, so the second copy is ignored.
  const lines=to=>host?(to?[peers.get(to)]:[...peers.values()]).map(p=>p?.line).filter(Boolean):line?[line]:[]
  const tell=(type,data={},to=host?undefined:code,relay=true,straight=true)=>{
    if(closed)return
    const text=JSON.stringify({...data,type,to,sid:key.sid,n:++count},compact)
    if(straight&&type!=='frame'&&type!=='play')for(const l of lines(to))l.certain(text)
    if(!connected||!relay)return
    outbox=outbox.then(()=>seal(key,scope,text)).then(post).catch(()=>{})
  }
  // A closing page has no time to sign, so its last words are ready beforehand.
  let farewell,absence,absences=0
  const to=host?undefined:code
  seal(key,scope,JSON.stringify({type:'leave',to,sid:key.sid})).then(m=>{farewell=m})
  const prepare=()=>seal(key,scope,JSON.stringify({type:'ping',to,sid:key.sid,away:true,q:++absences})).then(m=>{absence=m})
  prepare()
  const lastWords=m=>{post(m);for(const l of lines())l.certain(m.b)}
  function leave(){if(farewell)lastWords(farewell)}
  function away(){
    if(!absence)return
    lastWords(absence)
    absence=null
    prepare()
  }
  const join=()=>{lastJoin=performance.now();tell('join',{v:edition,skin:options.skin,racket:options.racket,name:options.name,lefty:options.lefty,side:options.side,playing})}
  const live=()=>!!court?.match&&!court.match.over
  // Keep the court alive for a while after the last point, for the replay, the
  // vote and the winners' finish.
  let overAt=0
  function running(){
    if(!court?.match)return false
    if(!court.match.over)overAt=performance.now()
    return performance.now()-overAt<22000
  }
  // A slow pulse each way. It also times the trip while nobody is playing.
  function ping(relay=true){
    relay=relay!==false
    const now=performance.now()
    if(host){
      stands.say(held?notice:'')
      if(!peers.size)return
      const echo={},word={away:document.hidden,net:held?notice:live()&&document.hidden?'Waiting for the host…':'',rev:court.match?undefined:rev}
      for(const p of peers.values())if(p.beat)echo[p.id]=[p.beat.t,now-p.beat.at]
      tell('ping',word,undefined,false)
      // Only the copy on the relay carries the time, so that it times the relay.
      if(relay)tell('ping',{...word,t:Math.round(now),echo},undefined,true,false)
    }
    else if(joined&&document.hidden)away()
    else if(joined){
      tell('ping',{away:false},code,false)
      if(relay)tell('ping',{away:false,t:Math.round(now),echo:heard?.beat&&[heard.beat.t,now-heard.beat.at]},code,true,false)
    }
  }
  // Closing or refreshing the host's page ends it for everyone. Ask first.
  function stay(e){if(host&&peers.size)e.preventDefault()}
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
    // Whoever is still holding a direction keeps running.
    if(!text&&guest)for(const k of down)if(moves.includes(k))guest.press(k,true)
  }
  // Why a guest has to wait, if at all.
  function hitch(now=performance.now()){
    if(!connected&&!line?.fresh)return everConnected?'Reconnecting…':'Connecting…'
    if(now-lastSeen>(playing&&now-begun>settle?hush:quiet))
      return !joined?'Waiting for the host to open Feather…':playing&&now-lastSeen<quiet?said||'Weak connection. Hold on…':'Waiting for the host to reconnect…'
    return said
  }
  const called=p=>court.seats[court.slot(p.id)]?.name||'your friend'
  // The room outlives a match, and a player who leaves can come back to it.
  function drop(token){
    const p=peers.get(token)
    if(!p)return
    const name=called(p),during=live()
    if(court.abandon()){
      stands.end()
      held=false
      say('')
    }
    p.line?.close()
    court.remove(p.id)
    peers.delete(token)
    status(during?(name==='your friend'?'Your friend':name)+' left the match. They can come back with the same link.':'')
    list()
  }
  function close(){
    if(closed)return
    if(host||joined)leave()
    closed=true
    if(!host)try{sessionStorage.removeItem('feather.seat.'+code)}catch{}
    removeEventListener('pagehide',hide)
    removeEventListener('beforeunload',stay)
    document.removeEventListener('visibilitychange',ping)
    for(const t of asking.values())clearTimeout(t)
    for(const l of host?[...peers.values()].map(p=>p.line):[line])l?.close()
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
  // `rev` lets a guest notice that one of these never arrived.
  const lobby=p=>({...court.status(p.id),code,rev,v:edition})
  function status(note){
    const link=location.origin+location.pathname+'#join='+code
    rev++
    receive({...court.status(0),code,link,note})
    ad?.update(court.listing(code))
    for(const [token,p] of peers)tell('status',{lobby:{...lobby(p),note}},token)
  }
  function list(){
    if(connected&&court.listed&&!ad&&!court.match)ad=advertise(client,key,ok=>receive({type:'listing',ok}))
  }
  // Nobody should lose a point to a phone call or a gap in reception.
  function trouble(now){
    if(!peers.size)return ''
    if(document.hidden)return 'Waiting for the host…'
    if(!connected&&[...peers.values()].some(p=>!p.line?.fresh))return 'Reconnecting…'
    for(const p of peers.values())if(p.away||now-p.seen>(p.v&&now-begun>settle?hush:quiet))return 'Waiting for '+called(p)+' to reconnect…'
    return ''
  }
  // Sounds are repeated until a guest has heard them, and numbered so that each
  // one plays once. One that is no longer fresh is left out.
  function noises(p,list,now){
    if(!p.v)return {events:list}
    p.sounds=(p.sounds||[]).filter(s=>s.at>(p.echoed??-1)&&now-s.at<700)
    p.made??=0
    for(const event of list)p.sounds.push({event,at:now,i:p.made++})
    return {events:p.sounds.map(s=>s.event),first:p.sounds[0]?.i}
  }
  // The direct line is only worth using while it is the quicker way. Some
  // networks take the long way round to each other.
  const timing=p=>p?court.match?.remote.get(court.slot(p.id))?.delay:guest?.delay
  function swift(p){
    const o=p||way,line=o.line,relay=p?p.trip:trip
    const better=!!line?.fresh&&(!connected||relay.list.length<3||line.trip<relay.ms+(o.swift?50:20))
    if(better!==!!o.swift){o.swift=better;timing(p)?.clear()}
    return better
  }
  const way={get line(){return line}}
  const calm=()=>held||!['incoming','outgoing','cover'].includes(court.match.games[0].phase)
  // Friends on a direct line get their own picture, more often. The others share
  // one message, so their number costs the relay nothing.
  // A stroke takes both ways at once, and the first copy to arrive counts.
  // A hit that is about to happen is told at once. When it does happen there is
  // nothing new to say, and the next ordinary update will do.
  const word=()=>!!court.match.told||peers.size>1&&!!court.match.soon
  const news=()=>{const {turn}=court.match;return word()&&lastWord!==turn+1||turn!==lastTurn&&lastWord!==turn}
  function sendFrames(now,all=true){
    const views={},t=Math.round(now),net=held?notice:''
    const due=(last,gap)=>all||now-last>=gap-4
    const batch=due(lastFrame,held?gaps.hold:calm()?gaps.calm:gaps.rally)
    const here=court.match.games.filter((g,i)=>g&&!court.match.remote.has(i)).map(g=>g.player)
    let shared=false
    lastTurn=court.match.turn
    if(word())lastWord=lastTurn+1
    for(const p of peers.values()){
      const straight=swift(p)
      const heads=p.heads??=here.map(()=>new Heading()),turned=!held&&here.some((a,i)=>heads[i]?.turned(a))
      if(straight?!due(p.sent||0,held?gaps.hold:turned?gaps.turn:gaps.direct):!batch)continue
      here.forEach((a,i)=>heads[i]?.sent(a))
      const {events,...state}=court.frame(p.id).state
      // Return each guest's clock so they can measure the round trip.
      const view={...slim(state,p.turn),...noises(p,events,t),crowd:stands.size||undefined,echo:p.heard&&[p.heard.t,now-p.heard.at]}
      const sent=p.line?.fresh&&(straight||all)&&p.line.fast(JSON.stringify({type:'frame',t,net,views:{[p.id]:view}},compact))
      // A stroke is repeated soon after, in case that packet was lost.
      if(straight)p.sent=all?now-gaps.direct+25:now
      if(all||!straight){views[p.id]=view;shared=true}
      else if(!sent)p.sent=now-gaps.direct+15
    }
    if(shared)tell('frame',{t,net,views})
    if(batch)lastFrame=now
  }
  // `ms` is the moment of the picture about to be drawn, which comes at a steadier
  // beat than the clock does.
  function guestTick(ms){
    const now=performance.now(),at=ms>lastStep?ms:now
    if(!guest){lastStep=now;return}
    pending+=Math.max(0,Math.min(100,at-lastStep))*ticksPerMs*guest.pace
    lastStep=at
    while(pending>=1){guest.step();pending--;steps++}
    say(hitch(now))
    const straight=swift(),busy=['incoming','outgoing','cover','serve'].includes(guest.g.phase)
    const gap=notice?gaps.hold:straight?head.turned(guest.g.player)?gaps.turn:gaps.direct:busy?gaps.rally:gaps.calm
    if(joined&&guest.state&&(guest.urgent||now-lastFrame>=gap-4)){
      const {urgent}=guest
      guest.urgent=false
      head.sent(guest.g.player)
      lastFrame=urgent&&straight?now-gaps.direct+25:now
      const packet={t:Math.round(now),echo:heard?.t!==undefined?[heard.t,now-heard.at]:undefined,...guest.packet()}
      if(line?.fresh&&(straight||urgent))line.fast(JSON.stringify({...packet,type:'play'},compact))
      if(urgent||!straight)tell('play',packet)
    }
    const state=guest.view()
    if(state)receive({type:'frame',state:{...state,steps,ahead:pending}})
  }
  let steps=0,drawn=0
  function tick(ms){
    if(closed)return
    // The clock only takes over when no pictures are being drawn.
    if(ms)drawn=performance.now()
    else if(performance.now()-drawn<70)return
    if(!host){guestTick(ms);return}
    if(!running()){if(court?.match&&stands.size)stands.end();return}
    const now=performance.now(),why=trouble(now)
    if(why){
      if(!held)court.hold()
      held=true
      resumeAt=0
      if(why!==notice){say(why);ping()}
    }else if(held){
      if(!resumeAt){resumeAt=now+1200;say('Back on in a second…');ping()}
      if(now>=resumeAt){
        held=false
        say('')
        ping()
        for(const k of down)if(moves.includes(k))court.press(0,k,true)
      }
    }
    if(held){court.last=now;sendFrames(now,false);return}
    court.step(ms>court.last?ms:now)
    if(peers.size)sendFrames(now,news())
    const mine=court.frame(0)
    mine.state.crowd=stands.size
    Object.assign(mine.state,{steps:court.steps,ahead:court.pending})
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
      begun=performance.now()
      for(const p of peers.values())p.seen=Math.max(p.seen,begun)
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
    if(m.type==='key')down[m.down?'add':'delete'](m.key)
    if(host)handle(0,m)
    else if(m.type==='cheer')guest?.cheer(m.kind)
    else if(m.type==='key')guest?.press(m.key,m.down)
    else if(joined)ask(++asked,m)
  }
  // A choice is repeated until the host confirms it, and the host acts on it once.
  function ask(c,command,tries=0){
    if(closed||tries>6)return
    tell('command',{command,c})
    asking.set(c,setTimeout(()=>ask(c,command,tries+1),700+300*tries))
  }
  // Both ends of a direct line. The host calls, and calls again if it drops.
  const connect=(caller,to,from,masked=hidden)=>new Line({caller,hidden:masked,
    signal:m=>tell('link',m,to),
    hear(text,fast){
      let m
      try{m=JSON.parse(text)}catch{return}
      if(!m||typeof m!=='object'||closed)return
      if(fast?m.type===(host?'play':'frame'):once.accept(from,m)&&(!m.to||m.to===self))hear(from,m)
    },
    change(){
      signal()
    }})
  // How good each connection is, as a round trip in milliseconds.
  function signal(){
    if(closed)return
    const row=(id,delay,line)=>({id,ms:line?Math.round(line.trip):delay.list.length?Math.round(delay.ms):null})
    receive({type:'signal',list:host?[...peers.values()].map(p=>row(p.id,p.trip,swift(p)&&p.line)):joined?[row(0,trip,swift()&&line)]:[]})
  }
  function arrive(from,m){
    let p=peers.get(from)
    if(!p){
      const next=[1,2,3].find(i=>court.slot(i)<0)
      if(!next||!court.add(next,m.skin,m.side,m.racket,m.name,m.lefty)){tell('full',{},from);return}
      p={id:next,trip:new Delay()}
      peers.set(from,p)
    }
    p.seen=performance.now()
    p.away=false
    p.v=m.v
    // A new visit needs a new line.
    if(direct&&p.sid!==m.sid){
      p.line?.close()
      p.line=connect(true,from,from)
      p.line.dial()
    }
    p.sid=m.sid
    if(!court.match){status();return}
    // Returning mid-match, possibly from a freshly loaded page.
    if(m.playing!==true){
      tell('status',{lobby:lobby(p)},from)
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
        if(Number.isFinite(m.t))p.beat={t:m.t,at:p.seen}
        if(Array.isArray(m.echo))p.trip.add(p.seen-m.echo[0]-m.echo[1])
      }
      if(m.type==='link'){p.line?.take(m);return}
      if(m.type==='leave'){drop(from);return}
      if(m.type==='play'&&court.match){
        // The fast lane does not keep order. An older picture is no use.
        if(p.heard&&m.t<=p.heard.t&&p.heard.sid===p.sid)return
        p.heard={t:m.t,at:p.seen,sid:p.sid}
        const remote=court.match.remote.get(court.slot(p.id))
        if(remote&&Array.isArray(m.echo)){
          p.echoed=m.echo[0]
          remote.delay.add(p.seen-m.echo[0]-m.echo[1])
          if(!p.line?.fresh)p.trip.add(p.seen-m.echo[0]-m.echo[1])
        }
        p.turn=m.turn
        if(!held&&court.play(p.id,m)&&running())sendFrames(p.seen)
      }
      if(m.type==='command'&&m.command){
        const key=p.sid+':'+m.c
        if(Number.isInteger(m.c)){
          tell('ok',{c:m.c},from)
          if(p.did?.includes(key))return
          p.did=[...p.did||[],key].slice(-30)
        }
        handle(p.id,m.command)
      }
      return
    }
    if(m.type==='full'){fail('Seat unavailable or match started. Try another open seat.');return}
    if(m.type==='status'&&m.lobby){
      if(m.lobby.v!==edition){
        fail(m.lobby.v>edition?'Feather has a new version. Refresh this page, then join again.':'Your friend has an older version of Feather open. Ask them to refresh the page and send a new link.')
        return
      }
      joined=true
    }
    if(!joined)return
    lastSeen=performance.now()
    if(m.type==='leave'){fail('The host closed the room.');return}
    if(m.type==='gone'){join();return}
    if(m.type==='ok'){clearTimeout(asking.get(m.c));asking.delete(m.c)}
    if(m.type==='link'){
      if(direct&&!line)line=connect(false,code,code,hidden||m.hidden===true)
      line?.take(m)
    }
    if(m.type==='ping'||m.type==='frame'){said=typeof m.net==='string'?m.net.slice(0,80):'';say(hitch(lastSeen))}
    if(m.type==='ping'){
      if(Number.isFinite(m.t))heard={...heard,beat:{t:m.t,at:lastSeen}}
      if(Array.isArray(m.echo?.[me]))trip.add(lastSeen-m.echo[me][0]-m.echo[me][1])
      if(m.rev>rev)join()
    }
    if(m.type==='status'&&m.lobby){
      me=m.lobby.me
      rev=m.lobby.rev
      notice=said=''
      playing=false
      guest=null
      receive(m.lobby)
    }
    if(m.type==='begin'){
      playing=true
      guest=new GuestMatch()
      down.clear()
      heard=null
      pending=sounds=0
      lastStep=begun=performance.now()
      clearInterval(timer)
      timer=setInterval(tick,40)
      receive(m.message)
    }
    if(m.type==='rematch'&&m.message)receive({...m.message,type:'rematch'})
    if(m.type==='frame'){
      const state=m.views?.[me]
      // The start of the match got lost on the way. Ask for it again.
      if(!playing&&state&&lastSeen-lastJoin>1000){join();return}
      if(playing&&state?.player&&state.bot&&guest){
        // Broadcasts can arrive out of order. An older picture is no use.
        if(m.t<=heard?.t)return
        heard={...heard,t:m.t,at:lastSeen}
        if(Array.isArray(state.echo)){
          guest.delay.add(lastSeen-state.echo[0]-state.echo[1])
          if(!line)trip.add(lastSeen-state.echo[0]-state.echo[1])
        }
        if(Array.isArray(state.events)&&Number.isInteger(state.first)){
          const old=Math.max(0,sounds-state.first)
          sounds=Math.max(sounds,state.first+state.events.length)
          state.events=state.events.slice(old)
        }
        guest.receive(state)
      }
    }
  }
  channel.subscribe(state=>{
    if(closed)return
    if(state==='CLOSED'){fail('Connection lost. Create a new invite.');return}
    // The client keeps retrying after an error and reports SUBSCRIBED again.
    connected=state==='SUBSCRIBED'
    if(!connected){
      if(!host)say(hitch())
      else if(!live())say(everConnected?'Reconnecting…':'Connecting…')
      return
    }
    everConnected=true
    lastSeen=performance.now()
    if(!host){say(said);join();return}
    list()
    if(!court.match){notice='';status()}
    else if(!held)say('')
  })
  const heartbeat=setInterval(()=>{
    const now=performance.now(),gap=now-lastBeat
    lastBeat=now
    // A sleeping phone or lost connection says nothing about the others.
    if(!connected||gap>quiet){
      lastSeen+=gap
      for(const p of peers.values()){p.seen+=gap;if(p.awaySince)p.awaySince+=gap}
    }
    const straight=lines()
    signal()
    if(!connected&&!(straight.length&&straight.every(l=>l.fresh))){
      lost+=Math.min(gap,beat)
      if(lost>(everConnected?grace:20000))fail(everConnected?'Connection lost. Create a new invite.':'Could not connect to the court. Check your internet and try again.')
      return
    }
    lost=0
    // With a direct line up, the relay only needs an occasional word.
    const relay=!(straight.length&&straight.every(l=>l.fresh))||++beats%2===0
    if(host){
      for(const [token,p] of [...peers])if(now-(p.away&&court.match?Math.min(p.awaySince,p.seen):p.seen)>grace)drop(token)
      ping(relay)
      return
    }
    const silent=now-lastSeen
    if(silent>grace){fail(joined?'The host disconnected.':'No host found. Ask for a fresh invite.');return}
    if(!joined)join()
    else ping(relay)
    say(hitch(now))
  },beat)
  // The screen drives the match for smooth motion. The timer is a fallback.
  return {send,close,tick}
}
