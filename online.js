// Trusted friend matches. Only the host advances the simulation.
// The unlisted topic acts as a bearer invite. No service key or database writes.
import {RealtimeClient} from '@supabase/realtime-js'
import {project,publishable} from './public/online-config.js'
import {Duel} from './duel.js'

const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()
const valid=value=>typeof value==='string'&&/^[A-F0-9]{32}$/.test(value)
const skin=n=>[0,1,2].includes(n)?n:1

export function remoteRoom({type,code,skin:look,stamina,beginner},receive){
  const host=type==='host',self=id()
  if(host)code=id()
  if(!valid(code))throw Error('Invalid invite')
  const client=new RealtimeClient(project.replace('https:','wss:')+'/realtime/v1',{params:{apikey:publishable}})
  const channel=client.channel('feather:v1:'+code)
  let peer,duel,connected=false,closed=false,ready=false,otherReady=false,peerSkin=1
  let lastSeen=performance.now(),last=0,pending=0,lastFrame=0,timer,heartbeat
  const tell=(type,data={},to=peer)=>{
    if(!connected||closed)return
    channel.send({type:'broadcast',event:'court',payload:{from:self,to,type,...data}}).catch(()=>fail())
  }
  function close(){
    if(closed)return
    if(peer)tell('leave')
    closed=true
    clearInterval(timer)
    clearInterval(heartbeat)
    client.removeChannel(channel).finally(()=>client.disconnect())
  }
  function fail(message='Connection lost. Create a new invite.'){
    if(closed)return
    close()
    receive({type:'error',message})
  }
  function lobby(){
    receive({type:'lobby',code,link:location.origin+location.pathname+'#join='+code,
      stamina,beginner,ready,other:otherReady,count:peer?2:1})
  }
  function tick(){
    if(!duel||duel.over||closed)return
    const now=performance.now()
    pending+=Math.min(100,now-last)*.102
    last=now
    while(pending>=1){duel.step();pending--}
    // Keep the host rendering locally, send only the guest's view at 20 Hz.
    if(now-lastFrame>=48||duel.over){
      lastFrame=now
      const state=duel.state(1)
      tell('frame',{state})
    }
    receive({type:'frame',state:duel.state(0)})
  }
  function update(){
    if(!host)return
    if(ready&&otherReady){
      ready=otherReady=false
      duel=new Duel(stamina,beginner)
      last=performance.now()
      pending=lastFrame=0
      tell('begin',{skin:look})
      receive({type:'begin',skin:peerSkin})
      clearInterval(timer)
      timer=setInterval(tick,16)
      tick()
    }else{
      if(peer)tell('status',{stamina,beginner,ready,otherReady})
      if(!duel)lobby()
      else if(ready)receive({type:'rematch'})
    }
  }
  function send(m){
    if(closed)return
    if(m.type==='ready'&&(!duel||duel.over)){
      ready=true
      if(host)update()
      else tell('ready')
    }
    if(m.type==='key'){
      if(host)duel?.press(0,m.key,m.down)
      else tell('input',{key:m.key,down:m.down})
    }
  }
  channel.on('broadcast',{event:'court'},({payload:m})=>{
    if(closed||!valid(m?.from)||m.from===self||m.to&&m.to!==self)return
    if(host&&m.type==='join'){
      if(peer&&peer!==m.from){tell('full',{},m.from);return}
      if(!duel){
        peer=m.from
        peerSkin=skin(m.skin)
        lastSeen=performance.now()
        update()
      }
      return
    }
    if(!host&&!peer&&m.type==='full'){fail('This match already has two players.');return}
    if(!host&&!peer&&m.type==='status')peer=m.from
    if(m.from!==peer)return
    lastSeen=performance.now()
    if(m.type==='leave'){fail('Your friend left the room.');return}
    if(host){
      if(m.type==='ready'&&(!duel||duel.over)){otherReady=true;update()}
      if(m.type==='input'&&typeof m.down==='boolean')duel?.press(1,m.key,m.down)
    }else if(m.type==='status'){
      stamina=m.stamina
      beginner=m.beginner
      ready=m.otherReady
      otherReady=m.ready
      if(!duel)lobby()
      else if(ready)receive({type:'rematch'})
    }else if(m.type==='begin'){
      duel={over:false}
      receive({type:'begin',skin:skin(m.skin)})
    }else if(m.type==='frame'&&duel&&m.state?.player&&m.state?.bot&&Array.isArray(m.state.trail)){
      duel.over=m.state.phase==='over'
      receive({type:'frame',state:m.state})
    }
  }).subscribe(status=>{
    if(closed)return
    if(status!=='SUBSCRIBED'){fail('Could not connect to the court. Try opening a new invite.');return}
    connected=true
    lastSeen=performance.now()
    if(host)lobby()
    else tell('join',{skin:look})
    heartbeat=setInterval(()=>{
      if(!host&&!peer){
        if(performance.now()-lastSeen>12000)fail('No host found. Ask for a fresh invite.')
        else tell('join',{skin:look})
      }else if(peer){
        if(performance.now()-lastSeen>15000)fail('Your friend disconnected.')
        else tell('ping')
      }
    },2500)
  })
  return {send,close}
}
