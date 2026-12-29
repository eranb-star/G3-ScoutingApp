# G3 · תכנון אלקטרוניקה מאושר

## גבול ההחלטה
השלב הנוכחי הוא אבטיפוס מקומי לבדיקה. אין פרסום, הרשאות חדשות, כתיבה ל־Onshape או שינוי בתכנון קיים. בודקים במודל דוגמה עם גאומטריות מספריית G3. נתוני התקנה, ציוד, כתובות והזנות הם הנחות. הגרסה המאושרת לייצור בסדנה דורשת מדידות, בדיקת מנטור ואימות כללי העונה.

## תרחיש תלמיד
נכנסים לרובוט מוכן. רואים את החיווט בלי הגדרות. מוסיפים רכיב בלחיצה או בגרירה, בוחרים במודל או ברשימה, מזיזים ובודקים את שינוי המסלול. סינון חשמל, CAN ורשת שומר על המצלמה. כל חסר מקשר לרכיב ולפעולה. נשמרת טיוטה מקומית עם ביטול ושחזור. כשל שמירה גלוי. המסך הצר משאיר מודל וכלים בהישג יד.

## סדר הביצוע
|שלב|תוצר|שימוש חוזר|
|---|---|---|
|P0.1|אבטיפוס מבודד, כולל הדגמת הקצאה וניתוב של שלוש הרשתות|RobotStudioCanvas, model.js, routes.mjs|
|2|זהות אחת לכל מופע בין מערכת, Studio ו־Onshape|Systems, BuildSubsystems, revision|
|3|קטלוג כולל גאומטריה, מחברים, מקור ורמת ודאות|g3Parts, robotStudioCatalogue, terminals|
|4|זיהוי לוח ורכיבים בשרטוט קיים והצעה לפני שינוי|assembly, studioChassis|
|5|הוספת רכיב או מכלול עם צאצאים בלי כפילויות|placeG3|
|6|חשמל כולל סוג ערוץ, חזרה, הגנה ומוליך לכל צרכן|workshop, screen, duty|
|7|סדר CAN לפי תוואי, מזהים יציבים, רשתות נפרדות וסיומות|routes, CanWorkshop|
|8|ניהול פורטים, PoE, כתובות ומתגי Ethernet|פרופילי התקנים וחיבורים|
|9|מסלולים עד למחברים, שכבות, מבט על ותרשים|Studio ונתיבי הלוח|
|10|השוואת חיבורים נדרשים, חסרים, מחושבים ומאומתים|analyze|
|11|טיוטה, שמירה משותפת, ניתוק, קונפליקטים והעברת עורך|useTeamSync, useStudioLease|
|P1.12|צמות, עיגון ותנועה|sweep, survey|
|13|עומסים משולבים וחימום|screen, duty|
|14|השלמת USB, DIO, PWM ו־Analog|terminals|
|15|התקנה, תוויות, בדיקות ואישור|Workshop|
|16|קישור משימות, מלאי, רכש וגאנט|StudioBuildProposal, seasonGraph|
|17|ייצוא לתוכנה והשוואה להגדרות|מיפוי התקנים מאושר|
|18|בדיקות קבלה, תאימות לאחור ופרסום אחרי אישור|תכנון מבודד תחילה|

## תנאי מעבר מהאבטיפוס
תלמיד מוצא ומזיז מנוע ורואה חשמל ו־CAN. מצלמה דורשת חשמל ורשת גם כאשר אין פורט. כבל חסר אינו נעלם מהמניין. ערוצים קיימים נשמרים. בדיקת שמירה לאחר פתיחה, ביטול, צפייה בנייד ומחשב, אי־תלות בשירותי ייצור. המשתמש ינסה בעצמו לפני מעבר. לוח 2D ישן יישאר נגיש בנפרד עד מעבר מפורש. בגרסה המשולבת שינוי CAD דורש אישור ורק בדיקות שהושפעו ייפתחו מחדש.

