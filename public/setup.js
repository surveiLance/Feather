import {readRules,targets} from './modes.js'
export let rules=readRules()
export function saveRules(newRules){
  rules=newRules
  try{localStorage.setItem('feather.rules',JSON.stringify(rules))}catch{}
}
import {touchEnabled} from './touch.js'
import {actions,touchRanges,touchDefaults,aidDefaults,soundDefaults,defaults,display,preferences,bind,speeds,fixedKeys} from './controls.js'
import {player} from './player.js'
import {clap,setSound,shout,sound,unlock} from './court-audio.js'
import {athlete} from './opponent.js'

const $=id=>document.getElementById(id)
export const settings=$('settings')
const tip='Click one, then press the key you want.'
let waiting=null

// Every change counts at once, so there is nothing to apply or lose.
export function savePreferences(){
  try{localStorage.setItem('feather.prefs',JSON.stringify(preferences))}
  catch{$('saveNote').textContent='This browser cannot save settings'}
}
function commit(){
  savePreferences()
  settings.dispatchEvent(new Event('apply'))
}

export function drawPortrait(canvas,index,racket){
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.save()
  ctx.scale(canvas.width/420,canvas.width/420)
  player(ctx,(x,y,z)=>[210+x*461,815-y*461+z*8],athlete(0,0),0,true,index,true,racket??-1)
  ctx.restore()
}

// Beginner or Advanced. Shown before a game and in Settings, always in step.
export function stylePicker(id,onChange){
  const buttons=Array.from($(id).children)
  const render=()=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',preferences.beginner===(i===0)))
  buttons.forEach((b,i)=>b.onclick=()=>{preferences.beginner=i===0;render();onChange()})
  return render
}
const showStyle=stylePicker('setupStyle',()=>{commit();showControls()})
// Whether you get tired. Asked before every match, wherever one can start. Bots
// always do. Beginners never do, so nobody asks them.
const tired=['setupStamina','cupStamina','resultStamina'].map(id=>Array.from($(id).children))
export function showStamina(){
  for(const buttons of tired)buttons.forEach((b,i)=>b.setAttribute('aria-pressed',preferences.aids.stamina===(i===0)))
}
for(const buttons of tired)buttons.forEach((b,i)=>b.onclick=()=>{preferences.aids.stamina=i===0;commit();showStamina()})

// Gameplay. Grouped by the question a player would ask.
const groups=[
  ['Match',{
    target:['Points to win','Win by two. Tournaments have their own.'],
    speed:['Game speed','Online matches always play at normal speed.'],
    stamina:['Stamina','Long rallies and smashes tire you out. Bots tire either way. Beginners never do.'],
    stats:['Player stats','Every character is good at something else. Off makes everyone equal.'],
    knock:['Warm-up before tournament matches','A few shots with your opponent or partner. You can always skip it.'],
    replay:['Replays','Offer a slow-motion replay after every point.']
  }],
  ['Help on the court',{
    stance:['Where to stand','A green ring on the best spot to hit from.'],
    aim:['Where your shot goes','Yellow rings on the spot you are aiming at.'],
    landing:['Where the shuttle lands','A blue cross on the floor.'],
    height:['Shuttle height','A dotted line from the shuttle down to the floor.'],
    meters:['Height in meters','The number beside the shuttle.'],
    trail:['Shuttle trail','A short streak behind the shuttle.']
  }],
  ['View',{
    camera:['Moving camera','The camera follows the rally. Turn it off to keep it still.']
  }]
]
for(const [title,items] of groups){
  const h=document.createElement('h3')
  h.textContent=title
  $('switches').append(h)
  for(const [key,[name,detail]] of Object.entries(items)){
    if(key==='speed'||key==='target'){
      const row=document.createElement('div')
      row.className='setting'
      row.innerHTML='<span>'+name+'<small>'+detail+'</small></span><div class="playStyle" id="'+key+'" role="group" aria-label="'+name+'"></div>'
      $('switches').append(row)
      for(const value of key==='speed'?speeds:targets){
        const b=document.createElement('button')
        b.value=value
        b.textContent=key==='target'?value:value===1?'Normal':value+'×'
        b.onclick=()=>{preferences[key]=value;commit();showAids()}
        row.lastChild.append(b)
      }
      continue
    }
    const button=document.createElement('button')
    button.id='aid-'+key
    button.className='setting'
    button.setAttribute('role','switch')
    button.setAttribute('aria-label',name)
    button.innerHTML='<span>'+name+'<small>'+detail+'</small></span><i aria-hidden="true"></i>'
    button.onclick=()=>{
      preferences.aids[key]=!preferences.aids[key]
      commit();showAids()
    }
    $('switches').append(button)
  }
}
function showAids(){
  for(const key of Object.keys(aidDefaults))$('aid-'+key).setAttribute('aria-checked',preferences.aids[key])
  for(const key of ['speed','target'])for(const b of $(key).children)b.setAttribute('aria-pressed',Number(b.value)===preferences[key])
}
$('resetAids').onclick=()=>{
  preferences.aids={...aidDefaults}
  preferences.speed=1
  preferences.target=21
  commit();showAids()
}

