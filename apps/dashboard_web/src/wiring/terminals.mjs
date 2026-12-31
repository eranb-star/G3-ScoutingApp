// Signal labels only. Never infer physical pin numbers or orientation from wire colour.
export function terminals(n,a,b){
 if(n.type==='can')return ['H','L'].map((line,i)=>[a,b].map(d=>(d.key==='systemcore'?'S0 pin '+(i+1)+' · ':'')+'CAN '+line))
 if(n.type==='negative')return [['SB50 −','PDH MAIN −']]
 if(n.type==='feed')return a.id==='bat'?[['BAT +','SB50 +'],['BAT −','SB50 −']]:a.id==='sb'?[['SB50 +','BAT']]:[['AUX','PDH MAIN +']]
 if(n.type==='power'){
  const ports={systemcore:['PWR 3 +','PWR 4 −'],vh2:['DC +','DC −'],imu:['Vdd','Ground'],led:['+VIN','−VIN'],range:['V+','V−'],di:['V+','V−'],vrm:['VIN +','VIN −'],encoder:['Vdd','GND']}
  const labels=ports[b.key]||['+','−']
  return labels.map((v,i)=>['CH '+b.ch+(i?' −':' +'),v])
 }
 if(b.key==='bus')return [['USB host','USB-C · data cable']]
 if(b.key==='limit')return [['DIO '+b.dio+' · GND','COM'],['DIO '+b.dio+' · S','NO / NC ?']]
 if(b.key==='beam')return [['Supply ?','VCC'],['Ground ?','GND'],...b.emitter?[]:[['DIO '+b.dio+' · S','OUT · pull-up ?']]]
 if(a.key==='systemcore'&&b.key==='rsl')return [['2 · 10 V nominal','RSL + · verify current'],['1 · GND','RSL −']]
 if(b.key==='rsl')return [['RSL · supply','am-3583 · verify marking'],['RSL · return','am-3583 · verify marking']]
 return [[a.key==='vh2'&&['AUX1','AUX2'].includes(n.tag)?n.tag+' · Ethernet':'RJ45 · Ethernet',b.id==='radio'?(b.key==='vh2'?'ROBOT':'RIO'):'RJ45 · no PoE']]
}
export function validatePins(row){
 const pins=row.data.pins||[]
 const seen=[new Set(),new Set()]
 const errors=[]
 for(let i=0;i<row.pins.length;i++){
  for(const j of [0,1]){
   const value=pins[i]?.[j]?.trim().toUpperCase()
   if(!value)errors.push('חסרים סימוני הדקים בפועל')
   else if(seen[j].has(value))errors.push('אותו הדק רשום פעמיים באותו צד')
   else seen[j].add(value)
  }
 }
 if(!row.data.pinReview)errors.push('נדרש אימות ידני של הכיוון והמיפוי מול הדגם')
 return [...new Set(errors)]
}
