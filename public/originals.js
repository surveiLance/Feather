// Feather's own characters. Nobody here is a real person: every face, haircut
// and shirt is drawn below. A head is 280 units tall with the middle at 0, 0.
const ink='#0a1422'
const clamp=n=>Math.max(0,Math.min(255,Math.round(n)))
const channels=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
const hex=rgb=>'#'+rgb.map(n=>clamp(n).toString(16).padStart(2,'0')).join('')
// Lighter above 0, darker below, always the same colour family.
export const tint=(color,k)=>hex(channels(color).map(n=>k>0?n+(255-n)*k:n*(1+k)))
export const tones=face=>[-.34,-.02,.17,-.15].map(k=>tint(face,k))

// `look` is the head, `art` the shirt. Everything else is as in kits.js.
const people=[
  {name:'Kai · Red bolt',color:'#1d2740',shade:'#0c1222',light:'#36456a',trim:'#e2322f',skin:'#d9a27c',width:.98,
   look:{hair:'spikes',color:'#17161d',shine:'#5a5f78',eyes:'#4a2f1f',brow:8,band:'#e2322f'},
   art:{kind:'bolt',a:'#e2322f',b:'#ffffff',number:7}},
  {name:'Juno · Violet',color:'#5a35b4',shade:'#331a73',light:'#7e58dc',trim:'#ff7a66',skin:'#e9bd9c',width:.88,ponytail:true,
   look:{hair:'ponytail',color:'#6a2f22',shine:'#c0694a',eyes:'#3f7a55',brow:5,lash:true,jaw:52,chin:18,cheek:88,lips:'#c9565a',freckles:true},
   art:{kind:'sash',a:'#ff7a66',b:'#2c1660',number:11},shorts:['#1b1035','#3a2470','#4a2f8c','#2a1852','#1b1035']},
  {name:'Rio · Reef',color:'#0f8a80',shade:'#07504c',light:'#2cb8a8',trim:'#ff8a3c',skin:'#8f5b3c',width:1.02,racket:2,
   look:{hair:'curls',color:'#1c120f',shine:'#5d3d30',eyes:'#2c1a10',brow:9,jaw:66,nose:1.2},
   art:{kind:'waves',a:'#ff8a3c',b:'#07403d',number:23}},
  {name:'Mika · Sky',color:'#e8eef5',shade:'#aab8c8',light:'#ffffff',trim:'#2f86d8',skin:'#f0cbb0',width:.87,
   look:{hair:'bob',color:'#1b1d2b',shine:'#5b6a96',eyes:'#3b2a22',brow:5,lash:true,jaw:54,chin:17,cheek:90,lips:'#cf6a6d',blush:.5},
   art:{kind:'peaks',a:'#2f86d8',b:'#8fc4f2',number:5,ink:'#1b4f86'},shorts:['#123a66','#2a6cb0','#3b86d2','#1f5590','#123a66']},
  {name:'Bruno · Ember',color:'#8f1d22',shade:'#4d0a10',light:'#bd3a3a',trim:'#f0f2f5',skin:'#d49b77',width:1.2,bulk:1.2,size:1.05,
   look:{hair:'crop',color:'#2b1a14',shine:'#6b4634',eyes:'#5b3a22',brow:11,jaw:78,chin:34,cheek:96,nose:1.25,beard:true},
   art:{kind:'hoops',a:'#f0f2f5',b:'#5c0d13',number:44}},
  {name:'Tala · Night',color:'#20222b',shade:'#0c0d12',light:'#42465a',trim:'#36c6b4',skin:'#b77c56',width:.9,low:true,
   look:{hair:'braid',color:'#120e11',shine:'#4c4150',eyes:'#3a2415',brow:6,lash:true,jaw:55,chin:19,cheek:90,lips:'#a8484c'},
   art:{kind:'weave',a:'#36c6b4',b:'#1a6b63',number:1},shorts:['#0a0b10','#22252f','#2e3240','#14161d','#0a0b10']},
  {name:'Zed · Graphite',color:'#c9ced6',shade:'#8b929e',light:'#eceff3',trim:'#e2322f',skin:'#5c3a29',width:1.03,low:true,
   look:{hair:'buzz',color:'#0f0b0b',shine:'#3a2c28',eyes:'#1d120c',brow:8,jaw:70,chin:28,nose:1.25,goatee:true},
   art:{kind:'halves',a:'#2a2e38',b:'#e2322f',number:90,ink:'#e2322f'}},
  {name:'Suki · Coral',color:'#f0665f',shade:'#a52f33',light:'#ff958b',trim:'#ffffff',skin:'#f2d0b6',width:.86,
   look:{hair:'buns',color:'#2a1622',shine:'#7b4a68',eyes:'#5a3524',brow:5,lash:true,jaw:54,chin:18,cheek:91,lips:'#d25d6b',blush:.7},
   art:{kind:'dots',a:'#ffffff',b:'#a52f33',number:3},shorts:['#c3ccd5','#ffffff','#dfe5ea','#f4f6f8','#c3ccd5'],seam:'#aab3bd'},
  {name:'Otto · Forest',color:'#1f5a3c',shade:'#0d3020',light:'#38835a',trim:'#e8d9b0',skin:'#efc3a4',width:.94,racket:4,
   look:{hair:'parted',color:'#b4562a',shine:'#eb9a62',eyes:'#3f6f8c',brow:7,glasses:'#1c1f28',freckles:true,jaw:58,chin:21},
   art:{kind:'stripes',a:'#e8d9b0',b:'#12402a',number:16}},
  {name:'Nova · Storm',color:'#15161c',shade:'#050609',light:'#363a48',trim:'#6f8dff',skin:'#e9bd9c',width:.9,sock:['#0f1218','#2b303b','#171a21'],racket:3,
   look:{hair:'waves',color:'#aeb8cc',shine:'#ffffff',eyes:'#5d7fd6',brow:5,browColor:'#5f6880',lash:true,jaw:54,chin:18,cheek:89,lips:'#b9586c',stud:'#dfe6f5',blush:.4},
   art:{kind:'shards',a:'#6f8dff',b:'#c4d0ff',number:9}},
  {name:'Dash · Orange',color:'#e8662a',shade:'#93350c',light:'#ff9257',trim:'#16181f',skin:'#74472e',width:.93,
   look:{hair:'afro',color:'#16100f',shine:'#4d3831',eyes:'#25160e',brow:8,jaw:60,chin:22,nose:1.15,band:'#ffffff'},
   art:{kind:'chevrons',a:'#16181f',b:'#ffffff',number:30}},
  {name:'Vera · Cobalt',color:'#2246c0',shade:'#0f246f',light:'#4a72ea',trim:'#ffffff',skin:'#c68d68',width:.9,low:true,
   look:{hair:'pixie',color:'#8e1f2c',shine:'#e0606a',eyes:'#6a4a2a',brow:6,lash:true,jaw:55,chin:19,cheek:89,lips:'#b0454c',stud:'#f2d37c'},
   art:{kind:'cross',a:'#ffffff',b:'#0f246f',number:18}}
]
export const originals=people.map(p=>({...p,skin:tones(p.skin),hair:p.look.color,rect:[0,0,118,140],drawn:true}))

