import {preferences} from './controls.js'

const $=id=>document.getElementById(id)
export const lobby=$('lobby')
const local=['127.0.0.1','localhost'].includes(location.hostname)
const online=document.documentElement.hasAttribute('data-static')
const invited=new URLSearchParams(online?location.hash.slice(1):location.search).get('join')
let socket,active=false,skin
export function friends({begin,frame,end}){
  let remote,attempt=0
  const welcome=online?'Create an invite and keep this tab open. Share the link only with your friend.':'Two players on the same Wi-Fi. First to 21.'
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
        $('inviteRow').hidden=online?type!=='host':!local
        $('copyLink').textContent='Copy link'
        show('waiting',m.count===1?(online?'Share your link privately. Keep this tab open.':m.link?'Waiting for a friend on your Wi-Fi.':'Only local tabs can join on this network.'):m.ready?'Waiting for your friend to get ready.':m.other?'Your friend is ready.':'Two players connected.')
      }
      if(m.type==='begin'){
        active=true
        skin=m.skin
        lobby.close()
        begin()
      }
      if(m.type==='rematch')$('hint').textContent='Waiting for your friend to accept the rematch'
      if(m.type==='frame'){
        const s=m.state
        s.path=s.trail.map(([x,y,z])=>({x,y,z}))
        s.tick=s.path.length-1
        s.friendSkin=skin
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
    show('connect','Your invite is ready. Join to take the second spot.')
  }
  return {
    get active(){return active},
    open(){show('connect',welcome)},
    leave,
    press(key,down){send({type:'key',key,down})},
    rematch(){send({type:'ready'})}
  }
}
