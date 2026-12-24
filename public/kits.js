// The supplied team photograph is a local texture atlas. The outline for each
// face is expressed in source pixels. Accessories stay attached to the head.
const team=new Image()
const local=!document.documentElement.hasAttribute('data-static')&&['localhost','127.0.0.1'].includes(location.hostname)
if(local)team.src='/team.png'
export const kitReady=local?team.decode().catch(()=>{}):Promise.resolve()
export const kits=[
  {name:'Black · Glasses',color:'#343a43',shade:'#0a0d13',light:'#515760',trim:'#e9edf0',
   skin:['#935735','#d49b72','#ffcf9b','#d29874'],hair:'#0b0e0d',width:.95,glasses:true,
   rect:[439,945,95,112],
   clip:'M440 998 Q434 950 473 946 C500 941 533 952 533 985 L527 1000 Q528 1016 518 1019 L502 1045 Q483 1064 465 1050 L452 1032 L446 1017 L441 1011 Z'},
  {name:'Ateneo Blue',color:'#1048b6',shade:'#092367',light:'#2767d7',trim:'#151e2a',
   skin:['#81482e','#c48a5f','#edb686','#b47953'],hair:'#10121e',width:.98,blue:true,
   rect:[780,681,87,121],
   clip:'M784 742 Q773 713 789 697 Q793 687 816 684 Q847 675 861 700 Q871 715 862 742 Q866 757 856 764 Q849 792 830 799 Q815 803 801 790 L792 770 Q781 768 784 742'},
  {name:'Black · Violet',color:'#24252d',shade:'#07080c',light:'#393b46',trim:'#6155ae',
   skin:['#9c5e3b','#dc9c6e','#ffce9c','#ca835b'],hair:'#170f0d',width:1.04,
   rect:[1030,649,101,120],
   clip:'M1041 724 Q1021 688 1046 667 Q1052 655 1076 652 Q1092 646 1108 659 Q1139 669 1124 709 Q1125 731 1116 735 Q1102 760 1086 764 Q1066 769 1053 747 L1045 735 Q1038 734 1041 724'}
]
for(const kit of kits)kit.mask=new Path2D(kit.clip)

export function drawHead(c,kit,center,s,front,angle,yaw){
  c.save()
  c.translate(...center)
  c.rotate(angle)
  const [x,y,w,h]=kit.rect
  const height=s*.271
  const width=height*w/h
  if(front&&team.naturalWidth){
    c.scale(width/w*(1-.14*Math.abs(yaw)),height/h)
    c.translate(-x-w/2,-y-h/2)
    c.clip(kit.mask)
    c.drawImage(team,x,y,w,h,x,y,w,h)
  }else{
    c.scale(width,height)
    const ear=(i)=>{
      c.fillStyle=kit.skin[1]
      c.beginPath();c.ellipse(i*.406,.072,.073,.106,0,0,7);c.fill()
    }
    ear(1);ear(-1)
    c.fillStyle=kit.skin[3]
    c.beginPath();c.ellipse(0,.05,.406,.414,0,0,7);c.fill()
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
  if(!front||width<.16)return
  c.save()
  c.translate(x,y);c.rotate(angle);c.scale(s*width,s)
  c.textAlign='center';c.fillStyle='#fff'
  c.font=kit.blue?'bold 62px Georgia':'bold 21px Georgia'
  c.scale(.001,.001)
  if(kit.blue)c.fillText('ATENEO',0,0,327)
  else{
    c.fillText('ATENEO',-93,-12,94)
    c.translate(90,-21)
    c.fill(new Path2D('M0 3Q-14 -18 -32 -18L-26 -9 -31 -10 -15 1 -20 1 -4 7 -10 17 2 12 13 19 9 7 26 -5 19 -3 30 -14Q12 -12 0 3'))
  }
  c.restore()
}