// One switch for the music, wherever it is shown. Off is simply a volume of zero.
let musicWas=preferences.sound.music||soundDefaults.music
const musicButtons=document.querySelectorAll('.musicSwitch')
function showMusic(){
  const on=preferences.sound.music>0
  if(on)musicWas=preferences.sound.music
  for(const b of musicButtons){
    b.setAttribute('aria-checked',on)
    const text=b.querySelector('b')
    if(text)text.textContent=on?'Music on':'Music off'
  }
}
for(const b of musicButtons)b.onclick=()=>{
  preferences.sound.music=preferences.sound.music?0:musicWas
  unlock()
  setSound()
  showSound()
  commit()
}
for(const [key,name] of Object.entries({music:'Music',shots:'Racket hits',ring:'Racket ring',steps:'Footsteps',crowd:'Crowd'})){
  const row=document.createElement('label')
  row.innerHTML=name+'<input type="range" id="sound-'+key+'" min="0" max="100"><output></output>'
  const range=row.querySelector('input')
  range.oninput=()=>{preferences.sound[key]=range.valueAsNumber;showSound()}
  range.onchange=commit
  $('mixer').append(row)
}
for(const [name,test] of Object.entries({
  Clear:()=>sound('hit',.8,false,0,0,2.4),
  Smash:()=>sound('hit',1,false,3,0,2.4),
  'Jump smash':()=>sound('hit',1,false,3,0,2.7,true),
  Drop:()=>sound('hit',.4,false,2,0,2.4),
  Footstep:()=>sound('step',.6),
  'Hard stop':()=>sound('brake',1),
  'Smash + crowd':()=>{sound('hit',1,false,3,0,2.4);shout(1)},
  Clapping:()=>clap(.8)
})){
  const b=document.createElement('button')
  b.textContent=name
  b.onclick=()=>{unlock();test()}
  $('soundTests').append(b)
}
function showSound(){
  for(const [key,value] of Object.entries(preferences.sound)){
    $('sound-'+key).value=value
    $('sound-'+key).nextSibling.textContent=value?value+'%':'Off'
  }
  showMusic()
  setSound(preferences.sound)
}

showMusic()
const tabs={controls:['controlsTab','controls'],aids:['aidsTab','aids'],sound:['soundTab','soundPanel']}
function panel(name){
  for(const [key,[tab,body]] of Object.entries(tabs)){
    $(tab).setAttribute('aria-pressed',key===name)
    $(body).hidden=key!==name
  }
  waiting=null
  settings.scrollTop=0
  if(name==='sound')showSound()
  else if(name==='aids')showAids()
  else showControls(touchEnabled())
}
for(const [key,[tab]] of Object.entries(tabs))$(tab).onclick=()=>panel(key)

