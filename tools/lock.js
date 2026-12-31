// Locks the friends' photos with a code: node tools/lock.js "the code"
// Without one it uses the code in .friends-code. Neither that file nor the
// photos (public/faces.png) go to GitHub. Only public/friends.bin does.
import {readFile,writeFile} from 'node:fs/promises'
import {keyFrom,plain} from '../public/vault.js'
const at=name=>new URL('../'+name,import.meta.url)
const code=process.argv[2]||(await readFile(at('.friends-code'),'utf8')).trim()
if(plain(code).length<10)throw Error('Use a longer code, at least ten letters or numbers')
const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
const key=await crypto.subtle.importKey('raw',await keyFrom(code,salt),'AES-GCM',false,['encrypt'])
const shut=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await readFile(at('public/faces.png'))))
await writeFile(at('public/friends.bin'),Buffer.concat([salt,iv,shut]))
await writeFile(at('.friends-code'),code+'\n',{mode:0o600})
console.log('Locked. Everyone who had it open needs the new code after the next push.')
