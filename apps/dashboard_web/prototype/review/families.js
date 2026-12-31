import {faces} from '../harness'
import {radioPorts} from './contacts'
// Logical interfaces. Never infer pin order, a team inventory revision or protection values.
const can=['CAN H','CAN L'],dc=['VIN +','GND']
export const families={
 module:['מניע ומכוון גלגל אחד|Steers and drives one wheel',['Drive · Kraken X60','Steer · Kraken X60','Absolute encoder'],'2 × Kraken X60 · Billet · MK4i','התאימו יחס העברה ופיניון פיזית. בדקו אפס וכיוון סיבוב לכל פינה.|Verify ratio, pinion, zero and direction per corner.','https://www.swervedrivespecialties.com/collections/mk4i-parts'],
 encoder:['מדידת זווית מוחלטת|Absolute angle',[...dc,...can,'Magnet'],'CANcoder · absolute position / velocity','בדקו יישור מגנט והיסט האפס מול גלגל ישר.|Check magnet alignment and offset at straight ahead.','cancoder'],
 range:['מרחק למטרה|Target distance',[...dc,...can,'Field of view'],'CANrange · ToF','בדקו מרחק מול מטרה ידועה והסתרה בטווח התנועה.|Test against a known target through full travel.','canrange'],
 di:['קישור חיישנים לרשת|Sensors to CAN',[...dc,...can,'S1','S2','5V','VBAT','RETURN'],'CANdi · digital / PWM · 300 mA shared 5V + VBAT','בדקו בנפרד מצב פתוח וסגור והתאמת מתח לכל חיישן.|Verify input voltage and both switch states.','candi'],
 led:['שליטה בפסי תאורה|LED control',[...dc,...can,'5VOUT','+VOUT','−VOUT','DOUT'],'CANdle · addressable / RGB','זהו גרסה, מתח פס, סוג הפיקסל וזרם מרבי לפני תכנון ההגנה.|Confirm revision, strip voltage, pixel type and peak current.','candle'],
 imu:['מדידת כיוון ותנועה|Orientation and motion',[...dc,...can,'XYZ'],'Pigeon 2 · yaw / pitch / roll','קבעו כיוון התקנה ובדקו סימן בסיבוב ידוע.|Set mounting pose and verify sign against known rotation.','pigeon-2'],
 bus:['רשת תקשורת נפרדת|Independent bus',['USB-C',...can,...dc],'CANivore · USB to CAN FD','ודאו שם רשת, מקור מתח וסיום בשני הקצוות.|Check network name, power source and termination at both ends.','canivore'],
 limit:['זיהוי קצה מהלך|Travel limit',['COM','NO','NC'],'Zippy 817 · SPDT','בדקו רציפות לחוץ ומשוחרר ואת התנהגות הקוד בניתוק.|Check pressed, released and disconnected states.'],
 beam:['זיהוי חפץ באמצעות קרן|Beam interruption',['TX VCC','TX GND','RX VCC','RX GND','RX OUT'],'2168 · IR · open collector','בדקו יישור, מתח ונגד משיכה בקלט.|Check optical alignment, supply and input pull-up.'],
 vrm:['ויסות מתח לצרכנים|Regulated outputs',[...dc,'5V / 500mA','5V / 2A','12V / 500mA','12V / 2A'],'CTRE VRM · DC/DC','זהו את קבוצת היציאות ובדקו את העומס המצטבר לפי היצרן.|Identify output bank and verify total load.'],
 vh:['קישור הרובוט לתחנת הנהג|Radio link',[...dc,'RIO','AUX1','AUX2','DS'],'VH-109 · V1 / V1.5','בדקו גרסה, קושחה ומצב PoE בכל יציאה.|Check revision, firmware and PoE state per port.'],
 sb8:['ניתוק המצבר|Battery disconnect',['Battery +','Battery −','Robot +','Robot −'],'Anderson SB50 · 2 housings','בדקו מפתח מכני, קוטביות, התאמת מגע וכוח שליפה.|Verify keying, polarity, contact fit and retention.'],
 rsl:['חיווי מצב הרובוט|Status indication',['RSL +','RSL −'],'AndyMark am-3583','בדקו ראות, זרם ופעולה במצבי הפעלה והשבתה.|Verify visibility, current and enable states.'],
 breaker8:['ניתוק והגנה ראשיים|Main disconnect',['BAT','AUX','Trip / Reset'],'120 A · verify exact model','בדקו נגישות ונתוני עקומת הניתוק לדגם המותקן.|Check accessibility and actual trip curve.'],
 ORBIT_R7_PS12180FR:['מקור האנרגיה|Energy source',['BAT +','BAT −'],'Power Sonic PS-12180FR · 12 V · 18 Ah','בדקו עיגון, כיסוי הדקים, מרווח לשליפה ודוח בדיקת עומס.|Verify restraint, insulation, extraction clearance and load test.','https://www.power-sonic.com/product/ps-12180fr/'],
 frame:['מבנה ומעטפת|Structural envelope',['Mounts','Cable paths','Keep-outs'],'G3 · planning reference','בדקו מרווחים במלוא התנועה והתאמה ל־CAD המאושר.|Check full travel and compare to approved CAD.'],
 systemcore:['בקר|Controller',[],'215 g · 5 CAN FD · 2 I²C','אמתו ש־S0 והגשר נספרים כרשת אחת, מיפוי ערוצי הקוד ומצב נורית RSL.|Check shared S0, software mapping and RSL current.'],
 vh2:['רדיו|Radio',[],'WCP-2212','אמתו את שמות השקעים מול הכיתוב ומצב PoE לפני חיבור.|Confirm port labels and PoE mode.']
}
export const marks={
 vh:{'VIN +':faces.vh.power,RIO:faces.vh.radio,AUX1:faces.vh.front,AUX2:faces.vh.back},
 vrm:{'VIN +':faces.vrm.power},
 breaker8:{BAT:faces.breaker8.sb,AUX:faces.breaker8.pdh},
 imu:{'VIN +':faces.imu.power,'CAN H':faces.imu.can},
 encoder:{'VIN +':faces.encoder.power,'CAN H':faces.encoder.can},
 rsl:{'RSL +':faces.rsl.signal},
 systemcore:{'PWR/BRIDGE':[-38,27,14.3],...Object.fromEntries(Array.from({length:5},(_,i)=>['S'+i,[-4.7+13.65*i,28.5,14.3]])),...Object.fromEntries(Array.from({length:6},(_,i)=>['Smart I/O '+i,[-46.5+i*7.3,-26,14.3]])),...Object.fromEntries(Array.from({length:4},(_,i)=>['USB A '+i,[8+i*11.3,-23,14.3]])),LINK:[-21,28,14.3],RJ45:[54,6,14.3],RSL:[-60,-21,14.3],'I²C 0':[51,-19,14.3],'I²C 1':[58,-19,14.3]},
 vh2:Object.fromEntries(Object.entries(radioPorts).map(([key,v])=>[key,v.xyz]))
}
