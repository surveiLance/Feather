import {modes,levels,feeds,readRules} from './modes.js'
export let rules=readRules()
let next
export function saveRules(newRules){
  rules=newRules
  try{localStorage.setItem('feather.rules',JSON.stringify(rules))}catch{}
}
import {touchEnabled} from './touch.js'
import {actions,touchRanges,touchDefaults,aidDefaults,defaults,display,preferences,bind} from './controls.js'
import {kits,kitReady} from './kits.js'
import {rackets,drawRacket} from './rackets.js'
import {player} from './player.js'
import {energies} from './crowd.js'
import {setSound,shout,applaud,sound,unlock} from './court-audio.js'
import {athlete} from './opponent.js'

const $=id=>document.getElementById(id)
export const settings=$('settings')
const names=['You','Opponent']
const tip='Occupied keys swap automatically. Esc cancels a change.'
let side=0,waiting=null,draft

function displayRules(){
  for(const id of ['formats','levels','feeds']){
    for(const b of $(id).children){
      const active=id==='formats'?next.mode===b.value:id==='levels'?next.level===b.value:next.shots.includes(b.value)
      b.setAttribute('aria-pressed',active)
      b.disabled=id==='feeds'&&active&&next.shots.length===1
    }
  }
  $('feedChoice').hidden=next.mode!=='trainer'
  $('ruleInfo').textContent={
    match:'You against one bot. First to 21, win by two, capped at 30. The point winner serves.',
    doubles:'You and a bot partner against two bots. First to 21, win by two, capped at 30.',
    warmup:'Rally with a partner, one shot at a time. Choose the shots and order on the home menu, or tap a drill while you play.',
    rally:'Play continuous rallies. Easy gives you more time and more midcourt lifts.',
    trainer:'Pick one or more feeds. Each sequence alternates left and right.',
    footwork:'Move to six targets around the court. Playback speed controls the pace.'
  }[next.mode]
  $('levels').hidden=next.mode==='footwork'
  $('levels').previousElementSibling.hidden=next.mode==='footwork'
  $('save').textContent=JSON.stringify(next)===JSON.stringify(rules)?'Apply changes':'Apply & restart'
}
for(const [id,values] of [['formats',Object.keys(modes)],['levels',Object.keys(levels)],['feeds',feeds]]){
  for(const value of values){
    const b=document.createElement('button')
    b.value=value
    b.textContent=modes[value]||value
    b.onclick=()=>{
      if(id==='formats')next.mode=value
      else if(id==='levels')next.level=value
      else next.shots=feeds.filter(s=>s===value?!next.shots.includes(s):next.shots.includes(s))
      displayRules()
    }
    $(id).append(b)
  }
}
$('gameTab').onclick=()=>panel('game')
const aids={
  stamina:['Stamina','Smashes and drives use stamina and weaken below 35%. Mishits can happen below 15%. High, close finishes stay strong.'],
  landing:['Landing prediction','Blue cross where the incoming shuttle would land untouched.'],
  stance:['Footwork guide','Lime ring where you should stand to hit.'],
  aim:['Aim target','Gold rings show where you’re aiming your return.'],
  height:['Height guide','Dotted line from the shuttle to the floor.'],
  meters:['Height in meters','Live height beside the shuttle.'],
  trail:['Flight trail','Short streak behind the shuttle.']
}
for(const [key,[name,detail]] of Object.entries(aids)){
  const button=document.createElement('button')
  button.id='aid-'+key
  button.setAttribute('role','switch')
  button.setAttribute('aria-label',name)
  button.innerHTML='<span>'+name+'<small>'+detail+'</small></span><i aria-hidden="true"></i>'
  button.onclick=()=>{
    draft.aids[key]=!draft.aids[key]
    button.setAttribute('aria-checked',draft.aids[key])
  }
  $('switches').append(button)
}
// Sound changes play live while the panel is open. Cancel puts them back.
for(const [key,name] of Object.entries({shots:'Racket hits',steps:'Footsteps',crowd:'Crowd'})){
  const row=document.createElement('label')
  row.innerHTML=name+'<input type="range" id="sound-'+key+'" min="0" max="100"><output></output>'
  const range=row.querySelector('input')
  range.oninput=()=>{draft.sound[key]=range.valueAsNumber;showSound()}
  $('mixer').append(row)
}
for(const [key,[name,detail]] of Object.entries({
  smashes:['Shout on smashes','The crowd yells “EYY!” with every smash.'],
  clears:['Shout on high clears','They join in on big overhead clears once a rally gets going.'],
  cheers:['Cheers after points','Roars, groans and applause. Longer rallies get more.'],
  murmur:['Arena background','Quiet chatter that rises as the rally goes on.']
})){
  const button=document.createElement('button')
  button.id='sound-'+key
  button.setAttribute('role','switch')
  button.setAttribute('aria-label',name)
  button.innerHTML='<span>'+name+'<small>'+detail+'</small></span><i aria-hidden="true"></i>'
  button.onclick=()=>{draft.sound[key]=!draft.sound[key];showSound()}
  $('crowdSwitches').append(button)
}
for(const energy of Object.keys(energies)){
  const b=document.createElement('button')
  b.textContent=energy
  b.onclick=()=>{draft.sound.energy=energy;showSound()}
  $('crowdEnergy').append(b)
}
for(const [name,test] of Object.entries({
  Clear:()=>sound('hit',.8,false,0,0,2.4),
  Smash:()=>sound('hit',1,false,3,0,2.4),
  'Jump smash':()=>sound('hit',1,false,3,0,2.7,true),
  'Early rally':()=>{sound('hit',1,false,3,0,2.4);shout(.3)},
  'Long rally':()=>{sound('hit',1,false,3,0,2.4);shout(1)},
  'Big point':()=>applaud({groan:0,cheer:1,claps:1})
})){
  const b=document.createElement('button')
  b.textContent=name
  b.onclick=()=>{unlock();test()}
  $('soundTests').append(b)
}
function showSound(){
  const {sound}=draft
  for(const key of ['shots','steps','crowd']){
    $('sound-'+key).value=sound[key]
    $('sound-'+key).nextSibling.textContent=sound[key]?sound[key]+'%':'Off'
  }
  for(const b of $('crowdSwitches').children)b.setAttribute('aria-checked',sound[b.id.slice(6)])
  for(const b of $('crowdEnergy').children)b.setAttribute('aria-pressed',b.textContent===sound.energy)
  setSound(sound)
}
$('soundTab').onclick=()=>panel('sound')
settings.addEventListener('close',()=>setSound())
function showAids(){
  for(const key of Object.keys(aids))$('aid-'+key).setAttribute('aria-checked',draft.aids[key])
}
$('resetAids').onclick=()=>{draft.aids={...aidDefaults};showAids()}
$('aidsTab').onclick=()=>panel('aids')
function panel(controls){
  const assists=controls==='aids'
  $('aids').hidden=!assists
  $('aidsTab').setAttribute('aria-pressed',assists)
  const game=controls==='game'
  $('rules').hidden=!game
  $('gameTab').setAttribute('aria-pressed',game)
  const audio=controls==='sound'
  $('soundPanel').hidden=!audio
  $('soundTab').setAttribute('aria-pressed',audio)
  $('players').hidden=!!controls
  $('controls').hidden=controls!==true
  $('playersTab').setAttribute('aria-pressed',!controls)
  $('controlsTab').setAttribute('aria-pressed',controls===true)
  waiting=null
  if(game)displayRules()
  else if(audio)showSound()
  else if(assists)showAids()
  else if(controls)controlPanel(touchEnabled()||navigator.maxTouchPoints>0)
  else showRoster()
}
function showRoster(){
  $('you').setAttribute('aria-pressed',side===0)
  $('rival').setAttribute('aria-pressed',side===1)
  for(const [id,chosen] of [['roster',draft.skins],['rackets',draft.rackets]])
    Array.from($(id).children).forEach((card,i)=>{
      card.setAttribute('aria-pressed',chosen[side]===i)
      card.querySelector('small').textContent=names.filter((_,j)=>chosen[j]===i).join(' + ')
    })
}
for(const [i,kit] of kits.entries()){
  const card=document.createElement('button')
  card.innerHTML='<canvas width="420" height="466"></canvas><small></small>'+kit.name
  card.onclick=()=>{draft.skins[side]=i;showRoster()}
  $('roster').append(card)
  kitReady.then(()=>{
    drawPortrait(card.querySelector('canvas'),i)
  })
}

