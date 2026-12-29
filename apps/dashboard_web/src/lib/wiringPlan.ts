export type Device={id:string,label:string,asset:string,x:number,y:number,w:number,h:number,can:string,network:string,power:boolean,volts?:number,amps?:number,limit?:number,zone?:boolean}
export type Wire={id:string,a:string,b:string,out:string,input:string,kind:string,note:string,checked:boolean,volts?:number,limit?:number}
export type Layout={width:number,height:number,devices:Device[],wires:Wire[],gap:number}
export const empty:Layout={devices:[],wires:[],width:0,height:0,gap:0}
export function checkLayout(l:Layout,p:(a:string,b:string)=>string){
 const errors:string[]=[],ports=new Set<string>(),assets=new Set<string>(),ids=new Set<string>()
 if(!l.width||!l.height)errors.push(p('Enter measured panel size','יש להזין מידות לוח מדודות'))
 for(const w of l.wires){
  if(w.a===w.b||![w.a,w.b].every(id=>l.devices.some(d=>d.id===id)))errors.push(p('Invalid endpoint','חיבור לא תקין'))
  for(const [id,port] of [[w.a,w.out],[w.b,w.input]]){
   const key=id+'/'+port.trim().toLowerCase()
   if(ports.has(key)||!port.trim())errors.push(p('Check port','בדקו יציאה')+' '+port)
   ports.add(key)
  }
 }
 for(const [i,d] of l.devices.entries()){
  const warn=(en:string,he:string)=>errors.push(d.label+' · '+p(en,he))
  if(!d.w||!d.h)warn('Dimensions needed','חסרות מידות')
  if(d.x<0||d.y<0||d.x+d.w>l.width||d.y+d.h>l.height)warn('Outside panel','חריגה מהלוח')
  if(d.power&&!l.wires.some(w=>w.b===d.id&&w.kind==='Power'))warn('Missing supply','חסרה הזנה')
  const incoming=l.wires.filter(w=>w.kind==='Power'&&w.b===d.id)
  if(incoming.length>1)warn('Review multiple supplies','בדקו הזנות מרובות')
  for(const wire of incoming){
   if(!wire.volts||!d.volts)warn('Verify rated and supplied voltages','חסרים נתוני מתח לבדיקה')
   else if(wire.volts!==d.volts)warn('Voltage mismatch','אי התאמה במתח')
   if(!wire.limit||!d.amps)warn('Current data incomplete','נתוני זרם חסרים')
   else if(d.amps>wire.limit)warn('Expected load above entered limit','עומס צפוי מעל המגבלה שהוזנה')
  }
  const consumers=l.wires.filter(w=>w.kind==='Power'&&w.a===d.id).map(w=>l.devices.find(x=>x.id===w.b))
  if(consumers.length){
   if(!d.limit||consumers.some(x=>!x?.amps))warn('Incomplete distribution budget','חסרים נתונים לתקציב זרם')
   else if(consumers.reduce((s,x)=>s+Number(x?.amps),0)>d.limit)warn('Combined load exceeds distribution budget','העומס הכולל חורג מתקציב החלוקה')
  }
  if(d.asset&&assets.has(d.asset))warn('Repeated inventory item','רכיב מלאי כפול')
  assets.add(d.asset)
  if(d.can!==''){
   const key=d.network.trim().toLowerCase()+'/'+Number(d.can)
   if(!d.network.trim()||ids.has(key))warn('Check CAN scope and ID','בדקו רשת ומזהה CAN')
   ids.add(key)
  }
  for(const a of l.devices.slice(0,i))if(a.x<d.x+d.w+l.gap&&d.x<a.x+a.w+l.gap&&a.y<d.y+d.h+l.gap&&d.y<a.y+a.h+l.gap)warn('Clearance with '+a.label,'מרווח מול '+a.label)
 }
 return errors
}
