// The six schools that play UAAP men's badminton, and what they wear, drawn from
// photos of Seasons 88 and 89. Names and colours only: no crests, no sponsors.
// uniforms.js draws them.
import {away as visitor,bare,uniform} from './modes.js'
import {unlocked} from './vault.js'
const black=['#08090e','#23262f','#15171d','#090a0e'],navy=['#0b1228','#1d2a52','#141f40','#0b1228']
const white=['#b3bac4','#f4f6f8','#ffffff','#d9dee4','#b3bac4']
const pale={color:'#eceef1',shade:'#b3b9c3',light:'#ffffff'}
// They only open with the code. Everyone else plays for Feather's own clubs, below.
// `power` is how strong the team is. It sets the odds of matches you do not
// play, and how good the players across the net are.
const real=[
  {id:'admu',name:'Ateneo',long:'Ateneo Blue Eagles',power:4.6,rivals:['dlsu','up'],chip:'#2757c4',
   home:{color:'#1f4fb8',shade:'#112f7c',light:'#3b72dc',ink:'#ffffff',shorts:black},
   away:{...pale,ink:'#2343a0',shorts:navy}},
  {id:'dlsu',name:'La Salle',long:'La Salle Green Archers',power:3.2,chip:'#1f8a3b',
   home:{color:'#1f873a',shade:'#0f5122',light:'#36aa55',ink:'#ffffff',shorts:black},
   away:{...pale,ink:'#0f6a3a',shorts:white}},
  {id:'up',name:'UP',long:'UP Fighting Maroons',power:4,chip:'#8a1f38',
   home:{color:'#19131a',shade:'#0a080b',light:'#3d1d2c',ink:'#f1f2f4',shorts:black},
   away:{...pale,ink:'#7c1830',shorts:black}},
  {id:'ust',name:'UST',long:'UST Growling Tigers',power:3.6,chip:'#efb02a',sando:true,
   home:{color:'#efae24',shade:'#ad7209',light:'#ffce58',ink:'#16130d',shorts:black},
   away:{color:'#1a1b20',shade:'#090a0d',light:'#363943',ink:'#ffffff',pipe:'#efae24',shorts:black}},
  {id:'nu',name:'NU',long:'NU Bulldogs',power:5,chip:'#33509c',
   home:{color:'#1b2e62',shade:'#0c1738',light:'#324c92',ink:'#e6ad55',bars:'#ffffff',shorts:black},
   away:{...pale,ink:'#c98a2c',bars:'#8d95a3',shorts:black}},
  {id:'adu',name:'Adamson',long:'Adamson Soaring Falcons',power:2.6,chip:'#5fbdee',
   home:{color:'#151922',shade:'#07090d',light:'#2e3543',ink:'#ffffff',cuff:'#62bdec',print:true,shorts:['#0a0d14','#1a2130','#141a26','#0a0d14']},
   away:{...pale,ink:'#12151d',cuff:'#62bdec',shorts:white}}
]
// Made up for the game. `art` is one of the shirt patterns in originals.js.
const club=(id,name,animal,power,chip,shade,light,art,extra={})=>({id,name,long:name+' '+animal,power,chip,...extra,
  home:{color:chip,shade,light,ink:'#ffffff',shorts:black,club:{word:name.toUpperCase(),...art}},
  away:{...pale,ink:shade,shorts:white,club:{word:name.toUpperCase(),...art,a:chip,b:light}}})
const clubs=[
  club('harbor','Harbor','Herons',4.6,'#1f6fb8','#0f3d6b','#4b9be0',{kind:'waves',a:'#8fd0ff',b:'#0f3d6b'},{rivals:['summit','polar']}),
  club('summit','Summit','Foxes',4,'#d2582a','#7c2c0d','#f08a5c',{kind:'peaks',a:'#7c2c0d',b:'#f0a27a'}),
  club('cedar','Cedar','Bears',3.2,'#2c7a4b','#12402a','#52a673',{kind:'stripes',a:'#bfe3c9',b:'#12402a'}),
  club('lantern','Lantern','Owls',3.6,'#6b3fb0','#38196b','#9569dc',{kind:'chevrons',a:'#38196b',b:'#d9c2ff'}),
  club('canyon','Canyon','Hawks',5,'#a81f2b','#5a0b14','#d4505a',{kind:'sash',a:'#f0f2f5',b:'#5a0b14'}),
  club('polar','Polar','Wolves',2.6,'#33415a','#171f2e','#586a8a',{kind:'shards',a:'#6fe0d0',b:'#d5fff8'})
]
export const schools=unlocked?real:clubs
export const schoolIds=schools.map(s=>s.id)
export const schoolOf=id=>schools.find(s=>s.id===id)

// A character in a uniform is still one number, so everything that passes
// characters around can carry it. `bare` in modes.js takes it off again.
// For a player you made it is the number with their text behind it.
export const dress=(skin,id,away=false)=>uniform+(schoolIds.indexOf(id)*2+(away?1:0))*visitor+bare(skin)
// The home side is in its colours and the visitors in white. UST has no white
// one: they stay in gold unless the other side is bright enough for black.
export const guestKit=(guest,host)=>guest!=='ust'||host==='admu'||host==='dlsu'