// Both sides of a head at once: the drawing, and its mirror image.
const both=(c,draw)=>{for(const i of [-1,1]){c.save();c.scale(i,1);draw(i);c.restore()}}
const fill=(c,path,color)=>{c.fillStyle=color;c.fill(new Path2D(path))}
const stroke=(c,path,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path))}
const hairFill=(c,{color,shine},top=-160,bottom=60)=>{
  const g=c.createLinearGradient(-50,top,46,bottom)
  g.addColorStop(0,tint(color,.05));g.addColorStop(.24,shine);g.addColorStop(.42,color);g.addColorStop(1,tint(color,-.4))
  return g
}
const blobs=(c,list,color)=>{c.fillStyle=color;for(const [x,y,r] of list){c.beginPath();c.arc(x,y,r,0,7);c.fill()}}
// A crown of round curls. The same ones every time.
const ringOf=(n,rx,ry,r,from=-3.5,to=.36)=>Array.from({length:n},(_,i)=>{
  const t=from+(to-from)*i/(n-1)
  return [rx*Math.cos(t),-34+ry*Math.sin(t),r*(1+.16*Math.sin(i*2.4))]
})

// What a haircut puts behind the face, and what falls over the forehead.
const cuts={
  spikes:{
    top:'M-97 14Q-112 -22 -108 -48Q-128 -58 -134 -80Q-114 -78 -104 -84Q-114 -108 -108 -132Q-90 -118 -74 -118Q-70 -142 -48 -162Q-42 -140 -28 -134Q-8 -150 16 -170Q16 -148 30 -138Q50 -148 76 -150Q68 -134 74 -120Q96 -122 118 -116Q106 -102 106 -84Q122 -76 132 -58Q114 -54 108 -44Q112 -18 97 14Q92 -18 82 -40Q74 -24 58 -14Q62 -36 52 -52Q38 -30 14 -18Q22 -38 14 -54Q-4 -32 -30 -20Q-22 -38 -28 -54Q-46 -36 -70 -22Q-64 -38 -70 -50Q-88 -26 -97 14Z',
    lines:'M-60 -132Q-44 -92 -50 -58M2 -146Q8 -100 -6 -52M54 -136Q46 -96 56 -58M-92 -92Q-80 -70 -84 -40M94 -96Q82 -74 88 -40'},
  ponytail:{
    behind:c=>{fill(c,'M34 -112Q92 -186 134 -128Q160 -78 134 4Q124 38 98 60Q112 8 96 -40Q82 -92 34 -112Z','hair')},
    top:'M-96 10Q-112 -70 -74 -114Q-34 -148 14 -142Q70 -138 96 -92Q110 -58 96 10Q92 -18 80 -36Q54 -52 26 -66Q-4 -40 -44 -36Q-66 -34 -80 -28Q-92 -12 -96 10Z',
    over:'M-80 -48Q-98 -8 -92 40Q-86 62 -78 72Q-80 30 -72 -4Q-68 -34 -60 -58ZM78 -48Q92 -10 88 34Q86 48 80 58Q80 22 72 -8Q66 -34 58 -58Z',
    lines:'M-78 -48Q-46 -112 24 -128M-44 -44Q-6 -100 46 -120M4 -56Q32 -96 70 -106'},
  curls:{
    round:[...ringOf(17,99,86,27),[-60,-104,34],[-20,-120,36],[24,-120,36],[62,-102,34],[-34,-84,30],[10,-92,30],[46,-82,28]],
    fringe:[[-74,-54,21],[-48,-64,22],[-20,-58,20],[8,-66,22],[36,-58,20],[64,-60,22],[84,-40,15],[-90,-34,15]]},
  bob:{
    behind:c=>fill(c,'M0 -148Q-116 -146 -122 -30Q-126 50 -110 112Q-84 132 -56 116L56 116Q84 132 110 112Q126 50 122 -30Q116 -146 0 -148Z','hair'),
    top:'M-104 30Q-124 -58 -84 -110Q-46 -148 0 -148Q48 -148 86 -110Q124 -58 104 30Q100 74 92 96Q80 60 84 12Q86 -10 80 -26Q40 -14 0 -14Q-44 -14 -80 -26Q-86 -10 -84 12Q-80 60 -92 96Q-100 74 -104 30Z',
    lines:'M-58 -128Q-66 -74 -60 -24M-22 -140Q-28 -80 -24 -18M22 -140Q26 -80 20 -18M60 -126Q66 -74 58 -24M-96 -40Q-104 20 -94 70M96 -40Q104 20 94 70'},
  crop:{
    top:'M-98 0Q-112 -74 -78 -112Q-44 -138 2 -138Q48 -138 80 -110Q112 -74 98 0Q92 -14 90 -36Q84 -66 60 -70Q20 -82 -10 -76Q-50 -82 -66 -66Q-86 -58 -90 -34Q-92 -14 -98 0Z',
    lines:'M-56 -118Q-48 -98 -52 -78M-20 -128Q-14 -104 -20 -82M20 -128Q22 -106 14 -84M54 -116Q50 -98 54 -80'},
  braid:{
    behind:c=>{
      fill(c,'M0 -146Q-112 -144 -116 -36Q-120 40 -104 88Q-92 100 -78 88L78 88Q92 100 104 88Q120 40 116 -36Q112 -144 0 -146Z','hair')
      // Over one shoulder, getting thinner towards the tie.
      for(let i=0;i<6;i++){c.beginPath();c.ellipse(92+(i%2?5:-5)-i*2,84+i*21,20-i*1.6,16-i,i%2?.6:-.6,0,7);c.fill()}
    },
    tie:[80,206],
    top:'M-99 24Q-118 -60 -80 -110Q-44 -146 0 -146Q46 -146 82 -110Q118 -60 99 24Q92 0 88 -20Q70 -72 2 -104Q-66 -72 -88 -20Q-92 0 -99 24Z',
    lines:'M0 -142Q0 -122 2 -106M-6 -128Q-66 -106 -92 -30M10 -128Q70 -106 92 -30M-20 -138Q-86 -112 -100 -34M24 -138Q88 -112 102 -34'},
  buzz:{
    short:true,
    top:'M-95 -4Q-106 -66 -76 -104Q-44 -130 0 -130Q44 -130 76 -104Q106 -66 95 -4Q90 -20 88 -44Q80 -74 56 -80Q0 -92 -56 -80Q-80 -74 -88 -44Q-90 -20 -95 -4Z'},
  buns:{
    behind:c=>blobs(c,[[-82,-124,39],[82,-124,39]],'hair'),
    top:'M-98 20Q-116 -62 -78 -108Q-42 -142 0 -142Q44 -142 80 -108Q116 -62 98 20Q92 0 88 -18Q84 -34 74 -46Q50 -34 26 -42Q14 -48 6 -62Q-8 -40 -36 -34Q-58 -32 -76 -44Q-84 -34 -88 -18Q-92 0 -98 20Z',
    over:'M-90 -20Q-102 30 -90 74Q-84 40 -80 6ZM90 -20Q102 30 90 74Q84 40 80 6Z',
    lines:'M0 -138Q4 -100 6 -66M-40 -128Q-62 -90 -58 -42M42 -128Q62 -90 52 -44M-98 -146Q-82 -158 -62 -146M62 -146Q82 -158 98 -146M-108 -122Q-84 -108 -58 -124M58 -124Q84 -108 108 -122'},
  parted:{
    top:'M-98 10Q-116 -52 -92 -100Q-78 -130 -44 -134Q-30 -152 18 -150Q74 -146 98 -106Q118 -58 98 10Q94 -22 84 -44Q76 -66 60 -74Q24 -58 -20 -66Q-40 -72 -52 -86Q-60 -62 -80 -48Q-92 -24 -98 10Z',
    lines:'M-50 -130Q-56 -108 -52 -90M-40 -130Q0 -104 62 -80M-20 -142Q34 -118 84 -58M14 -146Q66 -128 98 -62'},
  swept:{
    top:'M-94 0Q-100 -40 -92 -70Q-104 -96 -78 -126Q-40 -164 26 -158Q88 -152 112 -112Q132 -78 112 -28Q108 -8 97 8Q98 -30 90 -50Q92 -22 74 2Q76 -30 62 -50Q28 -26 -14 -40Q-2 -48 4 -62Q-34 -44 -64 -60Q-84 -52 -88 -30Q-92 -14 -94 0Z',
    side:'M-96 14Q-106 -40 -88 -78Q-78 -66 -84 -40Q-92 -10 -96 14Z',
    lines:'M-70 -118Q-20 -98 30 -58M-48 -138Q20 -120 66 -56M-14 -150Q60 -134 92 -58M26 -154Q86 -136 106 -64'},
  afro:{
    round:[...ringOf(19,106,98,31,-3.62,.48),[-66,-112,42],[-22,-134,42],[26,-134,42],[68,-110,42],[-36,-90,40],[12,-96,40],[50,-88,36]],
    fringe:[[-76,-56,19],[-52,-68,20],[-26,-72,20],[0,-74,20],[26,-72,20],[52,-68,20],[76,-56,19]]},
  pixie:{
    top:'M-98 26Q-116 -46 -88 -104Q-52 -152 8 -148Q74 -146 98 -98Q114 -52 98 26Q96 -6 88 -30Q80 -10 64 6Q70 -20 60 -42Q30 -12 -14 0Q2 -22 0 -40Q-34 -14 -72 -4Q-64 -20 -66 -36Q-84 -14 -90 10Q-90 20 -98 26Z',
    lines:'M-28 -140Q-70 -92 -78 -28M4 -142Q-26 -88 -48 -28M36 -138Q26 -84 2 -32M66 -120Q72 -78 62 -34'},
  // A thick mop, down to the eyebrows.
  mop:{
    top:'M-104 42Q-130 -36 -108 -96Q-78 -160 0 -162Q80 -160 110 -96Q130 -36 104 42Q102 14 94 -4Q92 8 82 18Q84 -4 77 -18Q70 0 54 8Q58 -10 50 -22Q40 -2 20 6Q26 -10 18 -24Q4 -2 -16 4Q-10 -12 -18 -24Q-30 0 -52 6Q-45 -10 -52 -24Q-64 -2 -82 14Q-79 -6 -85 -18Q-97 8 -104 42Z',
    lines:'M-12 -150Q-64 -96 -72 -14M4 -152Q-26 -92 -34 -14M14 -152Q12 -92 4 -16M28 -150Q46 -92 38 -12M40 -146Q86 -96 84 -14M-34 -146Q-102 -96 -98 -4M62 -138Q108 -88 104 -8'},
  // Short and tousled, a few strands on the forehead.
  tousled:{
    top:'M-95 20Q-118 -42 -112 -84Q-116 -118 -86 -132Q-78 -158 -44 -156Q-20 -174 12 -164Q48 -172 70 -148Q104 -136 108 -96Q120 -46 95 20Q94 -8 88 -30Q86 -44 78 -54Q78 -30 66 -16Q66 -36 56 -52Q52 -26 34 -8Q38 -34 24 -56Q18 -40 8 -30Q8 -46 0 -60Q-14 -36 -40 -22Q-34 -38 -38 -52Q-52 -32 -72 -22Q-68 -38 -72 -52Q-84 -38 -88 -18Q-94 2 -95 20Z',
    lines:'M-62 -140Q-34 -108 -52 -52M-30 -154Q12 -118 2 -62M8 -160Q-22 -130 -14 -100M14 -158Q62 -122 50 -54M46 -156Q92 -118 76 -52M-88 -118Q-70 -84 -86 -34M88 -120Q104 -84 92 -36'},
  // Full and rounded, with a fringe down to the brows that opens right of the middle.
  fringe:{
    top:'M-95 18Q-99 -8 -105 -28Q-119 -60 -115 -90Q-111 -122 -84 -139Q-66 -158 -38 -157Q-18 -168 4 -162Q24 -172 48 -162Q78 -156 94 -130Q114 -102 109 -66Q107 -28 95 18Q93 -2 89 -20Q84 -10 75 -4Q76 -16 73 -27Q66 -14 52 -8Q55 -24 50 -42Q44 -58 31 -72Q20 -80 10 -82Q8 -56 -6 -32Q-7 -42 -10 -50Q-16 -30 -32 -14Q-32 -26 -35 -36Q-44 -20 -62 -10Q-60 -24 -62 -34Q-68 -20 -81 -10Q-82 -22 -84 -32Q-91 -10 -95 18Z',
    wisps:'M14 -80Q26 -58 18 -28M22 -78Q38 -56 35 -24M8 -80Q12 -56 4 -36M32 -72Q46 -52 44 -28',
    lines:'M8 -152Q-40 -128 -34 -84Q-28 -52 -38 -26M14 -150Q-6 -118 -2 -84M22 -154Q66 -128 60 -70Q56 -40 62 -18M-22 -156Q-82 -130 -74 -76Q-68 -44 -76 -22M50 -156Q94 -122 84 -66Q80 -40 84 -16M-70 -140Q-106 -104 -98 -54M0 -134Q-22 -112 -18 -74M34 -134Q46 -110 42 -76M-50 -132Q-62 -104 -54 -70'},
  // A fringe with a gap in the middle.
  curtain:{
    top:'M-102 44Q-124 -34 -104 -94Q-74 -154 -4 -156Q76 -156 104 -94Q124 -34 102 44Q98 8 90 -8Q84 2 76 10Q78 -10 68 -28Q60 -14 48 -4Q50 -24 38 -46Q28 -66 12 -80Q8 -50 -4 -30Q-6 -48 -10 -62Q-18 -34 -38 -10Q-36 -28 -42 -40Q-54 -14 -76 4Q-74 -14 -80 -26Q-94 2 -102 44Z',
    lines:'M8 -148Q-44 -106 -58 -24M2 -150Q-82 -112 -92 -14M14 -148Q-4 -112 -4 -52M20 -148Q50 -106 58 -24M30 -146Q92 -108 92 -12'},
  // Brushed to one side across the forehead.
  sideswept:{
    top:'M-98 22Q-118 -50 -98 -100Q-68 -154 4 -156Q78 -154 102 -100Q120 -50 100 26Q98 4 93 -12Q90 -2 84 4Q84 -16 77 -30Q72 -18 62 -10Q64 -28 56 -42Q48 -26 32 -18Q36 -34 28 -48Q14 -32 -6 -28Q0 -40 0 -50Q-24 -38 -54 -40Q-76 -38 -84 -16Q-92 4 -98 22Z',
    lines:'M-64 -134Q-40 -86 14 -56M-40 -146Q4 -98 44 -48M-8 -152Q46 -106 70 -34M30 -152Q86 -112 92 -22M-84 -112Q-74 -74 -34 -48M-96 -84Q-94 -56 -80 -36'},
  // A straight fringe with uneven ends.
  choppy:{
    top:'M-98 14Q-122 -40 -104 -98Q-74 -156 0 -158Q76 -156 104 -98Q122 -40 98 14Q95 -8 91 -24L82 -16L77 -46L64 -30L55 -54L41 -32L30 -58L16 -34L3 -60L-11 -36L-23 -58L-36 -32L-48 -54L-60 -28L-72 -48L-82 -16L-91 -26Q-95 -8 -98 14Z',
    lines:'M-8 -150Q-58 -104 -66 -46M4 -152Q-24 -102 -30 -54M14 -152Q18 -102 10 -56M28 -150Q56 -102 48 -50M44 -144Q90 -100 86 -40M-30 -146Q-94 -102 -94 -38'},
  // Parted in the middle, falling away to both sides.
  comma:{
    top:'M-97 24Q-126 -34 -114 -90Q-100 -152 -40 -158Q-14 -172 12 -160Q96 -160 114 -90Q126 -34 97 24Q96 -2 91 -18Q90 -4 82 8Q86 -18 78 -36Q76 -24 66 -12Q70 -40 54 -62Q38 -84 2 -90Q-36 -84 -52 -60Q-66 -36 -60 -8Q-70 -20 -74 -34Q-84 -18 -80 6Q-90 -6 -91 -20Q-96 0 -97 24Z',
    lines:'M-4 -152Q-64 -130 -76 -40M-10 -156Q-100 -130 -100 -24M6 -152Q64 -130 74 -44M14 -156Q102 -130 100 -24M-2 -142Q-36 -122 -56 -66M8 -142Q40 -122 60 -62M0 -130Q-16 -112 -30 -86M8 -130Q24 -112 36 -84'},
  // Cropped close, with a peak in the hairline.
  short:{
    top:'M-97 2Q-116 -70 -86 -118Q-50 -154 0 -154Q50 -154 86 -118Q116 -70 97 2Q93 -18 90 -40Q88 -62 74 -80Q58 -92 40 -84Q20 -86 0 -72Q-20 -86 -40 -84Q-58 -92 -74 -80Q-88 -62 -90 -40Q-93 -18 -97 2Z',
    lines:'M-56 -136Q-52 -114 -58 -92M-22 -146Q-16 -118 -20 -90M20 -146Q22 -118 18 -88M56 -136Q58 -114 54 -92M-84 -112Q-80 -92 -86 -70M84 -112Q82 -92 88 -70'},
  // High on top, faded at the sides.
  fade:{
    fade:'M-96 14Q-106 -50 -92 -84L92 -84Q106 -50 96 14Q90 -2 84 -30Q80 -62 66 -80L-66 -80Q-80 -62 -84 -30Q-90 -2 -96 14Z',
    top:'M-92 -52Q-106 -122 -74 -146Q-36 -164 8 -160Q60 -162 82 -142Q104 -118 92 -52Q86 -72 68 -78Q36 -72 0 -76Q-38 -72 -68 -78Q-86 -72 -92 -52Z',
    lines:'M-62 -138Q-46 -112 -58 -80M-30 -152Q-10 -118 -24 -80M4 -154Q24 -118 12 -80M38 -152Q56 -116 46 -80M66 -138Q80 -108 74 -76'},
  // Combed back into a tail, forehead free.
  tiedback:{
    tail:true,
    top:'M-98 26Q-119 -56 -92 -114Q-60 -160 -6 -162Q4 -166 16 -162Q66 -160 94 -114Q120 -56 98 26Q96 0 90 -22Q88 -46 72 -62Q50 -76 16 -88Q-16 -86 -42 -74Q-74 -62 -87 -38Q-92 -12 -98 26Z',
    over:'M-90 -52Q-107 8 -94 52Q-92 18 -84 -44ZM92 -56Q107 8 94 52Q92 18 83 -48Z',
    lines:'M16 -90Q18 -126 8 -160M-8 -86Q-8 -128 2 -158M-34 -78Q-42 -124 -10 -156M-62 -66Q-84 -112 -36 -150M40 -78Q44 -124 22 -158M66 -66Q88 -112 46 -150'},
  // Loose past the shoulders.
  long:{
    drape:true,
    behind:c=>fill(c,'M0 -154Q-112 -152 -124 -40Q-132 40 -130 104Q-126 150 -104 154Q-78 156 -60 130L60 130Q78 156 104 154Q126 150 130 104Q132 40 124 -40Q112 -152 0 -154Z','hair'),
    top:'M-98 96Q-132 -40 -92 -110Q-54 -154 2 -154Q60 -154 94 -110Q132 -40 98 96Q88 70 90 30Q92 -20 78 -48Q58 -84 14 -106Q-30 -92 -58 -58Q-80 -30 -88 16Q-90 62 -98 96Z',
    lines:'M12 -148Q12 -124 14 -108M8 -142Q-70 -110 -94 -6M18 -142Q82 -106 96 -6M-16 -148Q-102 -108 -108 30M34 -148Q106 -106 110 30'},
  // Long and wavy, with a side fringe.
  waves:{
    drape:true,
    behind:c=>fill(c,'M0 -156Q-116 -154 -126 -44Q-142 0 -128 40Q-146 84 -126 124Q-112 158 -82 146Q-66 140 -60 124L60 124Q66 140 82 146Q112 158 126 124Q146 84 128 40Q142 0 126 -44Q116 -154 0 -156Z','hair'),
    top:'M-96 84Q-118 52 -104 14Q-124 -56 -92 -112Q-50 -158 12 -154Q74 -150 102 -102Q124 -52 104 12Q118 50 96 86Q82 56 92 20Q82 -8 86 -34Q66 -44 44 -76Q18 -40 -30 -28Q-58 -22 -78 -36Q-82 -8 -92 18Q-82 54 -96 84Z',
    lines:'M44 -142Q26 -76 -40 -36M30 -148Q-26 -86 -76 -44M52 -140Q66 -84 84 -44M8 -150Q-88 -106 -100 -4M66 -136Q108 -84 104 -2M-102 26Q-112 52 -102 74M102 26Q112 52 102 74'}
}
// What you can pick for a player of your own, in the order of the menu.
export const haircuts=[
  ['buzz','Buzz cut'],['short','Short'],['crop','Crew cut'],['fade','Fade'],['tousled','Tousled'],['spikes','Spiky'],['sideswept','Side swept'],['parted','Side part'],['swept','Slicked up'],['choppy','Straight fringe'],['curtain','Curtains'],['comma','Middle part'],['mop','Mop'],['curls','Curls'],['afro','Afro'],
  ['pixie','Pixie'],['bob','Bob'],['long','Long'],['waves','Waves'],['ponytail','High ponytail'],['tiedback','Tied back'],['braid','Braid'],['buns','Buns']
]

