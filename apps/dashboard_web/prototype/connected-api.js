export const useLocalization=()=>({language:'he',pick:(en,he)=>he})
export const useMemberAuth=()=>({profile:{role:window.role==='systems'?'member':window.role,id:'q',active:true}})
export const useAccessControl=()=>({can:()=>window.role==='team_leader'})
export const memberTeams=()=>['מכניקה']
export const startQaTest=noop,endQaTest=noop,returnToAdminLocally=noop
function noop(){}
export const supabase={storage:{from:()=>({download:async()=>({data:new Blob([Uint8Array.from(atob(G3BIN),c=>c.charCodeAt(0))])})})},
rpc:async(n,v)=>{
 if(n==='save_robot_build_subsystem'&&window.role==='team_leader'){
 const db=window.db
 db.robot_build_subsystems=db.robot_build_subsystems.filter(r=>r.id!==v.p_subsystem).concat({id:v.p_subsystem,project_id:v.p_project,name:v.p_name,description:v.p_description,revision:v.p_expected+1})
 db.robot_build_subsystem_tasks=db.robot_build_subsystem_tasks.filter(x=>x.subsystem_id!==v.p_subsystem).concat(v.p_tasks.map(task_id=>({subsystem_id:v.p_subsystem,task_id})))
 return {data:true}}
 return {data:n==='studio_source_access'||n.includes('lease')}
},
from(table){
 const db=window.db
 let rows=table==='season_duties'?(window.role==='systems'?[{duty:'systems',member_id:'q',yr:2027,project_id:'p'}]:[]):db[table]||[]
 const select=(k,v)=>{rows=rows.filter(r=>(k==='document->>projectId'?r.document.projectId:r[k])===v)}
 return {select(){return this},eq(k,v){select(k,v);return this},is(k,v){select(k,v);return this},neq(k,v){rows=rows.filter(r=>r[k]!==v);return this},in(k,v){rows=rows.filter(r=>v.includes(k==='document->>projectId'?r.document.projectId:r[k]));return this},lt(){return this},gte(){return this},order(){return this},range(a,b){return {data:rows.slice(a,b+1)}},single(){return {data:rows[0]}},maybeSingle(){return this.single()},then(r){r({data:rows})},insert(x){if(table!=='season_changes'||window.role!=='systems'||x.revision!==db.season_current[0].revision+1)throw Error('denied');rows=db.season_current=[x];return this}}
}}
