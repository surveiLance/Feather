import {touchEnabled} from './touch.js'
import {Practice,keys} from './practice.js'
import {keyLabel,actionFor,preferences} from './controls.js'
import {dt} from './physics.js'

const $=id=>document.getElementById(id)
const lessons=[
  {
    title:'Find your feet',keys:'wasd',
    text:'You’re on the near side. Use the movement keys to step into the lime ring on your right.',
    cue:'Move right with {d}. The ring shows where to stand.',
    done:'That’s your hitting position. In a rally, follow the lime ring before you swing.'
  },
  {
    title:'Time your serve',keys:'ji',
    text:'Hold {j} for a short serve or {i} for a high one. Release when the white line reaches green.',
    cue:'Try either serve. A fault gives your opponent a point.',
    done:'In! The point winner serves next. In a game, play to 21 and win by two, with a cap at 30.'
  },
  {
    title:'Aim a clear',keys:'id',shot:'i',
    text:'Press and HOLD {i}, then hold {d} to aim right. Keep both down until your racket hits the shuttle.',
    cue:'Hold {i} until the hold bar is full. Your swing is automatic.',
    done:'Deep to the right. Hold, aim, hit, let go. Every shot works like this.'
  },
  {
    title:'Play a drop',keys:'j',shot:'j',
    text:'HOLD {j} and let the shuttle come to you. Let go only after the hit. It should land just beyond the net.',
    cue:'Keep holding {j} until you hit it.',
    done:'That landed short. Try a deep clear next time your opponent is up at the net.'
  },
  {
    title:'Drive it flat',keys:'k',shot:'k',
    text:'HOLD {k} to drive through midcourt. Keep it down until the hit. Leave the direction keys up to hit straight.',
    cue:'Keep holding {k} until you hit it.',
    done:'That’s a drive. Hold a direction to steer it, just like a clear.'
  },
  {
    title:'Chase a drop',keys:'wj',shot:'j',
    text:'Hold {w} to run forward, then HOLD {j} for a soft net shot. Keep it down until the hit.',
    cue:'Start with {w}, then hold {j}. The dotted line shows shuttle height.',
    done:'You reached it. You can hold {a} or {d} to aim even while you’re moving forward.'
  },
  {
    title:'Finish the rally',keys:'l ',shot:'l',
    text:'HOLD {l} to smash a high return. For a jump smash, tap {space} while you’re still holding {l}. Watch your stamina.',
    cue:'A smash costs 20 stamina, or 28 with a jump. High finishes near the net cost less.',
    done:'Below 35%, deep smashes slow down. You can still finish a high shuttle near the net at full power.'
  }
]

const phoneLessons=[
  ['Push the left stick right to move your player into the lime ring.','Release the stick to stop.'],
  ['Hold Short or High on the right. Lift your thumb when the line reaches green.','Try either serve.'],
  ['Hold Clear with your right thumb. Push the stick right and keep both thumbs down through contact.','Watch the gold target.'],
  ['Press Drop and keep your thumb down until you hit the shuttle.','Keep holding Drop until the hit.'],
  ['Press Drive and keep holding until the hit. Leave the stick centered to hit straight.','Keep holding Drive until the hit.'],
  ['Push the stick up to chase the drop. Then hold Net until you hit it.','Move first, then keep holding Net.'],
  ['Hold Smash until the hit. To jump, swipe up from Smash and keep your thumb down.','Keep holding Smash until the hit.']
]
const action=k=>k==='space'?' ':k
const format=s=>s.replace(/\{(\w+)\}/g,(_,k)=>keyLabel(action(k)))

