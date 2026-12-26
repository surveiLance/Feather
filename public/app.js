import {courtLayout,applyTouch,touchControls,touchEnabled,touchHint} from './touch.js'
import {tutorial} from './tutorial.js'
import {zones} from './service.js'
import {friends,lobby} from './friends.js'
import {kits,kitReady} from './kits.js'
import {modes,levels,drills,about,levelNotes} from './modes.js'
import {actionFor,keyLabel,preferences} from './controls.js'
import {drawPortrait,playStyle,openSettings,settings,setupKey,rules,saveRules} from './setup.js'
import {unlock,sound as courtSound,mute,shout} from './court-audio.js'
import {smashShout} from './crowd.js'
import {shots,dt,fatigueLimit,smashLimit} from './physics.js'
import {ready,resize,draw,drawReplay} from './arena.js'
import {Replay} from './replay.js'
import {Practice,keys,aimKeys,bestShot} from './practice.js'
import {SoloDoubles} from './doubles.js'
import {castGame,castPicker} from './cast.js'
import {results} from './results.js'
import {names,scoreboard,suggest,chance,leaving} from './scoreboard.js'
import {cheers,sorrows} from './celebrate.js'
import {warmups,repChoices,readWarm} from './warmup.js'
const $=id=>document.getElementById(id)
const court=$('arena'),ctx=court.getContext('2d')
applyTouch()
// The stand shouts on smashes in real rallies. Lessons and warm-ups stay quiet.
let rallyHits=0,lastHit=0
function sound(...args){
  courtSound(...args)
  const [kind,power=1,,stroke=0,,,jumped]=args
  if(kind!=='hit')return
  const now=performance.now()
  if(now-lastHit>3000)rallyHits=0
  lastHit=now
  rallyHits++
  if(!coach.active&&!game?.warm&&!game?.trainer)shout(smashShout(stroke,power,rallyHits,jumped))
}
$('full').hidden=false
// 1x is the pace of online matches. The simulation itself runs a little faster.
const speeds=[1,1.2,.6,.8],normal=.85
const input=new Set()
let speed=0,paused=false,last=0,accumulator=0,game=createGame()
const buttons=[]
const home=$('welcome'),modeSelect=$('soloMode'),levelSelect=$('soloLevel')
const pick={mode:rules.mode,level:rules.level,partner:rules.partner,warm:readWarm(rules.warm)}
const gameButtons=[...$('gamePick').children]
for(const value of drills)modeSelect.add(new Option(modes[value],value))
for(const level of Object.keys(levels)){
  const b=document.createElement('button')
  b.value=b.textContent=level
  b.onclick=()=>{pick.level=level;showPick()}
  levelSelect.append(b)
  const mate=b.cloneNode(true)
  mate.onclick=()=>{pick.partner=level;showPick()}
  $('partnerLevel').append(mate)
}
gameButtons.forEach(b=>b.onclick=()=>{
  pick.mode=b.value==='practice'?modeSelect.value:b.value
  showPick()
})
modeSelect.onchange=()=>{pick.mode=modeSelect.value;showPick()}
// Tap shots to build a warm-up. The number shows when each one is played.
for(const [id,{name}] of Object.entries(warmups)){
  const b=document.createElement('button')
  b.value=id
  b.innerHTML='<i></i>'+name
  b.onclick=()=>{
    const {list}=pick.warm
    if(!list.includes(id))list.push(id)
    else if(list.length>1)list.splice(list.indexOf(id),1)
    showPick()
  }
  $('warmList').append(b)
}
;[...$('warmOrder').children].forEach((b,i)=>b.onclick=()=>{pick.warm.mixed=i===1;showPick()})
for(const reps of repChoices){
  const b=document.createElement('button')
  b.value=reps
  b.textContent='×'+reps
  b.setAttribute('aria-label',reps+' shots each')
  b.onclick=()=>{pick.warm.reps=reps;showPick()}
  $('warmReps').append(b)
}
function showWarm(){
  const {list,reps,mixed}=pick.warm
  $('warmPick').hidden=pick.mode!=='warmup'
  for(const b of $('warmList').children){
    const at=list.indexOf(b.value)
    b.setAttribute('aria-pressed',at>=0)
    b.firstChild.textContent=at<0?'+':mixed?'✓':at+1
  }
  ;[...$('warmOrder').children].forEach((b,i)=>b.setAttribute('aria-pressed',mixed===(i===1)))
  for(const b of $('warmReps').children)b.setAttribute('aria-pressed',Number(b.value)===reps)
  $('warmNote').textContent=mixed?'Tap the shots to include. They come in a random order.':'Tap shots off and on to set your own order.'
}
// The same drills stay on screen during play, so you can switch any time.
const drillButtons=Object.fromEntries([...Object.entries(warmups).map(([id,d])=>[id,d.name]),['mixed','Mixed']].map(([id,name])=>{
  const b=document.createElement('button')
  b.innerHTML='<b>'+name+'</b><small></small>'
  b.onclick=()=>{
    b.blur()
    if(!game.warm)return
    game.warm.go(id)
    if(paused)pause()
    if(game.phase==='ready')game.start()
    hud()
  }
  $('drillBar').append(b)
  return [id,b]
}))
function drillBar(){
  const warm=!coach.active&&game.warm
  $('drillPanel').hidden=!warm
  document.body.classList.toggle('warming',!!warm)
  if(!warm)return
  for(const [id,b] of Object.entries(drillButtons)){
    const active=id==='mixed'?warm.mixed:warm.id===id
    const n=warm.counts[id]
    const text=id==='mixed'?'':n>=warm.reps?'✓':n+'/'+warm.reps
    const note=b.lastChild
    if(note.textContent!==text)note.textContent=text
    b.classList.toggle('done',n>=warm.reps)
    if(b.ariaPressed!==String(active))b.setAttribute('aria-pressed',active)
    b.classList.toggle('live',warm.mixed&&warm.id===id)
  }
  // The one thing to do right now, in big letters.
  const live=warmups[warm.live||warm.id],id=warm.live||warm.id
  const [tag,name,how,dots,next]=$('drillNow').children
  const put=(e,text)=>{if(e.textContent!==text)e.textContent=text}
  const n=Math.min(warm.reps,warm.counts[id])
  put(tag,warm.mixed?(warm.done?'All done · Mixed':'Mixed · Do this now'):'Do this now')
  put(name,live.ask)
  put(how.firstChild,keyLabel(Object.keys(keys).find(k=>keys[k]===live.shot)))
  how.firstChild.hidden=touchEnabled()
  put(how.lastChild,live.tip.split('. ').at(-1).replace(/\.$/,''))
  if(dots.childElementCount!==warm.reps)dots.replaceChildren(...Array.from({length:warm.reps},()=>document.createElement('s')))
  for(const [i,dot] of [...dots.children].entries())dot.classList.toggle('on',i<n)
  dots.hidden=warm.mixed
  const after=warm.next
  put(next,warm.mixed?'Random order':after?n+' of '+warm.reps+' · Then '+warmups[after].name:n+' of '+warm.reps+' · Then mixed')
}
const showCast=castPicker(()=>showPick())
function showPick(){
  showWarm()
  showCast(pick.mode)
  const practice=drills.includes(pick.mode)
  if(practice)modeSelect.value=pick.mode
  for(const b of gameButtons)b.setAttribute('aria-pressed',b.value===(practice?'practice':pick.mode))
  for(const b of levelSelect.children)b.setAttribute('aria-pressed',b.value===pick.level)
  const pair=pick.mode==='doubles'
  $('levelPick').classList.toggle('two',pair)
  $('partnerPick').hidden=!pair
  for(const b of $('partnerLevel').children)b.setAttribute('aria-pressed',b.value===pick.partner)
  $('drillPick').hidden=!practice
  $('levelPick').hidden=pick.mode==='footwork'
  $('gameInfo').textContent=about[pick.mode]
  $('levelNote').textContent=pair?'Opponents level':pick.mode==='warmup'?'Partner speed':'Bot difficulty · '+levelNotes[pick.level]
  // Once a different game is picked, starting it becomes the main button.
  const playing=!$('resumeSolo').hidden
  const changed=playing&&(pick.mode!==rules.mode||pick.level!==rules.level&&pick.mode!=='footwork'||pair&&pick.partner!==rules.partner||
    pick.mode==='warmup'&&JSON.stringify(pick.warm)!==JSON.stringify(rules.warm))
  home.classList.toggle('changed',changed)
  $('resumeSolo').textContent=(changed?'Back to ':'Resume ')+modes[rules.mode]+(game.match?'  '+game.score.join(' – '):'')
  $('playSolo').querySelector('span').textContent=!playing?'Play '+modes[pick.mode]:
    !changed?'Restart '+modes[pick.mode]:
    pick.mode!==rules.mode?'Switch to '+modes[pick.mode]:
    pair?'Start with these bots':pick.level!==rules.level?'Start on '+pick.level:'Start this warm-up'
}
function refreshMenu(){
  const skin=preferences.skins[0]
  $('kitName').textContent=kits[skin].name
  kitReady.then(()=>drawPortrait($('portrait'),skin,preferences.rackets[0]))
  $('resumeSolo').hidden=['ready','over'].includes(game.phase)
  showPick()
  playStyle('welcomeStyle','welcomeHelp',preferences,()=>{
    game.beginner=preferences.beginner
    if(game.beginner&&!game.warm&&game.shot===1)game.shot=null
    game.stamina=stamina()&&!game.warm
    if(!game.stamina)game.energy=100
    refreshBindings()
    try{localStorage.setItem('feather.prefs',JSON.stringify(preferences))}catch{}
  })
}
function showMenu(){
  input.clear()
  touch.reset()
  Object.assign(pick,{mode:rules.mode,level:rules.level,partner:rules.partner,warm:readWarm(rules.warm)})
  refreshMenu()
  home.showModal()
  $($('resumeSolo').hidden?'playSolo':'resumeSolo').focus()
}
$('menu').onclick=showMenu
// Someone who has never been here is asked once whether to start with a lesson.
let newcomer=false
try{newcomer=!['prefs','rules','seen'].some(k=>localStorage.getItem('feather.'+k))}catch{}
$('first').onclose=()=>{try{localStorage.setItem('feather.seen','1')}catch{}}
$('firstNo').onclick=()=>$('first').close()
$('firstYes').onclick=()=>{$('first').close();coach.open()}
$('chooseKit').onclick=()=>openSettings()
$('homeSettings').onclick=()=>openSettings(true)
$('multi').onclick=()=>room.open()
$('resumeSolo').onclick=()=>{
  home.close()
  if(paused)pause()
}
$('playSolo').onclick=()=>{
  unlock()
  saveRules({...rules,...structuredClone(pick)})
  home.close()
  game=createGame()
  start()
  hud()
}
let solo,saved
const coach=tutorial({
  input,sound,unlock,hint:t=>showHint(t),
  swap(next){
    touch.reset()
    if(!saved)saved={game,paused}
    if(paused)pause()
    game=next
    accumulator=0
    hud()
    draw(ctx,game)
  },
  restore(play){
    touch.reset()
    const previous=saved
    game=previous.game
    saved=null
    accumulator=0
    if(previous.paused&&!play)pause()
    if(play&&game.phase==='ready')game.start()
    hud()
    draw(ctx,game)
  }
})
$('learn').onclick=()=>coach.open()
function onlineControls(on){
  touch.reset()
  input.clear()
  for(const id of ['mode','setup','pause','speed','learn','menu'])$(id).disabled=on
  document.body.classList.toggle('online',on)
  $('friends').textContent=on?'Leave room':'Friends'
  $('speed').textContent=(on?1:speeds[speed])+'×'
}
const room=friends({
  begin(){
    home.close()
    if(!solo)solo=game
    if(paused)pause()
    onlineControls(true)
  },
  rematch(m){end.waiting(m)},
  frame(state){
    game=state
    for(const args of state.events)sound(...args)
    hud()
    if(state.countdown)showHint('Starting in '+state.countdown)
  },
  net(text){
    label('net',text)
    $('net').hidden=!text
  },
  end(){
    game=solo
    solo=null
    onlineControls(false)
    $('hit').dataset.ready=''
    hud()
  }
})
$('friends').onclick=()=>{
  if(room.active)room.leave()
  else{input.clear();room.open()}
}
window.addEventListener('pointerdown',unlock)
// One less thing to watch while learning. Online the host decides.
function stamina(){return preferences.aids.stamina&&!preferences.beginner}
function createGame(){
  $('mode').firstChild.textContent=modes[rules.mode]+' '
  const [foe,partner,second]=castGame(preferences.cast,preferences.skins[0],rules.mode)
  preferences.skins[1]=foe
  if(rules.mode==='doubles')return new SoloDoubles(rules,sound,preferences,{
    cast:[partner,second],gear:[partner,second].map((skin,i)=>preferences.gear[i]>=0?preferences.gear[i]:kits[skin].racket),
    stamina:stamina(),beginner:preferences.beginner,moveAssist:touchEnabled()&&preferences.touch.assist
  })
  const next=new Practice(rules.mode==='rally',sound,rules)
  next.stamina=stamina()&&!next.warm
  next.beginner=preferences.beginner
  next.moveAssist=touchEnabled()&&preferences.touch.assist
  return next
}
$('mode').onclick=()=>{input.clear();openSettings(true)}
// Between points C, V and B celebrate a point won or mourn one lost. A key you gave to a shot keeps its shot.
const reactions=()=>game.server?sorrows:cheers
function celebrate(key){
  const id=reactions()[key]?.id
  if(!id)return
  if(paused||coach.active)return
  if(room.active)room.cheer(id)
  else game.cheer?.(id)
}
let offered
function offer(){
  const set=reactions()
  if(set===offered)return
  offered=set
  $('cheers').replaceChildren(...Object.entries(set).map(([key,{name}])=>{
    const b=document.createElement('button')
    b.innerHTML='<kbd>'+key.toUpperCase()+'</kbd>'+name
    b.onclick=()=>{b.blur();celebrate(key)}
    return b
  }))
  $('cheers').setAttribute('aria-label',set===cheers?'Celebrate':'React')
}
$('sound').onclick=()=>{
  const off=mute()
  $('waves').setAttribute('d',off?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14')
  $('sound').title=off?'Enable sound (M)':'Mute sound (M)'
  $('sound').setAttribute('aria-label',$('sound').title)
}
const touch=touchControls({
  blocked:()=>paused||end.open||settings.open||lobby.open||coach.intro,
  press(key){
    input.add(key)
    if(coach.active)coach.press(key)
    else if(room.active)room.press(key,true)
    else game.press(key)
  },
  release(key){
    if(!input.delete(key))return
    if(room.active)room.press(key,false)
    else game.release(key)
  }
})
for(const [key,i] of Object.entries(keys)){
  const b=document.createElement('button')
  b.innerHTML='<kbd></kbd><span><b>'+shots[i].name+'</b><small></small></span>'
  touch.bindShot(b,key)
  b.onclick=e=>{
    if(coach.active||e.detail||paused||game.phase==='serve')return
    if(room.active){room.press(key,true);room.press(key,false)}
    else game.press(key)
  }
  $('shots').append(b)
  buttons[i]=b
}
touch.bindShot($('swing'),' ')
const lanes=Array.from($('lanes').children)
lanes.forEach((button,i)=>{
  // Two thumbs at once never make a click, so answer the touch itself.
  button.onpointerdown=()=>{
    if(paused||!game.beginner||game.phase!=='incoming')return
    const key=aimKeys[i]
    if(room.active){room.press(key,true);room.press(key,false)}
    else game.press(key)
    button.blur()
  }
})
const shotNotes={Drop:'Soft, short',Drive:'Flat, fast',Smash:'Hard, down',Clear:'High, deep',Net:'Just over',Block:'Soft, short',Lift:'High, deep',Short:'Low, short',High:'High, deep'}
const moveKeys=()=>['w','a','s','d'].map(keyLabel).join('')
function refreshBindings(){
  lanes.forEach((b,i)=>b.querySelector('kbd').textContent=keyLabel('asd'[i]))
  $('swing').querySelector('kbd').textContent=keyLabel(' ')
  for(const [key,i] of Object.entries(keys))buttons[i].querySelector('kbd').textContent=keyLabel(key)
  court.setAttribute('aria-label',touchEnabled()?'Left stick to move and aim. Tap a shot or swipe up on Smash to jump.':'Move and aim with '+moveKeys()+'. '+Object.entries(keys).filter(([k])=>!game.beginner||k!=='k').map(([key,i])=>keyLabel(key)+' for '+shots[i].name).join(', '))
}
refreshBindings()
$('setup').onclick=()=>{
  input.clear()
  openSettings()
}
settings.addEventListener('apply',()=>{
  if(JSON.stringify(game.rules)!==JSON.stringify(rules)){
    if(paused)pause()
    game=createGame()
    Object.assign(pick,{mode:rules.mode,level:rules.level,partner:rules.partner})
  }
  touch.reset()
  applyTouch()
  resize(court)
  if(preferences.beginner&&!game.beginner&&!game.warm&&game.shot===1)game.shot=null
  game.beginner=preferences.beginner
  game.moveAssist=touchEnabled()&&preferences.touch.assist
  game.stamina=stamina()&&!game.warm
  if(!game.stamina)game.energy=100
  refreshBindings()
})
settings.onclose=()=>{
  if(home.open)refreshMenu()
  input.clear()
  refreshBindings()
  hud()
  draw(ctx,game)
  $('setup').blur()
}
function pause(){
  input.clear()
  touch.reset()
  paused=!paused
  document.body.classList.toggle('paused',paused)
  $('pause').querySelector('path').setAttribute('d',paused?'M7 5L18 12 7 19Z':'M8 5v14M16 5v14')
  $('pause').title=paused?'Resume (P)':'Pause (P)'
  $('pause').setAttribute('aria-label',paused?'Resume':'Pause')
  $('overlay').hidden=!paused
}
$('speed').onclick=()=>{
  speed=(speed+1)%speeds.length
  $('speed').textContent=speeds[speed]+'×'
}
$('pause').onclick=pause
function focusMode(on){
  document.body.classList.toggle('focusPlay',on)
  $('full').setAttribute('aria-label',on?'Exit full court':'Fullscreen')
  resize(court)
}
function layoutCourt(){
  courtLayout()
  resize(court)
  draw(ctx,game)
}
matchMedia('(orientation:portrait)').addEventListener('change',layoutCourt)
document.addEventListener('fullscreenchange',()=>{
  focusMode(false)
  layoutCourt()
})
$('full').onclick=async()=>{
  if(document.fullscreenElement){await document.exitFullscreen();return}
  if(document.body.classList.contains('sideways')){
    courtLayout(false)
    layoutCourt()
    return
  }
  if(document.body.classList.contains('focusPlay')){focusMode(false);return}
  try{await document.documentElement.requestFullscreen()}
  catch{focusMode(true)}
}
$('wide').onclick=()=>{
  courtLayout(true)
  layoutCourt()
}
$('dismissTip').onclick=()=>$('rotateTip').hidden=true
function start(){
  if(room.active){if(game.phase==='over')room.rematch();return}
  if(paused)pause()
  if(game.phase!=='ready')game=createGame()
  game.start()
}
$('hit').onclick=start
const replay=new Replay()
const calm=matchMedia('(prefers-reduced-motion:reduce)')
$('skipReplay').onclick=e=>{e.currentTarget.blur();replay.stop();showReplay(null)}
function showReplay(view){
  const on=!!view
  if($('replay').hidden===on){
    $('replay').hidden=!on
    document.body.classList.toggle('replaying',on)
  }
  if(!on)return
  $('replay').querySelector('s').style.width=Math.round(view.done*100)+'%'
  const title=$('replay').querySelector('em')
  if(title.textContent!==view.clip.title)title.textContent=view.clip.title
}
// A small prompt offers a replay after every point. Against bots it plays at
// once. Online the others get to answer, because the next serve waits for it.
let answered=0,watched=0,finished=0,shownAt=0
const canVote=()=>room.active?game.poll?.stage==='vote'&&game.poll.mine===undefined&&answered!==game.poll.id:
  !coach.active&&!paused&&preferences.aids.replay&&replay.offer(game,shownAt)
function castVote(say){
  if(!canVote())return
  if(!room.active){
    if(say==='yes')replay.play(game,performance.now())
    else replay.ready=null
    return
  }
  answered=game.poll.id
  room.vote(say)
}
for(const b of $('poll').querySelectorAll('button'))b.onclick=()=>{b.blur();castVote(b.value)}
function showPoll(ms){
  shownAt=ms
  const poll=room.active&&game.poll||null,box=$('poll')
  // A new match counts its votes from one again.
  if(!poll)answered=watched=finished=0
  // Replays switched off here count as a no.
  if(room.active&&!preferences.aids.replay)castVote('no')
  const mine=canVote(),asked=poll?.yes>0
  const open=preferences.aids.replay&&(mine||poll?.stage==='vote'&&asked)
  if(box.hidden===open)box.hidden=!open
  if(!open)return
  const [yes,no]=box.querySelectorAll('button')
  yes.hidden=!mine
  no.hidden=!mine||!asked
  const text=!mine?'Asking the others · '+poll.voted+' of '+poll.count:asked?(poll.count>2?poll.yes+' of '+poll.count+' want a replay':'Your friend wants a replay'):'See that again?'
  const note=box.querySelector('span')
  if(note.textContent!==text)note.textContent=text
  box.classList.toggle('asked',!!asked)
  box.querySelector('s').style.width=Math.min(100,(poll?poll.left/(asked?4:2.8):(game.match?.wait??game.wait??0)/3.3)*100)+'%'
}
// Start the replay the room asked for, and tell the room when we are done.
function watchTogether(ms){
  const poll=game.poll
  if(poll?.stage!=='play'){if(replay.active&&game.phase==='rest')replay.stop();return}
  if(watched!==poll.id){
    watched=poll.id
    if(preferences.aids.replay)replay.play(game,ms)
  }
  if(!replay.active&&finished!==poll.id){finished=poll.id;room.vote('done')}
}
// Draws the replay when one is running. False means draw the game as usual.
let filming=null
function replaying(ms){
  if(coach.active){replay.clear();showReplay(null);return false}
  const source=room.active?room:game
  if(source!==filming){filming=source;replay.clear()}
  replay.record(game,ms,preferences.aids.replay)
  if(room.active)watchTogether(ms)
  const view=replay.active?replay.view(ms):null
  showReplay(view)
  if(!view)return false
  const {hit}=view
  if(hit)sound('hit',hit.power,false,hit.stroke,hit.x,hit.y,hit.air)
  drawReplay(ctx,view.game,view,calm.matches)
  return true
}
const end=results({
  levels:Object.keys(levels),level:()=>rules.level,
  setLevel:level=>saveRules({...rules,level}),
  rematch:start,
  solo:[['Change player',()=>openSettings()],['Change game',showMenu],['Settings',()=>openSettings(true)]],
  online:[['Switch teams',()=>room.regroup('line')],['Change player',()=>room.regroup('look')],
    ['Match settings',()=>room.regroup('match')],['Leave room',()=>room.leave()]]
})
window.onkeydown=e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(lobby.open)return
  if(settings.open){setupKey(e);return}
  if(coach.down(e))return
  const key=e.key.toLowerCase()
  if(canVote()&&(key==='y'||key==='n')){
    e.preventDefault()
    castVote(key==='y'?'yes':'no')
    return
  }
  if(replay.active&&[' ','enter','escape'].includes(key)){
    e.preventDefault()
    if(!e.repeat)$('skipReplay').click()
    return
  }
  if(room.active){
    const action=actionFor(key)||(key==='shift'?'shift':null)
    if(action||key==='enter')e.preventDefault()
    if(!action&&!e.repeat&&Object.hasOwn(cheers,key))celebrate(key)
    if(e.repeat)return
    unlock()
    if(key==='m')$('sound').click()
    if(key==='f')$('full').click()
    if(key==='enter'&&game.phase==='over')room.rematch()
    if(action){input.add(action);room.press(action,true)}
    return
  }
  if(key==='escape'){e.preventDefault();if(!e.repeat)$('setup').click();return}
  if(key==='shift'&&!actionFor(key))input.add('shift')
  const action=actionFor(key)
  if(action)e.preventDefault()
  if(key===' '||key==='enter')e.preventDefault()
  if(e.repeat)return
  if(key==='t')$('speed').click()
  unlock()
  if(key==='m')$('sound').click()
  if(!action&&Object.hasOwn(cheers,key))celebrate(key)
  if(key==='p')pause()
  if(key==='f')$('full').click()
  if(key==='r'||key==='enter'&&['ready','over'].includes(game.phase))start()
  if(paused||!action)return
  input.add(action)
  game.press(action)
}
window.onkeyup=e=>{
  const key=actionFor(e.key.toLowerCase())||e.key.toLowerCase()
  if(input.has(key)){if(room.active)room.press(key,false);else game.release(key)}
  input.delete(key)
}
window.onblur=()=>{
  if(room.active)for(const key of input)room.press(key,false)
  input.clear()
  if(!coach.active&&!coach.intro&&!room.active&&!lobby.open&&!settings.open&&game.phase!=='ready'&&!paused)pause()
}
function label(id,text){if($(id).textContent!==String(text))$(id).textContent=text}
function label2(id,...text){$(id).querySelectorAll('b,small').forEach((e,i)=>{if(e.textContent!==text[i])e.textContent=text[i]})}
// Keys inside a sentence are drawn as keys, so an I never reads as an L.
const cap=k=>'\u2039'+keyLabel(k)+'\u203a',caps=()=>['w','a','s','d'].map(k=>keyLabel(k)).join('').replace(/^.+$/,'\u2039$&\u203a')
let hinted
function showHint(text){
  if(hinted===text&&$('hint').childNodes.length)return
  hinted=text
  $('hint').replaceChildren(...text.split(/(\u2039[^\u203a]*\u203a)/).filter(Boolean).map(part=>{
    if(part[0]!=='\u2039')return part
    const key=document.createElement('kbd')
    key.textContent=part.slice(1,-1)
    return key
  }))
}
function hud(){
  const {phase,shot,aim}=game
  const over=phase==='over',ready=phase==='ready'||over
  let hint=caps()+' move  ·  Tap a shot to prepare  ·  '+cap(' ')+' jump'
  if(phase==='incoming')hint=(preferences.aids.stance?'Move to the ring':'Move into position')+'  ·  Tap a shot  ·  '+cap(' ')+' jump'
  if(phase==='incoming'&&game.player.receiving)hint=cap('j')+' block at net  ·  '+cap('i')+' lift deep'
  if(shot!==null){
    const x=['Left','Straight','Right'][aim.x+1]
    const z=['short','normal','deep'][aim.z+1]
    hint=(game.player.receiving&&shot===2?'Block':game.player.receiving&&shot===0?'Lift':shots[shot].name)+'  ·  '+x+' / '+z+'  ·  '+caps()+(game.moving?' to move':' to aim  ·  Shift to run')
  }
  if(game.phase==='outgoing'&&game.rally)hint='Recover toward center  ·  Watch the opponent'
  label('counter',game.rally?'Returns  '+game.hits+'   ·   Best  '+game.best:'')
  if(shot!==null&&game.locked)hint='Aim locked  ·  '+caps()+' to move'
  if(phase==='incoming'&&shot===null&&game.putaway)hint=cap('l')+' attack early  ·  '+cap('j')+' block  ·  '+cap('i')+' lift'
  if(game.match){
    label('counter','You  '+game.score[0]+'   –   '+game.score[1]+'  Bot')
    if(ready)hint=over?'Press Enter for a rematch':rules.level+' bot  ·  First to 21  ·  Win by two'
    if(phase==='rest')hint=game.server?'Bot serves next':'You serve next'
  }else if(game.trainer)label('counter',game.feed||rules.shots.join(' / '))
  if(!game.match&&ready)hint=caps()+' move  ·  Hold a shot to aim  ·  Settings → Game for bot options'
  $('verdict').hidden=!over
  if(over)label('verdict',(game.server?'Bot wins':'You win')+'  '+game.score.join(' – '))
  const rival=names(game)[1]
  if(game.online){
    label('counter','You  '+game.score[0]+'   –   '+game.score[1]+'  '+rival)
    if(phase==='rest')hint=game.server?rival+' serves next':'You serve next'
    if(phase==='ready')hint='Get ready'
  }
  const serving=phase==='serve'
  const limited=serving||phase==='incoming'&&game.netOnly
  $('energyBox').hidden=game.stamina===false
  const energy=Math.floor(game.energy??100)
  label('energyText',energy+'%')
  $('energyBox').classList.toggle('tired',energy<fatigueLimit)
  $('energyTrack').setAttribute('aria-valuenow',energy)
  $('energyFill').style.width=energy+'%'
  $('energyFill').style.background=energy<fatigueLimit?'#ff8668':energy<smashLimit?'#ffce65':'var(--lime)'
  $('service').hidden=!serving
  // Counting down matters most near the end, so that is when it turns red.
  const left=Math.max(0,Math.ceil(game.serveLeft??0))
  const timed=!!game.match&&!game.tutorial&&!coach.active&&Number.isFinite(game.serveLeft)
  $('serveClock').hidden=!timed
  if(serving){
    label('serveClock',left+'s')
    $('serveClock').classList.toggle('late',left<=5)
    const k=game.serviceKey
    const [lo,hi]=zones[k||'j']
    const power=game.charge||0
    label('serveTitle',k?(k==='j'?'SHORT SERVE':'HIGH SERVE'):'YOUR SERVE')
    label('timing',!k?'Choose a serve':power<lo?'Hold…':power<=hi?'Release now':'Too late')
    $('green').style.left=lo*100+'%'
    $('green').style.width=(hi-lo)*100+'%'
    $('needle').style.left=power*100+'%'
    $('meter').classList.toggle('idle',!k)
    hint='Hold '+cap('j')+' for short or '+cap('i')+' for high  ·  Release in green'
  }
  if(phase==='receive')hint=game.online?(rival==='Friend'?'Your friend':rival)+' is about to serve':'Get ready. The bot is about to serve'
  if(phase==='receive'&&game.online&&timed&&left<=10&&left>0)hint+=' · '+left+'s left'
  if(phase==='incoming'&&game.netOnly){
    const direction=shot===null?'':aim.x<0?'Left':aim.x>0?'Right':'Straight'
    hint=shot===null?cap('w')+' forward  ·  Hold '+cap('j')+' net or '+cap('i')+' clear  ·  '+cap('a')+' / '+cap('d')+' aim':
      (shot===2?'Net':'Clear')+'  ·  '+direction+(game.locked?'  ·  Aim locked':'  ·  '+cap('a')+' / '+cap('d')+' to aim')
  }
  if(game.fault&&['incoming','outgoing'].includes(phase))hint='Service fault  ·  '+game.fault
  if(touchEnabled())hint=touchHint(game,hint)
  if(game.beginner&&phase==='incoming'&&!game.fault){
    hint=shot===null?'Pick a shot, then a side':
      (game.netOnly&&shot===2?'Net':shots[shot].name)+' · '+['← Left','Center','Right →'][aim.x+1]
  }else if(game.beginner&&ready&&!over)hint='Tap a shot · Aim defaults to center'
  if(phase==='outgoing'&&game.feedback==='Weak return')hint='Weak return  ·  That one was too low to attack'
  if(chance(game)&&shot===null)hint=touchEnabled()?'Tap Smash, or swipe it up for a jump smash':
    cap('l')+' to smash it  ·  '+cap(' ')+' as well for a jump smash'
  if(game.teamGame){
    label('counter','Us  '+game.score[0]+'   –   '+game.score[1]+'  Them')
    // Say who it is when they have a name.
    const mate=game.partner&&!game.partner.bot&&game.names?.partner||'Partner'
    if(phase==='receive')hint=game.servingName==='Partner'?mate+' serving':game.claim?'Receive serve':mate+' receiving'
    else if(phase==='cover')hint=mate+' receiving'
    else if(phase==='rest')hint=game.servingName==='You'?'You serve next':(game.servingName==='Partner'?mate:game.servingName)+' serves next'
    else if(game.doubles&&!game.fault){
      if(phase==='outgoing')hint=''
      else if(phase==='incoming'&&shot===null&&!game.player.receiving&&!game.beginner)hint='Blue cross · Shuttle landing'
    }
    if(phase==='incoming'&&shot===null&&game.partner?.bot&&game.partnerClaim&&!game.fault)hint='Your partner has this one'
    if(over)label('verdict',(game.server?'They win':'You win')+'  '+game.score.join(' – '))
  }
  if(game.warm){
    const {warm}=game
    const key=touchEnabled()?'':' '+cap(Object.keys(keys).find(k=>keys[k]===warm.shot))
    label('counter',warm.done?'Warmed up! Keep going or start a match from the menu':'Rally '+game.hits+' · Best '+game.best)
    if(ready)hint=warm.mixed?'Mixed warm-up. A new shot every time.':warm.drill.tip
    else if(phase==='incoming'&&shot===null)hint='Hold'+key+' · '+(game.netOnly&&warm.shot===2?'Net':shots[warm.shot].name)
    else if(phase==='outgoing')hint=warm.mixed?'Next: '+warm.drill.name:warm.drill.tip
    else if(phase==='rest')hint='No problem. Another one is coming.'
  }
  const simple=!!game.beginner&&!game.warm&&!game.lessonTarget
  document.body.classList.toggle('simple',simple)
  $('swing').hidden=!simple||over
  if(simple){
    const live=phase==='incoming'&&!game.fault&&(!game.teamGame||game.claim)
    const wait=live&&shot===null,out=live&&!game.netOnly&&!game.player.receiving&&leaving(game)
    const hit=touchEnabled()?'Tap Hit':'Press '+cap(' ')
    const next=live?game.netOnly?'Net shot':['Clear','Drive','Drop','Smash'][shot??bestShot(game)]:''
    label2('swing',phase==='serve'?'Serve':'Hit',phase==='serve'?'Starts the point':next||'Get ready')
    $('swing').classList.toggle('now',serving||wait&&!out)
    $('swing').disabled=phase==='receive'||phase==='cover'
    if(!coach.active){
      if(phase==='ready')hint=hit+' to start'
      else if(serving)hint=hit+' to serve'
      else if(wait)hint=out?'It is going out. Let it land!':game.loose?'Easy one! '+hit+' to smash it':hit+(touchEnabled()?'  ·  Left or Right to aim':'  ·  '+cap('a')+' or '+cap('d')+' to aim')
      else if(live)hint=['Going left','Going straight','Going right'][aim.x+1]
      else if(phase==='outgoing')hint=game.feedback==='Weak return'?'Weak return. Smash only when Smash is glowing':'You run back by yourself'
    }
  }
  offer()
  $('cheers').hidden=!game.match||!!game.tutorial||coach.active||!['rest','over'].includes(phase)
  drillBar()
  if(phase==='intro')hint='Starting in '+game.countdown
  showHint(hint)
  label('result',game.match&&!game.tutorial&&phase==='rest'?'':game.online&&!game.teamGame?game.feedback?.replace('Friend',()=>rival):game.feedback)
  label('stroke',game.stroke?game.stroke+' · '+game.lastShot:'')
  label('value',game.speed)
  $('shotSpeed').hidden=!Number(game.speed)
  scoreboard(game)
  if(over&&game.online&&!game.teamGame&&game.server)label('verdict',rival+' wins  '+game.score.join(' – '))
  end.update(game,names(game),over&&!!game.match&&!game.tutorial&&!coach.active&&!replay.active&&!replay.waiting)
  if(end.open)$('verdict').hidden=true
  $('hit').hidden=over&&!!game.match||!!game.online&&!over
  if($('hit').dataset.ready!==String(ready)||$('hit').dataset.over!==String(over)){
    $('hit').dataset.over=over
    $('hit').dataset.ready=ready
    $('hit').innerHTML=over?'Rematch <kbd>Enter</kbd>':ready?'Start <kbd>Enter</kbd>':'Restart <kbd>R</kbd>'
  }
  buttons[1].hidden=!!game.beginner&&!game.warm
  $('lanes').hidden=!game.beginner||phase!=='incoming'||!!game.fault
  if(!$('lanes').hidden)lanes.forEach((b,i)=>{
    const selected=String(i===aim.x+1)
    if(b.ariaPressed!==selected)b.setAttribute('aria-pressed',selected)
  })
  const good=suggest(game)
  const defending=phase==='incoming'&&game.player.receiving&&game.smashIncoming&&!limited
  buttons.forEach((b,i)=>{
    const selected=serving?keys[game.serviceKey]===i:i===shot
    b.disabled=(serving&&(i===1||i===3))||phase==='receive'||phase==='cover'
    const title=serving?(i===2?'Short':i===0?'High':shots[i].name):limited&&i===2?'Net':defending&&i===2?'Block':defending&&i===0?'Lift':shots[i].name
    const name=b.querySelector('b'),note=b.querySelector('small')
    if(name.textContent!==title){name.textContent=title;note.textContent=shotNotes[title]}
    else if(!note.textContent)note.textContent=shotNotes[title]
    b.classList.toggle('good',i===good)
    if(b.ariaPressed!==String(selected))b.setAttribute('aria-pressed',selected)
  })
  if(coach.active)coach.update()
}
function frame(ms){
  showPoll(ms)
  if(room.active){
    room.tick()
    if(game.online&&!replaying(ms))draw(ctx,game)
  }else if(coach.active){
    if(!document.hidden){
      accumulator+=Math.min(.08,(ms-last)/1000)*(game.phase==='serve'||game.phase==='ready'?.85:game.phase==='incoming'?.66:1.15)
      while(accumulator>=dt){coach.step();accumulator-=dt}
    }
    draw(ctx,game)
    hud()
  }else if(!paused&&!home.open&&!settings.open&&!lobby.open&&!coach.intro){
    // The match waits while a replay is on.
    if(!replay.active){
      accumulator+=Math.min(.08,(ms-last)/1000)*speeds[speed]*normal
      game.rate=speeds[speed]*normal
      while(accumulator>=dt){game.step(input);accumulator-=dt}
      game.sync?.()
    }
    if(!replaying(ms))draw(ctx,game)
    hud()
  }
  last=ms
  requestAnimationFrame(frame)
}
await ready
let sizeFrame
window.onresize=()=>{
  cancelAnimationFrame(sizeFrame)
  sizeFrame=requestAnimationFrame(layoutCourt)
}
resize(court)
draw(ctx,game)
hud()
if(!lobby.open){
  showMenu()
  if(newcomer)$('first').showModal()
}
requestAnimationFrame(frame)