const mouths={
  calm:(c,l)=>{
    if(l.lips){fill(c,'M-22 84Q-10 78 0 81Q10 78 22 84Q10 97 0 97Q-10 97 -22 84Z',l.lips+'cc')}
    stroke(c,'M-26 83Q-6 91 12 88Q24 86 30 79',tint(l.line,-.3),4.6)
    if(!l.lips)stroke(c,'M-10 100Q2 104 14 99',l.line,3)
  },
  joy:(c,l)=>{
    fill(c,'M-40 70Q0 82 40 70Q38 112 0 114Q-38 112 -40 70Z','#5e1420')
    fill(c,'M-37 72Q0 83 37 72Q36 84 32 88Q0 96 -32 88Q-36 84 -37 72Z','#fbfaf7')
    fill(c,'M-22 106Q0 90 22 106Q12 114 0 114Q-12 114 -22 106Z','#d9626a')
    stroke(c,'M-42 69Q0 82 42 69',l.lips||tint(l.line,-.35),4.6)
  },
  // Wide open, as loud as they can.
  shout:(c,l)=>{
    fill(c,'M-34 66Q0 58 34 66Q40 124 0 128Q-40 124 -34 66Z','#4d0f1a')
    fill(c,'M-30 67Q0 61 30 67L28 78Q0 73 -28 78Z','#fbfaf7')
    fill(c,'M-21 116Q0 96 21 116Q12 125 0 125Q-12 125 -21 116Z','#d9626a')
    stroke(c,'M-34 66Q0 58 34 66Q40 124 0 128Q-40 124 -34 66Z',l.lips||tint(l.line,-.35),4.6)
  },
  effort:(c,l)=>{
    fill(c,'M-31 78Q-32 70 -20 71Q0 75 20 71Q32 70 31 78Q32 102 20 104Q0 100 -20 104Q-32 102 -31 78Z','#5e1420')
    fill(c,'M-27 76Q0 80 27 76L27 86Q0 89 -27 86ZM-27 100Q0 96 27 100L27 91Q0 93 -27 91Z','#fbfaf7')
    stroke(c,'M-13 77V99M0 78V98M13 77V99','#b9b2b0',1.6)
    stroke(c,'M-31 78Q-32 70 -20 71Q0 75 20 71Q32 70 31 78Q32 102 20 104Q0 100 -20 104Q-32 102 -31 78Z',l.lips||tint(l.line,-.35),4)
  },
  sad:(c,l)=>{
    if(l.lips)fill(c,'M-21 95Q-9 82 0 86Q9 82 21 95Q9 98 0 98Q-9 98 -21 95Z',l.lips+'cc')
    stroke(c,'M-25 99Q-12 84 2 85Q16 86 26 98',tint(l.line,-.3),4.8)
  }
}
// Everybody has their own way of looking when nothing is happening.
const resting={
  smile:(c,l)=>{
    if(l.lips)fill(c,'M-29 81Q-12 78 0 81Q12 78 29 81Q16 102 0 102Q-16 102 -29 81Z',l.lips+'dd')
    stroke(c,'M-33 78Q0 96 33 78',tint(l.line,-.3),4.4)
    stroke(c,'M-37 73Q-36 77 -32 79M37 73Q36 77 32 79',l.line,3)
    if(!l.lips)stroke(c,'M-10 104Q0 108 10 104',l.line,3)
  },
  flat:(c,l)=>{
    if(l.lips)fill(c,'M-25 84Q-11 77 0 80Q11 77 25 84Q12 99 0 99Q-12 99 -25 84Z',l.lips+'cc')
    stroke(c,'M-27 85Q-8 83 0 85Q8 83 27 84',tint(l.line,-.3),4.4)
    if(!l.lips)stroke(c,'M-10 100Q2 104 14 99',l.line,3)
  },
  full:(c,l)=>{
    const lips=l.lips||tint(l.line,.18)
    fill(c,'M-24 84Q-13 75 -5 75Q0 77 5 75Q13 75 24 84Q12 88 0 87Q-12 88 -24 84Z',tint(lips,-.12)+'88')
    fill(c,'M-22 85Q-12 88 0 87Q12 88 22 85Q15 102 0 102Q-15 102 -22 85Z',lips+'a8')
    stroke(c,'M-26 84Q-12 89 0 87Q12 89 26 84',tint(l.line,-.4),3.8)
  },
  // A small mouth with a full upper and lower lip.
  pout:(c,l)=>{
    fill(c,'M-24 84Q-14 76 -6 71.5Q0 74.5 6 71.5Q14 76 24 84Q12 87 0 85.5Q-12 87 -24 84Z',tint(l.lips,-.07))
    fill(c,'M-22 85Q-10 87 0 85.5Q10 87 22 85Q17 101.5 0 102.5Q-17 101.5 -22 85Z',l.lips)
    fill(c,'M-10 92Q0 89.5 10 92Q5 96 0 96Q-5 96 -10 92Z',tint(l.lips,.22)+'99')
    stroke(c,'M-25 84Q-12 87.5 0 85.5Q12 87.5 25 84',tint(l.line,-.42),3.4)
    stroke(c,'M-12 109Q0 113 12 109',l.line+'aa',3)
  },
  grin:(c,l)=>mouths.joy(c,l),
  tongue:(c,l)=>{
    fill(c,'M-44 62Q0 76 44 62Q42 116 0 118Q-42 116 -44 62Z','#5e1420')
    fill(c,'M-40 65Q0 77 40 65Q39 80 34 84Q0 92 -34 84Q-39 80 -40 65Z','#fbfaf7')
    stroke(c,'M-20 72V87M-7 75V89M7 75V89M20 72V87','#b9b2b0',1.5)
    fill(c,'M-12 100Q2 90 20 98Q32 110 30 124Q24 136 12 132Q-4 124 -12 100Z','#e27c86')
    stroke(c,'M6 102Q14 112 16 124','#b8525e',2.6)
    stroke(c,'M-46 61Q0 76 46 61',l.lips||tint(l.line,-.35),4.6)
  }
}
// How far each eyebrow drops in the middle and at the end, and how open the eyes are.
const faces={calm:[0,0,1],joy:[-7,-5,.84],shout:[-4,-9,.62],effort:[11,-2,.72],sad:[-13,8,.8],blink:[0,0,0]}

