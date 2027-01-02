// Create your own player: a face, a haircut, clothes and skills. See own.js for
// how one is saved, and parts.js for everything there is to choose.
import {drawFront,patterns} from './originals.js'
import {kitAt} from './kits.js'
import {preferences} from './controls.js'
import {Figure} from './stage.js'
import {average,rating,statNames} from './stats.js'
import {highest,keep,lower,lowest,most,nameSize,raise,read,remove,saved,spare,spend,surprise,tidyName,ways,write} from './own.js'
import * as parts from './parts.js'
const $=id=>document.getElementById(id)
const el=(tag,name,text)=>{const e=document.createElement(tag);if(name)e.className=name;if(text)e.textContent=text;return e}

let who,from,done,recent=[],figure,back=false,sure=false
const redraw=new Set()
const code=()=>write({...who,stats:spend(who.stats),name:tidyName(who.name)||'Me'})

// One head without an outline, small enough to draw two dozen at once.
function head(canvas,change){
  const c=canvas.getContext('2d'),kit=kitAt(write({...who,...change,stats:spend(who.stats),name:'Me'}))
  c.clearRect(0,0,canvas.width,canvas.height)
  c.save()
  c.translate(canvas.width/2,canvas.height*.545);c.scale(canvas.height/372,canvas.height/372)
  drawFront(c,kit)
  c.restore()
}
const cut=new Path2D('M-96 -150Q0 -112 96 -150L176 -118L236 20L164 50L150 20V330Q0 352 -150 330V20L-164 50L-236 20L-176 -118Z')
function shirt(canvas,change){
  const c=canvas.getContext('2d'),kit=kitAt(write({...who,...change,stats:spend(who.stats),name:'Me'})),s=canvas.height/560
  c.clearRect(0,0,canvas.width,canvas.height)
  c.save()
  c.translate(canvas.width/2,canvas.height*.32);c.scale(s,s)
  c.clip(cut)
  c.fillStyle=kit.color;c.fillRect(-260,-200,520,600)
  patterns[kit.art.kind](c,kit.art.a,kit.art.b)
  c.restore()
}

