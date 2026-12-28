// The list of finishes at the side, for the winners to choose from while match
// point is being replayed. Partners see each other's votes.
import {player} from './player.js'
import {athlete} from './opponent.js'
import {preferences} from './controls.js'
import {finishes,optionsFor,readFinish} from './finale.js'

// A still of the winners in the middle of it.
function still(canvas,{card:[kind,t],team},game){
  // From the waist up, so it reads at this size.
  const c=canvas.getContext('2d'),{width:w,height:h}=canvas,top=kind==='laser'||kind==='bow'?1.62:kind==='bump'?2.2:1.92,s=h/1.36
  c.clearRect(0,0,w,h)
  for(const i of team>1?[1,0]:[0]){
    const a=athlete(0,0),gap=kind==='bump'?.17:.40,x=team>1?i?gap:-gap:0
    a.cheer={kind,t:i&&kind==='bow'?.05:t,ends:9}
    if(kind==='bump')a.facing=i?1.38:-1.38
    const mate=i?game.partner:null
    player(c,(u,v,z)=>[w/2+(u+x)*s,(top-v)*s+z*s*.03],a,1,true,mate?.skin??(!mate&&game.school?game.skin:preferences.skins[0]),false,mate?.racket??preferences.rackets[0])
  }
}
export function finishPicker(box,pick){
  const [title,list,bar]=box.children
  let options=[],shown=''
  function build(game,count){
    options=optionsFor(count)
    list.replaceChildren(...options.map((id,i)=>{
      const b=document.createElement('button'),canvas=document.createElement('canvas')
      b.value=id
      canvas.width=count>1?168:120;canvas.height=96
      canvas.setAttribute('aria-hidden','true')
      b.innerHTML='<b></b><em></em><kbd>'+(i+1)+'</kbd>'
      b.firstChild.textContent=finishes[id].name
      b.prepend(canvas)
      b.onclick=()=>{b.blur();pick(id)}
      still(canvas,finishes[id],game)
      return b
    }))
  }
  return {
    choose(i){if(options[i])pick(options[i])},
    update(finale,game){
      const open=finale.panel
      if(box.hidden===open){box.hidden=!open;if(open)build(game,finale.count)}
      if(!open){shown='';return}
      const {chosen,mine,count}=finale,mate=count>1&&game.partner&&!game.partner.bot
      const votes=game.online&&mate?readFinish(game.finish)?.votes||[]:[]
      const theirs=votes.find(([seat])=>seat!==(game.seat||0))?.[1]
      bar.firstElementChild.style.width=Math.round(finale.left(game)*100)+'%'
      const key=[chosen,mine,theirs].join()
      if(key===shown)return
      shown=key
      const name=game.names?.partner||'Partner'
      title.textContent=chosen?finishes[chosen].name+'!':mate?theirs&&mine?'Votes are in':mine?'Waiting for '+name:'Vote for your finish':'Pick your finish'
      box.classList.toggle('chosen',!!chosen)
      for(const b of list.children){
        b.setAttribute('aria-pressed',b.value===(chosen||mine))
        b.classList.toggle('out',!!chosen&&b.value!==chosen)
        b.querySelector('em').textContent=theirs===b.value?name:''
      }
    }
  }
}
