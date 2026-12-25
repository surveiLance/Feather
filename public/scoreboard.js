import {outside} from './physics.js'
import {pointAt} from './toss.js'
// Plain-language match status. No simulation state changes here.
const $=id=>document.getElementById(id)
const set=(el,text)=>{if(el.textContent!==text)el.textContent=text}

export function names(game){
  const n=game.names||{}
  if(!game.teamGame)return ['You',game.online?n.bot||'Friend':'Bot']
  const us=game.partner?(n.partner&&n.partner!=='Bot'?'You & '+n.partner:'Your team'):'You'
  if(!game.online)return [us,'Bots']
  const them=game.rival?[n.bot,n.rival]:[n.bot]
  if(them.every(name=>name==='Bot'))return [us,them.length>1?'Bots':'Bot']
  return [us,them.some(Boolean)?them.map(name=>name||'Player').join(' & '):'Other team']
}
export function servesFirst(game){
  const who=names(game)[game.toss.first]
  return who+(/^You$| & |^Bots$/.test(who)?' serve first':' serves first')
}
// Name the mistake that ended the rally, so the point makes sense.
export function reason(game){
  const [us,them]=names(game)
  const loser=game.server?us:them
  const feedback=game.feedback||''
  if(game.smashed)return (game.server?them:us)+' put it away'
  if(feedback.includes(' · Time'))return loser+' took too long to serve'
  if(feedback.includes(' serve'))return loser+' missed the serve'
  if(feedback.includes('Net'))return loser+' hit the net'
  if(feedback.includes('Out'))return loser+' hit it out'
  return game.server?'It landed on your side':'It landed on their side'
}
// The other side left one up, and it is yours to finish.
export const chance=game=>!!game.loose&&game.phase==='incoming'&&!game.fault&&!game.netOnly&&!game.warm&&!game.trainer&&!game.tutorial&&(game.energy??100)>8
// Offer one sensible reply for a new player.
export function suggest(game){
  if(chance(game)&&game.shot===null)return 3
  if(game.warm)return game.phase==='incoming'&&game.shot===null?game.warm.shot:null
  if(!game.beginner||game.phase!=='incoming'||game.fault||game.shot!==null)return null
  if(game.netOnly)return 2
  if(game.smashIncoming)return 2
  if(game.player.receiving)return 0
  const end=game.landing||game.path.at(-1)
  if(outside(end,game.doubles))return null
  return end.z<5.35&&(game.energy??100)>35?3:0
}
export function scoreboard(game){
  const {phase,score}=game
  const scored=!!game.match&&!game.tutorial
  document.body.classList.toggle('scored',scored)
  $('score').hidden=!scored
  const call=$('call')
  let title='',detail=''
  if(scored){
    const labels=names(game)
    for(const i of [0,1]){
      const row=$('score').children[i]
      set(row.children[0],labels[i])
      set(row.children[1],String(score[i]))
      row.classList.toggle('serving',phase!=='ready'&&phase!=='over'&&game.server===i)
    }
    if(phase==='rest'){
      title=game.server?(['Friend','Other team'].includes(labels[1])?'Their point':labels[1]+(/ & |^Bots$/.test(labels[1])?' score':' scores')):'Your point!'
      detail=reason(game)
      if(game.smashed&&!game.server)title='Kill! Your point'
    }else if(chance(game)){
      title='Loose!'
      detail=game.partner?.bot&&game.partnerClaim?'Your partner has it':'Smash it'
    }else if(game.toss&&!game.countdown){
      const shown=game.toss.t>=pointAt
      title=shown?servesFirst(game):'Who serves first?'
      detail=shown?'The shuttle points to '+(game.toss.first?'their side':'your side'):'Watch where the shuttle points'
    }else if(game.countdown){
      title='Starting in '+game.countdown
      detail=game.toss?servesFirst(game):game.partner?'You have the blue arrow. First to '+(game.target||21)+' wins.':'First to '+(game.target||21)+' wins'
    }else if(phase==='serve'&&!score[0]&&!score[1]&&!game.serviceKey){
      title='First to '+(game.target||21)+' wins'
      detail='Serve into the bright box across the net'
    }
  }
  call.hidden=!title
  if(title){
    set(call.children[0],title)
    set(call.children[1],detail)
    call.classList.toggle('lost',phase==='rest'&&!!game.server)
  }
}
