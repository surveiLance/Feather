// The emote wheel. Hold V, point at an emote and let go to do it. On a phone,
// press Emotes and drag onto one. A tap leaves it open until you pick.
import {player} from './player.js'
import {athlete} from './opponent.js'
import {kitReady} from './kits.js'
import {preferences} from './controls.js'
import {emotes,wheelSize,placeAt} from './emotes.js'

const calm=matchMedia('(prefers-reduced-motion:reduce)')
// How high the body is at `t`, for the ones that leave the floor.
function height(id,t){
  const [at,speed]=emotes[id].leap||[]
  return at===undefined||t<at?0:Math.max(0,speed*(t-at)-4.9*(t-at)**2)
}
// Your own player doing it. Without `t` you get the moment for the picture.
export function still(canvas,id,t){
  const c=canvas.getContext('2d'),{width:w,height:h}=canvas,body=athlete(0,0)
  body.lefty=preferences.lefty
  body.cheer={kind:id,t:t??emotes[id].still}
  body.jump=t===undefined?emotes[id].air||0:height(id,t)
  c.clearRect(0,0,w,h)
  const s=h/(emotes[id].tall||2.05)
  player(c,(x,y,z)=>[w/2+x*s,h*.93-y*s+z*s*.03],body,1,true,preferences.skins[0],false,preferences.rackets[0])
}

// ---- The wheel itself ----
// Sizes are out of 100 from the middle to the edge.
const inner=36,outer=97,gap=5
function slice(i){
  const at=i*2*Math.PI/wheelSize,half=Math.PI/wheelSize
  const p=(r,side)=>{
    // The gap stays equally wide all the way out.
    const a=at+side*(half-Math.asin(gap/2/r))
    return [Math.sin(a)*r,-Math.cos(a)*r].map(v=>v.toFixed(2)).join(' ')
  }
  return 'M'+p(inner,-1)+'L'+p(outer,-1)+'A'+outer+' '+outer+' 0 0 1 '+p(outer,1)+'L'+p(inner,1)+'A'+inner+' '+inner+' 0 0 0 '+p(inner,-1)+'Z'
}
export function wheelFace(box){
  const places=Array.from({length:wheelSize},(_,i)=>i)
  box.innerHTML='<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="99"/>'+places.map(i=>'<path d="'+slice(i)+'"/>').join('')+'</svg><p aria-live="polite"><b></b><small></small></p>'
  const slices=[...box.querySelectorAll('path')],[title,note]=box.querySelector('p').children
  const buttons=places.map(i=>{
    const b=document.createElement('button'),a=i*2*Math.PI/wheelSize
    b.style.left=50+Math.sin(a)*34+'%'
    b.style.top=50-Math.cos(a)*34+'%'
    b.innerHTML='<canvas width="150" height="150" aria-hidden="true"></canvas><span></span>'
    box.append(b)
    return b
  })
  let list=[],look='',moving=-1,since=0
  function draw(next){
    const key=preferences.skins[0]+'/'+preferences.rackets[0]
    kitReady.then(()=>{
      next.forEach((id,i)=>{
        if(id===list[i]&&key===look)return
        buttons[i].lastChild.textContent=emotes[id].name
        slices[i].classList.toggle('best',id==='laser')
        still(buttons[i].firstChild,id)
      })
      list=[...next];look=key
    })
  }
  // The one you point at comes alive.
  function play(ms){
    if(moving<0||!box.offsetParent||calm.matches)return
    since||=ms
    const t=(ms-since)/1000*.85,id=list[moving]
    if(id)still(buttons[moving].firstChild,id,t%(emotes[id].seconds+.2))
    requestAnimationFrame(play)
  }
  return {
    buttons,slices,
    update(next){draw(next)},
    say(text,more=''){
      if(title.textContent!==text)title.textContent=text
      if(note.textContent!==more)note.textContent=more
    },
    mark(at){
      slices.forEach((s,i)=>s.classList.toggle('on',i===at))
      buttons.forEach((b,i)=>b.classList.toggle('on',i===at))
      if(at===moving)return
      if(moving>=0&&list[moving])still(buttons[moving].firstChild,list[moving])
      moving=at;since=0
      if(at>=0)requestAnimationFrame(play)
    },
    block(i,text){
      slices[i].classList.toggle('off',!!text)
      buttons[i].classList.toggle('off',!!text)
      const name=text||(list[i]?emotes[list[i]].name:'')
      if(name&&buttons[i].lastChild.textContent!==name)buttons[i].lastChild.textContent=name
    }
  }
}

// ---- Between points ----
const tap=280,slack=12
// Direction keys and the shot under the same finger both point.
const ways={w:[0,-1],i:[0,-1],arrowup:[0,-1],s:[0,1],k:[0,1],arrowdown:[0,1],a:[-1,0],j:[-1,0],arrowleft:[-1,0],d:[1,0],l:[1,0],arrowright:[1,0]}