function eye(c,l,open,sad){
  const h=(l.lash?17:14.5)*open*(l.open||1)
  if(open<.1){
    stroke(c,'M-22 5Q0 15 22 4',ink,5.5)
    if(l.lash)stroke(c,'M20 6L30 1',ink,4)
    return
  }
  const shape=new Path2D('M-22 4Q-13 '+(-h)+' 4 '+(-h)+'Q18 '+(-h+3)+' 24 0Q14 '+(h*.72)+' 0 '+(h*.74)+'Q-14 '+(h*.7)+' -22 4Z')
  c.save();c.clip(shape)
  c.fillStyle='#f6f3f0';c.fillRect(-30,-30,60,60)
  const r=l.lash?14:12.6,iris=c.createRadialGradient(0,3,2,0,0,r)
  iris.addColorStop(0,tint(l.eyes,.38));iris.addColorStop(.72,l.eyes);iris.addColorStop(1,tint(l.eyes,-.55))
  c.fillStyle=iris;c.beginPath();c.arc(1,-1+(sad?3:0),r,0,7);c.fill()
  c.fillStyle='#0b0a10';c.beginPath();c.arc(1,-1+(sad?3:0),r*.48,0,7);c.fill()
  c.fillStyle='#1a0f1a40';c.fillRect(-30,-h-1,60,6)
  c.restore()
  // A lit pupil on the same side in both eyes.
  c.fillStyle='#ffffff';c.beginPath();c.arc(-3.5*l.side,-6,4.1,0,7);c.fill()
  stroke(c,'M-23 5Q-13 '+(-h-1)+' 4 '+(-h-1)+'Q19 '+(-h+2)+' 26 1',ink,l.lash?6.6:5.2)
  if(l.lash)stroke(c,'M22 -3L33 -10M17 -9L26 -18',ink,4)
  // A heavier upper lid.
  if(l.lid)stroke(c,'M-18 '+(-h-3)+'Q-6 '+(-h-10)+' 6 '+(-h-9)+'Q18 '+(-h-7)+' 25 '+(-h+1),l.line+'bb',3)
  stroke(c,'M-14 '+(h*.86+2)+'Q2 '+(h*1.05+3)+' 16 '+(h*.7+2),l.line+'99',2.4)
}