// ---- The choices ----
function group(box,title,note){
  const wrap=el('div','part'),h=el('h3','',title)
  if(note)h.append(el('small','',note))
  wrap.append(h)
  box.append(wrap)
  return wrap
}
function options(box,title,key,list,kind){
  const wrap=group(box,title),row=el('div',kind==='color'?'swatches':kind?'looks':'playStyle')
  row.setAttribute('role','group');row.setAttribute('aria-label',title)
  const buttons=list.map(([name,color],i)=>{
    const b=el('button')
    if(kind==='color'){
      b.style.setProperty('--c',color)
      b.title=name
      b.setAttribute('aria-label',name)
    }else if(kind){
      const canvas=el('canvas')
      canvas.width=112;canvas.height=kind==='shirt'?104:124
      canvas.setAttribute('aria-hidden','true')
      b.append(canvas,name)
      redraw.add(()=>{if(canvas.offsetParent)(kind==='shirt'?shirt:head)(canvas,{[key]:i})})
    }else b.textContent=name
    b.onclick=()=>{who[key]=i;update()}
    row.append(b)
    return b
  })
  redraw.add(()=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',who[key]===i)))
  wrap.append(row)
}
const colors=(list,names)=>list.map((c,i)=>[names[i],Array.isArray(c)?c[0]:c])
function build(){
  const face=$('makerFace'),hair=$('makerHair'),clothes=$('makerClothes')
  options(face,'Skin','skin',parts.skins.map((c,i)=>['Skin '+(i+1),c]),'color')
  options(face,'Face','face',parts.shapes,'head')
  options(face,'Eyes','lids',parts.lids)
  options(face,'Eye colour','eyes',colors(parts.eyeColors,parts.eyeNames),'color')
  options(face,'Eyebrows','brows',parts.brows)
  options(face,'Mouth','mouth',parts.mouths,'head')
  options(face,'Lips','lips',parts.lips)
  options(face,'Glasses','glasses',parts.glasses,'head')
  const wrap=group(face,'Extras','Pick as many as you like'),row=el('div','playStyle')
  parts.extras.forEach(([name],i)=>{
    const b=el('button','',name)
    b.onclick=()=>{who.extras^=1<<i;update()}
    redraw.add(()=>b.setAttribute('aria-pressed',!!(who.extras>>i&1)))
    row.append(b)
  })
  wrap.append(row)
  options(hair,'Hair colour','hairColor',colors(parts.hairColors,parts.hairNames),'color')
  options(hair,'Haircut','hair',parts.hairs.map(([,name])=>[name]),'head')
  options(hair,'Beard','beard',parts.beards,'head')
  options(clothes,'Shirt','shirt',colors(parts.cloth,parts.clothNames),'color')
  options(clothes,'Print','pattern',parts.prints.map(([name])=>[name]),'shirt')
  options(clothes,'Print colour','first',colors(parts.cloth,parts.clothNames),'color')
  options(clothes,'Second colour','second',colors(parts.cloth,parts.clothNames),'color')
  options(clothes,'Shorts','shorts',colors(parts.cloth,parts.clothNames),'color')
  const number=group(clothes,'Number'),digits=el('input')
  digits.type='text';digits.inputMode='numeric';digits.maxLength=2;digits.id='makerNumber'
  digits.setAttribute('aria-label','Number')
  digits.oninput=()=>{digits.value=digits.value.replace(/\D/g,'');who.number=Number(digits.value)||0;update(true)}
  redraw.add(()=>{if(document.activeElement!==digits)digits.value=who.number})
  number.append(digits)
  options(clothes,'Body','build',parts.builds)
  skills($('makerSkills'))
}

// Everybody gets the same points, so a skill only goes up when another goes down.
function skills(box){
  const start=group(box,'Start with a style'),row=el('div','playStyle')
  for(const [name,stats] of ways){
    const b=el('button','',name)
    b.onclick=()=>{who.stats=[...stats];recent=[];update()}
    redraw.add(()=>b.setAttribute('aria-pressed',stats.join()===who.stats.join()))
    row.append(b)
  }
  start.append(row)
  const wrap=group(box,'Or set them yourself'),note=el('p','fairNote'),list=el('div','skillRows')
  note.setAttribute('aria-live','polite')
  statNames.forEach(([,name,about],i)=>{
    const line=el('div'),text=el('span'),less=el('button','','−'),more=el('button','','+'),bar=el('i'),n=el('b')
    text.append(el('strong','',name),el('small','',about))
    less.setAttribute('aria-label','Less '+name.toLowerCase());more.setAttribute('aria-label','More '+name.toLowerCase())
    less.onclick=()=>{who.stats=lower(who.stats,i);recent.push(i);update()}
    more.onclick=()=>{
      const was=who.stats
      who.stats=raise(was,i,recent);recent.push(i)
      const paid=was.findIndex((v,k)=>who.stats[k]<v)
      update()
      if(paid<0)return
      // Show which one paid for it.
      const from=list.children[paid]
      from.classList.remove('paid');void from.offsetWidth;from.classList.add('paid')
      note.textContent=name+' went up, so '+statNames[paid][1].toLowerCase()+' went down.'
    }
    line.append(text,less,bar,n,more)
    list.append(line)
    redraw.add(()=>{
      const v=who.stats[i]
      bar.style.setProperty('--v',v*10+'%')
      n.textContent=v
      line.classList.toggle('best',v>=average+2)
      less.disabled=v<=lowest;more.disabled=v>=highest
    })
  })
  redraw.add(()=>{
    const left=spare(who.stats)
    note.textContent=left?'You have '+left+' point'+(left===1?'':'s')+' to give out.':'Everyone gets the same points. Raise one and another goes down.'
    note.classList.toggle('left',!!left)
  })
  wrap.append(note,list)
  const off=el('p','fairNote','Player stats are switched off in Settings, so skills do nothing right now.')
  redraw.add(()=>{off.hidden=preferences.aids.stats})
  box.prepend(off)
}

let waiting
function update(typing){
  sure=false
  $('makerDelete').textContent='Delete'
  for(const draw of redraw)draw()
  const now=code()
  cancelAnimationFrame(waiting)
  waiting=requestAnimationFrame(()=>figure.set(now,preferences.rackets[0],undefined,preferences.lefty))
  $('makerRating').textContent=rating(now)+' overall'
  if(!typing&&document.activeElement!==$('makerName'))$('makerName').value=who.name
}
function page(name){
  figure.close=name==='face'||name==='hair'
  figure.draw()
  for(const b of $('makerTabs').children)b.setAttribute('aria-pressed',b.value===name)
  for(const [id,key] of [['makerFace','face'],['makerHair','hair'],['makerClothes','clothes'],['makerSkills','skills']])$(id).hidden=key!==name
  $('makerBox').querySelector('.castPicks').scrollTop=0
  $('makerBox').scrollTop=0
  for(const draw of redraw)draw()
}
function prepare(){
  figure=new Figure($('makerFigure'))
  build()
  for(const b of $('makerTabs').children)b.onclick=()=>page(b.value)
  $('makerName').maxLength=nameSize
  $('makerName').oninput=e=>{who.name=e.target.value;update(true)}
  $('makerName').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}}
  $('makerTurn').onclick=()=>{
    back=!back
    figure.far=!back
    $('makerTurn').textContent=back?'See the front':'See the back'
    figure.draw()
  }
  $('makerRandom').onclick=()=>{who={...surprise(who.name),name:who.name,stats:who.stats};update();figure.play('pump')}
  $('makerCancel').onclick=()=>$('makerBox').close()
  $('makerSave').onclick=()=>{
    const next=code()
    if(!keep(next,from))$('makerNote').textContent='This browser does not keep things, so your player is gone when you close the page.'
    finish(next)
  }
  $('makerDelete').onclick=()=>{
    if(!sure){sure=true;$('makerDelete').textContent='Really delete?';return}
    remove(from)
    finish(null)
  }
}
function finish(result){
  const tell=done
  $('makerBox').close()
  tell(result,from)
}
export const full=()=>saved().length>=most
// Without a player it starts a new one. `then` gets the player, or null when it
// was deleted, and the one it was before.
export function openMaker(old,then){
  if(!figure)prepare()
  from=old;done=then
  recent=[];back=false;figure.far=true
  who=old?{...read(old)}:{...surprise(preferences.name),beard:0,extras:0,mouth:1,stats:[...ways[0][1]]}
  who={...who,stats:[...who.stats]}
  $('makerTurn').textContent='See the back'
  $('makerTitle').textContent=old?'Change your player':'Create your player'
  $('makerDelete').hidden=!old
  $('makerNote').textContent=''
  $('makerBox').showModal()
  page('face')
  update()
  figure.play('pump')
}
