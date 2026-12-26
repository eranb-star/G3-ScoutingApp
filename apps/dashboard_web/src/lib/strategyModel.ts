import {estimate} from './kickoffNight'
import {drillScore} from './rebuiltDrill'

export const defaults={
 action:'',accuracyLoss:0,name:'',source:0,ref:'',parent:'',trial:'',seconds:0,delay:0,endTime:0,cycle:0,success:0,units:1,points:0,
 cap:0,auto:0,end:0,endRate:0,reliability:100,penalty:0,
 weight:0,cost:0,days:0,weightLimit:0,budget:0,deadline:0,legal:0,
 mateEnd:0,mate2End:0,oppExtra:0,autoClimbs:0,mates:0,mate2:0,enemy:0,enemy2:0,enemy3:0,allyRate:100,enemyRate:100,
 defense:0,stock:0,playoff:0,level:0,threshold:0,win:0,tie:0,award:0,effort:1
}
export type Model=typeof defaults
export type Metric=Exclude<keyof Model,'action'|'name'|'ref'|'parent'|'trial'>
const ranges:Partial<Record<Metric,number>>={accuracyLoss:100,source:3,success:100,reliability:100,endRate:100,allyRate:100,enemyRate:100,level:2,autoClimbs:2,legal:2,playoff:1,effort:5,units:1000,seconds:1000}
export function valid(a:Model){
 return Object.keys(defaults).every(k=>{
 const v=a[k as keyof Model]
 if(typeof defaults[k as keyof Model]==='string')return typeof v==='string'&&v.length<=(k==='ref'?240:80)
 return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=(ranges[k as Metric]??100000)&&
 (!['source','units','cap','level','autoClimbs','legal','playoff','stock','effort'].includes(k)||Number.isInteger(v))
 })&&a.accuracyLoss<=a.success&&a.cycle>=0.1&&a.units>=1&&a.effort>=1&&a.seconds>0&&a.delay+a.endTime+a.defense<=a.seconds&&a.seconds>=1&&[a.mates,a.mate2,a.enemy,a.enemy2,a.enemy3].every(Number.isInteger)
}
export function parseModel(text:string):Model|null{
 try{
 const data={action:'',accuracyLoss:0,...JSON.parse(text)}
 if(!data||typeof data!=='object'||!valid(data)||!data.name.trim()||!data.ref.trim())return null
 return Object.fromEntries(Object.keys(defaults).map(k=>[k,data[k]])) as Model
 }catch{return null}
}
export function example(i:number):Model{
 return {...defaults,name:['A','B','C'][i],ref:'REBUILT §6.5 · G3 demo',seconds:80,cycle:[10,12,8][i],units:[18,24,12][i],success:[70,85,90][i],points:1,endTime:10,end:20,endRate:80,reliability:[80,95,98][i],mates:50,mate2:30,enemy:55,enemy2:55,enemy3:50,allyRate:90,enemyRate:90,days:[42,36,30][i],deadline:40}
}
export const round=(n:number)=>Math.round(n*100)/100
export const accuracy=(a:Model)=>a.success-a.accuracyLoss
export function forecast(a:Model){
 const lost=a.delay+a.endTime+a.defense
 const cycles=estimate(a.seconds,a.cycle,a.success,a.points,0,lost,0)?.attempts??0
 const shots=Math.min(cycles*a.units,a.cap||Infinity)
 const drive=shots*accuracy(a)/100*a.points
 const gross=a.auto+drive+a.end*a.endRate/100
 return {cycles,shots,drive:round(drive),score:round(gross*a.reliability/100-a.penalty),rate:round(drive/Math.max(.1,a.seconds-lost))}
}
export function pressureCost(a:Model){
 const clear=forecast({...a,defense:0,accuracyLoss:0}), defended=forecast(a)
 return {clear,defended,cycles:clear.cycles-defended.cycles,points:round(clear.score-defended.score)}
}
export function improvements(a:Model){
 const base=forecast(a).score
 return [{cycle:Math.max(.1,a.cycle*.9)},{success:Math.min(100,a.success+5)},{delay:Math.max(0,a.delay-2)},{reliability:Math.min(100,a.reliability+5)},{endRate:Math.min(100,a.endRate+10)}]
 .map((diff,i)=>({i,gain:round(forecast({...a,...diff}).score-base)})).sort((x,y)=>y.gain-x.gain)
}
export function crossover(a:Model,goal:number){
 const f=forecast(a)
 if(!a.reliability||!a.points||!f.shots)return null
 return round(a.accuracyLoss+Math.max(0,Math.ceil(((goal+a.penalty)*100/a.reliability-a.auto-a.end*a.endRate/100)*10000/(f.shots*a.points)-1e-8)/100))
}
// Partner slots describe successful units (including auto) when available. Their auto and end scores
// are excluded. Sample each slot once per match. Shared caps apply before scoring.
export function simulate(a:Model,practice:boolean){
 let seed=6740
 const chance=(pct:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296<pct/100}
 if(!valid(a)||forecast(a).shots>10000)return null
 const f=forecast(a),scores:number[]=[]
 let wins=0,ties=0,rp=0,bonuses=0,margin=0
 const n=1000,cap=a.stock||Infinity
 const known=practice?a.points===1&&Number.isInteger(a.auto)&&[a.end,a.mateEnd,a.mate2End].every(n=>[0,10,20,30].includes(n))&&Number.isInteger(a.penalty+a.oppExtra):a.threshold>0&&a.award>0&&a.win>0
 for(let i=0;i<n;i++){
 const online=chance(a.reliability)
 let hits=0
 if(online)for(let j=0;j<f.shots;j++)if(chance(accuracy(a)))hits++
 const end=online&&chance(a.endRate)?a.end:0
 const slot=(v:number,p:number)=>chance(p)?v:0
 const one=chance(a.allyRate),two=chance(a.allyRate)
 const finishes=[end,one?a.mateEnd:0,two?a.mate2End:0]
 const fuel=Math.min(cap,hits+(one?a.mates:0)+(two?a.mate2:0))
 const opp=Math.min(cap,slot(a.enemy,a.enemyRate)+slot(a.enemy2,a.enemyRate)+slot(a.enemy3,a.enemyRate))
 const auto=online?a.auto:0
 const us=round(fuel*a.points+finishes.reduce((sum,n)=>sum+n,0)+auto+(practice?15*a.autoClimbs:0)),them=round(opp*a.points+a.penalty+a.oppExtra)
 scores.push(us);margin+=us-them
 if(us>them)wins++
 if(us===them)ties++
 if(known&&!a.playoff){
 const d=practice?drillScore([fuel+auto,a.autoClimbs,...[10,20,30].map(n=>finishes.filter(v=>v===n).length),0,them,0],a.level):null
 if(practice&&!d)return null
 const bonus=d?d.bonus:Number(fuel>=a.threshold)*a.award
 bonuses+=Number(bonus>0)
 rp+=d?d.rp:bonus+(us>them?a.win:us===them?a.tie:0)
 }
 }
 scores.sort((x,y)=>x-y)
 return {low:scores[99],high:scores[899],win:wins/10,tie:ties/10,margin:round(margin/n),rp:known&&!a.playoff?round(rp/n):null,bonus:bonuses/10}
}
export function balanced(ids:string[],count:number){
 const unique=[...new Set(ids)]
 return Array.from({length:Math.min(unique.length,Math.max(0,Math.floor(count)))},(_,i)=>unique.filter((_,j)=>j%count===i))
}
