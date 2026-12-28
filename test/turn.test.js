import {test,beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {POST} from '../api/turn.js'
import {Line} from '../direct.js'

const real=globalThis.fetch
let calls=[]
const cloud=(status=201)=>{globalThis.fetch=async(url,o)=>{calls.push([url,o]);return Response.json({iceServers:[
  {urls:['stun:stun.cloudflare.com:3478']},
  {urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:3478?transport=tcp','turn:turn.cloudflare.com:443?transport=udp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u',credential:'c'}
]},{status})}}
const ask=(ip='1.1.1.1',site='same-origin')=>POST(new Request('https://x.test/api/turn',{method:'POST',headers:{'sec-fetch-site':site,'x-real-ip':ip}}))
beforeEach(()=>{calls=[];cloud();process.env.TURN_KEY_ID='key';process.env.TURN_KEY_API_TOKEN='secret-token'})

test('without a key there is no relay, and nobody is asked',async()=>{
  delete process.env.TURN_KEY_API_TOKEN
  assert.equal((await ask()).status,204)
  assert.equal(calls.length,0)
})
test('a player gets a short pass and never the key',async()=>{
  const r=await ask(),text=await r.text(),pass=JSON.parse(text)
  assert.equal(r.status,200)
  assert.equal(r.headers.get('cache-control'),'no-store')
  assert.equal(calls[0][1].headers.authorization,'Bearer secret-token')
  assert.deepEqual(JSON.parse(calls[0][1].body),{ttl:14400})
  assert.ok(!text.includes('secret-token'))
  assert.deepEqual([pass.urls.length,pass.username,pass.credential],[3,'u','c'])
})
test('other sites are refused, and so is somebody collecting passes',async()=>{
  assert.equal((await ask('2.2.2.2','cross-site')).status,403)
  const all=[]
  for(let i=0;i<25;i++)all.push((await ask('3.3.3.3')).status)
  assert.deepEqual([all[19],all[20]],[200,429])
  assert.equal((await ask('4.4.4.4')).status,200)
})
test('trouble at Cloudflare is not trouble for the match',async t=>{
  t.mock.method(console,'error',()=>{})
  cloud(500)
  assert.equal((await ask('5.5.5.5')).status,502)
  globalThis.fetch=async()=>{throw new TypeError('down')}
  assert.equal((await ask('5.5.5.5')).status,502)
})
test('strangers only ever connect through the relay',async()=>{
  const made=[],said=[]
  const sdp=['v=0','a=candidate:1 1 udp 1 192.168.1.7 5000 typ host','a=candidate:2 1 udp 1 203.0.113.9 5001 typ srflx raddr 192.168.1.7 rport 5000','a=candidate:3 1 udp 1 162.159.207.1 6000 typ relay raddr 0.0.0.0 rport 0',''].join('\r\n')
  globalThis.RTCPeerConnection=class{
    iceGatheringState='complete'
    constructor(o){made.push(o)}
    createDataChannel(){return {readyState:'connecting',close(){}}}
    async createOffer(){return {}}
    async setLocalDescription(){this.localDescription={sdp}}
    close(){}
  }
  const dial=async hidden=>{const line=new Line({caller:true,hidden,signal:m=>said.push(m),hear(){}});await line.dial();line.close()}
  // No pass: a friend can still be reached directly, a stranger not at all.
  globalThis.fetch=async()=>new Response(null,{status:204})
  await dial(true)
  assert.deepEqual([made.length,said.length],[0,0])
  await dial(false)
  assert.equal(made[0].iceServers.length,1)
  assert.match(said[0].sdp,/192\.168/)
  globalThis.fetch=real
  delete globalThis.RTCPeerConnection
})
