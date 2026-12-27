// The lights, flames and confetti around the winners. Everything follows from
// the time alone, so a skipped or repeated picture never goes wrong.
import {glare,charred,topple,smoke} from './laststand.js'
import {finishes} from './finale.js'
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const chance=n=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v)}
const red='236,68,60',blue='96,124,255',pale='214,226,255',warm='255,176,120',pink='240,96,160',teal='70,200,220'
// What each finish does to the hall: how dark, and the colour of its lights.
const looks={
  laser:{dark:.66,lights:[red,red]},
  slam:{dark:.50,lights:[pale,blue,pale]},
  disco:{dark:.62,lights:[red,blue,pink,teal]},
  fire:{dark:.60,lights:[warm,red,warm]},
  roses:{dark:.52,lights:[pale,warm,pale]}
}
function glow(c,x,y,r,...stops){
  if(!(r>0))return
  const g=c.createRadialGradient(x,y,0,x,y,r)
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s))
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill()
}
const lit=(c,draw)=>{c.save();c.globalCompositeOperation='lighter';draw();c.restore()}

// `set` is one picture: {view, W, H, project, calm}.
export function ceremony({view,W,H,project,calm}){
  const {id,t,since,out,cut=-1,spot=[0,3]}=view,fx=id&&finishes[id].fx,look=looks[fx]||{dark:.42,lights:[pale,blue]}
  const clock=since,on=ease(since/.8),bright=out<0?1:1-.35*ease(out/.8)
  const metre=(x,z)=>Math.abs(project(x+.5,0,z)[0]-project(x-.5,0,z)[0])
  const hit=finishes[id]?.hit,after=hit===undefined?-1:t-hit
  const flash=after<0?0:Math.exp(-after*5)
  const fire=fx==='laser'?ease((t-.9)/.12)*(1-ease((t-2.6)/.35)):0
  const floor=(x,z,r,color,alpha)=>{
    const [u,v]=project(x,.01,z),s=metre(x,z)*r
    c0.save();c0.translate(u,v);c0.scale(1,.30)
    glow(c0,0,0,s,'rgba('+color+','+alpha+')','rgba('+color+','+alpha*.45+')','rgba('+color+',0)')
    c0.restore()
  }
  let c0
  // Beams from the roof. They search the hall, then settle on the winners.
  function beams(c){
    const n=6,found=id?ease(t/.7):ease((since-.3)/.8)
    lit(c,()=>{
      for(let i=0;i<n;i++){
        const color=look.lights[i%look.lights.length],edge=(i/(n-1)-.5)*2
        const roam=fx==='disco'?.55:.10,sway=calm?0:Math.sin(clock*(fx==='disco'?2.1:.7)+i*1.9)
        const [x,y]=project(edge*7.5,8.2,-5.5),aim=(cut<0?0:spot[0])+edge*3.4*(1-found)+edge*.55+sway*(roam*3+2*(1-found)),deep=cut<0?2.6:.6
        const [u,v]=project(aim,0,deep),s=metre(aim,deep)*.62
        const pulse=fx==='disco'&&!calm?.55+.45*Math.max(0,Math.sin(clock*8.5+i*2.1)):1
        const a=.15*on*bright*pulse,g=c.createLinearGradient(x,y,u,v)
        g.addColorStop(0,'rgba('+color+','+a*1.5+')');g.addColorStop(.8,'rgba('+color+','+a*.6+')');g.addColorStop(1,'rgba('+color+',0)')
        c.fillStyle=g
        c.beginPath();c.moveTo(x-s*.05,y);c.lineTo(x+s*.05,y);c.lineTo(u+s,v);c.lineTo(u-s,v);c.closePath();c.fill()
        c0=c;floor(aim,deep,1.1,color,.20*on*bright*pulse)
      }
    })
  }
  // Tall flames along both sides of the stage.
  function flames(c){
    const burst=calm?1:.78+.22*Math.sin(clock*6.5)
    lit(c,()=>{
      for(const side of [-1,1])for(let j=0;j<3;j++){
        const x=side*(1.95+j*.75),z=1.9-j*.7,[u,v]=project(x,0,z),s=metre(x,z)
        const tall=s*(1.5+.35*j)*burst*ease((t-.15*j)/.4)*(out<0?1:.55)
        if(tall<1)continue
        glow(c,u,v,s*1.2,'rgba(255,120,60,.40)','rgba(255,60,20,.14)','rgba(255,20,0,0)')
        for(let k=0;k<4;k++){
          const w=s*(.23-.045*k),h=tall*(1-.21*k)*(1+(calm?0:.10*Math.sin(clock*(13+k*3)+j*2+side))),lean=calm?0:s*.10*Math.sin(clock*(7+k)+j+side*2)
          c.fillStyle=['rgba(200,34,16,.55)','rgba(255,84,30,.55)','rgba(255,150,80,.50)','rgba(255,232,214,.60)'][k]
          c.beginPath();c.moveTo(u-w,v)
          c.bezierCurveTo(u-w*1.25,v-h*.42,u-w*.35+lean*.4,v-h*.55,u+lean,v-h)
          c.bezierCurveTo(u+w*.35+lean*.4,v-h*.55,u+w*1.25,v-h*.42,u+w,v);c.closePath();c.fill()
        }
        for(let k=0;k<7&&!calm;k++){
          const p=(clock*(.5+.4*chance(k+j*9))+chance(k*3+side))%1
          c.fillStyle='rgba(255,'+Math.round(110+90*chance(k))+',60,'+(1-p)*.9+')'
          c.beginPath();c.arc(u+s*(.5*chance(k*7+j)-.25)+s*.12*Math.sin(clock*4+k),v-tall*(.7+1.2*p),s*.016*(1.4-p),0,7);c.fill()
        }
      }
    })
  }
  // A lit dance floor under their feet.
  function tiles(c){
    const beat=Math.floor(clock*2.7)
    lit(c,()=>{
      for(let i=-3;i<3;i++)for(let j=0;j<5;j++){
        const pick=chance(i*31+j*17+(calm?0:beat*7)),x=i*.8,z=1.1+j*.72
        if(pick<.36)continue
        const pts=[[x+.03,z+.03],[x+.77,z+.03],[x+.77,z+.69],[x+.03,z+.69]].map(([a,b])=>project(a,.01,b))
        c.fillStyle='rgba('+look.lights[Math.floor(pick*97)%look.lights.length]+','+(.16+.30*pick)*on*ease(t/.6)*bright+')'
        c.beginPath();for(const p of pts)c.lineTo(...p);c.closePath();c.fill()
      }
    })
  }
  // The landing: a ring of dust running out over the floor.
  function dust(c){
    if(after<0||after>1.1)return
    const [x,y]=project(0,0,3),s=metre(0,3),k=1-Math.exp(-after*3.4)
    for(let i=0;i<16;i++){
      const a=i/16*Math.PI*2,far=s*(.4+1.7*k)*(.8+.4*chance(i))
      glow(c,x+Math.cos(a)*far,y+Math.sin(a)*far*.26-s*.12*k,s*(.16+.30*k)*(.6+.7*chance(i+40)),
        'rgba(214,226,240,'+.34*(1-after/1.1)+')','rgba(214,226,240,'+.16*(1-after/1.1)+')','rgba(214,226,240,0)')
    }
    lit(c,()=>{
      c.strokeStyle='rgba(214,226,255,'+.6*flash+')';c.lineWidth=s*.05*(1-k*.6)
      c.beginPath();c.ellipse(x,y,s*2.6*k,s*.7*k,0,0,7);c.stroke()
    })
  }
  // Small paper pieces, thrown up with the first cheer and falling for good.
  function confetti(c,front){
    const from=id?t-(hit??.5):-1
    if(from<0)return
    const n=calm?26:70,colors=['#ec443c','#6d87ff','#dfe5f2','#2f49c6','#f06a92']
    for(let i=0;i<n;i++){
      if((i%3===0)!==front)continue
      const r=chance(i+3),late=chance(i*5)*1.6,life=2.7+1.6*chance(i*9),age=from-late
      if(age<0)continue
      const p=(age/life)%1,x=(chance(i*13+Math.floor(age/life))-.5)*1.15*W+W/2+(calm?0:Math.sin(age*2+i)*W*.012),y=-H*.06+p*H*1.14
      const size=Math.max(W,H)*(front?.0085:.0055)*(.7+.6*r)
      c.save();c.translate(x,y);c.rotate(calm?r*6:age*(1.5+3*r)+i);c.scale(1,calm?.6:Math.cos(age*(4+4*r)+i))
      c.globalAlpha=front?.95:.75
      c.fillStyle=colors[i%colors.length];c.fillRect(-size,-size*.55,size*2,size*1.1)
      c.restore()
    }
  }
  // Roses thrown from the stands. They stay where they land.
  function roses(c){
    for(let i=0;i<13;i++){
      const start=.5+chance(i+70)*2.6,k=clamp((t-start)/.9)
      if(t<start)continue
      const side=i%2?1:-1,x=side*(.75+1.7*chance(i*3)),z=1.7+2.1*chance(i*7)
      const from=side*(3+2*chance(i)),px=from+(x-from)*k,py=.05+3.2*(1-k)*.45+2.2*k*(1-k),[u,v]=project(px,k<1?py:.04,z),s=metre(px,z)
      c.save();c.translate(u,v);c.rotate(k<1?i+k*7:i*1.7);c.scale(s*.01,s*.01)
      c.strokeStyle='#2f7a4a';c.lineWidth=1.8;c.lineCap='round'
      c.beginPath();c.moveTo(0,0);c.lineTo(17,3);c.moveTo(9,1.5);c.lineTo(12,-3);c.stroke()
      c.fillStyle='#8f1420';c.beginPath();c.arc(0,0,6.4,0,7);c.fill()
      c.fillStyle='#d92d3a';c.beginPath();c.arc(-1.6,-1,4.2,0,7);c.arc(1.8,1.4,3.4,0,7);c.fill()
      c.fillStyle='#ff7a80';c.beginPath();c.arc(-.4,-.8,1.7,0,7);c.fill()
      c.restore()
    }
  }
  return {
    // A blow to the ground, or the beam, shakes the whole picture.
    shake(c){
      if(calm)return
      const k=H*(.016*flash+.0055*fire),zoom=1+.02*flash+.018*fire
      if(k<.05)return
      c.translate(W/2,H/2);c.scale(zoom,zoom);c.translate(k*Math.sin(clock*83)-W/2,k*Math.cos(clock*71)-H/2)
    },
    // Over the hall, behind the winners.
    behind(c){
      c.fillStyle='rgba(5,7,18,'+look.dark*on*(cut<0?1:.45)+')';c.fillRect(-W*.1,-H*.1,W*1.2,H*1.2)
      if(fx==='disco')tiles(c)
      beams(c)
      if(fx==='fire')flames(c)
      if(fire>0)lit(c,()=>{
        const [x,y]=project(0,1,-9)
        glow(c,x,y,Math.max(W,H)*.6,'rgba(255,40,18,'+.45*fire+')','rgba(255,20,6,'+.16*fire+')','rgba(255,0,0,0)')
      })
      confetti(c,false)
      if(fx==='slam')dust(c)
      if(fx==='roses')roses(c)
      // A pool of light to stand in.
      lit(c,()=>{c0=c;floor(...spot,view.winners.length>1&&cut<0?1.9:1.35,pale,.26*on)})
    },
    // Someone from the losing side, `g` being what they are going through.
    loser(c,a,g,paint){
      const at=project(a.x,0,a.z),s=metre(a.x,a.z)
      if(g.burnt>=0){charred(c,a,paint,{at,s,age:g.burnt,clock,side:g.tumble,fall:g.tumble*topple(g.topple)});return}
      const [x,y]=project(a.x,.86+a.jump,a.z),behind=Math.sign(a.facing||0)
      const burn=ease((g.fire||0)/.3)
      if(burn>0)smoke(c,x-behind*s*.35,y-s*.1,s*.35,s*1.3,s*.16,clock,.9*burn,1)
      paint(c,a)
      // The seat of the shorts, well alight.
      if(burn>0)lit(c,()=>{
        const u=x-behind*s*.17
        glow(c,u,y,s*.6,'rgba(255,130,60,.55)','rgba(255,60,20,.18)','rgba(255,20,0,0)')
        for(let k=0;k<3;k++){
          const w=s*(.15-.04*k)*burn,h=s*(.52-.13*k)*burn*(1+(calm?0:.16*Math.sin(clock*(17+k*4)))),lean=-behind*s*.22
          c.fillStyle=['rgba(228,48,20,.75)','rgba(255,120,48,.75)','rgba(255,226,200,.75)'][k]
          c.beginPath();c.moveTo(u-w,y);c.quadraticCurveTo(u-w*1.3,y-h*.5,u+lean,y-h);c.quadraticCurveTo(u+w*1.3,y-h*.5,u+w,y);c.closePath();c.fill()
        }
      })
      // Enough is enough.
      if(g.flag>0){
        const up=ease(g.flag/.35),px=a.x+g.tumble*.75,[u,v]=project(px,0,a.z+.05),[p,q]=project(px+(calm?0:.10*Math.sin(clock*5)),1.25*up,a.z+.05)
        c.strokeStyle='#0a1422';c.lineCap='round';c.lineWidth=s*.060;c.beginPath();c.moveTo(u,v);c.lineTo(p,q);c.stroke()
        c.strokeStyle='#b98a5a';c.lineWidth=s*.034;c.beginPath();c.moveTo(u,v);c.lineTo(p,q);c.stroke()
        const w=s*.56*up,h=s*.36*up,wave=calm?0:s*.05*Math.sin(clock*9)
        c.beginPath();c.moveTo(p,q);c.quadraticCurveTo(p+w*.5,q-wave,p+w,q+wave);c.lineTo(p+w,q+h+wave);c.quadraticCurveTo(p+w*.5,q+h-wave,p,q+h);c.closePath()
        c.fillStyle='#eef2fa';c.fill();c.lineJoin='round';c.lineWidth=s*.02;c.strokeStyle='#0a1422';c.stroke()
      }
    },
    // `heads` is where the winners' eyes are: [[head, size, side], …].
    front(c,heads){
      if(fx==='laser')for(const [head,s,side] of heads){
        c.save()
        // Partners cross their beams, each one mirroring the other.
        if(side>0){c.translate(W,0);c.scale(-1,1)}
        glare(c,[side>0?W-head[0]:head[0],head[1]],s,t,W,H)
        c.restore()
      }
      if(flash>.02){c.fillStyle='rgba(236,242,255,'+.42*flash+')';c.fillRect(0,0,W,H)}
      if(fire>0)lit(c,()=>{c.fillStyle='rgba(255,26,8,'+.09*fire+')';c.fillRect(0,0,W,H)})
      confetti(c,true)
      // Dark edges, like a spotlight in a full hall.
      const g=c.createRadialGradient(W/2,H*.5,Math.min(W,H)*.42,W/2,H*.5,Math.max(W,H)*.72)
      g.addColorStop(0,'rgba(5,7,16,0)');g.addColorStop(1,'rgba(5,7,16,'+.62*on+')')
      c.fillStyle=g;c.fillRect(0,0,W,H)
    }
  }
}