export function drawFront(c,kit,mood='calm'){
  const l={jaw:62,chin:24,cheek:92,nose:1,...kit.look,line:kit.skin[0]},cut=cuts[l.hair],[edge,mid,light,shadow]=kit.skin
  const hair=hairFill(c,l),{jaw:J,chin:K,cheek:W}=l
  c.lineCap='round';c.lineJoin='round'
  // Some shapes are drawn before their colour is known, so `hair` stands in.
  const paint=new Proxy(c,{get:(t,k)=>typeof t[k]==='function'?t[k].bind(t):t[k],set:(t,k,v)=>{t[k]=v==='hair'?tint(l.color,-.22):v;return true}})
  if(cut.behind)cut.behind(paint)
  if(cut.tie){c.fillStyle=kit.trim;c.fillRect(cut.tie[0]-10,cut.tie[1]-10,20,10);fill(c,`M${cut.tie[0]-9} ${cut.tie[1]}Q${cut.tie[0]-12} ${cut.tie[1]+22} ${cut.tie[0]} ${cut.tie[1]+28}Q${cut.tie[0]+12} ${cut.tie[1]+18} ${cut.tie[0]+9} ${cut.tie[1]}Z`,l.color)}
  if(cut.round){blobs(c,cut.round,hair)}
  // Ears
  both(c,()=>{
    const e=l.ears||1
    c.fillStyle=mid;c.beginPath();c.ellipse(W+4*e,24,16*e,28*e,.12,0,7);c.fill()
    c.fillStyle=shadow;c.beginPath();c.ellipse(W+6*e,26,8*e,17*e,.12,0,7);c.fill()
  })
  const head=new Path2D(`M${-W} -20C${-W-2} 26 ${-W+5} 52 ${-J-9} 86C${-J+4} 114 ${-K-14} 135 ${-K*.5} 137Q0 140 ${K*.5} 137C${K+14} 135 ${J-4} 114 ${J+9} 86C${W-5} 52 ${W+2} 26 ${W} -20C${W} -152 ${-W} -152 ${-W} -20Z`)
  const skin=c.createLinearGradient(-W,0,W,0)
  skin.addColorStop(0,mid);skin.addColorStop(.3,light);skin.addColorStop(.66,mid);skin.addColorStop(1,shadow)
  c.fillStyle=skin;c.fill(head)
  c.save();c.clip(head)
  // Under the fringe, down one side and under the lip.
  const shade=c.createLinearGradient(0,-70,0,-6)
  shade.addColorStop(0,edge+'cc');shade.addColorStop(1,edge+'00')
  c.fillStyle=shade;c.fillRect(-130,-160,260,160)
  const low=c.createLinearGradient(0,96,0,140)
  low.addColorStop(0,edge+'00');low.addColorStop(1,edge+'8a')
  c.fillStyle=low;c.fillRect(-130,90,260,60)
  both(c,()=>{
    const warm=c.createRadialGradient(57,58,2,57,58,30),strength=clamp((l.blush??.28)*255*.55).toString(16).padStart(2,'0')
    warm.addColorStop(0,'#e0604e'+strength);warm.addColorStop(1,'#e0604e00')
    c.fillStyle=warm;c.fillRect(20,20,80,80)
  })
  if(l.beard||l.goatee){
    const dark=tint(l.color,.04)
    if(l.beard){
      // Up the sides to the ears, clean around the mouth.
      c.fillStyle=dark
      c.fill(new Path2D('M-108 -4Q-90 6 -86 34Q-82 60 -56 62Q-32 60 0 66Q32 60 56 62Q82 60 86 34Q90 6 108 -4L112 150H-112ZM-36 82Q-40 100 -24 106Q0 110 24 106Q40 100 36 82Q0 70 -36 82Z'),'evenodd')
      stroke(c,'M-70 78Q-62 108 -36 126M70 78Q62 108 36 126M-20 116Q-10 128 0 130M22 114Q14 126 4 130',l.shine+'66',3)
    }else{
      fill(c,'M-17 108Q0 101 17 108Q21 128 9 142H-9Q-21 128 -17 108Z',dark)
      stroke(c,'M-30 73Q0 62 30 73',dark,5)
    }
  }
  // Shaved this morning, and already back.
  if(l.stubble){
    const rough=c.createLinearGradient(0,62,0,112)
    rough.addColorStop(0,tint(l.color,.1)+'00');rough.addColorStop(1,tint(l.color,.1)+'3a')
    c.fillStyle=rough;c.fillRect(-120,62,240,90)
  }
  if(l.freckles){
    c.fillStyle=edge+'88'
    for(const [x,y] of [[-60,50],[-48,57],[-68,60],[-54,67],[-40,48],[60,50],[48,57],[68,60],[54,67],[40,48],[-6,40],[8,43]]){c.beginPath();c.arc(x,y,2.6,0,7);c.fill()}
  }
  c.restore()
  // Nose: a bridge in shade, the wings and a light on the tip.
  const n=l.nose
  if(l.bridge){
    // A straight, high bridge: shade down both sides, light along the top.
    both(c,side=>{
      const g=c.createLinearGradient(4,0,19,0)
      g.addColorStop(0,edge+(side<0?'55':'88'));g.addColorStop(1,edge+'00')
      fill(c,'M7 -12Q5 14 9 34L15 48L24 44Q18 14 21 -10Z',g)
    })
    fill(c,'M-4 -6Q-5 20 -6 44Q0 50 6 44Q5 20 4 -6Z',tint(light,.18)+'aa')
    both(c,()=>{
      stroke(c,`M${11*n} 42Q${18*n} 47 ${14.5*n} 54Q${11*n} 57 ${8*n} 54`,edge,4)
      fill(c,`M${4*n} 55Q${8*n} 51 ${11*n} 55Q${8*n} 58 ${4*n} 55Z`,tint(edge,-.55))
    })
    stroke(c,`M${-5*n} 57Q0 60 ${5*n} 57`,edge,3.6)
    c.fillStyle=tint(light,.2);c.beginPath();c.ellipse(-1,47,6*n,5,0,0,7);c.fill()
  }else{
    stroke(c,`M${9*n} 26Q${15*n} 44 ${13*n} 52`,shadow,5)
    stroke(c,`M${-13*n} 57Q${-8*n} 64 0 63Q${9*n} 64 ${14*n} 56`,edge,4.4)
    c.fillStyle=light;c.beginPath();c.ellipse(-2,50,6*n,5,0,0,7);c.fill()
  }
  const [inner,outer,open]=faces[mood]
  // `gaze` is where the eyes sit and how big they are, when that is not the usual.
  const [ex,ey,es]=l.gaze||[40,19,1]
  both(c,side=>{
    c.save();c.translate(ex,ey);c.scale(es,es);c.rotate(-(l.tilt||0));eye(c,{...l,side},open,mood==='sad');c.restore()
    // Thick at the nose, thin at the temple.
    // `arch` lifts the middle, `frown` drops the end at the nose.
    const b=l.brow,y=l.browAt??-15,up=13+(l.arch||0),near=inner+(l.frown||0)
    fill(c,`M15 ${y+near}Q38 ${y-up+(near+outer)*.4} 66 ${y-2+outer}Q42 ${y-up+b+(near+outer)*.4} 16 ${y+b+near}Z`,l.browColor||tint(l.color,-.1))
  })
  ;((mood==='calm'||mood==='blink')&&resting[l.mouth]||mouths[mood]||mouths.calm)(c,l)
  if(l.stud)both(c,()=>{c.fillStyle=l.stud;c.beginPath();c.arc(W+7,50,5,0,7);c.fill()})
  // Hair over the forehead.
  if(cut.top){
    if(cut.fade){
      const thin=c.createLinearGradient(0,-90,0,6)
      thin.addColorStop(0,tint(l.color,-.1));thin.addColorStop(.5,l.color+'b0');thin.addColorStop(1,l.color+'10')
      fill(c,cut.fade,thin)
    }
    if(cut.side)fill(c,cut.side,tint(l.color,-.45))
    fill(c,cut.top,hair)
    if(cut.over)fill(c,cut.over,tint(l.color,-.12))
    if(cut.wisps)stroke(c,cut.wisps,l.color,3.2)
    c.save();c.clip(new Path2D(cut.top))
    if(cut.lines){c.translate(2.5,2);stroke(c,cut.lines,tint(l.color,-.55)+'aa',4);c.translate(-5,-3);stroke(c,cut.lines,l.shine+'70',3)}
    if(cut.short){c.fillStyle=mid+'2e';c.fillRect(-130,-160,260,170)}
    c.restore()
  }
  if(cut.fringe){
    c.save();c.beginPath();c.rect(-150,-200,300,136);c.clip();blobs(c,cut.round,hair);c.restore()
    blobs(c,cut.fringe,tint(l.color,-.12))
    // Little arcs of light, one on every curl.
    c.lineWidth=4;c.strokeStyle=l.shine+'aa'
    for(const [x,y,r] of [...cut.round,...cut.fringe]){c.beginPath();c.arc(x,y,r*.6,3.5,5.1);c.stroke()}
  }
  if(l.band){
    const band=new Path2D('M-99 -46Q0 -84 99 -46L97 -20Q0 -56 -97 -20Z')
    c.save();c.clip(band)
    c.fillStyle=l.band;c.fill(band)
    c.fillStyle='#00000030';c.fillRect(44,-90,80,90)
    c.fillStyle='#ffffff38';c.fillRect(-60,-90,26,90)
    c.restore()
    stroke(c,'M-99 -46Q0 -84 99 -46M-97 -20Q0 -56 97 -20',ink+'66',3)
  }
  if(l.glasses){
    const thick=l.wire||6
    both(c,()=>{
      c.fillStyle='#dbeaff22';c.strokeStyle=l.glasses;c.lineWidth=thick;c.beginPath()
      if(l.frame==='square')c.roundRect(7,-5,70,51,[10,16,20,20])
      else if(l.frame==='big')c.roundRect(5,-9,74,62,[22,24,31,31])
      else if(l.frame==='half')c.roundRect(7,-4,70,46,[6,12,20,18])
      else c.ellipse(41,21,32,28,0,0,7)
      c.fill()
      if(l.frame==='half'){c.globalAlpha=.55;c.lineWidth=2.6;c.stroke();c.globalAlpha=1;stroke(c,'M7 20V4Q7 -4 14 -4H66Q77 -4 77 8V16',l.glasses,thick+1)}
      else c.stroke()
      stroke(c,l.frame==='big'||l.frame==='square'||l.frame==='half'?'M77 10L100 6':'M73 14L98 8',l.glasses,thick)
    })
    stroke(c,l.frame?'M-8 11Q0 5 8 11':'M-10 17Q0 11 10 17',l.glasses,thick)
    stroke(c,'M-58 10L-48 2M24 10L34 2','#ffffffaa',3.4)
  }
}

