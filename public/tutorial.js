import {touchEnabled} from './touch.js'
import {Practice,keys,aimKeys} from './practice.js'
import {keyLabel,actionFor,preferences} from './controls.js'
import {dt} from './physics.js'

const $=id=>document.getElementById(id)
// Advanced lessons, one instruction at a time.
const lessons=[
  {
    title:'Stand in the circle',keys:'wasd',
    text:'You are the player at the bottom. Hold {d} to walk into the green circle, then stop there.',
    cue:'Follow the arrow into the green circle.',
    done:'The green circle is always the best spot to hit from. When it moves, move with it and stay inside.'
  },
  {
    title:'Serve',keys:'ji',
    text:'Hold {j}. Let go when the white line is inside the green.',
    cue:'Hold {j}, then let go in the green.',
    done:'In! Every point starts with a serve. {j} serves short, {i} serves high.'
  },
  {
    title:'Aim a clear',keys:'id',shot:'i',
    text:'Hold {i} and {d} together. Keep holding until you hit the shuttle.',
    cue:'Keep holding {i} and {d}. You swing by yourself.',
    done:'Deep to the right! Every shot works like this. Hold it, aim, hit, let go.'
  },
  {
    title:'Play a drop',keys:'j',shot:'j',
    text:'Hold {j} until you hit. The shuttle lands just over the net.',
    cue:'Keep holding {j} until you hit it.',
    done:'Short and soft. Use it when your opponent is far back.'
  },
  {
    title:'Drive it flat',keys:'k',shot:'k',
    text:'Hold {k} until you hit. The shuttle flies flat and fast.',
    cue:'Keep holding {k} until you hit it.',
    done:'That is a drive. Hold {a} or {d} too if you want to aim it.'
  },
  {
    title:'Run to a short one',keys:'wj',shot:'j',
    text:'This one lands near the net. Run to the green circle with {w}, then hold {j}.',
    cue:'{w} first, then hold {j}.',
    done:'You got there! Watch for the green circle and run to it early.'
  },
  {
    title:'Smash',keys:'l ',shot:'l',
    text:'Hold {l} until you hit. Tap {space} as well to jump.',
    cue:'Keep holding {l} until you hit it.',
    done:'Smash when the shuttle is high. It uses stamina, so do not smash everything. First to 21 wins!'
  }
]
const phoneLessons=[
  ['Push the left stick right to walk into the green circle, then let go.','Follow the arrow into the green circle.'],
  ['Hold Short. Lift your thumb when the white line is inside the green.','Hold Short, then let go in the green.'],
  ['Hold Clear and push the stick right. Keep both thumbs down until you hit.','Keep both thumbs down until you hit.'],
  ['Hold Drop until you hit. The shuttle lands just over the net.','Keep holding Drop until the hit.'],
  ['Hold Drive until you hit. The shuttle flies flat and fast.','Keep holding Drive until the hit.'],
  ['This one lands near the net. Push the stick up to the green circle, then hold Net.','Run first, then keep holding Net.'],
  ['Hold Smash until you hit. Swipe up from Smash to jump.','Keep holding Smash until the hit.']
]
// Beginner lessons. The game freezes at the moment to press, so nobody is late.
const easyLessons=[
  {
    title:'Hit the shuttle',keys:' ',
    text:'The green circle is the best spot to hit from. You run there by yourself. When the game freezes, press {hit}.',
    cue:'Watch the green circle…',now:'NOW! Press {hit}',
    done:'Nice hit! In a match the game does not freeze. Press {hit} when the shuttle comes to your side.'
  },
  {
    title:'Aim it',keys:'d ',side:1,
    text:'Hit it where your opponent is not. Press {right} first, then {hit}. The yellow circle shows where it will land.',
    cue:'Get ready to press {right}…',now:'Press {right}, then {hit}',
    done:'Over to the right! {left} aims left. No key means straight.'
  },
  {
    title:'Smash it',keys:' ',feed:'Midcourt lift',
    text:'High and short means smash! Same button. {hit} picks the best shot for you every time.',
    cue:'Here comes a high one…',now:'SMASH! Press {hit}',
    done:'Boom! Smashes win points. Want to choose yourself? Use Drop, Smash or Clear next to {hit}.'
  },
  {
    title:'Serve',keys:' ',serve:true,
    text:'Every point starts with a serve. Press {hit}.',
    cue:'Press {hit} to serve',now:'Press {hit} to serve',
    done:'You are ready! Make the shuttle land on their side to score. First to 21 wins.'
  }
]
const action=k=>k==='space'?' ':k
const phoneNames={hit:'Hit',left:'Left',right:'Right'},aliases={hit:' ',left:'a',right:'d'}
const label=k=>touchEnabled()&&phoneNames[k]||keyLabel(action(aliases[k]||k))
const format=(s,keys)=>s.replace(/\{(\w+)\}/g,(_,k)=>keys?'\u2039'+label(k)+'\u203a':label(k))
// The same words with every key drawn as a key.
function write(el,s){
  el.replaceChildren(...s.split(/(\{\w+\})/).map(part=>{
    if(!/^\{\w+\}$/.test(part))return part
    const key=document.createElement('kbd')
    key.textContent=label(part.slice(1,-1))
    return key
  }))
}

