import {randomInt} from 'node:crypto'
import {WebSocketServer,WebSocket} from 'ws'
import {MatchRoom} from './match-room.js'
const rooms=new Map(),browsers=new Set()
function directory(ws){
  send(ws,{type:'rooms',rooms:[...rooms.values()].map(r=>r.court.listing(r.code)).filter(Boolean)})
}
function refresh(){for(const ws of browsers)directory(ws)}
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
      room.players.forEach((p,i)=>send(p.ws,{...room.court.status(i),code:room.code,
        link:lan?'http://'+lan+':'+port+'/?join='+room.code:null}))
      if(room.court.listed)refresh()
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
      if(browsers.has(ws))return
      if(!room){
        if(m.type==='browse'){
          clearTimeout(timeout)
          browsers.add(ws)
          directory(ws)
          return
        }
        let target
        if(m.type==='host'&&local){
          if(rooms.size>=12)return error('Room limit reached.')
          let code=randomCode()
          while(rooms.has(code))code=randomCode()
          target={code,court:new MatchRoom(m),players:new Array(4),created:Date.now()}
          rooms.set(code,target)
        }else if(m.type==='join'){
          target=rooms.get(m.code)
          if(!target)return error('Room not found. Check the invite code.')
          if(!target.court.add(target.players.findIndex(p=>!p),m.skin,m.side,m.racket,m.name,m.lefty))return error('Seat unavailable or match started.')
        }else return error('Create the room on the host computer.')
        room=target
        index=room.players.findIndex(p=>!p)
        room.players[index]={ws}
        clearTimeout(timeout)
        status()
        return
      }
      const court=room.court
      if(court.setup(index,m))status()
      if(m.type==='lobby'&&court.regroup()){room.created=Date.now();status()}
      if(m.type==='ready'&&(!court.match||court.match.over)){
        if(court.ready(index)){
          if(court.listed)refresh()
          room.players.forEach((p,j)=>send(p.ws,court.begin(j)))
        }
        else if(court.match?.over)room.players.forEach((p,j)=>send(p.ws,court.waiting(j)))
        else status()
      }
      if(m.type==='cheer')court.cheer(index,m.kind)
      if(m.type==='next')court.next(index)
      if(m.type==='replay')court.vote(index,m.say)
      if(m.type==='finish')court.choose(index,m.kind)
      if(m.type==='key')court.press(index,m.key,m.down,m.charge)
    })
    ws.on('close',()=>{
      clearTimeout(timeout)
      browsers.delete(ws)
      if(!room||!rooms.has(room.code))return
      // The room outlives a finished match, unless the host is the one leaving.
      if(index)room.court.regroup()
      if(room.court.remove(index)){
        delete room.players[index]
        status()
        return
      }
      rooms.delete(room.code)
      if(room.court.listed)refresh()
      for(const p of room.players)if(p&&p.ws!==ws){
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
    if(!room.court.match&&Date.now()-room.created>900000)room.players[0].ws.close()
    if(room.court.step(now))room.players.forEach(({ws},i)=>{
      const frame=room.court.frame(i)
      if(ws.bufferedAmount<64000||room.court.match.over)send(ws,frame)
    })
  }
},16).unref()
