import { auth } from './lib/firebase';

export type HiringCommandRow = {
  hiring_cycle_id: string; carrier_id: string; driver_id: string; application_id: string; cycle_type: string; stage: string;
  application_status: string; application_percent: number; screening_status: string; safety_status: string; offer_status: string;
  preemployment_status: string; orientation_status: string; employment_status: string; dispatch_eligibility: string;
  driver_name: string; position_title?: string; recruiter?: string; source?: string; age_in_stage_days: number; current_blocker?: string;
  next_required_action: string; last_contact_at?: string; due_at?: string; total_count?: number;
};

export type HiringWorkspace = {
  cycle: any; application: any; driver: any; lead: any;
  screenings: any[]; safetyDecisions: any[]; offers: any[]; offerVersions: any[]; prerequisites: any[];
  reviewIssues: any[]; timeline: any[]; communications: any[]; employmentEpisodes: any[];
  applicationHistory?: any[]; submissions?: any[]; evidenceRecords?: any[]; dispatchDecision?: { state:'READY'|'BLOCKED'|'REVIEW'; reasons:Array<{code:string;label:string;regulation?:string;sourceState?:string}>; evaluatedAt:string; driverId?:string; carrierId?:string }; offerConfig?: { worker_classifications?: string[]; pay_plan_summaries?: string[]; version?: number } | null;
  capabilities?: {
    canRecruiterReview: boolean; canInitializeScreening: boolean; canUpdateScreening: boolean; canSendToSafety: boolean;
    canRecordSafetyDecision: boolean; canCreateOffer: boolean; canUpdateGeneralPrerequisite: boolean;
    canUpdateRestrictedPrerequisite: boolean; canCommitHire: boolean; canAuthorizeDispatchRelease: boolean; canRecordGeneralEvidence: boolean; canRecordRestrictedEvidence: boolean;
  };
};

async function json(res: Response) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || `Request failed (${res.status})`), { status: res.status, code: body.code, requestId: body.requestId || res.headers.get('X-Request-Id') || undefined });
  return body;
}
async function staffHeaders() {
  const user = auth?.currentUser; if (!user) throw new Error('Authenticated staff session required');
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` };
}
function qs(input: Record<string,string|number|undefined>) { const q=new URLSearchParams(); for(const [k,v] of Object.entries(input)) if(v!==undefined&&v!=='') q.set(k,String(v)); return q.toString(); }

export async function readHiringWorkspace(carrierId:string,driverId:string,applicationId:string):Promise<HiringWorkspace>{
  return json(await fetch(`/api/hiring?action=workspace&${qs({carrierId,driverId,applicationId})}`,{headers:await staffHeaders()}));
}
export async function listHiringCommand(carrierId:string,page=1,pageSize=100):Promise<{items:HiringCommandRow[];page:number;pageSize:number;total:number;hasMore:boolean}>{
  return json(await fetch(`/api/hiring?action=command-list&${qs({carrierId,page,pageSize})}`,{headers:await staffHeaders()}));
}
async function post(action:string,body:any){ return json(await fetch(`/api/hiring?action=${encodeURIComponent(action)}`,{method:'POST',headers:await staffHeaders(),body:JSON.stringify(body)})); }
export const ensureHiringCycle=(carrierId:string,applicationId:string)=>post('ensure',{carrierId,applicationId});
export const transitionHiringStage=(carrierId:string,hiringCycleId:string,expectedVersion:number,toStage:string,reason='')=>post('transition',{carrierId,hiringCycleId,expectedVersion,toStage,reason});
export const beginRecruiterReview=(carrierId:string,applicationId:string)=>post('recruiter-review-begin',{carrierId,applicationId});
export const returnApplicationForCorrection=(carrierId:string,applicationId:string,issues:any[])=>post('return-correction',{carrierId,applicationId,issues});
export const updateApplicationReviewIssue=(carrierId:string,hiringCycleId:string,applicationId:string,issueId:string,reviewedRevision:number,status:string,detail='')=>post('review-issue-update',{carrierId,hiringCycleId,applicationId,issueId,reviewedRevision,status,detail});
export const initializeScreening=(carrierId:string,hiringCycleId:string)=>post('screening-init',{carrierId,hiringCycleId});
export const updateScreeningItem=(carrierId:string,hiringCycleId:string,itemId:string,status:string,sourceReference?:string,evidenceReference?:string)=>post('screening-update',{carrierId,hiringCycleId,itemId,status,sourceReference,evidenceReference});
export const sendToSafety=(carrierId:string,hiringCycleId:string)=>post('send-safety',{carrierId,hiringCycleId});
export const recordSafetyDecision=(carrierId:string,hiringCycleId:string,input:any)=>post('safety-decision',{carrierId,hiringCycleId,...input});
export const createConditionalOffer=(carrierId:string,hiringCycleId:string,terms:any,expirationAt?:string)=>post('offer-create',{carrierId,hiringCycleId,terms,expirationAt});
export const updateHirePrerequisite=(carrierId:string,hiringCycleId:string,itemId:string,input:any)=>post('prerequisite-update',{carrierId,hiringCycleId,itemId,...input});
export const recordHiringComplianceEvidence=(carrierId:string,hiringCycleId:string,input:any)=>post('evidence-record',{carrierId,hiringCycleId,...input});
export const authorizeDispatchRelease=(carrierId:string,hiringCycleId:string)=>post('dispatch-release',{carrierId,hiringCycleId});
export const commitHire=(carrierId:string,hiringCycleId:string,input:any)=>post('commit-hire',{carrierId,hiringCycleId,...input});
export const createCommunicationRequest=(carrierId:string,hiringCycleId:string,input:any)=>post('communication-request',{carrierId,hiringCycleId,...input});
