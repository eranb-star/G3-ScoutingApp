import {riskLabel} from '../lib/allianceIntel'
import {useState,useMemo} from 'react'
import {useLocalization} from '../lib/localization'
import {accuracy,pressureCost,defaults,example,forecast,improvements,crossover,parseModel,simulate,valid,round,type Model,type Metric} from '../lib/strategyModel'
import {levels} from '../lib/rebuiltDrill'
import type {RecordLine} from '../lib/sessionGuide'
import './strategyLab.css'

export function models(lines:RecordLine[]){
 return lines.flatMap(x=>{const a=x.kind==='model'?parseModel(x.value):null;return a?[{a,x}]:[]})
}
function scoring(a:Model,practice:boolean,he:boolean){
 return practice?(he?'כדורי FUEL':'FUEL'):a.action.trim()||(he?'פעולות ניקוד':'scoring actions')
}
export function experiment(a:Model,he:boolean,practice=false){
 const f=forecast(a)
 return (he?'בדיקת מחזור · ':'Cycle trial · ')+a.name+'\n'+(he?'בצעו 10 חזרות. זמן מחזור ממוצע לכל היותר ':'Run 10 trials. Mean cycle at most ')+a.cycle+'s · '+(he?'הצלחה לפחות ':'minimum success ')+a.success+'% · '+a.units+' '+scoring(a,practice,he)+(he?' למחזור':' per cycle')+' × '+f.cycles+(he?' מחזורים. מדדו תחילה ללא הגנה.':' cycles. Measure without defense first.')+' · '+a.ref
}
export function StrategyLab({storage,lines,practice,version,submit,plan,ready,preview,tests,compare=false,present}:{
 storage:string;lines:RecordLine[];practice:boolean;version:string;submit:(body:string)=>Promise<boolean>;plan?:(line:RecordLine)=>void;ready:boolean;preview:boolean;tests:{id:string;title:string;source?:string}[];compare?:boolean;present?:(text:string)=>void
}){
 const {pick:p}=useLocalization(),he=p('en','he')==='he'
 const key='g3.lab.'+storage
 const initial=()=>practice?example(0):{...defaults}
 const [a,set]=useState<Model>(()=>{try{const v={action:'',accuracyLoss:0,...JSON.parse(localStorage.getItem(key)||'null')};if(v&&Object.keys(defaults).every(k=>typeof v[k]===typeof defaults[k as keyof Model]))return v}catch{}return initial()})
 const [notice,tell]=useState(''),[failed,fail]=useState(false)
 const [tab,go]=useState(compare?2:0)
 const saved=useMemo(()=>models(lines),[lines])
 const local=practice?[0,1,2].map(i=>example(i)):[]
 const ok=valid(a)&&forecast(a).shots<=10000
 const f=forecast(a)
 const unit=scoring(a,practice,he)
 const loss=ok?pressureCost(a):null
 const opponents=a.enemy+a.enemy2+a.enemy3+a.oppExtra>0
 const result=useMemo(()=>ok&&opponents&&tab===1?simulate(a,practice):null,[a,ok,tab,practice,opponents])
 function edit(diff:Partial<Model>){
 const v={...a,...diff};set(v);tell('')
 try{localStorage.setItem(key,JSON.stringify(v,(_,n)=>Number.isNaN(n)?0:n));fail(false)}catch{fail(true)}
 }
 const source=[p('Estimate','הערכה'),p('Rule','חוק'),p('Measured','נמדד'),p('Competition','תחרות')]
 const limits=(v:Model)=>[v.legal===2?p('Illegal','לא חוקי'):v.legal!==1?p('Check rules','בדקו חוקיות'):'',
 ...([[v.weight,v.weightLimit,p('Weight','משקל')],[v.cost,v.budget,p('Cost','עלות')],[v.days,v.deadline,p('Time','זמן')]] as const).map(([n,max,t])=>!max||!n?t+' ?':n>max?t+' ↑':'')].filter(Boolean).join(' · ')
 const fields=(list:[Metric,string,string][])=><div className="lab-grid">{list.map(([k,en,il])=><label key={k}>{p(en,il)}<input type="number" min={0} step="any" value={Number.isNaN(a[k])?'':a[k]} onChange={e=>edit({[k]:e.target.valueAsNumber})}/></label>)}</div>
 const risk=riskLabel(1-a.reliability/100,0)
 const headline=[a.name,a.units+' '+unit+p(' per cycle',' למחזור'),p('Expected net points','צפי נקודות נטו')+' '+f.score,f.cycles+' '+p('cycles','מחזורים'),source[a.source],limits(a)].join(' · ')
 const chart=(v:Model,id='',row?:RecordLine)=>{
 const value=forecast(v),threshold=crossover(a,value.score)
 const test=tests.find(t=>t.source===id&&id)
 return <article key={id||v.name}>{row?.control&&v.trial&&<strong>{p("Measurement accepted by facilitator","מדידה שאושרה בידי מנחה")}</strong>}<strong>{v.name} · {value.score}</strong> <small>{source[v.source]} · {v.ref}</small>
 <p>{value.cycles} × {v.units} {scoring(v,practice,he)} · {round(accuracy(v))}% · {p('Defense','הגנה')} {v.defense}s (−{v.accuracyLoss} {p('pp','נק׳ אחוז')}) · {p('Uptime','אמינות')} {v.reliability}% · {p('Points / s','נק׳ לשנייה')} {value.rate}</p>
 <p dir="auto">{limits(v)}</p>
 {row&&row.version!==version?<strong>{p('Old revision. Recheck before using.','גרסה ישנה. נדרשת בדיקה חוזרת.')}</strong>:<>
 {ok&&threshold!==null&&<small>{p('Base accuracy needed under this pressure','דיוק בסיס שנדרש להשוואת הניקוד תחת ההגנה שהוגדרה')} · {threshold>100?p('Unreachable','לא אפשרי'):threshold+'%'}</small>}
 <div className="night-tools"><button onClick={()=>{edit({...v,parent:id,trial:''});go(0)}}>{p('Try variation','ניסוי שינוי בטיוטה')}</button>
 {row&&plan&&!test&&<button onClick={()=>plan({...row,value:experiment(v,he,practice)})}>{p('Plan a test','תכנון ניסוי')}</button>}</div></>}
 {test&&<p>{test.title} · {p('Report at step 7','דיווח בשלב 7')}</p>}
 {row&&v.parent&&<small>{p('Based on','מבוסס על')} {saved.find(s=>s.x.id===v.parent)?.a.name||'—'} · {v.trial&&tests.find(t=>t.id===v.trial)?.title}</small>}
 </article>}
 const tabs=[p('Robot','רובוט'),p('Alliances','בריתות'),p('Compare','השוואה'),p('Improve','שיפור')]
 return <section className="ko-panel lab">
 <h3>{p('Strategy lab','מעבדת אסטרטגיה')}</h3>
 <p>{practice?p('REBUILT · One cycle covers collection, travel, aiming and shooting at the active HUB. Count FUEL launched, including misses.','מחזור כולל איסוף, נסיעה, כיוון וירי ל־HUB פעיל. ספרו את כל כדורי ה־FUEL שיריתם, כולל החטאות.'):p('Enter one scoring action from the manual. Values are planning assumptions.','הזינו פעולת ניקוד אחת מספר החוקים. המספרים משמשים להערכה בלבד.')}</p>
 <div className="lab-tabs">{tabs.map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>go(i)}>{t}</button>)}</div>
 {tab===0&&<>
 <label>{p('Plan name','שם החלופה')}<input value={a.name} maxLength={80} onChange={e=>edit({name:e.target.value})}/></label>
 {fields([['seconds','Driver window (s), including finish','זמן נהיגה כולל סיום (שניות)'],['cycle','Seconds per cycle','שניות למחזור'],['units',unit+' per cycle',unit+' למחזור'],['success',practice?'FUEL accuracy without defense (%)':'Base success (%)',practice?'דיוק קליעת FUEL ללא הגנה (%)':'הצלחה ללא הגנה (%)'],['points',practice?'Points per FUEL':'Points per success · '+unit,practice?'נקודות לכדור FUEL שנקלע':'נקודות להצלחה · '+unit],['delay','Other lost time, excluding defense (s)',practice?'זמן אבוד כשה־HUB כבוי או בהמתנה, ללא הגנה (שניות)':'עיכובים אחרים ללא הגנה (שניות)']])}
 {!practice&&<label>{p('Scoring action from the manual','שם פעולת הניקוד מספר החוקים')}<input maxLength={60} value={a.action} onChange={e=>edit({action:e.target.value})}/></label>}
 </>}
 {(tab===0||tab===1)&&<section className="lab-defense">
 <h4>{p('Against defense','משחק מול הגנה')}</h4>
 <p>{p('Start with unobstructed cycles. Add only the extra time lost over the whole match.','התחילו ממחזור ללא הגנה. הוסיפו רק זמן שאבד בגלל היריב לאורך המשחק כולו.')}</p>
 {fields([['defense','Time lost to defense (s)','זמן שאבד בגלל הגנה (שניות)'],['accuracyLoss','Accuracy drop (percentage points)','ירידה בדיוק (נקודות אחוז)']])}
 {a.accuracyLoss>a.success?<p role="alert">{p('Drop exceeds base accuracy.','הירידה גדולה מדיוק הבסיס.')}</p>:loss&&<div className="lab-result" aria-live="polite">
 <strong>{p('Expected net points without defense','נקודות נטו צפויות ללא הגנה')} {loss.clear.score} · {p('With defense','מול הגנה')} {loss.defended.score}</strong>
 <span>{p('Lost cycles','מחזורים שאבדו')} {loss.cycles} · {p('Points lost','נקודות שאבדו')} {loss.points} · {p('Accuracy under pressure','דיוק תחת לחץ')} {round(accuracy(a))}%</span></div>}
 <details><summary>{p('How to test defense','איך בודקים הגנה בסדנה?')}</summary>
 <p>{p('Run the same route 10 times clear and 10 times defended. If five detours add 2 s each, enter 10 s. From 80% to 65% enter 15. If already measured under pressure, leave both losses at zero.','בצעו 10 מחזורים באותו מסלול בלי הגנה ועוד 10 מול הגנה. אם חמישה מעקפים מוסיפים שתי שניות כל אחד, הזינו 10 שניות. אם הדיוק יורד מ־80% ל־65%, הזינו 15. אם נתוני הבסיס כבר כוללים הגנה, השאירו את שני השדות באפס.')}</p>
 {practice&&<p>{p('Compare driving over the BUMP ramp with driving under the TRENCH arm. Check for missed active HUB windows and time left for the TOWER.','השוו נסיעה מעל הרמפה (BUMP) לנסיעה מתחת לזרוע (TRENCH). בדקו אם האיחור גורם להחמצת חלון HUB פעיל וכמה זמן נשאר לטיפוס.')}</p>}
 <p>{p('This comparison holds penalties and finish constant. To play defense, save another plan with less scoring time, adjust the affected opponent and include foul risk. Compare alliance margin and ranking bonuses. Verify legal contact and protected zones first.','ההשוואה שומרת על אותם עונשים וסיום. כדי לבחון הגנה שלנו, שמרו חלופה עם פחות זמן לניקוד, עדכנו את תפוקת היריב המושפע והוסיפו סיכון לעבירות. השוו הפרש נקודות ובונוסי דירוג. בדקו קודם כללי מגע ואזורים מוגנים.')}</p>
 </details></section>}
 {tab===0&&<>
 <details><summary>{p(practice?'AUTO, TOWER and reliability':'Auto, finish and reliability',practice?'אוטונומי, טיפוס ואמינות':'אוטונומי, סיום ואמינות')}</summary>
 {fields([['auto',practice?'FUEL scored in AUTO':'Auto points',practice?'כדורי FUEL שנקלעו באוטונומי':'נקודות אוטונומי'],['cap',unit+' attempt cap (0 unlimited)','תקרת ניסיונות · '+unit+' (0 ללא הגבלה)'],['endTime',practice?'TOWER climb (s)':'Finish (s)',practice?'זמן טיפוס על ה־TOWER בשניות':'זמן סיום בשניות'],['end',practice?'TOWER points':'Finish points',practice?'נקודות טיפוס':'נקודות סיום'],['endRate',practice?'Climb success %':'Finish success %',practice?'הצלחה בטיפוס %':'הצלחת סיום %'],['reliability','Robot availability %','אמינות רובוט %'],['penalty','Points ceded','נקודות ליריבה מעבירות']])}</details>
 <details><summary>{p('Build constraints','בדיקת היתכנות בנייה')}</summary>
 <label>{p('Rules check','בדיקת חוקיות')}<select value={a.legal} onChange={e=>edit({legal:+e.target.value})}>{[p('Pending','טרם נבדק'),p('Checked','נבדק ואושר'),p('Fails','חריגה')].map((s,i)=><option key={i} value={i}>{s}</option>)}</select></label>
 {fields([['weight','Weight kg','משקל בק״ג'],['weightLimit','Max kg','מגבלת משקל'],['cost','Cost ₪','עלות ₪'],['budget','Budget ₪','תקציב ₪'],['days','Build days','ימי בנייה'],['deadline','Available days','ימים זמינים']])}
 <p>{p('Include sourcing, machining, software, integration and driver practice. 0 means unknown.','הביאו בחשבון רכש, ייצור, תוכנה, אינטגרציה ואימונים. 0 מסמן נתון חסר.')}</p></details>
 </>}
 {tab===1&&<>
 <p>{p('3 vs 3 · Enter successful attempts for each other robot including AUTO. Add finish points separately.','3 מול 3 · הזינו לכל שותף ויריב את מספר ההצלחות כולל אוטונומי. הזינו נקודות סיום בנפרד.')} <b>{unit}</b></p>
 <label>{p('Stage','שלב')}<select value={a.playoff} onChange={e=>edit({playoff:+e.target.value})}><option value="0">{p('Qualifications','מוקדמות')}</option><option value="1">{p('Playoffs','פלייאוף')}</option></select></label>
 {fields([['mates','Partner 1','שותף 1'],['mate2','Partner 2','שותף 2'],['enemy','Opponent 1','יריב 1'],['enemy2','Opponent 2','יריב 2'],['enemy3','Opponent 3','יריב 3'],['allyRate','Partner availability %','זמינות כל שותף %'],['enemyRate','Opponent availability %','זמינות כל יריב %'],['stock',unit+' per alliance (0 unlimited)','תקרת '+unit+' לברית (0 ללא הגבלה)']])}
 {fields([['mateEnd','Partner 1 finish','סיום שותף 1'],['mate2End','Partner 2 finish','סיום שותף 2'],['oppExtra','Opposition extra points including climbs','נקודות יריבה נוספות כולל טיפוס']])}
 {practice&&<>{fields([['autoClimbs','Alliance auto climbs (0–2)','טיפוסי אוטונומי לברית (0–2)']])}<p>{p('Use 1 point per FUEL. Enter only FUEL for our auto. Each finish is 0, 10, 20 or 30 points.','הזינו נקודה לכדור FUEL. באוטונומי שלנו הזינו רק כדורים שנספרו. סיום לכל רובוט שווה 0, 10, 20 או 30 נקודות.')}</p></>}
 {!a.playoff&&(practice?<label>{p('Practice FUEL thresholds','ספי FUEL בתרגול')}<select value={a.level} onChange={e=>edit({level:+e.target.value})}>{levels.map((l,i)=><option key={i} value={i}>{l.join(' / ')}</option>)}</select></label>:<details><summary>{p('Model one bonus · check the manual first','מודל לבונוס אחד · אמתו מול ספר החוקים')}</summary>{fields([['threshold','Bonus threshold · '+unit,'סף בונוס · '+unit],['award','Bonus RP','בונוס RP'],['win','Win RP','ניצחון RP'],['tie','Tie RP','תיקו RP']])}</details>)}
 {!opponents&&<p role="status">{p('Add opponent output before comparing wins.','הזינו נתוני יריבה כדי להשוות סיכויי ניצחון.')}</p>}
 {result&&<div className="lab-result"><b>{p('Simulated wins','ניצחונות בסימולציה')} {result.win}% · {p('Ties','תיקו')} {result.tie}%</b>
 <span>{p('Alliance P10–P90','ניקוד הברית באחוזונים 10–90')} {result.low}–{result.high} · Δ {result.margin}</span>
 {!a.playoff&&<span>{result.rp===null?p('RP unavailable for these inputs','אין חישוב RP לנתונים אלה'):'RP '+result.rp+' · '+p('Bonus','בונוס')+' '+result.bonus+'%'}</span>}</div>}
 <small>{p('1,000 synthetic trials, independent outcomes. No live scouting or calibrated win probability.','1,000 הרצות מדומות עם תוצאות בלתי תלויות. ללא נתוני סקאוטינג חיים. התוצאה אינה תחזית מאומתת.')}</small></>}
 {tab===2&&<>{notice&&<small role="status">{notice}</small>}<p>{p('Try a variation, then save it as a separate version. ↑ exceeds a limit, ? needs verification.','נסו שינוי ושמרו גרסה נפרדת. ↑ מציין חריגה, ? מציין נתון חסר.')}</p>
 {!saved.length&&!practice&&<p>{p('Save your first plan under Robot.','שמרו חלופה ראשונה בלשונית רובוט.')}</p>}
 {saved.map(({a,x})=>chart(a,x.id,x))}
 {practice&&<details open={!saved.length}><summary>{p('Example designs','דוגמאות לתרגול')}</summary>{local.map(m=>chart(m))}</details>}</>}
 {tab===3&&ok&&<><p>{p('Change one variable at a time. Estimate effort in days to prioritize a test.','שינוי אחד בכל פעם. העריכו כמה ימי עבודה נדרשים לכל שיפור.')}</p>
 <Opportunities a={a}/></>}
 {ok?<div className="lab-result"><strong>{p('Expected net points','צפי נקודות נטו')} · {f.score}</strong>
 <span>{f.cycles} {p('cycles','מחזורים')} · {f.shots} {practice?p('FUEL launched','כדורי FUEL שנורו'):unit} · {f.rate} {p('driver points/s','נק׳ לשניית נהיגה')}</span>
 <div className="lab-bar" aria-hidden>{[a.delay+a.defense,a.seconds-a.delay-a.defense-a.endTime,a.endTime].map((v,i)=><i key={i} style={{flex:v}}/>)}</div>
 <small>{p('Blocked → scoring → finish (s)','עיכוב ← ניקוד ← סיום (שניות)')} · {a.delay+a.defense} / {round(a.seconds-a.delay-a.defense-a.endTime)} / {a.endTime}</small>
 <span>{limits(a)}</span><small>{p('Availability risk','סיכון להשבתה')} · {risk==='HIGH'?p('High','גבוה'):risk==='MED'?p('Medium','בינוני'):p('Low','נמוך')}</small>{present&&<button onClick={()=>present(headline)}>{p('Show estimate to audience','הצגת האומדן לקהל')}</button>}</div>:<p role="alert">{p('Check window (1–1000 s), delays, finish, cycle ≥0.1 s, whole attempts per cycle, percentages and maximum 10,000 attempts.','בדקו זמן נהיגה, עיכובים, זמן סיום, מחזור של 0.1 שניות לפחות, מספר ניסיונות שלם למחזור, אחוזים ועד 10,000 ניסיונות.')}</p>}
 {tab!==2&&<><label>{p('Basis for this plan','על מה מבוססת החלופה?')}<select value={a.source} onChange={e=>edit({source:+e.target.value})}>{source.map((t,i)=><option key={i} value={i}>{t}</option>)}</select></label>
 <label>{p('Reference, assumptions and risks','מקור, הנחות וסיכונים')}<input maxLength={240} value={a.ref} onChange={e=>edit({ref:e.target.value})}/></label>
 {tests.length>0&&<label>{p('Use a test report','בדיקה לפי ניסוי')}<select value={a.trial} onChange={e=>{const trial=e.target.value;edit({trial,parent:tests.find(t=>t.id===trial)?.source||a.parent})}}><option value="">—</option>{tests.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>}
 {a.trial&&<p>{lines.find(x=>x.target===a.trial&&x.kind==='report')?.value||p('Waiting for a report','ממתינים לדיווח')} · {p('Verify and enter the measured values before sharing.','אמתו והזינו את המדידות לפני שיתוף.')}</p>}
 <button disabled={!ready||!ok||!a.name.trim()||!a.ref.trim()||saved.some(x=>x.x.version===version&&JSON.stringify(x.a)===JSON.stringify(a))} onClick={async()=>{if(await submit(JSON.stringify(a))){go(2);tell(preview?p('Added privately','נוסף אישית'):p('Sent to sync queue','הועבר לסנכרון'))}}}>{preview?p('Compare privately','השוואה אישית'):p('Share a new version','שיתוף גרסה חדשה')}</button>
 <small role="status">{notice||(failed?p('Local storage failed','השמירה המקומית נכשלה'):p('Edits stay on this device. Enter a name and source to share.','עריכות נשמרות במכשיר. לשיתוף מלאו שם ומקור.'))}</small></>}
 </section>
}
function Opportunities({a}:{a:Model}){
 const {pick:p}=useLocalization()
 const [days,set]=useState([1,1,1,1,1])
 const names=[p('Cycle −10%','מחזור קצר ב־10%'),p('Accuracy +5 pp','דיוק +5 נק׳ אחוז'),p('Save 2 s','חיסכון של 2 שניות'),p('Availability +5 pp','אמינות +5 נק׳ אחוז'),p('Finish +10 pp','הצלחת סיום +10 נק׳ אחוז')]
 return <>{improvements(a).sort((x,y)=>y.gain/days[y.i]-x.gain/days[x.i]).map(({i,gain})=><article key={i}><b>{names[i]} · +{gain}</b>
 <label>{p('Days','ימים')}<input type="number" min={1} max={365} value={days[i]} onChange={e=>{const v=+e.target.value;set(days.map((d,j)=>j===i?Math.min(365,Math.max(1,v)):d))}}/></label>
 <small>{round(gain/days[i])} {p('points per workday','נקודות ליום עבודה')}</small></article>)}</>
}

