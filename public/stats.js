import {bare} from './modes.js'
import {read} from './own.js'
// What every character is good at, from 1 to 10. Six is average and changes
// nothing. Thirty points is an ordinary player. Izo has the most, Russell comes
// next, and a few others have two or three extra. Of the originals Tala and Nova
// lead.
export const statNames=[
  ['power','Power','Harder smashes and drives'],
  ['speed','Speed','Gets to the shuttle sooner'],
  ['defense','Defense','Reaches and returns smashes'],
  ['touch','Touch','Cleaner drops and net shots'],
  ['stamina','Stamina','Tires out more slowly']
]
const keys=statNames.map(([key])=>key)
export const average=6
// In the order of public/kits.js.
const sheet=[
  [9,8,7,6,5], // Russell
  [7,7,6,7,6], // Lance
  [4,6,8,5,9], // Felipe
  [4,6,5,9,6], // Bianca
  [4,9,6,5,6], // Angie
  [8,6,5,5,6], // Kenji
  [8,8,7,7,6], // Izo
  [6,9,6,7,4], // Cima
  [8,8,6,6,5], // Toner
  [5,5,8,5,7], // Pao
  [9,6,5,6,7], // Diego
  [7,7,6,6,6], // Kai
  [5,7,6,9,5], // Juno
  [9,7,5,5,6], // Rio
  [5,9,6,6,6], // Mika
  [9,4,8,5,5], // Bruno
  [7,8,7,7,5], // Tala
  [8,7,6,4,6], // Zed
  [4,7,9,6,6], // Suki
  [5,5,8,7,7], // Otto
  [8,8,6,7,5], // Nova
  [7,9,5,4,6], // Dash
  [6,6,6,8,6]  // Vera
]
const sheetOf=skin=>typeof skin==='string'?read(bare(skin))?.stats:sheet[bare(skin)]
export const statsOf=skin=>Object.fromEntries(keys.map((key,i)=>[key,(sheetOf(skin)||sheet[1])[i]]))
const total=skin=>(sheetOf(skin)||sheet[1]).reduce((a,b)=>a+b,0)
// One number for the whole player. Thirty points make an 80.
export const rating=skin=>Math.round(80+(total(skin)-30)*5/3)
// How far from average, where 1 is three points better. Without a character
// everything is zero, and the game plays as if nobody had stats.
export const level0=Object.freeze(Object.fromEntries(keys.map(key=>[key,0])))
export function edge(skin){
  if(!sheetOf(skin))return level0
  const s=statsOf(skin)
  return Object.fromEntries(keys.map(key=>[key,(s[key]-average)/3]))
}
// The same character as a bot. It moves, reads and hits by its level, and the
// stats nudge that. Nothing here turns an easy bot into one that kills.
export function tuneBot(level,e){
  return {...level,
    run:level.run*(1+.06*e.speed),
    reaction:level.reaction*(1-.09*e.speed-.05*e.defense),
    reach:level.reach+.06*e.defense,
    floor:level.floor-.05*e.defense,
    steady:level.steady*(1-.16*e.touch-.08*e.defense),
    pace:level.pace*(1+.035*e.power),
    hunt:level.kill?level.hunt*(1+.3*e.power):Math.min(.24,level.hunt*(1+.3*e.power)),
    hop:level.hop*(1+.3*e.power)}
}
// The odds that one player or pair beats another, for matches you do not play.
const strength=who=>Array.isArray(who)?who.reduce((n,skin)=>n+total(skin),0)/who.length:total(who)
export const odds=(a,b)=>1/(1+Math.exp((strength(b)-strength(a))/5))