// A drawn face is kept as a picture, one for every mood, made when first needed.
const left=170,top=205,wide=340,tall=460,fine=1.5
const kept=new Map()
// Faces that were made on a device or sent by somebody: only the last few stay.
const passing=[],room=36
function picture(kit,mood){
  const key=kit.at+mood
  if(kept.has(key))return kept.get(key)
  if(typeof kit.at==='string'){
    passing.push(key)
    if(passing.length>room)kept.delete(passing.shift())
  }
  const sheet=draw=>{
    const el=document.createElement('canvas')
    el.width=wide*fine;el.height=tall*fine
    draw(el.getContext('2d'))
    return el
  }
  const head=sheet(c=>{c.scale(fine,fine);c.translate(left,top);drawFront(c,kit,mood)})
  const done=sheet(c=>{
    for(let i=0;i<24;i++)c.drawImage(head,7*fine*Math.cos(i/24*Math.PI*2),7*fine*Math.sin(i/24*Math.PI*2))
    // Dark around the hair, and only a warm shadow under the chin.
    const rim=c.createLinearGradient(0,(top+70)*fine,0,(top+128)*fine)
    rim.addColorStop(0,ink);rim.addColorStop(1,['braid','bob','long','waves'].includes(kit.look.hair)?ink:tint(kit.skin[0],-.35))
    c.globalCompositeOperation='source-in';c.fillStyle=rim;c.fillRect(0,0,c.canvas.width,c.canvas.height)
    c.globalCompositeOperation='source-over';c.drawImage(head,0,0)
  })
  kept.set(key,done)
  return done
}
export function originalFront(c,kit,height,yaw,mood='calm'){
  const k=height/280
  c.scale(k*(1-.14*Math.abs(yaw)),k)
  c.drawImage(picture(kit,mood),-left,-top,wide,tall)
}

