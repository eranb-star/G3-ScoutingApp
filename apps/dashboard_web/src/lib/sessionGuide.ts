export type PickText=(en:string,he:string)=>string
export function journey(p:PickText,practice:boolean){
 return [
 [p('Get ready','התארגנות'),p('Check sound, projector and access. Choose a short run or the full workshop.','בדקו שמע, מקרן וכניסה. בחרו חזרה קצרה או עבודה מלאה.'),p('Open this page on your phone. No files needed.','פתחו את המסך בטלפון. אין צורך להעלות קבצים.')],
 [p('First impressions','צפייה ורושם ראשון'),p('Watch together. Give everyone quiet time before discussing solutions.','צפו בסרטון יחד. תנו לכל אחד לחשוב לבד לפני הדיון.'),p('Think about winning, engineering and open questions. Submit once when ready.','חשבו מה ינצח את המשחק, מה יהיה קשה לבנות ומה עוד לא ברור. שלחו הכול יחד.')],
 [p('Rules & field','חוקים ומגרש'),p('Walk through the chapters. Show a route on the field and check dimensions against drawings.','עברו בין הפרקים, הדגימו מסלול ובדקו מידות מול השרטוטים.'),p('Trace a route. Which clearance could block the robot? Save a named route.','סמנו מסלול. איזה מעבר עלול לחסום את הרובוט? שמרו מסלול בשם.')],
 [p('Group analysis','ניתוח בקבוצות'),p('Choose a question and assign a lead and partners. Merge topics for smaller teams.','בחרו שאלה ושבצו אחראי ושותפים. בקבוצה קטנה אפשר לאחד נושאים.'),p('Open your question, read the rule, send a finding with a source or send a question to the mentors.','פתחו את השאלה שלכם, קראו את החוק ושלחו ממצא עם מקור או שאלה למנחים.')],
 [p('Strategy','אסטרטגיה'),p('Allow a full day or more. Compare assumptions before approving a direction.','הקדישו יום או יותר. השוו הנחות לפני אישור כיוון.'),p('Compare two ways to win. Check what changes in playoffs or under defense.','השוו שתי דרכים לנצח. מה משתנה בפלייאוף או מול הגנה?')],
 [p('Robot options','חלופות לרובוט'),p('Agree on weights, compare designs and identify the riskiest assumption.','הסכימו על משקלים, השוו חלופות וזהו את ההנחה המסוכנת ביותר.'),p('Score each design. Explain a tradeoff and propose a measurable test.','דרגו כל חלופה. הסבירו על מה מוותרים והציעו ניסוי מדיד.')],
 [p('Experiments','ניסויים'),p('Give each test an owner, target and review date.','קבעו לכל ניסוי אחראי, יעד ומועד לבדיקה.'),p('Run your test. Record conditions, actual vs target and evidence even on failure.','בצעו את הניסוי. תעדו תנאים, תוצאה מול יעד וראיות גם אם נכשלתם.')],
 [p('Review & handoff','סיכום והמשך'),p('Review open risks. Decide what to repeat, who owns it and when to meet again.','עברו על סיכונים פתוחים. החליטו מה לבדוק שוב, מי אחראי ומתי נפגשים.'),practice?p('Check your practice tasks. Nothing transfers to the real season.','בדקו את משימות התרגול שלכם. דבר לא עובר לעונה האמיתית.'):p('Open your project task and confirm the next deliverable.','פתחו את משימת הפרויקט ובדקו מה צריך להגיש בהמשך.')]
 ]
}
export function prompts(p:PickText,practice:boolean){
 return [
 [p('Scoring & RP','ניקוד ודירוג'),p('Which actions win points and which earn ranking bonuses?','אילו פעולות נותנות ניקוד ואילו מזכות בבונוס דירוג?'),'§6.5 · HUB / TOWER'],
 [p('Strategy','אסטרטגיה'),p('Which role complements two strong scoring partners?','איזה תפקיד משלים שני שותפים חזקים בניקוד?'),'§6 · FUEL'],
 [p('Movement','תנועה'),practice?p('Compare driving over the BUMP and under the TRENCH. Measure ground clearance at the crest, folded height under the arm and cycle time on both routes.','השוו חציית רמפה (BUMP) לנסיעה מתחת לזרוע (TRENCH). מדדו מרווח גחון בפסגה, גובה רובוט מקופל מתחת לזרוע וזמן מחזור בשני המסלולים.'):p('Compare two routes. What clearance and cycle time do we need?','השוו שני מסלולים. אילו מרווח וזמן מחזור נדרשים?'),'§5 · BUMP / TRENCH'],
 [p('Mechanical','מכניקה'),practice?p('Can the intake collect FUEL without interfering with the padded BUMPERS? Check the deployed intake against the ROBOT PERIMETER.','האם האיסוף קולט כדורי FUEL בלי להפריע לפגושים המרופדים (BUMPERS)? בדקו כמה הוא בולט מעבר להיקף הרובוט (ROBOT PERIMETER) כשהוא פתוח.'):p('What limits collection and the legal robot envelope?','מה מגביל את האיסוף ואת מעטפת הרובוט המותרת?'),'R101–105 · R401'],
 [p('Auto & code','תוכנה ואוטונומי'),p('What can we do autonomously and how do we detect failure?','מה אפשר לבצע באוטונומי ואיך נזהה כשל?'),'§6 · AUTO'],
 [p('Defense','הגנה'),practice?p('When does blocking become a PIN? Explain when to disengage and how to avoid contact near the opponent’s TOWER in the final 30 seconds.','מתי חסימה הופכת להצמדה (PIN)? הסבירו מתי לשחרר ואיך להימנע ממגע ליד מגדל הטיפוס (TOWER) של היריב ב־30 השניות האחרונות.'):p('Which contact risks a penalty? Give one legal alternative.','איזה מגע מסכן אותנו בעבירה? הציעו חלופה חוקית.'),'G417–420'],
 [p('Electrical','חשמל ואינטגרציה'),p('Which simultaneous actions risk a power drop? How will we test?','אילו פעולות במקביל עלולות לגרום לנפילת מתח? איך נבדוק?'),'ROBOT'],
 [p('Drive & pit','נהגים ופיט'),p('What must drivers see and what must we repair between matches?','מה הנהגים חייבים לראות ומה נצטרך לתקן בין משחקים?'),'DRIVE TEAM']
 ].map(([title,q,ref])=>[title,q+(practice?' · '+ref:'')])
}
export type Impressions=[string,string,string]
export const firstTarget='first-impressions-v1'
export function readAnswers(value:string):Impressions|null{
 try{
 const a=JSON.parse(value)
 if(Array.isArray(a)&&a.length===3&&a.every(v=>typeof v==='string'&&v.length<=1350)&&a.some(v=>v.trim()))return a as Impressions
 }catch{}
 return null
}
export function resolved(review?:RecordLine){
 return review?.kind==='review'&&review.control&&/^(Resolved|נפתר)( · |$)/.test(review.value)
}
export type RecordLine={answers?:Impressions;id:string;actor:string;control:boolean;kind:string;target:string;value:string;version:string}
export const marker='G3.session.1 '
export function decode(id:string,actor:string,control:boolean,body:unknown):RecordLine[]{
 if(typeof body!=='string'||!body.startsWith(marker))return []
 try{
 const [kind,target,value,version]=JSON.parse(body.slice(marker.length))
 if(![kind,target,value,version].every(v=>typeof v==='string')||(!control&&!['report','option','scenario','idea','help','model','join'].includes(kind)))return []
 if(target===firstTarget){
  const answers=readAnswers(value)
  if(!answers||kind!==(answers[2].trim()?'help':'idea'))return []
  const labels=['Winning / ניצחון','Engineering / הנדסה','Question / שאלה']
  return [{id,actor,control,kind,target,answers,version,value:answers.map((v,i)=>v?labels[i]+' · '+v:'').filter(Boolean).join('\n')}]
 }
 return [{id,actor,control,kind,target,value,version}]
 }catch{return []}
}
export function clockState(value:string){
 const [stage,mode,end,remaining,chapter]=value.split('|').map(Number)
 if(![stage,mode,end,remaining,chapter].every(x=>Number.isSafeInteger(x)&&x>=0)||stage>7||mode>2||chapter>13)return {stage:0,mode:0,end:0,remaining:0,chapter:0}
 return {stage,mode,end,remaining,chapter}
}
export const factors=[25,20,15,10,10,10,10]
export function vector(value:string){
 const a=value.split(',').map(Number)
 return a.length===7&&a.every(x=>Number.isFinite(x)&&x>=0&&x<=100)&&a.some(Boolean)?a:factors
}
