import {createServer} from 'node:http'
import {networkInterfaces} from 'node:os'
import {readFile} from 'node:fs/promises'
import {connect,roomExists} from './rooms.js'
const aliases = {
  '/':'public/index.html',
  '/text.woff2':'node_modules/@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-500-normal.woff2',
  '/text-bold.woff2':'node_modules/@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-700-normal.woff2',
  '/keys.woff2':'node_modules/@fontsource/atkinson-hyperlegible-mono/files/atkinson-hyperlegible-mono-latin-700-normal.woff2',
  '/shrikhand.woff2':'node_modules/@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2',
  '/three.js':'node_modules/three/build/three.core.js'
}
const types={html:'text/html',js:'text/javascript',css:'text/css',png:'image/png',wav:'audio/wav',bin:'application/octet-stream',mp3:'audio/mpeg',woff2:'font/woff2',webmanifest:'application/manifest+json'}
const port=Number(process.env.PORT||5173)
const lan=process.env.LOCAL_ONLY?null:Object.values(networkInterfaces()).flat()
  .find(n=>n.family==='IPv4'&&!n.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))?.address
function listen(address,local){
  const server=createServer(async(req,res)=>{
    if(req.headers.host!==address+':'+port&&!(local&&req.headers.host==='localhost:'+port)){
      res.writeHead(403);res.end();return
    }
    const [url,query]=req.url.split('?')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cache-Control','no-store')
    if(!local){
      const code=new URLSearchParams(query).get('join')
      const saved=req.headers.cookie?.match(/(?:^|; )feather=([A-Z0-9]{8})/)?.[1]
      if(url==='/'&&roomExists(code)){
        res.setHeader('Set-Cookie','feather='+code+'; Path=/; HttpOnly; SameSite=Lax')
      }else if(!roomExists(saved)||url==='/team.png'||url==='/faces.png'){
        res.writeHead(403);res.end('Open an active Feather invite link from the host.');return
      }
    }
    const file=aliases[url]||(/^\/[\w-]+\.(js|css|png|wav|mp3|bin|webmanifest)$/.test(url)&&'public'+url)
    try{
      if(!file)throw Error()
      const data=await readFile(new URL(file,import.meta.url))
      res.writeHead(200,{'Content-Type':types[file.split('.').pop()]})
      res.end(data)
    }catch{res.writeHead(404);res.end()}
  })
  connect(server,lan,port,local)
  server.listen(port,address,()=>console.log('Feather listening on',address,port))
}
listen('127.0.0.1',true)
if(lan)listen(lan,false)
