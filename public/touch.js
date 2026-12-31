import {preferences} from './controls.js'

const portrait=matchMedia('(orientation:portrait)')
export const rotated=()=>document.body.classList.contains('sideways')&&portrait.matches
let preferWide=true
export function courtLayout(wide=preferWide){
  preferWide=wide
  const sideways=touchEnabled()&&portrait.matches&&wide
  document.body.classList.toggle('sideways',sideways)
  $('full').setAttribute('aria-label',sideways?'Switch to portrait':'Fullscreen')
}
const $=id=>document.getElementById(id)
export const touchEnabled=()=>preferences.touch.mode==='on'||
  (preferences.touch.mode==='auto'&&(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches))

export function applyTouch(){
  const {size,inset,lift,opacity}=preferences.touch
  const body=document.body
  body.classList.toggle('touch',touchEnabled())
  courtLayout()
  for(const [name,value] of Object.entries({size:size/100,inset:inset+'px',lift:lift+'px',opacity:opacity/100})){
    body.style.setProperty('--pad-'+name,value)
  }
}

export function touchControls({press,release,canJump=()=>true,canTurn=()=>false,blocked}){
  const pad=$('stick'),thumb=$('thumb')
  // `finger` is the thumb on the left side of the screen. It stays known while
  // it is down, so the stick picks up again after a point or a pause.
  let finger=null,active=false,origin
  const held=new Set()
  function directions(x,z){
    for(const [key,active] of [['a',x<0],['d',x>0],['w',z<0],['s',z>0]]){
      if(active===held.has(key))continue
      if(active){held.add(key);press(key)}
      else{held.delete(key);release(key)}
    }
  }
  function reset(){
    active=false
    directions(0,0)
    thumb.style.transform=pad.style.translate=''
    pad.classList.remove('active')
  }
  function forget(){finger=null;reset()}
  // Screen distances in the direction the court is drawn.
  const turn=(dx,dy)=>rotated()?[dy,-dx]:[dx,dy]
  function onLeft(e){
    // Beginners aim with buttons and never steer.
    if(document.body.classList.contains('simple'))return false
    if(pad.contains(e.target))return true
    if(e.target.closest?.('button,a,input,select,label,dialog,#lesson,#results,#shots,#cheers,#wheel,#drillPanel'))return false
    const [x,y,w,h]=rotated()?[e.clientY,innerWidth-e.clientX,innerHeight,innerWidth]:[e.clientX,e.clientY,innerWidth,innerHeight]
    return x<w*.46&&y>h*(w>h?.24:.5)
  }
  // Touching the ring steers at once. Anywhere else, the ring comes to the thumb.
  function grab(){
    pad.style.translate=''
    const box=pad.getBoundingClientRect()
    const center={x:box.left+box.width/2,y:box.top+box.height/2}
    const dx=finger.x-center.x,dy=finger.y-center.y
    origin={...center,r:box.width*.32}
    if(Math.hypot(dx,dy)>box.width*.52){
      origin.x=finger.x;origin.y=finger.y
      const [x,y]=turn(dx,dy)
      pad.style.translate=x+'px '+y+'px'
    }
    active=true
    pad.classList.add('active')
  }
  function steer(e){
    if(e.pointerId!==finger?.id)return
    if(!active){
      if(blocked())return
      grab()
    }
    const [x,y]=turn(e.clientX-origin.x,e.clientY-origin.y)
    const length=Math.hypot(x,y),radius=origin.r
    if(length<radius*.26){
      thumb.style.transform=''
      directions(0,0)
      return
    }
    const scale=Math.min(1,radius/length)
    thumb.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
    // Eight directions, with a dead zone and broad straight-ahead sectors.
    const threshold=Math.max(radius*.2,length*.41)
    directions(Math.abs(x)>threshold?x:0,Math.abs(y)>threshold?y:0)
  }
  window.addEventListener('pointerdown',e=>{
    if(!touchEnabled()||!onLeft(e))return
    // The newest thumb wins, in case the last one was never reported lifted.
    reset()
    finger={id:e.pointerId,x:e.clientX,y:e.clientY,target:e.target}
    steer(e)
  },true)
  const finish=e=>{if(finger?.id===e.pointerId)forget()}
  window.addEventListener('pointermove',steer,true)
  window.addEventListener('pointerup',finish,true)
  window.addEventListener('pointercancel',finish,true)
  // Safari can lose a pointer without saying so. The touch list settles it.
  const checkTouches=e=>{
    if(finger&&![...e.touches].some(t=>t.target===finger.target))forget()
  }
  for(const type of ['touchend','touchcancel'])document.addEventListener(type,checkTouches,true)
  window.addEventListener('pagehide',forget)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)forget()})
  function bindShot(button,key){
    button.dataset.shot=key
    let id=null,startY,jumped,turned
    button.onpointerdown=e=>{
      if(blocked()||id!==null)return
      id=e.pointerId
      startY=rotated()?-e.clientX:e.clientY
      jumped=turned=false
      button.setPointerCapture(id)
      press(key)
    }
    button.onpointermove=e=>{
      if(e.pointerId!==id||jumped||turned||!touchEnabled()||blocked())return
      const up=startY-(rotated()?-e.clientX:e.clientY),enough=Math.max(18,button.offsetHeight*.38)
      // Up jumps. Down plays it as a backhand for as long as it is held.
      if(up<=-enough&&canTurn(key)){
        turned=true
        button.classList.add('turn')
        press('shift')
      }else if(up>=enough&&canJump(key)){
        jumped=true
        button.classList.add('jump')
        press(' ')
        release(' ')
      }
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
      if(e.pointerId!==id)return
      id=null
      button.classList.remove('jump','turn')
      release(key)
      if(turned)release('shift')
      turned=false
    }
  }
  // Shift for a thumb. A tap keeps it on for your next shot, and another tap takes
  // it back. Held down, it is on for exactly as long as you hold it.
  let latch=null
  function unturn(){
    if(!latch)return
    latch.button.setAttribute('aria-pressed','false')
    latch=null
    release('shift')
  }
  function bindTurn(button){
    let id=null,since=0
    button.onpointerdown=e=>{
      if(blocked()||id!==null)return
      if(latch){unturn();return}
      id=e.pointerId
      since=e.timeStamp
      button.setPointerCapture(id)
      latch={button,met:false}
      button.setAttribute('aria-pressed','true')
      press('shift')
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
      if(e.pointerId!==id)return
      id=null
      if(e.timeStamp-since>350)unturn()
    }
  }
  // Once the shuttle has been hit, or has landed, the next one starts afresh.
  function follow(phase){
    if(!latch)return
    if(phase==='incoming')latch.met=true
    else if(latch.met||phase!=='outgoing')unturn()
  }
  for(const el of [pad,$('shots')])el.oncontextmenu=e=>e.preventDefault()
  window.addEventListener('blur',forget)
  portrait.addEventListener('change',forget)
  // Safari can treat two independent game pointers as a page pinch.
  // Leave native scrolling and tapping alone inside dialogs.
  function guardGesture(e){
    if(!touchEnabled()||e.target.closest?.('dialog')||!e.cancelable)return
    if(e.type.startsWith('gesture')||e.touches.length>1)e.preventDefault()
  }
  for(const event of ['gesturestart','gesturechange','touchstart','touchmove']){
    document.addEventListener(event,guardGesture,{passive:false,capture:true})
  }
  // These buttons use pointer events exclusively, including swipe-to-jump.
  for(const el of [pad,$('shots')]){
    el.addEventListener('touchend',e=>{if(touchEnabled()&&e.cancelable)e.preventDefault()},{passive:false})
  }
  return {bindShot,bindTurn,follow,reset(){reset();unturn()}}
}

