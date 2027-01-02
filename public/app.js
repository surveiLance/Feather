import {courtLayout,applyTouch,touchControls,touchEnabled,touchHint,onBackhand,rotated} from './touch.js'
import {lessonCount,tutorial} from './tutorial.js'
import {aims,best,zones} from './service.js'
import {friends,lobby,grade} from './friends.js'
import {kitAt,kitReady} from './kits.js'
import {rackets} from './rackets.js'
import {modes,levels,drills,about,drillNotes,levelNotes,feeds,partnerLevel} from './modes.js'
import {actionFor,keyLabel,preferences} from './controls.js'
import {stylePicker,showStamina,openSettings,settings,setupKey,savePreferences,rules,saveRules} from './setup.js'
import {unlock,sound as courtSound,mute,shout as shoutSound,clap as clapSound,hush,standSound} from './court-audio.js'
import {stirred} from './fans.js'
import {play as playMusic,wanted} from './music.js'
import {applause,roaring,smashShout} from './crowd.js'
import {shots,dt,fatigueLimit,smashLimit} from './physics.js'
import {Smooth,Pace} from './smooth.js'
import {Preview} from './preview.js'
import {ready,resize,sharpness,draw,drawReplay,drawFinale,setVenue,drawPlace} from './arena.js'
import {Finale,finishes} from './finale.js'
import {finishPicker} from './finishes.js'
import {courtCards} from './courts.js'
import {venueOf} from './venues.js'
import {unlocked} from './vault.js'
import {secretBox} from './secret.js'
import {Replay} from './replay.js'
import {Practice,keys,aimKeys,bestShot} from './practice.js'
import {SoloDoubles} from './doubles.js'
import {castGame,castPicker,me} from './cast.js'
import {results,verdict} from './results.js'
import {names,scoreboard,suggest,chance,leaving} from './scoreboard.js'
import {restTime,skipTime} from './celebrate.js'
import {edge} from './stats.js'
import {countVisits} from './visits.js'
import {emoteWheel,wearing} from './wheel.js'
import {warmups,repChoices,readWarm,knockUp} from './warmup.js'
import {addWin,cupTarget,duoFor,foeOf,harder,mateOf,newCup,newPairs,readCup,readWins,record,reseat,roundOf,rounds,saveCup,styleOf,tuneFor} from './cup.js'
import {confetti,nameOf,showStory} from './cupview.js'
import {addTitle,newSeason,opponents,over as seasonOver,play as playSeason,readOwn,readSeason,readTitles,reseatSeason,saveOwn,saveSeason,setOnly,setsNow,stageOf,stepOf,tally,tieNow} from './season.js'
import {showSeason,stageName} from './seasonview.js'
import {dress,guestKit,schoolIds,schoolOf,schools} from './schools.js'
const $=id=>document.getElementById(id)
const court=$('arena'),ctx=court.getContext('2d')
applyTouch()
// The stand shouts on smashes in real rallies. Lessons and warm-ups stay quiet.
let rallyHits=0,lastHit=0,lastShout=0
// What the crowd does can be heard and seen.
const shout=level=>{shoutSound(level);stirred.shout(level)}
const clap=level=>{clapSound(level);stirred.clap(level)}
function sound(...args){
  courtSound(...args)
  const [kind,power=1,,stroke=0,,,jumped]=args
  if(kind!=='hit')return
  const now=performance.now()
  if(now-lastHit>3000)rallyHits=0
  lastHit=now
  rallyHits++
  if(coach.active||game?.warm||game?.trainer)return
  const loud=smashShout(stroke,power,rallyHits+(game?.big?4:0),jumped)
  if(loud)lastShout=now
  shout(loud)
  // A few always jump up for a smash, even when the hall stays quiet.
  if(!loud&&stroke===3&&power>.5)stirred.shout(.22)
}
$('full').hidden=false
// Normal speed is the pace of online matches. The simulation itself runs a little faster.
const normal=.85
// The tournament you are in, or the last one you finished.
let cup=readCup()
// The UAAP season, and which of the two the tournament page is showing.
let season=readSeason(),page='cup',review=false
const running=()=>!!season&&!seasonOver(season),cupOn=()=>!!cup&&!cup.over
const input=new Set()
let paused=false,last=0,accumulator=0,game=createGame()
const buttons=[]
const home=$('welcome')
const pick={mode:rules.mode==='uaap'&&!unlocked?'own':rules.mode,level:rules.level,partner:rules.partner,pairs:rules.pairs,shots:[...rules.shots],warm:readWarm(rules.warm),school:season?.school||schoolIds[0],own:readOwn()}
let detailed=false
let drill=drills.includes(rules.mode)?rules.mode:'warmup'
const gameButtons=[...$('gamePick').querySelectorAll('[value]')]
// A choice with a name and one short line that explains it.
function option(box,value,name,note,choose){
  const b=document.createElement('button')
  b.value=value
  b.innerHTML='<b></b>'+(note?'<small></small>':'')
  b.firstChild.textContent=name
  if(note)b.lastChild.textContent=note
  b.onclick=()=>{choose(value);showPick()}
  $(box).append(b)
}
for(const value of drills)option('soloMode',value,value==='warmup'?'Shot by shot':modes[value],drillNotes[value],v=>{pick.mode=drill=v})
option('sides','match','Singles','1 against 1',v=>{pick.mode=v})
option('sides','doubles','Doubles','2 against 2, with a partner',v=>{pick.mode=v})
$('moreOptions').onclick=()=>{detailed=!detailed;showPick()}
option('cupSort','one','Singles','You against the others',()=>{pick.pairs=false})
option('cupSort','two','Doubles','You and a partner',()=>{pick.pairs=true})
// The rules of a tournament of your own.
for(const [box,key,choices] of [['ownMatches','matches',[[1,'1 match','Only yours'],[5,'5 matches','You and teammates']]],
  ['ownSets','sets',[[1,'1 set','Quick'],[3,'Best of 3','Like the pros']]],['ownPoints','points',[[11,'11','Quick'],[21,'21','Like the pros']]]])
  for(const [n,name,note] of choices)option(box,n,name,note,()=>{pick.own[key]=n})
