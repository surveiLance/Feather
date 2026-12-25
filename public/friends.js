import {preferences} from './controls.js'

const $=id=>document.getElementById(id)
export const lobby=$('lobby')
const local=['127.0.0.1','localhost'].includes(location.hostname)
const online=document.documentElement.hasAttribute('data-static')
const params=new URLSearchParams(online?location.hash.slice(1):location.search)
const invited=params.get('join')
let socket,active=false,skin
export function friends({begin,frame,end,net}){
  let remote,latest,attempt=0,coop=false,stopBrowsing,listingOK=true
  const modes=[...$('roomMode').children]
  modes.forEach((b,i)=>b.onclick=()=>{
    coop=i===1
    modes.forEach(el=>el.setAttribute('aria-pressed',el===b))
    $('modeNote').textContent=coop?'Reserve your partner’s seat and face two bots. Adjust each bot in the lobby.':'Play head-to-head or build your own teams.'
  })
  $('listRoom').onchange=()=>{
    $('privacyNote').textContent=$('listRoom').checked?
      (online?'Anyone browsing Feather can join this room.':'Anyone browsing this server can join this room.'):'Invite only. Share the link with friends.'
  }
  function renderRooms(rows){
    const list=$('openRooms')
    list.replaceChildren()
    $('openCount').textContent=rows?.length?rows.length+' live':''
    if(!rows){list.textContent='Room list unavailable. You can still use an invite.';return}
    if(!rows.length){list.textContent='No open matches yet. Listed rooms will appear here automatically.';return}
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
    $('openRooms').textContent='Looking for matches…'
    const update=rows=>{if(ticket===attempt)renderRooms(rows)}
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
  const welcome=online?'Create a room or join an open match below.':'Up to four players on the same Wi-Fi. Add bots after creating a room.'
  if(online){
    $('roomCode').maxLength=32
    $('roomCode').placeholder='Invite code'
    $('roomCode').parentElement.hidden=!invited
    $('roomCode').hidden=true
  }
  function show(id,message=''){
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
    const yourSide=m.seats.findIndex(s=>s?.id===m.me)%2
    const teams=$('teams')
    teams.replaceChildren()
    const sizes=[]
    for(const team of [0,1]){
      const col=document.createElement('div')
      const title=document.createElement('strong')
      title.textContent='TEAM '+(team?'B':'A')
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
            for(const level of ['Easy','Normal','Hard'])select.add(new Option(level,level))
            select.value=seat.bot
            select.onchange=()=>send({type:'setup',slot,choice:select.value})
            box.append(select)
            action('×','remove')
            box.lastChild.setAttribute('aria-label','Remove bot')
          }
        }else{
          name.textContent=(seat.id===m.me?'You':seat.id===0?'Host':'Player '+(seat.id+1))+(seat.ready?' ✓':'')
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
    active=false
    lobby.close()
  }
  async function enter(type,code=$('roomCode').value.trim().toUpperCase(),side=$('joinSide').value){
    if(type==='join'&&!(online?/^[A-F0-9]{32}$/:/^[A-Z0-9]{8}$/).test(code)){
      $('roomStatus').textContent=online?'Open a valid invite link.':'Enter the eight-character room code.'
      return
    }
    const old=socket
    socket=null
    old?.close()
    show('','Connecting…')
    const ticket=++attempt
    stopBrowsing?.()
    stopBrowsing=null
    listingOK=true
    let lastLobby
    const options={type,code,side,coop,listed:type==='host'&&$('listRoom').checked,
      skin:preferences.skins[0],stamina:preferences.aids.stamina,beginner:preferences.beginner}
    $('listRoom').checked=false
    $('listRoom').onchange()
    if(online){
      try{
        const {remoteRoom}=await import('/remote.js')
        if(ticket!==attempt)return
        remote=remoteRoom(options,m=>{
          if(ticket===attempt)handle(m)
        })
      }catch{leave();show('connect','Unable to load online play. Refresh and try again.')}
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
        lastLobby=m
        $('codeLabel').textContent=online?m.code.slice(0,8):m.code
        if(online)$('codeLabel').previousElementSibling.textContent='COURT ID'
        $('roomStamina').textContent=(m.beginner?'Beginner':'Advanced')+' · Stamina '+(m.stamina===false?'off':'on')
        $('invite').value=(m.link||location.origin+'/?join='+m.code)+(m.coop&&!m.seats[2]?'&team=partner':'')
        $('readyUp').disabled=m.ready
        $('readyUp').textContent=m.ready?'Ready ✓':'Ready to play'
        $('inviteRow').hidden=type!=='host'
        lineup(m)
        $('copyLink').textContent='Copy link'
        let note='Choose Ready when the teams look good.'
        if(m.coop&&!m.seats[2])note='Waiting for a teammate to join Team A.'
        else if(!m.canStart)note=m.me===0?'Invite an opponent or add a bot to Team B.':'Waiting for the host to fill Team B.'
        else if(m.ready)note='Waiting for the other players.'
        else if(m.count===1)note='Ready to practice. Invite a friend before starting to play together.'
        show('waiting',note)
      }
      if(m.type==='begin'){
        active=true
        latest=null
        skin=m.skin
        lobby.close()
        begin()
      }
      if(m.type==='rematch')$('hint').textContent='Waiting for the other players'
      if(m.type==='frame'){
        const s=m.state
        s.path=s.trail.map(([x,y,z])=>({x,y,z}))
        s.tick=s.path.length-1
        s.friendSkin??=skin
        s.match=s.rally=s.online=true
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
  $('copyLink').onclick=async()=>{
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
    open(){show('connect',invited?'Choose how to join this court.':welcome)},
    leave,
    tick(){remote?.tick()},
    press(key,down){
      const charge=!down&&latest?.phase==='serve'&&latest.serviceKey===key?latest.charge:undefined
      send({type:'key',key,down,charge})
    },
    cheer(kind){send({type:'cheer',kind})},
    rematch(){send({type:'ready'})}
  }
}
