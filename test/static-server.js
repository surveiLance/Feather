import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'

const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.bin':'application/octet-stream','.wav':'audio/wav','.mp3':'audio/mpeg','.woff2':'font/woff2'}
export const server=createServer(async(req,res)=>{
  const file=req.url==='/'?'index.html':req.url.slice(1)
  try{
    if(!/^[\w.-]+$/.test(file))throw Error()
    const data=await readFile(new URL('../dist/'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':types[extname(file)]})
    res.end(data)
  }catch{res.writeHead(404);res.end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
