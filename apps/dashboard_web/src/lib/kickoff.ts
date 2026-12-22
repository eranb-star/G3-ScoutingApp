export const reveal=Date.parse("2027-01-09T17:00:00Z");
export type Control={planning_year:number;released:boolean};
export const canDecide=(role?:string)=>["admin","mentor","team_leader"].includes(role??"");
export function scopeQuestion(text:string,year:number){
 if(/\b20\d\d\b/.test(text)||!/(?:this|current)\s+(?:season|year|game)|העונה|השנה|BIOCORE/i.test(text))return text;
 return "FRC "+(/BIOCORE/i.test(text)?2027:year)+" · "+text;
}
export const streamNames:Record<string,string>={mechanical:"מכניקה",electrical:"חשמל",software:"תוכנה",strategy:"אסטרטגיה",drive_pit:"נהיגה ופיט",business:"עסקי",team:"קבוצה"};
export const streams=Object.keys(streamNames);
export const official="https://www.firstinspires.org/programs/frc/game-and-season";
export const planning="/season-planning?season=2027&view=kickoff";
