// Which characters the bots play. -1 means a surprise, drawn for every game.
import {kits,kitReady} from './kits.js'
import {preferences} from './controls.js'
import {drawPortrait} from './setup.js'
import {rackets,drawRacket} from './rackets.js'
const $=id=>document.getElementById(id)
const slots=[['Opponent',0],['Partner',1],['Opponent 2',2]]
const order={match:[0],doubles:[1,0,2]}
const first=i=>kits[i].name.split(' · ')[0]

// Turns the choices into real characters. Surprises avoid everyone already on
// court, so four different people play unless you asked for a repeat.
export function castGame(cast,you,mode,random=Math.random){
  const need=order[mode]||[0],out=[...cast]
  const used=new Set([you,...need.map(i=>cast[i]).filter(i=>i>=0)])
  for(const i of need)if(out[i]<0){
    const free=kits.map((_,k)=>k).filter(k=>!used.has(k))
    out[i]=free[Math.floor(random()*free.length)]
    used.add(out[i])
  }
  return out
}
export function castPicker(changed){
  const row=$('castPick'),box=$('castBox'),list=$('castList')
  let slot=0
  // Slot 0 shares its racket with the opponent in Court setup.
  const gear=i=>i?preferences.gear[i-1]:preferences.rackets[1]
  const save=()=>{try{localStorage.setItem('feather.prefs',JSON.stringify(preferences))}catch{}}
  function mark(){
    for(const card of list.children)card.setAttribute('aria-pressed',Number(card.value)===preferences.cast[slot])
    for(const card of $('castGear').children){
      card.setAttribute('aria-pressed',Number(card.value)===gear(slot))
      if(card.value<0)card.hidden=!slot
    }
  }
  function face(canvas,i,racket=-1){
    canvas.width=canvas.height=132
    canvas.setAttribute('aria-hidden','true')
    if(i>=0){kitReady.then(()=>drawPortrait(canvas,i,racket));return}
    const c=canvas.getContext('2d')
    c.fillStyle='#ccfa54';c.font='92px Sport';c.textAlign='center';c.textBaseline='middle';c.fillText('?',66,72)
  }
  for(const i of [-1,...kits.keys()]){
    const b=document.createElement('button'),canvas=document.createElement('canvas')
    b.value=i
    face(canvas,i)
    b.append(canvas,i<0?'Surprise':first(i))
    b.onclick=()=>{
      preferences.cast[slot]=i
      if(!slot&&i>=0){
        preferences.skins[1]=i
        preferences.rackets[1]=kits[i].racket??preferences.rackets[1]
      }
      if(slot&&i>=0&&kits[i].racket!==undefined)preferences.gear[slot-1]=kits[i].racket
      save();mark();changed()
    }
    list.append(b)
  }
  for(const i of [-1,...rackets.keys()]){
    const b=document.createElement('button'),canvas=document.createElement('canvas')
    b.value=i
    canvas.width=210;canvas.height=85
    canvas.setAttribute('aria-hidden','true')
    const c=canvas.getContext('2d')
    if(i>=0)drawRacket(c,[41,56],[153,34],240,i)
    else{c.fillStyle='#ccfa54';c.font='64px Sport';c.textAlign='center';c.textBaseline='middle';c.fillText('?',105,46)}
    b.append(canvas,i<0?'Any':rackets[i].name.split(' · ')[0])
    b.onclick=()=>{
      if(slot)preferences.gear[slot-1]=i
      else preferences.rackets[1]=i
      save();mark();changed()
    }
    $('castGear').append(b)
  }
  $('castClose').onclick=()=>box.close()
  return mode=>{
    row.hidden=!order[mode]
    row.replaceChildren(...(order[mode]||[]).map(i=>{
      const b=document.createElement('button'),canvas=document.createElement('canvas'),text=document.createElement('span')
      const role=mode==='doubles'&&!i?'Opponent 1':slots[i][0],pick=preferences.cast[i]
      face(canvas,pick,gear(i))
      text.innerHTML='<small></small><b></b>'
      text.firstChild.textContent=role
      text.lastChild.textContent=pick<0?'Surprise':first(pick)
      b.dataset.slot=i
      b.setAttribute('aria-label',role+': '+text.lastChild.textContent+'. Change')
      b.append(canvas,text)
      b.onclick=()=>{
        slot=i
        $('castTitle').textContent='Choose '+(i===1?'your partner':role.toLowerCase())
        mark()
        box.showModal()
      }
      return b
    }))
  }
}
