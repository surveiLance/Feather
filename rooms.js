import {randomInt} from 'node:crypto'
import {WebSocketServer,WebSocket} from 'ws'
import {Duel} from './duel.js'
const rooms=new Map()
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const randomCode=()=>Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join('')
const send=(ws,data)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data))}
export const roomExists=code=>rooms.has(code)
export function connect(server,lan,port,local){
  const sockets=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false})
  server.on('upgrade',(req,socket,head)=>{
    const names=local?['localhost','127.0.0.1']:[lan]
    if(!names.some(n=>req.headers.host===n+':'+port)||req.url!=='/play'||req.headers.origin!=='http://'+req.headers.host||sockets.clients.size>=48){
      socket.destroy();return
    }
    sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws,req))
  })
  sockets.on('connection',(ws,req)=>{
    let room,index,rate=0,second=0
    const timeout=setTimeout(()=>{if(!room)ws.close()},15000)
    function status(){
      room.players.forEach((p,i)=>send(p.ws,{type:'lobby',code:room.code,stamina:room.stamina,beginner:room.beginner,
        link:lan?'http://'+lan+':'+port+'/?join='+room.code:null,
        count:room.players.length,ready:p.ready,other:!!room.players[1-i]?.ready}))
    }
    ws.live=true
    ws.on('pong',()=>{ws.live=true})
    ws.on('error',()=>ws.terminate())
    ws.on('message',data=>{
      const now=Math.floor(Date.now()/1000)
      if(second!==now){second=now;rate=0}
      if(++rate>120)return ws.close()
      let m
      try{m=JSON.parse(data)}catch{return ws.close()}
      if(!m||typeof m!=='object')return
      const error=message=>send(ws,{type:'error',message})
      if(!room){
        let target
        if(m.type==='host'&&local){
          if(rooms.size>=12)return error('Room limit reached.')
          let code=randomCode()
          while(rooms.has(code))code=randomCode()
          target={code,stamina:m.stamina!==false,beginner:m.beginner===true,players:[],created:Date.now()}
          rooms.set(code,target)
        }else if(m.type==='join'){
          target=rooms.get(m.code)
          if(!target)return error('Room not found. Check the invite code.')
          if(target.players.length>=2)return error('Both places are taken.')
        }else return error('Create the room on the host computer.')
        room=target
        index=room.players.length
        room.players.push({ws,ready:false,skin:[0,1,2].includes(m.skin)?m.skin:1})
        clearTimeout(timeout)
        status()
        return
      }
      const player=room.players[index]
      if(m.type==='ready'&&(!room.duel||room.duel.over)){
        player.ready=true
        if(room.players.length===2&&room.players.every(p=>p.ready)){
          room.duel=new Duel(room.stamina,room.beginner)
          room.last=performance.now()
          room.pending=0
          room.players.forEach((p,j)=>{
            p.ready=false
            send(p.ws,{type:'begin',skin:room.players[1-j].skin})
          })
        }else if(room.duel?.over)send(ws,{type:'rematch'})
        else status()
      }
      if(m.type==='key'&&room.duel)room.duel.press(index,m.key,m.down===true)
    })
    ws.on('close',()=>{
      clearTimeout(timeout)
      if(!room||!rooms.delete(room.code))return
      for(const p of room.players)if(p.ws!==ws){
        send(p.ws,{type:'left'});p.ws.close()
      }
    })
  })
  setInterval(()=>{
    for(const ws of sockets.clients){
      if(!ws.live){ws.terminate();continue}
      ws.live=false
      ws.ping()
    }
  },12000).unref()
}
setInterval(()=>{
  const now=performance.now()
  for(const room of rooms.values()){
    if(!room.duel&&Date.now()-room.created>900000)room.players[0].ws.close()
    const d=room.duel
    if(!d||d.over)continue
    room.pending+=Math.min(100,now-room.last)*.102
    room.last=now
    while(room.pending>=1){d.step();room.pending--}
    room.players.forEach(({ws},i)=>{
      const state=d.state(i)
      if(ws.bufferedAmount<64000||d.over)send(ws,{type:'frame',state})
    })
  }
},16).unref()