## מקורות לבדיקת תכנון
[רדיו](https://frc-radio.vivid-hosting.net/overview/wiring-your-radio) · [Limelight 4](https://docs.limelightvision.io/docs/docs-limelight/getting-started/limelight-4) · [REV](https://docs.revrobotics.com/ion-control/pdh/overview) · [CAN](https://docs.wpilib.org/en/latest/docs/hardware/hardware-basics/can-wiring-basics.html)

## בדיקה מקומית שנייה · הכנת מדידות
בחיווט בוחרים כבל ומסמנים את מיקום המחבר על פני הדגם. מידה מתועדת מוזנת בצירים המקומיים של הרכיב, במ״מ, סביב מרכז המודל אחרי התאמת הצירים. הערך עובר סיבוב והזזה עם הרכיב. המודל המוקטן אינו אסמכתה לזהות ההדק. בדקו את גרסת הציוד והסימונים. המיקום מציין מרכז צמה, ולא מיקום כל פין.

החישוב משתמש בנתיב הלוח הקיים ברשת 5 מ״מ, בהמשך תלת־ממדי ובבחירת גובה מתוך ארבע חלופות. נקודות מעבר ידניות קבועות במרחב הרובוט. מרחקי מרכז מחושבים לאורך קטעים ישרים. עיגול בתצוגה להמחשה. בדיקת הכיפוף בוחנת מקום למשיקים. בדיקת הקרבה משתמשת בקטרים משוערים עד הזנת מדידה. המעטפות אינן כוללות את כל השלדה, תקעים, תושבות, גישה לכלים ותנועת מכלול שלם. כל מקורב דורש בדיקה ושום ספירה אינה אישור חיווט.

בסדנה יש לתעד תמונות ומידות של מחבר ויציאה, סימוני הדקים וכיוון, קוטר ורדיוס כבל, מיקום עיגונים ושטחים אסורים, קצות תנועה, אורך זמין, הגנה ומדידת עומס לפי ענף. בדקו את דגם המצבר והמפתח של SB50, את חלוקת PDH בפועל, את הגדרות הרדיו ומסופי CAN. לאמת מול חוקי העונה והוראות היצרנים לפני אישור מנטור. קובץ CSV משמש לביקורת בלבד. המדידות נשמרות מקומית. אין לבצע חיתוך או חיבור מתח לפי האבטיפוס.

## בדיקת מרווחים מול גרסת db3695f
הבדיקה מתייחסת לרובוט הדוגמה החדש בלבד. 41 מקטעים יוצרים 820 זוגות. נקודת המוצא נשמרה ב־prototype/reference-runs.json. הקובץ כולל גאומטריית מסלולים של הדוגמה בלבד. בדיקה חוזרת באמצעות node prototype/test-clearance.mjs מתיקיית apps/dashboard_web. הדוחות G3-audit-81.csv ו־G3-audit-820.csv נוצרים בתיקיית העבודה הפרטית.

המרווח הוא מרחק בין צירי המקטעים בניכוי שני רדיוסי הצמה. ערך שלילי מציין חפיפה. בשדה full gap נכללים הקצוות במלואם. בשדה הבא הושמטו 12 מ״מ לאורך כל אחד משני מקטעי CAN הנפגשים באותה נקודה, ורק בזוג כזה. זהו אזור בדיקה פתוח, ללא הנחה שמחבר אמיתי מתאים בנפח הזה. 68 זוגות מקוריים הופרדו. 13 נקודות משותפות נשארו לבדיקה. ב־15 זוגות המרווח מחוץ לאזור משותף קטן מ־1 מ״מ. הסף הוא כלי סינון פנימי בלבד. לאחר כל שינוי יש לבדוק שוב. בדיקת המרחקים העצמאית ממזערת מרחק מנקודה לקטע לאורך כל קטע ומשווה לחישוב האנליטי. העיגון הידני נשמר. אין התחייבות שהפותר ימצא מסלול לכל פריסה.

| מקור | השוואה ומגבלה |
|---|---|
| [REV PDH](https://docs.revrobotics.com/ion-control/pdh/specs) · [סימוני ערוצים](https://cdn11.bigcommerce.com/s-t3eo8vwp22/images/stencil/608x608/products/602/3247/REV-11-1850-Power-Distribution-Hub-Top-FINAL__02549.1704386743.png) | היפוך כיוון המספור לאחר סיבוב המודל, כניסות ראשיות ויציאת CAN. המרחקים מהאיור מקורבים |
| [NI איור 18](https://www.ni.com/docs/en-US/bundle/roborio-20-umanual/page/pinouts.html) | מיקום יחסי של מתח, CAN, רשת ו־RSL. גובה משוער |
| [Vivid Hosting](https://frc-radio.vivid-hosting.net/overview/wiring-your-radio) | VH109.step גופים 2,4,5. AUX2 ו־RIO ליד המתח. לאמת AUX1 מול DS, כיוון והגדרות PoE |
| [Limelight 4](https://docs.limelightvision.io/docs/docs-limelight/getting-started/limelight-4) | יציאה צדדית לחשמל ויציאה תחתונה לרשת, המודל המקומי מסובב |
| [Power Sonic](https://www.power-sonic.com/wp-content/uploads/datasheets/ps-12180-12181.pdf) | עמוד 3 וסידור התושבת במודל. החיובי מימין במבט הייחוס, אין להניח כיוון מצבר מותקן |
| [Anderson SB50](https://www.mouser.com/datasheet/2/22/DS-SB50%285%29%5B1%5D-1158116.pdf) | מעטפת מחוברת נומינלית 81.3 מ״מ בדוגמה חדשה, נדרש אימות מפתח ומרחב ניתוק |
| [WCP](https://docs.wcproducts.com/welcome/electronics/kraken-x60/kraken-x60-%2B-talonfx/overview-and-features/wiring-and-modularity) | מרכז זוג צירי ברגים בקובץ X60 החיצוני המקומי, 28.5 מ״מ בין צירי ההספק ו־13 מ״מ בין צירי CAN. ללא מיפוי קוטביות או צורת עינית |
| [CTRE](https://github.com/CrossTheRoadElec/Device-CADs) · [AndyMark](https://andymark.com/products/robot-signal-light) | CANcoder עמ׳ 22, Pigeon 2 עמ׳ 25, am-3583 Rev 1. מעטפות בלבד. מקומות פיצול ליד חוטים קבועים, VRM, המפסק והנורית דורשים אימות |

אין כאן בדיקת מרחק לכל משולשי השלדה או למנגנון נע במלואו. מסלולי המנועים יורדים מתחת לגובה הלוח בפינות. יש לבדוק מרווחי סוורב, רדיוס אמיתי, מחברי ביניים וגישה לשירות. קוטר חסר נשאר הנחת תכנון. אין להשתמש לביצוע לפני אימות.

## CAN and harness review after 7eca98b

The isolated sample clears all 15 previously tight pairs at the 1 mm review threshold. Independent check covers 820 pairs of 41 routes. Of 81 original intersections, 73 are separated and eight modelled Kraken junctions still require physical review within 12 mm along each lead. Five sensor exits use proposed fan-outs. All 13 CAN junctions checked logically. Colours and twist are illustrative. No approval for cutting, powering or production.

[WPILib CAN wiring](https://docs.wpilib.org/en/latest/docs/hardware/hardware-basics/can-wiring-basics.html) and [CTRE CAN primer](https://v5.docs.ctr-electronics.com/en/latest/ch02_PrimerCAN.html). CAN H uses yellow and CAN L green. The display uses a nominal 32 mm pitch for legibility. The two power colours represent a bundle, without specifying terminal orientation. Component finishes are procedural, not manufacturer textures.

The reference chain has 14 links from roboRIO to PDH. Tests check IDs, order, H/L mapping, both rendered strand envelopes and distances against a separate numeric solver. Angle is between the two outward chords at 12 mm arc length. No minimum angle has been certified. The eight common motor centres have 2.481 to 9.755 mm outside that zone. The five sensor pairs are tested end to end using provisional lead exits. PDH radio/RIO and VRM/radio pairs have exactly 1 mm nominal margin, with no allowance beyond the review threshold. Verify actual exits, lug fit, insulation, terminations, routing, moving clearances and bend limits on real hardware. Recheck after edits.
