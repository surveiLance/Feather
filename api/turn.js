// Hands a browser a short-lived pass for Cloudflare's relay (TURN), so players
// whose networks refuse a direct line still meet at the nearest city. The key
// itself stays here, in the project's environment variables on Vercel. Without
// them this answers "nothing" and online play works as it did before.
const hours=4,limit=20,within=10*60*1000
// The quickest ways first. A long list only slows the search down.
const wanted=['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:443?transport=udp','turns:turn.cloudflare.com:443?transport=tcp']
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'}
const nothing=status=>new Response(null,{status,headers})
// A brake on anyone collecting passes. Each server instance keeps its own count.
const asked=new Map()
function tooMany(who,now=Date.now()){
  if(asked.size>5000)asked.clear()
  const list=(asked.get(who)||[]).filter(t=>now-t<within)
  list.push(now)
  asked.set(who,list)
  return list.length>limit
}
export async function POST(request){
  const {TURN_KEY_ID:id,TURN_KEY_API_TOKEN:token}=process.env
  if(!id||!token)return nothing(204)
  // Only for pages of this site.
  if(request.headers.get('sec-fetch-site')!=='same-origin')return nothing(403)
  if(tooMany(request.headers.get('x-real-ip')||'unknown'))return nothing(429)
  try{
    const r=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(id.trim())+'/credentials/generate-ice-servers',{
      method:'POST',signal:AbortSignal.timeout(4000),
      headers:{authorization:'Bearer '+token.trim(),'content-type':'application/json'},
      body:JSON.stringify({ttl:hours*3600})
    })
    if(!r.ok){console.error('Cloudflare refused a relay pass:',r.status);return nothing(502)}
    const {iceServers}=await r.json()
    const relay=[iceServers].flat().find(s=>s?.username&&s.credential)
    if(!relay)return nothing(502)
    const all=[relay.urls].flat(),urls=wanted.filter(u=>all.includes(u))
    return Response.json({urls:urls.length?urls:all.slice(0,3),username:relay.username,credential:relay.credential},{headers})
  }catch(e){
    console.error('No relay pass:',e?.name)
    return nothing(502)
  }
}
