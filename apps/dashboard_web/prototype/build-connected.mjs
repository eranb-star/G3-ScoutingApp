import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const starter=process.argv.includes('--start')
const dir='../../../g3-lab.local/'
const {outputFiles}=await es.build({entryPoints:[starter?'prototype/start-fixture.jsx':'prototype/connected-fixture.jsx'],outdir:'out',bundle:true,write:false,minify:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'},plugins:[{name:'offline',setup(b){
 b.onResolve({filter:/\/(supabase|localization|accessControl|memberAuth)$/},()=>({path:'offline',namespace:'fixture'}))
 b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:fs.readFileSync('prototype/connected-api.js','utf8')}))
 b.onResolve({filter:/\.css\?inline$/},a=>({path:a.path.split('/').at(-1).split('?')[0],namespace:'sheet'}))
 b.onLoad({filter:/.*/,namespace:'sheet'},a=>({contents:fs.readFileSync('prototype/'+a.path,'utf8'),loader:'text'}))
}}]})
const src=ext=>outputFiles.find(f=>f.path.endsWith(ext)).text
fs.writeFileSync(dir+(starter?'G3-Systems-Start.html':'G3-Connected.html'),`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'"><title>G3 6740 · מערכות ומשימות</title><style>body{margin:0;font:16px Arial}*{box-sizing:border-box}${src('.css')}</style><body><div id="root"></div><script>const G3BIN='${fs.readFileSync(dir+'g3-parts-v1.bin').toString('base64')}';${src('.js').replace(/<\/script/gi,'<\\/script')}</script><!--${fs.readFileSync('node_modules/three/LICENSE','utf8')}--></body></html>`)
