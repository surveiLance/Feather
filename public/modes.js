import {outside} from './physics.js'
import {readWarm} from './warmup.js'
import {unlocked} from './vault.js'
import {isOwn} from './own.js'
export const modes={match:'Singles',doubles:'Doubles',cup:'Tournament',uaap:'UAAP',own:'Your tournament',warmup:'Warm-up',rally:'Rally',trainer:'Shot practice',footwork:'Footwork'}
export const drills=['warmup','rally','trainer','footwork']
export const about={
  match:'Land the shuttle on their side to score.',
  doubles:'Hit the shuttles near you. Your partner covers the rest.',
  cup:'Eight players, three matches to win, and you play each one to 11. The players get better every round. You can lose once and try again.',
  pairs:'You and a partner against four other pairs. Win three matches to take the cup, each one to 11. You can lose once and try again.',
  uaap:'Beat the other five schools, then win the Final Four. You play one match to 11 each round, and your teammates play the rest.',
  own:'Play every team once, then the semifinals and the final.',
  warmup:'Hit back and forth with a partner, one shot at a time.',
  rally:'Keep the shuttle going as long as you can. Nobody loses points.',
  trainer:'The same shots come again and again, so you can practice your returns.',
  footwork:'Run to six spots around the court, one after another.'
}
export const drillNotes={warmup:'Clears, then drives, then nets',rally:'Keep it going, no points',trainer:'The same shot, over and over',footwork:'Learn to move around'}
export const levelNotes={Easy:'Best to start',Normal:'Longer rallies',Hard:'Attacks weak shots',Pro:'Fast and sharp',Legend:'Smashes a lot'}
export const levels={
  // `skill` is how well it finds the lines with a smash, `hop` how often it
  // jumps for one. `kill` means it smashes the weak ones you leave up. Only
  // Hard and up do. Below that a bot mostly gets things back. `steady` is how
  // often it slips up (lower is better), `hunt` how keen it is to smash, and
  // `floor` how low a hard smash it can still pick up. A Pro works that out
  // from its own reach and reactions instead (pro.js). `leap` is how often it
  // throws itself sideways at a clear instead of running under it.
  Easy:{run:4.1,reaction:.22,reach:.43,pace:.82,steady:1.25,hunt:.05,floor:.96,skill:.1,hop:0},
  Normal:{run:5.1,reaction:.155,reach:.68,pace:.97,steady:1.1,hunt:.12,floor:.74,skill:.4,hop:0},
  Hard:{run:5.75,reaction:.115,reach:.79,pace:1.06,steady:.65,hunt:.6,floor:.61,skill:.75,hop:.3,kill:true},
  Pro:{run:6.35,reaction:.1,reach:.88,pace:1.15,steady:.38,hunt:.7,floor:.5,skill:1,hop:.55,leap:.4,kill:true,pro:true},
  // `tough` is what makes a Legend: it reads you sooner, hardly slips up, tires
  // slower and smashes more of what you clear, from anywhere on the court.
  Legend:{run:6.75,reaction:.085,reach:.98,pace:1.13,steady:.12,hunt:.7,floor:.4,skill:1,hop:.5,leap:.55,kill:true,pro:true,tough:1}
}
export const feeds=['Clear','Drive','Drop','Smash','Net shot','Midcourt lift']
// An Easy partner would lose points for a new player, so start them higher.
export const partnerLevel=rules=>Object.hasOwn(levels,rules?.partner)?rules.partner:rules?.level==='Easy'?'Normal':rules?.level
export function readRules(){
  let saved
  try{saved=JSON.parse(localStorage.getItem('feather.rules'))}catch{}
  const level=Object.hasOwn(levels,saved?.level)?saved.level:'Easy'
  return {
    mode:Object.hasOwn(modes,saved?.mode)?saved.mode:'match',
    level,
    partner:partnerLevel({level,partner:saved?.partner}),
    shots:Array.isArray(saved?.shots)&&saved.shots.some(s=>feeds.includes(s))?feeds.filter(s=>saved.shots.includes(s)):['Drop','Midcourt lift'],
    pairs:saved?.pairs===true,
    warm:readWarm(saved?.warm)
  }
}
// Characters in public/kits.js: the friends first, then Feather's own.
export const friendCount=11,skinCount=23
// A player somebody made is a piece of text instead of a number (own.js).
export const validSkin=n=>typeof n==='string'?isOwn(n):Number.isInteger(n)&&n>=0&&n<skinCount
// Most of the friends are men, so only the women of Feather's own are in the list.
// The others have retired. They are still drawn in tournaments that were saved.
export const roster=[...Array(friendCount).keys(),12,14,16,18,20,22]
export const openSkin=n=>typeof n==='string'?isOwn(n):roster.includes(n)
// Who you are, and who you meet, before you choose.
export const firstSkin=12,firstRival=14
// Numbers from here up are characters in a school uniform. See schools.js.
export const uniform=100
export const away=50
export const bare=skin=>typeof skin==='string'?skin.slice(skin.indexOf('~')):skin>=uniform?(skin-uniform)%away:skin
// Names come from other players' devices, so keep them short and plain.
export const nameLimit=14
export function cleanName(name){
  if(typeof name!=='string')return ''
  const plain=name.slice(0,200).replace(/\p{Cc}|\p{Cf}|\p{Co}|\p{Cs}/gu,'').replace(/\s+/g,' ').trim()
  return Array.from(plain).slice(0,nameLimit).join('').trim()
}
// How many points win a game. Win by two, up to a cap: 21 stops at 30.
const caps={5:8,7:10,11:15,15:21,21:30}
export const targets=Object.keys(caps).map(Number)
export function scorePoint(score,side,target=21){
  const n=++score[side]
  return n===caps[target]||n>=target&&n-score[1-side]>=2
}
export function pointWinner(incoming,p){
  const out=outside(p)
  const hitter=incoming?1:0
  return p.net||out?1-hitter:hitter
}
