// The emote locker: your wheel, and every emote you can put on it. The same
// panel sits in "Your player" and in the online room.
import {kitReady,photos} from './kits.js'
import {preferences} from './controls.js'
import {emotes,collections,equip} from './emotes.js'
import {wheelFace,still} from './wheel.js'

export function locker(box,{changed,preview}){
  let slot=0,drawn=''
  const top=document.createElement('div'),wheel=document.createElement('div'),shelf=document.createElement('div'),note=document.createElement('p'),cards={}
  top.className='lockerWheel'
  wheel.className='emoteWheel'
  wheel.setAttribute('role','group')
  wheel.setAttribute('aria-label','Your emote wheel')
  note.className='lockerNote'
  note.innerHTML='In a match, <span class="keysOnly">hold <kbd>V</kbd></span><span class="touchOnly">press Emotes</span> between points.'
  top.append(wheel,note)
  const face=wheelFace(wheel)
  const choose=i=>{slot=i;mark();preview(preferences.emotes[i])}
  face.buttons.forEach((b,i)=>b.onclick=()=>choose(i))
  face.slices.forEach((s,i)=>s.onclick=()=>choose(i))
  box.append(top,shelf)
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
      b.innerHTML='<span></span>'
      b.firstChild.textContent=emotes[id].name
      b.prepend(canvas)
      b.onclick=()=>{
        preferences.emotes=equip(preferences.emotes,slot,id)
        mark();changed();preview(id)
      }
      cards[id]={b,canvas}
      grid.append(b)
    }
    shelf.append(title,grid)
  }
  function mark(){
    face.update(preferences.emotes)
    face.mark(slot)
    face.say(emotes[preferences.emotes[slot]].name,'Pick what goes here')
    face.buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===slot))
    for(const [id,{b}] of Object.entries(cards)){
      const at=preferences.emotes.indexOf(id)
      b.setAttribute('aria-pressed',at===slot)
      b.classList.toggle('worn',at>=0)
    }
  }
  // Called when the locker comes into view. Stills follow your player.
  function show(){
    mark()
    const look=preferences.skins[0]+'/'+preferences.rackets[0]+photos.on
    if(look!==drawn){
      drawn=look
      kitReady.then(()=>{for(const [id,{canvas}] of Object.entries(cards))still(canvas,id)})
    }
  }
  return {show}
}
