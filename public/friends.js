import {locker} from './locker.js'
import {preferences,soundDefaults} from './controls.js'
import {kitAt,kitReady} from './kits.js'
import {onPlayers,saved} from './own.js'
import {full,openMaker} from './maker.js'
import {onFaces} from './cast.js'
import {rackets,drawRacket} from './rackets.js'
import {drawPortrait} from './setup.js'
import {setSound} from './court-audio.js'
import {cleanName,nameLimit,levels,roster,targets} from './modes.js'
import {side} from './scoreboard.js'
import {courtCards} from './courts.js'
import {venueOf} from './venues.js'
import {paces} from './netplay.js'
import {statBars} from './statbars.js'

const $=id=>document.getElementById(id)
export const lobby=$('lobby')
const local=['127.0.0.1','localhost'].includes(location.hostname)
const online=document.documentElement.hasAttribute('data-static')
const params=new URLSearchParams(online?location.hash.slice(1):location.search)
const invited=params.get('join')
let socket,active=false,watching=false,skin,racket,place,seatNames=[]
// Three bars for a quick connection, one for a slow one. `ms` is a round trip.
export const grade=ms=>grades[quality(ms)]
export const quality=ms=>ms===null||ms===undefined?0:ms<=110?3:ms<=280?2:1
const grades=['Checking…','Slow connection','Good connection','Great connection']
export function friends({begin,frame,end,net,rematch,slow}){
  let signals=[],told=false,awake=null
  let even=false,wanted=null,remote,latest,attempt=0,stopBrowsing,listingOK=true
  const modes=[...$('roomMode').children]
  modes.forEach((b,i)=>b.onclick=()=>send({type:'rules',coop:i===1}))
  $('watchRoom').onchange=()=>{
    preferences.watched=$('watchRoom').checked
    save()
    send({type:'rules',watch:preferences.watched})
  }
  $('privacyNote').hidden=$('liveBox').hidden=!online
  // Matches being played right now. Watching never needs an invite.
  function renderLive(rows){
    const list=$('liveRooms')
    list.replaceChildren()
    $('liveCount').textContent=rows?.length?rows.length+' live':''
    if(!rows){list.textContent='Match list unavailable right now.';return}
    if(!rows.length){list.textContent='Nobody is playing right now. Matches show up here when they start.';return}
    for(const row of rows){
      const card=document.createElement('div'),info=document.createElement('small'),b=document.createElement('button')
      card.className='liveCourt'
      row.score.forEach((points,i)=>{
        const team=document.createElement('span'),name=document.createElement('b'),score=document.createElement('strong')
        name.textContent=side((i?row.b:row.a).map(n=>n==='Bot'?n:cleanName(n)))
        score.textContent=points
        team.append(name,score)
        card.append(team)
      })
      info.textContent=(row.a.length+row.b.length>2?'Doubles':'Singles')+' · First to '+row.target+' · '+venueOf(row.court).name
      b.textContent='Watch'
      b.onclick=()=>enter('watch',row.code)
      card.append(info,b)
      list.append(card)
    }
  }
  function renderRooms(rows){
    const list=$('openRooms')
    list.replaceChildren()
    $('openCount').textContent=rows?.length?rows.length+' open':''
    if(!rows){list.textContent='The list is unavailable right now. You can still play with a link.';return}
    if(!rows.length){list.textContent='Nobody is waiting right now. Press “Play with anyone” and wait for someone.';return}
    for(const row of rows){
      const card=document.createElement('div')
      card.className='openCourt'
      const title=document.createElement('b')
      const by=cleanName(row.name||'')
      card.dataset.code=row.code
      title.textContent=by?by+'’s room':'Open room'
      const info=document.createElement('small')
      info.textContent=(row.beginner?'Beginner controls':'Advanced controls')+' · '+row.players+' player'+(row.players===1?'':'s')+(row.bots?' · '+row.bots+' bot'+(row.bots===1?'':'s'):'')
      card.append(title,info)
      for(const side of ['partner','opponent']){
        if(row[side]!==true)continue
        const b=document.createElement('button')
        b.textContent=side==='partner'?'Join their team':'Play against them'
        b.dataset.side=side
        b.onclick=()=>enter('join',row.code,side)
        card.append(b)
      }
      list.append(card)
    }
  }
  async function browse(){
    const ticket=attempt
    $('openCount').textContent=''
    $('openRooms').textContent=$('liveRooms').textContent='Looking for matches…'
    $('liveCount').textContent=''
    // Draw a list again only when it changed, so a button never moves mid-press.
    const drawn={},fresh=(name,rows)=>drawn[name]!==(drawn[name]=JSON.stringify(rows??null,(key,v)=>key==='n'?undefined:v))
    const update=(rows,live)=>{
      if(ticket!==attempt)return
      if(fresh('rooms',rows))renderRooms(rows)
      if(online&&fresh('live',live))renderLive(live)
    }
    if(online){
      try{
        const {browseRooms}=await import('/remote.js')
        if(ticket===attempt)stopBrowsing=browseRooms(update)
      }catch{update(null)}
    }else{
      const ws=new WebSocket('ws://'+location.host+'/play')
      ws.onopen=()=>ws.send(JSON.stringify({type:'browse'}))
      ws.onmessage=e=>update(JSON.parse(e.data).rooms)
      ws.onclose=()=>update(null)
      stopBrowsing=()=>ws.close()
    }
  }
  function visibility(m){
    $('visibility').textContent=(!m.listed?'Friends only':!listingOK?'Not in the list right now. Send the link':m.seats.includes(null)?'Anyone can join':'Room is full')+(online&&m.watch?' · Anyone can watch':'')
  }
  const welcome=online?'Who do you want to play with?':'Up to four players on the same Wi-Fi. Add bots after creating a room.'
  if(online){
    $('roomCode').maxLength=32
    $('roomCode').placeholder='Invite code'
    $('roomCode').parentElement.hidden=!invited
    $('roomCode').hidden=true
    $('roomCodeBox').hidden=true
  }
  function show(id,message=''){
    if(id==='connect'&&!invited)$('roomTitle').textContent='Play online'
    for(const group of ['connect','waiting'])$(group).hidden=group!==id
    $('roomStatus').textContent=message
    if(!lobby.open)lobby.showModal()
    if(id==='connect'&&!invited)browse()
  }
  function send(data){
    if(remote){remote.send(data);return}
    if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))
  }
  function lineup(m){
    if(!m.seats)return
    const host=m.me===0
    $('roomMode').hidden=!host
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',m.coop===(i===1)))
    $('watchOption').hidden=!online||!host
    $('watchRoom').checked=m.watch
    const yourSide=m.seats.findIndex(s=>s?.id===m.me)%2
    const teams=$('teams')
    teams.replaceChildren()
    const sizes=[]
    for(const team of [0,1]){
      const col=document.createElement('div')
      const title=document.createElement('strong')
      title.textContent=team===yourSide?'Your team':'Other team'
      title.classList.toggle('mine',team===yourSide)
      col.append(title)
      let size=0
      for(const slot of [team,team+2]){
        const seat=m.seats[slot]
        const box=document.createElement('div')
        box.className='seat'
        box.dataset.slot=slot
        function action(text,choice){
          const b=document.createElement('button')
          b.textContent=text
          b.dataset.choice=choice
          b.onclick=()=>send({type:'setup',slot,choice})
          box.append(b)
        }
        const name=document.createElement('span')
        box.append(name)
        if(seat)size++
        if(!seat){
          name.textContent='Empty seat'
          box.classList.add('emptySeat')
          if(host)action('+ Add bot','Normal')
          else if(slot%2!==yourSide)action('Move here','move')
        }else if(seat.bot){
          name.textContent='Bot'+(host?'':' · '+seat.bot)
          if(host){
            const select=document.createElement('select')
            select.setAttribute('aria-label','Bot difficulty for seat '+(slot+1))
            for(const level of Object.keys(levels))select.add(new Option(level,level))
            select.value=seat.bot
            select.onchange=()=>send({type:'setup',slot,choice:select.value})
            box.append(select)
            action('×','remove')
            box.lastChild.setAttribute('aria-label','Remove bot')
          }
        }else{
          const role=seat.id===m.me?'You':seat.id===0?'Host':'Player '+(seat.id+1)
          name.textContent=seat.name?seat.name+(seat.id===m.me?' (you)':seat.id===0?' (host)':''):role
          const state=document.createElement('small')
          state.className=seat.ready?'isReady':''
          state.textContent=seat.ready?'Ready ✓':'Not ready yet'
          box.append(state)
          if(seat.id===m.me)box.classList.add('yourSeat')
          else if(online&&(host||seat.id===0)){
            const link=document.createElement('small')
            link.className='signal'
            link.dataset.id=seat.id
            box.append(link)
          }
          if(host&&slot)action(slot===2?'Make opponent':'Make my partner',slot===2?'opponent':'partner')
        }
        col.append(box)
      }
      teams.append(col)
      sizes.push(size)
    }
    $('courtFormat').textContent=sizes.join(' v ')+'   ·   '+(sizes[0]+sizes[1])+' of 4 seats taken'
    visibility(m)
    const canSwitch=m.seats.some((s,i)=>!s&&i%2!==yourSide)
    $('teamNote').textContent=host?'Fill empty seats with friends or bots. If you change something, everyone presses Ready again.':
      (yourSide===0?'You play with the host. ':'You play against the host. ')+
      (canSwitch?'Press “Move here” to change teams.':'')
    paint()
    $('readyUp').disabled=m.ready||!m.canStart
  }
  // How well each friend is connected, next to their name.
  function paint(){
    for(const el of $('teams').querySelectorAll('.signal')){
      const ms=signals.find(s=>s.id===Number(el.dataset.id))?.ms,q=quality(ms)
      el.dataset.q=q
      el.textContent=grades[q]+(q?' · '+ms+' ms':'')
    }
  }
  // During a match the bars sit next to the other side's name.
  function meter(list){
    signals=Array.isArray(list)?list:[]
    paint()
    const known=signals.map(s=>s.ms).filter(ms=>ms!==null),q=known.length&&!watching?quality(Math.max(...known)):0
    $('score').dataset.signal=q
    if(active&&q===1&&!told){told=true;slow?.()}
  }
  // A phone that falls asleep would drop out of the room.
  async function stayAwake(){
    try{if(remote&&!document.hidden&&(!awake||awake.released))awake=await navigator.wakeLock?.request('screen')}catch{}
  }
  document.addEventListener('visibilitychange',stayAwake)
  const save=()=>{try{localStorage.setItem('feather.prefs',JSON.stringify(preferences))}catch{}}
  // The same emote locker as in "Your player".
  const chest=locker($('lobbyEmotes').querySelector('.locker'),{changed(){save()},preview(){}})
  const panels={line:'lobbyLine',look:'lobbyLook',emotes:'lobbyEmotes',match:'lobbyMatch'}
  function tab(name){
    for(const b of $('lobbyTabs').children)b.setAttribute('aria-pressed',b.value===name)
    for(const [key,id] of Object.entries(panels))$(id).hidden=key!==name
    if(name==='emotes')chest.show()
  }
  for(const b of $('lobbyTabs').children)b.onclick=()=>tab(b.value)
  // Your name is asked for before joining and can change in the lobby.
  const nameBoxes=document.querySelectorAll('.nameBox input')
  function rename(text){
    const name=cleanName(text)
    for(const box of nameBoxes)box.value=name
    if(name===preferences.name)return
    preferences.name=name
    save()
    if(!$('waiting').hidden)send({type:'look',name})
  }
  for(const box of nameBoxes){
    box.maxLength=nameLimit
    box.value=preferences.name
    box.onchange=()=>rename(box.value)
    box.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();box.blur()}}
  }
  // Your own character and racket. Everyone in the match sees them.
  function pickLook(kind,i){
    preferences[kind][0]=i
    if(kind==='skins'&&kitAt(i).racket!==undefined)preferences.rackets[0]=kitAt(i).racket
    save()
    showLook()
    send({type:'look',skin:preferences.skins[0],racket:preferences.rackets[0]})
  }
  for(const b of $('lobbyHand').children)b.onclick=()=>{
    preferences.lefty=b.value==='left'
    save()
    showLook()
    send({type:'look',lefty:preferences.lefty})
  }
  const fill=(box,kind,list)=>{$(box).replaceChildren();list.forEach(i=>{
    const {name}=kind==='skins'?kitAt(i):rackets[i]
    const card=document.createElement('button'),canvas=document.createElement('canvas')
    canvas.width=420
    canvas.height=kind==='skins'?466:170
    canvas.setAttribute('aria-hidden','true')
    card.append(canvas,name.split(' · ')[0])
    card.title=name
    card.value=i
    card.onclick=()=>pickLook(kind,i)
    $(box).append(card)
    if(kind==='skins')kitReady.then(()=>drawPortrait(canvas,i))
    else drawRacket(canvas.getContext('2d'),[82,112],[306,68],480,i)
  })}
  const people=()=>fill('lobbySkins','skins',[...saved(),...roster])
  people()
  fill('lobbyRackets','rackets',[...rackets.keys()])
  onPlayers(()=>{people();showLook()})
  onFaces(()=>{people();showLook()})
  $('lobbyMake').onclick=()=>openMaker(null,next=>pickLook('skins',next))
  const bars=document.createElement('div'),showBars=statBars(bars)
  $('lobbySkins').after(bars)
  function showLook(){
    for(const b of $('lobbyHand').children)b.setAttribute('aria-pressed',(b.value==='left')===preferences.lefty)
    showBars(even?-1:preferences.skins[0])
    for(const [box,kind] of [['lobbySkins','skins'],['lobbyRackets','rackets']])
      for(const card of $(box).children)card.setAttribute('aria-pressed',String(preferences[kind][0])===card.value)
    $('lobbyMake').hidden=full()
  }
  function matchSettings(m){
    const host=m.me===0,box=$('lobbyMatch')
    box.replaceChildren()
    const note=document.createElement('p')
    note.textContent=host?'You pick the rules for everyone. If you change one, everyone presses Ready again.':'The host picks the rules. The crowd is up to you.'
    box.append(note)
    function choice(name,detail,options,value,pick,open=true){
      const row=document.createElement('div'),label=document.createElement('span'),small=document.createElement('small'),group=document.createElement('div')
      row.className='matchRow'
      label.textContent=name
      small.textContent=detail
      label.append(small)
      group.className='playStyle'
      group.setAttribute('role','group')
      group.setAttribute('aria-label',name)
      for(const [text,v] of options){
        const b=document.createElement('button')
        b.textContent=text
        b.disabled=!open&&v!==value
        b.setAttribute('aria-pressed',v===value)
        b.onclick=()=>{if(open&&v!==value)pick(v)}
        group.append(b)
      }
      row.append(label,group)
      box.append(row)
    }
    const rule=key=>v=>send({type:'rules',[key]:v})
    const label=document.createElement('div'),cards=document.createElement('div')
    label.className='matchRow'
    label.innerHTML='<span>Court<small></small></span>'
    label.querySelector('small').textContent=venueOf(m.court).name
    cards.id='lobbyCourts'
    cards.setAttribute('role','group')
    cards.setAttribute('aria-label','Court')
    courtCards(cards,venueOf(m.court).id,rule('court'),host,true)
    box.append(label,cards)
    choice('Stamina',m.stamina?'Long rallies and smashes tire you out':'You never tire. Bots still do',[['On',true],['Off',false]],m.stamina,rule('stamina'),host)
    choice('Player stats',m.stats!==false?'Every character is good at something else':'Everyone is equal',[['On',true],['Off',false]],m.stats!==false,rule('stats'),host)
    choice('Controls',m.beginner?'Players run by themselves and hit with one button':'Everyone moves and aims by hand',[['Beginner',true],['Advanced',false]],m.beginner,rule('beginner'),host)
    choice('Speed',m.pace<1?'More time to react when a rally gets fast':'The usual match speed',[['Relaxed',paces[0]],['Normal',paces[1]]],m.pace??1,rule('pace'),host)
    choice('Play to','Win by two points',targets.map(n=>[String(n),n]),m.target,rule('target'),host)
    choice('Crowd','Claps and shouts that fit the point. Only changes what you hear',[['On',true],['Off',false]],preferences.sound.crowd>0,on=>{
      preferences.sound.crowd=on?preferences.sound.crowd||soundDefaults.crowd:0
      save()
      setSound()
      matchSettings(m)
    })
  }
  function leave(){
    attempt++
    stopBrowsing?.()
    stopBrowsing=null
    remote?.close()
    remote=null
    meter([])
    awake?.release?.().catch(()=>{})
    awake=null
    const old=socket
    socket=null
    old?.close()
    net('')
    latest=null
    if(active)end()
    active=watching=false
    lobby.close()
  }
  async function enter(type,code=$('roomCode').value.trim().toUpperCase(),side=$('joinSide').value,linked=false,open=false){
    if(type!=='host'&&!(online?/^[A-F0-9]{32}$/:/^[A-Z0-9]{8}$/).test(code)){
      $('roomStatus').textContent=online?'Open a valid invite link.':'Enter the eight-character room code.'
      return
    }
    rename(nameBoxes[0].value)
    const old=socket
    socket=null
    old?.close()
    show('','Connecting…')
    const ticket=++attempt
    stopBrowsing?.()
    stopBrowsing=null
    listingOK=true
    let lastLobby
    const options={type,code,side,listed:type==='host'&&open,watch:preferences.watched,
      direct:type==='host'?!open:linked,
      skin:preferences.skins[0],racket:preferences.rackets[0],lefty:preferences.lefty,name:preferences.name,stamina:preferences.aids.stamina,stats:preferences.aids.stats,beginner:preferences.beginner,court:preferences.court}
    if(online){
      try{
        const {remoteRoom,watchRoom}=await import('/remote.js')
        if(ticket!==attempt)return
        const hear=m=>{if(ticket===attempt)handle(m)}
        const room=type==='watch'?await watchRoom(code,hear):await remoteRoom(options,hear)
        if(ticket!==attempt){room.close();return}
        remote=room
        stayAwake()
      }catch{
        if(ticket!==attempt)return
        leave()
        show('connect','Online play did not load. Check your internet and refresh the page.')
      }
      return
    }
    const ws=socket=new WebSocket('ws://'+location.host+'/play')
    ws.onopen=()=>{if(ws===socket)send(options)}
    function disconnect(message){
      if(ticket!==attempt)return
      leave()
      show('connect',message)
    }
    ws.onclose=()=>disconnect('Connection closed. Create or join a new room.')
    ws.onmessage=e=>{
      if(socket!==ws)return
      handle(JSON.parse(e.data))
    }
    function handle(m){
      if(m.type==='error'){disconnect(m.message);return}
      if(m.type==='left'){disconnect('Your friend left the room.');return}
      if(m.type==='net'){
        if(active)net(m.text)
        else if(m.text)$('roomStatus').textContent=m.text
        return
      }
      if(m.type==='signal'){meter(m.list);return}
      if(m.type==='listing'){listingOK=m.ok;if(lastLobby)visibility(lastLobby);return}
      if(m.type==='lobby'){
        place=m.court
        // Back from a finished match, with the same people in the room.
        const back=active
        if(back){active=false;latest=null;net('');end()}
        $('codeLabel').textContent=online?m.code.slice(0,8):m.code
        $('roomStamina').textContent=(m.beginner?'Beginner controls':'Advanced controls')+' · Stamina '+(m.stamina===false?'off':'on')+' · '+(m.pace<1?'Relaxed · ':'')+'First to '+m.target
        $('invite').value=(m.link||location.origin+'/?join='+m.code)+(m.coop&&!m.seats[2]?'&team=partner':'')+(preferences.name?'&from='+encodeURIComponent(preferences.name):'')
        $('readyUp').disabled=m.ready
        const others=m.seats.filter(s=>s&&!s.bot&&s.id!==m.me),called=s=>s.name||(s.id===0?'the host':'your friend')
        const missing=others.filter(s=>!s.ready).map(called),first=type==='host'&&!m.canStart
        const owner=m.seats[0]?.name
        $('roomTitle').textContent=m.me===0?'Your room':owner?owner+'’s room':'Your friend’s room'
        $('readyUp').textContent=m.ready?'You are ready ✓':m.canStart?'Ready':type==='host'?'Waiting for your friend':'Waiting for the host'
        $('inviteRow').hidden=type!=='host'
        $('inviteRow').classList.toggle('first',first)
        if(!lastLobby||back)tab(wanted||'line')
        wanted=null
        lineup(m)
        even=m.stats===false
        showLook()
        matchSettings(m)
        lastLobby=m
        $('copyLink').textContent=copyText
        let note=m.note
        if(note);
        else if(first)note='Send this link to your friend. They show up here when they open it.'
        else if(!m.canStart)note='The host is still picking the teams.'
        else if(m.ready)note='Waiting for '+(missing.length===1?missing[0]:'the others')+' to press Ready.'
        else if(!others.length)note='Send the link to a friend, or press Ready to play with the bots.'
        else note=missing.length?'Everyone is here. Press Ready to play.':'Everyone else is ready. Press Ready to start.'
        show('waiting',note)
      }
      if(m.type==='begin'){
        active=true
        told=false
        watching=m.watching===true
        latest=null
        skin=m.skin
        racket=m.racket
        place=m.court
        seatNames=Array.isArray(m.names)?m.names.slice(0,4).map(cleanName):[]
        lobby.close()
        begin()
      }
      if(m.type==='rematch'&&active)rematch(m)
      if(m.type==='frame'){
        const s=m.state
        s.path=s.trail.map(([x,y,z])=>({x,y,z}))
        s.tick=s.path.length-1
        s.friendSkin??=skin
        s.friendRacket??=racket
        s.match=s.rally=s.online=true
        s.names=Object.fromEntries(['bot','partner','rival'].map(k=>[k,seatNames[s.who?.[k]]||'']))
        if(watching)s.names.player=seatNames[0]||''
        latest=s
        frame(s)
      }
    }
  }
  $('createOptions').hidden=!!invited||!online&&!local
  $('joinOptions').hidden=online&&!invited
  $('directory').hidden=!!invited
  $('hostRoom').onclick=()=>enter('host')
  $('openRoom').onclick=()=>enter('host','','',false,true)
  $('joinRoom').onclick=()=>enter('join',undefined,undefined,!!invited)
  $('roomCode').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('joinRoom').click()}}
  $('leaveRoom').onclick=leave
  lobby.oncancel=e=>{e.preventDefault();leave()}
  $('readyUp').onclick=()=>send({type:'ready'})
  // Phones open their own share sheet, straight to a chat.
  const sharing=!!navigator.share&&matchMedia('(pointer:coarse)').matches
  const copyText=sharing?'Share link':'Copy link'
  $('copyLink').textContent=copyText
  $('copyLink').onclick=async()=>{
    if(sharing){
      try{await navigator.share({title:'Feather',text:'Play badminton with me',url:$('invite').value});return}
      catch(e){if(e.name==='AbortError')return}
    }
    $('invite').select()
    try{await navigator.clipboard.writeText($('invite').value);$('copyLink').textContent='Copied ✓'}
    catch{$('copyLink').textContent='Press Ctrl+C'}
  }
  if(invited){
    $('roomCode').value=invited.slice(0,online?32:8)
    if(params.get('team')==='partner')$('joinSide').value='partner'
    const from=cleanName(params.get('from')||'')
    $('roomTitle').textContent=from?from+' invited you':'You are invited'
    show('connect',preferences.name?'Press Join to play.':'Add your name, then press Join.')
    // Have everything ready, so joining takes a moment.
    if(online)import('/remote.js').catch(()=>{})
  }
  return {
    get active(){return active},
    get watching(){return active&&watching},
    // Back to the list, to pick another match.
    browse(){leave();show('connect',welcome)},
    get court(){return place},
    // The slowest link in this match, as a round trip in milliseconds.
    get trip(){const known=signals.map(s=>s.ms).filter(ms=>ms!==null);return known.length?Math.max(...known):null},
    open(){show('connect',invited?'Press Join to play.':welcome)},
    leave,
    tick(ms){remote?.tick(ms)},
    press(key,down){
      const charge=!down&&latest?.phase==='serve'&&latest.serviceKey===key?latest.charge:undefined
      send({type:'key',key,down,charge})
    },
    cheer(kind){send({type:'cheer',kind})},
    next(){send({type:'next'})},
    rematch(){send({type:'ready'})},
    vote(say){send({type:'replay',say})},
    finish(kind){send({type:'finish',kind})},
    regroup(tab){wanted=tab;send({type:'lobby'})}
  }
}
