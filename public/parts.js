// Everything you can choose from when you make a player, and how the choices
// (own.js) turn into somebody to draw. Lists only grow at the end.
import {haircuts,tint,tones} from './originals.js'
export const skins=['#f6d9c4','#f0cbb0','#e9bd9c','#d9a27c','#c68d68','#b77c56','#8f5b3c','#74472e','#5c3a29','#43291d']
export const hairColors=[['#17161d','#5a5f78'],['#2b1a14','#6b4634'],['#4a2d1f','#8f6044'],['#7a4b2c','#c08a58'],['#b4562a','#eb9a62'],['#d9a854','#f8e0a4'],['#aeb8cc','#ffffff'],['#8e1f2c','#e0606a'],['#e2679f','#ffc0da'],['#3b57c9','#8fb0ff'],['#1f7f76','#6fd8c8'],['#6a3fb0','#b794f0']]
export const eyeColors=['#3b2a22','#6a4a2a','#8a6a2e','#3f7a55','#3f6f8c','#5f6b78']
export const cloth=['#c9272c','#8f1d22','#e8662a','#e0a52c','#1f8a4c','#1f5a3c','#0f8a80','#2f86d8','#2246c0','#1d2740','#5a35b4','#e0588f','#f0665f','#eef1f5','#8b929e','#20222b']
export const clothNames=['Red','Dark red','Orange','Gold','Green','Forest','Teal','Sky','Blue','Navy','Violet','Pink','Coral','White','Grey','Black']
export const hairNames=['Black','Dark brown','Brown','Light brown','Ginger','Blonde','Silver','Red','Pink','Blue','Teal','Purple']
export const eyeNames=['Dark brown','Brown','Hazel','Green','Blue','Grey']
export const shapes=[['Oval',{jaw:62,chin:24,cheek:92}],['Round',{jaw:74,chin:27,cheek:97}],['Square',{jaw:81,chin:32,cheek:95}],['Slim',{jaw:54,chin:19,cheek:87}],['Heart',{jaw:52,chin:16,cheek:91}]]
export const lids=[['Big',{}],['Relaxed',{open:.84,lid:true}],['Narrow',{open:.66,tilt:.05}]]
export const brows=[['Thin',5],['Normal',8],['Thick',11.5]]
export const mouths=[['Calm',undefined],['Smile','smile'],['Serious','flat'],['Grin','grin'],['Full lips','full'],['Tongue out','tongue']]
export const lips=[['Natural',undefined],['Rose','#c9565a'],['Coral','#d9705f'],['Berry','#a8484c'],['Pink','#d25d8b']]
export const glasses=[['None',{}],['Round',{glasses:'#1f1d28',wire:4.8}],['Square',{glasses:'#1f1d28',frame:'square',wire:5}],['Big',{glasses:'#3a2420',frame:'big',wire:5}],['Half frame',{glasses:'#333c4c',frame:'half',wire:4}],['Thin gold',{glasses:'#b08a3c',wire:3.4}]]
export const beards=[['None',{}],['Shadow',{stubble:true}],['Goatee',{goatee:true}],['Beard',{beard:true}]]
// Any mix of these, one bit each.
export const extras=[['Freckles','freckles'],['Rosy cheeks','blush'],['Long lashes','lash'],['Earrings','stud']]
export const builds=[['Slim',{width:.88}],['Normal',{width:.97}],['Strong',{width:1.07,bulk:1.07}],['Big',{width:1.2,bulk:1.18,size:1.05}]]
export const prints=[['Plain','plain'],['Bolt','bolt'],['Sash','sash'],['Waves','waves'],['Peaks','peaks'],['Hoops','hoops'],['Weave','weave'],['Halves','halves'],['Dots','dots'],['Stripes','stripes'],['Shards','shards'],['Arrows','chevrons'],['Cross','cross']]
export const hairs=haircuts
const light=color=>[1,3,5].reduce((n,i,k)=>n+parseInt(color.slice(i,i+2),16)*[.3,.59,.11][k],0)
export function dressUp(p,at){
  const [color,shine]=hairColors[p.hairColor],shirt=cloth[p.shirt],a=cloth[p.first],b=cloth[p.second],short=cloth[p.shorts],has=i=>!!(p.extras>>i&1)
  const pale=light(shirt)>165,skin=tones(skins[p.skin])
  return {
    at,name:p.name,drawn:true,rect:[0,0,118,140],hair:color,skin,trim:a,
    color:shirt,shade:tint(shirt,pale?-.27:-.48),light:tint(shirt,pale?.6:.22),
    shorts:[-.5,0,.14,-.12,-.5].map(k=>tint(short,light(short)>165?k*.5:k)),seam:tint(short,light(short)>165?-.3:.2),
    ...builds[p.build][1],
    look:{hair:hairs[p.hair][0],color,shine,eyes:eyeColors[p.eyes],brow:brows[p.brows][1],...(color==='#aeb8cc'?{browColor:'#5f6880'}:{}),...shapes[p.face][1],...lids[p.lids][1],
      mouth:mouths[p.mouth][1],lips:lips[p.lips][1],...glasses[p.glasses][1],...beards[p.beard][1],
      freckles:has(0),blush:has(1)?.65:.28,lash:has(2),stud:has(3)?'#f2d37c':undefined},
    // Numbers stay readable on a light shirt.
    art:{kind:prints[p.pattern][1],a,b,number:p.number,ink:pale?light(a)<150?a:'#1b2740':'#ffffff'}
  }
}
