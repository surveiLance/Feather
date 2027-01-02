import {touchEnabled} from './touch.js'
import {Practice,keys,aimKeys} from './practice.js'
import {keyLabel,actionFor,preferences} from './controls.js'
import {dt} from './physics.js'
import {best} from './service.js'
import {Ghost} from './demo.js'
import {Keypad,lightControls} from './keypad.js'

const $=id=>document.getElementById(id)
// Advanced lessons, one thing at a time. The game waits for as long as a key is
// missing, so nobody is late and letting go too soon costs nothing. Phones have
// their own words where a thumb does something else.
export const lessons=[
  {
    title:'Run',walk:true,
    text:'You are the player at the bottom. Hold {d} to run into the green circle.',cue:'Hold {d}',
    done:'That circle is always the best spot to hit from. Follow it.',
    phone:{text:'You are the player at the bottom. Push the left stick right to run into the green circle.',cue:'Push the left stick right'}
  },
  {
    title:'Hit',shot:'i',
    text:'Hold {i} until you hit the shuttle.',cue:'Hold {i}',now:'Keep holding {i}',
    done:'That was a clear: high and deep. Every shot works like this. Hold it until you hit.'
  },
  {
    title:'Aim',shot:'i',side:'d',
    text:'Hold {i} and {d} together until you hit.',cue:'Hold {i} and {d}',now:'Hold {i} and {d} together',
    done:'Over to the right! {a} aims left. Just {i} goes straight.',
    phone:{
      text:'Hold {i} and push the stick right. Keep both until you hit.',cue:'Hold {i} and push the stick right',now:'Hold {i} and push the stick right',
      done:'Over to the right! Push left to aim left. Let go of the stick to hit straight.'
    }
  },
  {
    title:'Reach a short one',shot:'j',run:'w',feed:'Drop',
    text:'This one lands close to the net. Hold {w} to run in, then hold {j}.',cue:'Hold {w} to run in',now:'Now hold {j}',
    done:'Soft and short, just over the net. Use it when they are far back.',
    phone:{text:'This one lands close to the net. Push the stick up to run in, then hold {net}.',cue:'Push the stick up to run in',now:'Now hold {net}'}
  },
  {
    title:'Smash',shot:'l',feed:'Midcourt lift',
    text:'High and short means smash! Hold {l} until you hit.',cue:'Hold {l}',now:'Keep holding {l}',
    done:'Boom! Tap {space} while you hold it and you jump too.',
    phone:{done:'Boom! Swipe up while you hold it and you jump too.'}
  },
  {
    title:'Serve',serve:true,shotName:'j',
    text:'Every point starts with a serve. Hold {j}. Let go when the white line is on the bright green.',cue:'Hold {j}',now:'Let go now!',
    done:'You are ready! In a match the white line does not wait for you. {i} serves high and deep.',
    phone:{
      text:'Hold {short}. Let go when the white line is on the bright green.',cue:'Hold {short}',
      done:'You are ready! In a match the white line does not wait. If {backhand} shows up while you hold a shot, drag there to hit it that way.'
    }
  }
]
// Beginner lessons. The game freezes at the moment to press, so nobody is late.
export const easyLessons=[
  {
    title:'Hit the shuttle',keys:' ',
    text:'You run by yourself. When the game freezes, press {hit}.',
    cue:'Watch the green circle…',now:'NOW! Press {hit}',
    done:'Nice hit! In a match the game does not freeze. Press {hit} when the shuttle comes to you.'
  },
  {
    title:'Aim it',keys:'d ',side:1,
    text:'Hit it where they are not. Press {right} first, then {hit}.',
    cue:'Get ready to press {right}…',now:'Press {right}, then {hit}',
    done:'Over to the right! {left} aims left. Just {hit} goes straight.'
  },
  {
    title:'Smash it',keys:' ',feed:'Midcourt lift',
    text:'High and short means smash! Same button: {hit} always picks the best shot for you.',
    cue:'Here comes a high one…',now:'SMASH! Press {hit}',
    done:'Boom! Smashes win points.'
  },
  {
    title:'Serve',keys:' ',serve:true,
    text:'Every point starts with a serve. Press {hit}.',
    cue:'Press {hit} to serve',now:'Press {hit} to serve',
    done:'You are ready! Make the shuttle land on their side to score.'
  }
]
const action=k=>k==='space'?' ':k
const phoneNames={hit:'Hit',left:'Left',right:'Right',i:'Clear',j:'Drop',k:'Drive',l:'Smash',net:'Net',short:'Short',backhand:'Backhand'}
const aliases={hit:' ',left:'a',right:'d',net:'j',short:'j'}
const keyOf=k=>action(aliases[k]||k)
const label=k=>touchEnabled()&&phoneNames[k]||keyLabel(keyOf(k))
const format=(s,keys)=>s.replace(/\{(\w+)\}/g,(_,k)=>keys?'\u2039'+label(k)+'\u203a':label(k))
// The same words with every key drawn as a key.
function write(el,s){
  el.replaceChildren(...s.split(/(\{\w+\})/).map(part=>{
    if(!/^\{\w+\}$/.test(part))return part
    const key=document.createElement('kbd')
    key.textContent=label(part.slice(1,-1))
    key.dataset.key=keyOf(part.slice(1,-1))
    return key
  }))
}
const middle=key=>(best[key][0]+best[key][1])/2
export const lessonCount=()=>(preferences.beginner?easyLessons:lessons).length

