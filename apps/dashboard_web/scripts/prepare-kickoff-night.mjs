import {extractPdf} from '../../../backend/supabase/functions/knowledge-source-check/extraction.mjs'
import {getDocumentProxy} from 'unpdf'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const [, ,pdf,out,revision]=process.argv
if(!revision)throw Error('Expected manual.pdf local-index.json revision')
const data=readFileSync(pdf)
const index=await extractPdf(new Uint8Array(data),getDocumentProxy)
if(index.nextPage<=index.pages)throw Error('Incomplete document. Review manually.')
writeFileSync(out,JSON.stringify({revision,sha256:createHash('sha256').update(data).digest('hex'),...index}),{flag:'wx'})
console.log('Local review only:',index.pages,'pages,',index.chunks.length,'chunks')
