import {mkdir,copyFile,readFile,writeFile,readdir,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
const out=join(root,'dist')
await rm(out,{recursive:true,force:true})
await mkdir(out,{recursive:true})
// Reproduce the local server's aliases without publishing local portrait textures.
const files={
  'three.js':'three/build/three.core.js',
  'type.woff2':'@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2',
  'title.woff2':'@fontsource/barlow-condensed/files/barlow-condensed-latin-700-italic.woff2',
  'three-license.txt':'three/LICENSE',
  'space-grotesk-license.txt':'@fontsource/space-grotesk/LICENSE',
  'barlow-condensed-license.txt':'@fontsource/barlow-condensed/LICENSE'
}
for(const [name,src] of Object.entries(files)){
  await copyFile(join(root,'node_modules',src),join(out,name))
}
for(const name of await readdir(join(root,'public'))){
  if(name==='faces.png'||name==='stands.png'||name==='icon.png'||/\.(js|css|wav|webmanifest)$/.test(name)){
    await copyFile(join(root,'public',name),join(out,name))
  }
}
const {build}=await import('esbuild')
await build({entryPoints:[join(root,'online.js')],bundle:true,format:'esm',platform:'browser',minify:true,
  outfile:join(out,'remote.js'),legalComments:'eof'})
const html=await readFile(join(root,'public/index.html'),'utf8')
await writeFile(join(out,'index.html'),html.replace('<html lang="en">','<html lang="en" data-static>'))
console.log('Feather static build ready in dist/')