export function tutorial({input,sound,swap,restore,unlock,hint}){
  const intro=$('welcome'),card=$('lesson')
  let stage=0,state='off',g,launched=false,forward=false,early=false,stayed=0,frozen=false
  const course=()=>preferences.beginner?easyLessons:lessons
  const lessonAt=n=>{
    if(preferences.beginner||!touchEnabled())return course()[n]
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
    document.body.classList.remove('learning','frozen')
    $('lanes').children[2].classList.remove('point')
    restore(play)
  }
  function load(n){
    intro.close()
    unlock()
    stage=n
    const lesson=lessonAt(n)
    input.clear()
    forward=false
    const easy=preferences.beginner
    launched=easy||n<2
    stayed=0
    frozen=false
    early=false
    state='practice'
    g=new Practice(false,()=>{},lesson.feed?{mode:'trainer',shots:[lesson.feed],level:'Easy'}:!easy&&n===5?{mode:'trainer',shots:['Drop'],level:'Easy'}:{})
    if(!easy&&n===0)g.lessonTarget={x:1.48,z:g.player.z}
    else if(easy?lesson.serve:n===1){
      g.server=0
      g.serve()
    }else g.start()
    g.tutorial=true
    g.beginner=easy
    g.aimDrill=easy?lesson.side||0:n===2?1:0
    // Start off the spot, so the run to the circle can be seen.
    if(easy&&!lesson.serve){g.player.x=-1.5;g.player.z=5.4}
    g.sound=sound
    // One shuttle at a time. The next feed waits until the player is ready.
    g.duel=true
    swap(g)
    card.hidden=false
    document.body.classList.add('learning')
    card.dataset.state=state
    card.dataset.step=String(n+1)
    card.dataset.easy=easy
    card.scrollTop=0
    $('lessonCount').textContent='STEP '+(n+1)+' OF '+course().length
    $('lessonTitle').textContent=lesson.title
    write($('lessonText'),lesson.text)
    const demo=$('aimLesson')
    demo.hidden=true
    $('lessonKeys').replaceChildren(...Array.from(lesson.keys,key=>{
      const el=document.createElement('kbd')
      el.textContent=keyLabel(key)
      el.dataset.key=key
      return el
    }))
    $('lessonProgress').replaceChildren(...course().map((_,j)=>{
      const bar=document.createElement('i')
      if(j<=n)bar.className='filled'
      return bar
    }))
    $('lessonNext').hidden=true
    $('lessonSkip').textContent=n===course().length-1?'Finish':'Skip this step'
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
    $('lessonCount').textContent=ok?'✓  STEP '+(stage+1)+' DONE':'TRY AGAIN'
    if(touchEnabled()&&!g.beginner&&!early){
      if(ok&&stage===5)message='You reached it! Steer left or right while holding Net to place your return.'
      if(!ok&&stage===2)message='Try again. Hold Clear, then push the stick right until contact.'
      if(!ok&&stage===5)message='Push the stick up first, then hold Net while running forward.'
    }
    $('aimLesson').hidden=true
    write($('lessonText'),message||lessonAt(stage).done)
    $('lessonNext').hidden=false
    $('lessonNext').textContent=!ok?'Try again':stage===course().length-1?'Play a match':'Next'
    $('lessonRetry').hidden=!ok
    $('lessonSkip').hidden=ok
  }
  function advance(skip=false){
    if(!skip&&state==='retry')load(stage)
    else if(stage<course().length-1)load(stage+1)
    else close(true)
  }
  function press(key){
    if(state!=='practice')return
    const lesson=lessonAt(stage)
    if(g.beginner){
      if(key!==' '&&!['a','s','d',...aimKeys].includes(key))return
      // Aim first, so the lesson shows what aiming does.
      if(key===' '&&lesson.side&&g.phase==='incoming'&&g.aim.x!==lesson.side){write($('lessonText'),'Press {right} first, then {hit}.');return}
      g.press(key)
      return
    }
    if(stage===0&&key in keys)return
    if(stage===5&&key==='w'){forward=true;launched=true}
    if(lesson.shot&&key in keys&&key!==lesson.shot){
      write($('lessonText'),'Try {'+lesson.shot+'} for this shot. '+lesson.text)
      return
    }
    if(key===' '&&stage!==6)return
    if(key===lesson.shot)launched=true
    g.press(key)
  }
  function step(){
    if(state!=='practice'||!launched)return
    const lesson=lessonAt(stage),{shot}=lesson
    if(lesson.serve||!g.beginner&&stage===1)g.goal=null
    // Wait for the press at the best moment, for as long as it takes.
    frozen=!!g.beginner&&g.phase==='incoming'&&g.shot===null&&g.contactTime-g.tick*dt<=.42
    if(frozen)return
    if(shot&&g.phase==='incoming'&&g.shot!==null&&!input.has(shot)){letGo();return}
    g.step(input)
    if(g.lessonTarget){
      const dx=g.lessonTarget.x-g.player.x,dz=g.lessonTarget.z-g.player.z
      // The circle catches you, so nobody runs straight past it.
      if(stayed||Math.hypot(dx,dz)<.34){stayed+=dt;for(const key of 'wasd')input.delete(key)}
      if(stayed>.5)result(true)
      return
    }
    if(g.phase!=='rest')return
    if(g.fault){
      result(false,g.fault==='Net'||g.fault==='Short'?'Too early. Keep holding until the white line enters green.':'Too late. Release as soon as the white line enters green.')
    }else if(g.p.net||g.p.z>=0)result(false,'The shuttle didn’t clear the net. '+lessonAt(stage).text)
    else if(g.beginner)result(true)
    else if(stage===2&&g.p.x<1.2)result(false,'Your clear went '+(g.p.x<0?'left':'straight')+'. Hold {i} with {d} until the racket hits.')
    else if(stage===5&&!forward)result(false,'Nice touch. This time, start the chase with {w} before adding {j}.')
    else result(true)
  }
  function update(){
    const lesson=lessonAt(stage)
    holdBar(lesson)
    for(const el of $('lessonKeys').children)el.classList.toggle('held',input.has(el.dataset.key))
    const message=state==='practice'?(frozen?lesson.now:!g.beginner&&stage===1&&g.serviceKey?'Let go in the green':g.beginner&&g.phase==='outgoing'?'':lesson.cue):
      state==='retry'?'Press Enter to retry':stage===course().length-1?'Press Enter to play':'Press Enter to continue'
    hint(touchEnabled()&&state!=='practice'?'':format(message,!touchEnabled()))
    $('counter').textContent='Tutorial'
    card.classList.toggle('now',frozen)
    document.body.classList.toggle('frozen',frozen)
    if(g.beginner){
      // Point at one button at a time.
      const aim=frozen&&lesson.side&&g.aim.x!==lesson.side
      $('swing').hidden=state!=='practice'
      $('swing').classList.toggle('now',!aim&&(frozen||g.phase==='serve'&&!g.serviceKey))
      $('lanes').children[2].classList.toggle('point',!!aim)
      $('lanes').hidden=!lesson.side||g.phase!=='incoming'||state!=='practice'
    }
    $('hit').hidden=true
    for(const key in keys){
      const button=$('shots').children[Object.keys(keys).indexOf(key)]
      if(state!=='practice'||g.beginner||stage===0||lesson.shot&&key!==lesson.shot)button.disabled=true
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