for(const [i,{name}] of rackets.entries()){
  const card=document.createElement('button')
  const [frame,grip]=name.split(' · ')
  card.innerHTML='<canvas width="420" height="170" aria-hidden="true"></canvas><small></small><b>'+frame+'</b>'+grip
  card.onclick=()=>{draft.rackets[side]=i;showRoster()}
  $('rackets').append(card)
  drawRacket(card.querySelector('canvas').getContext('2d'),[82,112],[306,68],480,i)
}

export function drawPortrait(canvas,index,racket){
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.save()
  ctx.scale(canvas.width/420,canvas.width/420)
  player(ctx,(x,y,z)=>[210+x*461,815-y*461+z*8],athlete(0,0),0,true,index,true,racket??-1)
  ctx.restore()
}

export function playStyle(id,help,config,onChange){
  const buttons=Array.from($(id).children)
  function render(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',config.beginner===(i===0)))
    $(help).textContent=config.beginner?'Recommended for new players. You run to the shuttle automatically. Just pick a shot and a side.':'You control the running and the aim. Move into place, hold a shot to aim, release to lock.'
  }
  buttons.forEach((b,i)=>b.onclick=()=>{config.beginner=i===0;render();onChange?.()})
  render()
}
function controlPanel(touch){
  const syncAssist=()=>{
    $('touchAssist').disabled=draft.beginner
    $('bindings').querySelector('[data-action=k]').hidden=draft.beginner
  }
  playStyle('setupStyle','styleHelp',draft,syncAssist)
  syncAssist()
  waiting=null
  $('touchOptions').hidden=$('resetTouch').hidden=!touch
  $('keyboardOptions').hidden=touch
  $('keysTab').setAttribute('aria-pressed',!touch)
  $('touchTab').setAttribute('aria-pressed',touch)
  if(!touch){showKeys();return}
  $('touchMode').value=draft.touch.mode
  $('touchAssist').checked=draft.touch.assist
  for(const key of Object.keys(touchRanges)){
    const range=$('touch-'+key)
    range.value=draft.touch[key]
    range.oninput()
  }
}
$('keysTab').onclick=()=>controlPanel(false)
$('touchTab').onclick=()=>controlPanel(true)
$('touchMode').onchange=e=>draft.touch.mode=e.target.value
$('touchAssist').onchange=e=>draft.touch.assist=e.target.checked
$('resetTouch').onclick=()=>{draft.touch={...touchDefaults};controlPanel(true)}
for(const [key,title] of Object.entries({size:'Size',opacity:'Opacity',inset:'Side inset',lift:'Bottom offset'})){
  const label=document.createElement('label')
  const [min,max]=touchRanges[key]
  label.innerHTML=title+'<input type="range" id="touch-'+key+'" min="'+min+'" max="'+max+'"><output></output>'
  const range=label.querySelector('input')
  range.oninput=()=>{
    draft.touch[key]=range.valueAsNumber
    label.lastChild.textContent=range.value+(['size','opacity'].includes(key)?'%':' px')
  }
  $('sliders').append(label)
}
function showKeys(message=tip){
  for(const button of $('bindings').children){
    const action=button.dataset.action
    button.setAttribute('aria-pressed',waiting===action)
    button.querySelector('kbd').textContent=waiting===action?'…':display(draft.bindings[action])
  }
  $('message').textContent=message
}
for(const [action,name] of Object.entries(actions)){
  const button=document.createElement('button')
  button.innerHTML=name+'<kbd></kbd>'
  button.dataset.action=action
  button.onclick=()=>{
    waiting=waiting===action?null:action
    showKeys(waiting?'Press a new key for '+name+'.':tip)
  }
  $('bindings').append(button)
}
$('you').onclick=()=>{side=0;showRoster()}
$('rival').onclick=()=>{side=1;showRoster()}
$('playersTab').onclick=()=>panel(false)
$('controlsTab').onclick=()=>panel(true)
$('reset').onclick=()=>{draft.bindings=defaults();waiting=null;showKeys()}
$('close').onclick=()=>settings.close()
$('save').onclick=()=>{
  saveRules(next)
  Object.assign(preferences,draft)
  try{localStorage.setItem('feather.prefs',JSON.stringify(preferences))}
  catch{$('saveNote').textContent='Session only. Storage unavailable.'}
  settings.dispatchEvent(new Event('apply'))
  settings.close()
}
export function openSettings(game=false){
  next=structuredClone(rules)
  displayRules()
  draft=structuredClone(preferences)
  side=0
  panel(game?'game':false)
  settings.showModal()
}
export function setupKey(e){
  if(!waiting)return
  e.preventDefault()
  if(e.repeat)return
  if(e.key==='Escape'){waiting=null;showKeys();return}
  const key=e.key.toLowerCase()
  if(!bind(draft.bindings,waiting,key)){
    showKeys('Try a different key. B, F, M, P, R, T and Enter are game shortcuts.')
    return
  }
  waiting=null
  showKeys()
}
