// The planner emits directed CAN links, not address order.
export function connectionIndex(rows,by){
 const cards=new Map()
 for(const d of Object.values(by)){
  if(d.key==='module'||d.key==='frame')continue
  cards.set(d.id,{d,links:[],previous:null,next:null,position:null,channel:null,shared:[]})
 }
 const channels=new Map()
 for(const row of rows){
  const left=cards.get(row.a),right=cards.get(row.b)
  left?.links.push(row)
  right?.links.push(row)
  if(row.layer==='can'&&left&&right){
   left.next=right.d
   right.previous=left.d
  }
  if(row.type==='power'&&row.a==='pdh'&&right){
   const ch=right.d.encoderTap?by[right.d.encoderTap]?.ch:right.d.ch
   if(Number.isInteger(ch)){
    right.channel=ch
    if(!channels.has(ch))channels.set(ch,[])
    channels.get(ch).push(right)
   }
  }
 }
 for(const group of channels.values())for(const card of group)card.shared=group.filter(c=>c!==card).map(c=>c.d)
 let pos=1,cursor=cards.get('rio')
 while(cursor&&cursor.position===null&&(cursor.previous||cursor.next)){
  cursor.position=pos++
  cursor=cards.get(cursor.next?.id)
 }
 return cards
}
export const deviceName=d=>d.label.replace(/ · הסתעפות E[A-Z]+$/,'').replace(/\b(FR|FL|BR|BL)\b/g,k=>({FR:'קדמי ימני',FL:'קדמי שמאלי',BR:'אחורי ימני',BL:'אחורי שמאלי'})[k])
export function listConnections(cards,layer,search){
 const q=search.trim().toLowerCase()
 const exact=q.match(/^(pdh|can|תחנה)\s*(?:id\s*)?(\d+)$/)
 const result=[...cards.values()].filter(c=>{
  if(layer!=='all'&&!c.links.some(r=>r.layer===layer))return false
  if(exact)return ({pdh:c.channel,can:c.d.can,תחנה:c.position})[exact[1]]===Number(exact[2])
  return [c.d.label,deviceName(c.d),c.d.key,c.d.id,c.channel,c.d.can].join(' ').toLowerCase().includes(q)
 })
 if(layer==='can')result.sort((a,b)=>(a.position??Infinity)-(b.position??Infinity))
 if(layer==='power')result.sort((a,b)=>(a.channel??-1)-(b.channel??-1))
 return result
}