// High enough, far enough back and on the side the backhand is for.
export const onBackhand=game=>!!game.reversible&&!game.beginner&&(game.spot.x-game.player.x)*(game.player.lefty?-1:1)<-.1
export function touchHint(game,hint){
  const {phase,shot,aim}=game
  if(phase==='over')return 'Tap Rematch to play again'
  if(phase==='ready'&&!game.online)return game.match?'First to '+(game.target||21)+' · Win by two':'Left thumb moves · Right thumb hits'
  if(phase==='serve')return game.serviceKey?'Let go on the bright green':'Stick aims · Hold Short or High'
  if(phase==='incoming'&&!game.fault){
    if(shot!==null)return (game.locked?'Locked':'Aim')+' · '+['Left','Straight','Right'][aim.x+1]+' · '+['Short','Normal','Deep'][aim.z+1]
    if(game.putaway||game.loose&&!game.netOnly&&!game.player.receiving)return 'Easy one · Smash it or drive it past them'
    if(game.sits)return 'Short clear · Get under it and smash · Swipe up to jump'
    if(game.floats)return 'It floats · Tap Drive'
    if(game.netOnly)return game.pushable?'Meet it early · Net, Push or Clear':'Tap Net or Clear to chase'
    if(game.player.receiving&&game.smashIncoming)return 'Tap Block or Lift as the smash approaches'
    if(game.player.primed||onBackhand(game)&&$('backhand').ariaPressed==='true')return 'Backhand on · Now tap a shot'
    if(onBackhand(game))return 'Tap Backhand, then a shot'
    return 'Hold a shot to aim · Drag up to jump'
  }
  if(phase==='outgoing'&&!game.fault)return 'Recover toward center'
  return hint
}
