import {drawHead,headSize,chestMark,feather} from './kits.js'
import {kitOf,schoolMark} from './uniforms.js'
import {preferences} from './controls.js'
import {pose,mix,within} from './motion.js'
import {drawRacket} from './rackets.js'
import {hand,rightHanded} from './footwork.js'
import {visor,extras} from './flair.js'
// Posed in metres relative to the player's feet, then projected into court space.
export function player(c,project,a,time,far=false,skinIndex=preferences.skins[far?1:0],preview=false,racketIndex=preferences.rackets[far?1:0]){
  // A left-hander is drawn as the mirror image of a right-hander. The name on
  // the back, the badge and the face stay the right way round.
  const flip=hand(a)
  if(flip<0){
    const from=project
    project=(x,y,z)=>from(-x,y,z)
    a=rightHanded(a)
  }
  const kit=kitOf(skinIndex)
  const dir=far?-1:1
  const body=pose(a,time)
  const {hip,shift,hipYaw,roll,pivot,rotation,left,right,elbow,freeHand,freeElbow,hand:wrist,tip,racket:loose,lean,mood,act,show}=body
  // The whole body can turn on the spot: towards the camera, or in a spin.
  const around=body.spin+(far?0:Math.PI*body.turn)+(a.facing||0),cos=Math.cos(around),sin=Math.sin(around)
  const turned=([x,y,z=0])=>around?[x*cos-z*sin,y,x*sin+z*cos]:[x,y,z]
  const flat=([x,y,z=0])=>project(a.x+x*dir,y+a.jump,a.z+dir*z)
  const map=p=>flat(turned(p))
  const ground=p=>{const [x,,z]=turned(p);return project(a.x+x*dir,0,a.z+dir*z)}
  const s=Math.abs(flat([1,1])[0]-flat([0,1])[0])
  const shoulder=pivot[1]
  // Relaxed, front-facing locker-room stance for comparing the three kits.
  if(preview){
    for(const [i,start,joint,hand] of [[-1,left,freeElbow,freeHand],[1,right,elbow,wrist]]){
      start[1]-=.051
      joint.splice(0,3,i*.24,shoulder-.313,-.095)
      hand.splice(0,3,i*.225,shoulder-.608,-.158)
    }
  }
  const front=far!==(Math.cos(rotation+around)<0)
  const {skin:flesh,color:shirt,shade,trim}=kit
  const skin=flesh[1],light=flesh[2]
  c.save()
  c.lineCap='round'
  function oval(point,w,h,color,angle=0){
    c.fillStyle=color;c.beginPath();c.ellipse(...point,w*s,h*s,angle,0,7);c.fill()
  }
  // Each limb is drawn twice: a slightly larger dark shape, then its colours.
  // The dark rim keeps arms, legs and shirt readable where they overlap.
  let rim=false
  function solid(shape){rim=true;shape();rim=false;shape()}
  function bone(start,end,r,b,colors,sleeve=false,open=false){
    r*=kit.bulk||1;b*=kit.bulk||1
    if(rim){r+=.011;b+=.011;colors=['#0a1422','#0a1422']}
    const [x,y]=map(start),[u,v]=map(end)
    const len=Math.hypot(x-u,y-v)
    c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
    const g=c.createLinearGradient(0,-r*s,0,r*s)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    c.fillStyle=g
    c.beginPath()
    if(open){c.moveTo(0,r*s);c.lineTo(0,-r*s)}
    else c.arc(0,0,r*s,Math.PI/2,Math.PI*1.5)
    if(sleeve){
      c.lineTo(len,-b*s)
      c.quadraticCurveTo(len+.025*s,0,len,b*s)
    }else c.arc(len,0,b*s,-Math.PI/2,Math.PI/2)
    c.fill();c.restore()
  }
  function line(points,width,color){
    if(rim)return
    c.strokeStyle=color;c.lineWidth=width*s;c.beginPath()
    for(const p of points)c.lineTo(...map(p))
    c.stroke()
  }
  function panel(points,colors){
    const coords=points.map(map)
    const xs=coords.map(p=>p[0])
    const g=c.createLinearGradient(Math.min(...xs),0,Math.max(...xs),0)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    c.beginPath()
    for(const p of coords)c.lineTo(...p)
    c.closePath();c.fillStyle=g;c.fill()
  }
  const shorts=kit.pants||kit.shorts||['#08090e','#222530','#14161c','#080a0e']
  const fabric=[shade,shirt,kit.light,shirt,shade]
  const shoes=['#7192ae','#fff','#f4fbff']
  oval(project(a.x,0,a.z),.41,.088,'#051b3236')
  // Over like a plank, around the shoes.
  if(body.fall){
    const [x,y]=project(a.x,0,a.z)
    c.translate(x,y);c.rotate(body.fall*(a.tumble||flip));c.translate(-x,-y)
  }
  const feet=a.feet||[-1,1].map(i=>({i,x:a.x+i*.27*dir,z:a.z+i*.08*dir,lift:0}))
  // A planted ankle is a world-space constraint. Solve the knee from the
  // hip and shoe rather than rotating the foot with the pelvis.
  for(const f of [...feet].sort((a,b)=>a.z-b.z)){
    const {i}=f,step=body.feet?.[i<0?0:1]
    const yaw=(f.yaw??i*.32)*(1-(step?show:0))+(step?i*.34*show:0)
    const [wantX,lift,wantZ]=mix([dir*(f.x-a.x),f.lift,dir*(f.z-a.z)],step||[0,0,0],step?show:0)
    // Kneeling: shins flat on the floor behind the knees.
    const kneel=mood.kneel
    const thigh=[shift+i*.096*Math.cos(hipYaw),hip,i*.096*Math.sin(hipYaw)]
    const [x,,z]=within(thigh,[wantX,.096+lift,wantZ])
    const ankle=mix([x,.096+lift,z],[shift+i*.15,.075,.30],kneel)
    const knee=mix(thigh,ankle,.505)
    const delta=ankle.map((v,j)=>v-thigh[j])
    const extension=Math.max(.001,Math.hypot(...delta))
    const pole=[Math.sin(yaw),0,-Math.cos(yaw)]
    const projection=pole.reduce((sum,v,j)=>sum+v*delta[j],0)/extension**2
    const axis=pole.map((v,j)=>v-projection*delta[j])
    const bend=Math.sqrt(Math.max(.0006,.414**2-extension**2/4))/Math.max(.01,Math.hypot(...axis))
    for(let j=0;j<3;j++)knee[j]+=bend*axis[j]
    solid(()=>{
    const shadow=rim?0:Math.max(.24,1-(lift+a.jump)*3.5)
    oval(ground([x,0,z]),.128,.045,'rgba(0,32,53,'+(.34*shadow)+')',yaw*.35*flip)
    bone(knee,ankle,.054,.037,flesh)
    bone(knee,mix(knee,ankle,.34),.056,.066,flesh)
    bone(mix(knee,ankle,kit.sock?.68:kit.low?.86:.48),ankle,.055,.043,kit.sock||shoes)
    const sock=mix(knee,ankle,.53)
    if(kit.pants)bone(knee,mix(knee,ankle,.93),.098,.108,shorts,true)
    if(!kit.low&&!kit.sock)line([[sock[0]-.044,sock[1],sock[2]],[sock[0]+.044,sock[1],sock[2]]],.011,trim)
    bone(thigh,knee,.094,.063,flesh)
    const hem=mix(thigh,knee,kit.pants?1:kit.swell?.40:kit.glasses?.52:.65)
    bone(thigh,hem,.112,.103,shorts,!kit.pants)
    // A lime feather near the hem of one leg.
    if(kit.polo&&front&&i*flip<0&&!rim){
      const [x,y]=map([mix(thigh,hem,.74)[0]+i*.02,mix(thigh,hem,.74)[1],hem[2]])
      c.save();c.translate(x,y);c.scale(.001*s,.001*s);c.rotate(-.12)
      feather(c,0,0,64,'#c9f23a')
      c.restore()
    }
    // A light checked block above each hem.
    if(kit.checks&&!rim){
      const [x,y]=map(hem),[u,v]=map(mix(thigh,hem,.55)),len=Math.hypot(u-x,v-y)
      c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
      c.fillStyle='#b9cbe3';c.fillRect(0,-.085*s,len,.17*s)
      c.fillStyle='#1b2740'
      for(let k=0;k<3;k++)for(let n=0;n<4;n++)c.fillRect(len*(.08+k*.3),s*(-.078+n*.041),len*.2,.028*s)
      c.restore()
    }
    // Broken white shapes all over.
    if(kit.print&&!rim){
      const [x,y]=map(thigh),[u,v]=map(hem),len=Math.hypot(u-x,v-y)
      c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));c.scale(len,.001*s)
      c.fillStyle='#e4e9ef';c.fill(new Path2D('M.06 -84L.30 -92 .20 -30 .04 -44ZM.36 -20L.62 -78 .70 -48 .46 10ZM.74 -92H.98V-52L.80 -40ZM.10 14L.30 -6 .40 40 .18 66ZM.52 34L.86 -10 .94 22 .64 88ZM.30 74L.44 60 .50 92H.32Z'))
      c.fillStyle='#8f9bab';c.fill(new Path2D('M.66 -30L.90 -30 .80 0ZM.02 60L.14 80 .04 92ZM.40 -88L.54 -92 .46 -56Z'))
      c.restore()
    }
    if(!kit.pants)line([[thigh[0]+i*.094,hip-.02,thigh[2]],[hem[0]+i*.088,hem[1]+.02,hem[2]]],.009,kit.glasses?"#e5ebed":kit.seam||"#2c323b")
    const heel=mix([x,.068+lift,z+.026],[ankle[0],.085,.31],kneel)
    const toe=mix([x+.182*Math.sin(yaw),.041+lift-.20*lift,z-.182*Math.cos(yaw)],[ankle[0]+i*.03,.05,.45],kneel)
    // From the front the thighs hide the shoes of someone kneeling.
    if(front&&kneel>.6)return
    if(front||kneel>.5){
      bone(heel,toe,.06,.054,shoes)
      if(kneel<.5){
        line([[x,.018+lift,z+.04],[toe[0],toe[1]-.03,toe[2]]],.022,'#c1c8cd')
        // Laces across the tongue, with a coloured heel behind them.
        line([heel,mix(heel,toe,.2)],.05,trim)
        for(const k of [.38,.54,.7]){
          const [lx,ly,lz]=mix(heel,toe,k)
          line([[lx-.026,ly+.012,lz],[lx+.026,ly+.012,lz]],.009,'#8fa3b3')
        }
      }
      return
    }
    // From behind: the toe points away, so the heel cup is what you see.
    const back=(dx,y)=>[x+dx,y+lift,z+.03]
    bone([toe[0],toe[1]+.004,toe[2]],mix(toe,heel,.6),.046,.054,shoes)
    line([[toe[0],toe[1]-.034,toe[2]],back(0,.02)],.02,'#33475a')
    bone(back(0,.098),back(0,.044),.046,.055,['#a9bccb','#fff','#fff','#b7c8d5'])
    // Rubber sole, coloured heel tab and the dark opening for the sock.
    line([back(-.04,.012),back(.04,.012)],.026,'#33475a')
    line([back(-.042,.032),back(.042,.032)],.014,'#dfe7ed')
    line([back(0,.108),back(0,.068)],.03,trim)
    line([back(-.026,.128),back(.026,.128)],.012,'#7d93a5')
    })
  }
  solid(()=>bone([shift-.075,hip,0],[shift+.075,hip,0],kit.pants?.086:.104,kit.pants?.086:.104,shorts))
  // Two stripes down each sleeve, or colour bands on one.
  const leftSleeve=flip<0?right:left
  function sleeveMarks(start,hem,root){
    const [x,y]=map(start),[u,v]=map(hem),len=Math.hypot(u-x,v-y)
    if(len<.02*s||!kit.stripes&&!kit.bars&&!(kit.swell&&root===leftSleeve))return
    c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
    if(kit.stripes||kit.bars){
      c.strokeStyle=kit.bars||'#f4f6f8';c.lineWidth=.010*s
      // The outside of the arm, whichever way it points on screen.
      const out=(root===leftSleeve)===front?-1:1
      for(const k of [.020,.045]){c.beginPath();c.moveTo(0,-out*k*s);c.lineTo(len+.008*s,-out*k*s);c.stroke()}
    }else ['#f1f3f4','#e8a83c','#d8433a','#3c62b8'].forEach((color,i)=>{
      c.fillStyle=color;c.fillRect(len*(.44+.125*i),-.064*s,len*.13,.128*s)
    })
    c.restore()
  }
  // Sleeves sit into the shirt, below the collar line.
  const socket=root=>[root[0],root[1]-(preview?0:.026),root[2]]
  // A palm with a thumb and the lines between the fingers.
  function palm(joint,hand,root){
    const [x,y]=map(hand),[u,v]=map(joint),inner=(root===leftSleeve)===front?1:-1,grow=rim?.011:0
    c.save();c.translate(x,y);c.rotate(Math.atan2(y-v,x-u));c.scale(s,s)
    c.fillStyle=rim?'#0a1422':skin
    c.beginPath();c.ellipse(.004,inner*.034,.030+grow,.015+grow,inner*.5,0,7);c.fill()
    c.beginPath();c.ellipse(.010,0,.049+grow,.039+grow,0,0,7);c.fill()
    if(!rim){
      c.strokeStyle=flesh[0];c.lineWidth=.005;c.globalAlpha=.7;c.beginPath()
      for(const k of [-.018,0,.018]){c.moveTo(.030,k);c.lineTo(.054-Math.abs(k)*.4,k)}
      c.stroke()
    }
    c.restore()
  }
  function forearm(joint,hand,root,open){
    bone(open&&rim?mix(joint,hand,.24):joint,hand,open&&rim?.041:.044,.031,flesh,false,open&&rim)
    bone(joint,mix(joint,hand,.31),.043,.046,flesh,false,open&&rim)
    palm(joint,hand,root)
    if(!rim&&hand===wrist&&!loose&&(!preview||racketIndex>=0))racket()
  }
  function arm(root,joint,hand,behind){
    // A hand held out towards the camera passes in front of its own sleeve.
    const near=!preview&&dir*(turned(hand)[2]-turned(joint)[2])>.02
    solid(()=>{
    const start=socket(root)
    // In front of the shirt the dark edge starts below the shoulder, so the
    // sleeve grows out of the shirt instead of hanging on it like a tube.
    const open=rim&&!behind&&!kit.sando
    const from=open?mix(start,joint,.24):start
    bone(from,joint,.055,.043,flesh,false,open)
    const sleeve=kit.glasses&&root!==leftSleeve?['#730819','#ec242f','#ff4b40','#991428']:fabric
    if(!near)forearm(joint,hand,root)
    if(!kit.sando)bone(from,mix(start,joint,.6),.067,.068,sleeve,true,open)
    if(kit.cuff){
      c.lineCap='butt'
      line([mix(start,joint,.53),mix(start,joint,.62)],.135*(kit.bulk||1),kit.cuff)
      c.lineCap='round'
    }
    if(!rim)sleeveMarks(start,mix(start,joint,.6),root)
    })
    if(near)solid(()=>forearm(joint,hand,root,true))
  }
  // Cartoon tears spraying out from both sides of the face.
  function tears(head){
    for(const side of [-1,1])for(let n=0;n<3;n++){
      const t=(a.cheer.t*1.7+n/3+(side>0?.16:0))%1
      const x=head[0]+side*s*(.13+.27*t),y=head[1]+s*(.02-.34*t+.72*t*t)
      c.save();c.translate(x,y);c.rotate(side*(-.9+1.5*t))
      c.globalAlpha=Math.min(1,(1-t)*3)
      c.fillStyle='#8fe3ff';c.strokeStyle='#0a3a5c';c.lineWidth=.008*s
      c.beginPath();c.moveTo(0,-.05*s);c.quadraticCurveTo(.034*s,.004*s,0,.028*s);c.quadraticCurveTo(-.034*s,.004*s,0,-.05*s)
      c.stroke();c.fill();c.restore()
    }
  }
  function racket(){
    const slice=a.stroke===2?(a.approach?.weight||a.swing/(a.duration||.34)):0
    // In the locker the racket rests upright beside the arm.
    const end=preview?map([wrist[0]+.03,wrist[1]+.462,wrist[2]]):map(tip)
    drawRacket(c,map(wrist),end,s,racketIndex,{slice})
    // Fingers closed around the grip.
    const [x,y]=map(wrist)
    c.save();c.translate(x,y);c.rotate(Math.atan2(end[1]-y,end[0]-x));c.scale(s,s)
    c.fillStyle=light;c.beginPath();c.ellipse(0,0,.040,.037,0,0,7);c.fill()
    c.strokeStyle=flesh[0];c.lineWidth=.005;c.globalAlpha=.7;c.beginPath()
    for(const k of [-.017,.002,.021]){c.moveTo(k,-.027);c.quadraticCurveTo(k+.007,0,k,.027)}
    c.stroke();c.restore()
  }
  // Out of the hand: on its way to the floor, or lying there.
  const spare=()=>drawRacket(c,map(loose.hand),map(loose.tip),s,racketIndex)
  if(loose&&!loose.front)spare()
  // Fists at the eyes go over the face when it looks at the camera.
  const covering=front&&!preview&&mood.aegyo+mood.cry+mood.cover>.35
  const armBehind=(start,hand)=>preview||dir*(turned(start)[2]*.62+turned(hand)[2]*.38-turned(pivot)[2])<-.025
  const hideLeft=armBehind(left,freeHand),hideRight=armBehind(right,wrist)
  if(hideLeft)arm(left,freeElbow,freeHand,true)
  if(hideRight)arm(right,elbow,wrist,true)
  const neck=[lean*1.04,shoulder+.10,pivot[2]-.02]
  // The head sits just above the collar from every camera. It reaches a little
  // forward, which a high camera would otherwise show as a longer or shorter neck.
  const nod=[neck[0]+.035*mood.look-.03*mood.rock*mood.aegyo+mood.slide,shoulder+.205+.17*((kit.size||1)-1)-.035*mood.slump+.012*mood.roar-.055*mood.cry-.02*mood.shrug-mood.duck]
  const head=map([...nod,pivot[2]-.082-.05*mood.slump-.06*mood.cry-mood.peck-.5*mood.duck])
  head[1]-=map([...nod,pivot[2]-.082])[1]-map([...nod,pivot[2]])[1]
  solid(()=>bone(pivot,neck,.080,.070,flesh))
  // The chin throws a shadow on the neck.
  if(front)oval([head[0],head[1]+s*(headSize(kit,front)*.5+.012)],.082,.040,flesh[0]+'aa')
  // The outline of the shoulders goes behind the shirt.
  if(!kit.sando)for(const [root,hidden] of [[left,hideLeft],[right,hideRight]])if(!hidden)oval(map(socket(root)),.078*(kit.bulk||1),.078*(kit.bulk||1),'#0a1422')

  // Each cross-section is an ellipse with its own twist, width and depth.
  // Project its silhouette to round the chest as the hips and shoulders turn.
  const rings=[
    [-.12,.176,.146],[.12,.168,.140],[.36,.163,.134],[.62,.183,.148],
    [.82,.203,.152],[.95,.207,.138],[1.03,.182,.112],[1.085,.092,.082]
  ].map(([t,w,d])=>{
    const yaw=hipYaw+(rotation-hipYaw)*Math.max(0,Math.min(1,t))+around
    const middle=[shift+(lean-shift)*t,hip+.002+(shoulder-hip)*t,pivot[2]*t*Math.abs(t)]
    const [cx,cy,cz]=turned(middle),u=Math.cos(yaw),v=Math.sin(yaw)
    const radius=Math.hypot(w*u,d*v)
    const z=(w*w-d*d)*v*u/radius
    const edge=i=>flat([cx+i*radius*kit.width,cy+i*roll*cos*t*.31,cz+i*z])
    return {center:middle,l:edge(-1),r:edge(1)}
  })
  const belt=rings[0],chest=rings[4],collar=rings[7]
  function curve(points){
    for(let i=1;i<points.length-1;i++){
      c.quadraticCurveTo(...points[i],...mix(points[i],points[i+1],.5))
    }
    c.lineTo(...points.at(-1))
  }
  c.save()
  const fabricLight=c.createLinearGradient(...chest.l,...chest.r)
  ;fabric.forEach((col,i)=>fabricLight.addColorStop(i/4,col))
  c.beginPath()
  c.moveTo(...belt.l)
  curve(rings.map(row=>row.l))
  const neckline=map(collar.center)
  c.quadraticCurveTo(neckline[0],neckline[1]+s*(front?.106:.053),...collar.r)
  curve(rings.map(row=>row.r).reverse())
  const bottom=map(belt.center)
  c.quadraticCurveTo(bottom[0],bottom[1]+s*.046,...belt.l)
  c.strokeStyle='#0a1422';c.lineWidth=.022*s;c.lineJoin='round';c.stroke()
  c.fillStyle=fabricLight;c.fill();c.clip()
  const fold=c.createLinearGradient(...bottom,...neckline)
  fold.addColorStop(0,'#04071155');fold.addColorStop(.29,'#04071108');fold.addColorStop(1,'#d3e9ff21')
  c.fillStyle=fold;c.fill()
  const crease=dir*Math.sin(rotation-hipYaw)
  for(let i=0;i<3;i++){
    const height=hip+.055+i*.066
    const side=i===1?1:-1
    const edge=shift+side*.166
    c.beginPath();c.moveTo(...map([edge,height,0]))
    c.quadraticCurveTo(...map([shift+side*.11,height+.016,0]),...map([lean*.4,height+side*crease*.11,0]))
    c.strokeStyle='#00091929';c.lineWidth=.008*s;c.stroke()
  }
  const badge=map(mix(pivot,rings[2].center,.33))
  // A collar band, one shade darker than the shirt.
  if(!kit.polo&&!kit.sando){
    c.beginPath();c.moveTo(...collar.l);c.quadraticCurveTo(neckline[0],neckline[1]+s*(front?.106:.053),...collar.r)
    c.strokeStyle=shade;c.lineWidth=.034*s;c.stroke()
  }
  const mark=kit.school?schoolMark:chestMark
  mark(c,kit,...badge,s,flip*dir*cos*(Math.atan2(lean-shift,shoulder-hip)-roll*.42),Math.abs(Math.cos(rotation+around)),front)
  c.restore()
  const frontArms=()=>{
    if(!hideLeft)arm(left,freeElbow,freeHand)
    if(!hideRight)arm(right,elbow,wrist)
  }
  if(loose?.front&&front)spare()
  if(!covering)frontArms()
  // Keep the gaze steadier than the pumping shoulders through a recovery.
  const gaze=flip*dir*cos*((lean-shift)*.46-roll*.16-.018*a.vx-.17*mood.rock*mood.aegyo+.10*mood.shrug+.05*mood.sob+mood.nod)
  // Drawn faces show how it is going: gritted teeth in a hit, joy and tears after.
  const feeling=mood.cry+mood.slump>.4?'sad':act&&show>.4||mood.roar+mood.aegyo>.4?'joy':
    a.swing>.04&&(a.power||a.jump>.1||a.stroke===2)?'effort':(time*.27+a.x*.3+20.5)%1<.035?'blink':'calm'
  drawHead(c,kit,head,s,front,gaze,flip*Math.sin(rotation+around)*.78,flip*mood.look,feeling)
  if(act?.visor)visor(c,head,s,front,gaze,act.visor*show,act.eyes)
  if(covering)frontArms()
  if(mood.cry>.6)tears(head)
  if(act&&show>.3)extras(c,act,a.cheer.t,head,map(wrist),s,show)
  c.restore()
  return {head,front,s,act}
}
