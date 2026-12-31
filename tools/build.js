import {mkdir,copyFile,readFile,writeFile,readdir,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
const out=join(root,'dist')
await rm(out,{recursive:true,force:true})
await mkdir(out,{recursive:true})
// Reproduce the local server's aliases. The friends' photos only go out locked,
// as friends.bin (tools/lock.js).
const files={
  'three.js':'three/build/three.core.js',
  'text.woff2':'@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-500-normal.woff2',
  'text-bold.woff2':'@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-700-normal.woff2',
  'keys.woff2':'@fontsource/atkinson-hyperlegible-mono/files/atkinson-hyperlegible-mono-latin-700-normal.woff2',
  'shrikhand.woff2':'@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2',
  'three-license.txt':'three/LICENSE',
  'atkinson-hyperlegible-license.txt':'@fontsource/atkinson-hyperlegible-next/LICENSE',
  'title-license.txt':'@fontsource/shrikhand/LICENSE'
}
for(const [name,src] of Object.entries(files)){
  await copyFile(join(root,'node_modules',src),join(out,name))
}
for(const name of await readdir(join(root,'public'))){
  if(name==='friends.bin'||name==='stands.png'||name==='icon.png'||/\.(js|css|wav|mp3|webmanifest)$/.test(name)){
    await copyFile(join(root,'public',name),join(out,name))
  }
}
const {build}=await import('esbuild')
await build({entryPoints:[join(root,'online.js')],bundle:true,format:'esm',platform:'browser',minify:true,
  outfile:join(out,'remote.js'),legalComments:'eof'})
const html=await readFile(join(root,'public/index.html'),'utf8')
await writeFile(join(out,'index.html'),html.replace('<html lang="en">','<html lang="en" data-static>'))
console.log('Feather static build ready in dist/')
