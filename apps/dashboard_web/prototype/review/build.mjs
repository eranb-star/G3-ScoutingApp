import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),es=createRequire(require.resolve('vite'))('esbuild')
const dir='../../../g3-lab.local/'
const {outputFiles}=await es.build({entryPoints:['prototype/review/demo.jsx'],outdir:'out',bundle:true,write:false,minify:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}})
const pack=Object.assign({},...['models','catalog'].map(f=>JSON.parse(fs.readFileSync(dir+f+'.json'))))
const src=ext=>outputFiles.find(f=>f.path.endsWith(ext)).text
const html=`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data: blob:; connect-src 'none'"><title>G3 • 6740 | Engineering review</title><style>${src('.css')}</style><body><div id="root"></div><script>const G3MESH=${JSON.stringify(pack)};${src('.js').replace(/<\/script/gi,'<\\/script')}</script><!--${['three','react','react-dom','scheduler'].map(d=>fs.readFileSync(new URL('file:///'+(d==='scheduler'?createRequire(require.resolve('react-dom')).resolve(d+'/package.json'):process.cwd()+'/node_modules/'+d+'/package.json').replace(/\\/g,'/').replace('package.json','LICENSE')),'utf8')).join('\n')}--></body></html>`
fs.writeFileSync(dir+'G3-Review.html',html)
console.log('G3-Review.html',html.length)
