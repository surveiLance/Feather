import {outside} from './physics.js'
import {bestShot} from './practice.js'
import {pointAt} from './toss.js'
import {winded} from './legs.js'
// Plain-language match status. No simulation state changes here.
const $=id=>document.getElementById(id)
const set=(el,text)=>{if(el.textContent!==text)el.textContent=text}

// Everyone on one side, in a few words.
export const side=list=>list.every(n=>n==='Bot')?list.length>1?'Bots':'Bot':list.map(n=>n||'Player').join(' & ')
const many=label=>/ & |^Bots$/.test(label)
export function names(game){
  const n=game.names||{}
  if(game.watching)return [[n.player,game.partner&&n.partner],[n.bot,game.rival&&n.rival]].map(([a,b],i)=>side((i?game.rival:game.partner)?[a,b]:[a]))
  if(!game.teamGame)return ['You',n.bot||(game.online?'Friend':'Bot')]
  const us=game.partner?(n.partner&&n.partner!=='Bot'?'You & '+n.partner:'Your team'):'You'
  if(!game.online&&!n.bot)return [us,'Bots']
  const them=game.rival?[n.bot,n.rival]:[n.bot]
  return [us,them.some(Boolean)?side(them):'Other team']
}
export function servesFirst(game){
  const who=names(game)[game.toss.first]
  return who+(/^You$| & |^Bots$/.test(who)?' serve first':' serves first')
}
// What the winning shot did to the other side.
const endings=['The clear went over ','The drive got past ','It dropped in front of ',,'The serve got past ']
// Name the shot or the mistake that ended the rally, so the point makes sense.
export function reason(game){
  const [us,them]=names(game)
  const loser=game.server?us:them
  const feedback=game.feedback||''
  if(game.smashed)return (game.server?them:us)+' put it away'
  if(feedback.includes(' · Time'))return loser+' took too long to serve'
  if(feedback.includes(' serve'))return loser+' missed the serve'
  if(feedback.includes('Net'))return loser+' hit the net'
  if(feedback.includes('Out'))return loser+' hit it out'
  const past=endings[game.ended]
  if(past)return past+(game.watching?loser:game.server?game.partner?'your team':'you':'them')
  if(game.watching)return 'It landed on '+loser+(loser.endsWith('s')?'’':'’s')+' side'
  return game.server?'It landed on your side':'It landed on their side'
}
// The other side left one up, and it is yours to finish.
export const chance=game=>!!(game.loose||game.sits||game.putaway)&&game.phase==='incoming'&&!game.fault&&!game.netOnly&&!game.warm&&!game.trainer&&!game.tutorial&&(game.energy??100)>8
// On its way out. Letting it land wins the point.
export const leaving=game=>game.phase==='incoming'&&!game.fault&&outside(game.landing||game.path.at(-1),game.doubles)
// Offer one sensible reply for a new player.
export function suggest(game){
  if(chance(game)&&game.shot===null)return 3
  if(game.warm)return game.phase==='incoming'&&game.shot===null?game.warm.shot:null
  if(!game.beginner||game.phase!=='incoming'||game.fault||game.shot!==null)return null
  if(!game.netOnly&&!game.player.receiving&&leaving(game))return null
  return bestShot(game)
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
    // How much the bot has left, under its name, if you have to watch yours too.
    const row=$('score').children[1],left=game.legs&&game.stamina!==false?Math.round(game.legs.energy):null
    if(row.dataset.left!==String(left)){
      row.dataset.left=left
      row.style.setProperty('--left',(left??0)+'%')
      row.classList.toggle('low',left!==null&&left<winded)
      row.classList.toggle('tired',left!==null&&left<winded*.6)
    }
    if(phase==='rest'){
      title=game.watching?labels[game.server]+(many(labels[game.server])?' score':' scores'):game.server?(['Friend','Other team'].includes(labels[1])?'Their point':labels[1]+(many(labels[1])?' score':' scores')):'Your point!'
      detail=reason(game)
      if(game.smashed&&!game.server&&!game.watching)title='Kill! Your point'
    }else if(game.toss&&!game.countdown){
      const shown=game.toss.t>=pointAt
      title=shown?servesFirst(game):'Who serves first?'
      detail=shown?'The shuttle points to '+(game.watching?labels[game.toss.first]:game.toss.first?'their side':'your side'):'Watch where the shuttle points'
    }else if(game.countdown){
      title='Starting in '+game.countdown
      detail=game.toss?servesFirst(game):game.partner&&!game.watching?'You have the white arrow. First to '+(game.target||21)+' wins.':'First to '+(game.target||21)+' wins'
    }else if(phase==='over'&&game.watching){
      const best=Number(score[1]>score[0])
      title=labels[best]+(many(labels[best])?' win ':' wins ')+score[best]+' – '+score[1-best]
      detail='Stay for the rematch, or stop watching'
    }else if(phase==='serve'&&!score[0]&&!score[1]&&!game.serviceKey){
      title='First to '+(game.target||21)+' wins'
      detail='Aim for the green ring across the net'
    }
  }
  call.hidden=!title
  if(title){
    set(call.children[0],title)
    set(call.children[1],detail)
    call.classList.toggle('lost',phase==='rest'&&!!game.server&&!game.watching)
  }
}
