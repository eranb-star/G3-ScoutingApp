import {parseSeasonPackage,type SeasonPackage} from './seasonPackage';
export type Slide={en:string;he:string;ref:string;page:number;state:string;owner:string;notes:string};
export function summaryParts(text:string){
 return text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
  const i=line.indexOf(' · ')
  return i<0?{title:'',body:line}:{title:line.slice(0,i).trim(),body:line.slice(i+3).trim()}
 })
}
// Check new publications only. Older packages and unfinished drafts must remain readable.
export function summaryIssues(game:Game){
 const issues:string[]=[]
 game.slides.forEach((slide,i)=>{
  if(slide.state==='open'){
   if(slide.he.trim()||slide.en.trim())issues.push(String(i+1)+' (draft)')
   return
  }
  for(const language of ['he','en'] as const){
   const parts=summaryParts(slide[language])
   const script=language==='he'?/[א-ת]/g:/[a-z]/gi
   const distinct=(values:string[])=>new Set(values.map(x=>x.toLowerCase().replace(/\s+/g,' '))).size
   if(parts.length!==3||distinct(parts.map(x=>x.title))!==3||distinct(parts.map(x=>x.body))!==3||
    parts.some(x=>x.title.length<2||x.body.length<35||(x.body.match(script)?.length??0)<15)||
    parts.reduce((sum,x)=>sum+x.body.length,0)<(language==='he'?300:360))issues.push(String(i+1)+' ('+language.toUpperCase()+')')
  }
 })
 return issues
}
export type Game={season:number;revision:string;manual:string;video:string;slides:Slide[];geometry?:SeasonPackage};
export const gameId='00000000-0000-0000-0000-000000002027';
export const chapters=[
 ['Welcome','פתיחת העונה'],['Game animation','סרטון המשחק'],['Objective','מטרת המשחק'],['Field','המגרש'],['Elements and zones','אלמנטים ואזורים'],['Match flow','מבנה המשחק'],['Autonomous','אוטונומי'],['Driver control','נהיגה'],['Endgame','שלב הסיום'],['Scoring and RP','ניקוד ונקודות דירוג'],['Fouls and defense','עבירות והגנה'],['Robot limits','מגבלות הרובוט'],['Strategy','אסטרטגיה'],['Questions and next steps','שאלות והמשך עבודה']];
export const template=(season=2027):Game=>({season,revision:'draft-1',manual:'https://www.firstinspires.org/resources/library/frc/season-materials',video:'https://www.firstinspires.org/programs/frc/game-and-season',slides:chapters.map(()=>({en:'',he:'',ref:'',page:0,state:'open',owner:'',notes:''}))});
export function parseGame(input:unknown):Game{
 const v=input as Game;
 const check=(s:string)=>typeof s==='string'&&s.length<=2400;
 const safe=(s:string)=>{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&check(s)};
 if(!v||![2026,2027].includes(v.season)||!check(v.revision)||!v.revision.trim()||!safe(v.manual)||!safe(v.video)||!Array.isArray(v.slides)||v.slides.length!==chapters.length)throw Error('Invalid package');
 for(const s of v.slides){
 if(!s||![s.he,s.en,s.notes,s.owner,s.ref,s.state].every(check)||!['official','summary','interpretation','strategy','open'].includes(s.state)||!Number.isInteger(s.page)||s.page<0||s.page>5000)throw Error('Invalid slide');
 if(s.state!=='open'&&(!s.he.trim()||!s.en.trim()||!s.ref.trim()||(['official','summary'].includes(s.state)&&!s.page)))throw Error('Provide both languages, reference and manual page');
 }
 const geometry=v.geometry?parseSeasonPackage(v.geometry):undefined;
 if(geometry&&(geometry.season!==v.season||geometry.revision!==v.revision))throw Error('Geometry revision mismatch');
 if(new Blob([JSON.stringify(v)]).size>225000)throw Error('Package too large');
 return {...v,geometry}
}
export function estimate(seconds:number,cycle:number,accuracy:number,points:number,bonus:number,delay:number,cap:number){
 if(![seconds,cycle,accuracy,points,bonus,delay,cap].every(n=>Number.isFinite(n)&&n>=0&&n<=100000)||cycle<.1||seconds<=0||accuracy>100||!Number.isInteger(cap))return null;
 const attempts=Math.min(cap||Infinity,Math.floor(Math.max(0,seconds-delay)/cycle));
 return {attempts,score:Math.round((attempts*accuracy/100*points+bonus)*100)/100}
}
export function weighted(values:number[],weights:number[]){
 const sum=weights.reduce((a,b)=>a+b,0);
 if(!values.length||!sum||weights.length!==values.length||[...values,...weights].some(n=>!Number.isFinite(n)||n<0||n>10))return null;
 return Math.round(values.reduce((a,b,i)=>a+b*weights[i],0)*100/sum)/100
}
export function download(name:string,content:string,type='application/json'){
 const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
export function offlineDeck(game:Game,he:boolean,diagram:string,labels:string[]){
 const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const img=/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(diagram)?'<img src="'+diagram+'">':'';
 return '<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width"><title>G3 6740</title><style>body{margin:0;background:#210e27;color:white;font:clamp(18px,2.4vw,46px) system-ui}section{padding:5vw;min-height:82vh;break-after:page}b{color:#ff92cc}p{white-space:pre-wrap;overflow-wrap:anywhere}img{width:100%;max-height:60vh;object-fit:contain}</style><body dir="'+(he?'rtl':'ltr')+'">'+game.slides.map((s,i)=>'<section><b>G3 · '+game.season+' · '+esc(game.revision)+' · '+(i+1)+'/14 · '+esc(labels[i])+'</b><h1>'+esc(chapters[i][he?1:0])+'</h1>'+(i===3?img:'')+'<p>'+esc((he?s.he:s.en)||'—')+'</p><small>'+esc(s.ref)+' · '+(s.page||'—')+'</small></section>').join('')
}
