import {emoteDefaults,fillWheel} from './emotes.js'
import {venueIds} from './venues.js'
import {isRacket} from './rackets.js'
import {cleanName,firstRival,firstSkin,openSkin,targets} from './modes.js'
// The simulation consumes default action keys. Map physical keys only at the UI boundary.
export const actions={j:'Drop',k:'Drive',l:'Smash',i:'Clear',w:'Forward / deep',a:'Left',s:'Back / short',d:'Right',' ':'Jump'}
// Shown in Settings. These keep their keys.
export const fixedKeys=[['Shift','Backhand: hold it on the run or with a shot'],['Esc','Pause'],['R','Restart'],['M','Mute sound'],['F','Fullscreen'],['V','Emote wheel'],['Y X','Watch or skip a replay'],['Enter','Next point']]
export const defaults=()=>Object.fromEntries(Object.keys(actions).map(k=>[k,k]))
const reserved=new Set(['p','m','f','r'])
const aliases={' ':'Space',arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→',shift:'Shift'}
export const display=k=>aliases[k]||k.toUpperCase()
export function allowed(key){
  return typeof key==='string'&&!reserved.has(key)&&(Object.hasOwn(aliases,key)||/^[a-z0-9,.;'\/\[\]\\=-]$/.test(key))
}
export function bind(bindings,action,key){
  if(!allowed(key))return false
  const duplicate=Object.keys(bindings).find(a=>bindings[a]===key)
  if(duplicate)bindings[duplicate]=bindings[action]
  bindings[action]=key
  return true
}
export const soundDefaults={shots:80,ring:60,steps:70,crowd:60,music:50}
export function readSound(saved){
  return Object.fromEntries(Object.entries(soundDefaults).map(([key,value])=>
    [key,Number.isFinite(saved?.[key])?Math.max(0,Math.min(100,Math.round(saved[key]))):value]))
}
export const aidDefaults={stamina:true,landing:false,stance:true,aim:true,height:true,meters:false,trail:true,camera:true,replay:true,stats:true,knock:true}
// 1 is the pace of online matches.
export const speeds=[.6,.8,1,1.2]
export const touchDefaults={mode:'auto',assist:false,size:100,opacity:92,inset:18,lift:14}
export const touchRanges={size:[80,125],opacity:[35,100],inset:[4,64],lift:[0,70]}
export function readPreferences(){
  const result={name:'',beginner:false,speed:1,target:21,court:'arena',watched:true,photos:false,bindings:defaults(),skins:[firstSkin,firstRival],cast:[firstRival,-1,-1],rackets:[0,1],lefty:false,lefties:[false,false,false],gear:[-1,-1],emotes:[...emoteDefaults],aids:{...aidDefaults},touch:{...touchDefaults},sound:readSound()}
  try{
    const {bindings,skins,cast,rackets,lefty,lefties,gear,emotes,aids,touch,beginner,sound,name,speed,target,court,watched,photos}=JSON.parse(localStorage.getItem('feather.prefs')||'{}')
    result.sound=readSound(sound)
    result.name=cleanName(name)
    if(speeds.includes(speed))result.speed=speed
    if(targets.includes(target))result.target=target
    if(venueIds.includes(court))result.court=court
    if(typeof watched==='boolean')result.watched=watched
    if(typeof photos==='boolean')result.photos=photos
    if(typeof beginner==='boolean')result.beginner=beginner
    if(['auto','on','off'].includes(touch?.mode))result.touch.mode=touch.mode
    if(typeof touch?.assist==='boolean')result.touch.assist=touch.assist
    for(const [key,[lo,hi]] of Object.entries(touchRanges)){
      if(Number.isFinite(touch?.[key]))result.touch[key]=Math.max(lo,Math.min(hi,touch[key]))
    }
    for(const key of Object.keys(aidDefaults)){
      if(typeof aids?.[key]==='boolean')result.aids[key]=aids[key]
    }
    // Somebody who has left the list makes room for somebody who is in it.
    if(Array.isArray(skins)&&skins.length===2)result.skins=skins.map((n,i)=>openSkin(n)?n:result.skins[i])
    // The bots' characters: opponent, partner, second opponent. -1 is a surprise.
    result.cast=Array.isArray(cast)&&cast.length===3?cast.map(n=>openSkin(n)?n:-1):result.cast
    // Older versions could leave you facing yourself without ever asking for it.
    if(typeof photos!=='boolean')result.cast=result.cast.map(n=>n===result.skins[0]?-1:n)
    if(Array.isArray(rackets)&&rackets.length===2&&rackets.every(isRacket))result.rackets=rackets
    if(typeof lefty==='boolean')result.lefty=lefty
    // The bots' racket hands, in the same order as their characters.
    if(Array.isArray(lefties)&&lefties.length===3&&lefties.every(b=>typeof b==='boolean'))result.lefties=lefties
    // Rackets for the partner and second opponent. -1 leaves it to them.
    if(Array.isArray(gear)&&gear.length===2&&gear.every(n=>n===-1||isRacket(n)))result.gear=gear
    result.emotes=fillWheel(emotes)
    if(bindings&&Object.keys(actions).every(a=>allowed(bindings[a]))&&new Set(Object.values(bindings)).size===Object.keys(actions).length)
      result.bindings=Object.fromEntries(Object.keys(actions).map(a=>[a,bindings[a]]))
  }catch{}
  return result
}
export const preferences=readPreferences()
export const actionFor=key=>Object.keys(actions).find(a=>preferences.bindings[a]===key)
export const keyLabel=action=>display(preferences.bindings[action])
