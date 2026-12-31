const labels={
'CAN H':'הקו הגבוה בזוג התקשורת. עקבו אחר H לאורך אותה רשת.|High side of the differential pair. Follow H on the same bus.',
'CAN L':'הקו הנמוך בזוג התקשורת. שמרו על הזוג עם H.|Low side of the differential pair. Keep paired with H.',
'VIN +':'כניסת מתח. בדקו מקור, מתח והגנה לפי גרסת הרכיב.|Supply input. Verify source, voltage and branch protection.',
GND:'ייחוס והחזרת זרם למקור ההזנה|Supply reference and return',
'Drive · Kraken X60':'סיבוב גלגל לנסיעה. השוו מהירות לפקודה.|Wheel velocity. Compare measured and commanded speed.',
'Steer · Kraken X60':'סיבוב המודול לזווית המבוקשת|Steers module to target azimuth',
'Absolute encoder':'זווית גלגל באתחול. בדקו היסט לכל פינה.|Wheel angle at startup. Check each corner offset.',
Magnet:'ייחוס מכני לזווית. בדקו מרכוז ומרווח.|Angular reference. Verify centering and gap.',
'Field of view':'אזור המדידה. בדקו שאין הסתרה בכל המהלך.|Measurement cone. Check for obstruction through travel.',
XYZ:'צירי המדידה ביחס לשלדה. בדקו כיוון חיובי.|Sensor axes relative to chassis. Verify positive rotation.',
'USB-C':'ממשק נתונים לבקר. בדקו זיהוי לפי שם הרשת.|Controller data link. Check bus name.',
S1:'קלט ראשון. השוו לערוץ הראשון בקוד.|First signal input. Compare with channel one in code.',
S2:'קלט שני. בדקו שינוי בנפרד מהקלט הראשון.|Second signal input. Test independently.',
COM:'מגע משותף לשני מצבי המתג|Common switch contact',NO:'פתוח במנוחה ונסגר בלחיצה|Open at rest, closes when pressed',NC:'סגור במנוחה ונפתח בלחיצה|Closed at rest, opens when pressed',
'RX OUT':'אות למבוא דיגיטלי. בדקו נגד משיכה.|Digital signal. Verify input pull-up.',
'5VOUT':'מוצא מיוצב לפס תואם|Regulated strip supply','+VOUT':'מתח יציאה מבוקר לפס תואם|Controlled strip supply','−VOUT':'חזרת עומס הפס|Strip load return',DOUT:'נתוני פיקסלים|Pixel data','5V':'מתח מיוצב|Regulated supply',VBAT:'מתח לא מיוצב|Unregulated supply',RETURN:'חזרה לחיישן|Sensor ground',
RIO:'קישור נתונים לבקר הרובוט|Robot controller data link',DS:'בדקו תפקיד לפי מצב הרדיו|Check role against radio mode',
'RSL +':'אות חיווי מבקר הרובוט|Status output from robot controller','RSL −':'חזרת מעגל החיווי|Status circuit return',
BAT:'צד מקור המתח במפסק|Source side',AUX:'צד העומס במפסק|Load side','Trip / Reset':'מנגנון ניתוק ואיפוס. שמרו גישה.|Disconnect and reset. Keep accessible.',
'BAT +':'הדק חיובי למצבר. בדקו כיסוי ובידוד.|Battery positive. Verify terminal insulation.','BAT −':'הדק החזרה למצבר|Battery return',
Mounts:'נקודות עיגון לפי השרטוט|Mounting points per drawing','Cable paths':'תוואי צמות ונקודות קשירה|Harness paths and restraints','Keep-outs':'נפח פנוי לתנועה ולתחזוקה|Motion and service envelope'
}
export function explain(p,L){
 if(labels[p])return L(labels[p])
 if(/^AUX/.test(p))return L('רשת לציוד היקפי. אמתו מצב הזנה בשקע.|Peripheral network. Check port power mode.')
 if(/^\d+V/.test(p))return L('יציאה מיוצבת. בדקו את סכום הזרמים בקבוצה.|Regulated output. Check combined bank load.')
 if(/^(TX|RX)/.test(p))return L(p.startsWith('TX')?'משדר הקרן|Emitter':'מקלט הקרן|Receiver')+' · '+L(p.endsWith('GND')?'חזרת זרם|Return':'מתח הזנה|Supply')
 if(/^(Battery|Robot)/.test(p))return L(p.startsWith('Battery')?'צד המצבר|Battery side':'צד הרובוט|Robot side')+' · '+L(p.endsWith('+')?'חיובי|Positive':'שלילי|Negative')
 return ''
}
