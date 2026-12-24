import {preferences} from './controls.js'

const $=id=>document.getElementById(id)
export const lobby=$('lobby')
const local=['127.0.0.1','localhost'].includes(location.hostname)
const invited=new URLSearchParams(location.search).get('join')
let socket,active=false,skin
export function friends({begin,frame,end}){
  if(document.documentElement.hasAttribute('data-static')){
    $('friends').hidden=true
    return {active:false}
  }
  function show(id,message=''){
    for(const group of ['connect','waiting'])$(group).hidden=group!==id
    $('roomStatus').textContent=message
    if(!lobby.open)lobby.showModal()
  }
  function send(data){
    if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))
  }
  function leave(){
    const old=socket
    socket=null
    old?.close()
    if(active)end()
    active=false
    lobby.close()
  }
  function enter(type){
    const code=$('roomCode').value.trim().toUpperCase()
    if(type==='join'&&!/^[A-Z0-9]{8}$/.test(code)){
      $('roomStatus').textContent='Enter the eight-character room code.'
      return
    }
    const old=socket
    socket=null
    old?.close()
    show('','Connecting…')
    const ws=socket=new WebSocket('ws://'+location.host+'/play')
    ws.onopen=()=>{if(ws===socket)send({type,code,skin:preferences.skins[0],stamina:preferences.aids.stamina})}
    function disconnect(message){
      if(ws!==socket)return
      leave()
      show('connect',message)
    }
    ws.onclose=()=>disconnect('Connection closed. Create or join a new room.')
    ws.onmessage=e=>{
      if(socket!==ws)return
      const m=JSON.parse(e.data)
      if(m.type==='error'){disconnect(m.message);return}
      if(m.type==='left'){disconnect('Your friend left the room.');return}
      if(m.type==='lobby'){
        $('codeLabel').textContent=m.code
        $('roomStamina').textContent='Stamina '+(m.stamina===false?'off':'on')
        $('invite').value=m.link||location.origin+'/?join='+m.code
        $('readyUp').disabled=m.ready
        $('readyUp').textContent=m.ready?'Ready ✓':'Ready to play'
        $('inviteRow').hidden=!local
        $('copyLink').textContent='Copy link'
        show('waiting',m.count===1?(m.link?'Waiting for a friend on your Wi-Fi.':'Only local tabs can join on this network.'):m.ready?'Waiting for your friend to get ready.':m.other?'Your friend is ready.':'Two players connected.')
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
  $('hostRoom').hidden=!local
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
    $('roomCode').value=invited.slice(0,8)
    show('connect','Your invite is ready. Join to take the second spot.')
  }
  return {
    get active(){return active},
    open(){show('connect','Two players on the same Wi-Fi. First to 21.')},
    leave,
    press(key,down){send({type:'key',key,down})},
    rematch(){send({type:'ready'})}
  }
}
