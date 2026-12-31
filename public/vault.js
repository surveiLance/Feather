// Some things only open with a code: the friends' characters, the UAAP mode and
// the real names of the courts. Their photos are encrypted (tools/lock.js), so
// without the code there is nothing here to look at. The code itself is never
// in this project. A device that has opened it keeps the key.
const place='feather.key'
const read=()=>{try{return localStorage.getItem(place)||''}catch{return ''}}
export const unlocked=!!read()
// Saves that name friends or schools are kept apart from everybody else's.
export const shelf=name=>unlocked?name:'open.'+name
export const rounds=600000
const bytes=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))
export const plain=code=>code.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
export async function keyFrom(code,salt){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(plain(code)),'PBKDF2',false,['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:rounds},base,256))
}
// The file is 16 bytes of salt, 12 for this lock only, and then the picture.
async function open(key){
  const res=await fetch('/friends.bin')
  if(!res.ok)throw new TypeError('no file')
  const file=new Uint8Array(await res.arrayBuffer()),raw=typeof key==='string'?await keyFrom(key,file.slice(0,16)):key
  const lock=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
  return {raw,picture:new Blob([await crypto.subtle.decrypt({name:'AES-GCM',iv:file.slice(16,28)},lock,file.slice(28))],{type:'image/png'})}
}
// True when the code is right. The page has to load again to show everything.
export async function unlock(code){
  if(!plain(code))return false
  try{
    const {raw}=await open(code)
    localStorage.setItem(place,btoa(String.fromCharCode(...raw)))
    return true
  }catch(error){
    if(error instanceof TypeError)throw error
    return false
  }
}
export const lock=()=>{try{localStorage.removeItem(place)}catch{}}
// The friends' faces, for a device that has the key. A key that no longer fits
// means the code was changed: close up again.
export async function faces(){
  try{return (await open(bytes(read()))).picture}
  catch(error){
    if(!(error instanceof TypeError)){lock();location.reload()}
    throw error
  }
}
