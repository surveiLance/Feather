import {preferences} from './controls.js'

const portrait=matchMedia('(orientation:portrait)')
const rotated=()=>document.body.classList.contains('sideways')&&portrait.matches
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
  $('welcomeNote').textContent=touchEnabled()?'Landscape court':'Keyboard'
}

export function touchControls({press,release,blocked}){
  const pad=$('stick'),thumb=$('thumb')
  let owner=null,origin
  const held=new Set()
  function directions(x,z){
    for(const [key,active] of [['a',x<0],['d',x>0],['w',z<0],['s',z>0]]){
      if(active===held.has(key))continue
      if(active){held.add(key);press(key)}
      else{held.delete(key);release(key)}
    }
  }
  function reset(){
    owner=null
    directions(0,0)
    thumb.style.transform=''
    pad.classList.remove('active')
  }
  function steer(e){
    if(e.pointerId!==owner)return
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y
    const [x,y]=rotated()?[dy,-dx]:[dx,dy]
    const length=Math.hypot(x,y),radius=origin.r
    const scale=Math.min(1,radius/Math.max(1,length))
    thumb.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
    // Eight directions, with a dead zone and broad straight-ahead sectors.
    const threshold=Math.max(radius*.23,length*.41)
    directions(Math.abs(x)>threshold?x:0,Math.abs(y)>threshold?y:0)
  }
  pad.onpointerdown=e=>{
    if(owner!==null||blocked())return
    const box=pad.getBoundingClientRect()
    origin={x:box.left+box.width/2,y:box.top+box.height/2,r:box.width*.32}
    owner=e.pointerId
    pad.setPointerCapture(owner)
    pad.classList.add('active')
    steer(e)
  }
  pad.onpointermove=steer
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
    if(owner===e.pointerId)reset()
  }
  function bindShot(button,key){
    button.dataset.shot=key
    let id=null,startY,jumped
    button.onpointerdown=e=>{
      if(blocked()||id!==null)return
      id=e.pointerId
      startY=rotated()?-e.clientX:e.clientY
      jumped=false
      button.setPointerCapture(id)
      press(key)
    }
    button.onpointermove=e=>{
      if(e.pointerId!==id||key!=='l'||jumped||!touchEnabled()||blocked())return
      if(startY-(rotated()?-e.clientX:e.clientY)>=Math.max(18,button.offsetHeight*.38)){
        jumped=true
        button.classList.add('jump')
        press(' ')
        release(' ')
      }
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
      if(e.pointerId!==id)return
      id=null
      button.classList.remove('jump')
      release(key)
    }
  }
  for(const el of [pad,$('shots')])el.oncontextmenu=e=>e.preventDefault()
  window.addEventListener('blur',reset)
  portrait.addEventListener('change',reset)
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
  return {bindShot,reset}
}

export function touchHint(game,hint){
  const {phase,shot,aim}=game
  if(phase==='over')return 'Tap Rematch to play again'
  if(phase==='ready'&&!game.online)return game.match?'First to 21 · Win by two':'Left thumb moves · Right thumb hits'
  if(phase==='serve')return 'Hold Short or High · Release in green'
  if(phase==='incoming'&&!game.fault){
    if(shot!==null)return (game.locked?'Locked':'Aim')+' · '+['Left','Straight','Right'][aim.x+1]+' · '+['Short','Normal','Deep'][aim.z+1]
    if(game.netOnly)return 'Move up · Net or Clear'
    return 'Hold a shot to aim · Swipe Smash up to jump'
  }
  if(phase==='outgoing'&&!game.fault)return 'Recover toward center'
  return hint
}
