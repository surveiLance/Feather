// The box on the main menu where a code opens the friends' characters and the UAAP.
import {lock,unlock,unlocked} from './vault.js'
import {friendCount} from './modes.js'
const $=id=>document.getElementById(id)
const fresh='feather.opened'
const opens=[friendCount+' more characters, drawn or with their real photos','The UAAP season','The real courts']
// The page loads again to show everything, which ends a match you left waiting.
// `cost` says so, and is empty when there is none.
export function secretBox(cost){
  const box=$('codeBox'),form=$('secret'),code=$('secretCode'),go=$('secretGo'),note=$('secretNote')
  const title=(name,info)=>{$('codeTitle').textContent=name;$('codeInfo').textContent=info}
  let done=false
  if(unlocked){
    title('Codes','Unlocked on this device:')
    $('codeList').replaceChildren(...opens.map(text=>Object.assign(document.createElement('li'),{textContent:text})))
    $('codeList').hidden=false
    code.hidden=true
    go.textContent='Lock again'
    go.className='quiet'
  }
  function open(){
    note.textContent=cost()
    box.showModal()
    ;(unlocked?$('codeClose'):code).focus()
  }
  $('codes').onclick=open
  $('codeClose').onclick=()=>box.close()
  box.onclose=()=>{if(unlocked)title('Codes','Unlocked on this device:')}
  // While it is being checked there is nothing to go back to.
  box.oncancel=e=>{if(done)e.preventDefault()}
  form.onsubmit=async e=>{
    e.preventDefault()
    if(go.disabled)return
    if(unlocked){lock();location.reload();return}
    if(!code.value.trim()){note.textContent='Type the code first.';code.focus();return}
    go.disabled=true
    note.textContent='Checking…'
    try{
      if(await unlock(code.value)){
        done=true
        note.textContent='Unlocked!'
        try{sessionStorage.setItem(fresh,'1')}catch{}
        location.reload()
        return
      }
      note.textContent='That is not the code. Check the spelling and try again.'
      code.select()
    }catch{note.textContent='Could not check it. Are you online?'}
    go.disabled=false
  }
  // Right after the right code: what it opened.
  return ()=>{
    let now=false
    try{now=!!sessionStorage.getItem(fresh);sessionStorage.removeItem(fresh)}catch{}
    if(!now||!unlocked)return
    open()
    title('Unlocked!','You now have:')
  }
}