// From behind. Drawn every time, because long hair swings.
const backs={
  crown:'M-94 28C-156 -109 -52 -146 9 -140C64 -146 153 -95 97 35Q87 64 64 90Q5 105 -59 88Z',
  spikes:'M-94 34Q-116 -8 -112 -44Q-130 -56 -134 -78Q-114 -76 -104 -84Q-114 -108 -108 -132Q-90 -118 -74 -118Q-70 -142 -48 -162Q-42 -140 -28 -134Q-8 -150 16 -170Q16 -148 30 -138Q50 -148 76 -150Q68 -134 74 -120Q96 -122 118 -116Q106 -102 106 -84Q122 -76 132 -58Q114 -54 110 -40Q116 -4 96 36Q92 60 84 70Q74 64 66 84Q54 78 42 98Q26 84 10 102Q-6 86 -22 100Q-36 80 -52 92Q-64 70 -80 74Q-90 56 -94 34Z',
  bob:'M0 -148Q-116 -146 -120 -30Q-126 50 -112 104Q-60 126 0 118Q60 126 112 104Q126 50 120 -30Q116 -146 0 -148Z',
  long:'M0 -146Q-112 -144 -116 -36Q-118 34 -92 78Q-46 100 0 96Q46 100 92 78Q118 34 116 -36Q112 -144 0 -146Z',
  short:'M-96 -2Q-108 -74 -76 -112Q-44 -138 0 -138Q44 -138 76 -112Q108 -74 96 -2Q92 44 70 72Q0 92 -70 72Q-92 44 -96 -2Z'
}
backs.loose='M0 -152Q-114 -150 -122 -38Q-130 50 -124 122Q-100 156 -52 146Q0 156 52 146Q100 156 124 122Q130 50 122 -38Q114 -150 0 -152Z'
backs.wavy='M0 -156Q-116 -154 -126 -44Q-142 0 -128 40Q-146 84 -128 126Q-104 160 -62 146Q-30 160 0 148Q30 160 62 146Q104 160 128 126Q146 84 128 40Q142 0 126 -44Q116 -154 0 -156Z'
backs.high='M-90 -44Q-104 -126 -70 -150Q-34 -170 8 -166Q58 -166 80 -146Q102 -124 90 -44Q0 -20 -90 -44Z'
const backOf={spikes:'spikes',bob:'bob',braid:'long',long:'loose',waves:'wavy',buzz:'short',crop:'short',short:'short',swept:'short',fade:'high'}
export function originalBack(c,kit,height,yaw,look){
  const l=kit.look,k=height/280,cut=cuts[l.hair],[edge,mid,,shadow]=kit.skin
  c.scale(k,k)
  c.lineCap='round';c.lineJoin='round'
  const shape=new Path2D(backs[backOf[l.hair]||'crown']),hair=hairFill(c,l,-160,100),swing=-28*yaw-17*look
  const skull=()=>{c.beginPath();c.ellipse(0,14,96,116,0,0,7)},ear=i=>{c.beginPath();c.ellipse(i*98,22,16,29,0,0,7)}
  const puffs=cut.round&&[...cut.round,[-60,-30,46],[0,-40,60],[60,-30,46],[-70,24,34],[70,24,34],[-36,52,36],[0,58,36],[36,52,36]]
  const buns=l.hair==='buns'&&[[-82,-124,39],[82,-124,39]]
  c.strokeStyle=ink;c.lineWidth=17
  ear(1);c.stroke();ear(-1);c.stroke();skull();c.stroke()
  for(const [x,y,r] of [...puffs||[],...buns||[]]){c.beginPath();c.arc(x,y,r,0,7);c.stroke()}
  if(!puffs)c.stroke(shape)
  c.fillStyle=mid;ear(1);c.fill();ear(-1);c.fill()
  c.fillStyle=shadow;skull();c.fill()
  // Looking sideways from behind shows a cheek and the nose.
  if(look){
    c.fillStyle=mid
    c.beginPath();c.ellipse(40*look,28,83,87,0,0,7);c.fill()
    c.beginPath();c.ellipse(118*look,28,13,17,0,0,7);c.fill()
    c.translate(-21*look,0)
  }
  if(buns)blobs(c,buns,hair)
  if(puffs){
    blobs(c,puffs,hair)
    c.lineWidth=4;c.strokeStyle=l.shine+'77'
    for(const [x,y,r] of puffs){c.beginPath();c.arc(x,y,r*.6,3.5,5.1);c.stroke()}
  }else{
    if(cut.fade){
      const thin=c.createLinearGradient(0,-60,0,84)
      thin.addColorStop(0,tint(l.color,-.1));thin.addColorStop(1,l.color+'10')
      fill(c,backs.short,thin)
    }
    c.fillStyle=hair;c.fill(shape)
    c.save();c.clip(shape)
    if(cut.short){c.fillStyle=mid+'2e';c.fillRect(-130,-160,260,280)}
    else for(let i=-3;i<=3;i++){
      c.beginPath();c.moveTo(i*11,-128);c.quadraticCurveTo(i*46,-60,i*31,96)
      c.lineWidth=4;c.strokeStyle=(i%2?l.shine+'40':tint(l.color,-.5)+'88');c.stroke()
    }
    c.restore()
  }
  if(l.band){stroke(c,'M-104 -32Q0 -2 104 -32',ink,30);stroke(c,'M-104 -32Q0 -2 104 -32',l.band,23)}
  if(l.glasses)both(c,()=>stroke(c,'M116 18L92 8',l.glasses,7))
  if(l.hair==='ponytail'||cut.tail){
    const tail=new Path2D(`M-26 -78C-62 0 ${-44+swing} 140 ${-5+swing} 252C${32+swing} 156 62 6 26 -78Z`)
    c.strokeStyle=ink;c.lineWidth=15;c.stroke(tail);c.fillStyle=hairFill(c,l,-90,250);c.fill(tail)
    stroke(c,`M-8 -60Q-18 80 ${-8+swing} 200M10 -60Q22 70 ${4+swing} 180`,l.shine+'55',4)
    c.fillStyle=kit.trim;c.beginPath();c.ellipse(0,-76,29,14,0,0,7);c.fill()
  }
  if(l.hair==='braid'){
    const links=Array.from({length:7},(_,i)=>[(i%2?6:-6)+swing*i/6,86+i*25,25-i*1.7])
    c.strokeStyle=ink;c.lineWidth=14
    for(const [x,y,r] of links){c.beginPath();c.ellipse(x,y,r,17,x>0?.5:-.5,0,7);c.stroke()}
    links.forEach(([x,y,r],i)=>{c.fillStyle=i%2?l.color:tint(l.color,.13);c.beginPath();c.ellipse(x,y,r,17,i%2?.5:-.5,0,7);c.fill()})
    c.fillStyle=kit.trim;c.beginPath();c.ellipse(swing,86+7*25-8,16,10,0,0,7);c.fill()
  }
}

