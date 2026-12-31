// The box in Settings where a code opens the friends' characters and the UAAP.
import {lock,unlock,unlocked} from './vault.js'
const $=id=>document.getElementById(id)
// `busy` says whether a match is going on, which loading the page would end.
export function secretBox(busy){
  const form=$('secret'),code=$('secretCode'),go=$('secretGo'),note=$('secretNote')
  if(unlocked){
    code.hidden=true
    form.querySelector('label').textContent='Unlocked on this device: the friends, the UAAP season and the real courts.'
    go.textContent='Lock again'
    go.className='quiet'
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(busy()){note.textContent='Finish or leave your match first.';return}
    if(unlocked){lock();location.reload();return}
    if(!code.value.trim()){note.textContent='Type the code first.';code.focus();return}
    go.disabled=true
    note.textContent='Checking…'
    try{
      if(await unlock(code.value)){
        note.textContent='Unlocked!'
        location.reload()
        return
      }
      note.textContent='That is not the code. Check the spelling and try again.'
      code.select()
    }catch{note.textContent='Could not check it. Are you online?'}
    go.disabled=false
  }
}
