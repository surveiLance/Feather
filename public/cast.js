// Which characters the bots play. -1 means a surprise, drawn for every game.
import {kitAt,kitReady,photos} from './kits.js'
import {preferences} from './controls.js'
import {drawPortrait} from './setup.js'
import {rackets,drawRacket} from './rackets.js'
import {Figure} from './stage.js'
import {locker} from './locker.js'
import {statBars} from './statbars.js'
import {rating} from './stats.js'
import {bare,firstSkin,friendCount,roster,skinCount} from './modes.js'
import {unlocked} from './vault.js'
import {onPlayers,saved} from './own.js'
import {full,openMaker} from './maker.js'
const $=id=>document.getElementById(id)
const order={match:[0],doubles:[1,0,2]}
const first=i=>kitAt(bare(i)).name.split(' · ')[0]

// Turns the choices into real characters. Surprises avoid everyone already on
// court, so four different people play unless you asked for a repeat.
export function castGame(cast,you,mode,random=Math.random){
  const need=order[mode]||[0],out=[...cast]
  const used=new Set([you,...need.map(i=>cast[i]).filter(i=>i>=0)])
  for(const i of need)if(out[i]<0){
    const free=roster.filter(k=>!used.has(k))
    out[i]=free[Math.floor(random()*free.length)]
    used.add(out[i])
  }
  return out
}
// Other lists of faces, which have to be drawn again for photos or drawings.
const seen=new Set()
export const onFaces=tell=>{seen.add(tell)}
// One picker for everyone on court: you, your partner and the opponents.
export const me=3
export function castPicker(changed){
  const row=$('lineup'),box=$('castBox'),list=$('castList')
  let slot=me,mode
  const skin=i=>i===me?preferences.skins[0]:preferences.cast[i]
  const gear=i=>i===me?preferences.rackets[0]:i?preferences.gear[i-1]:preferences.rackets[1]
  const left=i=>i===me?preferences.lefty:preferences.lefties[i]
  const save=()=>{try{localStorage.setItem('feather.prefs',JSON.stringify(preferences))}catch{}}
  const show=new Figure($('castFigure')),bars=statBars($('castStats'))
  // Your own player has a second page: the emotes.
  const chest=locker($('castEmotes'),{changed(){save();changed()},preview:id=>show.play(id)})
  function page(name){
    for(const b of $('castTabs').children)b.setAttribute('aria-pressed',b.value===name)
    $('castLook').hidden=name!=='look'
    $('castEmotes').hidden=name!=='emotes'
    if(name==='emotes')chest.show()
    box.querySelector('.castPicks').scrollTop=0
  }
  for(const b of $('castTabs').children)b.onclick=()=>page(b.value)
  // Left-handers play in the mirror: racket, footwork and backhand side.
  for(const b of $('castHand').children)b.onclick=()=>{
    if(slot===me)preferences.lefty=b.value==='left'
    else preferences.lefties[slot]=b.value==='left'
    save();mark('pump');changed()
  }
  function mark(kind){
    for(const card of list.children){
      const on=card.value===String(skin(slot))
      card.setAttribute('aria-pressed',on)
      if(card.value==='-1')card.hidden=slot===me
      if(card.dataset.spare)card.hidden=!on
    }
    for(const card of $('castGear').children){
      card.setAttribute('aria-pressed',Number(card.value)===gear(slot))
      if(card.value<0)card.hidden=!slot||slot===me
    }
    const i=skin(slot),r=gear(slot)
    show.set(i,r,kind,left(slot))
    for(const b of $('castHand').children)b.setAttribute('aria-pressed',(b.value==='left')===left(slot))
    bars(preferences.aids.stats?i:-1)
    $('castEdit').hidden=typeof i!=='string'
    $('castMake').hidden=slot!==me
    $('castMake').disabled=full()
    $('castMake').lastChild.textContent=full()?'You have six. Delete one to make another':'Pick the face, hair, clothes and skills'
    $('castName').textContent=i<0?'Surprise':first(i)
    $('castRacket').textContent=i<0?'Someone new every match':r<0?'Any racket':rackets[r].name.split(' · ')[0]+' racket'
  }
  function pickSkin(i){
    if(slot===me){
      preferences.skins[0]=i
      // Whoever had this character before you becomes somebody else.
      preferences.cast=preferences.cast.map(k=>k===i?-1:k)
      preferences.rackets[0]=kitAt(i).racket??preferences.rackets[0]
      return
    }
    // The opponent everybody starts with was never asked for, so they make room.
    if(slot&&i===firstSkin+1&&preferences.cast[0]===i)preferences.cast[0]=-1
    preferences.cast[slot]=i
    if(i<0)return
    if(!slot){
      preferences.skins[1]=i
      preferences.rackets[1]=kitAt(i).racket??preferences.rackets[1]
    }else if(kitAt(i).racket!==undefined)preferences.gear[slot-1]=kitAt(i).racket
  }
  // Your own players come first. With the code, whoever is not in the list any
  // more only shows up for as long as somebody still plays as them.
  const spare=Array.from({length:skinCount-friendCount},(_,i)=>friendCount+i).filter(i=>!roster.includes(i))
  const fill=()=>{list.replaceChildren();for(const i of [-1,...saved(),...roster,...spare])card(i)}
  function card(i){
    const b=document.createElement('button'),canvas=document.createElement('canvas')
    b.value=i
    if(spare.includes(i))b.dataset.spare=1
    canvas.width=canvas.height=132
    canvas.setAttribute('aria-hidden','true')
    if(i!==-1)kitReady.then(()=>drawPortrait(canvas,i,-1))
    else question(canvas,92)
    b.append(canvas,i<0?'Surprise':first(i))
    if(i!==-1){
      const number=document.createElement('em')
      number.textContent=rating(i)
      b.append(number)
    }
    b.onclick=()=>{pickSkin(i);save();mark('roar');changed()}
    list.append(b)
  }
  // Somebody you made, or changed, or deleted.
  function made(next,old){
    if(!old)pickSkin(next)
    else{
      preferences.skins=preferences.skins.map(i=>i===old?next??roster[0]:i)
      preferences.cast=preferences.cast.map(i=>i===old?next??-1:i===preferences.skins[0]&&next===null?-1:i)
    }
    save();mark('roar');changed()
  }
  $('castMake').onclick=()=>openMaker(null,made)
  $('castEdit').onclick=()=>openMaker(skin(slot),made)
  onPlayers(()=>{fill();mark()})
  // With the code your friends can be drawings or photos.
  photos.on=unlocked&&preferences.photos
  const faces=$('castFaces')
  faces.hidden=!unlocked
  const showFaces=()=>{for(const b of faces.children)b.setAttribute('aria-pressed',(b.value==='photo')===photos.on)}
  for(const b of faces.children)b.onclick=()=>{
    preferences.photos=photos.on=b.value==='photo'
    save();showFaces();fill();mark();changed()
    for(const tell of seen)tell()
  }
  showFaces()
  function question(canvas,size){
    const c=canvas.getContext('2d')
    c.fillStyle='#fff';c.font=size+'px Title';c.textAlign='center';c.textBaseline='middle'
    c.fillText('?',canvas.width/2,canvas.height*.55)
  }
  for(const i of [-1,...rackets.keys()]){
    const b=document.createElement('button'),canvas=document.createElement('canvas')
    b.value=i
    canvas.width=210;canvas.height=85
    canvas.setAttribute('aria-hidden','true')
    if(i>=0)drawRacket(canvas.getContext('2d'),[41,56],[153,34],240,i)
    else question(canvas,64)
    b.append(canvas,i<0?'Any':rackets[i].name.split(' · ')[0])
    b.onclick=()=>{
      if(slot===me)preferences.rackets[0]=i
      else if(slot)preferences.gear[slot-1]=i
      else preferences.rackets[1]=i
      save();mark();changed()
    }
    $('castGear').append(b)
  }
  fill()
  $('castClose').onclick=()=>box.close()
  function open(i,name='look'){
    slot=i
    box.classList.toggle('even',!preferences.aids.stats)
    $('castTabs').hidden=i!==me
    $('castTitle').textContent={[me]:'Your player',0:mode==='doubles'?'Opponent 1':'Your opponent',1:'Your partner',2:'Opponent 2'}[i]
    box.showModal()
    mark()
    page(name)
  }
  // Everyone on court, standing on their own side. Tap anyone to change them.
  const people={}
  function person(i){
    if(typeof i==='string')return drawnIn(i)
    const b=document.createElement('button'),canvas=document.createElement('canvas'),text=document.createElement('span')
    b.className='athlete'
    b.dataset.slot=i===me?'you':i
    canvas.setAttribute('aria-hidden','true')
    text.innerHTML='<small></small><b></b><i>'+(i===me?'Change<span class="more"> or create your own</span>':'Change')+'</i>'
    b.append(canvas,text)
    b.onclick=()=>open(i)
    return people[i]={b,text,figure:new Figure(canvas)}
  }
  // Tournament opponents come from the draw, and your partner is in it with you,
  // so there is nothing to change.
  function drawnIn(i){
    const b=document.createElement('div'),canvas=document.createElement('canvas'),text=document.createElement('span')
    b.className='athlete drawn'
    b.dataset.slot=i
    canvas.setAttribute('aria-hidden','true')
    text.innerHTML='<small></small><b></b>'
    b.append(canvas,text)
    return people[i]={b,text,figure:new Figure(canvas)}
  }
  // `drawn` is {mate, foes}, for a tournament that is under way. `wear` puts
  // your side in a school uniform.
  function lineup(next,home,drawn,wear=i=>i){
    mode=next
    const ours=[me],theirs=[],known={}
    if(drawn){
      if(drawn.mate){ours.push('mate');known.mate=drawn.mate}
      drawn.foes.forEach((foe,i)=>{theirs.push('foe'+i);known['foe'+i]=foe})
    }else if(!home&&(mode==='pairs'||mode==='uaapPairs'))ours.push(1)
    else if(!home&&order[mode]){
      if(mode==='doubles'){ours.push(1);theirs.push(0,2)}
      else theirs.push(0)
    }
    const key=ours+'/'+theirs
    if(row.dataset.key!==key){
      const vs=document.createElement('em')
      vs.textContent='VS'
      row.replaceChildren(...ours.map(i=>(people[i]||person(i)).b),...(theirs.length?[vs]:[]),...theirs.map(i=>(people[i]||person(i)).b))
      row.dataset.key=key
      row.dataset.count=ours.length+theirs.length
    }
    for(const i of [...ours,...theirs]){
      if(known[i]){
        const {text,figure}=people[i],{note,skin,racket,lefty}=known[i]
        text.children[0].textContent=note
        text.children[1].textContent=first(skin)
        figure.set(skin,racket,'pump',!!lefty)
        continue
      }
      const {b,text,figure}=people[i],pick=skin(i)
      const role={[me]:'You',1:'Partner',0:mode==='doubles'?'Opponent 1':'Opponent',2:'Opponent 2'}[i]
      const name=pick<0?'Surprise':first(pick)
      text.children[0].textContent=home?'Your player':role
      text.children[1].textContent=name
      b.setAttribute('aria-label',role+': '+name+'. Change')
      figure.set(pick<0?pick:wear(pick),gear(i),'pump',left(i))
    }
  }
  return {lineup,open,play(kind){for(const i of [me,'mate'])people[i]?.figure.play(kind)}}
}
