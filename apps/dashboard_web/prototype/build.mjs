import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const esbuild=createRequire(require.resolve('vite'))('esbuild')
const dir='../../../../../docs/staging/g3-lab.local/'
for(const studio of [false,true]){
const built=await esbuild.build({entryPoints:[studio?'prototype/studio-demo.jsx':'prototype/main.jsx'],outdir:'out',bundle:true,write:false,minify:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'isolated',setup(b){
 b.onResolve({filter:/\/localization$/},()=>({path:'he',namespace:'he'}))
 b.onLoad({filter:/.*/,namespace:'he'},()=>({contents:'export const useLocalization=()=>({pick:(en,he)=>he})'}))
}}]})
const html='<!DOCTYPE html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\';style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'"><title>G3 6740 · מעבדת הרובוט</title><style>'+(studio?built.outputFiles.find(f=>f.path.endsWith('.css')).text+'body{margin:1rem;background:#faf4fa;font:16px Arial;color:#201229}main{max-width:1100px;margin:auto}button,select{padding:.7rem;margin:3px;border:1px solid #c2abba;border-radius:10px;background:white;color:#631454;cursor:pointer}button[aria-pressed=true]{background:#980053;color:white}.studio-canvas{height:42vh;overflow:hidden;position:relative;background:#102131;border-radius:16px}.studio-axis{display:none}':fs.readFileSync('prototype/lab.css','utf8'))+'</style><body><div id="root"></div><script>const G3MESH='+JSON.stringify({...JSON.parse(fs.readFileSync(dir+'models.json')),...JSON.parse(fs.readFileSync(dir+'catalog.json'))})+';'+built.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script><!--'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'--></body></html>'
fs.writeFileSync(dir+(studio?'G3-Studio-Wiring.html':'G3-Robot-Lab.html'),html)
console.log('G3 lab',html.length)
}
