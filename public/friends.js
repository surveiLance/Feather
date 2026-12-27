import {locker} from './locker.js'
import {preferences,soundDefaults} from './controls.js'
import {kits,kitReady} from './kits.js'
import {rackets,drawRacket} from './rackets.js'
import {drawPortrait} from './setup.js'
import {setSound} from './court-audio.js'
import {cleanName,nameLimit,levels,targets} from './modes.js'
import {side} from './scoreboard.js'
import {courtCards} from './courts.js'
import {venueOf} from './venues.js'
import {statBars} from './statbars.js'

const $=id=>document.getElementById(id)
export const lobby=$('lobby')
const local=['127.0.0.1','localhost'].includes(location.hostname)
const online=document.documentElement.hasAttribute('data-static')
const params=new URLSearchParams(online?location.hash.slice(1):location.search)
const invited=params.get('join')
let socket,active=false,watching=false,skin,racket,place,seatNames=[]
export function friends({begin,frame,end,net,rematch}){
  let even=false,wanted=null,remote,latest,attempt=0,coop=false,stopBrowsing,listingOK=true
  const modes=[...$('roomMode').children]
  modes.forEach((b,i)=>b.onclick=()=>{
    coop=i===1
    modes.forEach(el=>el.setAttribute('aria-pressed',el===b))
    $('modeNote').textContent=coop?'Reserve your partner’s seat and face two bots. Adjust each bot in the lobby.':'Play head-to-head or build your own teams.'
  })
  $('watchRoom').onchange=$('listRoom').onchange=()=>{
    const open=$('listRoom').checked,seen=online&&$('watchRoom').checked
    $('privacyNote').textContent=(open?'Anyone can join from the open matches.':'Only people with your link can join.')+
      (online?seen?' Anyone can watch, and sees the players’ names.':' Nobody else can watch.':'')
  }
  $('watchOption').hidden=$('liveBox').hidden=!online
  // Matches being played right now. Watching never needs an invite.
  function renderLive(rows){
    const list=$('liveRooms')
    list.replaceChildren()
    $('liveCount').textContent=rows?.length?rows.length+' live':''
    if(!rows){list.textContent='Match list unavailable right now.';return}
    if(!rows.length){list.textContent='Nobody is playing right now. Matches show up here as soon as they start.';return}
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
    if(!rows){list.textContent='Room list unavailable. You can still use an invite.';return}
    if(!rows.length){list.textContent='No open rooms yet. Create one and tick “Let anyone join”.';return}
    for(const row of rows){
      const card=document.createElement('div')
      card.className='openCourt'
      const title=document.createElement('b')
      title.textContent='Court '+row.code.slice(0,8)
      const info=document.createElement('small')
      info.textContent=(row.beginner?'Beginner':'Advanced')+' · '+row.players+' player'+(row.players===1?'':'s')+(row.bots?' · '+row.bots+' bot'+(row.bots===1?'':'s'):'')
      card.append(title,info)
      for(const side of ['partner','opponent']){
        if(row[side]!==true)continue
        const b=document.createElement('button')
        b.textContent=side==='partner'?'Join host’s team':'Play against host'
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
    const update=(rows,live)=>{if(ticket===attempt){renderRooms(rows);if(online)renderLive(live)}}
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
    $('visibility').textContent=!m.listed?'Invite only':!listingOK?'Listing unavailable · Share the link':m.seats.includes(null)?'Open match · Listed':'Open match · Full'
  }
  const welcome=online?'Create a room, join an open match, or watch one.':'Up to four players on the same Wi-Fi. Add bots after creating a room.'
  if(online){
    $('roomCode').maxLength=32
    $('roomCode').placeholder='Invite code'
    $('roomCode').parentElement.hidden=!invited
    $('roomCode').hidden=true
  }
  function show(id,message=''){
    for(const group of ['connect','waiting'])$(group).hidden=group!==id
    $('roomStatus').textContent=message
    $('watchRoom').onchange()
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
    const yourSide=m.seats.findIndex(s=>s?.id===m.me)%2
    const teams=$('teams')
    teams.replaceChildren()
    const sizes=[]
    for(const team of [0,1]){
      const col=document.createElement('div')
      const title=document.createElement('strong')
      title.textContent='Team '+(team?'B':'A')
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
          name.textContent='Open seat'
          if(host)action('+ Add bot','Normal')
          else if(slot%2!==yourSide)action('Switch here','move')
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
          name.textContent=(seat.name?seat.name+(seat.id===m.me?' (you)':seat.id===0?' (host)':''):role)+(seat.ready?' ✓':'')
          if(seat.id===m.me)box.classList.add('yourSeat')
          if(host&&slot)action(slot===2?'Move to B':'Pair with me',slot===2?'opponent':'partner')
        }
        col.append(box)
      }
      teams.append(col)
      sizes.push(size)
    }
    $('courtFormat').textContent=sizes.join(' v ')+'   ·   '+(sizes[0]+sizes[1])+' / 4 on court'
    visibility(m)
    const canSwitch=m.seats.some((s,i)=>!s&&i%2!==yourSide)
    $('teamNote').textContent=host?'Fill open seats with friends or bots. Changes reset readiness.':
      (yourSide===0?'You’re on the host’s team. ':'You’re playing against the host. ')+
      (canSwitch?'Use Switch here to change teams.':'The cyan marker follows you.')
    $('readyUp').disabled=m.ready||!m.canStart
  }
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
    if(kind==='skins'&&kits[i].racket!==undefined)preferences.rackets[0]=kits[i].racket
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
  for(const [box,kind,list] of [['lobbySkins','skins',kits],['lobbyRackets','rackets',rackets]])list.forEach(({name},i)=>{
    const card=document.createElement('button'),canvas=document.createElement('canvas')
    canvas.width=420
    canvas.height=kind==='skins'?466:170
    canvas.setAttribute('aria-hidden','true')
    card.append(canvas,name.split(' · ')[0])
    card.title=name
    card.onclick=()=>pickLook(kind,i)
    $(box).append(card)
    if(kind==='skins')kitReady.then(()=>drawPortrait(canvas,i))
    else drawRacket(canvas.getContext('2d'),[82,112],[306,68],480,i)
  })
  const bars=document.createElement('div'),showBars=statBars(bars)
  $('lobbySkins').after(bars)
  function showLook(){
    for(const b of $('lobbyHand').children)b.setAttribute('aria-pressed',(b.value==='left')===preferences.lefty)
    showBars(even?-1:preferences.skins[0])
    for(const [box,kind] of [['lobbySkins','skins'],['lobbyRackets','rackets']])
      Array.from($(box).children).forEach((card,i)=>card.setAttribute('aria-pressed',preferences[kind][0]===i))
  }
  function matchSettings(m){
    const host=m.me===0,box=$('lobbyMatch')
    box.replaceChildren()
    const note=document.createElement('p')
    note.textContent=host?'You choose the rules for everyone. Changing one resets readiness.':'The host chooses the rules. The crowd is up to you.'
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
    choice('Stamina',m.stamina?'Running and smashing tire you out':'Nobody gets tired',[['On',true],['Off',false]],m.stamina,rule('stamina'),host)
    choice('Player stats',m.stats!==false?'Every character is good at something else':'Everyone is equal',[['On',true],['Off',false]],m.stats!==false,rule('stats'),host)
    choice('Controls',m.beginner?'Players run by themselves and hit with one button':'Everyone moves and aims by hand',[['Beginner',true],['Advanced',false]],m.beginner,rule('beginner'),host)
    choice('Play to','Win by two points',targets.map(n=>[String(n),n]),m.target,rule('target'),host)
    if(online)choice('Spectators',m.watch?'Anyone can watch, and sees your names':'Nobody else can watch',[['On',true],['Off',false]],m.watch,rule('watch'),host)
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
    const old=socket
    socket=null
    old?.close()
    net('')
    latest=null
    if(active)end()
    active=watching=false
    lobby.close()
  }
  async function enter(type,code=$('roomCode').value.trim().toUpperCase(),side=$('joinSide').value){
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
    const options={type,code,side,coop,listed:type==='host'&&$('listRoom').checked,watch:$('watchRoom').checked,
      skin:preferences.skins[0],racket:preferences.rackets[0],lefty:preferences.lefty,name:preferences.name,stamina:preferences.aids.stamina,stats:preferences.aids.stats,beginner:preferences.beginner,court:preferences.court}
    $('listRoom').checked=false
    $('listRoom').onchange()
    if(online){
      try{
        const {remoteRoom,watchRoom}=await import('/remote.js')
        if(ticket!==attempt)return
        const hear=m=>{if(ticket===attempt)handle(m)}
        const room=type==='watch'?await watchRoom(code,hear):await remoteRoom(options,hear)
        if(ticket!==attempt){room.close();return}
        remote=room
      }catch{
        if(ticket!==attempt)return
        leave()
        show('connect','Unable to load online play. Refresh and try again.')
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
      if(m.type==='listing'){listingOK=m.ok;if(lastLobby)visibility(lastLobby);return}
      if(m.type==='lobby'){
        place=m.court
        // Back from a finished match, with the same people in the room.
        const back=active
        if(back){active=false;latest=null;net('');end()}
        $('codeLabel').textContent=online?m.code.slice(0,8):m.code
        if(online)$('codeLabel').previousElementSibling.textContent='Court ID'
        $('roomStamina').textContent=(m.beginner?'Beginner':'Advanced')+' · Stamina '+(m.stamina===false?'off':'on')+' · First to '+m.target
        $('invite').value=(m.link||location.origin+'/?join='+m.code)+(m.coop&&!m.seats[2]?'&team=partner':'')
        $('readyUp').disabled=m.ready
        $('readyUp').textContent=m.ready?'Ready ✓':'Ready to play'
        $('inviteRow').hidden=type!=='host'
        if(!lastLobby||back)tab(wanted||'line')
        wanted=null
        lineup(m)
        even=m.stats===false
        showLook()
        matchSettings(m)
        lastLobby=m
        $('copyLink').textContent=copyText
        let note='Choose Ready when the teams look good.'
        if(m.coop&&!m.seats[2])note='Waiting for a teammate to join Team A.'
        else if(!m.canStart)note=m.me===0?'Invite an opponent or add a bot to Team B.':'Waiting for the host to fill Team B.'
        else if(m.ready)note='Waiting for the other players.'
        else if(m.count===1)note='Ready to practice. Invite a friend before starting to play together.'
        show('waiting',note)
      }
      if(m.type==='begin'){
        active=true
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
  $('joinRoom').onclick=()=>enter('join')
  $('roomCode').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();enter('join')}}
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
    try{await navigator.clipboard.writeText($('invite').value);$('copyLink').textContent='Copied'}
    catch{$('copyLink').textContent='Select & copy'}
  }
  if(invited){
    $('roomCode').value=invited.slice(0,online?32:8)
    if(params.get('team')==='partner')$('joinSide').value='partner'
    show('connect','Choose your side or take any open seat.')
  }
  return {
    get active(){return active},
    get watching(){return active&&watching},
    // Back to the list, to pick another match.
    browse(){leave();show('connect',welcome)},
    get court(){return place},
    open(){show('connect',invited?'Choose how to join this court.':welcome)},
    leave,
    tick(){remote?.tick()},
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