let onTouch=false
function showControls(touch=onTouch){
  onTouch=touch
  showStyle()
  waiting=null
  $('touchOptions').hidden=$('resetTouch').hidden=!touch
  $('keyboardOptions').hidden=$('reset').hidden=touch
  $('keysTab').setAttribute('aria-pressed',!touch)
  $('touchTab').setAttribute('aria-pressed',touch)
  if(!touch){showKeys();return}
  $('touchMode').value=preferences.touch.mode
  $('touchAssist').checked=preferences.touch.assist
  // Beginners always run by themselves.
  $('touchAssist').closest('label').hidden=preferences.beginner
  for(const key of Object.keys(touchRanges)){
    $('touch-'+key).value=preferences.touch[key]
    label(key)
  }
}
$('keysTab').onclick=()=>showControls(false)
$('touchTab').onclick=()=>showControls(true)
$('touchMode').onchange=e=>{preferences.touch.mode=e.target.value;commit()}
$('touchAssist').onchange=e=>{preferences.touch.assist=e.target.checked;commit()}
$('resetTouch').onclick=()=>{preferences.touch={...touchDefaults};commit();showControls(true)}
const label=key=>{$('touch-'+key).nextSibling.textContent=$('touch-'+key).value+(['size','opacity'].includes(key)?'%':' px')}
for(const [key,title] of Object.entries({size:'Button size',opacity:'Button visibility',inset:'Space from the sides',lift:'Space from the bottom'})){
  const row=document.createElement('label')
  const [min,max]=touchRanges[key]
  row.innerHTML=title+'<input type="range" id="touch-'+key+'" min="'+min+'" max="'+max+'"><output></output>'
  const range=row.querySelector('input')
  range.oninput=()=>{preferences.touch[key]=range.valueAsNumber;label(key)}
  range.onchange=commit
  $('sliders').append(row)
}

// Keys, grouped by what they do.
const keyNames={w:'Forward',a:'Left',s:'Back',d:'Right'}
for(const [title,list] of [['Shots','ijkl'],['Move and aim','wasd'],['Jump',' ']]){
  const group=document.createElement('div')
  group.innerHTML='<h4>'+title+'</h4>'
  for(const action of list){
    const name=keyNames[action]||actions[action],button=document.createElement('button')
    button.innerHTML='<span>'+name+'</span><kbd></kbd>'
    button.dataset.action=action
    button.onclick=()=>{
      waiting=waiting===action?null:action
      showKeys(waiting?'Press the new key for '+button.firstChild.textContent+'. Esc cancels.':tip)
    }
    group.append(button)
  }
  $('bindings').append(group)
}
$('fixedKeys').append(...fixedKeys.map(([keys,name])=>{
  const row=document.createElement('span')
  row.append(...keys.split(' ').map(k=>Object.assign(document.createElement('kbd'),{textContent:k})),name)
  return row
}))
function showKeys(message=tip){
  for(const button of $('bindings').querySelectorAll('button')){
    const {action}=button.dataset
    button.setAttribute('aria-pressed',waiting===action)
    button.querySelector('kbd').textContent=waiting===action?'?':display(preferences.bindings[action])
    // Beginners hit with the jump key and never drive.
    if(action===' ')button.firstChild.textContent=preferences.beginner?'Hit':'Jump'
    button.hidden=action==='k'&&preferences.beginner
  }
  $('bindings').lastChild.firstChild.textContent=preferences.beginner?'Hit':'Jump'
  $('message').textContent=message
}
$('reset').onclick=()=>{preferences.bindings=defaults();commit();showControls()}
$('save').onclick=()=>settings.close()
// Online the host has already chosen how everyone plays.
export function openSettings(online=false){
  settings.classList.toggle('online',online)
  for(const b of [...$('setupStyle').children,...$('speed').children,...$('target').children,$('aid-stamina')])b.disabled=online
  panel('controls')
  settings.showModal()
}
export function setupKey(e){
  if(!waiting)return
  e.preventDefault()
  if(e.repeat)return
  if(e.key==='Escape'){waiting=null;showKeys();return}
  if(!bind(preferences.bindings,waiting,e.key.toLowerCase())){
    showKeys('That key is taken. Try another one.')
    return
  }
  commit()
  waiting=null
  showKeys('Saved. '+tip)
}
