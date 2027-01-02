// The controls, drawn small, lighting up as somebody uses them. A keyboard on a
// computer, and the stick and round buttons on a phone.
import {keyLabel,preferences} from './controls.js'
import {touchEnabled} from './touch.js'
const node=(tag,className,...inside)=>{
  const el=document.createElement(tag)
  el.className=className
  el.append(...inside)
  return el
}
const shots={i:'Clear',j:'Drop',k:'Drive',l:'Smash'}
function cap(key,what='',wide=false){
  const el=node('span','cap'+(wide?' wide':''),node('b','',keyLabel(key)),...(what?[node('small','',what)]:[]))
  el.dataset.key=key
  return el
}
const group=(name,className,...keys)=>node('div','keyGroup '+className,node('div','keys',...keys),node('small','keyName',name))
function keyboard(short){
  return preferences.beginner?[group('Aim','pair',cap('a','Left'),cap('d','Right')),group('Every shot','one',cap(' ','Hit',true))]:[
    group('Run, and aim a shot','cross',...['w','a','s','d'].map(k=>cap(k))),
    ...short?[]:[group('Jump','one',cap(' ','',true))],
    group('Shots','cross shots',...['i','j','k','l'].map(k=>cap(k,shots[k])))
  ]
}
function thumbs(){
  const round=(key,name,className='')=>{const el=node('span','padKey '+className,name);el.dataset.key=key;return el}
  return preferences.beginner?[node('div','padAims',round('a','Left'),round('d','Right')),round(' ','Hit','padBig')]:
    [node('div','padStick',node('i','')),node('div','padShots',...Object.entries(shots).map(([k,name])=>round(k,name,name)))]
}
const axis=(keys,more,less)=>(keys.has(more)?1:0)-(keys.has(less)?1:0)
export class Keypad{
  // `short` leaves out the keys that a tutorial step never uses.
  constructor(el,short=false){Object.assign(this,{el,short})}
  // Draws the keys again when the controls changed.
  show(){
    const touch=touchEnabled(),look=JSON.stringify([touch,preferences.beginner,preferences.bindings])
    if(look===this.look)return
    this.look=look
    this.el.classList.toggle('thumbs',touch)
    this.el.replaceChildren(...touch?thumbs():keyboard(this.short))
    this.keys=[...this.el.querySelectorAll('[data-key]')]
    this.stick=this.el.querySelector('.padStick i')
    this.light(new Set())
  }
  light(keys){
    for(const el of this.keys)el.classList.toggle('down',keys.has(el.dataset.key))
    if(!this.stick)return
    const x=axis(keys,'d','a'),y=axis(keys,'s','w')
    this.stick.style.transform='translate('+x*42+'%,'+y*42+'%)'
    this.stick.classList.toggle('down',!!(x||y))
    // Swiping Smash up is the jump.
    this.keys.find(el=>el.dataset.key==='l').classList.toggle('up',keys.has(' '))
  }
}
// The same on a phone's own controls, where your thumbs will be.
export function lightControls(keys){
  const $=id=>document.getElementById(id),x=axis(keys,'d','a'),y=axis(keys,'s','w')
  $('thumb').style.transform=x||y?'translate('+x*62+'%,'+y*62+'%)':''
  $('stick').classList.toggle('ghost',!!(x||y))
  for(const b of $('shots').querySelectorAll('[data-shot]'))b.classList.toggle('ghost',keys.has(b.dataset.shot))
  $('swing').classList.toggle('ghost',keys.has(' '))
  ;['a','s','d'].forEach((key,i)=>$('lanes').children[i].classList.toggle('ghost',keys.has(key)))
}
