// The emote locker: three buttons, and every emote you can put on them.
// The same panel sits in "Your player" and in the online room.
import {player} from './player.js'
import {athlete} from './opponent.js'
import {kitReady} from './kits.js'
import {preferences} from './controls.js'
import {emotes,emoteKeys,collections,equip} from './emotes.js'

// A still of your own player in the middle of the emote.
function still(canvas,id){
  const c=canvas.getContext('2d'),{width:w,height:h}=canvas,body=athlete(0,0)
  body.cheer={kind:id,t:emotes[id].still}
  body.jump=emotes[id].air||0
  c.clearRect(0,0,w,h)
  const s=h/(emotes[id].tall||2.05)
  player(c,(x,y,z)=>[w/2+x*s,h*.93-y*s+z*s*.03],body,1,true,preferences.skins[0],false,preferences.rackets[0])
}
export function locker(box,{changed,preview}){
  let slot=0,drawn=''
  const note=document.createElement('p'),slots=document.createElement('div'),cards={}
  note.className='lockerNote'
  note.innerHTML='Use them between points. <span class="keysOnly">Pick a key, then an emote.</span><span class="touchOnly">Pick a button, then an emote.</span>'
  slots.className='slots'
  slots.setAttribute('role','group')
  slots.setAttribute('aria-label','Your emotes')
  emoteKeys.forEach((key,i)=>{
    const b=document.createElement('button')
    b.innerHTML='<kbd>'+key.toUpperCase()+'</kbd><b></b>'
    b.onclick=()=>{slot=i;mark();preview(preferences.emotes[i])}
    slots.append(b)
  })
  box.append(note,slots)
  for(const [name,ids] of collections){
    const title=document.createElement('h4'),grid=document.createElement('div')
    title.textContent=name
    grid.className='emoteGrid'
    grid.setAttribute('role','group')
    grid.setAttribute('aria-label',name)
    for(const id of ids){
      const b=document.createElement('button'),canvas=document.createElement('canvas')
      b.value=id
      canvas.width=200;canvas.height=190
      canvas.setAttribute('aria-hidden','true')
      b.innerHTML='<span></span><kbd hidden></kbd>'
      b.firstChild.textContent=emotes[id].name
      b.prepend(canvas)
      b.onclick=()=>{
        preferences.emotes=equip(preferences.emotes,slot,id)
        mark();changed();preview(id)
      }
      cards[id]={b,canvas}
      grid.append(b)
    }
    box.append(title,grid)
  }
  function mark(){
    Array.from(slots.children).forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===slot)
      b.lastChild.textContent=emotes[preferences.emotes[i]].name
    })
    for(const [id,{b}] of Object.entries(cards)){
      const at=preferences.emotes.indexOf(id),tag=b.querySelector('kbd')
      b.setAttribute('aria-pressed',at===slot)
      b.classList.toggle('worn',at>=0)
      tag.hidden=at<0
      if(at>=0)tag.textContent=emoteKeys[at].toUpperCase()
    }
  }
  // Called when the locker comes into view. Stills follow your player.
  function show(){
    mark()
    const look=preferences.skins[0]+'/'+preferences.rackets[0]
    if(look!==drawn){
      drawn=look
      kitReady.then(()=>{for(const [id,{canvas}] of Object.entries(cards))still(canvas,id)})
    }
  }
  return {show}
}
