// Five bars and one number for a character. Used wherever you pick one.
import {average,rating,statNames,statsOf} from './stats.js'
export function statBars(box){
  const total=document.createElement('p'),list=document.createElement('dl')
  total.innerHTML='<b></b> overall'
  const rows=statNames.map(([key,name,note])=>{
    const row=document.createElement('div'),bar=document.createElement('i')
    row.innerHTML='<dt></dt><dd></dd>'
    row.title=note
    row.firstChild.textContent=name
    row.lastChild.append(bar,document.createElement('span'))
    list.append(row)
    return {key,row,bar,text:row.lastChild.lastChild}
  })
  box.classList.add('statBars')
  box.replaceChildren(total,list)
  // Nothing to show for a surprise.
  return skin=>{
    box.hidden=skin===undefined||skin<0
    if(box.hidden)return
    const s=statsOf(skin)
    total.firstChild.textContent=rating(skin)
    for(const {key,row,bar,text} of rows){
      bar.style.setProperty('--v',s[key]*10+'%')
      text.textContent=s[key]
      row.classList.toggle('best',s[key]>=average+2)
    }
  }
}