for(const {id,name,chip} of schools){
  option('schools',id,name,'',v=>{pick.school=v})
  $('schools').lastChild.style.setProperty('--school',chip)
}
for(const level of Object.keys(levels)){
  option('soloLevel',level,level,levelNotes[level],v=>{pick.level=v})
  option('partnerLevel',level,level,'',v=>{pick.partner=v})
}
// At least one shot always stays on.
for(const feed of feeds)option('feeds',feed,feed,'',v=>{
  const next=feeds.filter(s=>s===v?!pick.shots.includes(s):pick.shots.includes(s))
  if(next.length)pick.shots=next
})
gameButtons.forEach(b=>b.onclick=()=>{
  // Always the same list first. One you are in the middle of is marked there.
  if(b.value==='cup'){showView('styles');return}
  pick.mode=b.value==='practice'?drill:b.value==='match'&&pick.mode==='doubles'?'doubles':b.value
  detailed=false
  showView('setup')
})
if(!unlocked)$('stylePick').querySelector('[value=uaap]').remove()
const styleRows=[...$('stylePick').children]
const seasonStyle=()=>season?.own?'own':'uaap'
const going=style=>style==='cup'?cupOn():running()&&style===seasonStyle()
styleRows.forEach(b=>b.onclick=()=>{
  const {value}=b
  if(going(value)){page=value==='cup'?'cup':'uaap';review=false;showView('cup');return}
  pick.mode=value
  showView('setup')
})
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
  for(const b of $('warmList').children){
    const at=list.indexOf(b.value)
    b.setAttribute('aria-pressed',at>=0)
    b.firstChild.textContent=at<0?'+':mixed?'✓':at+1
  }
  ;[...$('warmOrder').children].forEach((b,i)=>b.setAttribute('aria-pressed',mixed===(i===1)))
  for(const b of $('warmReps').children)b.setAttribute('aria-pressed',Number(b.value)===reps)
  $('warmNote').textContent=mixed?'They come in a random order':'Tap to choose. The numbers are the order'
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
  const {knock}=game
  $('drillPanel').classList.toggle('before',!!knock)
  $('skipWarm').hidden=!knock
  for(const [id,b] of Object.entries(drillButtons)){
    b.hidden=!!knock&&!warm.list.includes(id)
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
  put(tag,knock?(warm.done?'All warmed up':'Before the match'):warm.mixed?(warm.done?'All done · Mixed':'Mixed · Do this now'):'Do this now')
  put(name,knock&&warm.done?'Match time!':live.ask)
  put(how.firstChild,keyLabel(knock&&game.beginner?' ':Object.keys(keys).find(k=>keys[k]===live.shot)))
  how.firstChild.hidden=touchEnabled()
  put(how.lastChild,live.tip.split('. ').at(-1).replace(/\.$/,''))
  if(dots.childElementCount!==warm.reps)dots.replaceChildren(...Array.from({length:warm.reps},()=>document.createElement('s')))
  for(const [i,dot] of [...dots.children].entries())dot.classList.toggle('on',i<n)
  dots.hidden=warm.mixed
  const after=warm.next
  put(next,warm.mixed?'Random order':knock&&!after?n+' of '+warm.reps+' · Then the match':after?n+' of '+warm.reps+' · Then '+warmups[after].name:n+' of '+warm.reps+' · Then mixed')
}
let seated=preferences.skins[0]
const cast=castPicker(()=>{
  const now=preferences.skins[0]
  const free=kind=>now!==seated&&!(cupMatch()&&!!game.school===(kind==='uaap'))
  if(cup&&!cup.over&&free('cup')){cup=reseat(cup,seated,now);saveCup(cup)}
  if(running()&&free('uaap')){season=reseatSeason(season,seated,now);saveSeason(season)}
  seated=now
  showPick()
})
const showStyle=stylePicker('welcomeStyle',()=>{
  savePreferences()
  applyStyle()
  showPick()
})
// Where you play. Online it is the host's choice.
function goTo(id){if(setVenue(id,court))draw(ctx,game)}
// The season has its own hall. Everything else is played where you like.
const hall=()=>game.school?'varsity':preferences.court
const league=mode=>mode==='uaap'||mode==='own'
const uaapPage=()=>home.dataset.view==='cup'?page==='uaap':home.dataset.view==='setup'&&league(pick.mode)
function showCourt(){
  const canvas=$('place'),box=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,2)
  $('courtPick').children[1].textContent=venueOf(preferences.court).name
  if(!box.width)return
  canvas.width=Math.round(box.width*ratio)
  canvas.height=Math.round(box.height*ratio)
  drawPlace(canvas,uaapPage()?'varsity':preferences.court,.16)
}
function courtList(){
  courtCards($('courtList'),preferences.court,id=>{
    preferences.court=id
    savePreferences()
    goTo(hall())
    showCourt()
    const at=[...$('courtList').children].findIndex(b=>b.value===id)
    courtList()
    $('courtList').children[at].focus()
  })
}
$('courtPick').onclick=()=>{
  courtList()
  $('courtBox').showModal()
  $('courtList').querySelector('[aria-pressed=true]').focus()
}
$('courtClose').onclick=()=>$('courtBox').close()
const mark=(box,on)=>{for(const b of $(box).children)b.setAttribute('aria-pressed',on(b.value))}
const cupMatch=()=>!!game.cup&&inProgress()
const inProgress=()=>!['ready','over'].includes(game.phase)
const standing=()=>game.knock?'Warm-up before your tournament match':(game.cup?'Tournament':modes[rules.mode])+(game.match?'  '+game.score.join(' – '):'')
function showPick(){
  const {view}=home.dataset,setup=view==='setup',{mode}=pick
  const practice=drills.includes(mode),uaap=league(mode),own=mode==='own',event=mode==='cup'||uaap,teams=event&&pick.pairs,pair=mode==='doubles'||teams
  const wins=readWins(teams),[won,shared]=[false,true].map(pairs=>{const all=readWins(pairs);return Object.keys(all).filter(l=>all[l])})
  if(view==='cup'){showCup();return}
  const lineup=()=>cast.lineup(teams?uaap?'uaapPairs':'pairs':mode,!setup,undefined,uaap&&setup?skin=>dress(skin,pick.school):undefined)
  lineup()
  const titles=readTitles(),held=schools.filter(s=>titles[s.id])
  // What you are in the middle of, or what you have won.
  const notes={
    cup:cupOn()?rounds[roundOf(cup)]+' next, against '+nameOf(foeOf(cup)):shared.length?'Cups won: '+(won.length?won.length+' singles, ':'')+shared.length+' doubles':won.length?'Cups won: '+won.join(', '):'Win three matches in a row',
    uaap:held.length?'Titles won: '+held.map(s=>s.name).join(', '):'Play for a school, five matches each round',
    own:titles.own?'Won '+(titles.own===1?'once':titles.own+' times')+'. Your rules':'You pick the matches, sets and points'
  }
  if(running())notes[seasonStyle()]=stageName(stageOf(season),season.results.length)+', against '+schoolOf(tieNow(season).foe).name
  const live=styleRows.map(b=>b.value).filter(going),current=live.includes(mode)?mode:live[0]||(event?mode:'cup')
  for(const b of styleRows){
    const on=live.includes(b.value)
    b.classList.toggle('going',on)
    b.lastChild.textContent=(on?'Continue: ':'')+notes[b.value]
    b.setAttribute('aria-current',b.value===current)
  }
  $('cupRow').lastChild.textContent=unlocked?'A cup, UAAP, or your own':'A cup, or make your own'
  for(const b of gameButtons)b.setAttribute('aria-current',b.value===(practice?'practice':event?'cup':'match'))
  $('goOn').hidden=!inProgress()
  $('endSolo').textContent=game.match?'End match':'End it'
  $('resumeSolo').lastChild.textContent=standing()
  if(!setup)return
  showWarm()
  showStyle()
  home.classList.toggle('practice',practice)
  home.classList.toggle('pairs',pair||uaap)
  $('setupTitle').textContent=practice?'Warm-up':mode==='cup'?'Knockout cup':event?modes[mode]:'New match'
  $('sidePick').hidden=practice||event
  $('schoolPick').hidden=!uaap
  mark('schools',v=>v===pick.school)
  $('fanNote').hidden=!uaap||!unlocked
  home.classList.toggle('uaap',uaap)
  home.classList.toggle('own',own)
  for(const id of ['matchPick','setPick','pointPick'])$(id).hidden=!own
  // Set once, and kept from match to match. Here there is enough to choose.
  $('stylePlay').hidden=own
  $('setupTired').hidden=practice||preferences.beginner
  showStamina()
  mark('ownMatches',v=>+v===pick.own.matches)
  mark('ownSets',v=>+v===pick.own.sets)
  mark('ownPoints',v=>+v===pick.own.points)
  mark('sides',v=>v===mode)
  $('cupPick').hidden=!event
  mark('cupSort',v=>(v==='two')===pick.pairs)
  $('gameInfo').textContent=about[teams&&!uaap?'pairs':mode]+(mode==='match'||mode==='doubles'?' First to '+preferences.target+' wins.':'')+
    (own?' '+(pick.own.matches===1?'One match':'Five matches')+' per team, '+(pick.own.sets===3?'best of three sets to ':'one set to ')+pick.own.points+'.':'')
  $('drillPick').hidden=!practice
  $('feedPick').hidden=mode!=='trainer'
  // Practice starts with one question. The rest is there for whoever wants it.
  const {list,reps}=pick.warm
  $('moreOptions').hidden=!practice||mode==='footwork'
  $('moreOptions').setAttribute('aria-expanded',detailed)
  $('moreOptions').firstChild.textContent=detailed?'Fewer options':'More options'
  $('moreOptions').lastChild.textContent=detailed?'':(mode==='warmup'?list.length+(list.length===1?' shot, ':' shots, ')+reps+' of each, ':'Speed: ')+pick.level.toLowerCase()
  $('warmPick').hidden=mode!=='warmup'||!detailed
  $('partnerPick').hidden=!pair||uaap
  $('levelPick').hidden=mode==='footwork'||practice&&!detailed
  $('levelNote').textContent=uaap?'How good are the other teams?':teams?'How good are the other pairs?':mode==='cup'?'How good are the players?':pair?'How good are your opponents?':mode==='warmup'?'How fast does your partner hit?':'How good is your opponent?'
  mark('soloMode',v=>v===mode)
  mark('soloLevel',v=>v===pick.level)
  for(const b of $('soloLevel').children)b.lastChild.textContent=mode==='cup'&&wins[b.value]?'Cup won':levelNotes[b.value]
  mark('partnerLevel',v=>v===pick.partner)
  mark('feeds',v=>pick.shots.includes(v))
  $('playSolo').textContent=practice?'Start':mode==='uaap'?'Start season':event?'Start tournament':'Start match'
  more()
  $('setupNote').textContent=uaap&&running()?'This ends your '+(season.own?'tournament':'season')+' with '+schoolOf(season.school).name+'.':mode==='cup'&&cup&&!cup.over?'This ends the tournament you are in, at the '+rounds[roundOf(cup)].toLowerCase()+'.':
    inProgress()&&game.match?'This ends your '+modes[rules.mode].toLowerCase()+' match at '+game.score.join(' – '):''
}
// Small screens cannot fit every question. Say so when some are below.
const choices=$('setupView').querySelector('.choices')
const more=()=>$('setupView').classList.toggle('more',choices.scrollHeight-choices.clientHeight-choices.scrollTop>14)
choices.onscroll=more
new ResizeObserver(more).observe(choices)
function showView(view){
  home.dataset.view=view
  showPick()
  choices.scrollTop=0
  $('homeView').inert=view!=='home'
  $('stylesView').inert=view!=='styles'
  $('setupView').inert=view!=='setup'
  $('cupView').inert=view!=='cup'
  showCourt()
  const first=view==='setup'?$('playSolo'):view==='styles'?styleRows.find(b=>b.ariaCurrent==='true'):view==='cup'?$('playCup'):!$('goOn').hidden?$('resumeSolo'):gameButtons.find(b=>b.ariaCurrent==='true')
  first.focus({preventScroll:true})
}
// The draw, and who you play next.
function showCup(){
  const uaap=page==='uaap'
  // Only with a match of yours coming up.
  $('cupTired').hidden=preferences.beginner||(uaap?review||seasonOver(season):!!cup.over)
  showStamina()
  home.classList.toggle('uaap',uaap)
  $('bracket').hidden=uaap
  $('league').hidden=!uaap
  if(uaap){showLeague();return}
  const me=preferences.skins[0],mate=mateOf(cup)
  showStory(cup,me,cupMatch()&&!game.school)
  $('trophy').lastElementChild.textContent=cup.level
  cast.lineup('cup',false,{mate:cup.pairs&&{skin:mate,racket:mateRacket(mate),lefty:preferences.lefties[1],note:'Partner'},
    foes:cup.over?[]:[foeOf(cup)].flat().map(skin=>({skin,racket:foeRacket(skin),note:styleOf(skin).name}))})
}
// Both sides in uniform: the home side in its colours, the visitors in the other kit.
function uniforms(){
  const {foe,home:host,guest,atHome}=tieNow(season),away=guestKit(guest,host)
  return {ours:skin=>dress(skin,season.school,!atHome&&away),theirs:skin=>dress(skin,foe,atHome&&away)}
}
function showLeague(){
  const end=seasonOver(season),playing=cupMatch()&&!!game.school
  if(end)review=false
  showSeason(season,{review,playing})
  $('trophy').lastElementChild.textContent=season.own?'My cup':'UAAP'
  const {ours,theirs}=end?{ours:skin=>dress(skin,season.school)}:uniforms(),foes=end||review?[]:opponents(season)
  cast.lineup('cup',false,{mate:season.pairs&&(end||review||foes.length>1)&&{skin:ours(season.mate),racket:mateRacket(season.mate),lefty:preferences.lefties[1],note:'Partner'},
    foes:foes.map(skin=>({skin:theirs(skin),racket:foeRacket(skin),note:schoolOf(tieNow(season).foe).name}))},ours)
}
$('cupHome').onclick=()=>showView('styles')
$('newCup').onclick=()=>newTournament()
function newTournament(){
  if(page==='uaap'){
    Object.assign(pick,{mode:seasonStyle(),own:{...season.own?season.rules:pick.own},school:season.school,pairs:season.pairs,level:stageOf(season)==='won'?harder(season.level)||season.level:season.level})
    showView('setup')
    return
  }
  pick.mode='cup'
  pick.pairs=!!cup.pairs
  if(cup.pairs)pick.partner=cup.help
  pick.level=cup.over==='won'?harder(cup.level)||cup.level:cup.level
  showView('setup')
}
$('playCup').onclick=()=>{
  const uaap=page==='uaap'
  if(uaap?seasonOver(season):cup.over){newTournament();return}
  if(uaap&&review){review=false;showView('cup');return}
  unlock()
  if(!cupMatch()||!!game.school!==uaap){
    saveRules(uaap?{...rules,mode:'uaap',level:season.level,pairs:season.pairs}:{...rules,mode:'cup',level:cup.level,pairs:!!cup.pairs,partner:cup.help||rules.partner})
    // A new match starts with a warm-up. The next set of one does not.
    const fresh=!uaap||!setsNow(season).length
    game=preferences.aids.knock&&fresh?knocking():createGame()
    goTo(hall())
    home.close()
    start()
  }else home.close()
  hud()
}
// The last point is in. Write the score down at once, then show the draw.
function cupOver(show){
  if(game.school){leagueOver(show);return}
  if(!game.counted){
    game.counted=true
    cup=record(cup,game.score)
    saveCup(cup)
    if(cup.over==='won')addWin(cup.level,cup.pairs)
  }
  if(!show||home.open)return
  input.clear()
  touch.reset()
  page='cup'
  home.showModal()
  showView('cup')
  if(cup.over==='won'){cast.play('siu');confetti();shout(1)}
  else if(cup.over)cast.play('cry')
}
// Your match in the tie is over. The rest of the team plays at once.
function leagueOver(show){
  if(!game.counted){
    game.counted=true
    season=playSeason(season,game.score)
    saveSeason(season)
    // At 2 – 2 the tie goes on. Otherwise there is a result to look at first.
    // Between two sets there is only the next set.
    review=season.tie.length!==4&&!setsNow(season).length
    if(stageOf(season)==='won')addTitle(season.own?'own':season.school)
  }
  if(!show||home.open)return
  input.clear()
  touch.reset()
  page='uaap'
  home.showModal()
  showView('cup')
  const end=stageOf(season)
  if(end==='won'){cast.play('siu');confetti();shout(1)}
  else if(['out','fourth'].includes(end))cast.play('cry')
}
function showMenu(){
  if(paused)pause()
  input.clear()
  touch.reset()
  Object.assign(pick,{mode:rules.mode,level:rules.level,partner:rules.partner,pairs:rules.pairs,shots:[...rules.shots],warm:readWarm(rules.warm)})
  if(!home.open)home.showModal()
  showView('home')
}
$('menu').onclick=showMenu
// One step back: from anything about a tournament to the list of them.
const before=()=>home.dataset.view==='cup'||home.dataset.view==='setup'&&(pick.mode==='cup'||league(pick.mode))?'styles':'home'
$('backHome').onclick=()=>showView(before())
$('stylesHome').onclick=()=>showView('home')
// Esc goes one step back. There is nothing behind the menu until a game is on.
function stepBack(e){
  e.preventDefault()
  if(e.repeat)return
  if(home.dataset.view!=='home')showView(before())
  else if(inProgress())home.close()
}
home.oncancel=stepBack
// Arrow keys walk through any menu list.
for(const box of [home,$('pauseMenu')])box.addEventListener('keydown',e=>{
  if(box===home&&e.key==='Escape'){stepBack(e);return}
  const by={ArrowDown:1,ArrowUp:-1}[e.key]
  if(!by)return
  e.preventDefault()
  const all=[...box.querySelectorAll('button')].filter(b=>b.offsetParent&&!b.closest('[inert],.stage'))
  all[(all.indexOf(document.activeElement)+by+all.length)%all.length]?.focus()
})
// Someone who has never been here is asked once whether to start with a lesson.
let newcomer=false
try{newcomer=!['prefs','rules','seen'].some(k=>localStorage.getItem('feather.'+k))}catch{}
const preview=new Preview($('sample'))
$('first').onclose=()=>{
  try{localStorage.setItem('feather.seen','1')}catch{}
  preview.stop()
  layoutCourt()
}
$('firstNo').onclick=()=>$('first').close()
$('firstYes').onclick=()=>{
  $('first').close()
  // A match waits behind the lesson, still paused.
  $('pauseMenu').close()
  coach.open()
}
// Before the lesson: which controls, and what they do.
const showLessonStyle=stylePicker('lessonStyle',()=>{
  savePreferences()
  applyStyle()
  showStyle()
  showPlan()
  preview.start()
})
function showPlan(){
  $('firstNote').textContent=lessonCount()+' short steps, about a minute. Each one is shown to you first.'
}
function learn(first=false){
  $('firstTitle').textContent=first?'First time playing?':'Learn to play'
  $('firstNo').textContent=first?'Skip to the menu':'Back'
  showLessonStyle()
  showPlan()
  $('first').showModal()
  preview.start()
}
$('beginLesson').onclick=()=>learn()
$('homeSettings').onclick=()=>openSettings()
const showOpened=secretBox(()=>inProgress()&&game.match&&!game.knock?'This ends the match you left at '+game.score.join(' – ')+'.':'')
$('multi').onclick=()=>room.open()
$('resumeSolo').onclick=()=>home.close()
$('endSolo').onclick=()=>leaveGame()
$('playSolo').onclick=()=>{
  unlock()
  const {own,...picked}=structuredClone(pick)
  saveRules({...rules,...picked,mode:league(pick.mode)?'uaap':pick.mode})
  if(league(pick.mode)){
    const custom=pick.mode==='own'
    if(custom)saveOwn(own)
    season=newSeason(pick.level,pick.school,preferences.skins[0],{pairs:pick.pairs,mate:preferences.cast[1],...(custom?{own}:{})})
    saveSeason(season)
    page='uaap';review=false
    game=createGame()
    showView('cup')
    return
  }
  if(pick.mode==='cup'){
    page='cup'
    cup=pick.pairs?newPairs(pick.level,preferences.skins[0],{mate:preferences.cast[1],help:pick.partner}):newCup(pick.level,preferences.skins[0])
    saveCup(cup)
    game=createGame()
    showView('cup')
    return
  }
  home.close()
  game=createGame()
  goTo(hall())
  start()
  hud()
}
// Closing the room without a match goes back to the menu, never to an empty court.
lobby.addEventListener('close',()=>{if(!room.active&&!inProgress())showMenu()})
let solo,saved
const coach=tutorial({
  input,sound,unlock,hint:t=>showHint(t),
  // A thumb that started the step keeps what it holds.
  swap(next,holding){
    if(!holding)touch.reset()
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
    if(!play&&!inProgress())showMenu()
  }
})
$('learn').onclick=()=>learn()
function onlineControls(on){
  touch.reset()
  input.clear()
  document.body.classList.toggle('online',on)
  $('pause').lastChild.textContent=on?'Menu':'Pause'
}
const room=friends({
  begin(){
    home.close()
    document.body.classList.toggle('watching',room.watching)
    $('watchBar').hidden=!room.watching
    if(!solo)solo=game
    if(paused)pause()
    goTo(room.court)
    onlineControls(true)
  },
  rematch(m){end.waiting(m)},
  slow(){toast('Slow connection. Shots may look a little late.',3200)},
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
    document.body.classList.remove('watching')
    $('watchBar').hidden=true
    game=solo
    solo=null
    goTo(hall())
    onlineControls(false)
    $('hit').dataset.ready=''
    if(paused)pause()
    ending(performance.now())
    hud()
    if(!inProgress())showMenu()
  }
})
$('friends').onclick=()=>room.watching?room.browse():room.active?room.leave():leaveGame()
// For good: the next one starts from 0 – 0. In a tournament that is the same round again.
function leaveGame(){
  replay.stop()
  showReplay(null)
  if(paused)pause()
  game=createGame()
  hud()
  showMenu()
}
$('watchBar').lastChild.onclick=()=>room.browse()
// Browsers only allow sound once someone has touched the page.
for(const kind of ['pointerdown','click','keydown'])window.addEventListener(kind,unlock,true)
// One less thing to watch while learning. Online the host decides.
function stamina(){return preferences.aids.stamina&&!preferences.beginner}
function createGame(){
  if(rules.mode==='uaap'&&running())return seasonGame()
  if(rules.mode==='cup'||rules.mode==='uaap')return cupGame()
  const [foe,partner,second]=castGame(preferences.cast,preferences.skins[0],rules.mode)
  preferences.skins[1]=foe
  if(rules.mode==='doubles')return new SoloDoubles(rules,sound,preferences,{target:preferences.target,
    cast:[partner,second],gear:[partner,second].map((skin,i)=>preferences.gear[i]>=0?preferences.gear[i]:kitAt(skin).racket),
    stats:preferences.aids.stats,stamina:stamina(),beginner:preferences.beginner,moveAssist:touchEnabled()&&preferences.touch.assist
  })
  const next=new Practice(rules.mode==='rally',sound,{...rules,lefty:preferences.lefty,foeLefty:rules.mode==='match'&&preferences.lefties[0],target:preferences.target,...character(foe,rules.level)})
  next.stamina=stamina()&&!next.warm
  next.beginner=preferences.beginner
  next.moveAssist=touchEnabled()&&preferences.touch.assist
  return next
}
// You and your opponent play like the characters you picked. Lessons and
// warm-ups stay the same for everyone.
function character(foe,level){
  if(!preferences.aids.stats||rules.mode!=='match')return {}
  return {edges:[edge(preferences.skins[0]),edge(foe)],tune:tuneFor(level,1,foe)}
}
// A new racket hand counts at once, or after the rally if one is going on.
function takeHands(){
  const games=game.match?.games,{lefty,lefties}=preferences
  takeHand(games?.[0]||game,lefty)
  // In a tournament only your partner is yours to change.
  if(games)lefties.forEach((left,i)=>takeHand(games[i+1],left&&(!game.cup||i===1)))
  else if(rules.mode==='match'&&!game.cup)takeHand(game,lefties[0],game.bot)
}
function takeHand(g,left,a=g.player){
  const {phase}=g
  if(!!a.lefty===left||g.serviceKey||phase==='incoming'||phase==='outgoing'||phase==='cover')return
  if(phase==='serve'&&a.serviceSide){
    // The shuttle for the serve goes in the other hand too. Bots finish theirs first.
    if(g.cpu||a===g.bot)return
    g.path=[g.p={...g.p,x:2*a.x-g.p.x}]
  }
  a.lefty=left
}
function foeRacket(skin){return kitAt(skin).racket??(typeof skin==='string'?0:skin%rackets.length)}
function mateRacket(skin){return preferences.gear[0]>=0?preferences.gear[0]:foeRacket(skin)}
function pairGame(){
  const [a,b]=foeOf(cup),mate=mateOf(cup),round=roundOf(cup),{skins,rackets,lefty,lefties}=preferences
  const next=new SoloDoubles({level:cup.level,partner:cup.help},sound,{skins:[skins[0],a],rackets:[rackets[0],foeRacket(a)],lefty,lefties:[false,lefties[1]]},{
    target:cupTarget,cast:[mate,b],gear:[mateRacket(mate),foeRacket(b)],tunes:[a,b].map(skin=>duoFor(cup.level,round,skin)),
    stats:preferences.aids.stats,stamina:stamina(),beginner:preferences.beginner,moveAssist:touchEnabled()&&preferences.touch.assist
  })
  return Object.assign(next,{cup:rounds[round],names:{bot:nameOf(a),partner:nameOf(mate),rival:nameOf(b)}})
}
// Your match in the tie, everybody in uniform.
function seasonGame(){
  const {foe,home:host,guest,rivalry,stage}=tieNow(season),step=stepOf(season),{level,mate}=season,[a,b]=opponents(season)
  const {ours,theirs}=uniforms(),{skins,rackets,lefty,lefties}=preferences,extra={stamina:stamina(),beginner:preferences.beginner,moveAssist:touchEnabled()&&preferences.touch.assist}
  const sets=setsNow(season),target=season.rules.points,set=season.rules.sets===3?' · Set '+(sets.length+1)+(sets.length?' ('+tally(sets).join(' – ')+')':''):''
  const known={cup:schoolOf(host).name+' vs '+schoolOf(guest).name+set,school:season.school,skin:ours(skins[0]),big:rivalry||stage==='final'}
  if(b!==undefined){
    const next=new SoloDoubles({level,partner:partnerLevel({level})},sound,{skins:[ours(skins[0]),theirs(a)],rackets:[rackets[0],foeRacket(a)],lefty,lefties:[false,lefties[1]]},{
      target,cast:[ours(mate),theirs(b)],gear:[mateRacket(mate),foeRacket(b)],tunes:[a,b].map(skin=>duoFor(level,step,skin)),stats:preferences.aids.stats,...extra
    })
    return Object.assign(next,known,{names:{bot:nameOf(a),partner:nameOf(mate),rival:nameOf(b)}})
  }
  const next=new Practice(false,sound,{...rules,lefty,mode:'match',level,tune:tuneFor(level,step,a),target,
    ...(preferences.aids.stats?{edges:[edge(skins[0]),edge(a)]}:{})})
  return Object.assign(next,extra,known,{names:{bot:nameOf(a)},friendSkin:theirs(a),friendRacket:foeRacket(a)})
}
// A short knock-up before a tournament match, in the clothes you play in:
// with your opponent in singles, and with your partner on the other side in doubles.
function knocking(){
  const match=createGame(),pair=!!match.doubles,mate=!pair?null:match.school?season.mate:mateOf(cup)
  const next=new Practice(false,sound,{mode:'warmup',warm:knockUp,level:rules.level==='Easy'?'Easy':'Normal',
    lefty:preferences.lefty,foeLefty:pair&&preferences.lefties[1]})
  next.stamina=false
  next.beginner=preferences.beginner
  next.moveAssist=touchEnabled()&&preferences.touch.assist
  return Object.assign(next,{knock:pair?'partner':'opponent',school:match.school,skin:match.skin,names:{bot:pair?nameOf(mate):match.names.bot},
    friendSkin:!pair?match.friendSkin:match.school?uniforms().ours(mate):mate,friendRacket:pair?mateRacket(mate):match.friendRacket})
}
// On to the match itself, by the button or once every shot has been played.
let warmedAt=null
function toMatch(){
  if(!game.knock)return
  if(paused)pause()
  warmedAt=null
  input.clear()
  touch.reset()
  game=createGame()
  start()
  hud()
}
function warmedUp(ms){
  if(!game.knock||!game.warm.done||paused||home.open){warmedAt=null;return}
  if(ms-(warmedAt??=ms)>1500)toMatch()
}
$('skipWarm').onclick=()=>{$('skipWarm').blur();toMatch()}
wearing.now=skin=>game.school?game.skin:skin
function cupGame(){
  const live=rules.mode==='cup'&&cup&&!cup.over
  if(live&&cup.pairs)return pairGame()
  const foe=live?foeOf(cup):preferences.skins[1],round=live?roundOf(cup):0,level=live?cup.level:rules.level
  const next=new Practice(false,sound,{...rules,lefty:preferences.lefty,mode:'match',level,tune:tuneFor(level,round,foe),target:cupTarget,
    ...(preferences.aids.stats?{edges:[edge(preferences.skins[0]),edge(foe)]}:{})})
  next.stamina=stamina()
  next.beginner=preferences.beginner
  next.moveAssist=touchEnabled()&&preferences.touch.assist
  if(live)Object.assign(next,{cup:rounds[round],names:{bot:nameOf(foe)},friendSkin:foe,friendRacket:foeRacket(foe)})
  return next
}
// Between points V opens the emote wheel. If V is one of your shots, the next free key does it.
const emoteKey=()=>['v','b','n'].find(key=>!actionFor(key))||'v'
const cheerable=()=>!!game.match&&!game.tutorial&&!coach.active&&!replay.active&&!paused&&!room.watching&&game.phase==='rest'&&
  !home.open&&!settings.open&&!lobby.open&&!$('castBox').open
