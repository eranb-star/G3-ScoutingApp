import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const esbuild=createRequire(require.resolve('vite'))('esbuild')
const dir='../../../../../docs/staging/g3-lab.local/'
{
const built=await esbuild.build({entryPoints:['prototype/standalone.jsx'],outdir:'out',bundle:true,write:false,minify:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'isolated',setup(b){
 b.onResolve({filter:/\/localization$/},()=>({path:'he',namespace:'he'}))
 b.onLoad({filter:/.*/,namespace:'he'},()=>({contents:'export const useLocalization=()=>({pick:(en,he)=>he})'}))
}}]})
const html='<!DOCTYPE html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\';style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'"><title>G3 6740 · מעבדת הרובוט</title><style>'+(built.outputFiles.find(f=>f.path.endsWith('.css')).text)+'</style><body><div id="root"></div><script>const G3MESH='+JSON.stringify({...JSON.parse(fs.readFileSync(dir+'models.json')),...JSON.parse(fs.readFileSync(dir+'catalog.json'))})+';'+built.outputFiles.find(f=>f.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script')+'</script><!--'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'--></body></html>'
fs.writeFileSync(dir+'G3-Wiring.html',html)
console.log('G3 lab',html.length)
}