// The court as one step finds it.
export function court(lesson,easy,lefty=false){
  const g=new Practice(false,()=>{},lesson.feed?{mode:'trainer',shots:[lesson.feed],level:'Easy'}:{})
  g.player.lefty=lefty
  if(lesson.walk)g.lessonTarget={x:1.48,z:g.player.z}
  else if(lesson.serve){
    g.server=0
    g.serve()
  }else g.start()
  g.tutorial=true
  g.beginner=easy
  g.aimDrill=easy?lesson.side||0:Number(!!lesson.side)
  // Start off the spot, so the run to the circle can be seen. Learning a shot
  // starts right on it.
  if(easy&&!lesson.serve){g.player.x=-1.5;g.player.z=5.4}
  else if(lesson.shot&&!lesson.run)Object.assign(g.player,{x:g.guide.x,z:g.guide.z})
  // One shuttle at a time. The next feed waits until the player is ready.
  g.duel=true
  return g
}
export function tutorial({input,sound,swap,restore,unlock,hint}){
  const intro=$('welcome'),card=$('lesson')
  const keypad=new Keypad($('showKeys'),true)
  // While a step is being shown, `ghost` plays it.
  let stage=0,state='off',g,launched=false,stayed=0,frozen=false,ghost=null,after=0
  const course=()=>preferences.beginner?easyLessons:lessons
  const lessonAt=n=>{
    const {phone,...lesson}=course()[n]
    return touchEnabled()?{...lesson,...phone}:lesson
  }
  const active=()=>state!=='off'
  function close(play=false){
    intro.close()
    if(!active())return
    state='off'
    input.clear()
    card.hidden=true
    ghost=null
    watching(false)
    document.body.classList.remove('learning','frozen')
    for(const el of [$('stick'),...$('lanes').children,...$('shots').children])el.classList.remove('point')
    restore(play)
  }
  function watching(on){
    document.body.classList.toggle('showing',on)
    lightControls(new Set())
    $('showKeys').hidden=!on||touchEnabled()
    if(on)keypad.show()
  }
  // Every step is shown once before it is your turn. `first` is a key that was
  // pressed because somebody could not wait.
  function load(n,show=false,first=null){
    intro.close()
    unlock()
    stage=n
    const lesson=lessonAt(n)
    input.clear()
    if(first)input.add(first)
    const easy=preferences.beginner
    // A shot lesson stands still until its first key is down.
    launched=show||easy||!lesson.shot
    stayed=after=0
    frozen=false
    state=show?'demo':'practice'
    g=court(lesson,easy,preferences.lefty)
    // Too soon is not a fault here. The line just starts again.
    const letGo=g.release.bind(g)
    if(lesson.serve&&!easy&&!show)g.release=key=>{
      if(g.phase!=='serve'||key!==g.serviceKey||g.charge>=best[key][0]){letGo(key);return}
      g.serviceKey=null
      g.charge=0
      write($('lessonText'),'A little longer! '+lesson.text)
    }
    g.sound=sound
    ghost=show?new Ghost(g,lesson):null
    watching(show)
    swap(g,!!first)
    card.hidden=false
    document.body.classList.add('learning')
    card.dataset.state=state
    card.dataset.step=String(n+1)
    card.dataset.easy=easy
    card.scrollTop=0
    $('lessonCount').textContent=(show?'Watch first':'Your turn')+' · Step '+(n+1)+' of '+course().length
    $('lessonTitle').textContent=lesson.title
    write($('lessonText'),lesson.text)
    $('lessonProgress').replaceChildren(...course().map((_,j)=>{
      const bar=document.createElement('i')
      if(j<=n)bar.className='filled'
      return bar
    }))
    $('lessonNext').hidden=!show
    $('lessonNext').textContent='Let me try'
    $('lessonSkip').textContent=n===course().length-1?'Finish':'Skip this step'
    $('lessonRetry').textContent='Show me again'
    $('lessonRetry').hidden=$('lessonSkip').hidden=show
    if(card.contains(document.activeElement))document.activeElement.blur()
  }
  // Everything this lesson needs held down until the hit.
  const hands=()=>ghost?ghost.keys:input
  const held=lesson=>hands().has(lesson.shot)&&(!lesson.side||hands().has(lesson.side))
  function holdBar(lesson){
    const bar=$('holdBar')
    bar.hidden=!lesson.shot||state==='passed'
    if(bar.hidden)return
    const done=g.phase==='outgoing',coming=g.phase==='incoming',holding=coming&&held(lesson),stopped=coming&&frozen&&g.shot!==null
    bar.dataset.state=done?'done':holding?'held':stopped?'early':'idle'
    bar.querySelector('b').textContent=done?'Hit! You can let go':holding?'Keep holding…':stopped?'Paused. Hold it again':'Hold until you hit'
    bar.querySelector('i').style.width=(done?100:g.shot!==null?Math.min(100,g.tick/Math.max(1,g.contactTime/dt)*100):0)+'%'
  }
  function result(ok,message){
    input.clear()
    state=ok?'passed':'retry'
    card.dataset.state=state
    card.scrollTop=0
    $('lessonCount').textContent=ok?'✓  Step '+(stage+1)+' done':'Try again'
    write($('lessonText'),message||lessonAt(stage).done)
    $('lessonNext').hidden=false
    $('lessonNext').textContent=!ok?'Try again':stage===course().length-1?'Play a match':'Next'
    $('lessonRetry').textContent='Do it again'
    $('lessonRetry').hidden=!ok
    $('lessonSkip').hidden=ok
  }
  function advance(skip=false){
    if(!skip&&(state==='retry'||state==='demo'))load(stage)
    else if(stage<course().length-1)load(stage+1,true)
    else close(true)
  }
  function press(key){
    if(state==='demo')load(stage,false,key)
    if(state!=='practice')return
    const lesson=lessonAt(stage)
    if(g.beginner){
      if(key!==' '&&!['a','s','d',...aimKeys].includes(key))return
      // Aim first, so the lesson shows what aiming does.
      if(key===' '&&lesson.side&&g.phase==='incoming'&&g.aim.x!==lesson.side){write($('lessonText'),'Press {right} first, then {hit}.');return}
      g.press(key)
      return
    }
    if(lesson.walk&&key in keys||key===' '&&lesson.shot!=='l')return
    if(lesson.shot&&key in keys&&key!==lesson.shot){
      write($('lessonText'),'This one needs {'+lesson.shot+'}. '+lesson.text)
      return
    }
    if(key===lesson.shot||key===lesson.run)launched=true
    g.press(key)
  }
  // The game stands still while it waits for a key, for as long as it takes.
  function waiting(lesson){
    const coming=g.phase==='incoming',left=g.contactTime-g.tick*dt
    if(g.beginner)return coming&&g.shot===null&&left<=.42
    if(lesson.serve)return g.phase==='serve'&&!!g.serviceKey&&g.charge>=middle(g.serviceKey)
    return !!lesson.shot&&coming&&(g.shot===null?left<=.5:!held(lesson))
  }
  function step(){
    if(state==='demo'){
      const {lessonTarget:spot,player:a}=g
      if(g.phase==='rest'||spot&&!ghost.keys.size&&Math.hypot(spot.x-a.x,spot.z-a.z)<.5)after+=dt
      if(after>.9)load(stage)
      else if(g.phase!=='rest')ghost.step()
      return
    }
    if(state!=='practice'||!launched)return
    const lesson=lessonAt(stage)
    if(lesson.serve)g.goal=null
    if(frozen=waiting(lesson))return
    g.step(input)
    if(g.lessonTarget){
      const dx=g.lessonTarget.x-g.player.x,dz=g.lessonTarget.z-g.player.z
      // The circle catches you, so nobody runs straight past it.
      if(stayed||Math.hypot(dx,dz)<.34){stayed+=dt;for(const key of 'wasd')input.delete(key)}
      if(stayed>.5)result(true)
      return
    }
    if(g.phase!=='rest')return
    if(g.fault)result(false,'So close! Let go when the white line is on the bright green.')
    else if(g.p.net||g.p.z>=0)result(false,'It did not make it over the net. '+lesson.text)
    else result(true)
  }
  function update(){
    const lesson=lessonAt(stage)
    holdBar(lesson)
    if(state==='demo'){
      for(const el of $('lessonText').querySelectorAll('kbd'))el.classList.toggle('held',ghost.keys.has(el.dataset.key))
      const {says}=ghost
      hint(after&&!lesson.walk?'Over the net. Now you!':says?says.title+' · '+says.note:'Watch this one')
      $('counter').textContent='Tutorial'
      card.classList.remove('now')
      document.body.classList.remove('frozen')
      $('hit').hidden=true
      if(touchEnabled()){
        lightControls(ghost.keys)
        $('swing').hidden=!g.beginner
        $('lanes').hidden=!g.beginner||!lesson.side
      }else keypad.light(ghost.keys)
      for(const button of $('shots').querySelectorAll('[data-shot]'))button.classList.remove('point')
      $('swing').classList.remove('now')
      $('stick').classList.remove('point')
      return
    }
    const practice=state==='practice',serving=!!lesson.serve&&g.phase==='serve'&&!g.serviceKey
    // Red means it is your turn to press something.
    const ask=practice&&(frozen||!launched||serving||!!lesson.walk&&!stayed&&!input.has('d'))
    for(const el of $('lessonText').querySelectorAll('kbd'))el.classList.toggle('held',practice&&input.has(el.dataset.key))
    const message=practice?frozen?lesson.now:g.phase==='outgoing'||stayed?'':g.beginner||ask?lesson.cue:lesson.serve?'Wait for the bright green…':lesson.shot&&held(lesson)?'Keep holding…':lesson.run?'Run to the green circle…':lesson.cue:
      state==='retry'?'Press Enter to try again':stage===course().length-1?'Press Enter to play':'Press Enter to continue'
    hint(touchEnabled()&&!practice?'':format(message,!touchEnabled()))
    $('counter').textContent='Tutorial'
    card.classList.toggle('now',ask)
    document.body.classList.toggle('frozen',ask)
    $('stick').classList.toggle('point',ask&&!g.beginner&&(!!lesson.walk||!!lesson.run&&!launched||!!lesson.side&&!input.has(lesson.side)))
    if(g.beginner){
      // Point at one button at a time.
      const aim=frozen&&lesson.side&&g.aim.x!==lesson.side
      $('swing').hidden=!practice
      $('swing').classList.toggle('now',!aim&&(frozen||g.phase==='serve'&&!g.serviceKey))
      $('lanes').children[2].classList.toggle('point',!!aim)
      $('lanes').hidden=!lesson.side||g.phase!=='incoming'||!practice
    }
    $('hit').hidden=true
    for(const key in keys){
      const button=$('shots').querySelector('[data-shot='+key+']')
      if(!practice||g.beginner||lesson.walk||lesson.shot&&key!==lesson.shot)button.disabled=true
      button.classList.toggle('point',ask&&!g.beginner&&key===(lesson.shot||lesson.shotName)&&!input.has(key)&&!(lesson.run&&!launched))
    }
  }
  $('lessonNext').onclick=()=>advance()
  $('lessonSkip').onclick=()=>advance(true)
  $('lessonExit').onclick=()=>close()
  $('lessonRetry').onclick=()=>load(stage,state==='practice')
  return {
    get active(){return active()},
    get intro(){return intro.open},
    // Whether a step is being shown, and how fast time goes in it.
    get showing(){return state==='demo'},
    get rate(){return (g.phase==='serve'||g.phase==='ready'?.85:g.phase==='incoming'?.66:1.15)*(ghost?ghost.pace:1)},
    begin(){if(state==='demo')load(stage)},
    open(){load(0,true)},
    step,press,update,
    down(e){
      if(intro.open){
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
