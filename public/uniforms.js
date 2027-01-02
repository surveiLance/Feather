// School uniforms on the characters: who wears it, and what is printed on it.
import {kitAt} from './kits.js'
import {away as visitor,bare,uniform} from './modes.js'
import {schools} from './schools.js'
import {patterns} from './originals.js'
const made={}
// What belongs to the person and not to their own clothes.
const own=['at','name','skin','hair','width','bulk','size','blue','rect','clip','mask','ponytail','longHair','racket','back','look','drawn']
export function kitOf(id){
  const text=typeof id==='string'
  if(text?id[0]==='~':!(id>=uniform))return kitAt(id)
  if(made[id])return made[id]
  const n=(text?parseInt(id):id)-uniform,school=schools[Math.floor(n/visitor/2)],away=n%(visitor*2)>=visitor,person=kitAt(text?bare(id):n%visitor)
  const kit=Object.fromEntries(own.filter(k=>k in person).map(k=>[k,person[k]]))
  return made[id]={...kit,specs:person.specs||person.glasses,...(away?school.away:school.home),
    school:school.id,sando:!!school.sando,trim:school.chip,low:true,sock:['#c3ccd5','#ffffff','#dfe5ea'],
    back:(person.back||person.name.split(' · ')[0]).toUpperCase()}
}