export function tutorial({input,sound,swap,restore,unlock}){
  const intro=$('welcome'),card=$('lesson')
  let stage=0,state='off',g,launched=false,forward=false,early=false
  const lessonAt=n=>{
    if(preferences.beginner){
      const phone=touchEnabled()
      if(n===2)return {...lessons[n],keys:'id',text:phone?'Press and HOLD Clear, then tap Right. Keep holding until your racket hits.':'Press and HOLD {i} for Clear, then tap {d} to aim right. Keep holding {i} until your racket hits.',cue:phone?'Keep holding Clear until the hit.':'Keep holding {i} until the hit.',done:'Deep to the right. Hold, aim, hit, let go. Every shot works like this.'}
      if(n===3)return {...lessons[n],text:phone?'HOLD Drop until you hit the shuttle. Leave Center selected to play straight.':'HOLD {j} until you hit the shuttle. Center is selected for every new shot.',cue:phone?'Keep holding Drop until the hit.':'Keep holding {j} until the hit.'}
      if(n===4)return {title:'Drop to the left',shot:'j',keys:'aj',text:phone?'HOLD Drop and tap Left with your other thumb. Keep holding until the hit.':'HOLD {j} and tap {a} to aim left. Keep holding {j} until the hit.',cue:'Change sides any time before you hit it.',done:'That landed short on the left. Try switching sides to move your opponent.'}
      if(n===5)return {...lessons[n],keys:'j',text:phone?'HOLD Net until the hit. Your player runs forward automatically.':'HOLD {j} for a soft net return. Your player runs forward, you keep holding until the hit.',cue:phone?'Keep holding Net until the hit.':'Keep holding {j} until the hit.',done:'You reached it! A net return keeps your opponent up front.'}
    }
    if(!touchEnabled())return lessons[n]
    const [text,cue]=phoneLessons[n]
    return {...lessons[n],text,cue}
  }
  const active=()=>state!=='off'
  function close(play=false){
    intro.close()
    if(!active())return
    state='off'
    input.clear()
    card.hidden=true
    document.body.classList.remove('learning')
    restore(play)
  }
  function load(n){
    intro.close()
    unlock()
    stage=n
    const lesson=lessonAt(n)
    input.clear()
    forward=false
    launched=n<2
    early=false
    state='practice'
    g=new Practice(false,()=>{},n===5?{mode:'trainer',shots:['Drop'],level:'Easy'}:{})
    if(n===0)g.lessonTarget={x:1.48,z:g.player.z}
    else if(n===1){
      g.server=0
      g.serve()
    }else g.start()
    g.tutorial=true
    g.beginner=preferences.beginner
    g.aimDrill=n===2?1:g.beginner&&n===4?-1:0
    g.sound=sound
    // One shuttle at a time. The next feed waits until the player is ready.
    g.duel=true
    swap(g)
    card.hidden=false
    document.body.classList.add('learning')
    card.dataset.state=state
    card.dataset.step=String(n+1)
    card.scrollTop=0
    $('lessonCount').textContent='LESSON '+(n+1)+' / '+lessons.length
    $('lessonTitle').textContent=lesson.title
    $('lessonText').textContent=format(lesson.text)
    const demo=$('aimLesson')
    demo.hidden=n!==2||g.beginner
    if(n===2&&!g.beginner){
      const names=touchEnabled()?['↑','←','↓','→','Clear']:['w','a','s','d','i'].map(keyLabel)
      demo.replaceChildren(...names.map((name,i)=>{
        const item=document.createElement('span')
        item.textContent=name
        item.dataset.key='wasdi'[i]
        return item
      }))
    }
    $('lessonKeys').replaceChildren(...Array.from(lesson.keys,key=>{
      const el=document.createElement('kbd')
      el.textContent=keyLabel(key)
      el.dataset.key=key
      return el
    }))
    $('lessonProgress').replaceChildren(...lessons.map((_,j)=>{
      const bar=document.createElement('i')
      if(j<=n)bar.className='filled'
      return bar
    }))
    $('lessonNext').hidden=true
    $('lessonSkip').textContent=n===lessons.length-1?'Finish':'Skip lesson'
    $('lessonRetry').textContent='Retry'
    $('lessonRetry').hidden=$('lessonSkip').hidden=false
    if(card.contains(document.activeElement))document.activeElement.blur()
  }
  // Letting go before contact stops the lesson at once, while the reason is fresh.
  function letGo(){
    early=true
    const name=touchEnabled()?$('shots').querySelector('[data-shot='+lessonAt(stage).shot+'] b').textContent:keyLabel(lessonAt(stage).shot)
    result(false,'You let go too early. Press '+name+' and keep holding it until your racket hits the shuttle.')
  }
  function holdBar(lesson){
    const bar=$('holdBar')
    bar.hidden=!lesson.shot||state==='passed'
    if(bar.hidden)return
    const held=state==='practice'&&g.phase==='incoming'&&input.has(lesson.shot)
    const done=g.phase==='outgoing'&&!early
    bar.dataset.state=early?'early':done?'done':held?'held':'idle'
    bar.querySelector('b').textContent=early?'Let go too early':done?'Hit! You can let go':held?'Keep holding…':'Hold until you hit'
    if(!early)bar.querySelector('i').style.width=(done?100:held?Math.min(100,g.tick/Math.max(1,g.contactTime/dt)*100):0)+'%'
  }
  function result(ok,message){
    input.clear()
    state=ok?'passed':'retry'
    card.dataset.state=state
    card.scrollTop=0
    $('lessonCount').textContent=ok?'✓  LESSON '+(stage+1)+' COMPLETE':'TRY AGAIN'
    if(touchEnabled()&&!g.beginner&&!early){
      if(ok&&stage===5)message='You reached it! Steer left or right while holding Net to place your return.'
      if(!ok&&stage===2)message='Try again. Hold Clear, then push the stick right until contact.'
      if(!ok&&stage===5)message='Push the stick up first, then hold Net while running forward.'
    }
    $('aimLesson').hidden=true
    if(stage===2&&preferences.beginner&&!early)message=ok?'Deep to the right. Your next shot starts in the center.':touchEnabled()?'Hold Clear, tap Right, and keep holding until the hit.':'Hold {i}, tap {d}, and keep holding {i} until the hit.'
    $('lessonText').textContent=format(message||lessonAt(stage).done)
    $('lessonNext').hidden=false
    $('lessonNext').textContent=!ok?'Try again':stage===lessons.length-1?'Play now':'Next lesson'
    $('lessonRetry').hidden=!ok
    $('lessonSkip').hidden=ok
  }
  function advance(skip=false){
    if(!skip&&state==='retry')load(stage)
    else if(stage<lessons.length-1)load(stage+1)
    else close(true)
  }
  function press(key){
    if(state!=='practice')return
    const lesson=lessonAt(stage)
    if(g.beginner&&key==='k')return
    if(stage===0&&key in keys)return
    if(!g.beginner&&stage===5&&key==='w'){forward=true;launched=true}
    if(lesson.shot&&key in keys&&key!==lesson.shot){
      $('lessonText').textContent='Try '+keyLabel(lesson.shot)+' for this shot. '+format(lesson.text)
      return
    }
    if(key===' '&&stage!==6)return
    if(key===lesson.shot)launched=true
    g.press(key)
  }
  function step(){
    if(state!=='practice'||!launched)return
    if(stage===1)g.goal=null
    const {shot}=lessonAt(stage)
    if(shot&&g.phase==='incoming'&&g.shot!==null&&!input.has(shot)){letGo();return}
    g.step(input)
    if(stage===0){
      const dx=g.lessonTarget.x-g.player.x,dz=g.lessonTarget.z-g.player.z
      if(Math.hypot(dx,dz)<.28)result(true)
      return
    }
    if(g.phase!=='rest')return
    if(g.fault){
      result(false,g.fault==='Net'||g.fault==='Short'?'Too early. Keep holding until the white line enters green.':'Too late. Release as soon as the white line enters green.')
    }else if(g.p.net||g.p.z>=0)result(false,'The shuttle didn’t clear the net. '+format(lessonAt(stage).text))
    else if(stage===2&&g.p.x<1.2)result(false,'Your clear went '+(g.p.x<0?'left':'straight')+'. Hold {i} with {d} until the racket hits.')
    else if(g.beginner&&stage===4&&g.p.x> -1.2)result(false,lessonAt(stage).text)
    else if(!g.beginner&&stage===5&&!forward)result(false,'Nice touch. This time, start the chase with {w} before adding {j}.')
    else result(true)
  }
  function update(){
    const lesson=lessonAt(stage)
    holdBar(lesson)
    if(stage===2)for(const el of $('aimLesson').children)el.classList.toggle('held',input.has(el.dataset.key))
    for(const el of $('lessonKeys').children)el.classList.toggle('held',input.has(el.dataset.key))
    const message=state==='practice'?(stage===1&&g.serviceKey?'Release in green':lesson.cue):
      state==='retry'?'Press Enter to retry':stage===lessons.length-1?'Press Enter to play':'Press Enter to continue'
    $('hint').textContent=touchEnabled()&&state!=='practice'?'':format(message)
    $('counter').textContent='Tutorial'
    $('hit').hidden=true
    for(const key in keys){
      const button=$('shots').children[Object.keys(keys).indexOf(key)]
      if(state!=='practice'||stage===0||lesson.shot&&key!==lesson.shot)button.disabled=true
    }
  }
  $('lessonNext').onclick=()=>advance()
  $('lessonSkip').onclick=()=>advance(true)
  $('lessonExit').onclick=()=>close()
  $('lessonRetry').onclick=()=>load(stage)
  $('beginLesson').onclick=()=>load(0)
  $('skipWelcome').onclick=()=>close()
  return {
    get active(){return active()},
    get intro(){return intro.open},
    open(){load(0)},
    step,press,update,
    down(e){
      if(intro.open){
        if(e.key==='Enter'&&document.activeElement===intro)e.preventDefault()
        return true
      }
      if(!active())return false
      const key=e.key.toLowerCase()
      if(key==='tab'||(key==='enter'&&card.contains(document.activeElement)))return true
      e.preventDefault()
      if(e.repeat)return true
      if(key==='escape')close()
      else if(key==='enter'&&state!=='practice')advance()
      else if(key==='r')load(stage)
      else{
        const mapped=actionFor(key)
        if(mapped){input.add(mapped);press(mapped)}
      }
      return true
    }
  }
}