// `can` says whether emotes are allowed now, `left` how many points until the
// next last stand, and `rotated` whether an upright phone shows the court sideways.
export function emoteWheel({layer,button,can,joining,left,play,choosing,touch,rotated,hotkey}){
  const box=layer.firstElementChild,face=wheelFace(box)
  let how=null,at=-1,opened=0,center=[0,0],radius=1,start=null,moved=false,down=false,done=false,finger=null
  const held=new Set()
  const frame=()=>rotated()?[innerHeight,innerWidth]:[innerWidth,innerHeight]
  const where=e=>rotated()?[e.clientY,innerWidth-e.clientX]:[e.clientX,e.clientY]
  const wait=i=>preferences.emotes[i]==='laser'?left():0
  const points=n=>'in '+n+(n>1?' points':' point')
  function point(i){
    at=i
    face.mark(i)
    const id=preferences.emotes[i]
    if(i<0)face.say('Pick one',how==='stay'?touch()?'Tap an emote':'Click an emote':'Point, then let go')
    else face.say(emotes[id].name,wait(i)?'Ready '+points(wait(i)):how==='stay'?'':'Let go')
  }
  function open(kind,e){
    how=kind;opened=performance.now();moved=down=false;done=false
    held.clear()
    const [w,h]=frame(),phone=touch()
    radius=Math.min(phone?158:205,h*.42,w*.46)
    center=[w/2,h*(phone?.5:.47)]
    start=e?where(e):null
    // On a phone the wheel comes to the thumb.
    if(e&&e.pointerType!=='mouse')center=start.map((v,i)=>Math.max(radius+6,Math.min([w,h][i]-radius-6,v)))
    box.style.cssText='--d:'+radius*2+'px;left:'+center[0]+'px;top:'+center[1]+'px'
    face.update(preferences.emotes)
    preferences.emotes.forEach((id,i)=>face.block(i,wait(i)&&points(wait(i))))
    layer.hidden=false
    point(-1)
    choosing(true)
  }
  function close(){
    if(!how)return
    how=null;finger=null;done=true
    layer.hidden=true
    face.mark(-1);at=-1
    choosing(false)
  }
  function choose(i){
    // Not ready yet. The middle says when.
    if(wait(i)){point(i);if(how!=='stay')close();return}
    const id=preferences.emotes[i]
    close()
    play(id)
  }
  function aim(e){
    const [x,y]=where(e),dx=x-center[0],dy=y-center[1],d=Math.hypot(dx,dy)/radius
    const far=how==='key'?9:how==='stay'?1.04:1.3
    const next=d>inner/100&&d<far?placeAt(dx,dy):-1
    if(next!==at)point(next)
  }
  button.onpointerdown=e=>{
    if(e.button||!can())return
    e.preventDefault()
    if(joining()){play('laser');return}
    finger=e.pointerId
    button.setPointerCapture(finger)
    open('drag',e)
  }
  // Reached with Tab, there is no pointer to follow.
  button.onclick=e=>{
    if(e.detail||!can())return
    if(joining())play('laser')
    else if(how)close()
    else open('stay')
  }
  addEventListener('pointermove',e=>{
    if(!how||how==='drag'&&e.pointerId!==finger)return
    start||=where(e)
    if(!moved){
      const [x,y]=where(e)
      if(Math.hypot(x-start[0],y-start[1])<slack)return
      moved=true
    }
    if(how!=='stay'||e.pointerType==='mouse'||down)aim(e)
  })
  const lift=e=>{
    if(how!=='drag'||e.pointerId!==finger)return
    finger=null
    if(at>=0)choose(at)
    else if(!moved){how='stay';point(-1)}
    else close()
  }
  button.addEventListener('pointerup',lift)
  button.addEventListener('pointercancel',()=>{if(how==='drag')close()})
  layer.onpointerdown=e=>{
    if(how==='drag')return
    e.preventDefault()
    down=true
    how='stay'
    aim(e)
    if(at<0&&Math.hypot(...where(e).map((v,i)=>v-center[i]))>radius)close()
  }
  layer.onpointerup=()=>{if(down){down=false;if(at>=0)choose(at)}}
  layer.oncontextmenu=e=>e.preventDefault()
  addEventListener('blur',()=>{keyDown=false;close()})
  let keyDown=false
  return {
    get open(){return !!how},
    // Called with every picture: time can run out, or start while V is held.
    update(){
      const free=can()
      // A last stand takes over, and then joining in is a button of its own.
      if(how&&(!free||joining()))close()
      else if(keyDown&&!how&&!done&&free&&!joining())open('key')
    },
    // True when the key belongs to the wheel.
    key(e,key,way){
      if(key===hotkey()){
        e.preventDefault()
        if(e.repeat)return true
        if(how){if(at>=0)choose(at);else close();return true}
        keyDown=true;done=false
        if(can()){if(joining()){done=true;play('laser')}else open('key')}
        return true
      }
      if(!how)return false
      if(['shift','m','f'].includes(key))return false
      e.preventDefault()
      if(e.repeat)return true
      if(key==='escape')close()
      else if(/^[1-8]$/.test(key))choose(Number(key)-1)
      else if((key===' '||key==='enter')&&at>=0)choose(at)
      else if(ways[way]||ways[key]){
        held.add(ways[way]?way:key)
        const [x,y]=[...held].reduce(([x,y],k)=>[x+ways[k][0],y+ways[k][1]],[0,0])
        if(x||y)point(placeAt(x,y))
      }
      return true
    },
    up(key,way){
      held.delete(way);held.delete(key)
      if(key!==hotkey()||!keyDown)return
      keyDown=false
      if(how!=='key')return
      if(at>=0)choose(at)
      else if(performance.now()-opened<tap){how='stay';point(-1)}
      else close()
    }
  }
}