const wheel=emoteWheel({
  layer:$('wheel'),button:$('emote'),can:cheerable,touch:touchEnabled,rotated,hotkey:emoteKey,
  play(id){
    $('emote').blur()
    if(room.active)room.cheer(id)
    else game.cheer?.(id)
  },
  // Bots wait while you look. Friends do not.
  choosing(on){if(!room.active)game.choosing=on}
})
// Straight on to the next serve. Online the winners of the point decide, and
// the others can only ask them.
function skippable(){
  if(!game.match||game.tutorial||coach.active||replay.active||paused||room.watching||game.phase!=='rest')return null
  return room.active?game.skip:game.wait>skipTime&&!game.skipping?{ours:true}:null
}
function nextPoint(){
  const on=skippable()
  if(!on||on.mine)return
  if(room.active)room.next()
  else if(game.next())replay.ready=null
}
$('next').onclick=e=>{e.currentTarget.blur();nextPoint()}
function offerEmotes(){
  const free=cheerable()
  wheel.update()
  const on=skippable()
  if($('cheers').hidden!==(!free&&!on))$('cheers').hidden=!free&&!on
  if($('emote').hidden===free)$('emote').hidden=!free
  if($('next').hidden===!!on)$('next').hidden=!on
  if(on){
    const asked=on.ours&&on.asked
    write($('next').firstChild,asked?(on.by||'They')+' is ready · Next point':on.ours?'Next point':on.mine?'Asked. Up to them':'Ask to play on')
    $('next').disabled=!!on.mine
    $('next').classList.toggle('join',!!asked)
  }
  if(!free)return
  write($('emote').firstChild,emoteKey().toUpperCase())
}
$('sound').onclick=()=>{
  const off=mute()
  $('waves').setAttribute('d',off?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14')
  $('sound').title=off?'Enable sound (M)':'Mute sound (M)'
  $('sound').setAttribute('aria-label',$('sound').title)
}
const touch=touchControls({
  blocked:()=>paused||end.open||settings.open||lobby.open||home.open,
  press(key){
    input.add(key)
    if(coach.active)coach.press(key)
    else if(room.active)room.press(key,true)
    else game.press(key)
  },
  // Drag Smash up to jump, and Clear or Drop too when the shuttle is overhead.
  canJump:key=>key==='l'||!coach.active&&(key==='i'||key==='j')&&game.phase==='incoming'&&!game.fault&&!game.netOnly&&!game.player.receiving,
  // Drag to the backhand spot, the same as holding Shift.
  canTurn:(key,under)=>key in keys&&key!=='k'&&!coach.active&&onBackhand(game,under),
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
    if(coach.showing){coach.begin();return}
    if(paused||!game.beginner||!['incoming','serve'].includes(game.phase))return
    const key=aimKeys[i]
    if(room.active){room.press(key,true);room.press(key,false)}
    else game.press(key)
    button.blur()
  }
})
const shotNotes={Drop:'Soft, short',Drive:'Flat, fast',Smash:'Hard, down',Clear:'High, deep',Net:'Just over',Push:'Flat, past them',Block:'Soft, short',Lift:'High, deep',Short:'Low, short',High:'High, deep'}
const moveKeys=()=>['w','a','s','d'].map(keyLabel).join('')
function refreshBindings(){
  lanes.forEach((b,i)=>b.querySelector('kbd').textContent=keyLabel('asd'[i]))
  $('swing').querySelector('kbd').textContent=keyLabel(' ')
  for(const [key,i] of Object.entries(keys))buttons[i].querySelector('kbd').textContent=keyLabel(key)
  court.setAttribute('aria-label',touchEnabled()?'Left stick to move and aim. Tap a shot or swipe up on Smash to jump.':'Move and aim with '+moveKeys()+'. '+Object.entries(keys).filter(([k])=>!game.beginner||k!=='k').map(([key,i])=>keyLabel(key)+' for '+shots[i].name).join(', '))
}
refreshBindings()
$('setup').onclick=()=>openSettings(room.active)
function applyStyle(){
  if(room.active){refreshBindings();return}
  if(preferences.beginner&&!game.beginner&&!game.warm&&game.shot===1)game.shot=null
  game.beginner=preferences.beginner
  game.moveAssist=touchEnabled()&&preferences.touch.assist
  game.stamina=stamina()&&!game.warm
  if(!game.stamina)game.energy=100
  refreshBindings()
}
settings.addEventListener('apply',()=>{
  touch.reset()
  applyTouch()
  resize(court)
  applyStyle()
  playTo(preferences.target)
})
// A new winning score counts at once, unless somebody already has that many.
function playTo(target){
  if(room.active||game.cup||!game.match||game.phase==='over'||Math.max(...game.score)>=target)return
  if(game.match.ids)game.match.target=target
  game.target=target
}
settings.onclose=()=>{
  if(home.open)showPick()
  input.clear()
  hud()
  draw(ctx,game)
}
// Everything you can do during a match sits behind this one button.
// Online, whether it is the connection or this device that holds things up.
function health(){
  const ms=room.trip,hz=pace.rate,lines=['The match keeps going while this is open.']
  if(ms!==null)lines.push(grade(ms)+' · '+ms+' ms')
  if(hz)lines.push(hz<45?'This device is running slow · '+hz+' frames a second. Closing other tabs and apps helps.':'This device runs smoothly · '+hz+' frames a second')
  return lines.join('\n')
}
setInterval(()=>{if(room.active&&$('pauseMenu')?.open)$('pauseInfo').textContent=health()},1000)
function pause(){
  input.clear()
  touch.reset()
  paused=!paused
  const box=$('pauseMenu'),on=room.active
  document.body.classList.toggle('paused',paused)
  if(!paused){box.close();$('pause').blur();return}
  $('pauseTitle').textContent=room.watching?'Watching':on?'Match menu':'Paused'
  $('pauseInfo').textContent=on?health():matchLine()
  $('resume').firstChild.textContent=on?'Back to the match':'Resume'
  $('friends').firstChild.textContent=room.watching?'Stop watching':on||game.match||game.knock?'Leave match':'End warm-up'
  $('restart').firstChild.textContent=game.match?'Restart match':'Start over'
  for(const id of ['restart','learn','menu'])$(id).hidden=on
  if(game.cup||game.knock)$('restart').hidden=true
  // Two ways out of a game on this device. Each says what happens to it.
  const said={menu:game.match?'This match waits for you':'You can come back to it',
    friends:on?'':game.knock?'Play this round later':game.cup?'This round starts over later':game.match?'Ends it at '+game.score.join(' – '):'Ends it here'}
  for(const id in said)$(id).lastChild.textContent=said[id]
  box.showModal()
  $('resume').focus()
}
const matchLine=()=>$('mode').textContent+(game.match?'  ·  '+names(game).map((n,i)=>n+' '+game.score[i]).join(' – '):'')
$('pauseMenu').oncancel=e=>{e.preventDefault();pause()}
$('resume').onclick=()=>pause()
$('restart').onclick=()=>start()
$('pause').onclick=pause
let toasting
function toast(text,ms=1100){
  label('net',text)
  $('net').hidden=false
  clearTimeout(toasting)
  toasting=setTimeout(()=>{$('net').hidden=true},ms)
}
function focusMode(on){
  document.body.classList.toggle('focusPlay',on)
  $('full').setAttribute('aria-label',on?'Exit full court':'Fullscreen')
  resize(court)
}
function layoutCourt(){
  courtLayout()
  // The sample rally borrows the court while its window is open.
  if(preview.on){preview.pad.show();preview.fit();return}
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
  // A tournament match is played once. The draw decides what comes next.
  if(game.cup&&game.phase!=='ready')return
  if(paused)pause()
  if(game.phase!=='ready')game=createGame()
  game.start()
}
$('hit').onclick=start
const replay=new Replay()
const calm=matchMedia('(prefers-reduced-motion:reduce)')
$('skipReplay').onclick=e=>{e.currentTarget.blur();replay.stop();showReplay(null)}
// Replays can be watched from either end. It stays that way until you switch back.
let behind=false
$('replaySide').onclick=e=>{e.currentTarget.blur();behind=!behind}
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
  const mine=canVote(),asked=poll?.yes>0&&!room.watching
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
  box.querySelector('s').style.width=Math.min(100,(poll?poll.left/(asked?4:restTime-.9):(game.match?.wait??game.wait??0)/(restTime-.4))*100)+'%'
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
  replay.record(picked,ms,preferences.aids.replay)
  if(room.active)watchTogether(ms)
  const view=replay.active?replay.view(ms):null
  showReplay(view)
  if(!view)return false
  const {hit}=view
  if(hit)sound('hit',hit.power,false,hit.stroke,hit.x,hit.y,hit.air)
  drawReplay(ctx,view.game,view,calm.matches,behind)
  return true
}
// ---- The end of a match ----
// Match point first, then the winners and the finish they chose, then the score.
const finale=new Finale(),picker=finishPicker($('finishPick'),chooseFinish)
let cheered=null,scene=null
function chooseFinish(id){
  if(finale.pick(id)&&room.active)room.finish(id)
}
$('skipFinale').onclick=e=>{e.currentTarget.blur();finale.skip()}
// Draws the winners once it is their turn. False means draw the game as usual.
let setOver=null
function ending(ms){
  // The end of a set is not the end of the match: a short pause, then the next one.
  if(game.school&&game.phase==='over'&&!coach.active&&(game.setOnly??=setOnly(season,game.score))){
    if(replay.active||replay.waiting)setOver=ms
    cupOver(ms-(setOver??=ms)>1400)
    return false
  }
  setOver=null
  if(coach.active)finale.clear()
  const view=coach.active?null:finale.update(game,ms,replay.active||replay.waiting)
  const {done}=finale,alone=!!game.watching||!!game.cup
  picker.update(finale,game)
  document.body.classList.toggle('finale',!!view)
  document.body.classList.toggle('matchOver',finale.at!==null)
  const plate=$('winners')
  const named=!!view&&(!done||alone)
  if(plate.hidden===named)plate.hidden=!named
  plate.classList.toggle('sorry',view?.cut>=0)
  if(!plate.hidden){
    write(plate.firstElementChild,view.cut>=0?'Meanwhile…':verdict(game,names(game)))
    // People in the stands have no results panel, so the score joins the name.
    write(plate.lastElementChild,done?game.score.join(' – '):'')
  }
  $('skipFinale').hidden=!view||done
  end.update(game,names(game),done&&!alone)
  if(game.cup&&game.phase==='over'&&!coach.active)cupOver(done)
  scene=view
  if(!view){cheered=null;return false}
  // The crowd goes with the big moments, and the floor shakes with a landing.
  const show=finishes[view.id]
  if(!cheered){cheered={shouts:0,hit:false};shout(.8)}
  if(show&&!done){
    while(cheered.shouts<show.shout.length&&view.t>=show.shout[cheered.shouts]){cheered.shouts++;shout(1)}
    if(show.hit&&!cheered.hit&&view.t>=show.hit){cheered.hit=true;sound('brake',1,false,0,0)}
  }
  drawFinale(ctx,game,view,calm.matches)
  return true
}
function write(el,text){if(el.textContent!==text)el.textContent=text}
const end=results({
  levels:Object.keys(levels),level:()=>rules.level,
  setLevel:level=>saveRules({...rules,level}),
  rematch:start,
  solo:[['Player & emotes',()=>cast.open(me)],['Settings',()=>openSettings()],['Main menu',showMenu]],
  online:[['Switch teams',()=>room.regroup('line')],['Change player',()=>room.regroup('look')],
    ['Match settings',()=>room.regroup('match')],['Leave room',()=>room.leave()]]
})
window.onkeydown=e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(lobby.open)return
  if(settings.open){setupKey(e);return}
  if($('castBox').open||$('first').open)return
  if(coach.down(e))return
  const key=e.key.toLowerCase()
  if(paused){
    if(key==='escape'||key==='p')e.preventDefault()
    if(e.repeat)return
    if(key==='escape'||key==='p')pause()
    if(key==='r'&&!room.active){e.preventDefault();start()}
    return
  }
  if(wheel.key(e,key,actionFor(key)))return
  if(canVote()&&(key==='y'||key==='x')){
    e.preventDefault()
    castVote(key==='y'?'yes':'no')
    return
  }
  // One number for each finish on the list.
  if(finale.picking&&/^[1-5]$/.test(key)){
    e.preventDefault()
    if(!e.repeat)picker.choose(Number(key)-1)
    return
  }
  if(replay.active&&key==='c'&&!actionFor(key)){
    if(!e.repeat)$('replaySide').click()
    return
  }
  if(replay.active&&[' ','enter','escape'].includes(key)){
    e.preventDefault()
    if(!e.repeat)$('skipReplay').click()
    return
  }
  // Enter goes on to the score, and only then to a rematch.
  if(key==='enter'&&finale.live){
    e.preventDefault()
    if(!e.repeat)finale.skip()
    return
  }
  if(key==='enter'&&game.knock&&!paused){
    e.preventDefault()
    if(!e.repeat)toMatch()
    return
  }
  if(key==='enter'&&skippable()){
    e.preventDefault()
    if(!e.repeat)nextPoint()
    return
  }
  if(room.active){
    const action=actionFor(key)||(key==='shift'?'shift':null)
    if(action||key==='enter')e.preventDefault()
    if(e.repeat)return
    unlock()
    if(key==='m')$('sound').click()
    if(key==='f')$('full').click()
    if(key==='escape'||key==='p'){e.preventDefault();pause();return}
    if(key==='enter'&&game.phase==='over')room.rematch()
    if(action){input.add(action);room.press(action,true)}
    return
  }
  if(key==='escape'){e.preventDefault();if(!e.repeat)pause();return}
  if(key==='shift'&&!actionFor(key))input.add('shift')
  const action=actionFor(key)
  if(action)e.preventDefault()
  if(key===' '||key==='enter')e.preventDefault()
  if(e.repeat)return
  unlock()
  if(key==='m')$('sound').click()
  if(key==='p')pause()
  if(key==='f')$('full').click()
  if(key==='enter'&&!inProgress())start()
  if(key==='r'){
    // One slip of the finger should never throw away a match.
    if(game.cup||game.knock)pause()
    else if(game.match&&inProgress()&&game.score.some(Boolean)){pause();$('restart').focus()}
    else start()
    return
  }
  if(paused||!action)return
  input.add(action)
  game.press(action)
}
window.onkeyup=e=>{
  const key=actionFor(e.key.toLowerCase())||e.key.toLowerCase()
  wheel.up(e.key.toLowerCase(),key)
  if(input.has(key)){if(room.active)room.press(key,false);else game.release(key)}
  input.delete(key)
}
window.onblur=()=>{
  if(room.active)for(const key of input)room.press(key,false)
  input.clear()
  if(!coach.active&&!home.open&&!room.active&&!lobby.open&&!settings.open&&!end.open&&inProgress()&&!paused)pause()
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
// People in the stands get the score, the calls and the shot speed.
function watchHud(){
  label('mode','Watching · '+(game.doubles?'Doubles':'Singles')+' · First to '+game.target)
  $('watchBar').children[1].textContent=game.crowd>1?'Live · '+game.crowd+' watching':'Live'
  label('stroke',game.stroke?game.stroke+' · '+game.lastShot:'')
  label('value',game.speed)
  $('shotSpeed').hidden=!Number(game.speed)
  $('verdict').hidden=true
  scoreboard(game)
}
function hud(){
  if(game.watching){watchHud();return}
  const {phase,shot,aim}=game
  const over=phase==='over',ready=phase==='ready'||over
  label('mode',coach.active?'Learn to play':game.knock?'Before the match':game.online?'Online '+(game.teamGame?'doubles':'singles')+' · First to '+(game.target||21)+(game.crowd?' · '+game.crowd+' watching':''):
    (game.cup||modes[rules.mode])+(game.match?' · '+rules.level+' · First to '+(game.target||21):''))
  let hint=caps()+' move  ·  Tap a shot to prepare  ·  '+cap(' ')+' jump'
  if(phase==='incoming')hint=(preferences.aids.stance?'Move to the ring':'Move into position')+'  ·  Tap a shot  ·  '+cap(' ')+' jump'
  if(phase==='incoming'&&game.player.primed)hint='Backhand ready  ·  Tap '+cap('i')+' clear, '+cap('j')+' drop or '+cap('l')+' smash'
  if(phase==='incoming'&&game.player.receiving)hint=cap('j')+' block at net  ·  '+cap('i')+' lift deep'
  if(shot!==null){
    const x=['Left','Straight','Right'][aim.x+1]
    const z=['short','normal','deep'][aim.z+1]
    const high=shot!==1&&!game.player.receiving&&!coach.active
    hint=(game.player.reverse?'Backhand ':'')+(game.player.receiving&&shot===2?'Block':game.player.receiving&&shot===0?'Lift':shots[shot].name)+'  ·  '+x+' / '+z+'  ·  '+caps()+(game.moving?' to move':' to aim')+(high&&!game.player.reverse?'  ·  Hold Shift for a backhand':'')
  }
  if(game.phase==='outgoing'&&game.rally)hint='Recover toward center  ·  Watch the opponent'
  label('counter',game.rally?'Returns  '+game.hits+'   ·   Best  '+game.best:'')
  if(shot!==null&&game.locked)hint='Aim locked  ·  '+caps()+' to move'
  if(game.match){
    label('counter','You  '+game.score[0]+'   –   '+game.score[1]+'  '+(game.names?.bot||'Bot'))
    if(ready)hint=over?'Press Enter for a rematch':rules.level+' bot  ·  First to '+(game.target||21)+'  ·  Win by two'
    if(phase==='rest')hint=game.server?(game.names?.bot||'Bot')+' serves next':'You serve next'
  }else if(game.trainer)label('counter',game.feed||rules.shots.join(' / '))
  if(!game.match&&ready)hint=caps()+' move  ·  Hold a shot to aim'
  $('verdict').hidden=!over||!!game.match
  if(over)label('verdict',(game.server?(game.names?.bot||'Bot')+' wins':'You win')+'  '+game.score.join(' – '))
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
  $('energyFill').style.background=energy<fatigueLimit?'var(--coral)':energy<smashLimit?'#ffb27a':'var(--live)'
  $('service').hidden=!serving
  // Counting down matters most near the end, so that is when it turns red.
  const left=Math.max(0,Math.ceil(game.serveLeft??0))
  const timed=!!game.match&&!game.tutorial&&!coach.active&&Number.isFinite(game.serveLeft)
  $('serveClock').hidden=!timed
  if(serving){
    label('serveClock',left+'s')
    $('serveClock').classList.toggle('late',left<=5)
    const k=game.serviceKey
    const [lo,hi]=zones[k||'i'],[from,to]=best[k||'i']
    const power=game.charge||0,side=aims[(game.serveAim||0)+1]
    label('serveTitle',(k?(k==='j'?'Short serve':'High serve'):'Your serve')+(side==='Middle'?'':'  ·  '+side))
    label('timing',!k?'Choose a serve':power<from?'Hold…':power<=to?'Release now':power<=hi?'A bit late':'Too late')
    for(const [id,a,b] of [['green',lo,hi],['best',from,to]]){
      $(id).style.left=a*100+'%'
      $(id).style.width=(b-a)*100+'%'
    }
    $('needle').style.left=power*100+'%'
    $('meter').classList.toggle('idle',!k)
    const turn=cap('a')+' '+cap('s')+' '+cap('d')+' to aim  ·  '
    hint=turn+(k?'Let go on the bright green':'Hold '+cap('j')+' for short or '+cap('i')+' for high')
  }
  if(phase==='receive')hint=game.online?(rival==='Friend'?'Your friend':rival)+' is about to serve':'Get ready. '+(game.cup?rival:'The bot')+' is about to serve'
  if(phase==='receive'&&game.online&&timed&&left<=10&&left>0)hint+=' · '+left+'s left'
  if(phase==='incoming'&&game.netOnly){
    const direction=shot===null?'':aim.x<0?'Left':aim.x>0?'Right':'Straight'
    hint=shot===null&&game.floats?'It floats  ·  '+cap('k')+' to drive it past them':shot===null&&game.pushable?'Meet it early  ·  '+cap('j')+' net  ·  '+cap('k')+' push it past them  ·  '+cap('i')+' clear':shot===null?cap('w')+' forward  ·  Hold '+cap('j')+' net or '+cap('i')+' clear  ·  '+cap('a')+' / '+cap('d')+' aim':
      (shot===2?'Net':shot===1?game.floats?'Drive':'Push':'Clear')+'  ·  '+direction+(game.locked?'  ·  Aim locked':'  ·  '+cap('a')+' / '+cap('d')+' to aim')
  }
  if(game.fault&&['incoming','outgoing'].includes(phase))hint='Service fault  ·  '+game.fault
  if(touchEnabled())hint=touchHint(game,hint)
  if(phase==='outgoing'&&game.lastShot==='Serve'&&game.serveNote)hint=game.serveNote
  if(game.beginner&&phase==='incoming'&&!game.fault){
    hint=shot===null?'Pick a shot, then a side':
      (game.netOnly&&shot===2?'Net':shots[shot].name)+' · '+['← Left','Center','Right →'][aim.x+1]
  }else if(game.beginner&&ready&&!over)hint='Tap a shot · Aim defaults to center'
  if(phase==='outgoing'&&game.feedback==='Too low to smash')hint='Too low to smash  ·  Wait for one above your head'
  else if(phase==='outgoing'&&game.feedback==='Weak return')hint='Weak return  ·  That one was too low to attack'
  if(chance(game)&&shot===null&&game.sits)hint=game.beginner?touchEnabled()?'Short clear · Tap Smash':'Short clear  ·  '+cap('l')+' to smash it':
    touchEnabled()?'Short clear · Get under it and smash · Swipe up to jump':'Short clear  ·  Get under it  ·  '+cap('l')+' to smash it  ·  '+cap(' ')+' as well to jump'
  else if(chance(game)&&shot===null)hint=game.beginner?touchEnabled()?'Easy one · Tap Smash':'Easy one  ·  '+cap('l')+' to smash it':
    touchEnabled()?'Easy one · Smash it, or drive it past them':'Easy one  ·  '+cap('l')+' smash it down  ·  '+cap('k')+' drive it past them'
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
    label('counter',game.knock?'Warm-up with '+(game.knock==='partner'?'your partner, ':'')+game.names.bot:warm.done?'Warmed up! Keep going or start a match from the menu':'Rally '+game.hits+' · Best '+game.best)
    if(ready)hint=warm.mixed?'Mixed warm-up. A new shot every time.':warm.drill.tip
    else if(phase==='incoming'&&shot===null)hint='Hold'+key+' · '+(game.netOnly&&warm.shot===2?'Net':shots[warm.shot].name)
    else if(phase==='outgoing')hint=warm.mixed?'Next: '+warm.drill.name:warm.drill.tip
    else if(phase==='rest')hint='No problem. Another one is coming.'
  }
  const simple=!!game.beginner&&(!game.warm||!!game.knock)&&!game.lessonTarget
  document.body.classList.toggle('simple',simple)
  $('swing').hidden=!simple||over
  if(simple){
    const live=phase==='incoming'&&!game.fault&&(!game.teamGame||game.claim)
    const wait=live&&shot===null,out=live&&!game.netOnly&&!game.player.receiving&&leaving(game)
    const hit=touchEnabled()?serving?'Tap Serve':'Tap Hit':'Press '+cap(' ')
    const next=live?game.netOnly?'Net shot':['Clear','Drive','Drop','Smash'][shot??bestShot(game)]:''
    label2('swing',phase==='serve'?'Serve':'Hit',phase==='serve'?'Starts the point':next||'Get ready')
    $('swing').classList.toggle('now',serving||wait&&!out)
    $('swing').disabled=phase==='receive'||phase==='cover'
    if(!coach.active){
      if(phase==='ready')hint=hit+' to start'
      else if(serving)hint=hit+(touchEnabled()?'  ·  Left or Right to aim':' to serve'+'  ·  '+cap('a')+' or '+cap('d')+' to aim')
      else if(wait)hint=out?'It is going out. Let it land!':chance(game)?(game.sits?'Short clear! ':'Easy one! ')+hit+' to smash it':hit+(touchEnabled()?'  ·  Left or Right to aim':'  ·  '+cap('a')+' or '+cap('d')+' to aim')
      else if(live)hint=['Going left','Going straight','Going right'][aim.x+1]
      else if(phase==='outgoing')hint=game.feedback==='Too low to smash'?'Too low to smash. Smash when it is glowing':game.feedback==='Weak return'?'Weak return, but it stayed in play':'You run back by yourself'
    }
  }
  offerEmotes()
  drillBar()
  if(phase==='intro')hint='Starting in '+game.countdown
  showHint(hint)
  label('result',game.match&&!game.tutorial&&phase==='rest'?'':game.online&&!game.teamGame?game.feedback?.replace('Friend',()=>rival):game.cup?game.feedback?.replace(/^Bot\b/,()=>rival):game.feedback)
  label('stroke',game.stroke?game.stroke+' · '+game.lastShot:'')
  label('value',game.speed)
  $('shotSpeed').hidden=!Number(game.speed)
  scoreboard(game)
  if(over&&game.online&&!game.teamGame&&game.server)label('verdict',rival+' wins  '+game.score.join(' – '))
  // Only there to begin. Restarting lives in the pause menu.
  $('hit').hidden=!ready||over&&!!game.match||!!game.online&&!over
  if($('hit').dataset.ready!==String(ready)||$('hit').dataset.over!==String(over)){
    $('hit').dataset.over=over
    $('hit').dataset.ready=ready
    $('hit').innerHTML=over?'Play again <kbd>Enter</kbd>':'Start <kbd>Enter</kbd>'
  }
  buttons[1].hidden=!!game.beginner&&(!game.warm||!!game.knock)
  $('lanes').hidden=!game.beginner||!serving&&phase!=='incoming'||!!game.fault
  if(!$('lanes').hidden)lanes.forEach((b,i)=>{
    const selected=String(i===(serving?game.serveAim||0:aim.x)+1)
    if(b.ariaPressed!==selected)b.setAttribute('aria-pressed',selected)
  })
  const good=suggest(game)
  const defending=phase==='incoming'&&game.player.receiving&&game.smashIncoming&&!limited
  buttons.forEach((b,i)=>{
    const selected=serving?keys[game.serviceKey]===i:i===shot
    b.disabled=(serving&&(i===1||i===3))||phase==='receive'||phase==='cover'
    const title=serving?(i===2?'Short':i===0?'High':shots[i].name):limited&&i===2?'Net':limited&&i===1&&game.pushable&&!game.floats?'Push':defending&&i===2?'Block':defending&&i===0?'Lift':shots[i].name
    const name=b.querySelector('b'),note=b.querySelector('small')
    if(name.textContent!==title){name.textContent=title;note.textContent=shotNotes[title]}
    else if(!note.textContent)note.textContent=shotNotes[title]
    b.classList.toggle('good',i===good)
    if(b.ariaPressed!==String(selected))b.setAttribute('aria-pressed',selected)
  })
  touch.follow()
  if(coach.active)coach.update()
}
// Its sound follows the picture, and stops with it.
let heard=0
function hearStand(){
  const still=document.hidden||replay.active||home.open||!room.active&&(paused||settings.open||lobby.open||$('castBox').open)
  const t=still?null:finale.stand
  standSound(t)
  if(heard<1&&t>=1)shout(1)
  heard=t||0
}
// The stand answers every good point, wherever it was played: a few hands for a
// normal one, everybody for a big one. A smash that ended it already had its shout.
let points=-1
function hearPoint(){
  const now=game.match&&!game.tutorial&&!coach.active?game.score[0]+game.score[1]:-1
  if(points>=0&&now===points+1){
    const said=game.feedback||'',loud=applause({hits:rallyHits,smashed:game.smashed||game.ended===1,over:game.phase==='over',fault:/ · Time| serve/.test(said),error:/ · (Net|Out)/.test(said)})
    // Not on top of the shout for the smash that won it, unless it won the match.
    if(!document.hidden)clap(loud&&game.big?Math.min(1,loud+.2):loud)
    if(loud>=roaring-(game.big?.2:0)&&!document.hidden&&(loud===1||performance.now()-lastShout>1500))shout(loud)
  }
  // Every rally is counted from its own serve. A replay counts up again.
  if(game.phase==='serve'||game.phase==='receive')hush()
  if(!replay.active&&['serve','receive','rest'].includes(game.phase))rallyHits=0
  points=now
}
// Music belongs to the menu and to the winners. During play it is quiet.
function hearMusic(){
  const on=preferences.sound.music>0&&!document.hidden
  playMusic(on?wanted({menu:home.open||lobby.open,view:game.phase==='over'?scene:null,done:finale.done}):null)
}
document.addEventListener('visibilitychange',hearMusic)
// What is drawn: the game at the very moment of this picture.
const smooth=new Smooth(),pace=new Pace(share=>sharpness(share,court))
let picked=game,steps=0
function show(ms){
  picked=room.active?smooth.view(game,game.steps,game.ahead):smooth.view(game,steps,accumulator/dt)
  const filmed=replaying(ms)
  warmedUp(ms)
  if(!ending(ms)&&!filmed)draw(ctx,picked)
}
// The next picture is booked first and trouble stays in its own picture, so one
// mistake can never stop the match.
let stumbles=0
function frame(ms){
  requestAnimationFrame(frame)
  if(document.hidden||home.open||paused&&!room.active)pace.rest()
  else pace.see(ms-last)
  try{picture(ms);stumbles=0}
  catch(e){
    if(!stumbles++)reportError(e)
    accumulator=0
    replay.clear()
    // Drawing may have stopped halfway. This wipes the canvas clean.
    resize(court)
  }
  last=ms
}
function picture(ms){
  showPoll(ms)
  hearStand()
  hearPoint()
  hearMusic()
  if(preview.on){preview.frame(ms);return}
  if(room.active){
    room.tick(ms)
    if(game.online)show(ms)
  }else if(coach.active){
    if(!document.hidden){
      accumulator+=Math.min(.08,(ms-last)/1000)*coach.rate
      while(accumulator>=dt){coach.step();accumulator-=dt;steps++}
    }
    draw(ctx,smooth.view(game,steps,accumulator/dt))
    hud()
  }else if(!paused&&!home.open&&!settings.open&&!lobby.open&&!$('castBox').open){
    // The match waits while a replay is on.
    if(!replay.active){
      takeHands()
      accumulator+=Math.min(.08,(ms-last)/1000)*preferences.speed*normal
      game.rate=preferences.speed*normal
      while(accumulator>=dt){game.step(input);accumulator-=dt;steps++}
      game.sync?.()
    }
    show(ms)
    hud()
  }
}
await ready
setVenue(hall(),court)
new ResizeObserver(showCourt).observe($('place'))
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
  if(newcomer)learn(true)
  showOpened()
}
requestAnimationFrame(frame)
countVisits()
