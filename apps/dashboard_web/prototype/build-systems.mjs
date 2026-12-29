import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const dir='../../../g3-lab.local/'
const {outputFiles}=await es.build({entryPoints:['prototype/systems.jsx'],outdir:'out',bundle:true,write:false,minify:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'offline',setup(b){
 b.onResolve({filter:/\/(supabase|localization)$/},()=>({path:'offline',namespace:'fixture'}))
 b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const supabase={},useLocalization=()=>({pick:(en,he)=>he})'}))
}}]})
const data=Object.assign({},...['models','catalog'].map(f=>JSON.parse(fs.readFileSync(dir+f+'.json'))))
const src=ext=>outputFiles.find(f=>f.path.endsWith(ext)).text
fs.writeFileSync(dir+'G3-Systems.html',`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'"><title>G3 6740 · לוח מערכות</title><style>${src('.css')}</style><body><div id="root"></div><script>const G3MESH=${JSON.stringify(data)};${src('.js').replace(/<\/script/gi,'<\\/script')}</script><!--${fs.readFileSync('node_modules/three/LICENSE','utf8')}--></body></html>`)
