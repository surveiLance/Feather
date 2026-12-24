import {preferences} from './controls.js'

const $=id=>document.getElementById(id)
export const lobby=$('lobby')
const local=['127.0.0.1','localhost'].includes(location.hostname)
const online=document.documentElement.hasAttribute('data-static')
const invited=new URLSearchParams(online?location.hash.slice(1):location.search).get('join')
let socket,active=false,skin
export function friends({begin,frame,end}){
  let remote,attempt=0
  const welcome=online?'Create an invite and keep this tab open. Share the link only with your friend.':'Up to four players on the same Wi-Fi. Add bots after creating a room.'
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
  }
  function send(data){
    if(remote){remote.send(data);return}
    if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))
  }
  function lineup(m){
    if(!m.seats)return
    const host=m.me===0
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
    $('teamNote').textContent=host?'Fill open seats with friends or bots. Changes reset readiness.':'The host sets teams and bot levels. The cyan marker follows you.'
    $('readyUp').disabled=m.ready||!m.canStart
  }
  function leave(){
    attempt++
    remote?.close()
    remote=null
    const old=socket
    socket=null
    old?.close()
    if(active)end()
    active=false
    lobby.close()
  }
  async function enter(type){
    const code=$('roomCode').value.trim().toUpperCase()
    if(type==='join'&&!(online?/^[A-F0-9]{32}$/:/^[A-Z0-9]{8}$/).test(code)){
      $('roomStatus').textContent=online?'Open a valid invite link.':'Enter the eight-character room code.'
      return
    }
    const old=socket
    socket=null
    old?.close()
    show('','Connecting…')
    const ticket=++attempt
    if(online){
      try{
        const {remoteRoom}=await import('/remote.js')
        if(ticket!==attempt)return
        remote=remoteRoom({type,code,skin:preferences.skins[0],stamina:preferences.aids.stamina,beginner:preferences.beginner},m=>{
          if(ticket===attempt)handle(m)
        })
      }catch{leave();show('connect','Unable to load online play. Refresh and try again.')}
      return
    }
    const ws=socket=new WebSocket('ws://'+location.host+'/play')
    ws.onopen=()=>{if(ws===socket)send({type,code,skin:preferences.skins[0],stamina:preferences.aids.stamina,beginner:preferences.beginner})}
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
      if(m.type==='lobby'){
        $('codeLabel').textContent=online?m.code.slice(0,8):m.code
        if(online)$('codeLabel').previousElementSibling.textContent='COURT ID'
        $('roomStamina').textContent=(m.beginner?'Beginner':'Advanced')+' · Stamina '+(m.stamina===false?'off':'on')
        $('invite').value=m.link||location.origin+'/?join='+m.code
        $('readyUp').disabled=m.ready
        $('readyUp').textContent=m.ready?'Ready ✓':'Ready to play'
        $('inviteRow').hidden=type!=='host'
        lineup(m)
        $('copyLink').textContent='Copy link'
        show('waiting',!m.canStart?'Invite a friend or add a bot to Team B.':m.ready?'Waiting for the other players.':m.count===1?'Ready to practice. Invite a friend before starting to play together.':'Choose Ready when the teams look good.')
      }
      if(m.type==='begin'){
        active=true
        skin=m.skin
        lobby.close()
        begin()
      }
      if(m.type==='rematch')$('hint').textContent='Waiting for the other players'
      if(m.type==='frame'){
        const s=m.state
        s.path=s.trail.map(([x,y,z])=>({x,y,z}))
        s.tick=s.path.length-1
        s.guest=online&&type==='join'
        s.friendSkin??=skin
        s.match=s.rally=s.online=true
        frame(s)
      }
    }
  }
  $('hostRoom').hidden=online?!!invited:!local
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
    show('connect','Your invite is ready. Join an open seat.')
  }
  return {
    get active(){return active},
    open(){show('connect',welcome)},
    leave,
    press(key,down){send({type:'key',key,down})},
    rematch(){send({type:'ready'})}
  }
}
