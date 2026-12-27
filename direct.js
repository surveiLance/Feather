// A direct line between the host and one friend. Shots skip the relay and go
// straight across, which takes a fraction of the time. When two networks refuse
// to connect, or the line goes quiet, play carries on through the relay.
// The offer and answer travel in signed messages, so the line can only reach
// the player it was meant for.
const servers=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]
// Quiet for this long, in milliseconds, and the relay takes over at once.
const hush=700,beat=250,patience=9000,retries=[1500,4000,12000,30000,60000]
export const canDial=()=>typeof RTCPeerConnection==='function'

export class Line{
  // `signal` sends a message through the relay. `hear(text,fast)` receives.
  constructor({caller,signal,hear,change=()=>{}}){
    Object.assign(this,{caller,signal,hear,change,closed:false,tries:0,call:0,heard:-1e9,sent:0,trip:null,was:false})
    this.timer=setInterval(()=>this.watch(),beat)
  }
  get fresh(){return this.ready&&this.trip!==null&&performance.now()-this.heard<hush}
  get ready(){return !!this.pc&&this.quick.readyState==='open'&&this.sure.readyState==='open'}
  hang(){
    const {pc}=this
    this.pc=null
    if(pc){pc.onicegatheringstatechange=pc.oniceconnectionstatechange=null;try{pc.close()}catch{}}
  }
  build(){
    this.hang()
    const pc=this.pc=new RTCPeerConnection({iceServers:servers})
    this.began=performance.now()
    // Bodies and strokes repeat until they are answered, so a lost one is never
    // waited for. Everything else has to arrive.
    this.quick=pc.createDataChannel('quick',{negotiated:true,id:0,ordered:false,maxRetransmits:0})
    this.sure=pc.createDataChannel('sure',{negotiated:true,id:1})
    for(const [channel,fast] of [[this.quick,true],[this.sure,false]])channel.onmessage=({data})=>{
      if(pc!==this.pc||typeof data!=='string'||data.length>40000)return
      const now=performance.now()
      this.heard=now
      if(fast&&data[0]==='p'){this.post('q'+data.slice(1));return}
      if(fast&&data[0]==='q'){
        const ms=now-Number(data.slice(1))
        if(ms>=0&&ms<3000)this.trip=this.trip===null?ms:this.trip*.7+ms*.3
        return
      }
      this.hear(data,fast)
    }
    return pc
  }
  // One message with every address in it, instead of a trickle of small ones.
  gathered(pc){
    return new Promise(done=>{
      const check=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(limit);done()}}
      const limit=setTimeout(done,1500)
      pc.onicegatheringstatechange=check
      check()
    })
  }
  async dial(){
    if(this.closed||!this.caller)return
    clearTimeout(this.again)
    const call=++this.call
    try{
      const pc=this.build()
      await pc.setLocalDescription(await pc.createOffer())
      await this.gathered(pc)
      if(pc===this.pc&&!this.closed)this.signal({call,sdp:pc.localDescription.sdp})
    }catch{this.hang()}
  }
  async take({call,sdp}){
    if(this.closed||!Number.isSafeInteger(call)||typeof sdp!=='string'||sdp.length>20000)return
    try{
      if(this.caller){
        if(call===this.call&&this.pc?.signalingState==='have-local-offer')await this.pc.setRemoteDescription({type:'answer',sdp})
        return
      }
      const pc=this.build()
      await pc.setRemoteDescription({type:'offer',sdp})
      await pc.setLocalDescription(await pc.createAnswer())
      await this.gathered(pc)
      if(pc===this.pc&&!this.closed)this.signal({call,sdp:pc.localDescription.sdp})
    }catch{this.hang()}
  }
  watch(){
    const now=performance.now(),{fresh}=this
    if(this.ready&&now-(this.timed||0)>=(this.trip===null?0:beat*3.6)||this.ready&&now-this.sent>=beat*.9){this.timed=now;this.post('p'+Math.round(now*10)/10)}
    if(fresh!==this.was){
      this.was=fresh
      if(fresh)this.tries=0
      else if(now-this.heard>=hush)this.trip=null
      this.change(fresh)
    }
    // Dial again when nobody picks up, or a line that worked has gone silent.
    if(!this.caller||fresh||this.waiting||this.closed)return
    const since=Math.max(this.heard,this.began||0)
    if(this.pc&&this.pc.iceConnectionState!=='failed'&&now-since<(this.heard>this.began?4000:patience))return
    this.hang()
    if(this.tries>=retries.length)return
    this.waiting=true
    this.again=setTimeout(()=>{this.waiting=false;this.dial()},retries[this.tries++])
  }
  // Nothing ever waits in a queue here. While one message is still on its way
  // out the next is left behind, because a newer one follows in a moment.
  post(text){
    try{
      if(this.quick.bufferedAmount>1200)return false
      this.quick.send(text)
      this.sent=performance.now()
      return true
    }catch{return false}
  }
  // Returns whether it went out this way.
  fast(text){
    return this.fresh&&this.post(text)
  }
  certain(text){
    if(!this.ready)return false
    try{this.sure.send(text);return true}catch{return false}
  }
  close(){
    this.closed=true
    clearInterval(this.timer)
    clearTimeout(this.again)
    // Let the last word out before hanging up.
    setTimeout(()=>this.hang(),300)
  }
}