// Reports remain ordinary work-item reports so existing history and permissions apply.
export function Measurement({practice,lines,source,target,version,lead,submit,disabled,canReport}:{practice:boolean;lines:RecordLine[];source?:string;target:string;version:string;lead:boolean;disabled:boolean;canReport:boolean;submit:(kind:string,body:string)=>Promise<boolean>}){
 const {pick:p}=useLocalization()
 const original=models(lines).find(m=>m.x.id===source)
 const [cycle,time]=useState(0),[hits,hit]=useState(0),[shots,shot]=useState(0)
 if(!original)return null
 const {a,x}=original
 const reports=lines.filter(l=>l.kind==='report'&&l.target===target&&l.version===version&&l.value.startsWith('Δ · '))
 const pct=round(100*hits/shots)
 const accepted=lines.find(l=>l.kind==='model'&&l.control&&parseModel(l.value)?.trial===target&&l.version===version)
 return <article className="lab">
 <p>{p('Reference case','חלופת בסיס')} · {a.name} · {forecast(a).score}</p>
 {x.version!==version?<b>{p('Recheck against this revision before measuring','בדקו התאמה לגרסה החדשה לפני המדידה')}</b>:<>
 {canReport&&<details><summary>{p('Report measured cycle and accuracy','דיווח זמן מחזור ודיוק שנמדדו')}</summary>
 <p>{scoring(a,practice,p('en','he')==='he')} · {p('Use unobstructed trials. Defense is applied separately.','דווחו על מדידות ללא הגנה. השפעת ההגנה מחושבת בנפרד.')}</p>
 <div className="lab-grid">{[p('Mean cycle (s)','מחזור ממוצע בשניות'),practice?p('FUEL scored','כדורי FUEL שנקלעו'):p('Successes','הצלחות'),practice?p('FUEL launched','כדורי FUEL שנורו'):p('Total attempts','סך ניסיונות')].map((l,i)=><label key={i}>{l}<input type="number" min="0" step={i?1:.1} onChange={e=>[time,hit,shot][i](e.target.valueAsNumber)}/></label>)}</div>
 <button disabled={disabled||!Number.isInteger(shots)||!Number.isInteger(hits)||hits<0||hits>shots||shots<1||!valid({...a,cycle,success:pct})} onClick={()=>submit('report',['Δ',cycle,pct,hits,shots].join(' · '))}>{p('Report for review','שליחת מדידה לבדיקה')}</button></details>}
 {reports.map(r=>{
 const [,seconds,rate,n,total]=r.value.split(' · ').map(Number)
 const next={...a,cycle:seconds,success:rate,source:2,trial:target,parent:x.id,ref:(r.id+' · '+a.ref).slice(0,240)}
 if(!valid(next)||!Number.isInteger(n)||!Number.isInteger(total)||!total||n<0||n>total||round(100*n/total)!==rate)return null
 const already=accepted&&parseModel(accepted.value)?.ref.startsWith(r.id+' · ')
 return <div key={r.id}><b>{seconds}s · {n}/{total} · {rate}% · {p('Revised score','ניקוד מעודכן')} {forecast(next).score}</b>
 {lead&&!already&&<button disabled={disabled} onClick={()=>submit('model',JSON.stringify(next))}>{p('Approve as a new version','אישור המדידה כגרסה חדשה')}</button>}
 {already&&<span>{p('Approved','אושר')}</span>}</div>
 })}
 </>}
 </article>
}
