// Choosing where to play. The match setup and the online room share one picker.
import {venues,venueIds} from './venues.js'
import {drawPlace} from './arena.js'
const made={}
function picture(id){
  if(made[id])return made[id]
  const el=document.createElement('canvas')
  el.width=600;el.height=340
  drawPlace(el,id)
  return made[id]=el
}
export function courtCards(box,value,choose,open=true,brief=false){
  box.classList.add('courts')
  box.replaceChildren(...venues.filter(v=>venueIds.includes(v.id)).map(({id,name,short})=>{
    const b=document.createElement('button'),canvas=document.createElement('canvas'),text=document.createElement('span')
    b.value=id
    b.disabled=!open&&id!==value
    b.setAttribute('aria-pressed',id===value)
    canvas.width=600;canvas.height=340
    canvas.setAttribute('aria-hidden','true')
    canvas.getContext('2d').drawImage(picture(id),0,0)
    text.textContent=brief?short:name
    b.setAttribute('aria-label',name)
    b.append(canvas,text)
    b.onclick=()=>{if(open&&b.ariaPressed!=='true')choose(id)}
    return b
  }))
}
