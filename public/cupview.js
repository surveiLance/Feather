// The tournament page: the draw, who is next, and the cup at the end.
import {kitAt,kitReady,photos} from './kits.js'
import {drawPortrait} from './setup.js'
import {field,foeOf,harder,roundOf,rounds,styleOf} from './cup.js'
import {preferences} from './controls.js'
import {rating} from './stats.js'
import {bare} from './modes.js'
const $=id=>document.getElementById(id)
const set=(el,text)=>{if(el.textContent!==text)el.textContent=text}
// One name, or both of a pair.
export const nameOf=who=>[who].flat().map(skin=>kitAt(bare(skin)).name.split(' · ')[0]).join(' and ')
const faces=new Map()
// One small picture per player, drawn once.
function face(skin){
  const c=document.createElement('canvas')
  c.width=c.height=72
  c.setAttribute('aria-hidden','true')
  kitReady.then(()=>{
    if(!faces.has(skin+'/'+photos.on)){
      const big=document.createElement('canvas')
      big.width=big.height=210
      drawPortrait(big,skin,-1)
      faces.set(skin+'/'+photos.on,big)
    }
    // Just the head and shoulders.
    c.getContext('2d').drawImage(faces.get(skin+'/'+photos.on),42,8,126,126,0,0,72,72)
  })
  return c
}
function line(who,you){
  const name=document.createElement('b'),skin=who<0?you:who
  name.textContent=who<0?'You':nameOf(who)
  // Marks the players to look out for.
  if(preferences.aids.stats&&rating(skin)>85){
    const star=document.createElement('i')
    star.textContent=rating(skin)
    name.append(star)
  }
  return [face(skin),name]
}
function seat(who,you,score,lost,pairs){
  const row=document.createElement('div'),points=document.createElement('span')
  row.className='entrant'
  row.classList.toggle('pair',!!pairs)
  if(who===undefined){
    const name=document.createElement('b')
    name.textContent='–'
    row.classList.add('empty')
    row.append(name)
  }else if(pairs)row.append(...who.map(one=>{
    const half=document.createElement('div')
    half.append(...line(one,you))
    return half
  }))
  else row.append(...line(who,you))
  row.classList.toggle('me',[who].flat()[0]<0)
  points.textContent=score??''
  row.classList.toggle('lost',lost)
  row.append(points)
  return row
}
export function bracket(box,cup,you){
  const now=cup.over?-1:roundOf(cup)
  box.replaceChildren(...rounds.map((title,r)=>{
    const column=document.createElement('div'),head=document.createElement('small'),who=field(cup,r)
    column.className='round'
    column.classList.toggle('now',r===now)
    head.textContent=r<2&&(r||!cup.pairs)?title+'s':title
    const ties=document.createElement('div')
    for(let i=0;i<4>>r;i++){
      const tie=document.createElement('div'),s=cup.scores[r][i]
      tie.className='tie'
      if(r===now&&!i)tie.classList.add('next')
      // Three of the five pairs have no quarterfinal to play.
      const rests=who[i*2+1]===null
      tie.classList.toggle('rests',rests)
      tie.append(...(rests?[seat(who[i*2],you,'rests',false,true)]:[0,1].map(k=>seat(who[i*2+k],you,s?.[k],!!s&&s[k]<s[1-k],cup.pairs))))
      ties.append(tie)
    }
    column.append(head,ties)
    return column
  }))
}
// How the next ones play, and what to do about it.
const kind=skin=>styleOf(skin).name.toLowerCase()
const a=word=>(/^[aeiou]/.test(word)?'an ':'a ')+word
function scouting(who){
  if(!Array.isArray(who))return nameOf(who)+' '+styleOf(who).are+'. '+styleOf(who).tip
  const [x,y]=who,best=rating(y)>rating(x)?y:x
  return (kind(x)===kind(y)?'Both are '+kind(x)+'s':nameOf(x)+' is '+a(kind(x))+', '+nameOf(y)+' is '+a(kind(y)))+'. '+styleOf(best).tip
}
// What just happened, who is next and what the button does.
export function story(cup,playing){
  const {last,over}=cup,round=rounds[roundOf(cup)],foe=last&&nameOf(last.foe)
  const result=last&&last.score.join(' – ')
  if(over==='won'){
    const next=harder(cup.level)
    return {title:'Champion!',lead:'You beat '+foe+' '+result+' and won the '+cup.level+(cup.pairs?' doubles':'')+' cup.',text:next?'Ready for the '+next+' cup?':'There is no harder cup than this one.',button:'New tournament'}
  }
  if(over==='out')return {title:'Knocked out',lead:foe+' beat you '+last.score[1]+' – '+last.score[0]+'.',text:'You made it to the '+round.toLowerCase()+'. Every tournament has new opponents.',button:'New tournament'}
  const next=foeOf(cup),name=nameOf(next)
  if(playing)return {title:round,lead:'You are playing '+name+'.',text:scouting(next),button:'Continue '+round.toLowerCase()}
  if(last&&last.score[0]<last.score[1])return {title:round,lead:foe+' beat you '+last.score[1]+' – '+last.score[0]+', but you get one second chance.',text:scouting(next),button:'Try again'}
  return {title:round,lead:(last?'You beat '+foe+' '+result+'. ':'')+'Next you play '+name+'.',text:scouting(next),button:'Play '+round.toLowerCase()}
}
export function showStory(cup,you,playing){
  const {title,lead,text,button}=story(cup,playing)
  set($('cupTitle'),title)
  set($('cupNote').children[0],lead)
  set($('cupNote').children[1],text)
  set($('playCup'),button)
  $('newCup').hidden=!!cup.over
  bracket($('bracket'),cup,you)
  $('welcome').classList.toggle('champion',cup.over==='won')
}
// Paper falls once, then it is gone.
export function confetti(){
  const box=$('confetti')
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return
  box.replaceChildren(...Array.from({length:44},(_,i)=>{
    const s=document.createElement('i')
    s.style.cssText=`left:${Math.random()*100}%;background:${['var(--go-up)','var(--live)','#dfe5f2','var(--pick)'][i%4]};animation-delay:${(Math.random()*1.6).toFixed(2)}s;animation-duration:${(2.6+Math.random()*2).toFixed(2)}s;--drift:${Math.round(Math.random()*120-60)}px;--spin:${Math.round(360+Math.random()*900)}deg`
    s.onanimationend=()=>s.remove()
    return s
  }))
}
