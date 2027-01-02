import {originals,originalFront,originalBack,originalShirt} from './originals.js'
import {friendCount,standIn} from './modes.js'
import {unlocked,faces} from './vault.js'
import {read} from './own.js'
import {dressUp} from './parts.js'
// The friends' heads are photos, 128 pixels apart in one picture. It only
// exists on devices that have opened it with the code.
const team=typeof Image==='undefined'?null:new Image()
export const kitReady=unlocked&&team?faces().then(picture=>{
  team.src=URL.createObjectURL(picture)
  return team.decode()
}).then(()=>friends.forEach(cutOut)).catch(()=>{}):Promise.resolve()
// Arms, legs and neck take their colour from the face: edge, middle, light, shadow.
const tones=face=>[.66,.98,1.15,.85].map(k=>'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(face.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join(''))
const friends=[
  {name:'Russell · Crimson',color:'#191c36',shade:'#091125',light:'#393955',trim:'#e9edf0',
   skin:tones('#c0906f'),hair:'#0b0e0d',width:.95,glasses:true,
   look:{hair:'mop',color:'#15151b',shine:'#3f4657',eyes:'#2c1d17',brow:7,open:.72,tilt:.05,jaw:52,chin:16,cheek:89,nose:1.1,lips:'#b57264',mouth:'full',glasses:'#33303a',wire:3.8},
   rect:[439,945,95,112],
   clip:'M440 998 Q434 950 473 946 C500 941 533 952 533 985 L527 1000 Q528 1016 518 1019 L502 1045 Q483 1064 465 1050 L452 1032 L446 1017 L441 1011 Z'},
  {name:'Lance · Black 56',back:'Camacho',stripes:true,color:'#2b2e36',shade:'#101218',light:'#505462',trim:'#e0556c',low:true,fringe:2.6,
   skin:tones('#bd8d6c'),hair:'#10121e',width:.98,blue:true,
   look:{hair:'tousled',color:'#171823',shine:'#4a5070',eyes:'#33201a',brow:9,arch:1,frown:4,open:.86,lid:true,jaw:55,chin:18,cheek:86,nose:1.05,lips:'#b06c60',mouth:'full',stubble:true},
   rect:[780,681,87,121],
   clip:'M784 742 Q773 713 789 697 Q793 687 816 684 Q847 675 861 700 Q871 715 862 742 Q866 757 856 764 Q849 792 830 799 Q815 803 801 790 L792 770 Q781 768 784 742'},
  {name:'Felipe · Black',color:'#30313c',shade:'#121319',light:'#565a6b',trim:'#6155ae',
   skin:tones('#d2a07d'),hair:'#170f0d',width:1.04,
   look:{hair:'curtain',color:'#221512',shine:'#553329',eyes:'#35211a',brow:6,arch:-3,open:.68,lid:true,jaw:66,chin:22,cheek:93,nose:1.35,lips:'#b97a63',mouth:'flat'},
   rect:[1030,649,101,120],
   clip:'M1041 724 Q1021 688 1046 667 Q1052 655 1076 652 Q1092 646 1108 659 Q1139 669 1124 709 Q1125 731 1116 735 Q1102 760 1086 764 Q1066 769 1053 747 L1045 735 Q1038 734 1041 724'},
  // These heads are already cut out in the texture, so they need no clip.
  {name:'Bianca · Waves',swell:true,color:'#26282f',shade:'#0d0f14',light:'#4a4d59',trim:'#c9b8a6',low:true,specs:true,ponytail:true,
   skin:tones('#cc967a'),hair:'#1d1210',width:.88,
   look:{hair:'tiedback',color:'#241713',shine:'#5f4334',eyes:'#38251c',brow:4.5,arch:3,lash:true,open:0.8,jaw:74,chin:27,cheek:97,lips:'#cf4f5c',mouth:'smile',blush:.55,glasses:'#3a2420',frame:'big',wire:5},rect:[0,0,117,140]},
  {name:'Angie · Fern',fern:true,color:'#4d3532',shade:'#2a1a19',light:'#6f504b',trim:'#cfd3d6',low:true,specs:true,longHair:true,
   pants:['#857c6b','#c9c0ac','#e2dac8','#b5ab96','#7d7463'],
   skin:tones('#b67b5d'),hair:'#15110f',width:.9,size:1.08,
   look:{hair:'long',color:'#17131a',shine:'#54475a',eyes:'#35211a',brow:7,lash:true,open:.82,jaw:66,chin:22,cheek:93,lips:'#b9625a',mouth:'smile',blush:.35,glasses:'#1f1d28',wire:4.2},rect:[0,0,124,133]},
  {name:'Kenji · College',college:true,color:'#e4e6ea',shade:'#a9afba',light:'#ffffff',trim:'#7a1f33',low:true,
   skin:tones('#d19d80'),hair:'#14110f',width:1.22,bulk:1.18,size:1.06,
   look:{hair:'sideswept',color:'#1a1614',shine:'#4f4540',eyes:'#30201a',brow:11,arch:-4,open:.66,tilt:.06,jaw:84,chin:33,cheek:101,nose:1.2,lips:'#c9706c',blush:0.5},rect:[0,0,111,140]},
  // `racket` is the one this player owns. Picking them picks it too.
  {name:'Izo · White polo',polo:true,color:'#e6e8ea',shade:'#b0b6bd',light:'#ffffff',trim:'#8d99a6',racket:3,
   skin:tones('#bb8a63'),hair:'#101014',width:.94,
   look:{hair:'choppy',color:'#14151b',shine:'#4b5468',eyes:'#2f1e17',brow:11,arch:3,open:.74,lid:true,jaw:52,chin:20,cheek:86,nose:1.1,ears:1.2,lips:'#c0756c',mouth:'flat'},rect:[0,0,117,140]},
  {name:'Cima · Orange',orange:true,color:'#f08c1c',shade:'#a95608',light:'#ffb04a',trim:'#23262e',cuff:'#17181d',specs:true,
   shorts:['#2a6ea8','#4fa3e0','#79c0f2','#3f8fcc','#2a6ea8'],seam:'#1b2f45',sock:['#0f1218','#2b303b','#171a21'],
   skin:tones('#ab8161'),hair:'#121013',width:.97,
   look:{hair:'choppy',color:'#1b1b21',shine:'#727888',eyes:'#2f1e17',brow:7,open:.62,jaw:55,chin:19,cheek:87,nose:1.25,ears:1.08,mouth:'tongue',glasses:'#333c4c',frame:'half',wire:4},rect:[0,0,107,140]},
  // No sleeves, so the whole arm shows.
  {name:'Toner · White sando',sando:true,color:'#eceef0',shade:'#b4b9c0',light:'#ffffff',trim:'#c3c9d0',low:true,specs:true,
   skin:tones('#cda183'),hair:'#14141a',width:.94,
   look:{hair:'comma',color:'#171922',shine:'#4d566c',eyes:'#2f201a',brow:7,arch:-2,open:0.62,jaw:58,chin:20,cheek:88,nose:1.15,lips:'#b97565',mouth:'soft',glasses:'#5c5148',frame:'square',wire:3.2},rect:[0,0,115,140]},
  {name:'Pao · White tee',tee:true,color:'#e9ebee',shade:'#adb3bc',light:'#ffffff',trim:'#c9303a',checks:true,
   shorts:['#1c2c4e','#35558a','#4b72ad','#2a4576','#1a2947'],seam:'#17233c',sock:['#c3ccd5','#ffffff','#dfe5ea'],
   skin:tones('#d09a7e'),hair:'#0f0d0e',width:1,
   look:{hair:'short',color:'#141215',shine:'#43404a',eyes:'#2f1d17',brow:12,arch:1,frown:2,open:.66,jaw:84,chin:32,cheek:95,nose:1.32,ears:1.14,lips:'#c4645e',mouth:'smile',blush:.4},rect:[0,0,113,140]},
  {name:'Diego · Red tee',wave:true,color:'#c51f2d',shade:'#7c0f1a',light:'#e8434e',trim:'#c51f2d',low:true,
   shorts:['#666a70','#93979d','#b0b4ba','#83878d','#666a70'],seam:'#5b5f66',
   skin:tones('#dda98c'),hair:'#171214',width:1.05,bulk:1.05,
   look:{hair:'fade',color:'#241b1d',shine:'#5d4b4b',eyes:'#38251d',brow:9,arch:-4,open:.66,tilt:.04,jaw:68,chin:25,cheek:90,nose:1.15,ears:1.12,lips:'#cf6f6f',mouth:'smile',blush:.5,stubble:true},rect:[0,0,105,140]}
]
const everyone=[...friends,...originals]
everyone.forEach((kit,i)=>{
  kit.at=i
  if(kit.clip&&unlocked)kit.mask=new Path2D(kit.clip)
})
// Without the code a friend looks like one of the originals, whoever sends them.
export const kits=everyone.map((kit,i)=>unlocked?kit:everyone[standIn(i)])

// A character by number, or one somebody made.
const made=new Map()
export function kitAt(skin){
  if(typeof skin!=='string')return kits[skin]
  if(made.has(skin))return made.get(skin)
  const p=read(skin)
  if(!p)return kits[friendCount]
  if(made.size>60)made.clear()
  const kit=dressUp(p,skin)
  made.set(skin,kit)
  return kit
}

// Every head is cut out once, with the same dark edge as the body around it.
const margin=9,fine=2
function cutOut(kit){
  const [x,y,w,h]=kit.rect
  const sheet=draw=>{
    const el=document.createElement('canvas')
    el.width=(w+2*margin)*fine;el.height=(h+2*margin)*fine
    draw(el.getContext('2d'))
    return el
  }
  const ring=(c,image,r,n)=>{for(let i=0;i<n;i++)c.drawImage(image,r*fine*Math.cos(i/n*Math.PI*2),r*fine*Math.sin(i/n*Math.PI*2))}
  const photo=sheet(c=>{
    c.scale(fine,fine);c.translate(margin-x,margin-y)
    if(kit.mask)c.clip(kit.mask)
    c.drawImage(team,kit.at*128,0,w,h,x,y,w,h)
  })
  // Trim the outermost pixels, where the old background shines through.
  const head=sheet(c=>{c.drawImage(photo,0,0);c.globalCompositeOperation='destination-in';ring(c,photo,kit.fringe||.8,8)})
  kit.face=sheet(c=>{
    ring(c,head,h*.024,24)
    // Dark around the hair, and only a warm shadow under the chin.
    const edge=c.createLinearGradient(0,c.canvas.height*.62,0,c.canvas.height*.86)
    edge.addColorStop(0,'#0a1422');edge.addColorStop(1,kit.skin[0])
    c.globalCompositeOperation='source-in';c.fillStyle=edge;c.fillRect(0,0,c.canvas.width,c.canvas.height)
    c.globalCompositeOperation='source-over';c.drawImage(head,0,0)
  })
}

// With the code there are two ways to see the friends: drawn, or as photos.
export const photos={on:false}
// How tall a head is, in metres.
export const headSize=(kit,front)=>(front?.352:.338)*(kit.size||1)
export function drawHead(c,kit,center,s,front,angle,yaw,look=0,mood='calm'){
  c.save()
  c.translate(...center)
  c.rotate(angle)
  const [,,w,h]=kit.rect,face=kits[kit.at]?.face
  const height=s*headSize(kit,front)
  if(kit.look&&!(photos.on&&face)){
    if(front)originalFront(c,kit,height,yaw,mood)
    else originalBack(c,kit,height,yaw,look)
    c.restore()
    return
  }
  const width=height*w/h
  if(front&&face){
    c.scale(width/w*(1-.14*Math.abs(yaw)),height/h)
    c.drawImage(face,-w/2-margin,-h/2-margin,w+2*margin,h+2*margin)
  }else{
    c.scale(width,height)
    c.strokeStyle='#0a1422';c.lineWidth=.062;c.lineJoin='round'
    const ear=i=>{c.beginPath();c.ellipse(i*.406,.072,.073,.106,0,0,7)}
    const skull=()=>{c.beginPath();c.ellipse(0,.05,.406,.414,0,0,7)}
    const crown=()=>{
      c.beginPath()
      c.moveTo(-.4,.1)
      c.bezierCurveTo(-.66,-.39,-.22,-.51,.04,-.49)
      c.bezierCurveTo(.27,-.52,.65,-.34,.412,.125)
      c.quadraticCurveTo(.37,.23,.27,.32)
      c.quadraticCurveTo(.02,.376,-.25,.316)
      c.closePath()
    }
    ear(1);c.stroke();ear(-1);c.stroke();skull();c.stroke();crown();c.stroke()
    c.fillStyle=kit.skin[1]
    ear(1);c.fill();ear(-1);c.fill()
    c.fillStyle=kit.skin[3]
    skull();c.fill()
    // Looking sideways from behind shows a cheek and the nose.
    if(look&&!front){
      c.fillStyle=kit.skin[1]
      c.beginPath();c.ellipse(.17*look,.10,.35,.31,0,0,7);c.fill()
      c.beginPath();c.ellipse(.50*look,.10,.055,.06,0,0,7);c.fill()
      c.translate(-.09*look,0)
    }
    const hair=c.createRadialGradient(-.14,-.35,.024,.04,-.25,.61)
    hair.addColorStop(0,kit.blue?'#39394c':'#38302d')
    hair.addColorStop(.54,kit.hair);hair.addColorStop(1,'#090910')
    c.fillStyle=hair
    crown();c.fill()
    c.lineWidth=.014;c.strokeStyle='#ffffff16'
    for(let k=-3;k<=3;k++){
      c.beginPath();c.moveTo(k*.042,-.43);c.quadraticCurveTo(k*.19,-.29,k*.131,.013);c.stroke()
    }
    if(front){
      c.fillStyle=kit.skin[1]
      c.beginPath();c.ellipse(0,.135,.357,.301,0,0,7);c.fill()
      c.fillStyle='#251c1a'
      for(const side of [-1,1]){
        c.beginPath();c.ellipse(.145*side,.065,.042,.029,0,0,7);c.fill()
      }
      c.fillRect(-.08,.26,.16,.023)
    }
    if(kit.longHair&&!front){
      // Loose to the shoulders, a step behind every turn of the head.
      const swing=-.10*yaw-.06*look
      const fall=c.createLinearGradient(-.5,0,.5,0)
      fall.addColorStop(0,'#0b0908');fall.addColorStop(.38,'#3a302c');fall.addColorStop(.7,'#1a1513');fall.addColorStop(1,'#0b0908')
      c.fillStyle=fall
      c.beginPath();c.moveTo(-.40,-.12)
      c.bezierCurveTo(-.56,.18,-.55+swing,.48,-.44+swing,.62)
      c.quadraticCurveTo(-.20+swing,.74,.02+swing,.66)
      c.quadraticCurveTo(.26+swing,.74,.45+swing,.61)
      c.bezierCurveTo(.55+swing,.46,.55,.16,.40,-.12)
      c.closePath();c.fill()
      for(let k=-3;k<=3;k++){c.beginPath();c.moveTo(k*.07,-.2);c.quadraticCurveTo(k*.15,.2,k*.125+swing,.62);c.stroke()}
    }
    if(kit.ponytail&&!front){
      // Tied high, hanging past the collar and swinging with the turn.
      const swing=-.16*yaw-.10*look
      c.fillStyle='#0c0807'
      c.beginPath();c.moveTo(-.10,-.20)
      c.bezierCurveTo(-.24,.10,-.17+swing,.52,-.02+swing,.98)
      c.bezierCurveTo(.13+swing,.60,.25,.12,.10,-.20)
      c.closePath();c.fill()
      const shine=c.createLinearGradient(-.16,0,.18,0)
      shine.addColorStop(0,'#1d1210');shine.addColorStop(.45,'#4d3228');shine.addColorStop(1,'#1d1210')
      c.fillStyle=shine
      c.beginPath();c.moveTo(-.075,-.16)
      c.bezierCurveTo(-.19,.12,-.13+swing,.50,-.02+swing,.90)
      c.bezierCurveTo(.09+swing,.56,.20,.12,.075,-.16)
      c.closePath();c.fill()
      c.fillStyle='#0a0a0e';c.beginPath();c.ellipse(0,-.17,.105,.05,0,0,7);c.fill()
    }
    if(kit.glasses||kit.specs){
      c.strokeStyle='#23202a';c.lineWidth=.035
      for(const i of [-1,1]){
        c.beginPath();c.moveTo(i*.49,.065);c.lineTo(i*.365,.028);c.stroke()
      }
    }
  }
  c.restore()
}

// The only logo in the game: a small feather.
export function feather(c,x,y,size,color){
  c.save();c.translate(x,y);c.scale(size/60,size/60)
  c.fillStyle=color
  c.fill(new Path2D('M-15 21C-27 -2 -10 -29 19 -31C25 -8 11 17 -15 21ZM-15 21L-24 33L-20 35L-9 20Z'))
  c.restore()
}
export function chestMark(c,kit,x,y,s,angle,width,front){
  if(width<.11)return
  c.save()
  c.translate(x,y);c.rotate(angle);c.scale(.001*s*width,.001*s)
  c.textAlign='center'
  function print(text,x,y,size,max,color='#fff'){
    c.font='bold '+size+'px Arial'
    c.fillStyle=color;c.fillText(text,x,y,max)
  }
  if(kit.art)originalShirt(c,kit,front,feather)
  else if(kit.glasses){
    const sign=front?1:-1
    c.scale(sign,1)
    const red=c.createLinearGradient(0,-140,0,360)
    red.addColorStop(0,'#fa3730');red.addColorStop(.6,'#a9081b');red.addColorStop(1,'#ef3231')
    c.fillStyle=red
    c.fill(new Path2D('M-230 -230H150L132 -62Q-81 -136 -90 89L-175 255Q-110 330 210 276V450H-235Z'))
    const gold=c.createLinearGradient(0,-144,0,-30)
    gold.addColorStop(0,'#ed4318');gold.addColorStop(1,'#ffdc21')
    c.fillStyle=gold
    c.fill(new Path2D('M-42 -200H215V-75Q115 -105 12 -66Z'))
    for(let i=0;i<4;i++){
      c.strokeStyle='#ee7024';c.lineWidth=9
      c.beginPath();c.moveTo(112,265-i*24);c.lineTo(137,240-i*24);c.lineTo(188,259-i*24);c.stroke()
    }
    if(front)feather(c,84,-4,62,'#ffba44')
  }else if(kit.stripes){
    // Black shirt, white panels flaring from under the arms down to the hem.
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      c.fillStyle='#f4f6f8'
      c.fill(new Path2D('M172 30Q168 190 108 450H158Q186 240 186 30Z'))
      c.restore()
    }
    if(front){
      // Tone on tone waves across the cloth.
      c.strokeStyle='#ffffff10';c.lineWidth=17
      for(let i=0;i<6;i++){c.beginPath();c.moveTo(-190,-70+i*72);c.bezierCurveTo(-70,-120+i*72,60,10+i*72,190,-60+i*72);c.stroke()}
      feather(c,84,-50,40,'#fff')
      print('56',0,132,178,226)
    }else{
      print('CAMACHO',0,-4,50,226)
      print('56',0,166,190,238)
    }
  }else if(kit.swell){
    c.strokeStyle='#d5dade';c.lineWidth=5;c.lineCap='round';c.lineJoin='round'
    if(front){
      print('FEATHER',0,8,56,226)
      // The breaking wave and the swell under it.
      c.stroke(new Path2D('M-8 206Q22 132 112 126Q72 152 82 190Q92 220 132 224M10 200Q42 150 88 140M30 208Q48 172 78 158'))
      c.stroke(new Path2D('M-190 262Q-140 226 -96 250Q-60 212 -26 240Q20 268 62 238Q112 214 190 250M-190 288Q-120 254 -62 280Q0 304 62 272Q122 252 190 280M-190 312Q-110 288 -40 308Q40 326 190 304M-92 236Q-74 206 -48 218Q-36 230 -52 238'))
    }else{
      feather(c,0,-40,70,'#d5dade')
      c.stroke(new Path2D('M-190 246Q-140 214 -92 236Q-44 262 6 236Q70 206 120 232Q152 246 190 226M-190 274Q-120 246 -56 270Q10 292 70 262Q126 244 190 262M-190 300Q-90 278 -10 300Q80 316 190 290'))
    }
  }else if(kit.polo){
    // Folded collar, and an open placket with two buttons on the front.
    c.lineJoin='round';c.strokeStyle='#8f98a2';c.lineWidth=5
    c.fillStyle='#fbfcfd'
    if(front){
      c.fillStyle='#d3d8dd';c.fillRect(-15,-70,30,142)
      c.strokeRect(-15,-70,30,142)
      c.fillStyle='#9aa3ad'
      for(const y of [-12,38]){c.beginPath();c.arc(0,y,6,0,7);c.fill()}
      c.fillStyle='#fbfcfd'
      for(const i of [-1,1]){
        c.beginPath();c.moveTo(i*98,-128);c.quadraticCurveTo(i*116,-84,i*84,-42);c.lineTo(i*6,-66);c.lineTo(i*30,-128);c.closePath();c.fill();c.stroke()
      }
    }else{
      c.beginPath();c.moveTo(-104,-190);c.quadraticCurveTo(-128,-128,-112,-104);c.quadraticCurveTo(0,-72,112,-104);c.quadraticCurveTo(128,-128,104,-190);c.closePath();c.fill();c.stroke()
    }
  }else if(kit.orange){
    // Handwriting across the front, plain behind.
    if(front){c.fillStyle='#17181d';c.font='italic bold 70px Georgia,serif';c.fillText('Feather',0,70,232)}
    else feather(c,0,-34,48,'#9a5208')
  }else if(kit.sando){
    // A wide, low neckline with a thin seam. Nothing printed on it.
    c.lineCap='round';c.strokeStyle='#aeb5bd';c.lineWidth=6
    c.stroke(new Path2D(front?'M-118 -128Q-92 -34 0 -28Q92 -34 118 -128':'M-112 -128Q-74 -78 0 -74Q74 -78 112 -128'))
    c.strokeStyle='#c6ccd2';c.lineWidth=4
    for(const i of [-1,1])c.stroke(new Path2D('M'+i*196+' -110Q'+i*150+' -40 '+i*186+' 60'))
  }else if(kit.tee){
    // A crew neck and a small feather on the chest.
    c.lineCap='round';c.lineJoin='round'
    c.strokeStyle='#b9c0c8';c.lineWidth=7
    c.stroke(new Path2D(front?'M-84 -124Q-58 -66 0 -62Q58 -66 84 -124':'M-84 -128Q-50 -94 0 -92Q50 -94 84 -128'))
    if(front){
      feather(c,82,22,62,'#5a626c')
    }
  }else if(kit.wave){
    // White waves rolling up one side, and a feather on the heart.
    c.lineCap='round';c.lineJoin='round';c.strokeStyle='#fff'
    if(front){
      for(let i=0;i<6;i++){
        const y=96+i*31,l=1-i*.09
        c.lineWidth=15-i*1.6
        c.beginPath();c.moveTo(-186,y-26);c.bezierCurveTo(-150,y-44,-128,y+22,-96,y);c.bezierCurveTo(-70,y-16,-52,y+20,-24*l-8,y+4);c.stroke()
      }
      c.lineWidth=11
      for(const [x,y,w] of [[-8,150,34],[14,184,30],[-4,216,40],[34,238,24],[8,262,44]]){c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y+9);c.stroke()}
      feather(c,88,0,64,'#fff')
    }else{
      c.lineWidth=12
      for(let i=0;i<4;i++){const y=214+i*28;c.beginPath();c.moveTo(-190,y);c.bezierCurveTo(-120,y-30,-80,y+26,-10,y);c.bezierCurveTo(60,y-26,110,y+24,190,y-4);c.stroke()}
    }
  }else if(kit.college){
    // College lettering on a gentle arch, with a thin outline. Plain back.
    if(front){
      const word='FEATHER'
      c.font='bold 82px Georgia';c.lineJoin='round'
      const gaps=[...word].map(l=>c.measureText(l).width+3),total=gaps.reduce((a,b)=>a+b)
      c.save();c.scale(252/total,.94)
      let at=-total/2
      for(const [i,l] of [...word].entries()){
        const middle=at+gaps[i]/2,k=middle/(total/2)
        c.save();c.translate(middle,58+22*k*k);c.rotate(k*.12)
        c.strokeStyle='#7a1f33';c.lineWidth=11;c.strokeText(l,0,0)
        c.strokeStyle='#fff';c.lineWidth=5;c.strokeText(l,0,0)
        c.fillStyle='#7a1f33';c.fillText(l,0,0)
        c.restore()
        at+=gaps[i]
      }
      c.restore()
      c.fillStyle='#7a1f33';c.font='bold 24px Georgia';c.fillText('BADMINTON',0,112,130)
    }
  }else if(kit.fern){
    // Fern leaves climbing one side, with small gold beads. The back is plain.
    if(front){
      for(const [x,y,turn,size] of [[-62,262,.18,1.15],[-22,268,.95,.92],[-92,132,-.32,.72]]){
        c.save();c.translate(x,y);c.rotate(turn);c.scale(size,size)
        c.strokeStyle='#5f7a1f';c.lineWidth=5
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-8,-90,6,-190);c.stroke()
        for(let i=0;i<7;i++)for(const side of [-1,1]){
          const length=66-i*6.5,at=-14-i*25
          c.save();c.translate(-3,at);c.rotate(side*(1.02-i*.06))
          c.fillStyle=(i+(side>0))%2?'#a9c53a':'#7f9f2b'
          c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-15,-length*.55,0,-length);c.quadraticCurveTo(15,-length*.55,0,0);c.fill()
          c.restore()
        }
        c.restore()
      }
      c.fillStyle='#f3dc9a'
      for(const [x,y] of [[-128,-34],[-70,-24],[-38,-30],[-14,-46],[8,-40],[30,-52],[-8,44],[26,92],[-104,86],[44,196]]){c.beginPath();c.arc(x,y,5,0,7);c.fill()}
    }
  }else if(front){
    feather(c,86,-20,62,'#fff')
  }
  c.restore()
}
