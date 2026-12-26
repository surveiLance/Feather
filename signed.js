// Signed messages for online play. A channel is open to anyone who knows its
// name, so every message proves who sent it. A player's ID is a fingerprint of
// their public key, and the invite code is the host's own ID. The private key
// never leaves the browser, so nobody else can speak for the host or a player.
const curve={name:'ECDSA',namedCurve:'P-256'},signing={name:'ECDSA',hash:'SHA-256'}
const bytes=text=>new TextEncoder().encode(text)
const encode=buffer=>btoa(String.fromCharCode(...new Uint8Array(buffer)))
const decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))
const fingerprint=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)).slice(0,16),
  v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()

export const validId=value=>typeof value==='string'&&/^[A-F0-9]{32}$/.test(value)

// `saved` brings a player back with the same ID after a reload. `sid` numbers
// each visit and always rises, even if the device's clock is set back.
export async function identity(saved,keep=false){
  try{
    if(saved){
      const {k,jwk,sid}=JSON.parse(saved)
      const key=await crypto.subtle.importKey('jwk',jwk,curve,true,['sign'])
      return pack(k,key,jwk,Math.max(Date.now(),sid+1))
    }
  }catch{/* An unreadable seat is replaced by a new one. */}
  const pair=await crypto.subtle.generateKey(curve,keep,['sign','verify'])
  const k=encode(await crypto.subtle.exportKey('raw',pair.publicKey))
  return pack(k,pair.privateKey,keep?await crypto.subtle.exportKey('jwk',pair.privateKey):null,Date.now())
}
async function pack(k,key,jwk,sid){
  return {id:await fingerprint(decode(k)),k,key,sid,saved:jwk&&JSON.stringify({k,jwk,sid})}
}

// `scope` ties a signature to one room and one use. `b` is the message as text,
// so what gets checked is exactly what was signed.
export async function seal(me,scope,b){
  return {k:me.k,b,s:encode(await crypto.subtle.sign(signing,me.key,bytes(scope+'|'+b)))}
}

const known=new Map()
function sender(k){
  if(!known.has(k)){
    if(known.size>=200)known.delete(known.keys().next().value)
    known.set(k,(async()=>{
      const raw=decode(k)
      return {id:await fingerprint(raw),key:await crypto.subtle.importKey('raw',raw,curve,false,['verify'])}
    })().catch(()=>null))
  }
  return known.get(k)
}
// Returns {from,data}, or null for anything unsigned, altered or unwanted.
// `wanted` is asked first, so strangers' messages cost almost nothing.
export async function unseal(raw,scope,wanted=()=>true){
  const {k,b,s}=raw||{}
  if(typeof k!=='string'||k.length>100||typeof b!=='string'||typeof s!=='string'||s.length>100)return null
  try{
    const data=JSON.parse(b)
    if(!data||typeof data!=='object')return null
    const who=await sender(k)
    if(!who||!wanted(who.id,data))return null
    return await crypto.subtle.verify(signing,who.key,decode(s),bytes(scope+'|'+b))?{from:who.id,data}:null
  }catch{return null}
}

// A signature can be copied along with its message. Each one counts only once.
// Messages may arrive a little out of order, so recent gaps can still fill in.
const window=64
export class Once{
  constructor(limit=500){this.limit=limit;this.seen=new Map()}
  accept(from,{type,sid,n,q}){
    if(!Number.isSafeInteger(sid))return false
    let s=this.seen.get(from)
    if(s&&(sid<s.sid||sid===s.sid&&s.left))return false
    if(!s||sid>s.sid)s={sid,top:0,used:new Set(),q:0,left:false}
    // Leaving ends the visit. A return starts a new one.
    if(type==='leave')s.left=true
    // Signed ahead of time, for a page that is about to close.
    else if(q!==undefined){
      if(!Number.isSafeInteger(q)||q<=s.q)return false
      s.q=q
    }else{
      if(!Number.isSafeInteger(n)||n<=s.top-window||s.used.has(n))return false
      s.used.add(n)
      if(n>s.top){
        s.top=n
        for(const old of s.used)if(old<=n-window)s.used.delete(old)
      }
    }
    // Forget whoever has been quiet the longest.
    this.seen.delete(from)
    this.seen.set(from,s)
    if(this.seen.size>this.limit)this.seen.delete(this.seen.keys().next().value)
    return true
  }
}