// Shirts, in millimetres from the middle of the chest, like chestMark in
// kits.js. Every pattern works on the front and the back.
export const patterns={
  plain(){},
  bolt(c,a,b){
    fill(c,'M60 -190L190 -190L190 -60L96 60L150 62L10 300L-40 480L-190 480L-60 214L-118 210L30 10L-26 6Z',a)
    stroke(c,'M44 -190L-44 8L14 14L-136 218L-78 222L-210 480',b,9)
  },
  sash(c,a,b){
    fill(c,'M-240 -120L-120 -190L230 250L230 400Z',a)
    fill(c,'M-240 -60L-240 -96L230 430L230 470Z',b)
  },
  waves(c,a,b){
    for(const [y,color] of [[150,b],[206,a],[258,b]])fill(c,`M-240 ${y}Q-170 ${y-54} -100 ${y}T40 ${y}T180 ${y}T320 ${y}V500H-240Z`,color)
  },
  peaks(c,a,b){
    fill(c,'M-240 260L-130 110L-60 200L36 60L120 190L170 130L250 240V500H-240Z',b)
    fill(c,'M-240 340L-160 220L-84 300L0 190L84 300L160 210L250 330V500H-240Z',a)
  },
  hoops(c,a,b){
    c.fillStyle=b;c.fillRect(-240,30,480,150)
    c.fillStyle=a;c.fillRect(-240,46,480,20);c.fillRect(-240,144,480,20)
  },
  weave(c,a,b){
    // Woven diamonds down both sides.
    both(c,()=>{for(let i=0;i<9;i++){
      const y=-120+i*58
      fill(c,`M150 ${y}L190 ${y+29}L150 ${y+58}L110 ${y+29}Z`,i%2?b:a)
      fill(c,`M150 ${y+15}L170 ${y+29}L150 ${y+43}L130 ${y+29}Z`,'#15171e')
    }})
  },
  halves(c,a,b){
    fill(c,'M0 -200H260V500H0Z',a)
    c.fillStyle=b;c.fillRect(-9,-200,18,700)
  },
  dots(c,a){
    c.fillStyle=a
    for(let row=0;row<9;row++)for(let i=-6;i<=6;i++){
      const r=2.5+row*1.9
      c.globalAlpha=.9;c.beginPath();c.arc(i*36+(row%2?18:0),96+row*30,r,0,7);c.fill()
    }
    c.globalAlpha=1
  },
  stripes(c,a,b){
    for(let i=-4;i<=4;i++){c.fillStyle=i%2?b:a+'dd';c.fillRect(i*46-(i%2?9:2.5),-200,i%2?18:5,700)}
  },
  shards(c,a,b){
    fill(c,'M240 -40L70 40L150 96L-20 190L90 226L-120 340L240 480Z',a)
    fill(c,'M240 30L122 62L186 104L62 176L150 216L20 292L240 350Z','#2a3a86')
    stroke(c,'M240 -40L70 40L150 96L-20 190L90 226L-120 340',b,7)
  },
  chevrons(c,a,b){
    stroke(c,'M-240 -20L0 130L240 -20',a,52)
    stroke(c,'M-240 62L0 212L240 62',b,14)
    stroke(c,'M-240 104L0 254L240 104',a,20)
  },
  cross(c,a,b){
    fill(c,'M-240 -200H-86L-10 500H-240Z',b)
    stroke(c,'M-84 -200L-8 500',a,12)
    c.fillStyle=a;c.fillRect(-240,176,480,14)
  }
}
export function originalShirt(c,kit,front,feather){
  const {kind,a,b,number,ink:letters='#ffffff'}=kit.art
  patterns[kind](c,a,b)
  const text=(string,x,y,size,max)=>{
    c.font='900 '+size+'px "Arial Black",Arial,sans-serif';c.lineJoin='round'
    c.strokeStyle=letters==='#ffffff'?kit.shade:'#ffffff';c.lineWidth=size*.13
    c.strokeText(string,x,y,max);c.fillStyle=letters;c.fillText(string,x,y,max)
  }
  if(front){feather(c,82,-26,56,letters==='#ffffff'?'#fff':letters);text(String(number),-72,22,66,120)}
  else{text(kit.name.split(' · ')[0].toUpperCase(),0,-18,54,210);text(String(number),0,166,186,240)}
}
