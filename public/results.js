// The screen after the last point: who won, then what to do next.
const $=id=>document.getElementById(id)
const set=(el,text)=>{if(el.textContent!==text)el.textContent=text}
// Leave a moment for the winning shot and the celebrations.
const pause=1700
export function verdict(game,[us,them]){
  const won=game.score[0]>game.score[1]
  if(won)return us==='You'?'You win!':'Your team wins!'
  return them+(/ & |^Bots$|^Bot$/.test(them)&&them!=='Bot'?' win':' wins')
}
export function results({levels,level,setLevel,rematch,solo,online}){
  const panel=$('results'),levelBox=$('resultLevel').lastElementChild
  let since=0,sent=false
  for(const name of levels){
    const b=document.createElement('button')
    b.textContent=name
    b.onclick=()=>{setLevel(name);mark()}
    levelBox.append(b)
  }
  const mark=()=>{for(const b of levelBox.children)b.setAttribute('aria-pressed',b.textContent===level())}
  function actions(list){
    $('resultMore').replaceChildren(...list.map(([text,run])=>{
      const b=document.createElement('button')
      b.textContent=text
      b.onclick=run
      return b
    }))
  }
  $('again').onclick=()=>{
    if(panel.dataset.online){
      if(sent)return
      sent=true
      $('again').disabled=true
      set($('again'),'Waiting for the others…')
    }
    rematch()
  }
  return {
    get open(){return !panel.hidden},
    // How many people have asked for a rematch so far.
    waiting({ready,count,names}){
      if(!Number.isInteger(ready)||!Number.isInteger(count))return
      const who=(names||[]).filter(Boolean).join(' & ')
      set($('resultNote'),(who?who+(who.includes(' & ')?' want':' wants')+' a rematch. ':'')+ready+' of '+count+' ready')
    },
    update(game,labels,show,busy){
      if(!show){
        since=0
        if(!panel.hidden){panel.hidden=true;document.body.classList.remove('finished')}
        return
      }
      const now=performance.now()
      if(!since)since=now
      // The last word belongs to whoever is making a last stand.
      if(busy){since=Math.max(since,now-pause+500);return}
      if(!panel.hidden||now-since<pause)return
      sent=false
      panel.dataset.online=game.online?'1':''
      set($('resultTitle'),verdict(game,labels))
      panel.classList.toggle('lost',game.score[0]<game.score[1])
      const [a,b]=$('resultScore').children
      for(const [row,i] of [[a,0],[b,1]]){set(row.children[0],labels[i]);set(row.children[1],String(game.score[i]))}
      $('again').disabled=false
      set($('again'),'Rematch')
      set($('resultNote'),game.online?'Changing teams or settings brings everyone back to the room.':'')
      $('resultLevel').hidden=!!game.online
      set($('resultLevel').firstElementChild,game.teamGame?'Opponents level':'Bot difficulty')
      mark()
      actions(game.online?online:solo)
      panel.hidden=false
      document.body.classList.add('finished')
      if(!matchMedia('(pointer:coarse)').matches)$('again').focus()
    }
  }
}
