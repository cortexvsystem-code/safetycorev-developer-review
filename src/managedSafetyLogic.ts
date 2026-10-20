import { averagePercent, clampPercent, priorityRank } from './complianceProgress';

export type DqComponent={code:string;label:string;percent:number;critical?:boolean;detail:string;next:string};
export type VoeEmployer={id:string;employer:string;percent:number;attempts:number;responses:number;state:string;last:string;next:string};
export type HosControl={code:string;label:string;percent:number;detail:string;next:string};

const DQ_SCORE_FIXTURES:Record<number,number[]>={
  100:[100,100,100,100,100,100,100,100,100,100],
  99:[100,100,100,100,100,95,100,95,100,100],
  97:[100,100,100,95,100,90,95,95,95,100],
  96:[100,100,90,95,100,85,95,95,100,100],
  92:[100,100,85,90,100,75,95,90,95,90],
  89:[100,100,75,100,100,56,89,85,90,95],
  86:[100,100,75,80,100,50,85,80,90,100],
  71:[100,100,75,50,100,25,50,60,50,100],
};

const DQ_COMPONENT_META:Array<[string,string,boolean,string,string]>=[
  ['APP','Application',true,'Signed application / immutable version','Open application / correction queue'],
  ['CDL','CDL',true,'Current license identity and status','Verify renewal / source'],
  ['MED','Medical',true,'Medical qualification evidence','Resolve certificate / registry source'],
  ['MVR','MVR / License Review',true,'Initial + annual motor vehicle record controls','Request / review current MVR'],
  ['CLEAR','Clearinghouse',true,'Applicable pre-employment / annual control','Resolve query / eligibility state'],
  ['VOE','VOE / Safety Performance',true,'Applicable prior-employer investigations','Open employer-level VOE drilldown'],
  ['ANNUAL','Annual Review',true,'Annual review controls and certification','Complete due annual control'],
  ['ROAD','Road Test / Equivalent',true,'Road test or accepted equivalent evidence','Complete / verify evidence'],
  ['TRAIN','Training',false,'Required orientation / corrective training','Assign / complete / verify certificate'],
  ['POLICY','Policies',false,'Required policy acknowledgements','Send / collect current version'],
];

function fallbackBreakdown(score:number,count:number){
  const target=clampPercent(score);const values=Array(count).fill(target);
  return values;
}

export function dqBreakdownForScore(score:number):DqComponent[]{
  const values=DQ_SCORE_FIXTURES[clampPercent(score)]||fallbackBreakdown(score,DQ_COMPONENT_META.length);
  return DQ_COMPONENT_META.map(([code,label,critical,detail,next],i)=>({code,label,critical,detail,next,percent:values[i]}));
}

export function voeEmployersFor(driverId:string,voePercent:number):VoeEmployer[]{
  const fixtures:Record<number,number[]>={25:[100,0,0,0],50:[100,50,0],56:[100,100,25,0],75:[100,100,75,25],85:[100,100,75,65],90:[100,100,100,60],95:[100,100,100,80],100:[100,100,100,100]};
  const values=fixtures[clampPercent(voePercent)]||[clampPercent(voePercent)];
  const names=['Northstar Carriers','Valley Linehaul','Legacy Transport','Regional Foods Fleet'];
  return values.map((percent,i)=>({
    id:`VOE-${driverId.replace(/\D/g,'')}-${i+1}`,
    employer:names[i]||`Employer ${i+1}`,
    percent,
    attempts:percent===0?0:percent<50?1:percent<75?3:Math.max(1,Math.min(5,i+1)),
    responses:percent>=75?1:0,
    state:percent===100?'RESOLVED':percent>=75?'RESPONSE REVIEW':percent>=50?'GOOD-FAITH / NO RESPONSE':percent>0?'REQUESTED':'NOT STARTED',
    last:percent===0?'—':`2026-09-0${Math.min(9,i+2)}`,
    next:percent===100?'No action':percent>=75?'Review response / discrepancy':percent>=50?'Reviewer disposition / wait for response':percent>0?'Continue attempt ladder':'Send initial request',
  }));
}

const HOS_SCORE_FIXTURES:Record<number,number[]>={
  100:[100,100,100,100,100],99:[100,100,100,100,95],98:[100,100,100,95,95],97:[100,100,95,95,95],96:[100,100,95,95,90],91:[100,100,90,85,80],86:[100,100,80,75,75]
};

export function hosBreakdownForScore(score:number):HosControl[]{
  const values=HOS_SCORE_FIXTURES[clampPercent(score)]||fallbackBreakdown(score,5);
  const meta:Array<[string,string,string,string]>=[
    ['CERT','Certified Logs','Driver certifications and missing-log acknowledgements','Request certification / document exception'],
    ['MAP','ELD Mapping','Driver, tractor and ELD identity mapping','Resolve unidentified / mismatched source'],
    ['PC','Personal Conveyance Review','Purpose, location movement and supporting annotation','Review PC purpose / coach / close'],
    ['LIMITS','11h / 14h Limits','Driving and duty-window exposure','Review source event / planner impact'],
    ['BREAK','30m / Cycle','Break and 60/70-hour cycle controls','Review break/cycle event'],
  ];
  return meta.map(([code,label,detail,next],i)=>({code,label,detail,next,percent:values[i]}));
}

export function scoreReconciles(displayed:number,components:Array<{percent:number}>){
  return clampPercent(displayed)===averagePercent(components.map(c=>c.percent));
}

export function managedPriority(input:{hardBlock?:boolean;oos?:boolean;expired?:boolean;overdue?:number;percent?:number;openActions?:number}){
  return priorityRank(input);
}

export function rankUrgency<T extends {hardBlock?:boolean;oos?:boolean;expired?:boolean;overdue?:number;percent?:number;openActions?:number}>(rows:T[]){
  return [...rows].sort((a,b)=>managedPriority(b)-managedPriority(a));
}
