import {template,type Game} from './kickoffNight'
import {planningReference} from './planningReference'

export const initialRun='00000000-0000-0000-0000-000000002026'
export const manual26='https://firstfrc.blob.core.windows.net/frc2026/Manual/HTML/2026GameManual.htm'
export const animation26='https://www.youtube.com/watch?v=_fybREErgyM'
const brief=[
 ['§1, §6','REBUILT · Two alliances of three robots. Start with open questions. Assign a first test and revisit strategy tomorrow.','REBUILT · שתי בריתות של שלושה רובוטים. נסיים עם שאלות פתוחות, ניסויים ראשונים ואחראים. מחר נמשיך לנתח אסטרטגיה.'],
 ['FIRST · REBUILT','Watch the official animation. Spot a scoring window, a route and a reason to change plans.','פתחו את סרטון המשחק. זהו חלון קליעה, מסלול וסיבה לשנות תוכנית במהלך המשחק.'],
 ['§6.5 · 6-4','Score FUEL in an active HUB and climb the TOWER. A match win and ranking bonuses are separate objectives.','קולעים כדורי FUEL למטרה פעילה ומטפסים על המגדל. דונו בהבדל בין ניצחון במשחק להשגת בונוסים לדירוג.'],
 ['§5','Locate both HUBs, the middle zone and both TOWERs. Try the overhead and driver views. Trace one cycle. Check official drawings before designing.','אתרו את שתי המטרות, האזור המרכזי והמגדלים. עברו בין מבט על לעמדת הנהג וסמנו מחזור אחד. בדקו שרטוטים רשמיים לפני תכנון.'],
 ['§5 · BUMP / TRENCH / DEPOT / OUTPOST','Compare going over the BUMP with passing under the TRENCH. Where can you collect FUEL? Mark the height and clearance checks your prototype needs.','השוו נסיעה מעל ההגבהה למעבר מתחת לגשר. היכן אפשר לאסוף כדורים? רשמו אילו גבהים ומרווחים נדרשים לבדיקה.'],
 ['§6.4 · 6-2','20 s AUTO, a 3 s scoring delay, then 140 s of TELEOP. The 140 s include a 10 s transition, four 25 s shifts and a 30 s endgame.','20 שניות אוטונומי, 3 שניות השהיה לניקוד ואז 140 שניות נהיגה. הנהיגה כוללת מעבר של 10 שניות, ארבעה חלונות של 25 שניות וסיום של 30 שניות.'],
 ['§6.4.1 · 6-3','Both HUBs start active. The alliance scoring more AUTO FUEL starts shift 1 inactive. FMS breaks a tie randomly. Plan both branches.','שתי המטרות פעילות בהתחלה. הברית שקלעה יותר כדורים באוטונומי מתחילה את חלון 1 עם מטרה כבויה. בשוויון המערכת מגרילה. תכננו את שני המצבים.'],
 ['§6.4.1','Both HUBs are active in transition. Only one is active in each shift, alternating every 25 s. Decide when to collect, pass or shoot and who calls the switch.','במעבר שתי המטרות פעילות. אחר כך רק אחת פעילה והן מתחלפות בכל 25 שניות. החליטו מתי לאסוף, למסור או לקלוע ומי מודיע על ההחלפה.'],
 ['§6.5 · 6-4','Both HUBs are active in the final 30 s. A qualified TELEOP climb scores 10, 20 or 30 by level. Compare one more shot cycle with reaching the tower on time.','ב־30 השניות האחרונות שתי המטרות פעילות. טיפוס תקין בנהיגה שווה 10, 20 או 30 לפי הגובה. השוו מחזור קליעה נוסף להגעה בזמן לטיפוס.'],
 ['§6.5 · 6-4 / 6-5','Active FUEL = 1, inactive = 0. AUTO level 1 = 15 each, up to two robots. Qualification win = 3 RP, tie = 1. Standard bonuses give 1 RP each at 100 and 360 active FUEL and 50 tower points. Check event thresholds.','כדור למטרה פעילה שווה נקודה, לכבויה אפס. טיפוס אוטונומי לרמה 1 שווה 15 לכל רובוט, עד שניים. במוקדמות ניצחון שווה 3 נקודות דירוג ותיקו אחת. בתחרות רגילה הבונוסים הם ב־100 וב־360 כדורים וב־50 נקודות מגדל.'],
 ['G417–G420','Avoid tipping or entangling opponents. A pin has a three-second limit. Read the release conditions and tower protection rule before planning defense.','אסור להפיל יריב בכוונה או להסתבך בו. מגבלת ההצמדה היא שלוש שניות. קראו את תנאי השחרור וההגנה על המגדל לפני תכנון הגנה.'],
 ['R101–R105','Check the fixed perimeter, starting envelope and extension rules. R103 limits weight to 115 lb (52.16 kg). Verify exclusions and every configuration before allocating mass.','בדקו היקף קבוע, מעטפת התחלה ומגבלות התפשטות. לפי R103 מגבלת המשקל היא 52.16 ק״ג. עברו על החריגים ועל כל תצורה לפני חלוקת המשקל.'],
 ['Workshop · A / B','Compare a fast collector, an accurate shooter and a balanced climber. Estimate successful shots per active window, tower reliability and build risk.','השוו איסוף מהיר, קליעה מדויקת ורובוט משולב עם טיפוס. העריכו קליעות בחלון פעיל, אמינות טיפוס וסיכון בבנייה.'],
 ['Workshop · G3','Share three findings, two open questions and one required capability per group. Assign experiments, record results and justify the decision.','לכל צוות שלושה ממצאים, שתי שאלות ויכולת חובה אחת. שבצו ניסויים, תעדו תוצאות ונמקו את ההחלטה.']
]
export function drillGame():Game{
 const geometry=planningReference()
 return {...template(2026),geometry,revision:geometry.revision,manual:manual26,video:animation26,slides:brief.map(([ref,en,he],i)=>({ref,en,he,state:i>=12?'strategy':'summary',page:0,owner:'G3',notes:''}))}
}
export const levels=[[100,360],[240,360],[360,500]]
export function drillScore(v:number[],stage:number){
 if(!levels[stage]||v.length!==8||v.some(n=>!Number.isSafeInteger(n)||n<0||n>9999))return null
 const [fuel,auto,l1,l2,l3,foul,against,ignored]=v
 if(auto>2||l1+l2+l3>3)return null
 const tower=15*auto+10*l1+20*l2+30*l3,total=fuel+tower+foul
 const bonus=Number(fuel>=levels[stage][0])+Number(fuel>=levels[stage][1])+Number(tower>=50)
 return {tower,total,bonus,rp:bonus+(total>against?3:total===against?1:0),ignored}
}
export const topics=[
 ['Strategy · compare routes to ranking bonuses','אסטרטגיה · דרכים להשגת בונוסים'],
 ['Mechanical · envelope and field clearance','מכניקה · מעטפת ומרווחים במגרש'],
 ['Software · autonomous and HUB switching','תוכנה · אוטונומי והחלפת מטרות'],
 ['Electrical · motor loads and power budget','אלקטרוניקה · עומסים ותקציב הספק'],
 ['Drive and pit · cycle and repair times','דרייב ופיט · זמני מחזור ותיקון'],
 ['Mentors · fouls and safety review','מנטורים · עבירות ובטיחות']
]
export const experiments=[
 ['Intake · collect 18 out of 20','איסוף · 18 הצלחות מתוך 20'],
 ['Shooter · hit 17 of 20 from 3 m','קליעה · 17 מתוך 20 מ־3 מטרים'],
 ['Hopper · feed 50 without jamming','מחסנית · 50 כדורים בלי תקיעה'],
 ['Vision · detect the target from 3 positions','ראייה · זיהוי מטרה משלוש עמדות'],
 ['Auto · complete 9 of 10 runs','אוטונומי · 9 הצלחות מתוך 10']
]
