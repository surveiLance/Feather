// Writes public/menu.mp3 and public/ending.mp3. An original beat at 150 BPM,
// made from oscillators and noise, with the same chords and sounds as the trailer.
// Needs Chrome and ffmpeg: node tools/music.mjs
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tracks} from '../public/music.js'

// Runs in the page.
async function render({name,part}){
  const B=.4,rate=44100,D=b=>b*B,hz=n=>440*2**((n-69)/12)
  let seed=77
  const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296}
  const {tracks}=window,{loop,at,parts={}}=tracks[name],length=loop/B
  // The loop is played from a little earlier, so its first bar already has the
  // echo of the last one in it. That bit is cut off again.
  const edge=.2,lead=part?0:3,seconds=part?at-edge:lead+loop+edge
  const ctx=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate)
  const noise=ctx.createBuffer(1,rate*3,rate),nd=noise.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=rnd()*2-1
  const G=(v,to)=>{const g=ctx.createGain();g.gain.value=v;if(to)g.connect(to);return g}
  const F=(type,f,q,to)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n}
  const shape=(k,to)=>{const s=ctx.createWaveShaper();s.curve=Float32Array.from({length:2049},(_,i)=>Math.tanh((i-1024)/1024*k)/Math.tanh(k));s.connect(to);return s}
  const osc=(type,f,t,end,to)=>{const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);o.connect(to);o.start(t);o.stop(end);return o}
  const hiss=(t,end,to)=>{const s=ctx.createBufferSource();s.buffer=noise;s.loop=true;s.connect(to);s.start(t,rnd()*2);s.stop(end);return s}
  const env=(g,t,a,peak,d)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(.0006,t+a+d)}
  const out=G(1,ctx.destination),dm=F('lowpass',19000,.5,out),drums=G(.9,dm),duck=G(1,out),muffle=F('lowpass',19000,.5,duck),tonal=G(1,muffle)
  const room=ctx.createConvolver(),rb=ctx.createBuffer(2,rate*1.3,rate);for(const s of [0,1]){const d=rb.getChannelData(s);for(let i=0;i<d.length;i++)d[i]=(rnd()*2-1)*Math.exp(-i/rate*5.5)}
  room.buffer=rb;room.connect(G(.5,duck))
  // Every sound is placed in beats, from here.
  let from=0
  const T=b=>from+b*B,kicks=[],heard=b=>T(b)>=0&&T(b)<seconds-.01
  const kick=(b,v=1)=>{if(!heard(b))return;const t=T(b),g=G(0,shape(2.2,G(.8,drums))),o=osc('sine',170,t,t+.36,g);o.frequency.exponentialRampToValueAtTime(48,t+.08);env(g,t,.002,v,.3);const c=G(0,F('highpass',2500,.7,drums));hiss(t,t+.02,c);env(c,t,.001,.3*v,.012);kicks.push([t,v])}
  const clap=(b,v=1)=>{if(!heard(b))return;const t=T(b),f=F('bandpass',1650,.9,drums);for(const [d,k] of [[0,.6],[.011,.7],[.022,1]]){const g=G(0,f);hiss(t+d,t+d+.22,g);env(g,t+d,.001,k*v*.85,d>.02?.17:.012)}const s=G(0,room);hiss(t,t+.1,s);env(s,t,.001,.1*v,.06)}
  const hat=(b,v=1,open)=>{if(!heard(b))return;const t=T(b),g=G(0,F('highpass',8200,.8,drums));hiss(t,t+.22,g);env(g,t,.001,.2*v,open?.15:.032)}
  const snare=(b,v=1)=>{if(!heard(b))return;const t=T(b),g=G(0,F('highpass',900,.6,drums));hiss(t,t+.16,g);env(g,t,.001,.5*v,.1);const o=G(0,drums);osc('triangle',210,t,t+.12,o).frequency.exponentialRampToValueAtTime(140,t+.08);env(o,t,.001,.45*v,.08)}
  const bass=(b,n,len,v=1)=>{if(!heard(b))return;const t=T(b),e=t+D(len),g=G(0,shape(3,F('lowpass',1500,.5,G(.42,tonal)))),o=osc('sine',hz(n)*1.6,t,e+.05,g);o.frequency.exponentialRampToValueAtTime(hz(n),t+.045);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.setValueAtTime(v,e-.05);g.gain.linearRampToValueAtTime(0,e)}
  const stab=(b,notes,len=.42,v=1)=>{if(!heard(b))return;const t=T(b),e=t+D(len),f=F('lowpass',5200,1.1,G(.11*v,tonal));f.connect(G(.05*v,room));f.frequency.setValueAtTime(5600,t);f.frequency.exponentialRampToValueAtTime(1100,e+.05)
    for(const n of notes)for(const d of [-9,0,8]){const g=G(0,f),o=osc(d?'sawtooth':'square',hz(n),t,e+.12,g);o.detune.setValueAtTime(d-60,t);o.detune.linearRampToValueAtTime(d,t+.03);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(d?.8:.4,t+.005);g.gain.setValueAtTime(d?.7:.35,e-.02);g.gain.linearRampToValueAtTime(0,e+.09)}}
  // Long and soft, under everything.
  const pad=(b,notes,len,v=1)=>{if(!heard(b))return;const t=T(b),e=t+D(len),f=F('lowpass',900,.6,G(.07*v,tonal));f.connect(G(.06*v,room));f.frequency.setValueAtTime(500,t);f.frequency.linearRampToValueAtTime(1500,(t+e)/2);f.frequency.linearRampToValueAtTime(500,e)
    for(const n of notes)for(const d of [-7,7]){const g=G(0,f);osc('sawtooth',hz(n),t,e+.3,g).detune.value=d;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.6,t+.25);g.gain.setValueAtTime(.6,e-.1);g.gain.linearRampToValueAtTime(0,e+.28)}}
  const pluck=(b,n,v=1)=>{if(!heard(b))return;const t=T(b);for(const [k,d] of [[1,0],[.36,.3],[.15,.6]]){const g=G(0,F('lowpass',4200,2,G(.24*v*k,tonal)));osc('square',hz(n),t+d,t+d+.2,g);osc('triangle',hz(n+12),t+d,t+d+.2,g);env(g,t+d,.002,.6,.15)}}
  const womp=(b,n,len,fall=0)=>{const t=T(b),e=t+D(len),wah=F('lowpass',500,3.5,G(.8,tonal));wah.connect(G(.22,room));wah.frequency.setValueAtTime(380,t);wah.frequency.linearRampToValueAtTime(1500,t+.09);wah.frequency.linearRampToValueAtTime(520,e)
    const vib=ctx.createOscillator(),dep=G(fall?26:10);vib.frequency.value=6.2;vib.connect(dep);vib.start(t+.12);vib.stop(e+.05)
    for(const d of [-5,6]){const g=G(0,wah),o=osc('sawtooth',hz(n-.7),t,e+.05,g);dep.connect(o.detune);o.frequency.linearRampToValueAtTime(hz(n),t+.05);if(fall){o.frequency.setValueAtTime(hz(n),t+(e-t)*.35);o.frequency.exponentialRampToValueAtTime(hz(n-fall),e)}g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.6,t+.03);g.gain.setValueAtTime(.55,e-.06);g.gain.linearRampToValueAtTime(0,e)}}
  const boom=(b,v=1)=>{if(!heard(b))return;const t=T(b),g=G(0,shape(1.8,G(.75*v,out)));osc('sine',95,t,t+1.4,g).frequency.exponentialRampToValueAtTime(33,t+.5);env(g,t,.003,1,1.2);const c=G(0,F('lowpass',1500,.5,G(.7*v,out)));hiss(t,t+.9,c);env(c,t,.002,.5,.7)}
  const scratch=b=>{const t=T(b),g=G(0,G(.5,out)),f=F('bandpass',1500,2.2,g);hiss(t,t+.26,f);const o=osc('sawtooth',300,t,t+.26,f);for(const [d,q,n] of [[0,500,300],[.05,3200,950],[.11,600,260],[.17,2600,700],[.25,300,90]]){f.frequency.linearRampToValueAtTime(q,t+d);o.frequency.linearRampToValueAtTime(n,t+d)}g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.8,t+.01);g.gain.setValueAtTime(.8,t+.2);g.gain.linearRampToValueAtTime(0,t+.26)}

  const C={Fm:[53,56,60,65],Db:[53,56,61,65],Eb:[55,58,63,67],Ab:[56,60,63,68]},low={Fm:29,Db:37,Eb:39,Ab:32}
  const hook=(b,ch,v=1,down=0)=>{const [a,,d,e]=C[ch];[[0,e],[.5,e],[1,d],[1.5,e+3],[2.25,e+(ch==='Eb'?2:0)],[2.75,d],[3.25,a+12]].forEach(([q,n])=>pluck(b+q,n+12-down,v))}
  const groove=(b,ch,{lead=true,full=true}={})=>{
    for(const k of full?[0,1,2,2.75,3.5]:[0,1,2,3])kick(b+k,.95)
    clap(b+1,.8);clap(b+3,.8)
    for(let i=0;i<8;i++)hat(b+i/2,i%2?1:.55,i%2)
    if(full)for(const q of [1.75,3.25,3.75])hat(b+q,.5)
    const r=low[ch];bass(b,r,.7);bass(b+.75,r,.6);bass(b+1.5,r,.45);bass(b+2,r+12,.4,.8);bass(b+2.5,r,.45);bass(b+3,r,.4);bass(b+3.5,r+(ch==='Eb'?-2:3),.45)
    for(const [q,l] of [[0,.5],[.75,.4],[1.5,.7],[2.75,.3],[3.25,.5]])stab(b+q,C[ch],l,.9)
    if(lead)hook(b,ch)
  }
  // The menu's quiet half: a soft beat with the tune on top.
  const easy=(b,ch,{lead=true,beat=true}={})=>{
    const r=low[ch]
    pad(b,C[ch],4,1.5)
    bass(b,r,1.2,.45);bass(b+1.75,r,.6,.35);bass(b+2.5,r+12,.4,.3);bass(b+3.25,r,.6,.35)
    if(beat){kick(b,.75);kick(b+2.5,.55);clap(b+2,.45);for(let i=0;i<8;i++)hat(b+i/2,i%2?.6:.3)}
    if(lead)hook(b,ch,.85)
  }
  const song={
    // 32 bars, a little under a minute: easy, full, breather, full.
    menu(b){
      const turn=['Fm','Db','Ab','Eb']
      for(let i=0;i<8;i++)easy(b+i*4,turn[i%4],{lead:i>3||i%2===0,beat:i>1})
      for(let i=0;i<8;i++)groove(b+32+i*4,turn[i%4],{lead:i%4!==3,full:i%2===1})
      for(let i=0;i<8;i++)easy(b+64+i*4,['Db','Eb','Fm','Ab'][i%4],{beat:i>3,lead:i%2===1})
      for(let i=0;i<8;i++)groove(b+96+i*4,turn[i%4],{lead:i!==7})
      for(const at of [30,62,94,126])for(let i=0;i<8;i++)snare(b+at+i/4,(at===62?.05:.1)+i*.035)
      for(const at of [32,96])boom(b+at,.4)
    },
    // Eight bars with nothing held back.
    ending(b){
      for(const [i,ch] of ['Fm','Ab','Db','Eb','Fm','Db','Ab','Eb'].entries())groove(b+i*4,ch,{lead:i!==3})
      for(const at of [14,30])for(let i=0;i<8;i++)snare(b+at+i/4,.2+i*.07)
      boom(b,.6);boom(b+16,.6)
    }
  }
  if(part){
    if(parts.boom){from=parts.boom[0];boom(0,1);kick(0,1);stab(0,[41,53,56,60,65,68],2.4,1.1)}
    if(parts.sad){from=parts.sad[0];scratch(.02);womp(.75,63,.62);womp(1.5,62,.62);womp(2.25,61,.62);womp(3,60,1.35,3)}
  }else{from=lead;song[name](-length);song[name](0);song[name](length)}
  // Everything else ducks under the kick.
  for(const [t,v] of kicks.sort((a,b)=>a[0]-b[0])){duck.gain.setValueAtTime(1-.58*v,t);duck.gain.linearRampToValueAtTime(1,t+.096)}
  const r=await ctx.startRendering(),cut=Math.round((part?0:lead-edge)*rate),a=r.getChannelData(0).slice(cut),z=r.getChannelData(1).slice(cut)
  let max=0;for(const c of [a,z])for(const v of c)max=Math.max(max,Math.abs(v))
  const k=.86/max,u=new Uint8Array(new Int16Array(a.length*2).map((_,i)=>(i%2?z:a)[i>>1]*k*32767).buffer)
  let text='';for(let i=0;i<u.length;i+=32768)text+=String.fromCharCode(...u.subarray(i,i+32768))
  return btoa(text)
}

const dir=await mkdtemp(join(tmpdir(),'feather-music-')),browser=await chromium.launch({channel:'chrome'})
try{
  await Promise.all(Object.entries(tracks).map(async([name,track])=>{
    const page=await browser.newPage()
    await page.evaluate(t=>{window.tracks=t},tracks)
    const pcm=join(dir,name+'.pcm')
    const [start,rest]=[track.parts?await page.evaluate(render,{name,part:true}):'',await page.evaluate(render,{name})]
    await writeFile(pcm,Buffer.concat([start,rest].map(t=>Buffer.from(t,'base64'))))
    const out=fileURLToPath(new URL('../public/'+name+'.mp3',import.meta.url))
    execFileSync('ffmpeg',['-y','-loglevel','error','-f','s16le','-ar','44100','-ac','2','-i',pcm,'-codec:a','libmp3lame','-b:a','96k','-map_metadata','-1',out])
    console.log('wrote',out)
  }))
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
