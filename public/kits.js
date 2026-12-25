// Packed game textures contain only the three masked head sprites.
const team=new Image()
team.src='/faces.png'
export const kitReady=team.decode().catch(()=>{})
export const kits=[
  {name:'Crimson · Glasses',color:'#191c36',shade:'#091125',light:'#393955',trim:'#e9edf0',
   skin:['#935735','#d49b72','#ffcf9b','#d29874'],hair:'#0b0e0d',width:.95,glasses:true,
   rect:[439,945,95,112],
   clip:'M440 998 Q434 950 473 946 C500 941 533 952 533 985 L527 1000 Q528 1016 518 1019 L502 1045 Q483 1064 465 1050 L452 1032 L446 1017 L441 1011 Z'},
  {name:'AFC · 56',afc:true,color:'#2b2e36',shade:'#101218',light:'#505462',trim:'#151e2a',
   skin:['#81482e','#c48a5f','#edb686','#b47953'],hair:'#10121e',width:.98,blue:true,
   rect:[780,681,87,121],
   clip:'M784 742 Q773 713 789 697 Q793 687 816 684 Q847 675 861 700 Q871 715 862 742 Q866 757 856 764 Q849 792 830 799 Q815 803 801 790 L792 770 Q781 768 784 742'},
  {name:'Black · Eagle',color:'#30313c',shade:'#121319',light:'#565a6b',trim:'#6155ae',
   skin:['#9c5e3b','#dc9c6e','#ffce9c','#ca835b'],hair:'#170f0d',width:1.04,
   rect:[1030,649,101,120],
   clip:'M1041 724 Q1021 688 1046 667 Q1052 655 1076 652 Q1092 646 1108 659 Q1139 669 1124 709 Q1125 731 1116 735 Q1102 760 1086 764 Q1066 769 1053 747 L1045 735 Q1038 734 1041 724'}
]
for(const kit of kits)kit.mask=new Path2D(kit.clip)

export function drawHead(c,kit,center,s,front,angle,yaw,look=0){
  c.save()
  c.translate(...center)
  c.rotate(angle)
  const [x,y,w,h]=kit.rect
  const height=s*(front?.352:.338)
  const width=height*w/h
  if(front&&team.naturalWidth){
    c.scale(width/w*(1-.14*Math.abs(yaw)),height/h)
    c.translate(-x-w/2,-y-h/2)
    c.clip(kit.mask)
    c.drawImage(team,kits.indexOf(kit)*128,0,w,h,x,y,w,h)
  }else{
    c.scale(width,height)
    const ear=(i)=>{
      c.fillStyle=kit.skin[1]
      c.beginPath();c.ellipse(i*.406,.072,.073,.106,0,0,7);c.fill()
    }
    ear(1);ear(-1)
    c.fillStyle=kit.skin[3]
    c.beginPath();c.ellipse(0,.05,.406,.414,0,0,7);c.fill()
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
    c.beginPath()
    c.moveTo(-.4,.1)
    c.bezierCurveTo(-.66,-.39,-.22,-.51,.04,-.49)
    c.bezierCurveTo(.27,-.52,.65,-.34,.412,.125)
    c.quadraticCurveTo(.37,.23,.27,.32)
    c.quadraticCurveTo(.02,.376,-.25,.316)
    c.closePath();c.fill()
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
    if(kit.glasses){
      c.strokeStyle='#23202a';c.lineWidth=.035
      for(const i of [-1,1]){
        c.beginPath();c.moveTo(i*.49,.065);c.lineTo(i*.365,.028);c.stroke()
      }
    }
  }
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
  if(kit.glasses){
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
    if(front){
      c.lineWidth=4;c.strokeStyle='#ffba44'
      c.beginPath();c.arc(84,-1,34,.6,5);c.stroke()
      c.fillStyle='#df2449';c.fill(new Path2D('M66 8L94 -29L114 -14L81 15Z'))
    }
  }else if(kit.afc&&front){
    print('56',-89,-10,53,74)
    print('AFC',0,102,106,245)
    print('✦',100,-12,55,60)
  }else if(kit.afc){
    print('CAMACHO',0,-10,47,252,'#101a34')
    print('56',0,178,202,269,'#0a1733')
    print('ATENEO FUTSAL CLUB',0,237,25,235,'#17233a')
    c.fillStyle='#152347'
    for(const side of [-1,1])c.fillRect(side*157-10,130,19,300)
  }else if(front){
    c.fillStyle='#fff'
    c.font='bold 21px Georgia'
    c.fillText('ATENEO',-93,-12,94)
    c.translate(90,-21)
    c.fill(new Path2D('M0 3Q-14 -18 -32 -18L-26 -9 -31 -10 -15 1 -20 1 -4 7 -10 17 2 12 13 19 9 7 26 -5 19 -3 30 -14Q12 -12 0 3'))
  }
  c.restore()
}
