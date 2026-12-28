// The UAAP page: the tie you are in, the table, and later the Final Four.
import {schoolOf} from './schools.js'
import {champion,finals,mySlot,opponents,over,singlesNext,slots,stageOf,standings,tally,tieNow} from './season.js'
import {nameOf} from './cupview.js'
const $=id=>document.getElementById(id)
const el=(tag,name,text)=>{
  const e=document.createElement(tag)
  if(name)e.className=name
  if(text!==undefined)e.textContent=text
  return e
}
const name=id=>schoolOf(id).name
function chip(id){
  const i=el('i','chip')
  i.style.background=schoolOf(id).chip
  return i
}
export const stageName=(stage,round)=>stage==='round'?'Round '+(round+1)+' of 5':{semi:'Final Four',third:'Battle for third',final:'Final'}[stage]
// The five matches of a tie: what happened, and which ones are yours.
function strip(season,tie,playing){
  const box=el('div','matches'),done=Math.max(...tally(tie))===3
  slots.forEach((slot,i)=>{
    const score=tie[i],own=i===mySlot(season)||i===4,cell=el('div','match')
    cell.classList.toggle('won',!!score&&score[0]>score[1])
    cell.classList.toggle('lost',!!score&&score[0]<score[1])
    cell.classList.toggle('next',playing&&i===tie.length)
    cell.style.setProperty('--i',i)
    const text=score?score.join(' – '):playing&&i===tie.length?'Next':!done&&i===4?'If 2 – 2':'–'
    cell.append(el('small','',slot),el('b','',text),el('em','',own&&(score||!done)?'You':score?'Teammate':''))
    box.append(cell)
  })
  return box
}
const place=['1st','2nd','3rd','4th','5th','6th']
function table(season){
  const box=el('div','table'),head=el('div','team head')
  head.append(el('span','rank',''),el('b','','Standings'),el('span','','Won'),el('span','','Lost'))
  box.append(head,...standings(season).map((t,i)=>{
    const row=el('div','team')
    row.classList.toggle('me',t.id===season.school)
    row.classList.toggle('cut',i===3)
    row.append(el('span','rank',i+1),chip(t.id),el('b','',name(t.id)),el('span','',t.won),el('span','',t.lost))
    return row
  }))
  return box
}
function knockout(season){
  const box=el('div','knock'),f=finals(season),ties=[...f.semis.map(t=>['Semifinal',t]),['For third',f.third],['Final',f.final]]
  const stage=stageOf(season)
  for(const [title,{who,score}] of ties){
    const tie=el('div','duel')
    tie.append(el('small','',title))
    tie.classList.toggle('next',!score&&who.includes(season.school)&&(stage==='semi'?title==='Semifinal':true))
    for(const k of [0,1]){
      const row=el('div','team')
      if(who[k]){
        row.classList.toggle('me',who[k]===season.school)
        row.classList.toggle('lost',!!score&&score[k]<score[1-k])
        row.append(chip(who[k]),el('b','',name(who[k])),el('span','',score?score[k]:''))
      }else row.append(el('b','empty','–'))
      tie.append(row)
    }
    box.append(tie)
  }
  return box
}
const ends={
  won:s=>['UAAP champions!',name(s.school)+' won the title.','Take another school next, or a harder level.'],
  second:s=>['Second place',name(champion(s))+' won the final. '+name(s.school)+' finished second.','So close. Every season has new opponents.'],
  bronze:s=>['Third place',name(s.school)+' finished third.',name(champion(s))+' won the title.'],
  fourth:s=>['Fourth place',name(s.school)+' finished fourth.',name(champion(s))+' won the title.'],
  out:s=>['Season over',name(s.school)+' finished '+place[standings(s).findIndex(t=>t.id===s.school)]+'. Only the top four go on.',name(champion(s))+' won the title.']
}
const against=ids=>nameOf(ids)
// `review` is the moment after a tie, before you move on to the next one.
export function seasonStory(season,{review,playing}={}){
  const {last,school}=season,end=over(season)
  if(end){
    const [title,lead,text]=ends[stageOf(season)](season)
    return {title,lead,text,button:'New season'}
  }
  if(review&&last){
    const [us,them]=tally(last.tie),won=us>them,foe=name(last.foe)
    const next=tieNow(season),done=stageName(last.stage,last.round).toLowerCase()
    return {title:won?'You beat '+foe:foe+' won',lead:won?name(school)+' won '+us+' – '+them+'.':'It ended '+them+' – '+us+'.',
      text:last.stage==='round'&&next.stage==='semi'?'You are in the Final Four!':last.stage==='semi'?won?'You are in the final!':'You still play for third place.':'That was '+done+'.',
      button:next.stage==='round'?'Next: '+name(next.foe):{semi:'To the Final Four',third:'Play for third',final:'To the final'}[next.stage]}
  }
  const now=tieNow(season),[us,them]=tally(season.tie),foes=opponents(season),alone=singlesNext(season),last5=now.slot===4
  const title=stageName(now.stage,now.round),lead=name(school)+' against '+name(now.foe)+'.'
  const who=against(foes)
  if(last5)return {title,lead:'It is 2 – 2!',text:'You play the deciding match'+(season.pairs?', in singles,':'')+' against '+who+'.',button:playing?'Continue':'Play the decider'}
  const rivalry=now.rivalry?'The big rivalry, so the crowd is loud. ':''
  const state=us+them?'Your teammates made it '+us+' – '+them+'. ':'The first school to win three matches wins. '
  return {title,lead,text:rivalry+state+'You play '+who+(alone?'.':' in doubles.'),button:playing?'Continue':'Play your match'}
}
export function showSeason(season,{review,playing}={}){
  const {title,lead,text,button}=seasonStory(season,{review,playing}),end=over(season)
  const put=(e,t)=>{if(e.textContent!==t)e.textContent=t}
  put($('cupTitle'),title);put($('cupNote').children[0],lead);put($('cupNote').children[1],text);put($('playCup'),button)
  $('newCup').hidden=end||!!review
  const back=(review||end)&&season.last,tie=back?season.last.tie:season.tie,now=tieNow(season),foe=back?season.last.foe:now?.foe
  const versus=el('div','versus'),score=tally(tie)
  versus.append(chip(season.school),el('b','',name(season.school)),el('span','',score.join(' – ')),el('b','',name(foe)),chip(foe))
  const box=$('league')
  box.classList.toggle('fresh',!!back)
  box.replaceChildren(versus,strip(season,tie,!back&&!!now),finals(season)&&!(review&&season.last?.stage==='round')?knockout(season):table(season))
  $('welcome').classList.toggle('champion',stageOf(season)==='won')
}