// Blackletter, written with a flat pen: every stroke is a slanted ribbon.
const pen={
  L:[72,[[4,-64],[10,-90],[34,-86]],[[17,-86],[17,-12]],[[14,-12],[32,-2],[66,-18]]],
  a:[48,[[8,-46],[22,-56],[35,-46],[35,-10],[44,-2]],[[35,-34],[10,-22],[10,-10],[22,-1],[35,-12]]],
  S:[66,[[58,-74],[42,-90],[16,-76],[16,-58],[52,-38],[52,-16],[32,-1],[6,-18]],[[34,-88],[34,-4]]],
  l:[29,[[6,-88],[15,-78],[15,-12],[25,-2]]],
  e:[44,[[36,-30],[34,-46],[22,-56],[9,-44],[9,-12],[22,-1],[39,-14]],[[10,-22],[36,-32]]],
  ' ':[20]
}
function blackletter(c,text,color){
  const wide=[...text].reduce((n,l)=>n+pen[l][0],0)
  let x=-wide/2
  c.fillStyle=color
  for(const l of text){
    const [w,...strokes]=pen[l]
    strokes.forEach((points,s)=>{
      const nib=l==='S'&&s?2:7
      for(let i=1;i<points.length;i++){
        const [a,b]=points[i-1],[u,v]=points[i]
        c.beginPath()
        c.moveTo(x+a-nib,b+nib*.75);c.lineTo(x+a+nib,b-nib*.75);c.lineTo(x+u+nib,v-nib*.75);c.lineTo(x+u-nib,v+nib*.75)
        c.closePath();c.fill()
        c.beginPath()
        c.moveTo(x+a-nib,b+nib*.75-1);c.lineTo(x+a+nib,b-nib*.75-1);c.lineTo(x+a+nib,b-nib*.75+1.5);c.lineTo(x+a-nib,b+nib*.75+1.5);c.fill()
      }
    })
    x+=w
  }
}
const block='"Arial Narrow",Arial,sans-serif'
// Everything on the front or the back of a shirt. Units are millimetres from
// the middle of the chest, like `chestMark` in kits.js.
export function schoolMark(c,kit,x,y,s,angle,width,front){
  if(width<.11)return
  c.save()
  c.translate(x,y);c.rotate(angle);c.scale(.001*s*width,.001*s)
  c.textAlign='center';c.lineCap='round';c.lineJoin='round'
  const {school,ink}=kit
  // Tall, narrow or wide letters, whatever the font on this device.
  function print(text,y,font,tall,wide,color=ink,edge){
    c.save()
    c.font=font
    const w=c.measureText(text).width
    c.translate(0,y);c.scale(wide/w,tall)
    if(edge){c.strokeStyle=edge;c.lineWidth=9;c.strokeText(text,0,0)}
    c.fillStyle=color;c.fillText(text,0,0)
    c.restore()
  }
  if(kit.club){
    const {kind,a,b}=kit.club
    patterns[kind](c,a,b)
  }
  // Panels and piping run down both sides, front and back.
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    if(school==='adu'){
      c.fillStyle='#62bdec';c.fill(new Path2D('M126 40Q150 -10 200 -40V330L150 250Q140 130 126 40Z'))
      c.fillStyle=kit.ink==='#ffffff'?'#e9eef3':'#1c2740';c.fill(new Path2D('M146 210L200 130V460H150Q162 330 146 210Z'))
    }else if(school==='ust'){
      c.strokeStyle=kit.pipe||ink;c.lineWidth=6
      c.stroke(new Path2D('M176 -70Q112 60 130 190Q142 320 128 460'))
    }
    c.restore()
  }
  if(front){
    if(kit.club)print(kit.club.word,20,'900 60px "Arial Black",Arial,sans-serif',1,214,ink,kit.color==='#eceef1'?'#ffffff':kit.shade)
    else if(school==='admu')print('ATENEO',22,'500 60px Georgia,serif',1.12,218)
    else if(school==='dlsu'){c.save();c.translate(4,42);c.scale(.64,.86);blackletter(c,'La Salle',ink);c.restore()}
    else if(school==='up'){
      print('UNIBERSIDAD',4,'bold 60px '+block,1.2,212)
      print('NG PILIPINAS',74,'bold 60px '+block,1.2,196)
    }else if(school==='ust'){
      print('UST',48,'500 100px Georgia,serif',1.24,218)
      print('UNIVERSITY OF SANTO TOMAS',80,'500 20px Georgia,serif',1.1,218)
    }else if(school==='nu'){
      // A square U behind the word.
      c.lineJoin='miter';c.strokeStyle=ink;c.lineWidth=10
      const u=new Path2D('M-52 -62H-14V62H14V-62H52V70Q52 100 22 100H-22Q-52 100 -52 70Z')
      c.stroke(u);c.fillStyle=kit.color==='#eceef1'?'#1b2e62':'#f4f6f9';c.fill(u)
      c.lineJoin='round'
      print('NATIONAL',42,'bold 64px Rockwell,Georgia,serif',1.04,262,ink,kit.color==='#eceef1'?'#ffffff':'#101d44')
    }else print('ADAMSON',30,'900 60px "Arial Black",Arial,sans-serif',1.08,218)
  }else{
    // The league patch over the surname.
    c.fillStyle=kit.color==='#eceef1'?'#ffffff':'#f4f6f8';c.strokeStyle='#39424f';c.lineWidth=4
    c.beginPath();c.roundRect(-17,-92,34,40,5);c.fill();c.stroke()
    c.fillStyle=kit.trim;c.beginPath();c.arc(0,-72,9,0,7);c.fill()
    const serif=school==='admu'||school==='ust'
    print(kit.back,14,(serif?'bold 50px Georgia,serif':'bold 54px '+block),1.15,Math.min(268,50+kit.back.length*31))
  }
  // Fine white lines over one shoulder.
  if(school==='up'){
    c.strokeStyle=kit.color==='#eceef1'?'#3a3f49':'#e9ecf0';c.lineWidth=5
    const side=front?-1:1
    for(let i=0;i<7;i++){c.beginPath();c.moveTo(side*(186-i*7),-96-i*13);c.lineTo(side*(128-i*9),-74-i*13);c.stroke()}
  }
  // Collars.
  if(school!=='ust'){
    c.strokeStyle=school==='adu'?kit.cuff:kit.shade;c.lineWidth=school==='adu'?11:6
    c.stroke(new Path2D(front?'M-84 -124Q-58 -66 0 -62Q58 -66 84 -124':'M-84 -128Q-50 -94 0 -92Q50 -94 84 -128'))
  }
  c.restore()
}
