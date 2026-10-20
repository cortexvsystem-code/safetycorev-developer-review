export const UX01_RAIL = ['LEAD','SCREENING','APPLICATION','PROCESSING','DQ_SAFETY','ONBOARDING','HIRED','DISPATCH_READY'] as const;
export type Ux01RailStage = (typeof UX01_RAIL)[number];
export type Ux01RailState = 'COMPLETE'|'IN_PROGRESS'|'LOCKED';

const canonicalStageToRail: Record<string,Ux01RailStage> = {
  LEAD:'LEAD', CONTACTED:'SCREENING', PREQUALIFIED:'SCREENING', REHIRE_REVIEW:'SCREENING',
  APPLICATION_INVITED:'APPLICATION', APPLICATION_IN_PROGRESS:'APPLICATION', APPLICATION_SUBMITTED:'APPLICATION',
  RECRUITER_REVIEW:'PROCESSING', SCREENING:'PROCESSING',
  SAFETY_REVIEW:'DQ_SAFETY',
  OFFER_PENDING:'ONBOARDING', OFFER_ACCEPTED:'ONBOARDING', PREEMPLOYMENT_PENDING:'ONBOARDING', ORIENTATION:'ONBOARDING', READY_TO_HIRE:'ONBOARDING',
  HIRED:'HIRED',
};

export function ux01RailStage(stage:string, employmentStatus?:string, dispatchState?:string):Ux01RailStage {
  if(String(dispatchState||'').toUpperCase()==='READY') return 'DISPATCH_READY';
  if(String(employmentStatus||'').toUpperCase()==='HIRED') return 'HIRED';
  return canonicalStageToRail[String(stage||'').toUpperCase()] || 'LEAD';
}

export function ux01RailStates(stage:string, employmentStatus?:string, dispatchState?:string):Array<{key:Ux01RailStage;state:Ux01RailState}> {
  const current=ux01RailStage(stage,employmentStatus,dispatchState);
  const currentIndex=UX01_RAIL.indexOf(current);
  return UX01_RAIL.map((key,index)=>({key,state:index<currentIndex?'COMPLETE':index===currentIndex?'IN_PROGRESS':'LOCKED'}));
}

export function ux01IsComplete(status:unknown):boolean {
  return /^(COMPLETE|APPROVED|APPROVED_WITH_CONDITIONS|ACCEPTED|HIRED|READY|NOT_REQUIRED|WAIVED_BY_AUTHORIZED_POLICY)$/i.test(String(status||''));
}

export function ux01IsTerminalStage(stage:unknown):boolean {
  return /^(HIRED|WITHDRAWN|DECLINED|NOT_APPROVED|POSITION_CLOSED|DUPLICATE_RESOLVED)$/i.test(String(stage||''));
}

export function ux01QueueMetrics(rows:Array<{stage?:string;next_required_action?:string;due_at?:string;employment_status?:string;dispatch_eligibility?:string}>, nowMs=Date.now()) {
  const active=rows.filter(r=>!ux01IsTerminalStage(r.stage)).length;
  const needAction=rows.filter(r=>!ux01IsTerminalStage(r.stage)&&Boolean(String(r.next_required_action||'').trim())).length;
  const overSla=rows.filter(r=>!ux01IsTerminalStage(r.stage)&&r.due_at&&Number.isFinite(Date.parse(r.due_at))&&Date.parse(r.due_at)<nowMs).length;
  const readyToday=rows.filter(r=>String(r.stage||'').toUpperCase()==='READY_TO_HIRE'||(String(r.employment_status||'').toUpperCase()==='HIRED'&&String(r.dispatch_eligibility||'').toUpperCase()==='READY')).length;
  return {active,needAction,overSla,readyToday};
}

export function ux01FormatDuration(start?:string|null,end?:string|null):string {
  if(!start||!end) return '—';
  const a=Date.parse(start), b=Date.parse(end); if(!Number.isFinite(a)||!Number.isFinite(b)||b<a) return '—';
  const mins=Math.round((b-a)/60000);
  if(mins<60) return `${mins} min`;
  const hours=Math.floor(mins/60), rem=mins%60;
  if(hours<24) return rem?`${hours}h ${rem}m`:`${hours}h`;
  const days=Math.floor(hours/24), hr=hours%24;
  return hr?`${days}d ${hr}h`:`${days}d`;
}
